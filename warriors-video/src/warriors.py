"""Stylised, shaded full-body warrior illustrations (SVG -> transparent PNG).

These are original illustrations drawn in code. They are the default art; any
PNG dropped in assets/warriors_custom/<id>.png replaces the matching figure
(see prompts.md for the image-generation prompts).

Every figure shares one heroic-stance skeleton (viewBox units, figure ~720 tall)
and adds its own clothing, armour, headgear, weapon and shield.
"""
import math
import os
import subprocess

from geo import BUILD, ROOT

OUT = "#16110d"            # ink outline
SW = 3.2                    # outline width


# ----------------------------------------------------------------- primitives
def P(*pts):
    return " ".join(f"{x:.1f},{y:.1f}" for x, y in pts)


def poly(pts, fill, extra="", sw=SW, stroke=OUT):
    return f'<polygon points="{P(*pts)}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="round" {extra}/>'


def path(d, fill, extra="", sw=SW, stroke=OUT):
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="round" stroke-linecap="round" {extra}/>'


def circ(c, r, fill, extra="", sw=SW, stroke=OUT):
    return f'<circle cx="{c[0]:.1f}" cy="{c[1]:.1f}" r="{r:.1f}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" {extra}/>'


def ell(c, rx, ry, fill, rot=0, extra="", sw=SW, stroke=OUT):
    return (f'<ellipse cx="{c[0]:.1f}" cy="{c[1]:.1f}" rx="{rx:.1f}" ry="{ry:.1f}" fill="{fill}" stroke="{stroke}" '
            f'stroke-width="{sw}" transform="rotate({rot} {c[0]:.1f} {c[1]:.1f})" {extra}/>')


def line(a, b, color, w, cap="round", extra=""):
    return (f'<line x1="{a[0]:.1f}" y1="{a[1]:.1f}" x2="{b[0]:.1f}" y2="{b[1]:.1f}" stroke="{color}" '
            f'stroke-width="{w}" stroke-linecap="{cap}" {extra}/>')


def stick(a, b, w, fill, outline=True):
    """A pole drawn as an outlined thick line."""
    s = ""
    if outline:
        s += line(a, b, OUT, w + 2 * SW * 0.8)
    return s + line(a, b, fill, w)


def limb(a, b, wa, wb, fill, extra="", sw=SW):
    """Tapered capsule from a (width wa) to b (width wb)."""
    dx, dy = b[0] - a[0], b[1] - a[1]
    L = math.hypot(dx, dy) or 1
    nx, ny = -dy / L, dx / L
    ra, rb = wa / 2, wb / 2
    p1 = (a[0] + nx * ra, a[1] + ny * ra)
    p2 = (b[0] + nx * rb, b[1] + ny * rb)
    p3 = (b[0] - nx * rb, b[1] - ny * rb)
    p4 = (a[0] - nx * ra, a[1] - ny * ra)
    d = (f"M{p1[0]:.1f},{p1[1]:.1f} L{p2[0]:.1f},{p2[1]:.1f} A{rb:.1f},{rb:.1f} 0 0 0 {p3[0]:.1f},{p3[1]:.1f} "
         f"L{p4[0]:.1f},{p4[1]:.1f} A{ra:.1f},{ra:.1f} 0 0 0 {p1[0]:.1f},{p1[1]:.1f} Z")
    return path(d, fill, extra, sw=sw)


def chain(parts, fill):
    """Several capsules drawn as one outlined shape (no seams at the joints).
    parts: list of (a, b, wa, wb[, fill])."""
    outl = "".join(limb(p[0], p[1], p[2] + 2 * SW, p[3] + 2 * SW, OUT, sw=0) for p in parts)
    body = "".join(limb(p[0], p[1], p[2], p[3], p[4] if len(p) > 4 else fill, sw=0) for p in parts)
    return outl + body


def lerp(a, b, t):
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)


def unit(a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    L = math.hypot(dx, dy) or 1
    return dx / L, dy / L


def g(content, cls="sh"):
    return f'<g filter="url(#{cls})">{content}</g>'


# ------------------------------------------------------------------ skeleton
HEAD = (250, 100)
HIP_L, HIP_R = (226, 388), (274, 388)
KNEE_L, KNEE_R = (210, 548), (294, 548)
ANK_L, ANK_R = (196, 708), (310, 708)

ARM_A = {   # viewer's left = warrior's weapon hand
    "down": ((196, 184), (172, 284), (166, 372)),
    "fwd": ((196, 184), (156, 262), (124, 312)),
    "up": ((196, 184), (150, 128), (168, 50)),
    "chest": ((196, 184), (160, 276), (206, 300)),
    "spear": ((196, 184), (158, 270), (150, 330)),
    "hip": ((196, 184), (150, 262), (200, 330)),
}
ARM_B = {   # viewer's right
    "shield": ((304, 184), (338, 262), (330, 318)),
    "down": ((304, 184), (328, 284), (334, 372)),
    "fwd": ((304, 184), (346, 258), (380, 300)),
    "bow": ((304, 184), (362, 200), (420, 214)),
    "hip": ((304, 184), (350, 262), (300, 330)),
    "chest": ((304, 184), (338, 276), (286, 300)),
}


class Fig:
    def __init__(self, skin, **kw):
        self.skin = skin
        self.layers = {k: [] for k in ("back", "legs", "feet", "lower", "torso", "over", "belt",
                                       "head", "hat", "armA", "weapA", "armB", "weapB", "front")}
        self.kw = kw

    def add(self, layer, svg):
        self.layers[layer].append(svg)

    def svg(self):
        return "".join("".join(v) for v in self.layers.values())


def darker(hexc, f=0.7):
    if not hexc.startswith("#"):
        return "#3a2a1c"
    hexc = hexc.lstrip("#")
    r, gg, b = (int(hexc[i:i + 2], 16) for i in (0, 2, 4))
    return f"#{int(r * f):02x}{int(gg * f):02x}{int(b * f):02x}"


# ------------------------------------------------------------------ body kit
def legs(f, fill, lower=None, boots=None, boot_top=0.55, bare=False):
    lower = lower or fill
    for hip, knee, ank in ((HIP_L, KNEE_L, ANK_L), (HIP_R, KNEE_R, ANK_R)):
        f.add("legs", g(chain([(hip, knee, 58, 40), (knee, ank, 40, 25, lower)], fill)))
        if boots:
            top = lerp(knee, ank, boot_top)
            f.add("legs", g(limb(top, ank, 42, 30, boots)))
    for ank, dx in ((ANK_L, -14), (ANK_R, 14)):
        foot = boots or (f.skin if bare else darker(lower, 0.6))
        f.add("feet", g(ell((ank[0] + dx, ank[1] + 12), 27, 12, foot)))


def sandals(f, color="#6b4423"):
    for ank, dx in ((ANK_L, -14), (ANK_R, 14)):
        f.add("feet", ell((ank[0] + dx, ank[1] + 12), 28, 12, color))
        f.add("feet", g(ell((ank[0] + dx, ank[1] + 8), 24, 9, f.skin)))
        for k in range(3):
            a = lerp((ank[0], ank[1] - 40), ank, k / 3)
            f.add("feet", line((a[0] - 14, a[1]), (a[0] + 14, a[1] + 6), color, 4))


TORSO = ("M184,178 Q250,150 316,178 L310,244 Q298,292 290,334 L298,392 L202,392 L210,334 "
         "Q202,292 190,244 Z")


def torso(f, fill, layer="torso"):
    f.add(layer, g(path(TORSO, fill)))


def neck(f):
    f.add("torso", g(limb((250, 120), (250, 172), 34, 40, f.skin)))


def head(f, beard=None, hair=None, brow="#2a1d14", eyes="#1a120c", face=True, ears=True, mouth=True):
    x, y = HEAD
    if ears:
        f.add("head", g(ell((x - 28, y + 4), 7, 11, f.skin) + ell((x + 28, y + 4), 7, 11, f.skin)))
    f.add("head", g(path(f"M{x-28},{y-8} Q{x-30},{y+30} {x-14},{y+44} Q{x},{y+54} {x+14},{y+44} "
                          f"Q{x+30},{y+30} {x+28},{y-8} Q{x+26},{y-40} {x},{y-40} Q{x-26},{y-40} {x-28},{y-8} Z",
                          f.skin)))
    if hair:
        f.add("head", hair)
    if beard:
        f.add("head", beard)
    if face:
        f.add("head", ell((x - 11, y + 2), 4.2, 2.6, eyes, sw=0) + ell((x + 11, y + 2), 4.2, 2.6, eyes, sw=0))
        f.add("head", path(f"M{x-19},{y-7} L{x-5},{y-4}", "none", sw=3.4, stroke=brow) +
              path(f"M{x+19},{y-7} L{x+5},{y-4}", "none", sw=3.4, stroke=brow))
        f.add("head", path(f"M{x-1},{y+4} L{x-4},{y+20} L{x+3},{y+21}", "none", sw=2, stroke=darker(f.skin, 0.6)))
        if mouth and not beard:
            f.add("head", path(f"M{x-8},{y+31} Q{x},{y+29} {x+8},{y+31}", "none", sw=2.2, stroke=darker(f.skin, 0.5)))


def beard_full(color):
    x, y = HEAD
    return g(path(f"M{x-27},{y+6} Q{x-26},{y+46} {x},{y+64} Q{x+26},{y+46} {x+27},{y+6} Q{x+18},{y+28} {x+10},{y+24} "
                  f"Q{x},{y+22} {x-10},{y+24} Q{x-18},{y+28} {x-27},{y+6} Z", color)
             + path(f"M{x-14},{y+27} Q{x},{y+21} {x+14},{y+27}", color, sw=2))


def mustache(color, droop=False):
    x, y = HEAD
    if droop:
        return path(f"M{x-4},{y+25} Q{x-16},{y+26} {x-17},{y+44} M{x+4},{y+25} Q{x+16},{y+26} {x+17},{y+44}",
                    "none", sw=5, stroke=color)
    return path(f"M{x},{y+24} Q{x-12},{y+22} {x-17},{y+30} Q{x-6},{y+27} {x},{y+28} Q{x+6},{y+27} {x+17},{y+30} "
                f"Q{x+12},{y+22} {x},{y+24} Z", color, sw=1.5)


def hair_short(color):
    x, y = HEAD
    return g(path(f"M{x-30},{y} Q{x-34},{y-46} {x},{y-46} Q{x+34},{y-46} {x+30},{y} Q{x+24},{y-22} {x},{y-26} "
                  f"Q{x-24},{y-22} {x-30},{y} Z", color))


def arm(f, side, pose, sleeve, fore=None, hand=None, layer=None, bracer=None):
    sh, el, ha = (ARM_A if side == "A" else ARM_B)[pose]
    fore = fore or sleeve
    hand = hand or f.skin
    lay = layer or ("armA" if side == "A" else "armB")
    parts = [(sh, el, 44, 34), (el, ha, 34, 25, fore)]
    if bracer:
        parts.append((lerp(el, ha, 0.35), lerp(el, ha, 0.9), 34, 27, bracer))
    s = chain(parts, sleeve)
    s += circ(ha, 14, hand)
    f.add(lay, g(s))
    return ha


# ----------------------------------------------------------------- weapons
def blade(f, layer, hand, ang, length, width=12, curve=0.0, metal="url(#steel)", guard="#b8902e",
          grip="#3b2414", guard_w=34, tsuba=False):
    a = math.radians(ang)
    ux, uy = math.cos(a), math.sin(a)
    nx, ny = -uy, ux
    base = (hand[0] + ux * 16, hand[1] + uy * 16)
    tip = (base[0] + ux * length, base[1] + uy * length)
    mid = lerp(base, tip, 0.5)
    mid = (mid[0] + nx * curve, mid[1] + ny * curve)
    w = width / 2
    d = (f"M{base[0]+nx*w:.1f},{base[1]+ny*w:.1f} Q{mid[0]+nx*w:.1f},{mid[1]+ny*w:.1f} {tip[0]:.1f},{tip[1]:.1f} "
         f"Q{mid[0]-nx*w*0.6:.1f},{mid[1]-ny*w*0.6:.1f} {base[0]-nx*w:.1f},{base[1]-ny*w:.1f} Z")
    s = stick((hand[0] - ux * 26, hand[1] - uy * 26), base, 10, grip)
    s += path(d, metal, sw=2.6)
    s += path(f"M{base[0]:.1f},{base[1]:.1f} Q{mid[0]:.1f},{mid[1]:.1f} {lerp(base, tip, 0.92)[0]:.1f},{lerp(base, tip, 0.92)[1]:.1f}",
              "none", sw=1.3, stroke="#ffffff", extra='opacity="0.7"')
    if tsuba:
        s += ell(base, 13, 6, guard, rot=ang + 90)
    else:
        gw = guard_w / 2
        s += stick((base[0] + nx * gw, base[1] + ny * gw), (base[0] - nx * gw, base[1] - ny * gw), 7, guard)
    f.add(layer, g(s, "metal"))


def spear(f, layer, hand, ang, up=330, down=170, head_len=58, head_w=18, shaft="#6e4a2a", tip_fill="url(#steel)",
          butt=True):
    a = math.radians(ang)
    ux, uy = math.cos(a), math.sin(a)
    nx, ny = -uy, ux
    top = (hand[0] + ux * up, hand[1] + uy * up)
    bot = (hand[0] - ux * down, hand[1] - uy * down)
    s = stick(bot, top, 9, shaft)
    tip = (top[0] + ux * head_len, top[1] + uy * head_len)
    m = lerp(top, tip, 0.35)
    s += poly([top, (m[0] + nx * head_w / 2, m[1] + ny * head_w / 2), tip,
               (m[0] - nx * head_w / 2, m[1] - ny * head_w / 2)], tip_fill, sw=2.4)
    if butt:
        s += stick(bot, (bot[0] - ux * 14, bot[1] - uy * 14), 11, "#8a7a5a")
    f.add(layer, g(s, "metal"))
    return top, tip


def round_shield(f, c, r, fill, rim="#b38b3a", boss="url(#steel)", emblem=""):
    s = circ(c, r, rim) + circ(c, r - 9, fill, sw=2) + emblem
    if boss:
        s += circ(c, r * 0.2, boss, sw=2.5)
    f.add("weapB", g(s, "metal"))


def musket(f, layer, a, b, wood="#5b3a1e", bayonet=0):
    s = stick(a, b, 10, "#2d2d33")
    s += limb(a, lerp(a, b, 0.38), 22, 13, wood)
    s += limb(lerp(a, b, 0.38), lerp(a, b, 0.85), 12, 10, wood)
    if bayonet:
        ux, uy = unit(a, b)
        s += stick(b, (b[0] + ux * bayonet, b[1] + uy * bayonet), 4, "#cfd3d8")
    f.add(layer, g(s, "metal"))


def bow(f, layer, hand, h=300, color="#5a3a1c", bend=60):
    x, y = hand
    s = path(f"M{x-6},{y-h/2} Q{x+bend},{y} {x-6},{y+h/2}", "none", sw=11, stroke=OUT)
    s += path(f"M{x-6},{y-h/2} Q{x+bend},{y} {x-6},{y+h/2}", "none", sw=6.5, stroke=color)
    s += line((x - 6, y - h / 2), (x - 6, y + h / 2), "#e9e2cf", 1.6)
    f.add(layer, g(s))


# ---------------------------------------------------------------- warriors
def samurai():
    f = Fig("#e2b48c")
    red, black, gold = "#a3161a", "#1d1d22", "#c9a13b"
    legs(f, "#2c2b3a", boots="#2a211b", boot_top=0.6)
    for knee in (KNEE_L, KNEE_R):  # suneate
        f.add("legs", g(limb(lerp(knee, (knee[0], 708), 0.1), lerp(knee, (knee[0], 708), 0.6), 34, 28, black), "metal"))
    torso(f, black)
    # kusazuri: lamellar skirt plates
    for i in range(5):
        x0 = 196 + i * 22
        f.add("lower", g(poly([(x0, 378), (x0 + 24, 378), (x0 + 26 + (i - 2) * 4, 470), (x0 - 2 + (i - 2) * 4, 470)],
                              red), "metal"))
        for r in range(4):
            yy = 390 + r * 20
            f.add("lower", line((x0 + 1 + (i - 2) * r, yy), (x0 + 24 + (i - 2) * r, yy), gold, 2))
    # do: lacquered lamellar
    for r in range(6):
        yy = 210 + r * 26
        f.add("over", line((200 + r * 1.5, yy), (300 - r * 1.5, yy), red, 3.5))
    f.add("over", g(path("M206,190 Q250,176 294,190 L290,232 L210,232 Z", "#2a2a33"), "metal"))
    f.add("belt", g(poly([(206, 360), (294, 360), (296, 382), (204, 382)], gold)))
    neck(f)
    head(f, beard=mustache("#1b120c", droop=True))
    # kabuto + fukigaeshi + maedate
    x, y = HEAD
    f.add("hat", g(path(f"M{x-40},{y-6} Q{x-42},{y-62} {x},{y-64} Q{x+42},{y-62} {x+40},{y-6} Z", black), "metal"))
    for side in (-1, 1):
        f.add("hat", g(poly([(x + side * 36, y - 16), (x + side * 64, y - 30), (x + side * 60, y + 14), (x + side * 38, y + 4)],
                            red), "metal"))
    f.add("hat", g(path(f"M{x-50},{y+6} Q{x},{y+30} {x+50},{y+6} L{x+54},{y+40} Q{x},{y+56} {x-54},{y+40} Z", black),
                   "metal"))
    f.add("hat", g(path(f"M{x-6},{y-58} Q{x-50},{y-120} {x-62},{y-150} Q{x-30},{y-110} {x},{y-80} "
                         f"Q{x+30},{y-110} {x+62},{y-150} Q{x+50},{y-120} {x+6},{y-58} Z", gold), "metal"))
    f.add("hat", circ((x, y - 64), 9, red))
    # sode shoulder plates
    for cx in (176, 324):
        f.add("front", g(poly([(cx - 26, 172), (cx + 26, 172), (cx + 30, 246), (cx - 30, 246)], red), "metal"))
        for r in range(3):
            f.add("front", line((cx - 27, 194 + r * 18), (cx + 27, 194 + r * 18), black, 3))
    arm(f, "A", "up", black, bracer="#2e2e38")
    blade(f, "weapA", ARM_A["up"][2], -78, 250, width=11, curve=16, tsuba=True, grip="#efe6d2")
    arm(f, "B", "fwd", black, bracer="#2e2e38")
    return f


def shaolin():
    f = Fig("#d9a679")
    saf, sash = "#e88a1a", "#a2261c"
    legs(f, saf, boots="#efe3c8", boot_top=0.62)
    f.add("lower", g(path("M204,370 L296,370 L330,560 Q250,580 170,560 Z", saf)))
    torso(f, saf)
    f.add("over", g(path("M184,178 Q230,160 268,166 L300,330 L250,348 L212,214 Z", sash)))
    f.add("belt", g(poly([(206, 352), (294, 352), (296, 378), (204, 378)], sash)))
    neck(f)
    head(f, hair=None)
    x, y = HEAD
    for i in range(3):  # head marks
        f.add("head", circ((x - 8 + i * 8, y - 24), 2, "#8b5a3c", sw=0))
    f.add("front", g("".join(circ((206 + 11 * i, 186 + 6 * abs(i - 4)), 6.5, "#5b3a22", sw=1.6) for i in range(9))))
    arm(f, "A", "fwd", saf, fore=f.skin)
    arm(f, "B", "chest", saf, fore=f.skin)
    # bo staff held across body
    f.add("weapA", g(stick((40, 430), (430, 150), 11, "#8a5a2b")))
    return f


def terracotta():
    f = Fig("#a48366")
    clay, clay2, clay3 = "#9c7b5f", "#866548", "#b89878"
    legs(f, clay2, boots=clay, boot_top=0.75)
    f.add("lower", g(path("M202,372 L298,372 L316,470 L184,470 Z", clay3)))
    torso(f, clay)
    for r in range(7):  # armour plates with rivets
        for c in range(5):
            cx, cy = 214 + c * 18, 214 + r * 20
            f.add("over", g(f'<rect x="{cx-8}" y="{cy-8}" width="17" height="18" rx="2" fill="{clay3}" stroke="{OUT}" stroke-width="1.6"/>'))
            f.add("over", circ((cx, cy), 2, "#5a4330", sw=0))
    f.add("belt", g(poly([(206, 360), (294, 360), (296, 380), (204, 380)], clay2)))
    neck(f)
    x, y = HEAD
    head(f, beard=mustache("#5f4632"), brow="#4a3626", eyes="#3a2a1c")
    f.add("hat", g(hair_short("#5f4632") + ell((x + 14, y - 44), 15, 11, "#5f4632") +
                   path(f"M{x+4},{y-50} Q{x+14},{y-64} {x+24},{y-50}", "#6d533b")))
    arm(f, "A", "spear", clay, fore=clay2, hand=f.skin)
    spear(f, "weapA", ARM_A["spear"][2], -90, up=270, down=360, shaft="#5d4532", tip_fill="#7f8a7a")
    arm(f, "B", "hip", clay, fore=clay2, hand=f.skin)
    return f


def mongol():
    f = Fig("#cf9b6c")
    del_c, trim, fur = "#2b4f7c", "#c8a14a", "#6d4a2d"
    legs(f, "#5a3d27", boots="#3b2616", boot_top=0.35)
    f.add("lower", g(path("M200,370 L300,370 L334,580 L272,590 L250,470 L228,590 L166,580 Z", del_c)))
    torso(f, del_c)
    f.add("over", g(path("M200,184 L262,184 L232,392 L216,392 Z", trim)))
    f.add("belt", g(poly([(204, 352), (296, 352), (298, 376), (202, 376)], "#7b1e1e")))
    # quiver on hip
    f.add("back", g(poly([(300, 330), (344, 318), (362, 470), (322, 480)], "#6b3f1f")))
    for i in range(4):
        f.add("back", line((310 + i * 9, 330 - i * 2), (300 + i * 12, 268), "#d8c9a0", 3))
    neck(f)
    head(f, beard=mustache("#1d140e", droop=True))
    x, y = HEAD
    f.add("hat", g(path(f"M{x-42},{y-14} Q{x},{y-28} {x+42},{y-14} L{x+40},{y-2} Q{x},{y-14} {x-40},{y-2} Z", fur)
                   + path(f"M{x-30},{y-20} Q{x-14},{y-90} {x},{y-104} Q{x+14},{y-90} {x+30},{y-20} Z", "#9b2121")))
    f.add("hat", circ((x, y - 106), 6, trim))
    arm(f, "A", "chest", del_c)
    arm(f, "B", "bow", del_c)
    # composite (recurve) bow
    hx, hy = ARM_B["bow"][2]
    s = path(f"M{hx-26},{hy-150} Q{hx-4},{hy-130} {hx+10},{hy-70} Q{hx+18},{hy} {hx+10},{hy+70} Q{hx-4},{hy+130} {hx-26},{hy+150}",
             "none", sw=12, stroke=OUT)
    s += path(f"M{hx-26},{hy-150} Q{hx-4},{hy-130} {hx+10},{hy-70} Q{hx+18},{hy} {hx+10},{hy+70} Q{hx-4},{hy+130} {hx-26},{hy+150}",
              "none", sw=7, stroke="#7a4a20")
    s += line((hx - 26, hy - 150), (206, 300), "#e9e2cf", 1.8) + line((206, 300), (hx - 26, hy + 150), "#e9e2cf", 1.8)
    s += stick((200, 300), (hx + 40, hy - 2), 3, "#c9b48a") + poly([(hx + 40, hy - 8), (hx + 58, hy - 2), (hx + 40, hy + 4)], "#aab0b8", sw=1.5)
    f.add("weapB", g(s))
    return f


def gurkha():
    f = Fig("#b98258")
    khaki, olive = "#7d7449", "#5e5935"
    legs(f, khaki, boots="#2d2418", boot_top=0.62)
    torso(f, khaki)
    for xx in (226, 274):
        f.add("over", g(f'<rect x="{xx-17}" y="214" width="34" height="30" rx="3" fill="{olive}" stroke="{OUT}" stroke-width="2"/>'))
    f.add("over", line((250, 178), (250, 360), olive, 3))
    f.add("belt", g(poly([(206, 360), (294, 360), (296, 382), (204, 382)], "#4a3a22")))
    # kukri scabbard
    f.add("front", g(path("M262,372 Q300,380 316,418 Q290,400 260,392 Z", "#2b1c12")))
    neck(f)
    head(f, beard=mustache("#1b120c"))
    x, y = HEAD
    f.add("hat", g(ell((x, y - 32), 74, 13, olive) + path(f"M{x-34},{y-34} Q{x-32},{y-78} {x},{y-78} Q{x+32},{y-78} {x+34},{y-34} Z", olive)
                   + path(f"M{x-36},{y-38} Q{x},{y-30} {x+36},{y-38}", "none", sw=8, stroke="#3c2e1c")))
    f.add("hat", path(f"M{x+74},{y-32} Q{x+50},{y-74} {x+34},{y-54}", olive, sw=2.5))
    arm(f, "A", "up", khaki, fore=f.skin)
    # kukri: forward-curved blade
    hx, hy = ARM_A["up"][2]
    s = stick((hx + 6, hy + 26), (hx - 4, hy - 14), 11, "#4a2d16")
    s += path(f"M{hx-4},{hy-14} Q{hx-14},{hy-80} {hx+30},{hy-130} Q{hx+48},{hy-120} {hx+44},{hy-96} "
              f"Q{hx+14},{hy-64} {hx+10},{hy-14} Z", "url(#steel)", sw=2.6)
    f.add("weapA", g(s, "metal"))
    arm(f, "B", "fwd", khaki, fore=f.skin)
    return f


def zulu():
    f = Fig("#6a432c")
    hide, white = "#3a2a20", "#f1eadb"
    legs(f, f.skin, bare=True)
    for knee in (KNEE_L, KNEE_R):  # cow-tail leg tassels
        f.add("legs", g(path(f"M{knee[0]-22},{knee[1]-14} L{knee[0]+22},{knee[1]-14} L{knee[0]+18},{knee[1]+30} L{knee[0]-18},{knee[1]+30} Z", white)))
    torso(f, f.skin)
    f.add("over", path("M222,236 Q236,248 248,240 M252,240 Q264,248 278,236", "none", sw=2, stroke=darker(f.skin, 0.6)))
    f.add("lower", g(path("M200,366 L300,366 L310,460 L190,460 Z", "#5b3a22")))
    for i in range(8):
        f.add("lower", line((198 + i * 15, 372), (194 + i * 16, 458), "#2b1b12", 3))
    f.add("belt", g(poly([(204, 358), (296, 358), (298, 378), (202, 378)], white)))
    neck(f)
    head(f, eyes="#120c08", brow="#0f0a07")
    x, y = HEAD
    f.add("hat", g(path(f"M{x-34},{y-22} Q{x},{y-40} {x+34},{y-22} L{x+34},{y-8} Q{x},{y-26} {x-34},{y-8} Z", "#7a5a3a")))
    for i in range(5):
        a = math.radians(-150 + i * 30)
        f.add("hat", g(ell((x + 34 * math.cos(a) * 0.8, y - 46 + 20 * math.sin(a)), 7, 22, "#1a1a1a", rot=math.degrees(a) + 90)))
    arm(f, "A", "fwd", f.skin)
    spear(f, "weapA", ARM_A["fwd"][2], -32, up=110, down=90, head_len=80, head_w=24, shaft="#7a5430")
    arm(f, "B", "shield", f.skin)
    # isihlangu: tall cowhide oval shield
    c = (338, 310)
    s = ell(c, 70, 140, white)
    for (dx, dy, rx, ry) in ((-30, -70, 26, 22), (18, -10, 30, 26), (-22, 60, 24, 30), (30, 90, 18, 16), (36, -88, 14, 12)):
        s += ell((c[0] + dx, c[1] + dy), rx, ry, "#2b1b12", sw=0)
    s += stick((c[0], c[1] - 170), (c[0], c[1] + 160), 9, "#7a5430")
    for k in range(6):
        s += line((c[0] - 10, c[1] - 110 + k * 44), (c[0] + 10, c[1] - 96 + k * 44), "#2b1b12", 4)
    f.add("weapB", g(s))
    return f


def maasai():
    f = Fig("#5a3826")
    red = "#c3202a"
    legs(f, f.skin, bare=True)
    torso(f, f.skin)
    # shuka (red plaid cloth) over one shoulder
    f.add("over", g(path("M300,176 L196,300 L194,520 L306,520 L310,380 L314,200 Z", red)))
    for i in range(6):
        f.add("over", line((198, 330 + i * 32), (306, 330 + i * 32), "#1f2a6a", 3))
    for i in range(4):
        f.add("over", line((214 + i * 26, 300), (214 + i * 26, 520), "#1f2a6a", 2.5))
    # beaded collar
    for k, col in enumerate(("#f2f2f2", "#1e64c8", "#e8b923", "#c3202a")):
        f.add("front", path(f"M{204+k*4},{160} Q250,{206+k*10} {296-k*4},{160}", "none", sw=6, stroke=col))
    neck(f)
    head(f, eyes="#120c08", brow="#0f0a07")
    x, y = HEAD
    hair = "#b23a1c"  # ochre-dyed braids
    f.add("hat", g(path(f"M{x-30},{y-4} Q{x-34},{y-46} {x},{y-46} Q{x+34},{y-46} {x+30},{y-4} Q{x+18},{y-30} {x},{y-32} Q{x-18},{y-30} {x-30},{y-4} Z", hair)))
    for i in range(7):
        xx = x - 30 + i * 10
        f.add("hat", line((xx, y - 10), (xx - 6 + i * 2, y + 50), hair, 5))
    f.add("head", circ((x - 30, y + 14), 6, "#e8b923", sw=1.5) + circ((x + 30, y + 14), 6, "#e8b923", sw=1.5))
    arm(f, "A", "spear", f.skin)
    spear(f, "weapA", ARM_A["spear"][2], -90, up=330, down=340, head_len=110, head_w=16, shaft="#3a2a1c")
    arm(f, "B", "shield", f.skin)
    c = (340, 300)
    s = ell(c, 58, 104, "#efe3c8") + ell(c, 46, 90, red, sw=2)
    s += path(f"M{c[0]},{c[1]-90} L{c[0]},{c[1]+90}", "none", sw=6, stroke="#111")
    s += ell((c[0], c[1] - 40), 16, 24, "#111", sw=0) + ell((c[0], c[1] + 40), 16, 24, "#111", sw=0) + circ(c, 10, "#efe3c8")
    f.add("weapB", g(s))
    return f


def mamluk():
    f = Fig("#c99a6e")
    robe, mail, gold = "#7a1c2a", "url(#mail)", "#d2a84a"
    legs(f, "#efe3c8", boots="#8b2b1c", boot_top=0.45)
    f.add("lower", g(path("M198,360 L302,360 L330,600 L170,600 Z", robe)))
    torso(f, mail)
    f.add("over", g(path("M200,250 L300,250 L298,360 L202,360 Z", robe)))
    f.add("over", line((250, 250), (250, 360), gold, 4))
    f.add("belt", g(poly([(202, 352), (298, 352), (300, 376), (200, 376)], gold)))
    neck(f)
    head(f, beard=beard_full("#1e140d"))
    x, y = HEAD
    # spiked helmet wrapped by turban
    f.add("hat", g(path(f"M{x-30},{y-20} Q{x-26},{y-70} {x},{y-104} Q{x+26},{y-70} {x+30},{y-20} Z", "url(#steel)"), "metal"))
    f.add("hat", g(path(f"M{x-40},{y-10} Q{x},{y-44} {x+40},{y-10} Q{x+44},{y-30} {x+30},{y-44} Q{x},{y-62} {x-30},{y-44} Q{x-44},{y-30} {x-40},{y-10} Z", "#f2ecdc")))
    f.add("hat", path(f"M{x-36},{y-24} Q{x},{y-46} {x+36},{y-24}", "none", sw=2, stroke="#b8ae96"))
    f.add("hat", line((x - 2, y - 10), (x - 2, y + 22), "url(#steel)", 6))
    arm(f, "A", "up", mail, bracer="url(#steel)")
    blade(f, "weapA", ARM_A["up"][2], -60, 220, width=16, curve=-34, guard=gold)
    arm(f, "B", "shield", mail, bracer="url(#steel)")
    em = "".join(path(f"M{350},{310} L{350+60*math.cos(math.radians(a))},{310+60*math.sin(math.radians(a))}", "none", sw=3, stroke=gold)
                 for a in range(0, 360, 30))
    round_shield(f, (350, 310), 80, "#1f5a3a", rim=gold, emblem=em)
    return f


def immortal():
    f = Fig("#b8875e")
    robe, robe2, gold = "#5b2b82", "#d7b53e", "#d7b53e"
    legs(f, robe, boots="#c9a96a", boot_top=0.82)
    f.add("lower", g(path("M200,360 L300,360 L322,690 L178,690 Z", robe)))
    for i in range(6):
        f.add("lower", circ((214 + (i % 3) * 36, 450 + (i // 3) * 110), 7, gold, sw=1.5))
    torso(f, robe)
    f.add("over", g(path("M200,250 L300,250 L298,360 L202,360 Z", "url(#scale)")))
    f.add("belt", g(poly([(202, 352), (298, 352), (300, 376), (200, 376)], gold)))
    neck(f)
    x, y = HEAD
    head(f, beard=g(path(f"M{x-24},{y+14} Q{x-24},{y+80} {x},{y+94} Q{x+24},{y+80} {x+24},{y+14} Q{x},{y+30} {x-24},{y+14} Z", "#1a120c")
                     + "".join(path(f"M{x-16+i*8},{y+40} Q{x-14+i*8},{y+60} {x-16+i*8},{y+80}", "none", sw=1.4, stroke="#3d2c20") for i in range(5))))
    # fluted tiara / cloth headdress
    f.add("hat", g(path(f"M{x-34},{y-8} L{x-30},{y-70} Q{x},{y-80} {x+30},{y-70} L{x+34},{y-8} Q{x},{y-24} {x-34},{y-8} Z", "#efe6cf")))
    for i in range(6):
        f.add("hat", line((x - 26 + i * 10.5, y - 66), (x - 28 + i * 11, y - 18), "#b9ae94", 2))
    f.add("hat", g(path(f"M{x-34},{y-8} Q{x-40},{y+30} {x-28},{y+50} L{x-22},{y+10} Z", "#efe6cf")))
    arm(f, "A", "spear", robe, bracer=gold)
    top, tip = spear(f, "weapA", ARM_A["spear"][2], -90, up=280, down=330, shaft="#5a3d22", tip_fill="url(#steel)")
    f.add("weapA", circ((ARM_A["spear"][2][0], ARM_A["spear"][2][1] + 330), 14, "url(#gold)"))  # pomegranate butt
    arm(f, "B", "shield", robe, bracer=gold)
    # spara: wicker violin-shaped shield
    c = (340, 320)
    s = path(f"M{c[0]-50},{c[1]-120} Q{c[0]},{c[1]-140} {c[0]+50},{c[1]-120} Q{c[0]+30},{c[1]} {c[0]+50},{c[1]+120} "
             f"Q{c[0]},{c[1]+140} {c[0]-50},{c[1]+120} Q{c[0]-30},{c[1]} {c[0]-50},{c[1]-120} Z", "url(#wicker)")
    f.add("weapB", g(s))
    return f


def janissary():
    f = Fig("#d0a079")
    coat, inner, gold = "#1f4e9c", "#b42024", "#d9b048"
    legs(f, "#b42024", boots="#d8a33a", boot_top=0.6)
    f.add("lower", g(path("M196,360 L304,360 L336,640 L264,640 L250,420 L236,640 L164,640 Z", coat)))
    torso(f, inner)
    f.add("over", g(path("M184,178 L228,180 L218,392 L198,392 Z", coat) + path("M316,178 L272,180 L282,392 L302,392 Z", coat)))
    for i in range(6):
        f.add("over", circ((250, 206 + i * 26), 4.5, gold, sw=1.2))
    f.add("belt", g(poly([(202, 350), (298, 350), (300, 382), (200, 382)], "#e9d8a6")))
    f.add("front", g(path("M218,362 Q236,400 222,430 L232,432 Q246,400 230,362 Z", "#3a2416")))  # yatagan hilt
    neck(f)
    head(f, beard=mustache("#1d140e", droop=True))
    x, y = HEAD
    # börk: tall white felt cap folding down the back + spoon holder
    f.add("hat", g(path(f"M{x-32},{y-16} Q{x-34},{y-120} {x+6},{y-140} Q{x+60},{y-120} {x+78},{y+60} L{x+56},{y+64} "
                         f"Q{x+44},{y-70} {x+30},{y-20} Z", "#f4efe2")))
    f.add("hat", g(path(f"M{x-36},{y-10} Q{x},{y-34} {x+36},{y-10} L{x+34},{y-26} Q{x},{y-50} {x-34},{y-26} Z", gold), "metal"))
    f.add("hat", g(ell((x, y - 52), 7, 20, gold), "metal"))
    arm(f, "A", "chest", coat)
    arm(f, "B", "fwd", coat)
    musket(f, "weapB", (178, 340), (452, 110), bayonet=0)
    return f


def spartan():
    f = Fig("#c58a5e")
    red, bronze = "#a3161a", "url(#bronze)"
    legs(f, f.skin, bare=True)
    for knee, ank in ((KNEE_L, ANK_L), (KNEE_R, ANK_R)):  # greaves
        f.add("legs", g(limb(lerp(knee, ank, -0.05), lerp(knee, ank, 0.85), 40, 26, bronze), "metal"))
    sandals(f)
    # red cloak behind
    f.add("back", g(path("M184,178 Q120,420 110,700 Q250,740 390,700 Q380,420 316,178 Z", red)))
    f.add("lower", g(path("M202,366 L298,366 L312,452 L188,452 Z", "#e9dfc7")))
    for i in range(7):  # pteruges
        f.add("lower", g(f'<rect x="{196+i*15}" y="368" width="14" height="60" rx="2" fill="#c8b28a" stroke="{OUT}" stroke-width="1.6"/>'))
    torso(f, bronze)
    f.add("over", path("M214,226 Q232,246 248,234 M252,234 Q268,246 286,226 M226,280 Q250,292 274,280 M228,312 Q250,322 272,312",
                       "none", sw=2.4, stroke="#6b4a18"))
    neck(f)
    head(f, beard=beard_full("#2b1d13"))
    x, y = HEAD
    # corinthian helmet with transverse crest
    f.add("hat", g(path(f"M{x-36},{y+40} L{x-36},{y-20} Q{x-36},{y-62} {x},{y-64} Q{x+36},{y-62} {x+36},{y-20} L{x+36},{y+40} "
                         f"L{x+12},{y+44} L{x+12},{y+6} L{x+4},{y+6} L{x+4},{y+24} L{x-4},{y+24} L{x-4},{y+6} L{x-12},{y+6} L{x-12},{y+44} Z",
                         bronze), "metal"))
    f.add("hat", ell((x - 13, y - 2), 7, 4, "#120c08", sw=0) + ell((x + 13, y - 2), 7, 4, "#120c08", sw=0))
    f.add("hat", g(path(f"M{x-70},{y-60} Q{x},{y-150} {x+70},{y-60} Q{x},{y-96} {x-70},{y-60} Z", red)))
    f.add("hat", stick((x - 4, y - 64), (x - 4, y - 92), 6, "#7a5a20"))
    arm(f, "A", "up", f.skin)
    spear(f, "weapA", ARM_A["up"][2], -70, up=150, down=230, head_len=70, shaft="#6a4a2a", tip_fill=bronze)
    arm(f, "B", "shield", f.skin)
    lam = path("M300,370 L350,250 L400,370", "none", sw=18, stroke="#a3161a")
    round_shield(f, (350, 315), 108, bronze, rim="url(#bronze)", boss=None, emblem=lam)
    return f


def legionary():
    f = Fig("#c99a70")
    red, steel, gold = "#a3161a", "url(#steel)", "#cf9f38"
    legs(f, f.skin, bare=True)
    sandals(f, "#4a2c16")
    f.add("lower", g(path("M200,360 L300,360 L312,470 L188,470 Z", red)))
    for i in range(6):  # pteruges strips
        f.add("lower", g(f'<rect x="{204+i*16}" y="376" width="12" height="70" rx="2" fill="#6b4a2a" stroke="{OUT}" stroke-width="1.5"/>'))
    torso(f, red)
    for r in range(6):  # lorica segmentata hoops
        f.add("over", g(path(f"M196,{230+r*22} Q250,{240+r*22} 304,{230+r*22} L304,{252+r*22} Q250,{262+r*22} 196,{252+r*22} Z",
                             steel, sw=2), "metal"))
    f.add("over", g(path("M200,178 Q250,166 300,178 L300,232 Q250,244 200,232 Z", steel), "metal"))
    f.add("belt", g(poly([(202, 360), (298, 360), (300, 380), (200, 380)], "#5b3a1e")))
    neck(f)
    head(f)
    x, y = HEAD
    # galea helmet with cheek guards and red crest
    f.add("hat", g(path(f"M{x-34},{y-4} Q{x-36},{y-56} {x},{y-58} Q{x+36},{y-56} {x+34},{y-4} Z", steel), "metal"))
    f.add("hat", g(path(f"M{x-34},{y-6} L{x-30},{y+34} L{x-18},{y+30} L{x-20},{y-2} Z", steel) +
                   path(f"M{x+34},{y-6} L{x+30},{y+34} L{x+18},{y+30} L{x+20},{y-2} Z", steel), "metal"))
    f.add("hat", g(path(f"M{x-40},{y-14} L{x+40},{y-14} L{x+44},{y-4} L{x-44},{y-4} Z", gold), "metal"))
    f.add("hat", g(path(f"M{x-8},{y-58} Q{x-14},{y-112} {x+30},{y-120} Q{x+60},{y-110} {x+60},{y-70} Q{x+30},{y-96} {x+8},{y-58} Z", red)))
    arm(f, "A", "fwd", red, fore=f.skin)
    blade(f, "weapA", ARM_A["fwd"][2], -40, 120, width=18, guard="#8a6a3a", guard_w=24)
    arm(f, "B", "shield", red, fore=f.skin)
    c = (346, 320)
    s = path(f"M{c[0]-62},{c[1]-140} Q{c[0]},{c[1]-150} {c[0]+62},{c[1]-140} L{c[0]+62},{c[1]+140} Q{c[0]},{c[1]+150} {c[0]-62},{c[1]+140} Z", red)
    s += path(f"M{c[0]-50},{c[1]-126} Q{c[0]},{c[1]-136} {c[0]+50},{c[1]-126} L{c[0]+50},{c[1]+126} Q{c[0]},{c[1]+136} {c[0]-50},{c[1]+126} Z",
              "none", sw=3, stroke=gold)
    for sgn in (-1, 1):
        s += path(f"M{c[0]},{c[1]+sgn*24} Q{c[0]+40},{c[1]+sgn*70} {c[0]+36},{c[1]+sgn*116} M{c[0]},{c[1]+sgn*24} Q{c[0]-40},{c[1]+sgn*70} {c[0]-36},{c[1]+sgn*116}",
                  "none", sw=4, stroke=gold)
    s += circ(c, 22, "url(#gold)")
    f.add("weapB", g(s, "metal"))
    return f


def conquistador():
    f = Fig("#dcae88")
    steel, doublet, gold = "url(#steel)", "#8a1f22", "#cfa33a"
    legs(f, "#d9c9a5", lower="#d9c9a5", boots="#3d2a1a", boot_top=0.05)
    f.add("lower", g(path("M196,356 Q250,350 304,356 L318,440 Q250,460 182,440 Z", doublet)))
    for i in range(6):
        f.add("lower", line((200 + i * 20, 362), (192 + i * 23, 444), "#5a1214", 3))
    torso(f, steel)
    f.add("over", path("M250,180 L250,372", "none", sw=3, stroke="#7f8790"))
    f.add("over", g(path("M184,178 Q250,150 316,178 L310,200 Q250,184 190,200 Z", "url(#steel)"), "metal"))
    f.add("belt", g(poly([(204, 360), (296, 360), (298, 378), (202, 378)], "#3d2a1a")))
    neck(f)
    head(f, beard=g(path(f"M{HEAD[0]-10},{HEAD[1]+30} Q{HEAD[0]},{HEAD[1]+70} {HEAD[0]+10},{HEAD[1]+30} Z", "#3a2516")) + mustache("#3a2516"))
    x, y = HEAD
    # morion helmet with comb and upturned brim
    f.add("hat", g(path(f"M{x-74},{y-6} Q{x-60},{y-26} {x-34},{y-30} Q{x-32},{y-66} {x},{y-68} Q{x+32},{y-66} {x+34},{y-30} "
                         f"Q{x+60},{y-26} {x+74},{y-6} Q{x+40},{y-14} {x},{y-18} Q{x-40},{y-14} {x-74},{y-6} Z", steel), "metal"))
    f.add("hat", g(path(f"M{x-30},{y-50} Q{x},{y-118} {x+30},{y-50} Z", steel), "metal"))
    f.add("hat", ell((x + 30, y - 70), 8, 26, "#f0e6d0", rot=30))
    arm(f, "A", "up", steel, bracer="#9aa3ad")
    blade(f, "weapA", ARM_A["up"][2], -75, 260, width=9, guard=gold, guard_w=40)
    arm(f, "B", "shield", steel)
    em = "".join(circ((350 + 54 * math.cos(math.radians(a)), 315 + 54 * math.sin(math.radians(a))), 5, gold, sw=1.2) for a in range(0, 360, 30))
    round_shield(f, (350, 315), 78, "url(#steel)", rim=gold, emblem=em)
    return f


def longbowman():
    f = Fig("#e0b08c")
    tunic, hood = "#3e6b33", "#6b4a2a"
    legs(f, "#8a6b44", boots="#3b2a1a", boot_top=0.45)
    f.add("lower", g(path("M198,356 L302,356 L320,480 L180,480 Z", tunic)))
    torso(f, tunic)
    f.add("over", g(path("M196,250 L304,250 L300,360 L200,360 Z", "#e7dcc2")))
    for i in range(3):
        f.add("over", path(f"M234,{262+i*30} L250,{282+i*30} L266,{262+i*30}", "none", sw=8, stroke="#a3161a"))
    f.add("belt", g(poly([(202, 356), (298, 356), (300, 374), (200, 374)], "#4a2f18")))
    # quiver on back
    f.add("back", g(poly([(286, 160), (318, 150), (350, 360), (318, 370)], "#6b4a2a")))
    for i in range(5):
        f.add("back", line((290 + i * 7, 158 - i * 2), (300 + i * 7, 110 - i * 3), "#ece3cc", 4))
    neck(f)
    head(f, beard=beard_full("#6e4a25"))
    x, y = HEAD
    f.add("hat", g(path(f"M{x-44},{y+40} Q{x-50},{y-66} {x},{y-60} Q{x+50},{y-66} {x+44},{y+40} L{x+30},{y+50} "
                         f"Q{x+36},{y-30} {x},{y-34} Q{x-36},{y-30} {x-30},{y+50} Z", hood)))
    f.add("hat", g(ell((x, y - 40), 64, 13, "url(#steel)") + path(f"M{x-40},{y-42} Q{x},{y-90} {x+40},{y-42} Z", "url(#steel)"), "metal"))
    arm(f, "A", "chest", tunic)
    arm(f, "B", "bow", tunic)
    bow(f, "weapB", ARM_B["bow"][2], h=560, color="#8a5a24", bend=50)
    hx, hy = ARM_B["bow"][2]
    f.add("weapB", line((hx - 6, hy - 280), (206, 300), "#ece3cc", 1.8) + line((206, 300), (hx - 6, hy + 280), "#ece3cc", 1.8)
          + stick((200, 300), (hx + 50, hy - 2), 3, "#c9b48a") + poly([(hx + 50, hy - 8), (hx + 70, hy - 2), (hx + 50, hy + 4)], "#aab0b8", sw=1.5))
    return f


def viking():
    f = Fig("#e8bc98")
    tunic = "#3f5a7a"
    legs(f, "#6b5a46", boots="#4a3220", boot_top=0.5)
    for knee, ank in ((KNEE_L, ANK_L), (KNEE_R, ANK_R)):  # leg wraps
        for k in range(5):
            a = lerp(knee, ank, 0.05 + k * 0.1)
            f.add("legs", line((a[0] - 15, a[1]), (a[0] + 15, a[1] + 8), "#3a2e22", 3))
    f.add("lower", g(path("M198,356 L302,356 L322,500 L178,500 Z", "url(#mail)")))
    torso(f, "url(#mail)")
    f.add("over", g(path("M182,176 Q140,200 160,250 L200,220 Z", "#7a5a3a") + path("M318,176 Q360,200 340,250 L300,220 Z", "#7a5a3a")))
    f.add("belt", g(poly([(202, 356), (298, 356), (300, 376), (200, 376)], "#4a3220") + circ((250, 366), 8, "url(#gold)")))
    neck(f)
    x, y = HEAD
    head(f, beard=g(path(f"M{x-28},{y+4} Q{x-30},{y+70} {x-8},{y+104} L{x},{y+86} L{x+8},{y+104} Q{x+30},{y+70} {x+28},{y+4} "
                          f"Q{x+18},{y+28} {x},{y+24} Q{x-18},{y+28} {x-28},{y+4} Z", "#b8661f")) + mustache("#a65a1a"),
         brow="#9b5418")
    f.add("hat", g(path(f"M{x-34},{y-4} Q{x-36},{y-70} {x},{y-74} Q{x+36},{y-70} {x+34},{y-4} Z", "url(#steel)")
                   + path(f"M{x-4},{y-12} L{x+4},{y-12} L{x+5},{y+24} L{x-5},{y+24} Z", "url(#steel)")
                   + path(f"M{x-36},{y-10} L{x+36},{y-10}", "none", sw=6, stroke="#8a6a3a")
                   + path(f"M{x},{y-74} L{x},{y-10}", "none", sw=4, stroke="#8a6a3a"), "metal"))
    for sx in (-1, 1):
        f.add("hat", g(path(f"M{x+sx*30},{y+4} Q{x+sx*44},{y+40} {x+sx*38},{y+80} L{x+sx*28},{y+50} Z", "#c47024")))
    arm(f, "A", "up", tunic, fore=f.skin, bracer="#5a3f28")
    hx, hy = ARM_A["up"][2]
    s = stick((hx + 8, hy + 50), (hx - 16, hy - 140), 10, "#7a5430")
    s += path(f"M{hx-14},{hy-130} Q{hx-70},{hy-150} {hx-84},{hy-108} Q{hx-60},{hy-100} {hx-12},{hy-104} Z", "url(#steel)", sw=2.6)
    f.add("weapA", g(s, "metal"))
    arm(f, "B", "shield", tunic, fore=f.skin)
    c = (350, 315)
    em = "".join(path(f"M{c[0]},{c[1]} L{c[0]+90*math.cos(math.radians(a))},{c[1]+90*math.sin(math.radians(a))} "
                      f"L{c[0]+90*math.cos(math.radians(a+30))},{c[1]+90*math.sin(math.radians(a+30))} Z", "#c8b48c", sw=0)
                 for a in range(0, 360, 60))
    round_shield(f, c, 100, "#9b2a22", rim="#5a3f28", emblem=em)
    return f


def teutonic():
    f = Fig("#e0b896")
    white, black, steel = "#f2efe6", "#151515", "url(#steel)"
    legs(f, steel, boots="#8f98a2", boot_top=0.82)
    f.add("lower", g(path("M196,350 L304,350 L340,640 L160,640 Z", white)))
    torso(f, white)
    f.add("over", g(poly([(240, 200), (260, 200), (260, 252), (296, 252), (296, 272), (260, 272), (260, 340), (240, 340),
                          (240, 272), (204, 272), (204, 252), (240, 252)], black, sw=1.5)))
    f.add("belt", g(poly([(200, 346), (300, 346), (302, 366), (198, 366)], "#3b2a1a")))
    neck(f)
    head(f, face=False, ears=False)
    x, y = HEAD
    # great helm
    f.add("hat", g(path(f"M{x-38},{y+52} L{x-40},{y-30} Q{x-38},{y-64} {x},{y-66} Q{x+38},{y-64} {x+40},{y-30} L{x+38},{y+52} Q{x},{y+60} {x-38},{y+52} Z",
                         steel), "metal"))
    f.add("hat", poly([(x - 34, y - 6), (x + 34, y - 6), (x + 34, y + 2), (x - 34, y + 2)], "#0d0d0d", sw=0))
    f.add("hat", poly([(x - 4, y - 50), (x + 4, y - 50), (x + 4, y + 50), (x - 4, y + 50)], "url(#gold)", sw=1))
    for i in range(4):
        f.add("hat", circ((x + 18, y + 14 + i * 9), 2.2, "#111", sw=0) + circ((x - 18, y + 14 + i * 9), 2.2, "#111", sw=0))
    arm(f, "A", "fwd", steel, bracer="#aab2bb")
    blade(f, "weapA", ARM_A["fwd"][2], -58, 250, width=13, guard="#7d858f", guard_w=48)
    arm(f, "B", "shield", steel)
    c = (346, 300)
    s = path(f"M{c[0]-74},{c[1]-110} L{c[0]+74},{c[1]-110} L{c[0]+74},{c[1]-10} Q{c[0]+60},{c[1]+90} {c[0]},{c[1]+140} "
             f"Q{c[0]-60},{c[1]+90} {c[0]-74},{c[1]-10} Z", white)
    s += poly([(c[0] - 12, c[1] - 104), (c[0] + 12, c[1] - 104), (c[0] + 12, c[1] - 40), (c[0] + 70, c[1] - 40), (c[0] + 70, c[1] - 16),
               (c[0] + 12, c[1] - 16), (c[0] + 12, c[1] + 126), (c[0] - 12, c[1] + 126), (c[0] - 12, c[1] - 16), (c[0] - 70, c[1] - 16),
               (c[0] - 70, c[1] - 40), (c[0] - 12, c[1] - 40)], black, sw=0)
    f.add("weapB", g(s))
    return f


def knight():
    f = Fig("#e0b896")
    blue, gold, steel = "#1f3f9a", "#e0b93a", "url(#steel)"
    legs(f, steel, boots="#8f98a2", boot_top=0.8)
    f.add("lower", g(path("M196,350 L304,350 L330,560 L170,560 Z", blue)))
    torso(f, blue)
    for (fx, fy) in ((226, 230), (274, 230), (250, 300)):
        f.add("over", fleur(fx, fy, 0.7, gold))
    f.add("belt", g(poly([(200, 346), (300, 346), (302, 366), (198, 366)], "#3b2a1a")))
    neck(f)
    head(f, face=False, ears=False)
    x, y = HEAD
    # bascinet with visor + plume
    f.add("hat", g(path(f"M{x-36},{y+50} L{x-38},{y-20} Q{x-34},{y-70} {x},{y-84} Q{x+34},{y-70} {x+38},{y-20} L{x+36},{y+50} Z", steel), "metal"))
    f.add("hat", g(path(f"M{x-34},{y-14} Q{x},{y-26} {x+34},{y-14} L{x+28},{y+30} Q{x},{y+70} {x-28},{y+30} Z", "url(#steel)"), "metal"))
    f.add("hat", path(f"M{x-24},{y-2} L{x+24},{y-2}", "none", sw=3, stroke="#111"))
    f.add("hat", g(path(f"M{x},{y-80} Q{x+40},{y-140} {x+90},{y-120} Q{x+50},{y-110} {x+10},{y-70} Z", "#f2efe6")))
    f.add("front", g(path("M188,170 Q250,150 312,170 L316,190 Q250,174 184,190 Z", "url(#mail)")))
    arm(f, "A", "up", steel, bracer="#aab2bb")
    blade(f, "weapA", ARM_A["up"][2], -80, 260, width=13, guard=gold, guard_w=46)
    arm(f, "B", "shield", steel)
    c = (346, 300)
    s = path(f"M{c[0]-72},{c[1]-104} L{c[0]+72},{c[1]-104} L{c[0]+72},{c[1]-10} Q{c[0]+60},{c[1]+90} {c[0]},{c[1]+136} "
             f"Q{c[0]-60},{c[1]+90} {c[0]-72},{c[1]-10} Z", blue)
    s += fleur(c[0] - 34, c[1] - 56, 0.8, gold) + fleur(c[0] + 34, c[1] - 56, 0.8, gold) + fleur(c[0], c[1] + 30, 1.0, gold)
    f.add("weapB", g(s))
    return f


def fleur(x, y, s, col):
    return path(f"M{x},{y-30*s} Q{x+10*s},{y-14*s} {x+4*s},{y+4*s} L{x+16*s},{y+4*s} Q{x+30*s},{y-10*s} {x+24*s},{y-20*s} "
                f"Q{x+34*s},{y-6*s} {x+18*s},{y+12*s} L{x+6*s},{y+12*s} L{x+6*s},{y+26*s} L{x-6*s},{y+26*s} L{x-6*s},{y+12*s} "
                f"L{x-18*s},{y+12*s} Q{x-34*s},{y-6*s} {x-24*s},{y-20*s} Q{x-30*s},{y-10*s} {x-16*s},{y+4*s} L{x-4*s},{y+4*s} "
                f"Q{x-10*s},{y-14*s} {x},{y-30*s} Z", col, sw=1.4)


def musketeer():
    f = Fig("#e2b48c")
    blue, silver = "#2c5fc2", "#e8ecf2"
    legs(f, "#6b1f2a", boots="#3a2716", boot_top=0.0)
    for ank, kx in ((ANK_L, KNEE_L), (ANK_R, KNEE_R)):  # bucket-top boots
        f.add("legs", g(path(f"M{kx[0]-30},{kx[1]-30} L{kx[0]+30},{kx[1]-30} L{kx[0]+18},{kx[1]+30} L{kx[0]-18},{kx[1]+30} Z", "#3a2716")))
    torso(f, "#c7a24a")
    # cassock (tabard) with silver cross
    f.add("over", g(path("M196,176 L304,176 L312,470 L188,470 Z", blue)))
    f.add("over", poly([(244, 220), (256, 220), (256, 268), (290, 268), (290, 280), (256, 280), (256, 360), (244, 360), (244, 280),
                        (210, 280), (210, 268), (244, 268)], silver, sw=1.5))
    for sx in (190, 310):
        f.add("over", path(f"M{sx},{200} L{sx},{460}", "none", sw=5, stroke=silver))
    f.add("front", g(path("M206,166 Q250,190 294,166 L300,186 Q250,214 200,186 Z", "#f6f1e6")))  # lace collar
    f.add("belt", g(path("M196,190 L304,350 L298,364 L190,204 Z", "#5a3a1a")))  # baldric
    neck(f)
    x, y = HEAD
    head(f, beard=g(path(f"M{x-6},{y+34} L{x},{y+60} L{x+6},{y+34} Z", "#3a2516")) + mustache("#3a2516"))
    f.add("head", g(path(f"M{x-30},{y-10} Q{x-44},{y+40} {x-36},{y+70} L{x-24},{y+40} Z", "#3a2516") +
                    path(f"M{x+30},{y-10} Q{x+44},{y+40} {x+36},{y+70} L{x+24},{y+40} Z", "#3a2516")))
    # wide-brimmed hat with plume
    f.add("hat", g(ell((x, y - 34), 82, 16, "#22222a", rot=-6) + path(f"M{x-34},{y-36} Q{x-30},{y-84} {x},{y-84} Q{x+30},{y-84} {x+34},{y-36} Z", "#22222a")))
    f.add("hat", g(path(f"M{x+20},{y-70} Q{x-40},{y-130} {x-110},{y-80} Q{x-50},{y-98} {x+10},{y-56} Z", "#f2efe6")))
    arm(f, "A", "fwd", blue, fore="#c7a24a")
    blade(f, "weapA", ARM_A["fwd"][2], -28, 260, width=6, guard="#cfd3d8", guard_w=30)
    f.add("weapA", g(path(f"M{ARM_A['fwd'][2][0]+4},{ARM_A['fwd'][2][1]-18} Q{ARM_A['fwd'][2][0]+28},{ARM_A['fwd'][2][1]-4} {ARM_A['fwd'][2][0]+10},{ARM_A['fwd'][2][1]+16}",
                          "none", sw=3, stroke="#cfd3d8"), "metal"))
    arm(f, "B", "hip", blue, fore="#c7a24a")
    return f


def grenadier():
    f = Fig("#e2b48c")
    blue, red, white = "#1f2f6b", "#b51f24", "#f4f1e8"
    legs(f, white, boots="#141414", boot_top=0.25)
    torso(f, white)
    # long coat with tails
    f.add("lower", g(path("M196,340 L232,340 L214,600 L180,590 Z", blue) + path("M304,340 L268,340 L286,600 L320,590 Z", blue)))
    f.add("over", g(path("M184,176 L234,176 L222,350 L196,350 Z", blue) + path("M316,176 L266,176 L278,350 L304,350 Z", blue)))
    f.add("over", g(path("M222,182 L250,180 L250,290 L226,290 Z", white) + path("M278,182 L250,180 L250,290 L274,290 Z", white)))
    for i in range(5):
        f.add("over", circ((231, 196 + i * 20), 3.5, "url(#gold)", sw=1) + circ((269, 196 + i * 20), 3.5, "url(#gold)", sw=1))
    f.add("belt", g(path("M190,186 L310,370 L300,382 L182,198 Z", white) + path("M310,186 L190,370 L200,382 L318,198 Z", white)))
    for sx in (176, 324):  # red epaulettes
        f.add("front", g(ell((sx, 182), 26, 12, red) + "".join(line((sx - 20 + k * 6, 188), (sx - 22 + k * 6.5, 206), red, 3) for k in range(8))))
    neck(f)
    head(f, beard=mustache("#2b1d13"))
    x, y = HEAD
    # bearskin
    f.add("hat", g(path(f"M{x-38},{y-6} Q{x-52},{y-150} {x},{y-156} Q{x+52},{y-150} {x+38},{y-6} Q{x},{y-20} {x-38},{y-6} Z", "url(#fur)")))
    f.add("hat", g(path(f"M{x+18},{y-140} L{x+40},{y-130} L{x+36},{y-90} L{x+22},{y-100} Z", red)))
    f.add("hat", g(ell((x - 34, y - 70), 7, 18, red)))
    arm(f, "A", "chest", blue)
    arm(f, "B", "fwd", blue)
    musket(f, "weapB", (178, 360), (430, 30), bayonet=90)
    return f


def jaguar():
    f = Fig("#a8693e")
    pelt = "url(#jaguar)"
    legs(f, pelt, lower=pelt, bare=True)
    sandals(f, "#c9a56a")
    torso(f, pelt)
    f.add("belt", g(poly([(202, 352), (298, 352), (300, 376), (200, 376)], "#c41e2a")))
    f.add("lower", g(path("M222,370 L278,370 L270,450 L230,450 Z", "#c41e2a")))
    neck(f)
    head(f)
    x, y = HEAD
    # jaguar head helmet: open jaws framing the face
    f.add("hat", g(path(f"M{x-46},{y+30} Q{x-56},{y-56} {x},{y-70} Q{x+56},{y-56} {x+46},{y+30} L{x+34},{y+16} Q{x+36},{y-34} {x},{y-38} "
                         f"Q{x-36},{y-34} {x-34},{y+16} Z", pelt)))
    for sx in (-1, 1):
        f.add("hat", g(poly([(x + sx * 24, y - 64), (x + sx * 40, y - 88), (x + sx * 44, y - 56)], pelt)))
        f.add("hat", ell((x + sx * 18, y - 52), 9, 5, "#e8c23a", sw=1.5) + ell((x + sx * 18, y - 52), 2.5, 4, "#111", sw=0))
    for i in range(5):
        f.add("hat", poly([(x - 30 + i * 15, y - 36), (x - 24 + i * 15, y - 36), (x - 27 + i * 15, y - 24)], "#fff", sw=1))
    # feather plume
    for i, col in enumerate(("#1d8f5a", "#2fb36f", "#1d8f5a", "#e8c23a", "#1d8f5a", "#2fb36f", "#1d8f5a")):
        a = math.radians(-150 + i * 20)
        f.add("back", g(ell((x + 70 * math.cos(a), y - 70 + 60 * math.sin(a)), 12, 44, col, rot=math.degrees(a) + 90)))
    arm(f, "A", "up", pelt, fore=f.skin)
    hx, hy = ARM_A["up"][2]
    # macuahuitl: wooden club edged with obsidian
    s = path(f"M{hx-10},{hy+20} L{hx-16},{hy-180} Q{hx},{hy-196} {hx+16},{hy-180} L{hx+10},{hy+20} Z", "#6b3f1f")
    for k in range(7):
        yy = hy - 160 + k * 24
        s += poly([(hx - 15, yy), (hx - 30, yy + 8), (hx - 15, yy + 16)], "#1a1a22", sw=1.2)
        s += poly([(hx + 15, yy), (hx + 30, yy + 8), (hx + 15, yy + 16)], "#1a1a22", sw=1.2)
    f.add("weapA", g(s, "metal"))
    arm(f, "B", "shield", pelt, fore=f.skin)
    c = (350, 315)
    em = circ(c, 54, "#e8c23a", sw=2) + circ(c, 34, "#1d8f5a", sw=2) + "".join(
        ell((c[0] + 20 * math.cos(math.radians(a)), c[1] + 20 * math.sin(math.radians(a))), 6, 12, "#c41e2a", rot=a, sw=1)
        for a in range(0, 360, 45))
    feathers = "".join(ell((c[0] - 50 + k * 25, c[1] + 104), 10, 30, ("#1d8f5a", "#c41e2a", "#e8c23a")[k % 3]) for k in range(5))
    round_shield(f, c, 84, "#c41e2a", rim="#e8c23a", boss=None, emblem=em + feathers)
    return f


def apache():
    f = Fig("#b0714a")
    shirt, leg = "#e2cfa6", "#8a6a44"
    legs(f, leg, boots="#c8ab7a", boot_top=0.05)
    f.add("lower", g(path("M204,358 L296,358 L304,470 L196,470 Z", "#9b2a22")))
    torso(f, shirt)
    for i in range(10):  # fringe
        f.add("over", line((198 + i * 11, 250), (196 + i * 11, 268), "#a88f62", 2.5))
    f.add("over", path("M190,250 Q250,262 310,250", "none", sw=3, stroke="#a88f62"))
    f.add("belt", g(poly([(202, 352), (298, 352), (300, 372), (200, 372)], "#6b3f1f")))
    f.add("front", g(path("M206,170 Q250,196 294,170", "none", sw=7, stroke="#1e64c8")))
    neck(f)
    x, y = HEAD
    head(f, eyes="#120c08", brow="#0f0a07")
    f.add("hat", g(path(f"M{x-30},{y-2} Q{x-34},{y-48} {x},{y-46} Q{x+34},{y-48} {x+30},{y-2} L{x+34},{y+90} L{x+24},{y+90} L{x+24},{y+6} "
                         f"L{x-24},{y+6} L{x-24},{y+90} L{x-34},{y+90} Z", "#111014")))
    f.add("hat", g(path(f"M{x-34},{y-24} Q{x},{y-40} {x+34},{y-24} L{x+34},{y-12} Q{x},{y-28} {x-34},{y-12} Z", "#c41e2a")))
    f.add("hat", g(path(f"M{x+34},{y-20} Q{x+56},{y-4} {x+50},{y+30} L{x+40},{y-2} Z", "#c41e2a")))
    arm(f, "A", "down", shirt)
    arm(f, "B", "bow", shirt)
    bow(f, "weapB", ARM_B["bow"][2], h=280, color="#6b3f1f", bend=40)
    hx, hy = ARM_B["bow"][2]
    f.add("weapB", line((hx - 6, hy - 140), (hx - 6, hy + 140), "#ece3cc", 1.6))
    # war club in the other hand
    ha = ARM_A["down"][2]
    f.add("weapA", g(stick((ha[0] + 6, ha[1] - 20), (ha[0] - 10, ha[1] + 130), 8, "#6b3f1f") + circ((ha[0] - 12, ha[1] + 140), 18, "#8f8f86"), "metal"))
    return f


def marine():
    f = Fig("#c58f68")
    cam = "url(#camo)"
    legs(f, cam, boots="#6b5a3e", boot_top=0.7)
    torso(f, cam)
    f.add("over", g(path("M196,190 L304,190 L300,350 L200,350 Z", "#5d6440")))
    for xx in (214, 250, 286):
        f.add("over", g(f'<rect x="{xx-15}" y="270" width="30" height="40" rx="4" fill="#4c5234" stroke="{OUT}" stroke-width="2"/>'))
    f.add("belt", g(poly([(202, 350), (298, 350), (300, 370), (200, 370)], "#4c5234")))
    neck(f)
    head(f)
    x, y = HEAD
    f.add("hat", g(path(f"M{x-40},{y-6} Q{x-42},{y-72} {x},{y-74} Q{x+42},{y-72} {x+40},{y-6} Q{x},{y-20} {x-40},{y-6} Z", cam)))
    f.add("hat", path(f"M{x-34},{y+4} L{x-26},{y+30} M{x+34},{y+4} L{x+26},{y+30}", "none", sw=3, stroke="#3a3a2a"))
    arm(f, "A", "chest", cam)
    arm(f, "B", "fwd", cam)
    # generic service rifle silhouette
    a, b = (176, 352), (440, 190)
    ux, uy = unit(a, b)
    nx, ny = -uy, ux
    s = stick(a, b, 14, "#2b2b2b")
    s += stick(lerp(a, b, 0.42), (lerp(a, b, 0.42)[0] + nx * 40, lerp(a, b, 0.42)[1] + ny * 40), 12, "#2b2b2b")
    s += stick(lerp(a, b, 0.25), (lerp(a, b, 0.25)[0] + nx * 26, lerp(a, b, 0.25)[1] + ny * 26), 11, "#2b2b2b")
    s += stick(lerp(a, b, 0.3), (lerp(a, b, 0.3)[0] - nx * 14, lerp(a, b, 0.3)[1] - ny * 14), 8, "#3b3b3b")
    s += stick(b, (b[0] + ux * 40, b[1] + uy * 40), 5, "#1c1c1c")
    f.add("weapB", g(s, "metal"))
    return f


def almoravid():
    f = Fig("#a8724a")
    indigo, sand, leather = "#22306b", "#e6d6b0", "#b9874a"
    legs(f, "#d9c7a0", boots="#7a5530", boot_top=0.5)
    # flowing indigo robe + cloak
    f.add("back", g(path("M184,178 Q110,430 120,700 Q250,730 380,700 Q390,430 316,178 Z", "#1a2350")))
    f.add("lower", g(path("M196,350 L304,350 L340,660 L160,660 Z", indigo)))
    torso(f, indigo)
    f.add("over", g(path("M194,240 L306,240 L302,350 L198,350 Z", "url(#mail)")))
    f.add("belt", g(poly([(198, 346), (302, 346), (304, 372), (196, 372)], "#c49a3a")))
    neck(f)
    x, y = HEAD
    head(f, face=True, mouth=False)
    # litham: veil covering lower face + turban
    f.add("hat", g(path(f"M{x-34},{y+8} Q{x},{y+16} {x+34},{y+8} L{x+32},{y+52} Q{x},{y+70} {x-32},{y+52} Z", indigo)))
    f.add("hat", g(path(f"M{x-38},{y-4} Q{x-42},{y-64} {x},{y-68} Q{x+42},{y-64} {x+38},{y-4} Q{x},{y-18} {x-38},{y-4} Z", indigo)))
    for i in range(3):
        f.add("hat", path(f"M{x-36},{y-14-i*16} Q{x},{y-30-i*16} {x+36},{y-14-i*16}", "none", sw=2, stroke="#0f1638"))
    f.add("hat", g(path(f"M{x+34},{y+10} Q{x+70},{y+60} {x+52},{y+140} L{x+38},{y+60} Z", indigo)))
    arm(f, "A", "up", indigo)
    blade(f, "weapA", ARM_A["up"][2], -72, 240, width=13, guard="#c49a3a", guard_w=40)
    arm(f, "B", "shield", indigo)
    c = (348, 312)
    em = circ(c, 66, "none", sw=3, stroke="#7a5530") + circ(c, 46, "none", sw=3, stroke="#7a5530") + "".join(
        circ((c[0] + 56 * math.cos(math.radians(a)), c[1] + 56 * math.sin(math.radians(a))), 4, "#5a3a1a", sw=0) for a in range(0, 360, 20))
    round_shield(f, c, 86, leather, rim="#8a5a2a", boss="url(#gold)", emblem=em)
    return f


WARRIORS = {
    "samurai": samurai, "shaolin": shaolin, "terracotta": terracotta, "mongol": mongol, "gurkha": gurkha,
    "zulu": zulu, "maasai": maasai, "mamluk": mamluk, "immortal": immortal, "janissary": janissary,
    "spartan": spartan, "legionary": legionary, "conquistador": conquistador, "longbowman": longbowman,
    "viking": viking, "teutonic": teutonic, "knight": knight, "musketeer": musketeer, "grenadier": grenadier,
    "jaguar": jaguar, "apache": apache, "marine": marine, "almoravid": almoravid,
}

DEFS = """
<defs>
 <filter id="sh" x="-20%" y="-20%" width="140%" height="140%">
  <feGaussianBlur in="SourceAlpha" stdDeviation="7" result="b"/>
  <feDiffuseLighting in="b" surfaceScale="6" diffuseConstant="1.25" lighting-color="#fff4e6" result="l">
    <feDistantLight azimuth="235" elevation="48"/></feDiffuseLighting>
  <feComposite in="l" in2="SourceAlpha" operator="in" result="lm"/>
  <feBlend in="SourceGraphic" in2="lm" mode="multiply" result="m"/>
  <feComponentTransfer in="m"><feFuncR type="linear" slope="1.18"/><feFuncG type="linear" slope="1.18"/><feFuncB type="linear" slope="1.18"/></feComponentTransfer>
 </filter>
 <filter id="metal" x="-20%" y="-20%" width="140%" height="140%">
  <feGaussianBlur in="SourceAlpha" stdDeviation="5" result="b"/>
  <feDiffuseLighting in="b" surfaceScale="6" diffuseConstant="1.2" lighting-color="#fff" result="l">
    <feDistantLight azimuth="235" elevation="45"/></feDiffuseLighting>
  <feSpecularLighting in="b" surfaceScale="6" specularConstant="1.1" specularExponent="22" lighting-color="#fff" result="s">
    <feDistantLight azimuth="235" elevation="50"/></feSpecularLighting>
  <feComposite in="s" in2="SourceAlpha" operator="in" result="sm"/>
  <feComposite in="l" in2="SourceAlpha" operator="in" result="lm"/>
  <feBlend in="SourceGraphic" in2="lm" mode="multiply" result="m"/>
  <feComponentTransfer in="m" result="m2"><feFuncR type="linear" slope="1.2"/><feFuncG type="linear" slope="1.2"/><feFuncB type="linear" slope="1.2"/></feComponentTransfer>
  <feComposite in="m2" in2="sm" operator="arithmetic" k2="1" k3="0.55"/>
 </filter>
 <linearGradient id="steel" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#eef2f6"/><stop offset=".45" stop-color="#9aa4ae"/><stop offset=".6" stop-color="#c8d0d8"/><stop offset="1" stop-color="#5d6670"/></linearGradient>
 <linearGradient id="bronze" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#f3cf7a"/><stop offset=".5" stop-color="#b9862f"/><stop offset="1" stop-color="#6e4a16"/></linearGradient>
 <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#fff0a8"/><stop offset=".5" stop-color="#d9a92e"/><stop offset="1" stop-color="#8a6212"/></linearGradient>
 <pattern id="mail" width="9" height="8" patternUnits="userSpaceOnUse">
  <rect width="9" height="8" fill="#7b838c"/><circle cx="4.5" cy="4" r="3.2" fill="none" stroke="#c9d0d7" stroke-width="1.4"/></pattern>
 <pattern id="scale" width="14" height="12" patternUnits="userSpaceOnUse">
  <rect width="14" height="12" fill="#8a6a1c"/><path d="M0,0 Q7,14 14,0" fill="#d8b04a" stroke="#5a4010" stroke-width="1.2"/></pattern>
 <pattern id="wicker" width="12" height="12" patternUnits="userSpaceOnUse">
  <rect width="12" height="12" fill="#b08a4a"/><path d="M0,3 H12 M0,9 H12" stroke="#7a5a28" stroke-width="2"/><path d="M6,0 V12" stroke="#d2ad6a" stroke-width="1.5"/></pattern>
 <pattern id="fur" width="10" height="10" patternUnits="userSpaceOnUse">
  <rect width="10" height="10" fill="#141414"/><path d="M2,0 L4,10 M7,0 L6,10" stroke="#2c2c2c" stroke-width="1.6"/></pattern>
 <pattern id="jaguar" width="34" height="30" patternUnits="userSpaceOnUse">
  <rect width="34" height="30" fill="#d9952e"/>
  <circle cx="9" cy="9" r="5" fill="none" stroke="#1a120a" stroke-width="3"/><circle cx="9" cy="9" r="1.6" fill="#1a120a"/>
  <circle cx="26" cy="22" r="5.5" fill="none" stroke="#1a120a" stroke-width="3"/><circle cx="26" cy="22" r="1.8" fill="#1a120a"/>
  <circle cx="27" cy="5" r="2" fill="#1a120a"/><circle cx="6" cy="25" r="2" fill="#1a120a"/></pattern>
 <pattern id="camo" width="60" height="60" patternUnits="userSpaceOnUse">
  <rect width="60" height="60" fill="#7c7a52"/>
  <path d="M0,10 Q15,0 25,12 Q35,22 20,28 Q5,30 0,10 Z" fill="#4f4d33"/><path d="M30,35 Q45,25 58,38 Q60,55 45,52 Q30,50 30,35 Z" fill="#a39a6c"/>
  <path d="M40,0 Q55,8 50,18 Q40,20 38,8 Z" fill="#2f2e22"/><path d="M5,40 Q18,38 20,50 Q10,60 2,52 Z" fill="#2f2e22"/></pattern>
</defs>
"""


def build(only=None):
    outdir = os.path.join(BUILD, "warriors")
    os.makedirs(outdir, exist_ok=True)
    ids = []
    for wid, fn in WARRIORS.items():
        if only and wid not in only:
            continue
        svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-60 -220 620 980" width="620" height="980" '
               f'style="display:block">{DEFS}{fn().svg()}</svg>')
        open(os.path.join(outdir, wid + ".svg"), "w").write(svg)
        ids.append(wid)
    subprocess.run(["node", os.path.join(ROOT, "tools", "snap.js"), outdir, *ids], check=True)
    # trim transparent margins
    from PIL import Image
    for wid in WARRIORS:
        p = os.path.join(outdir, wid + ".png")
        if os.path.exists(p):
            im = Image.open(p)
            bb = im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
            if bb:
                im.crop(bb).save(p)


if __name__ == "__main__":
    import sys
    build(sys.argv[1:] or None)
