#!/usr/bin/env python3
"""
Generate PLACEHOLDER art so the project renders out of the box:
  public/machine.png          gothic slot machine, owl on top, black window
  public/creatures/<Name>.png one creepy silhouette per creature, black bg

Replace these files with your real art: nothing else needs to change.
Existing files are never overwritten unless --force is passed.

Requires: numpy, Pillow
"""
import math
import random
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
FORCE = "--force" in sys.argv


# --------------------------------------------------------------------------- #
# helpers
# --------------------------------------------------------------------------- #
def noise(w, h, seed, scale=1.0):
    rng = np.random.default_rng(seed)
    n = rng.random((h // 8 + 2, w // 8 + 2)).astype(np.float32)
    img = Image.fromarray((n * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)
    fine = rng.random((h, w)).astype(np.float32)
    return (np.asarray(img, np.float32) / 255.0) * 0.7 + fine * 0.3 * scale


def glow(layer, radius, strength=1.0):
    g = layer.filter(ImageFilter.GaussianBlur(radius))
    if strength != 1.0:
        a = np.clip(np.asarray(g, np.float32) * strength, 0, 255).astype(np.uint8)
        g = Image.fromarray(a, g.mode)
    return g


def add(base, layer):
    a = np.asarray(base, np.float32) + np.asarray(layer, np.float32)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), base.mode)


# --------------------------------------------------------------------------- #
# machine
# --------------------------------------------------------------------------- #
def make_machine(path: Path):
    S = 2  # supersample
    W, H = 1080 * S, 1920 * S
    img = Image.new("RGB", (W, H), (0, 0, 0))
    d = ImageDraw.Draw(img)

    # cabinet body (dark iron / wood) with arch top
    bx0, bx1 = 70 * S, 1010 * S
    by0, by1 = 520 * S, 1760 * S
    body = Image.new("L", (W, H), 0)
    bd = ImageDraw.Draw(body)
    bd.rectangle([bx0, by0 + 120 * S, bx1, by1], fill=255)
    bd.ellipse([bx0, by0 - 60 * S, bx1, by0 + 300 * S], fill=255)
    # pointed gothic spires
    for cx in (bx0 + 40 * S, bx1 - 40 * S):
        bd.polygon([(cx - 40 * S, by0 + 140 * S), (cx + 40 * S, by0 + 140 * S), (cx, by0 - 160 * S)], fill=255)
    tex = noise(W, H, 3)
    yy = np.linspace(0, 1, H)[:, None]
    base_r = 38 + 40 * tex - 10 * yy
    base_g = 18 + 22 * tex - 8 * yy
    base_b = 16 + 18 * tex - 6 * yy
    col = np.stack([base_r, base_g, base_b], -1)
    # vertical wood grain
    grain = (np.sin(np.linspace(0, 160, W))[None, :] * 0.5 + 0.5) * 8
    col += grain[..., None] * np.array([1, 0.5, 0.4])
    m = np.asarray(body, np.float32)[..., None] / 255
    img = Image.fromarray(np.clip(col * m, 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(img)

    # brass trims
    brass = (120, 82, 34)
    d.rectangle([bx0, by0 + 120 * S, bx1, by0 + 134 * S], fill=brass)
    d.rectangle([bx0, by1 - 14 * S, bx1, by1], fill=brass)
    d.rectangle([bx0 + 10 * S, by0 + 140 * S, bx0 + 22 * S, by1 - 20 * S], fill=(80, 55, 25))
    d.rectangle([bx1 - 22 * S, by0 + 140 * S, bx1 - 10 * S, by1 - 20 * S], fill=(80, 55, 25))

    # window frame + BLACK window
    wx0, wy0, wx1, wy1 = 120 * S, 700 * S, 960 * S, 1300 * S
    d.rounded_rectangle([wx0 - 34 * S, wy0 - 34 * S, wx1 + 34 * S, wy1 + 34 * S], radius=30 * S, fill=(92, 62, 26))
    d.rounded_rectangle([wx0 - 22 * S, wy0 - 22 * S, wx1 + 22 * S, wy1 + 22 * S], radius=22 * S, fill=(40, 24, 14))
    # rivets
    for i in range(14):
        x = wx0 - 20 * S + i * (wx1 - wx0 + 40 * S) / 13
        for y in (wy0 - 28 * S, wy1 + 28 * S):
            d.ellipse([x - 5 * S, y - 5 * S, x + 5 * S, y + 5 * S], fill=(170, 130, 60))
    d.rectangle([wx0, wy0, wx1, wy1], fill=(0, 0, 0))

    # plaque above the window
    d.rounded_rectangle([300 * S, 590 * S, 780 * S, 660 * S], radius=12 * S, fill=(70, 12, 10), outline=brass, width=4 * S)
    for i in range(7):  # fake runes
        x = 340 * S + i * 62 * S
        d.line([(x, 605 * S), (x + 22 * S, 645 * S)], fill=(170, 120, 60), width=4 * S)
        d.line([(x + 22 * S, 605 * S), (x, 645 * S)], fill=(170, 120, 60), width=3 * S)

    # three red buttons
    for i, cx in enumerate((380 * S, 540 * S, 700 * S)):
        cy = 1440 * S
        d.ellipse([cx - 62 * S, cy - 62 * S, cx + 62 * S, cy + 62 * S], fill=(90, 62, 26))
        d.ellipse([cx - 48 * S, cy - 48 * S, cx + 48 * S, cy + 48 * S], fill=(150, 10, 12))
        d.ellipse([cx - 30 * S, cy - 36 * S, cx + 10 * S, cy - 14 * S], fill=(210, 60, 60))
    # coin slot / grille
    for i in range(9):
        y = 1560 * S + i * 18 * S
        d.rectangle([300 * S, y, 780 * S, y + 7 * S], fill=(14, 8, 6))

    # lever on the right
    d.rectangle([1010 * S, 980 * S, 1040 * S, 1080 * S], fill=(90, 62, 26))
    d.line([(1030 * S, 1020 * S), (1050 * S, 760 * S)], fill=(150, 150, 150), width=16 * S)
    d.ellipse([1020 * S, 700 * S, 1080 * S, 770 * S], fill=(160, 10, 10))

    # candles left & right
    for cx in (150 * S, 930 * S):
        cy = 1620 * S
        d.rectangle([cx - 22 * S, cy - 170 * S, cx + 22 * S, cy], fill=(205, 195, 170))
        d.polygon([(cx - 22 * S, cy - 170 * S), (cx - 30 * S, cy - 120 * S), (cx - 22 * S, cy - 100 * S)], fill=(205, 195, 170))
        d.rectangle([cx - 40 * S, cy, cx + 40 * S, cy + 20 * S], fill=brass)
        d.line([(cx, cy - 170 * S), (cx, cy - 186 * S)], fill=(20, 20, 20), width=3 * S)
        d.ellipse([cx - 13 * S, cy - 236 * S, cx + 13 * S, cy - 180 * S], fill=(255, 190, 70))
        d.ellipse([cx - 6 * S, cy - 212 * S, cx + 6 * S, cy - 186 * S], fill=(255, 250, 210))

    # demonic owl on top
    ox, oy = 540 * S, 330 * S
    owl = Image.new("L", (W, H), 0)
    od = ImageDraw.Draw(owl)
    od.ellipse([ox - 230 * S, oy - 120 * S, ox + 230 * S, oy + 260 * S], fill=255)  # body
    od.ellipse([ox - 190 * S, oy - 250 * S, ox + 190 * S, oy + 60 * S], fill=255)  # head
    od.polygon([(ox - 180 * S, oy - 170 * S), (ox - 240 * S, oy - 380 * S), (ox - 90 * S, oy - 230 * S)], fill=255)  # horns / ear tufts
    od.polygon([(ox + 180 * S, oy - 170 * S), (ox + 240 * S, oy - 380 * S), (ox + 90 * S, oy - 230 * S)], fill=255)
    od.polygon([(ox - 220 * S, oy + 40 * S), (ox - 380 * S, oy + 250 * S), (ox - 160 * S, oy + 200 * S)], fill=255)  # wings
    od.polygon([(ox + 220 * S, oy + 40 * S), (ox + 380 * S, oy + 250 * S), (ox + 160 * S, oy + 200 * S)], fill=255)
    tex = noise(W, H, 11)
    feather = (np.sin(np.arange(H)[:, None] / (9.0 * S) + tex * 6) * 0.5 + 0.5)
    oc = np.stack([30 + 45 * feather * tex, 26 + 30 * feather * tex, 24 + 22 * feather * tex], -1)
    om = np.asarray(owl, np.float32)[..., None] / 255
    arr = np.asarray(img, np.float32) * (1 - om) + oc * om
    img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(img)
    # perch
    d.rectangle([ox - 300 * S, oy + 250 * S, ox + 300 * S, oy + 275 * S], fill=(60, 40, 20))
    # eyes: dark sockets + amber irises
    for ex in (ox - 85 * S, ox + 85 * S):
        ey = oy - 80 * S
        d.ellipse([ex - 70 * S, ey - 70 * S, ex + 70 * S, ey + 70 * S], fill=(12, 8, 6))
        d.ellipse([ex - 46 * S, ey - 46 * S, ex + 46 * S, ey + 46 * S], fill=(255, 150, 20))
        d.ellipse([ex - 8 * S, ey - 40 * S, ex + 8 * S, ey + 40 * S], fill=(10, 0, 0))
    d.polygon([(ox - 22 * S, oy - 20 * S), (ox + 22 * S, oy - 20 * S), (ox, oy + 50 * S)], fill=(90, 70, 40))

    img = img.resize((1080, 1920), Image.LANCZOS)
    img.save(path)
    print("wrote", path)


# --------------------------------------------------------------------------- #
# creatures
# --------------------------------------------------------------------------- #
CREATURE_STYLES = {
    # name: (rim colour, eye colour, features)
    "Krampus": ((255, 70, 40), (255, 40, 20), ["horns_big", "tongue", "fur"]),
    "La Llorona": ((150, 200, 255), (220, 240, 255), ["long_hair", "veil"]),
    "Wendigo": ((210, 220, 255), (255, 255, 230), ["antlers", "skull", "thin"]),
    "Baba Yaga": ((170, 255, 120), (230, 255, 80), ["hood", "nose", "claws"]),
    "Strigoi": ((255, 60, 90), (255, 20, 40), ["collar", "fangs", "bald"]),
    "Aswang": ((255, 120, 200), (255, 60, 160), ["wings", "long_hair", "tongue"]),
    "Kuchisake-onna": ((255, 220, 200), (255, 40, 40), ["long_hair", "smile"]),
    "Banshee": ((120, 255, 230), (200, 255, 255), ["long_hair", "scream"]),
    "Chupacabra": ((140, 255, 80), (255, 60, 20), ["spines", "fangs", "thin"]),
    "Mothman": ((255, 90, 60), (255, 30, 10), ["wings_big", "eyes_big"]),
    "El Cuco": ((255, 180, 80), (255, 200, 60), ["hood", "claws"]),
    "Jorogumo": ((200, 120, 255), (255, 60, 255), ["legs", "long_hair"]),
}


def make_creature(name, rim, eye, feats, path: Path, seed):
    S = 2
    W = H = 1024 * S
    rnd = random.Random(seed)
    m = Image.new("L", (W, H), 0)  # silhouette mask
    d = ImageDraw.Draw(m)
    cx = W // 2
    thin = "thin" in feats
    hw = (150 if thin else 190) * S  # head half width
    hy = 390 * S
    # torso / shoulders
    sh = (330 if thin else 420) * S
    d.polygon([(cx - sh, H), (cx - sh + 60 * S, 700 * S), (cx - 120 * S, 560 * S),
               (cx + 120 * S, 560 * S), (cx + sh - 60 * S, 700 * S), (cx + sh, H)], fill=255)
    # head
    d.ellipse([cx - hw, hy - 230 * S, cx + hw, hy + 230 * S], fill=255)
    d.polygon([(cx - hw + 20 * S, hy + 60 * S), (cx + hw - 20 * S, hy + 60 * S), (cx, hy + 330 * S)], fill=255)
    if "horns_big" in feats:
        for sgn in (-1, 1):
            pts = []
            for i in range(30):
                t = i / 29
                x = cx + sgn * (hw * 0.6 + t * 330 * S)
                y = hy - 150 * S - math.sin(t * 2.6) * 300 * S + t * 60 * S
                pts.append((x, y))
            for i, (x, y) in enumerate(pts):
                r = (60 - i * 1.9) * S
                d.ellipse([x - r, y - r, x + r, y + r], fill=255)
    if "antlers" in feats:
        for sgn in (-1, 1):
            def branch(x, y, ang, ln, depth):
                if depth == 0 or ln < 20 * S:
                    return
                x2 = x + math.cos(ang) * ln
                y2 = y + math.sin(ang) * ln
                d.line([(x, y), (x2, y2)], fill=255, width=int(depth * 7 * S))
                branch(x2, y2, ang - 0.45 * sgn, ln * 0.72, depth - 1)
                branch(x2, y2, ang + 0.35 * sgn, ln * 0.6, depth - 1)
            branch(cx + sgn * 90 * S, hy - 180 * S, -math.pi / 2 + sgn * 0.5, 190 * S, 5)
    if "long_hair" in feats or "veil" in feats:
        d.polygon([(cx - hw - 30 * S, hy - 120 * S), (cx - hw - 170 * S, H), (cx + hw + 170 * S, H),
                   (cx + hw + 30 * S, hy - 120 * S), (cx, hy - 260 * S)], fill=255)
    if "hood" in feats:
        d.polygon([(cx - hw - 80 * S, H), (cx - hw - 40 * S, hy - 120 * S), (cx, hy - 330 * S),
                   (cx + hw + 40 * S, hy - 120 * S), (cx + hw + 80 * S, H)], fill=255)
    if "wings" in feats or "wings_big" in feats:
        span = 500 if "wings_big" in feats else 420
        for sgn in (-1, 1):
            pts = [(cx + sgn * 150 * S, 620 * S)]
            for i in range(6):
                t = i / 5
                pts.append((cx + sgn * (200 + t * span) * S, (150 + t * 120 + (i % 2) * 140) * S))
            pts.append((cx + sgn * (span + 80) * S, 1000 * S))
            pts.append((cx + sgn * 260 * S, 900 * S))
            d.polygon(pts, fill=255)
    if "spines" in feats:
        for i in range(9):
            x = cx - 260 * S + i * 65 * S
            d.polygon([(x - 25 * S, 560 * S), (x + 25 * S, 560 * S), (x + rnd.randint(-20, 20) * S, (360 + rnd.randint(-60, 40)) * S)], fill=255)
    if "legs" in feats:
        for sgn in (-1, 1):
            for k in range(4):
                a0 = -0.2 + k * 0.35
                x1 = cx + sgn * 220 * S
                y1 = (700 + k * 60) * S
                x2 = x1 + sgn * math.cos(a0) * 250 * S
                y2 = y1 - math.sin(a0 + 0.9) * 280 * S
                x3 = x2 + sgn * 130 * S
                y3 = y2 + 420 * S
                d.line([(x1, y1), (x2, y2), (x3, y3)], fill=255, width=22 * S, joint="curve")
    if "claws" in feats:
        for sgn in (-1, 1):
            bx = cx + sgn * 260 * S
            by = 880 * S
            d.ellipse([bx - 70 * S, by - 60 * S, bx + 70 * S, by + 60 * S], fill=255)
            for k in range(4):
                fx = bx + (k - 1.5) * 36 * S
                d.polygon([(fx - 14 * S, by - 30 * S), (fx + 14 * S, by - 30 * S), (fx + sgn * 20 * S, by - 230 * S)], fill=255)

    mask = np.asarray(m, np.float32) / 255
    # inner shading: rim light where the silhouette edge is
    blur_in = np.asarray(m.filter(ImageFilter.GaussianBlur(26 * S)), np.float32) / 255
    rimness = np.clip((mask - blur_in) * 3.2, 0, 1)
    tex = noise(W, H, seed)
    if "fur" in feats or "skull" in feats:
        tex = tex * 1.3
    rimc = np.array(rim, np.float32)
    light = 0.06 + 0.18 * tex + rimness * 0.95
    # light from below / side
    yy = np.linspace(0, 1, H)[:, None]
    xx = np.linspace(-1, 1, W)[None, :]
    light += 0.12 * np.clip(xx, 0, 1) + 0.1 * yy
    body = mask[..., None] * (light[..., None] * rimc[None, None, :] * 0.9 + np.array([10, 6, 6]))
    img = Image.fromarray(np.clip(body, 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(img)

    # face
    ey = hy - 20 * S
    er = (64 if "eyes_big" in feats else 34) * S
    for sgn in (-1, 1):
        ex = cx + sgn * 80 * S
        d.ellipse([ex - er * 1.6, ey - er * 1.3, ex + er * 1.6, ey + er * 1.3], fill=(0, 0, 0))
    eyes = Image.new("RGB", (W, H), 0)
    ed = ImageDraw.Draw(eyes)
    for sgn in (-1, 1):
        ex = cx + sgn * 80 * S
        ed.ellipse([ex - er, ey - er * 0.7, ex + er, ey + er * 0.7], fill=eye)
        ed.ellipse([ex - er * 0.25, ey - er * 0.6, ex + er * 0.25, ey + er * 0.6], fill=(255, 255, 255))
    img = add(img, eyes)
    img = add(img, glow(eyes, 30 * S, 1.6))
    img = add(img, glow(eyes, 80 * S, 1.2))
    my = hy + 170 * S
    d = ImageDraw.Draw(img)
    if "smile" in feats:
        d.chord([cx - 170 * S, my - 140 * S, cx + 170 * S, my + 90 * S], 10, 170, fill=(20, 0, 0))
        for k in range(14):
            x = cx - 150 * S + k * 23 * S
            d.polygon([(x, my - 5 * S), (x + 18 * S, my - 5 * S), (x + 9 * S, my + 30 * S)], fill=(235, 225, 200))
    elif "scream" in feats:
        d.ellipse([cx - 60 * S, my - 60 * S, cx + 60 * S, my + 120 * S], fill=(0, 0, 0))
    else:
        d.polygon([(cx - 110 * S, my), (cx + 110 * S, my), (cx + 70 * S, my + 60 * S), (cx - 70 * S, my + 60 * S)], fill=(15, 0, 0))
        n = 9
        for k in range(n):
            x = cx - 100 * S + k * 25 * S
            fang = 70 if ("fangs" in feats and k in (1, n - 2)) else 26
            d.polygon([(x, my), (x + 20 * S, my), (x + 10 * S, my + fang * S)], fill=(230, 220, 190))
    if "tongue" in feats:
        d.polygon([(cx - 30 * S, my + 40 * S), (cx + 30 * S, my + 40 * S), (cx + 50 * S, my + 330 * S), (cx - 10 * S, my + 250 * S)], fill=(170, 20, 40))
    if "nose" in feats:
        d.polygon([(cx - 20 * S, ey + 30 * S), (cx + 20 * S, ey + 30 * S), (cx + 10 * S, my + 40 * S)], fill=(60, 80, 40))
    if "collar" in feats:
        for sgn in (-1, 1):
            d.polygon([(cx + sgn * 120 * S, 560 * S), (cx + sgn * 380 * S, 260 * S), (cx + sgn * 330 * S, 700 * S)], fill=(60, 0, 10))

    img = img.resize((1024, 1024), Image.LANCZOS)
    img.save(path)
    print("wrote", path)


def main():
    PUBLIC.mkdir(exist_ok=True)
    mp = PUBLIC / "machine.png"
    if FORCE or not (mp.exists() or (PUBLIC / "machine.mp4").exists()):
        make_machine(mp)
    cdir = PUBLIC / "creatures"
    cdir.mkdir(exist_ok=True)
    for i, (name, (rim, eye, feats)) in enumerate(CREATURE_STYLES.items()):
        p = cdir / f"{name}.png"
        if FORCE or not p.exists():
            make_creature(name, rim, eye, feats, p, 100 + i)


if __name__ == "__main__":
    main()
