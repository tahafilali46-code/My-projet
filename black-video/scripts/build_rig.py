"""Layers back to front: head (+eyelids), body, arms, scarf.

Cut Nori (public/nori/idle.png) into a 2D puppet rig.

    python scripts/build_rig.py

Writes public/nori/rig/: arm_left.png, arm_right.png, head.png, body.png,
eyelid_left.png, eyelid_right.png (+ head_<expr>.png for sad/happy/think.png if
those files exist), debug.png, and src/rig.generated.ts with the pivots.
All layers keep the full canvas size so they line up without offsets.
"left"/"right" are SCREEN sides (left = the character's right arm).
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "public" / "nori" / "idle.png"
OUT = ROOT / "public" / "nori" / "rig"
TS = ROOT / "src" / "rig.generated.ts"

# --- hand-picked from the image grid (canvas 561 x 1480) ---
# cut lines between arm and body, as (x, y) points from shoulder down
CUT_LEFT = [(190, 590), (156, 715), (146, 740), (138, 780), (134, 820), (134, 960)]
CUT_RIGHT = [(388, 590), (425, 700), (433, 780), (446, 820), (446, 960)]
ARM_TOP = 588
PIVOT_LEFT = (172, 628)  # shoulder joints
PIVOT_RIGHT = (398, 628)
NECK = (280, 540)
# elbows: middle of each arm, with the arm direction (shoulder -> hand) and the arm's half width
ELBOW_LEFT, AXIS_LEFT, R_LEFT = (108, 738), (-83, 225), 38
ELBOW_RIGHT, AXIS_RIGHT, R_RIGHT = (458, 740), (82, 230), 36
FEET = (280, 1478)
EYES = {"left": ((161, 354), (66, 64)), "right": ((364, 340), (66, 64))}  # centre, radii
FACE_SAMPLE = [(90, 290), (445, 280), (280, 250)]


def x_on_line(points, y):
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        if y0 <= y <= y1:
            return x0 + (x1 - x0) * (y - y0) / max(1, (y1 - y0))
    return points[-1][0] if y > points[-1][1] else points[0][0]


def masks(rgba: np.ndarray):
    h, w = rgba.shape[:2]
    r, g, b, a = [rgba[:, :, i].astype(int) for i in range(4)]
    opaque = a > 8
    ys, xs = np.mgrid[0:h, 0:w]
    # scarf colour (only below the face, so pink cheeks are not mistaken for it)
    orange = (r > 150) & (g < 160) & (b < 130) & (r > g + 40) & (ys >= 500)
    cutL = np.array([x_on_line(CUT_LEFT, y) for y in range(h)])[:, None]
    cutR = np.array([x_on_line(CUT_RIGHT, y) for y in range(h)])[:, None]
    in_arm_rows = (ys >= ARM_TOP) & (ys <= 960)  # arms only, not the shoes
    arm_l = opaque & ~orange & in_arm_rows & (xs < cutL)
    arm_r = opaque & ~orange & in_arm_rows & (xs > cutR)
    # head: in every column, everything above the first scarf pixel (and above y=600)
    first_orange = np.where(orange.any(axis=0), orange.argmax(axis=0), 600)
    first_orange = np.minimum(first_orange, 600)
    head = opaque & (ys < first_orange[None, :]) & ~arm_l & ~arm_r & (ys < 600)
    return opaque, orange, arm_l, arm_r, head


def layer(rgba: np.ndarray, mask: np.ndarray) -> Image.Image:
    out = rgba.copy()
    out[:, :, 3] = np.where(mask, rgba[:, :, 3], 0)
    return Image.fromarray(out)


def extend_head_down(head_img: Image.Image, px: int = 60) -> Image.Image:
    """Continue the bottom row of the head downwards (hidden behind the scarf) so tilting never shows a gap."""
    arr = np.array(head_img)
    h, w = arr.shape[:2]
    a = arr[:, :, 3]
    for x in range(w):
        col = np.where(a[:, x] > 200)[0]
        if len(col) == 0:
            continue
        last = col.max()
        if last < 420 or not (135 <= x <= 415):  # only columns hidden behind the scarf
            continue
        src = arr[last - 3, x].copy()
        arr[last + 1 : min(h, last + 1 + px), x] = src
    return Image.fromarray(arr)


def shoulder_caps(body: Image.Image, rgba: np.ndarray) -> Image.Image:
    """Round, shaded teal shoulders under the body where the arms were cut away."""
    base = Image.new("RGBA", body.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(base)
    for (px, py), inward in [(PIVOT_LEFT, 30), (PIVOT_RIGHT, -60)]:
        c = rgba[py + 60, px + inward, :3].astype(int)  # body colour just inside the shoulder
        d.ellipse([px - 38, py - 26, px + 38, py + 56], fill=tuple(int(v) for v in c) + (255,))
    base = base.filter(ImageFilter.GaussianBlur(2))
    base.alpha_composite(body)
    return base


def eyelid(rgba: np.ndarray, side: str) -> Image.Image:
    (cx, cy), (rx, ry) = EYES[side]
    cols = np.array([rgba[y, x, :3] for x, y in FACE_SAMPLE], dtype=float)
    base = cols.mean(axis=0)
    img = Image.new("RGBA", (rgba.shape[1], rgba.shape[0]), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=tuple(int(v) for v in base) + (255,))
    # a soft lash line at the bottom edge of the lid
    d.arc([cx - rx + 6, cy - ry + 6, cx + rx - 6, cy + ry - 2], start=20, end=160, fill=(20, 24, 40, 255), width=6)
    return img.filter(ImageFilter.GaussianBlur(1.2))


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    im = Image.open(SRC).convert("RGBA")
    rgba = np.array(im)
    opaque, orange, arm_l, arm_r, head = masks(rgba)

    layer(rgba, arm_l).save(OUT / "arm_left.png")
    layer(rgba, arm_r).save(OUT / "arm_right.png")
    # two segments per arm: upper arm (shoulder -> elbow) and forearm + hand (elbow -> hand).
    # The forearm layer also carries a round "elbow cap" cut from the arm itself, so the joint
    # stays round and seamless when it bends.
    h, w = arm_l.shape
    ys, xs = np.mgrid[0:h, 0:w]
    for side, m, (ex, ey), (ax, ay), r in [
        ("left", arm_l, ELBOW_LEFT, AXIS_LEFT, R_LEFT),
        ("right", arm_r, ELBOW_RIGHT, AXIS_RIGHT, R_RIGHT),
    ]:
        along = (xs - ex) * ax + (ys - ey) * ay  # < 0: shoulder side
        upper = m & (along < 0)
        cap = m & ((xs - ex) ** 2 + (ys - ey) ** 2 <= (r + 4) ** 2)
        fore = (m & (along >= 0)) | cap
        layer(rgba, upper).save(OUT / f"arm_{side}_upper.png")
        fore_img = layer(rgba, fore)
        # soften only the cap rim a little so it blends over the upper arm
        alpha = np.array(fore_img)[:, :, 3].astype(float)
        dist = np.sqrt((xs - ex) ** 2 + (ys - ey) ** 2)
        rim = cap & ~(m & (along >= 0)) & (dist > r)
        alpha[rim] *= np.clip((r + 4 - dist[rim]) / 4, 0, 1)
        arr = np.array(fore_img)
        arr[:, :, 3] = alpha.astype(np.uint8)
        Image.fromarray(arr).save(OUT / f"arm_{side}_fore.png")
    head_img = extend_head_down(layer(rgba, head))
    head_img.save(OUT / "head.png")
    # scarf as its own top layer (covers shoulders + neck seams); grown by 1 px for its soft edge
    scarf = np.array(Image.fromarray((orange & opaque).astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(3))) > 0
    scarf &= opaque & ~head
    layer(rgba, scarf).save(OUT / "scarf.png")
    body = layer(rgba, opaque & ~arm_l & ~arm_r & ~head & ~scarf)
    shoulder_caps(body, rgba).save(OUT / "body.png")
    eyelid(rgba, "left").save(OUT / "eyelid_left.png")
    eyelid(rgba, "right").save(OUT / "eyelid_right.png")

    # face expressions: only the head is taken from these images
    expressions = []
    for expr in ("sad", "happy", "think"):
        p = ROOT / "public" / "nori" / f"{expr}.png"
        if p.exists():
            other = np.array(Image.open(p).convert("RGBA").resize(im.size))
            _, _, _, _, head_e = masks(other)
            extend_head_down(layer(other, head_e)).save(OUT / f"head_{expr}.png")
            expressions.append(expr)

    # debug picture: outlines of every part + pivots
    dbg = Image.new("RGBA", im.size, (255, 0, 255, 255))
    dbg.alpha_composite(im)
    d = ImageDraw.Draw(dbg)
    for m, col in [(arm_l, (255, 255, 0, 255)), (arm_r, (0, 255, 255, 255)), (head, (255, 255, 255, 255))]:
        edge = Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.FIND_EDGES)
        ys, xs = np.nonzero(np.array(edge))
        for x, y in zip(xs[::2], ys[::2]):
            d.point((x, y), fill=col)
    for p in (PIVOT_LEFT, PIVOT_RIGHT, NECK, FEET, ELBOW_LEFT, ELBOW_RIGHT):
        d.ellipse([p[0] - 8, p[1] - 8, p[0] + 8, p[1] + 8], outline=(255, 0, 0, 255), width=3)
    dbg.convert("RGB").save(OUT / "debug.png")

    w, h = im.size
    data = {
        "width": w,
        "height": h,
        "pivots": {"armLeft": PIVOT_LEFT, "armRight": PIVOT_RIGHT, "elbowLeft": ELBOW_LEFT, "elbowRight": ELBOW_RIGHT, "neck": NECK, "feet": FEET},
        "eyes": {k: {"cx": v[0][0], "cy": v[0][1], "rx": v[1][0], "ry": v[1][1]} for k, v in EYES.items()},
        "expressions": expressions,
    }
    TS.write_text("// generated by scripts/build_rig.py, do not edit\nexport const RIG = " + json.dumps(data, indent=2) + " as const;\n")
    print("rig written:", ", ".join(sorted(p.name for p in OUT.glob("*.png"))))


if __name__ == "__main__":
    main()
