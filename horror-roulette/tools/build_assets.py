"""Build every visual asset the episode needs (deterministic, procedural, offline).
 - roulette freeze frames from the supplied roulette video
 - character art: extracted from the supplied roulette cards + Real-ESRGAN x4 (skipped if present)
 - character cut-outs (alpha) for compositing into story shots
 - film grain, fog, wood interior, door, frozen-forest parallax layers, cabin, sky, blood-moon sky
usage: python3 tools/build_assets.py [episode.json] [--force]"""
import os, sys, glob, subprocess, tempfile, numpy as np
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, os.path.dirname(__file__))
from common import ROOT, load_episode

A = lambda *p: os.path.join(ROOT, "assets", *p)
FORCE = "--force" in sys.argv
W, H = 1080, 1920

def need(path): return FORCE or not os.path.exists(path)

def fbm(h, w, scale=200, octaves=5, seed=0, wrap_x=False, stretch=(1, 1)):
    rng = np.random.default_rng(seed); out = np.zeros((h, w), np.float32); amp = 1.0; tot = 0
    for o in range(octaves):
        s = max(2, scale / 2 ** o)
        gh, gw = int(h / s / stretch[0]) + 3, int(w / s / stretch[1]) + 3
        g = rng.random((gh, gw)).astype(np.float32)
        if wrap_x: g[:, -3:] = g[:, :3]
        im = Image.fromarray(g).resize((int(gw * s * stretch[1]), int(gh * s * stretch[0])), Image.BICUBIC)
        out += np.asarray(im)[:h, :w] * amp; tot += amp; amp *= 0.5
    out /= tot
    return (out - out.min()) / (out.max() - out.min() + 1e-9)

def save(arr_or_img, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im = arr_or_img if isinstance(arr_or_img, Image.Image) else Image.fromarray(np.clip(arr_or_img, 0, 255).astype(np.uint8))
    im.save(path, optimize=True); print("wrote", os.path.relpath(path, ROOT))

def smooth(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# ------------------------------------------------------------------ roulette
def roulette(ep):
    v = os.path.join(ROOT, ep["roulette"]["video"])
    for key in ("nightmareSpin", "saviorSpin"):
        for region, spec in ep["roulette"][key].items():
            if isinstance(spec, dict) and "freeze" in spec:
                t = spec["freeze"]; out = A("roulette", f"freeze_{t:.2f}.png")
                if need(out):
                    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(t), "-i", v, "-frames:v", "1", out], check=True)
                    print("wrote", os.path.relpath(out, ROOT))

# ------------------------------------------------------------------ characters
def characters(ep):
    from esrgan import upscale
    v = os.path.join(ROOT, ep["roulette"]["video"])
    for who in ("nightmare", "savior"):
        c = ep[who]; dst = os.path.join(ROOT, c["image"])
        if need(dst) and "card" in c:
            # average still frames of the landed card (reduces codec noise), crop inside the card border
            with tempfile.TemporaryDirectory() as d:
                t0, t1 = c["card"]["still"]
                subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(t0), "-t", str(t1 - t0), "-i", v, "-vf", "fps=30", f"{d}/%03d.png"], check=True)
                fr = [np.asarray(Image.open(f), np.float32) for f in sorted(glob.glob(f"{d}/*.png"))]
            src = Image.fromarray(np.mean(fr, 0).clip(0, 255).astype(np.uint8)).crop(tuple(c["card"]["box"]))
            src.save(dst.replace(".png", "_source.png"))
            upscale(os.path.join(ROOT, c["card"]["model"]), src).save(dst); print("wrote", c["image"])
        cut = dst.replace(".png", "_cut.png")
        if need(cut):
            im = np.asarray(Image.open(dst).convert("RGB"), np.float32) / 255
            h, w, _ = im.shape
            yy, xx = np.mgrid[0:h, 0:w]
            edge = np.minimum.reduce([xx / (0.07 * w), (w - xx) / (0.07 * w), yy / (0.05 * h), (h - yy) / (0.04 * h)]).clip(0, 1)
            if c.get("cutout", "luma") == "luma":
                luma = im.max(2)
                a = smooth(luma, 0.03, 0.1)
                a = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(4)), np.float32) / 255
            else:  # soft ellipse
                a = 1 - smooth(np.hypot((xx - w * 0.52) / (w * 0.55), (yy - h * 0.48) / (h * 0.62)), 0.7, 1.0)
            a *= edge ** 1.5
            rgba = np.dstack([im * 255, a * 255])
            save(rgba, cut)

# ------------------------------------------------------------------ fx textures
def grain():
    for i in range(8):
        p = A("effects", f"grain_{i}.png")
        if not need(p): continue
        rng = np.random.default_rng(100 + i)
        g = rng.normal(128, 38, (H // 2, W // 2)).clip(0, 255).astype(np.uint8)
        save(Image.fromarray(g).resize((W, H), Image.BILINEAR), p)

def fog():
    for name, seed, dens in [("fog_a", 1, 0.55), ("fog_b", 2, 0.45)]:
        p = A("effects", name + ".png")
        if not need(p): continue
        n = fbm(900, 2160, scale=420, octaves=6, seed=seed, wrap_x=True)
        a = smooth(n, 1 - dens, 1.0) * 0.85
        yy = np.linspace(0, 1, 900)[:, None]
        a *= np.sin(np.pi * yy) ** 0.6
        rgba = np.dstack([np.full_like(a, 225), np.full_like(a, 230), np.full_like(a, 240), a * 255])
        save(rgba, p)

def wood(h, w, seed, base=(62, 52, 46), plank=170, vertical=True):
    """weathered plank texture (vertical planks)."""
    rng = np.random.default_rng(seed)
    grain_n = fbm(h, w, scale=60, octaves=5, seed=seed, stretch=(14, 1) if vertical else (1, 14))
    big = fbm(h, w, scale=300, octaves=3, seed=seed + 1)
    img = np.zeros((h, w, 3), np.float32)
    lum = 0.55 + 0.35 * grain_n + 0.25 * (big - 0.5)
    # plank seams + per-plank tone
    x = np.arange(w); edges = [0]
    while edges[-1] < w: edges.append(edges[-1] + int(plank * rng.uniform(0.8, 1.2)))
    tone = np.ones(w, np.float32)
    for a, b in zip(edges, edges[1:]):
        tone[a:b] = rng.uniform(0.75, 1.15)
    seam = np.ones(w, np.float32)
    for e in edges[1:-1]:
        for k in range(-5, 6):
            if 0 <= e + k < w: seam[e + k] = min(seam[e + k], 0.15 + 0.85 * (abs(k) / 5) ** 1.5)
    lum = lum * tone[None, :] * seam[None, :]
    # knots
    for _ in range(int(w * h / 90000)):
        cx, cy, r = rng.uniform(0, w), rng.uniform(0, h), rng.uniform(8, 22)
        yy, xx = np.ogrid[0:h, 0:w]
        d = np.hypot((xx - cx) / r, (yy - cy) / (r * 2.2))
        lum *= 1 - 0.45 * np.exp(-d ** 2)
    for c in range(3): img[..., c] = base[c] * lum
    return img, edges

def interior():
    p = A("backgrounds", "interior_door.png")
    if need(p):
        img, _ = wood(H, W, 5, base=(58, 54, 52), plank=150)
        # door frame + door
        dx0, dx1, dy0, dy1 = 250, 830, 380, 1560
        frame = np.zeros((H, W), bool); frame[dy0 - 40:dy1, dx0 - 40:dx1 + 40] = True
        door, _ = wood(dy1 - dy0, dx1 - dx0, 9, base=(70, 58, 50), plank=145)
        img[frame] *= 0.55
        img[dy0:dy1, dx0:dx1] = door
        # Z brace
        im = Image.fromarray(img.clip(0, 255).astype(np.uint8)); d = ImageDraw.Draw(im)
        for y in (dy0 + 120, dy1 - 140):
            d.rectangle([dx0 + 10, y - 38, dx1 - 10, y + 38], fill=(60, 48, 40))
        d.polygon([(dx0 + 30, dy1 - 178), (dx0 + 100, dy1 - 178), (dx1 - 30, dy0 + 158), (dx1 - 100, dy0 + 158)], fill=(55, 44, 37))
        # hinges + handle
        for y in (dy0 + 120, dy1 - 140):
            d.rectangle([dx0 - 6, y - 16, dx0 + 120, y + 16], fill=(32, 32, 34)); d.ellipse([dx0 + 100, y - 9, dx0 + 118, y + 9], fill=(70, 70, 74))
        hx, hy = dx1 - 85, (dy0 + dy1) // 2 + 30
        d.rounded_rectangle([hx - 22, hy - 70, hx + 22, hy + 70], 10, fill=(38, 36, 36))
        d.ellipse([hx - 32, hy - 32, hx + 32, hy + 32], fill=(85, 80, 76)); d.ellipse([hx - 22, hy - 22, hx + 18, hy + 18], fill=(120, 112, 104))
        img = np.asarray(im, np.float32)
        # floor
        yy, xx = np.mgrid[0:H, 0:W]
        floor = yy > dy1
        fl, _ = wood(H, W, 13, base=(50, 44, 40), plank=120)
        img[floor] = fl[floor] * (0.5 + 0.5 * ((yy[floor] - dy1) / (H - dy1)))[:, None]
        # grime / darkness gradient, cold moonlight from top-left window
        grime = fbm(H, W, scale=250, octaves=4, seed=21)
        light = 0.35 + 0.9 * np.exp(-(((xx - 300) / 900) ** 2 + ((yy - 300) / 1100) ** 2))
        img *= (0.6 + 0.4 * grime)[..., None] * light[..., None]
        img = img * np.array([0.78, 0.88, 1.12])  # cold grade
        save(img, p)
    p = A("backgrounds", "door.png")  # door alone (used for the shatter)
    if need(p):
        full = Image.open(A("backgrounds", "interior_door.png"))
        save(full.crop((250, 380, 830, 1560)), p)
    p = A("backgrounds", "table.png")
    if need(p):
        img, _ = wood(900, W, 17, base=(66, 52, 42), plank=220, vertical=False)
        yy = np.linspace(0, 1, 900)[:, None, None]
        save(img * (0.35 + 0.65 * yy), p)

# ------------------------------------------------------------------ exterior
def pine(d, cx, base_y, height, width, color, snow=None, rng=None):
    tiers = int(rng.integers(6, 10)); top = base_y - height
    d.rectangle([cx - width * 0.04, base_y - height * 0.15, cx + width * 0.04, base_y], fill=color)
    for i in range(tiers):
        t = i / tiers; y0 = top + height * t * 0.9; y1 = y0 + height * (0.22 + 0.1 * t)
        hw = width * (0.12 + 0.5 * t) * rng.uniform(0.85, 1.1)
        pts = [(cx, y0)]
        for k in range(7):
            u = k / 6; x = cx - hw + 2 * hw * u
            pts.append((x, y1 + rng.uniform(-8, 8) * (1 if k % 2 else 0)))
        pts = [(cx, y0)] + pts[1:] + [(cx, y0)]
        d.polygon([(cx, y0), (cx - hw, y1), (cx - hw * 0.4, y1 - 10), (cx, y1 + 6), (cx + hw * 0.4, y1 - 10), (cx + hw, y1)], fill=color)
        if snow:
            d.polygon([(cx, y0 + 4), (cx - hw * 0.55, y0 + (y1 - y0) * 0.55), (cx, y0 + (y1 - y0) * 0.35), (cx + hw * 0.5, y0 + (y1 - y0) * 0.5)], fill=snow)

def texturize(im, seed, strength=0.35, scale=40):
    a = np.asarray(im, np.float32); h, w = a.shape[:2]
    n = fbm(h, w, scale=scale, octaves=4, seed=seed)
    a[..., :3] *= (1 - strength / 2 + strength * n)[..., None]
    return Image.fromarray(a.clip(0, 255).astype(np.uint8))

def exterior():
    rng = np.random.default_rng(3)
    p = A("backgrounds", "sky.png")
    if need(p):
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        t = yy / H
        sky = np.dstack([8 + 14 * t, 12 + 22 * t, 26 + 34 * t])
        n = fbm(H, W, scale=400, octaves=5, seed=4)
        sky *= (0.8 + 0.4 * n)[..., None]
        # moon + halo
        mx, my, mr = 760, 420, 70
        dd = np.hypot(xx - mx, yy - my)
        halo = np.exp(-(dd / 380) ** 2) * 70 + np.exp(-(dd / 140) ** 2) * 60
        sky += halo[..., None] * np.array([0.75, 0.85, 1.0])
        moon = smooth(mr - dd, -1.5, 1.5)
        crater = fbm(H, W, scale=30, octaves=3, seed=5)
        mc = (200 + 40 * crater)[..., None] * np.array([0.9, 0.95, 1.0])
        sky = sky * (1 - moon[..., None]) + mc * moon[..., None]
        stars = (rng.random((H, W)) > 0.9993) * rng.uniform(80, 200, (H, W)) * (1 - t) ** 2
        sky += stars[..., None]
        save(sky, p)
    for name, n, yb, hmin, hmax, col, snow, seed in [
        ("trees_far", 40, 1250, 260, 420, (34, 44, 62), (80, 92, 112), 31),
        ("trees_mid", 18, 1380, 520, 760, (16, 21, 30), (70, 80, 98), 32),
        ("trees_near", 7, 1960, 1000, 1400, (5, 6, 9), (40, 46, 58), 33)]:
        p = A("backgrounds", name + ".png")
        if not need(p): continue
        w = 1700; im = Image.new("RGBA", (w, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im); r = np.random.default_rng(seed)
        xs = np.sort(r.uniform(-80, w + 80, n))
        if name == "trees_near": xs = np.array([-120, 60, 300, 1380, 1560, 1700, 1820])[:n]
        for x in xs:
            hgt = r.uniform(hmin, hmax); pine(d, x, yb + r.uniform(-20, 20), hgt, hgt * 0.42, col + (255,), snow + (255,), r)
        if name != "trees_near":
            d.rectangle([0, yb - 5, w, H], fill=col + (255,))
        im = texturize(im, seed + 100, 0.5, 25)
        im = im.filter(ImageFilter.GaussianBlur(2.2 if name == "trees_far" else 1.2 if name == "trees_mid" else 3.5))
        save(im, p)
    p = A("backgrounds", "ground.png")
    if need(p):
        w = 1700; h = 760
        n = fbm(h, w, scale=120, octaves=5, seed=41)
        t = np.linspace(0, 1, h)[:, None]
        base = 38 + 46 * t + 26 * n
        g = np.dstack([base * 0.78, base * 0.86, base * 1.05])
        yy, xx = np.mgrid[0:h, 0:w]
        a = smooth(yy + 25 * (n - 0.5), 0, 30)
        save(np.dstack([g, a * 255]), p)
    p = A("backgrounds", "cabin.png")
    if need(p):
        w, h = 900, 720; im = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        wall = (30, 26, 26, 255); dark = (16, 14, 15, 255)
        d.rectangle([110, 330, 790, 690], fill=wall)
        for y in range(340, 690, 26):  # logs
            d.line([110, y, 790, y], fill=dark, width=4)
            d.ellipse([92, y - 13, 124, y + 13], fill=(42, 36, 34, 255)); d.ellipse([776, y - 13, 808, y + 13], fill=(42, 36, 34, 255))
        d.polygon([(40, 360), (450, 90), (860, 360)], fill=(20, 18, 20, 255))  # roof
        d.polygon([(30, 365), (450, 80), (870, 365), (850, 380), (450, 112), (50, 380)], fill=(190, 200, 220, 255))  # snow edge
        d.polygon([(90, 330), (450, 92), (810, 330), (760, 300), (450, 120), (140, 300)], fill=(150, 160, 182, 255))
        d.rectangle([610, 130, 680, 260], fill=(24, 22, 24, 255)); d.rectangle([600, 120, 690, 140], fill=(180, 190, 210, 255))  # chimney
        d.rectangle([370, 470, 530, 690], fill=(14, 12, 12, 255))  # door
        d.rectangle([190, 450, 300, 560], fill=(150, 110, 60, 255))  # dim window
        d.line([245, 450, 245, 560], fill=dark, width=6); d.line([190, 505, 300, 505], fill=dark, width=6)
        d.polygon([(80, 690), (820, 690), (870, 720), (30, 720)], fill=(150, 160, 182, 255))  # snow drift
        im = texturize(im, 77, 0.6, 18).filter(ImageFilter.GaussianBlur(1.0))
        save(im, p)
    p = A("backgrounds", "blood_sky.png")
    if need(p):
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); t = yy / H
        n = fbm(H, W, scale=350, octaves=6, seed=51)
        sky = np.dstack([120 + 90 * n - 60 * t, 8 + 14 * n, 12 + 10 * n])
        mx, my, mr = 540, 520, 230
        dd = np.hypot(xx - mx, yy - my)
        sky *= (1 - 0.6 * np.exp(-((dd - mr) / 40) ** 2) * 0)[..., None]
        corona = np.exp(-((dd - mr) / 25) ** 2) * 120
        sky[..., 0] += corona
        moon = smooth(mr - dd, -2, 2)
        sky *= (1 - moon[..., None] * 0.97)
        ground = smooth(yy, 1450, 1500)
        sky = sky * (1 - ground[..., None]) + np.dstack([20 + 10 * n, 4 + 0 * n, 6 + 0 * n]) * ground[..., None]
        save(sky, p)

def main():
    ep = load_episode(next((a for a in sys.argv[1:] if not a.startswith("--")), None))
    roulette(ep); characters(ep); grain(); fog(); interior(); exterior()

if __name__ == "__main__":
    main()
