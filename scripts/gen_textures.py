"""Procedural textures: tileable fog, film grain frames, frost, glass scratches."""
import numpy as np, sys
from PIL import Image, ImageFilter
OUT = sys.argv[1]; rng = np.random.default_rng(3)
def tile_noise(size, octaves=6, base=4, persist=0.55):
    acc = np.zeros((size, size)); amp = 1; tot = 0
    for o in range(octaves):
        n = base * 2 ** o
        g = rng.random((n, n))
        img = Image.fromarray((g * 255).astype(np.uint8)).resize((size, size), Image.BICUBIC)
        # make tileable by wrapping the grid
        gw = np.pad(g, ((0, 1), (0, 1)), mode="wrap")
        img = Image.fromarray((gw * 255).astype(np.uint8)).resize((size + size // n, size + size // n), Image.BICUBIC).crop((0, 0, size, size))
        acc += np.asarray(img, float) / 255 * amp; tot += amp; amp *= persist
    return acc / tot
for i, (name, contrast) in enumerate([("fog_a", 2.4), ("fog_b", 3.0)]):
    n = tile_noise(1024)
    a = np.clip((n - 0.42) * contrast, 0, 1) ** 1.3
    rgba = np.zeros((1024, 1024, 4), np.uint8); rgba[..., :3] = 255; rgba[..., 3] = (a * 255).astype(np.uint8)
    Image.fromarray(rgba).filter(ImageFilter.GaussianBlur(6)).save(f"{OUT}/{name}.png")
for i in range(6):
    g = rng.normal(128, 38, (960, 540)).clip(0, 255).astype(np.uint8)
    Image.fromarray(g).save(f"{OUT}/grain_{i}.png")
# frost vignette for windows
yy, xx = np.mgrid[0:1920, 0:1080]; d = np.sqrt(((xx - 540) / 540) ** 2 + ((yy - 960) / 960) ** 2)
n = np.asarray(Image.fromarray((tile_noise(1024, 7, 8) * 255).astype(np.uint8)).resize((1080, 1920)), float) / 255
a = np.clip((d - 0.65) * 2.2 + (n - 0.5) * 1.2, 0, 1)
rgba = np.zeros((1920, 1080, 4), np.uint8); rgba[..., 0] = 200; rgba[..., 1] = 225; rgba[..., 2] = 255; rgba[..., 3] = (a * 200).astype(np.uint8)
Image.fromarray(rgba).save(f"{OUT}/frost.png")
print("textures ok")
