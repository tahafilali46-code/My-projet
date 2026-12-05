"""Map data: Mercator-projected satellite pyramid + country polygons.

Coordinates used everywhere in the renderer are *normalized Web-Mercator*:
X in [0, 1) from lon -180..180, Y = 0.5 - ln(tan(pi/4 + lat/2)) / (2*pi).
"""
import json
import math
import os

import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, "cache")
BUILD = os.path.join(ROOT, "build")

LAT_TOP, LAT_BOT = 82.0, -72.0


def merc_y(lat):
    lat = np.clip(np.asarray(lat, dtype=np.float64), -85.0, 85.0)
    return 0.5 - np.log(np.tan(np.pi / 4 + np.radians(lat) / 2)) / (2 * np.pi)


def lonlat_to_xy(lon, lat):
    return (np.asarray(lon, dtype=np.float64) + 180.0) / 360.0, merc_y(lat)


Y_TOP = float(merc_y(LAT_TOP))
Y_BOT = float(merc_y(LAT_BOT))


def build_pyramid():
    """Reproject the equirectangular Blue Marble to Mercator and save mip levels."""
    os.makedirs(BUILD, exist_ok=True)
    out0 = os.path.join(BUILD, "merc_0.jpg")
    if os.path.exists(out0):
        return
    src = Image.open(os.path.join(CACHE, "geo", "bluemarble.jpg")).convert("RGB")
    W, H = src.size
    a = np.asarray(src)
    out_h = int(round((Y_BOT - Y_TOP) * W))
    ys = Y_TOP + (np.arange(out_h) + 0.5) / W           # normalized merc Y per output row
    lat = np.degrees(2 * np.arctan(np.exp((0.5 - ys) * 2 * np.pi)) - np.pi / 2)
    srow = (90.0 - lat) / 180.0 * H - 0.5
    r0 = np.clip(np.floor(srow).astype(int), 0, H - 1)
    r1 = np.clip(r0 + 1, 0, H - 1)
    f = (srow - np.floor(srow))[:, None, None].astype(np.float32)
    merc = np.empty((out_h, W, 3), np.uint8)
    step = 512
    for i in range(0, out_h, step):
        sl = slice(i, i + step)
        merc[sl] = (a[r0[sl]] * (1 - f[sl]) + a[r1[sl]] * f[sl] + 0.5).astype(np.uint8)
    img = Image.fromarray(merc)
    # Satellite grade: slightly deeper oceans, more contrast/saturation.
    from PIL import ImageEnhance
    img = ImageEnhance.Contrast(img).enhance(1.12)
    img = ImageEnhance.Color(img).enhance(1.15)
    lvl = 0
    while True:
        img.save(os.path.join(BUILD, f"merc_{lvl}.jpg"), quality=93)
        if img.width <= 1100:
            break
        img = img.resize((img.width // 2, img.height // 2), Image.LANCZOS)
        lvl += 1


def load_pyramid():
    levels = []
    i = 0
    while os.path.exists(os.path.join(BUILD, f"merc_{i}.jpg")):
        im = Image.open(os.path.join(BUILD, f"merc_{i}.jpg"))
        im.load()
        levels.append(im)
        i += 1
    return levels


def load_countries():
    """Return {ISO_A3: [ring arrays (N,2) in normalized merc]} for every country."""
    cache = os.path.join(BUILD, "countries.npz")
    if os.path.exists(cache):
        d = np.load(cache, allow_pickle=True)
        return d["countries"].item()
    out = {}
    # admin-0 countries keyed by ADM0_A3, plus map units (e.g. England) keyed "MU_<GU_A3>"
    for fname, key, prefix in (("countries.geojson", "ADM0_A3", ""), ("map_units.geojson", "GU_A3", "MU_")):
        gj = json.load(open(os.path.join(CACHE, "geo", fname)))
        for feat in gj["features"]:
            iso = prefix + feat["properties"][key]
            geom = feat["geometry"]
            polys = geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]
            for poly in polys:
                ring = np.asarray(poly[0], dtype=np.float64)  # outer ring only
                x, y = lonlat_to_xy(ring[:, 0], ring[:, 1])
                out.setdefault(iso, []).append(np.stack([x, y], 1).astype(np.float32))
    os.makedirs(BUILD, exist_ok=True)
    np.savez(cache, countries=np.array(out, dtype=object))
    return out


def bbox(rings, min_area_frac=0.02):
    """Bounding box of the main landmass (ignores tiny far-away islands)."""
    areas = []
    for r in rings:
        x, y = r[:, 0], r[:, 1]
        areas.append(abs(np.dot(x, np.roll(y, 1)) - np.dot(y, np.roll(x, 1))) / 2)
    big = max(areas)
    keep = [r for r, a in zip(rings, areas) if a >= big * min_area_frac]
    pts = np.concatenate(keep)
    return pts[:, 0].min(), pts[:, 1].min(), pts[:, 0].max(), pts[:, 1].max()


if __name__ == "__main__":
    build_pyramid()
    c = load_countries()
    print(len(c), "countries;", [im.size for im in load_pyramid()])
