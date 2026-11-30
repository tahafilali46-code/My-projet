"""Remove the background from Nori PNGs that are not transparent.

    pip install "rembg[cpu]" pillow
    python scripts/prepare_nori.py

Looks at public/nori/*.png. A file that already has transparent pixels is left
alone; others get their background removed (the original is kept as *.orig.png).
"""
from pathlib import Path

from PIL import Image

folder = Path(__file__).resolve().parent.parent / "public" / "nori"


def has_transparency(img: Image.Image) -> bool:
    if img.mode != "RGBA":
        return False
    return img.getchannel("A").getextrema()[0] < 250


def main() -> None:
    files = sorted(p for p in folder.glob("*.png") if not p.name.endswith(".orig.png"))
    if not files:
        print(f"No PNGs in {folder}")
        return
    remove = None
    for p in files:
        img = Image.open(p)
        if has_transparency(img):
            print(f"ok (already transparent): {p.name}")
            continue
        if remove is None:
            from rembg import remove  # imported only when needed
        print(f"removing background: {p.name}")
        img.save(p.with_suffix(".orig.png"))
        out = remove(img.convert("RGBA"))
        bbox = out.getchannel("A").getbbox()  # trim empty space so feet sit on the floor
        (out.crop(bbox) if bbox else out).save(p)


if __name__ == "__main__":
    main()
