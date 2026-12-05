"""Renders the 1080x1920 frames and encodes out/<title>.mp4 with build/mix.wav."""
import math
import os
import subprocess
import sys
from multiprocessing import Pool

import aggdraw
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

import events
import geo
from geo import BUILD, CACHE, ROOT, lonlat_to_xy

W, H, FPS = 1080, 1920, 30
ASPECT = H / W

# Where things sit on screen (TikTok safe areas: top ~10%, bottom ~18%, right ~12%)
COUNTRY_Y = 0.47          # country centre, as fraction of height
NAME_Y = 330              # country-name baseline centre
FIG_BOTTOM = 1390         # warriors' feet
FIG_H = 820               # warrior height at scale 1
CAP_Y = 1520              # caption centre

# Focus boxes (lon0, lat0, lon1, lat1): what the camera frames for each stop.
FOCUS = {
    "JPN": (129, 31, 146, 45.5), "CHN": (73, 18, 135, 53.5), "MNG": (87, 41.5, 120, 52),
    "NPL": (80, 26.3, 88.2, 30.5), "ZAF": (16.5, -34.8, 32.9, -22), "KEN": (33.9, -4.7, 41.9, 5),
    "EGY": (24.7, 22, 36.9, 31.7), "IRN": (44, 25, 63.3, 39.8), "TUR": (26, 35.8, 44.8, 42.1),
    "GRC": (19.4, 34.8, 28.2, 41.8), "ITA": (6.6, 36.6, 18.5, 47.1), "ESP": (-9.4, 36, 3.3, 43.8),
    "MU_ENG": (-5.7, 49.9, 1.8, 55.8), "NOR": (4.5, 57.9, 31.1, 71.2), "DEU": (5.9, 47.3, 15.0, 55.1),
    "FRA": (-5.1, 42.3, 8.2, 51.1), "MEX": (-117.1, 14.5, -86.7, 32.7), "USA": (-125, 24.5, -66.9, 49.4),
    "MAR": (-13.2, 27.6, -1.0, 35.9),
}
# Bright, distinct highlight colours, one per stop.
COLORS = {
    "JPN": (255, 40, 80), "CHN": (255, 200, 0), "MNG": (0, 220, 255), "NPL": (255, 110, 0),
    "ZAF": (60, 255, 120), "KEN": (255, 60, 200), "EGY": (255, 235, 60), "IRN": (150, 90, 255),
    "TUR": (255, 50, 50), "GRC": (40, 160, 255), "ITA": (120, 255, 60), "ESP": (255, 150, 30),
    "MU_ENG": (255, 255, 255), "NOR": (0, 255, 210), "DEU": (255, 210, 40), "FRA": (60, 120, 255),
    "MEX": (0, 255, 120), "USA": (255, 70, 130), "MAR": (255, 190, 30),
}
# Rough extent of al-Andalus at the Almoravid peak (c. 1100), for the finale.
ANDALUS = [(-9.5, 37.0), (-8.9, 38.8), (-9.3, 40.2), (-8.0, 41.0), (-5.0, 40.6), (-2.5, 41.2), (0.6, 40.6),
           (0.0, 39.0), (-0.7, 37.6), (-2.1, 36.7), (-4.4, 36.6), (-5.6, 36.0), (-6.4, 36.8), (-7.4, 37.2)]
ROUTE = [(-11.5, 18.0), (-10.0, 22.5), (-8.0, 28.5), (-8.0, 31.6), (-5.8, 34.2), (-5.6, 36.0), (-4.6, 37.9)]

G = {}  # per-process globals


def font(name, size, weight=None):
    f = ImageFont.truetype(os.path.join(CACHE, "fonts", name), size)
    if weight:
        try:
            f.set_variation_by_axes([weight])
        except Exception:
            pass
    return f


# ------------------------------------------------------------------ easing
def clamp01(x):
    return max(0.0, min(1.0, x))


def ease_io(x):
    x = clamp01(x)
    return x * x * (3 - 2 * x)


def ease_out_back(x, s=1.9):
    x = clamp01(x)
    x -= 1
    return x * x * ((s + 1) * x + s) + 1


def ease_out(x):
    x = clamp01(x)
    return 1 - (1 - x) ** 3


# ------------------------------------------------------------------ camera
def cam_for_box(box, y_frac=COUNTRY_Y, fill_w=0.72, fill_h=0.36):
    x0, y1 = lonlat_to_xy(box[0], box[1])
    x1, y0 = lonlat_to_xy(box[2], box[3])
    bw, bh = x1 - x0, y1 - y0
    vw = max(bw / fill_w, bh / fill_h / ASPECT, 0.042)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    vh = vw * ASPECT
    return (float(cx), float(cy + (0.5 - y_frac) * vh), float(vw))


def fly(a, b, s):
    """Smooth zoom-out/zoom-in flight between two camera states."""
    u = ease_io(s)
    dist = math.hypot(b[0] - a[0], b[1] - a[1])
    la, lb = math.log(a[2]), math.log(b[2])
    peak = math.log(max(a[2], b[2], dist * 1.1))
    base = la + (lb - la) * u
    bump = max(0.0, peak - max(la, lb)) * math.sin(math.pi * u)
    return (a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, math.exp(base + bump))


class Timeline:
    def __init__(self, ev):
        self.ev = ev
        self.segs = ev["segments"]
        self.stops = [s for s in self.segs if s.get("country")]
        self.by_id = {s["id"]: s for s in self.segs}
        mor = self.by_id["morocco"]
        self.mor_wide_t = self.word_t(mor, "Veiled") - 0.1
        self.andalus_t = self.word_t(mor, "Al-Andalus.") - 0.15
        self.sahara_t = self.word_t(mor, "Sahara") - 0.1
        self.hook_cam = cam_for_box((-30, -20, 150, 60), y_frac=0.5, fill_w=0.95)
        self.hook_cam2 = (self.hook_cam[0] + 0.03, self.hook_cam[1], self.hook_cam[2] * 0.82)
        self.out_cam = cam_for_box((-130, -38, 150, 72), y_frac=0.40, fill_w=0.96, fill_h=0.5)
        self.mor_wide = cam_for_box((-20, 14, 4, 43), y_frac=0.43, fill_w=0.92, fill_h=0.50)
        for s in self.stops:
            s["cam"] = cam_for_box(FOCUS[s["country"]])

    @staticmethod
    def word_t(seg, w):
        return events.word_time(seg, w)

    def hold_cam(self, s, t):
        cx, cy, vw = s["cam"]
        a = s["fly"][1]
        k = clamp01((t - a) / 4.0)
        return (cx, cy, vw * (1 - 0.07 * k))       # slow push-in

    def camera(self, t):
        first = self.stops[0]
        if t < first["fly"][0]:
            k = ease_io(t / first["fly"][0])
            c = self.hook_cam
            return (c[0] + (self.hook_cam2[0] - c[0]) * k, c[1], c[2] + (self.hook_cam2[2] - c[2]) * k)
        prev_cam = self.hook_cam2
        for i, s in enumerate(self.stops):
            a, b = s["fly"]
            end = self.stops[i + 1]["fly"][0] if i + 1 < len(self.stops) else self.by_id["outro"]["start"] - 0.2
            if t < a:
                break
            if t < b:
                return fly(prev_cam, s["cam"], (t - a) / (b - a))
            if t < end:
                if s["id"] == "morocco" and t >= self.mor_wide_t:
                    held = self.hold_cam(s, self.mor_wide_t)
                    k = (t - self.mor_wide_t) / 1.1
                    if k < 1:
                        return fly(held, self.mor_wide, k)
                    w = self.mor_wide
                    kk = clamp01((t - self.mor_wide_t - 1.1) / 5)
                    return (w[0], w[1], w[2] * (1 - 0.05 * kk))
                return self.hold_cam(s, t)
            prev_cam = self.camera(end - 1e-3)
        # outro
        a = self.by_id["outro"]["start"] - 0.2
        last = self.camera(a - 1e-3)
        k = (t - a) / 1.3
        if k < 1:
            return fly(last, self.out_cam, k)
        o = self.out_cam
        kk = clamp01((t - a - 1.3) / 5)
        return (o[0], o[1], o[2] * (1 - 0.04 * kk))


# ------------------------------------------------------------------ drawing
def render_map(cam):
    cx, cy, vw = cam
    vh = vw * ASPECT
    levels = G["pyr"]
    need = W / vw                        # world-width pixels needed
    lvl = len(levels) - 1
    for i in range(len(levels)):
        if levels[i].width < need * 0.9:
            lvl = max(0, i - 1)
            break
    else:
        lvl = len(levels) - 1
    im = levels[lvl]
    lw = im.width
    x0, x1 = (cx - vw / 2) * lw, (cx + vw / 2) * lw
    y0 = (cy - vh / 2 - geo.Y_TOP) * lw
    y1 = (cy + vh / 2 - geo.Y_TOP) * lw
    return im.transform((W, H), Image.EXTENT, (x0, y0, x1, y1), Image.BILINEAR, fillcolor=(4, 8, 22))


def to_screen(ring, cam):
    cx, cy, vw = cam
    s = W / vw
    return np.column_stack(((ring[:, 0] - cx) * s + W / 2, (ring[:, 1] - cy) * s + H / 2))


def ring_visible(ring_bb, cam, margin=0.1):
    cx, cy, vw = cam
    vh = vw * ASPECT
    return not (ring_bb[2] < cx - vw / 2 - margin * vw or ring_bb[0] > cx + vw / 2 + margin * vw or
                ring_bb[3] < cy - vh / 2 - margin * vh or ring_bb[1] > cy + vh / 2 + margin * vh)


def draw_polys(d, rings, cam, brush=None, pen=None, min_px=2.0):
    for ring, bb in rings:
        if not ring_visible(bb, cam):
            continue
        p = to_screen(ring, cam)
        if (p[:, 0].max() - p[:, 0].min()) < min_px and (p[:, 1].max() - p[:, 1].min()) < min_px:
            continue
        flat = p.ravel().tolist()
        d.polygon(flat, *(x for x in (pen, brush) if x is not None))


def overlay_layer(t, cam, tl):
    """Borders + highlights (anti-aliased) as an RGBA layer."""
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = aggdraw.Draw(lay)
    # every border, faint
    pen = aggdraw.Pen((255, 255, 255), 1.4, 70)
    for iso, rings in G["countries"].items():
        if iso.startswith("MU_"):
            continue
        draw_polys(d, rings, cam, pen=pen, min_px=3)
    d.flush()

    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    dg = aggdraw.Draw(glow)
    hl = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    dh = aggdraw.Draw(hl)

    first_fly = tl.stops[0]["fly"][0]
    outro_t = tl.by_id["outro"]["start"] - 0.2
    for i, s in enumerate(tl.stops):
        iso = s["country"]
        col = COLORS[iso]
        rings = G["countries"][iso]
        a_in = s["fly"][1] - 0.25
        nxt = tl.stops[i + 1]["fly"][0] if i + 1 < len(tl.stops) else outro_t
        if t < first_fly:                                   # hook: countries flash in sequence
            k = (t - 0.6 - i * 0.22)
            if k < 0:
                continue
            alpha = 0.32 + 0.4 * math.exp(-k * 3)
            width = 2.5
        elif t >= outro_t:                                   # outro: all lit, staggered
            k = (t - outro_t - i * 0.06)
            if k < 0:
                alpha, width = 0.14, 0
            else:
                alpha = 0.35 + 0.35 * math.exp(-k * 4)
                width = 3
        elif a_in <= t < nxt:                                # current stop
            k = clamp01((t - a_in) / 0.35)
            alpha = 0.22 + 0.33 * k + 0.25 * math.exp(-(t - a_in) * 3) * (k > 0)
            width = 5.5
            if s["id"] == "morocco" and t > tl.mor_wide_t:
                width = 4
            pulse = 0.5 + 0.5 * math.sin((t - a_in) * 5)
            dg.flush()
            gpen = aggdraw.Pen(col, 16 + 8 * pulse, int(190 * k))
            draw_polys(dg, rings, cam, pen=gpen)
        elif t >= nxt:                                       # already visited: faint
            alpha, width = 0.15, 0
        else:
            continue
        brush = aggdraw.Brush(col, int(255 * alpha))
        pen = aggdraw.Pen(col, width, 255) if width else None
        draw_polys(dh, rings, cam, brush=brush, pen=pen)
    # finale: al-Andalus + Sahara route
    if t >= tl.andalus_t:
        k = clamp01((t - tl.andalus_t) / 0.4)
        ring = np.column_stack(lonlat_to_xy(*np.array(ANDALUS).T)).astype(np.float32)
        bb = (ring[:, 0].min(), ring[:, 1].min(), ring[:, 0].max(), ring[:, 1].max())
        draw_polys(dh, [(ring, bb)], cam, brush=aggdraw.Brush((255, 200, 40), int(140 * k)),
                   pen=aggdraw.Pen((255, 225, 120), 4, int(255 * k)))
        draw_polys(dg, [(ring, bb)], cam, pen=aggdraw.Pen((255, 200, 40), 18, int(170 * k)))
    dg.flush()
    dh.flush()
    if t >= tl.sahara_t and t < outro_t + 0.6:
        draw_route(hl, glow, t, cam, tl)
    glow = glow.resize((W // 4, H // 4), Image.BILINEAR).filter(ImageFilter.GaussianBlur(5)).resize((W, H), Image.BILINEAR)
    lay.alpha_composite(glow)
    lay.alpha_composite(hl)
    return lay


def draw_route(hl, glow, t, cam, tl):
    k = ease_io((t - tl.sahara_t) / 2.2)
    fade = 1 - clamp01((t - tl.by_id["outro"]["start"] + 0.2) / 0.6)
    pts = np.array([to_screen(np.column_stack(lonlat_to_xy(lo, la)), cam)[0] for lo, la in ROUTE])
    # Catmull-Rom smoothing
    sm = []
    P = np.vstack([pts[0], pts, pts[-1]])
    for i in range(1, len(P) - 2):
        for u in np.linspace(0, 1, 12, endpoint=False):
            p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
            sm.append(0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u +
                             (-p0 + 3 * p1 - 3 * p2 + p3) * u ** 3))
    sm.append(pts[-1])
    sm = np.array(sm)
    seg = np.hypot(*np.diff(sm, axis=0).T)
    cum = np.concatenate([[0], np.cumsum(seg)])
    L = cum[-1] * k
    n = max(2, int(np.searchsorted(cum, L)))
    path_pts = sm[:n]
    if len(path_pts) < 2:
        return
    a = int(255 * fade)
    for img, w, col in ((glow, 26, (255, 190, 40)), (hl, 11, (255, 214, 80))):
        d = aggdraw.Draw(img)
        pen = aggdraw.Pen(col, w, a)
        dash = path_pts
        d.line(dash.ravel().tolist(), pen)
        d.flush()
    # arrow head
    if n >= 2:
        p1, p0 = path_pts[-1], path_pts[-2]
        ang = math.atan2(p1[1] - p0[1], p1[0] - p0[0])
        sz = 34
        tri = [p1[0] + math.cos(ang) * sz * 0.6, p1[1] + math.sin(ang) * sz * 0.6,
               p1[0] + math.cos(ang + 2.4) * sz, p1[1] + math.sin(ang + 2.4) * sz,
               p1[0] + math.cos(ang - 2.4) * sz, p1[1] + math.sin(ang - 2.4) * sz]
        d = aggdraw.Draw(hl)
        d.polygon(tri, aggdraw.Pen((90, 50, 0), 3, a), aggdraw.Brush((255, 214, 80), a))
        d.flush()


# ------------------------------------------------------------------ text
def text_sprite(text, fnt, fill=(255, 255, 255), stroke=10, stroke_fill=(0, 0, 0), shadow=True):
    d0 = ImageDraw.Draw(Image.new("L", (1, 1)))
    bb = d0.textbbox((0, 0), text, font=fnt, stroke_width=stroke)
    w, h = bb[2] - bb[0] + 40, bb[3] - bb[1] + 40
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.text((20 - bb[0], 20 - bb[1]), text, font=fnt, fill=fill, stroke_width=stroke, stroke_fill=stroke_fill)
    if shadow:
        sh = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        sh.putalpha(im.getchannel("A").filter(ImageFilter.GaussianBlur(8)).point(lambda a: int(a * 0.7)))
        out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        out.alpha_composite(sh, (0, 6))
        out.alpha_composite(im)
        return out
    return im


def paste_scaled(frame, spr, cx, cy, scale, alpha=1.0, anchor="center"):
    if scale <= 0.01 or alpha <= 0.01:
        return
    w, h = max(1, int(spr.width * scale)), max(1, int(spr.height * scale))
    s = spr.resize((w, h), Image.BILINEAR) if (w, h) != spr.size else spr
    if alpha < 0.999:
        s = s.copy()
        s.putalpha(s.getchannel("A").point(lambda a: int(a * alpha)))
    x = int(cx - w / 2)
    y = int(cy - h / 2) if anchor == "center" else int(cy - h)
    frame.alpha_composite(s, (max(0, x), max(0, y)), (max(0, -x), max(0, -y)))


def caption_chunks(tl):
    """Group words into short caption lines (max 3 words, break on punctuation)."""
    chunks = []
    for s in tl.segs:
        cur = []
        for w in s["words"]:
            cur.append(w)
            if len(cur) >= 3 or w["w"][-1] in ",.?!…":
                chunks.append(cur)
                cur = []
        if cur:
            chunks.append(cur)
    out = []
    for i, c in enumerate(chunks):
        start = c[0]["t"]
        end = chunks[i + 1][0]["t"] if i + 1 < len(chunks) else start + 4
        end = min(end, c[-1]["end"] + 0.6)
        out.append((start, end, c))
    return out


def draw_caption(frame, t):
    for start, end, words in G["captions"]:
        if start - 0.02 <= t < end:
            break
    else:
        return
    spaces = 22
    sprites = []
    for w in words:
        key = w["w"]
        if key not in G["cap_cache"]:
            if key == "👇":
                G["cap_cache"][key] = G["emoji"]
            else:
                G["cap_cache"][key] = text_sprite(key.upper(), G["f_cap"], stroke=10)
        sprites.append(G["cap_cache"][key])
    total = sum(s.width - 40 for s in sprites) + spaces * (len(sprites) - 1)
    scale = min(1.0, (W - 120) / total)
    x = W / 2 - total * scale / 2
    for w, s in zip(words, sprites):
        ww = (s.width - 40) * scale
        if t >= w["t"] - 0.03:
            k = (t - w["t"] + 0.03) / 0.16
            pop = 1 + 0.22 * (1 - ease_out(k)) if k < 1 else 1.0
            a = clamp01(k * 2.5)
            paste_scaled(frame, s, x + ww / 2, CAP_Y, scale * pop, a)
        x += ww + spaces * scale


# ------------------------------------------------------------------ warriors
def load_warrior(wid):
    for d in ("assets/warriors_custom", "build/warriors"):
        p = os.path.join(ROOT, d, wid + ".png")
        if os.path.exists(p):
            im = Image.open(p).convert("RGBA")
            bb = im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
            im = im.crop(bb)
            sc = FIG_H / im.height
            im = im.resize((int(im.width * sc), FIG_H), Image.LANCZOS)
            return add_rim(im)
    raise FileNotFoundError(wid)


def add_rim(im):
    """Thin white rim + soft dark shadow so the figure pops off the map."""
    a = im.getchannel("A")
    pad = 30
    out = Image.new("RGBA", (im.width + 2 * pad, im.height + 2 * pad), (0, 0, 0, 0))
    big = Image.new("L", out.size, 0)
    big.paste(a, (pad, pad))
    shadow = big.filter(ImageFilter.GaussianBlur(14)).point(lambda v: int(v * 0.75))
    rim = big.filter(ImageFilter.MaxFilter(7))
    out.paste((0, 0, 0, 255), (0, 0), shadow)
    tmp = Image.new("RGBA", out.size, (255, 255, 255, 0))
    tmp.putalpha(rim)
    out.alpha_composite(tmp)
    out.alpha_composite(im, (pad, pad))
    return out


def layout(n):
    if n == 1:
        return [(0.5, 1.0)]
    if n == 2:
        return [(0.29, 0.86), (0.71, 0.86)]
    return [(0.2, 0.7), (0.5, 0.7), (0.8, 0.7)]


def draw_warriors(frame, t, tl):
    outro_t = tl.by_id["outro"]["start"] - 0.2
    for i, s in enumerate(tl.stops):
        nxt = tl.stops[i + 1]["fly"][0] if i + 1 < len(tl.stops) else outro_t
        times = s["warrior_t"]
        if t < times[0] - 0.05 or t > nxt + 0.3:
            continue
        exit_k = clamp01((t - nxt) / 0.3)
        shown = [j for j, wt in enumerate(times) if t >= wt]
        n = len(shown)
        col = COLORS[s["country"]]
        for j in shown:
            wt = times[j]
            k = (t - wt) / 0.42
            pop = ease_out_back(k) if k < 1 else 1.0
            # slide from the previous layout to the new one when a new warrior joins
            lay_now = layout(n)[j]
            if n > 1 and j < n - 1:
                prev = layout(n - 1)[j]
                kk = ease_io((t - times[n - 1]) / 0.35)
                lay_now = (prev[0] + (lay_now[0] - prev[0]) * kk, prev[1] + (lay_now[1] - prev[1]) * kk)
            xf, sc = lay_now
            bottom = FIG_BOTTOM
            if s["id"] == "morocco":
                k2 = ease_io((t - tl.mor_wide_t) / 1.0)
                xf = 0.5 + 0.2 * k2
                sc = 1.0 - 0.18 * k2
                bottom = FIG_BOTTOM + 40 * k2
            spr = G["warriors"][s["warriors"][j]["id"]]
            scale = sc * pop * (1 - 0.6 * exit_k)
            alpha = clamp01(k * 4) * (1 - exit_k)
            # coloured glow burst behind the figure
            gk = clamp01(k)
            if gk < 1 or True:
                g = G["glow"][s["country"]]
                gs = sc * (0.8 + 0.5 * ease_out(gk))
                paste_scaled(frame, g, xf * W, bottom - FIG_H * sc * 0.55, gs,
                             (0.55 + 0.45 * (1 - gk)) * alpha)
            # contact shadow
            paste_scaled(frame, G["foot"], xf * W, bottom + 6, sc * pop, 0.8 * alpha)
            paste_scaled(frame, spr, xf * W, bottom + 30 * scale, scale, alpha, anchor="bottom")
            # white flash on landing
            if k < 0.35:
                fl = (1 - k / 0.35) * 0.65 * alpha
                paste_scaled(frame, G["flash"], xf * W, bottom - FIG_H * sc * 0.5, sc * (1 + k), fl)


def glow_sprite(col, size=900):
    y, x = np.mgrid[0:size, 0:size] / (size / 2) - 1
    r = np.sqrt(x * x / 0.55 + y * y)
    a = np.clip(1 - r, 0, 1) ** 1.8
    arr = np.zeros((size, size, 4), np.uint8)
    arr[..., 0], arr[..., 1], arr[..., 2] = col
    arr[..., 3] = (a * 200).astype(np.uint8)
    return Image.fromarray(arr, "RGBA")


def foot_sprite():
    size = (420, 80)
    y, x = np.mgrid[0:size[1], 0:size[0]]
    r = np.sqrt(((x - size[0] / 2) / (size[0] / 2)) ** 2 + ((y - size[1] / 2) / (size[1] / 2)) ** 2)
    arr = np.zeros((size[1], size[0], 4), np.uint8)
    arr[..., 3] = (np.clip(1 - r, 0, 1) ** 1.2 * 190).astype(np.uint8)
    return Image.fromarray(arr, "RGBA")


# ------------------------------------------------------------------ titles
def draw_names(frame, t, tl):
    outro_t = tl.by_id["outro"]["start"] - 0.2
    for i, s in enumerate(tl.stops):
        nxt = tl.stops[i + 1]["fly"][0] if i + 1 < len(tl.stops) else outro_t
        if not (s["name_t"] - 0.05 <= t < nxt + 0.2):
            continue
        k = (t - s["name_t"]) / 0.35
        exit_k = clamp01((t - nxt) / 0.2)
        spr = G["names"][s["id"]]
        sc = ease_out_back(k, 2.4) * (1 - 0.3 * exit_k)
        if s["id"] == "morocco" and t >= tl.mor_wide_t:
            # swap the country name for the dynasty's name as the camera widens
            kx = (t - tl.mor_wide_t) / 0.25
            if kx < 1:
                paste_scaled(frame, spr, W / 2, NAME_Y, sc * (1 - 0.4 * kx), 1 - kx)
            k3 = (t - tl.mor_wide_t - 0.2) / 0.4
            if k3 > 0:
                paste_scaled(frame, G["almoravids"], W / 2, NAME_Y - 130, ease_out_back(k3, 2.2) * (1 - 0.3 * exit_k),
                             clamp01(k3 * 3) * (1 - exit_k))
        else:
            paste_scaled(frame, spr, W / 2, NAME_Y, sc, clamp01(k * 3) * (1 - exit_k))
        if s["id"] == "morocco" and t >= tl.sahara_t:
            for key, lonlat, tt in (("SAHARA", (-8.5, 24.5), tl.sahara_t), ("AL-ANDALUS", (-5.2, 39.6), tl.andalus_t)):
                if t >= tt:
                    cam = G["cam"]
                    p = to_screen(np.column_stack(lonlat_to_xy(*lonlat)), cam)[0]
                    kk = (t - tt) / 0.3
                    paste_scaled(frame, G["labels"][key], p[0], p[1], ease_out_back(kk) * 0.95,
                                 clamp01(kk * 3) * (1 - exit_k))


def draw_hook(frame, t, tl):
    end = tl.stops[0]["fly"][0]
    if t > end + 0.4:
        return
    exit_k = clamp01((t - end) / 0.4)
    for j, spr in enumerate(G["title"]):
        k = (t - 0.15 - j * 0.18) / 0.4
        if k <= 0:
            continue
        sc = ease_out_back(k) * (1 + 0.04 * t / end)
        paste_scaled(frame, spr, W / 2, 300 + j * 150, sc * (1 - 0.3 * exit_k), clamp01(k * 3) * (1 - exit_k))


def draw_outro(frame, t, tl):
    o = tl.by_id["outro"]["start"] - 0.2
    if t < o:
        return
    ids = [w["id"] for s in tl.stops for w in s["warriors"]]
    # lineup of every warrior, two rows
    rows = [ids[:12], ids[12:]]
    for r, row in enumerate(rows):
        n = len(row)
        for j, wid in enumerate(row):
            k = (t - o - 0.5 - (j + r * 12) * 0.045) / 0.35
            if k <= 0:
                continue
            spr = G["mini"][wid]
            x = W * (0.07 + 0.86 * j / (n - 1))
            y = 1110 + r * 250
            paste_scaled(frame, spr, x, y, ease_out_back(k), clamp01(k * 3), anchor="bottom")
    k = (t - o - 0.2) / 0.4
    if k > 0:
        for j, spr in enumerate(G["outro_title"]):
            kk = (t - o - 0.2 - j * 0.15) / 0.4
            if kk > 0:
                paste_scaled(frame, spr, W / 2, 300 + j * 140, ease_out_back(kk), clamp01(kk * 3))


# ------------------------------------------------------------------ setup / frame
def init():
    ev = events.load()
    tl = Timeline(ev)
    G["tl"] = tl
    G["pyr"] = geo.load_pyramid()
    cs = geo.load_countries()
    G["countries"] = {k: [(r, (r[:, 0].min(), r[:, 1].min(), r[:, 0].max(), r[:, 1].max())) for r in v] for k, v in cs.items()}
    G["f_cap"] = font("Montserrat.ttf", 84, weight=900)
    f_name = font("Anton-Regular.ttf", 170)
    G["names"] = {s["id"]: text_sprite(s["name"], f_name, stroke=12) for s in tl.stops}
    G["almoravids"] = text_sprite("THE ALMORAVIDS", font("Anton-Regular.ttf", 120), fill=(255, 205, 40), stroke=12)
    f_lab = font("Anton-Regular.ttf", 64)
    G["labels"] = {k: text_sprite(k, f_lab, fill=(255, 224, 120), stroke=7) for k in ("SAHARA", "AL-ANDALUS")}
    f_title = font("Anton-Regular.ttf", 128)
    f_title2 = font("Anton-Regular.ttf", 150)
    G["title"] = [text_sprite("THE MOST FAMOUS", f_title, stroke=11),
                  text_sprite("WARRIOR", f_title2, fill=(255, 205, 40), stroke=12),
                  text_sprite("OF EVERY COUNTRY", f_title, stroke=11)]
    G["outro_title"] = [text_sprite("WHO WAS THE", f_title, stroke=11),
                        text_sprite("STRONGEST?", f_title2, fill=(255, 205, 40), stroke=12)]
    G["warriors"] = {}
    G["mini"] = {}
    for s in tl.stops:
        for w in s["warriors"]:
            G["warriors"][w["id"]] = load_warrior(w["id"])
            m = G["warriors"][w["id"]]
            G["mini"][w["id"]] = m.resize((int(m.width * 230 / m.height), 230), Image.LANCZOS)
    G["glow"] = {s["country"]: glow_sprite(COLORS[s["country"]]) for s in tl.stops}
    G["flash"] = glow_sprite((255, 255, 255), 700)
    G["foot"] = foot_sprite()
    em = Image.open(os.path.join(BUILD, "emoji_point_down.png")).convert("RGBA")
    G["emoji"] = Image.new("RGBA", (em.width + 40, em.height + 40), (0, 0, 0, 0))
    G["emoji"].alpha_composite(em.resize((110, 110), Image.LANCZOS) if em.width != 110 else em, (20, 20))
    G["emoji"] = G["emoji"].crop((0, 0, 150, 150))
    G["captions"] = caption_chunks(tl)
    G["cap_cache"] = {}
    vig = np.mgrid[0:H, 0:W].astype(np.float32)
    r = np.sqrt(((vig[1] - W / 2) / (W * 0.75)) ** 2 + ((vig[0] - H / 2) / (H * 0.62)) ** 2)
    va = (np.clip(r - 0.55, 0, 1) * 330).clip(0, 200).astype(np.uint8)
    vimg = np.zeros((H, W, 4), np.uint8)
    vimg[..., 3] = va
    G["vignette"] = Image.fromarray(vimg, "RGBA")
    # top/bottom gradient so titles and captions always read
    grad = np.zeros((H, W, 4), np.uint8)
    yy = np.arange(H)
    ga = np.clip((yy - 1250) / 670, 0, 1) * 150 + np.clip((520 - yy) / 520, 0, 1) * 110
    grad[..., 3] = ga[:, None].astype(np.uint8)
    G["vignette"].alpha_composite(Image.fromarray(grad, "RGBA"))


def frame_at(i):
    t = i / FPS
    tl = G["tl"]
    cam = tl.camera(t)
    G["cam"] = cam
    base = render_map(cam).convert("RGBA")
    base.alpha_composite(overlay_layer(t, cam, tl))
    base.alpha_composite(G["vignette"])
    draw_hook(base, t, tl)
    draw_names(base, t, tl)
    draw_warriors(base, t, tl)
    draw_outro(base, t, tl)
    draw_caption(base, t)
    # flash on big beats (first country, finale)
    for bt in (tl.stops[0]["fly"][1] - 0.2, tl.by_id["morocco"]["start"]):
        if 0 <= t - bt < 0.25:
            a = int(110 * (1 - (t - bt) / 0.25))
            base.alpha_composite(Image.new("RGBA", (W, H), (255, 255, 255, a)))
    fade = clamp01((tl.ev["duration"] - t) / 0.5)
    rgb = base.convert("RGB")
    if fade < 1:
        rgb = Image.eval(rgb, lambda v: int(v * fade))
    return rgb.tobytes()


def make_emoji():
    out = os.path.join(BUILD, "emoji_point_down.png")
    if os.path.exists(out):
        return
    src = os.path.join(CACHE, "npm", "twemoji-svg-15.0.0", "package", "1f447.svg")
    body = open(src).read().replace("<svg ", '<svg width="110" height="110" ', 1)
    d = os.path.join(BUILD, "emoji")
    os.makedirs(d, exist_ok=True)
    open(os.path.join(d, "point.svg"), "w").write(body)
    subprocess.run(["node", os.path.join(ROOT, "tools", "snap.js"), d, "point"], check=True,
                   env={**os.environ, "NODE_PATH": "/opt/node22/lib/node_modules"})
    im = Image.open(os.path.join(d, "point.png")).convert("RGBA")
    im.crop(im.getchannel("A").getbbox()).save(out)


def worker_init():
    init()


def main():
    make_emoji()
    ev = events.load()
    n = int(round(ev["duration"] * FPS))
    only = None
    if len(sys.argv) > 1 and sys.argv[1] == "--stills":
        init()
        os.makedirs(os.path.join(BUILD, os.environ.get("STILLS", "stills")), exist_ok=True)
        for ts in sys.argv[2:]:
            t = float(ts)
            Image.frombytes("RGB", (W, H), frame_at(int(t * FPS))).save(os.path.join(BUILD, os.environ.get("STILLS", "stills"), f"t{t:05.2f}.jpg"), quality=88)
        return
    title = "The Most Famous Warrior of Every Country"
    out = os.path.join(ROOT, "out", title.replace(" ", "_") + ".mp4")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    cmd = ["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
           "-i", "-", "-i", os.path.join(BUILD, "mix.wav"), "-map", "0:v", "-map", "1:a",
           "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p", "-profile:v", "high",
           "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest",
           "-metadata", f"title={title}", out]
    ff = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    procs = int(os.environ.get("PROCS", os.cpu_count() or 2))
    with Pool(procs, initializer=worker_init) as pool:
        for k, buf in enumerate(pool.imap(frame_at, range(n), chunksize=4)):
            ff.stdin.write(buf)
            if k % 150 == 0:
                print(f"frame {k}/{n}", flush=True)
    ff.stdin.close()
    ff.wait()
    print("wrote", out)


if __name__ == "__main__":
    main()
