"""--offline stand-ins: let you check timing, cuts, captions and audio
without any API key. Uses a silent voiceover of estimated length, estimated
word timings and simple placeholder images."""
from __future__ import annotations

import textwrap
from pathlib import Path

from .config import HEIGHT, WIDTH
from .transcribe import script_words
from .util import cached, ffmpeg, mark_cached, write_json

WORDS_PER_SECOND = 2.75  # roughly a friendly, slightly fast read


def fake_voiceover(text: str, out: Path) -> Path:
    seconds = len(script_words(text)) / WORDS_PER_SECOND
    ffmpeg("-f", "lavfi", "-i", "anullsrc=r=44100:cl=mono", "-t", f"{seconds:.3f}",
           "-c:a", "libmp3lame", "-b:a", "128k", str(out))
    return out


def fake_words(text: str, audio_seconds: float, out: Path) -> list[dict]:
    words = script_words(text)
    weights = [len(w) + 2 for w in words]  # longer words take longer to say
    scale = audio_seconds / sum(weights)
    t, result = 0.0, []
    for w, wt in zip(words, weights):
        d = wt * scale
        result.append({"word": w, "start": round(t, 3), "end": round(t + d * 0.9, 3)})
        t += d
    write_json(out, result)
    return result


PALETTE = [((255, 214, 186), (255, 240, 220)), ((205, 230, 208), (240, 250, 235)),
           ((214, 214, 255), (240, 236, 255)), ((255, 206, 220), (255, 238, 242))]


def placeholder_images(scenes: list[str], folder: Path) -> list[Path]:
    from PIL import Image, ImageDraw, ImageFont

    folder.mkdir(parents=True, exist_ok=True)
    font_path = Path(__file__).resolve().parent.parent / "assets" / "fonts" / "Montserrat-ExtraBold.ttf"
    try:
        big = ImageFont.truetype(str(font_path), 160)
        small = ImageFont.truetype(str(font_path), 46)
    except OSError:
        big = small = ImageFont.load_default()
    paths = []
    for i, scene in enumerate(scenes, 1):
        out = folder / f"scene_{i:02d}_offline.png"
        paths.append(out)
        if cached(out, f"offline|{scene}"):
            continue
        top, bottom = PALETTE[(i - 1) % len(PALETTE)]
        img = Image.new("RGB", (WIDTH, HEIGHT))
        d = ImageDraw.Draw(img)
        for yy in range(HEIGHT):
            f = yy / HEIGHT
            d.line([(0, yy), (WIDTH, yy)], fill=tuple(int(a + (b - a) * f) for a, b in zip(top, bottom)))
        # a grid of dots so the Ken Burns motion and the 1.3x cuts are easy to see
        for gx in range(60, WIDTH, 120):
            for gy in range(60, HEIGHT, 120):
                d.ellipse([gx - 6, gy - 6, gx + 6, gy + 6], fill=(255, 255, 255))
        d.text((WIDTH // 2, 330), f"SCENE {i}", font=big, fill=(70, 60, 80), anchor="mm")
        body = "\n".join(textwrap.wrap(scene, 32))
        d.multiline_text((WIDTH // 2, 1550), body, font=small, fill=(70, 60, 80), anchor="mm", align="center")
        d.text((WIDTH // 2, 1800), "offline placeholder", font=small, fill=(150, 140, 160), anchor="mm")
        img.save(out)
        mark_cached(out, f"offline|{scene}")
    return paths
