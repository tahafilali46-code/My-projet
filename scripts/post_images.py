"""Post-process generated stills:
  1. Real-ESRGAN x2 upscale (so slow camera push-ins stay sharp at 1080x1920)
  2. Depth-Anything-V2 depth map -> soft foreground layer <name>_fg.png (RGBA) for 2.5D parallax
  3. Monster art -> cage window (623x975) in the same style as the original roulette artwork

usage: python scripts/post_images.py public/assets
"""
import os, sys, glob, numpy as np, torch
from PIL import Image, ImageFilter
import spandrel

A = sys.argv[1]
torch.set_num_threads(os.cpu_count())
model = spandrel.ModelLoader().load_from_file("/home/user/models/RealESRGAN_x2plus.pth").model.eval()


def upscale(img):
    x = torch.from_numpy(np.asarray(img.convert("RGB"), np.float32) / 255).permute(2, 0, 1)[None]
    _, _, H, W = x.shape
    out = torch.zeros(1, 3, H * 2, W * 2)
    T, P = 384, 16
    with torch.no_grad():
        for y in range(0, H, T):
            for xx in range(0, W, T):
                y0, x0 = max(0, y - P), max(0, xx - P)
                y1, x1 = min(H, y + T + P), min(W, xx + T + P)
                o = model(x[:, :, y0:y1, x0:x1])
                oy, ox = (y - y0) * 2, (xx - x0) * 2
                hh, ww = (min(H, y + T) - y) * 2, (min(W, xx + T) - xx) * 2
                out[:, :, y * 2:y * 2 + hh, xx * 2:xx * 2 + ww] = o[:, :, oy:oy + hh, ox:ox + ww]
    arr = (out[0].clamp(0, 1).permute(1, 2, 0).numpy() * 255).round().astype(np.uint8)
    return Image.fromarray(arr)


from transformers import pipeline
depth = pipeline("depth-estimation", model="depth-anything/Depth-Anything-V2-Small-hf", device="cpu")

done_mark = os.path.join(A, "scenes", ".upscaled")
done = set(open(done_mark).read().split()) if os.path.exists(done_mark) else set()
for p in sorted(glob.glob(os.path.join(A, "scenes", "*.png"))):
    name = os.path.basename(p)
    if name.endswith("_fg.png") or name in done:
        continue
    src = Image.open(p).convert("RGB")
    if src.width < 1200:
        up = upscale(src)
        up.save(p)
    else:
        up = src
    d = np.asarray(depth(src)["depth"].resize(up.size, Image.BICUBIC), np.float32)
    d = (d - d.min()) / (d.max() - d.min() + 1e-6)
    thr = np.quantile(d, 0.72)                     # nearest ~28% of the frame becomes the foreground layer
    a = np.clip((d - thr) / 0.08, 0, 1)
    a = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(6)))
    rgba = np.dstack([np.asarray(up), a])
    Image.fromarray(rgba, "RGBA").save(p.replace(".png", "_fg.png"))
    done.add(name); open(done_mark, "w").write("\n".join(sorted(done)))
    print("post", name, up.size, flush=True)

# ---------------- monster windows ----------------
WW, WH = 623, 975
ref = np.asarray(Image.open(os.path.join(A, "monsters", "wendigo_window.png")).convert("RGB"), np.float32)
rng = np.random.default_rng(5)
# bar layout measured on the original art: bars every 56 px starting at x=14
bars_x = [14 + 56 * k for k in range(12) if 14 + 56 * k < WW]
fogtex = np.asarray(Image.open(os.path.join(A, "fx", "fog_a.png")).resize((WW * 2, WW * 2)))[..., 3].astype(np.float32) / 255

for art_path in sorted(glob.glob(os.path.join(A, "monsters", "*_art.png"))):
    mid = os.path.basename(art_path).replace("_art.png", "")
    art = Image.open(art_path).convert("RGB")
    # fit full body inside the window (contain), feet near the bottom
    s = min(WW * 0.98 / art.width, WH * 0.97 / art.height)
    art = art.resize((int(art.width * s), int(art.height * s)), Image.LANCZOS)
    a = np.asarray(art, np.float32)
    # crimson grade to match the original roulette style
    lum = a.mean(2, keepdims=True)
    graded = np.concatenate([lum * 1.25 + a[..., :1] * 0.25, lum * 0.55, lum * 0.55], 2)
    graded = np.clip(graded * 0.65 + a * 0.45, 0, 255)
    # subject mask from brightness against the black background
    m = np.clip((lum[..., 0] - 14) / 30, 0, 1)
    canvas = np.zeros((WH, WW, 3), np.float32)
    bg = np.linspace(22, 10, WH)[:, None, None] * np.array([1.0, 0.95, 1.1])[None, None, :]
    canvas[:] = bg
    ox, oy = (WW - art.width) // 2, WH - art.height - 8
    reg = canvas[oy:oy + art.height, ox:ox + art.width]
    reg[:] = reg * (1 - m[..., None]) + graded * m[..., None]
    # red mist at the feet
    fy = np.linspace(0, 1, WH)[:, None]
    fogm = fogtex[:WH, :WW] * np.clip((fy - 0.72) / 0.2, 0, 1)
    canvas += fogm[..., None] * np.array([150, 40, 45])
    # vertical bars (dark iron with a highlight edge)
    for bx in bars_x:
        for dx, col in [(-3, 0.35), (-2, 0.25), (-1, 0.2), (0, 0.55), (1, 0.25), (2, 0.2)]:
            x = bx + dx
            if 0 <= x < WW:
                canvas[:, x] = canvas[:, x] * 0.15 + np.array([28, 30, 38]) * (1 + col)
    canvas[0:12, 158:468] = np.array([190, 210, 240])        # light strip at the top of the cage
    canvas = np.clip(canvas, 0, 255).astype(np.uint8)
    Image.fromarray(canvas).filter(ImageFilter.UnsharpMask(1.2, 60, 2)).save(os.path.join(A, "monsters", f"{mid}_window.png"))
    print("window", mid)
print("post done")

# ---------------- distant silhouette of the episode monster (from the original roulette art) ----------------
w = np.asarray(Image.open(os.path.join(A, "monsters", "wendigo_window.png")).convert("RGB"), np.float32)
m = np.clip((w[..., 0] - 70) / 60, 0, 1)                     # creature is the bright red/bone part
m[int(w.shape[0] * 0.86):] = 0                               # drop the fog at the feet
m = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(2)))
sil = np.zeros((*m.shape, 4), np.uint8); sil[..., 3] = m
Image.fromarray(sil, "RGBA").save(os.path.join(A, "monsters", "wendigo_silhouette.png"))
print("silhouette ok")
