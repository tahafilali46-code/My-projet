"""Build img2img init images for shots that must stay consistent with existing art."""
import numpy as np, sys
from PIL import Image, ImageFilter
from scipy import ndimage
A = sys.argv[1]
# 1) Wendigo from the user's roulette art -> no bars, cold grade, in the snowy forest
w = np.asarray(Image.open(f"{A}/monsters/wendigo_window.png").convert("RGB"), np.float32)
import cv2
# inpaint the cage bars (every 56 px from x=14, ~7 px wide) and the light strip
barm = np.zeros(w.shape[:2], np.uint8)
for bx in range(14, w.shape[1], 56): barm[:, max(0, bx - 5):bx + 5] = 255
barm[:22] = 255
nob = cv2.inpaint(w.astype(np.uint8), barm, 7, cv2.INPAINT_TELEA).astype(np.float32)
lum0 = nob.mean(2)
m = np.maximum(np.clip(((nob[..., 0] - nob[..., 2]) - 12) / 25, 0, 1), np.clip((lum0 - 70) / 40, 0, 1))
m[:22] = 0; m[int(w.shape[0] * 0.86):] = 0
m = ndimage.binary_opening(ndimage.binary_closing(m > 0.45, iterations=2), iterations=1).astype(np.float32)
m = ndimage.gaussian_filter(m, 1.2)
m = ndimage.gaussian_filter(m, 1.5)
lum = nob.mean(2, keepdims=True)
cold = np.clip(lum * np.array([0.95, 0.97, 1.05]) * 1.25 + (nob - lum) * 0.45, 0, 255)  # grey skin, mostly desaturated
bg = Image.open(f"{A}/scenes/cabin_night.png").convert("RGB")
W, H = 768, 1216
bg = bg.resize((W, int(bg.height * W / bg.width))).crop((0, 0, W, H))
bg = np.asarray(bg, np.float32)
# creature cut-out scaled to fill most of the frame height
s = H * 0.92 / w.shape[0]
cw, ch = int(w.shape[1] * s), int(w.shape[0] * s)
cimg = np.asarray(Image.fromarray(cold.astype(np.uint8)).resize((cw, ch), Image.LANCZOS), np.float32)
cm = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).resize((cw, ch), Image.LANCZOS), np.float32)[..., None] / 255
ox, oy = (W - cw) // 2 + 20, H - ch - 10
reg = bg[oy:oy + ch, ox:ox + cw]
reg[:] = reg * (1 - cm) + cimg * cm
Image.fromarray(bg.astype(np.uint8)).save(f"{A}/inits/_init_wendigo_story.png")
# 2) giant footprint + boot for scale
fp = Image.open(f"{A}/inits/_giant_print.png").convert("RGB").resize((768, 1344))
boots = Image.open(f"{A}/inits/boots_ref.png").convert("RGB")
bw = boots.width / 768
boot = boots.crop((int(370 * bw), int(400 * bw), int(560 * bw), int(700 * bw))).resize((190, 300), Image.LANCZOS)
bm = Image.new('L', boot.size, 0); from PIL import ImageDraw; ImageDraw.Draw(bm).ellipse((10, 10, 180, 290), fill=255); bm = bm.filter(ImageFilter.GaussianBlur(14))
fpa = fp.copy(); fpa.paste(boot, (548, 860), bm)
fpa.save(f"{A}/inits/_init_footprints.png")
print("inits ok")
# override: whole inpainted artwork (no cut-out), cold-graded; img2img builds the forest around it
lum = nob.mean(2, keepdims=True)
cold2 = np.clip(lum * np.array([0.9, 0.95, 1.1]) * 1.15 + (nob - lum) * 0.35 + np.array([4, 8, 18]), 0, 255)
Image.fromarray(cold2.astype(np.uint8)).resize((768, 1216), Image.LANCZOS).save(f"{A}/inits/_init_wendigo_story.png")
print("wendigo init v2 ok")
