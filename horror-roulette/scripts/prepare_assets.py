#!/usr/bin/env python3
"""
Analyse the assets in public/ and write src/generated/assets.json.

  * machine.mp4 (preferred) or machine.png
      - finds the BLACK WINDOW automatically (largest dark, rectangular region
        that does not touch the image border)
      - finds hotspots for the "alive" effects: owl eyes (bright warm blobs
        above the window), candle flames (small very bright blobs) and the
        red buttons (saturated red blobs below the window)
  * creatures/<Name>.(png|jpg|jpeg|webp) + optional creatures/<Name>.(mp4|webm|mov)
      - builds an alpha cut-out (black background removed, holes filled)
        in public/generated/cutouts/<Name>.png
  * film-grain textures in public/generated/grain/
  * sound effects (scripts/make_sfx.py) if public/sfx is empty

Requires: numpy, Pillow (ffmpeg only if you use machine.mp4).
Every detected value can be overridden in src/config.ts.
"""
import json
import subprocess
import sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
GEN_PUBLIC = PUBLIC / "generated"
GEN_SRC = ROOT / "src" / "generated"

IMG_EXT = (".png", ".jpg", ".jpeg", ".webp")
VID_EXT = (".mp4", ".webm", ".mov")


# --------------------------------------------------------------------------- #
# generic connected components (4-neighbour, pure numpy + BFS on small images)
# --------------------------------------------------------------------------- #
def components(mask: np.ndarray):
    h, w = mask.shape
    labels = np.zeros((h, w), np.int32)
    comps = []
    cur = 0
    ys, xs = np.nonzero(mask)
    for y0, x0 in zip(ys, xs):
        if labels[y0, x0]:
            continue
        cur += 1
        q = deque([(y0, x0)])
        labels[y0, x0] = cur
        n = 0
        minx = maxx = x0
        miny = maxy = y0
        sx = sy = 0
        border = False
        while q:
            y, x = q.popleft()
            n += 1
            sx += x
            sy += y
            if x < minx: minx = x
            if x > maxx: maxx = x
            if y < miny: miny = y
            if y > maxy: maxy = y
            if x == 0 or y == 0 or x == w - 1 or y == h - 1:
                border = True
            for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not labels[ny, nx]:
                    labels[ny, nx] = cur
                    q.append((ny, nx))
        comps.append(dict(id=cur, area=n, x0=minx, y0=miny, x1=maxx, y1=maxy,
                          cx=sx / n, cy=sy / n, border=border))
    return comps, labels


# --------------------------------------------------------------------------- #
# machine
# --------------------------------------------------------------------------- #
def load_machine():
    mp4 = next((PUBLIC / f"machine{e}" for e in VID_EXT if (PUBLIC / f"machine{e}").exists()), None)
    png = next((PUBLIC / f"machine{e}" for e in IMG_EXT if (PUBLIC / f"machine{e}").exists()), None)
    if mp4:
        GEN_PUBLIC.mkdir(parents=True, exist_ok=True)
        frame = GEN_PUBLIC / "machine_frame.png"
        # use a frame half a second in (first frame is often a fade)
        cmd = ["ffmpeg", "-y", "-loglevel", "error", "-ss", "0.5", "-i", str(mp4), "-frames:v", "1", str(frame)]
        try:
            subprocess.run(cmd, check=True)
        except Exception:
            subprocess.run(["npx", "remotion", "ffmpeg"] + cmd[1:], check=True, cwd=ROOT)
        return Image.open(frame).convert("RGB"), mp4.name, "video"
    if png:
        return Image.open(png).convert("RGB"), png.name, "image"
    sys.exit("No machine.png / machine.mp4 found in public/. Run `npm run placeholders` or add yours.")


def detect_window(img: Image.Image):
    W, H = img.size
    k = max(1, round(max(W, H) / 480))  # analyse at ~480px
    small = img.resize((W // k, H // k), Image.BOX)
    a = np.asarray(small, np.float32)
    lum = a @ np.array([0.299, 0.587, 0.114], np.float32)
    best = None
    for thr in (14, 22, 32, 45):
        dark = lum < thr
        # remove thin noise
        dimg = Image.fromarray((dark * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))
        dark = np.asarray(dimg) > 127
        comps, labels = components(dark)
        for c in comps:
            if c["border"]:
                continue
            bw, bh = c["x1"] - c["x0"] + 1, c["y1"] - c["y0"] + 1
            fill = c["area"] / (bw * bh)
            rel = c["area"] / (dark.shape[0] * dark.shape[1])
            if fill < 0.6 or rel < 0.02:
                continue
            score = c["area"] * fill ** 2
            if best is None or score > best[0]:
                best = (score, c, labels == c["id"], thr)
        if best:
            break
    if best is None:
        print("WARNING: no black window found, using a centred default")
        return dict(x=0.12, y=0.36, w=0.76, h=0.3), False
    _, c, cmask, thr = best
    # refine: inner rectangle where rows/cols are mostly dark (robust to rounded corners)
    sub = cmask[c["y0"]:c["y1"] + 1, c["x0"]:c["x1"] + 1]
    rows = np.nonzero(sub.mean(1) > 0.85)[0]
    cols = np.nonzero(sub.mean(0) > 0.85)[0]
    y0 = c["y0"] + (rows[0] if len(rows) else 0)
    y1 = c["y0"] + (rows[-1] if len(rows) else sub.shape[0] - 1)
    x0 = c["x0"] + (cols[0] if len(cols) else 0)
    x1 = c["x0"] + (cols[-1] if len(cols) else sub.shape[1] - 1)
    sw, sh = dark.shape[1], dark.shape[0]
    rect = dict(x=x0 / sw, y=y0 / sh, w=(x1 - x0 + 1) / sw, h=(y1 - y0 + 1) / sh)
    print(f"window detected (threshold {thr}): "
          f"x={rect['x']*W:.0f} y={rect['y']*H:.0f} w={rect['w']*W:.0f} h={rect['h']*H:.0f} px")
    return rect, True


def detect_hotspots(img: Image.Image, win):
    W, H = img.size
    k = max(1, round(max(W, H) / 640))
    small = img.resize((W // k, H // k), Image.BOX)
    sw, sh = small.size
    hsv = np.asarray(small.convert("HSV"), np.float32) / 255.0
    hue, sat, val = hsv[..., 0] * 360, hsv[..., 1], hsv[..., 2]
    wx0, wy0 = win["x"] * sw, win["y"] * sh
    wx1, wy1 = wx0 + win["w"] * sw, wy0 + win["h"] * sh

    def in_window(c):
        return wx0 <= c["cx"] <= wx1 and wy0 <= c["cy"] <= wy1

    def norm(c):
        r = max(c["x1"] - c["x0"], c["y1"] - c["y0"]) / 2 + 1
        return dict(x=round(c["cx"] / sw, 4), y=round(c["cy"] / sh, 4), r=round(r / sw, 4))

    min_area = max(4, int(sw * sh * 0.00004))

    # red buttons: saturated red, below the window
    red = ((hue < 14) | (hue > 340)) & (sat > 0.55) & (val > 0.3)
    comps, _ = components(red)
    buttons = [c for c in comps if c["area"] >= min_area * 4 and c["cy"] > wy1 and not in_window(c)]
    buttons = sorted(buttons, key=lambda c: -c["area"])[:3]
    buttons = sorted(buttons, key=lambda c: c["cx"])

    # candle flames: very bright, warm-to-white, small
    flame = (val > 0.85) & (((hue > 15) & (hue < 65) & (sat > 0.25)) | (sat < 0.25)) & ~red
    comps, _ = components(flame)
    flames = [c for c in comps if c["area"] >= min_area and not in_window(c) and c["cy"] > wy0]
    flames = [c for c in flames if (c["y1"] - c["y0"]) >= (c["x1"] - c["x0"]) * 0.9]  # taller than wide
    flames = sorted(flames, key=lambda c: -c["area"])[:6]

    # owl eyes: bright saturated warm (amber / red / yellow) blobs above the window
    warm = (val > 0.55) & (sat > 0.45) & ((hue < 70) | (hue > 330))
    comps, _ = components(warm)
    eyes = [c for c in comps if c["area"] >= min_area and c["cy"] < wy0]
    eyes = sorted(eyes, key=lambda c: -c["area"])[:2]
    eyes = sorted(eyes, key=lambda c: c["cx"])
    if len(eyes) < 2:  # fallback: two points above the window centre
        cx = (wx0 + wx1) / 2
        ey = max(0.04 * sh, wy0 - 0.17 * sh)
        eyes = [dict(cx=cx - 0.08 * sw, cy=ey, x0=0, x1=0.04 * sw, y0=0, y1=0),
                dict(cx=cx + 0.08 * sw, cy=ey, x0=0, x1=0.04 * sw, y0=0, y1=0)]
        print("  owl eyes: not found, using fallback above the window")

    out = dict(eyes=[norm(c) for c in eyes], candles=[norm(c) for c in flames], buttons=[norm(c) for c in buttons])
    print(f"  hotspots: {len(out['eyes'])} eyes, {len(out['candles'])} candle flames, {len(out['buttons'])} buttons")
    return out


# --------------------------------------------------------------------------- #
# creatures
# --------------------------------------------------------------------------- #
def cutout(src: Path, dst: Path):
    im = Image.open(src).convert("RGB")
    W, H = im.size
    scale = 1024 / max(W, H)
    if scale < 1:
        im = im.resize((round(W * scale), round(H * scale)), Image.LANCZOS)
        W, H = im.size
    a = np.asarray(im, np.float32)
    lum = a.max(-1)
    soft = np.clip((lum - 10) / 30, 0, 1)
    mask = Image.fromarray(((lum > 22) * 255).astype(np.uint8))
    mask = mask.filter(ImageFilter.MaxFilter(9))  # close small gaps
    # hole fill: flood the background from a padded border; whatever is not reached is the creature
    pad = Image.new("L", (W + 2, H + 2), 0)
    pad.paste(mask, (1, 1))
    ImageDraw.floodfill(pad, (0, 0), 128)
    filled = (np.asarray(pad)[1:-1, 1:-1] != 128).astype(np.uint8) * 255
    filled = Image.fromarray(filled).filter(ImageFilter.MinFilter(7)).filter(ImageFilter.GaussianBlur(3))
    alpha = np.maximum(np.asarray(filled, np.float32) / 255, soft)
    rgba = np.dstack([a, alpha * 255]).astype(np.uint8)
    dst.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(rgba, "RGBA").save(dst)
    ys, xs = np.nonzero(alpha > 0.2)
    bbox = None
    if len(xs):
        bbox = dict(x=round(xs.min() / W, 4), y=round(ys.min() / H, 4),
                    w=round((xs.max() - xs.min() + 1) / W, 4), h=round((ys.max() - ys.min() + 1) / H, 4))
    return dict(width=W, height=H, bbox=bbox)


def scan_creatures():
    cdir = PUBLIC / "creatures"
    if not cdir.exists():
        sys.exit("public/creatures/ not found")
    found = {}
    for f in sorted(cdir.iterdir()):
        if f.name.startswith("."):
            continue
        ext = f.suffix.lower()
        if ext in IMG_EXT:
            found.setdefault(f.stem, {})["image"] = f"creatures/{f.name}"
        elif ext in VID_EXT:
            found.setdefault(f.stem, {})["video"] = f"creatures/{f.name}"
    out = []
    for name, d in found.items():
        if "image" not in d:
            print(f"  WARNING: {name} has a video but no image, skipped")
            continue
        info = cutout(PUBLIC / d["image"], GEN_PUBLIC / "cutouts" / f"{name}.png")
        out.append(dict(name=name, image=d["image"], video=d.get("video"),
                        cutout=f"generated/cutouts/{name}.png", **info))
        print(f"  creature: {name}{'  (+ video)' if d.get('video') else ''}")
    return out


def make_grain(n=8, w=540, h=960):
    gdir = GEN_PUBLIC / "grain"
    gdir.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(7)
    for i in range(n):
        p = gdir / f"{i}.png"
        if p.exists():
            continue
        g = rng.normal(128, 46, (h, w)).clip(0, 255).astype(np.uint8)
        Image.fromarray(g, "L").save(p)
    return n


def main():
    GEN_SRC.mkdir(parents=True, exist_ok=True)
    img, machine_file, kind = load_machine()
    print(f"machine: {machine_file} ({img.size[0]}x{img.size[1]})")
    win, ok = detect_window(img)
    hot = detect_hotspots(img, win)
    creatures = scan_creatures()
    grain = make_grain()

    sfx_dir = PUBLIC / "sfx"
    if not sfx_dir.exists() or not any(sfx_dir.glob("*.wav")):
        subprocess.run([sys.executable, str(ROOT / "scripts" / "make_sfx.py")], check=True)
    # stem -> file; a user-supplied .mp3/.ogg/.m4a wins over the generated .wav
    sfx = {}
    for p in sorted(sfx_dir.glob("*.*"), key=lambda p: p.suffix.lower() == ".wav", reverse=True):
        if p.suffix.lower() in (".wav", ".mp3", ".ogg", ".m4a"):
            sfx[p.stem] = p.name

    data = dict(
        machine=dict(file=machine_file, kind=kind, width=img.size[0], height=img.size[1],
                     window=win, windowDetected=ok, **hot),
        creatures=creatures,
        grainFrames=grain,
        sfx=sfx,
    )
    (GEN_SRC / "assets.json").write_text(json.dumps(data, indent=2))
    print(f"wrote {GEN_SRC / 'assets.json'}")


if __name__ == "__main__":
    main()
