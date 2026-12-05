"""Removes a plain white/light background from AI-generated warrior images.

Usage: python3 tools/cutout.py            # processes assets/warriors_custom/*.{png,jpg,jpeg,webp}
Writes <name>.png with transparency next to the source (originals go to assets/warriors_custom/originals/).
Flood-fills from the borders, so white parts *inside* the figure are kept.
"""
import glob
import os
import shutil

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

D = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "warriors_custom")


def cutout(path, thr=28):
    im = Image.open(path).convert("RGB")
    a = np.asarray(im).astype(np.int16)
    bg = np.median(np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]]), axis=0)
    near = np.abs(a - bg).max(axis=2) < thr
    lab, _ = ndimage.label(near)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    mask = ~np.isin(lab, list(border))
    alpha = Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.2))
    out = im.convert("RGBA")
    out.putalpha(alpha)
    return out.crop(alpha.getbbox())


if __name__ == "__main__":
    os.makedirs(os.path.join(D, "originals"), exist_ok=True)
    for p in sorted(sum((glob.glob(os.path.join(D, e)) for e in ("*.png", "*.jpg", "*.jpeg", "*.webp")), [])):
        im = Image.open(p)
        if im.mode == "RGBA" and np.asarray(im)[..., 3].min() < 250:
            continue  # already transparent
        shutil.copy(p, os.path.join(D, "originals", os.path.basename(p)))
        res = cutout(p)
        dst = os.path.splitext(p)[0] + ".png"
        res.save(dst)
        if dst != p:
            os.remove(p)
        print("cut out", dst)
