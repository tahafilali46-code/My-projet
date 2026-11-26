"""Step 4: turn each still into a moving clip.

USE_VIDEO_MODEL=true  -> 5 s clip from an image-to-video model on Replicate (paid)
USE_VIDEO_MODEL=false -> slow Ken Burns zoom/pan with ffmpeg (free)
All clips are normalised to 1080x1920, 30 fps, no audio.
"""
from __future__ import annotations

from pathlib import Path

from .config import FPS, HEIGHT, WIDTH, PipelineError, Settings
from .images import save_replicate_output
from .util import CostTracker, cached, duration, ffmpeg, info, mark_cached

COVER = (f"scale={WIDTH}:{HEIGHT}:force_original_aspect_ratio=increase,"
         f"crop={WIDTH}:{HEIGHT},setsar=1")

# Different gentle moves so consecutive scenes don't all look the same.
# zoom goes from z0 to z1; (fx, fy) is where the window ends up (0..1 of free space).
KEN_BURNS_MOVES = [
    {"z0": 1.00, "z1": 1.15, "x0": 0.5, "x1": 0.5, "y0": 0.5, "y1": 0.45},  # push in
    {"z0": 1.15, "z1": 1.02, "x0": 0.5, "x1": 0.5, "y0": 0.4, "y1": 0.5},   # pull out
    {"z0": 1.12, "z1": 1.12, "x0": 0.2, "x1": 0.8, "y0": 0.5, "y1": 0.5},   # pan right
    {"z0": 1.05, "z1": 1.18, "x0": 0.7, "x1": 0.4, "y0": 0.6, "y1": 0.4},   # push in + drift
]

SUPERSAMPLE = 3  # zoompan works in whole pixels; render big then shrink to avoid jitter


def ken_burns(image: Path, out: Path, seconds: float, move_index: int) -> None:
    frames = max(1, round(seconds * FPS))
    m = KEN_BURNS_MOVES[move_index % len(KEN_BURNS_MOVES)]
    bw, bh = WIDTH * SUPERSAMPLE, HEIGHT * SUPERSAMPLE
    p = f"(on/{max(frames - 1, 1)})"
    ease = f"(0.5-0.5*cos(PI*{p}))"  # smooth start and stop
    z = f"{m['z0']}+({m['z1'] - m['z0']})*{ease}"
    x = f"(iw-iw/zoom)*({m['x0']}+({m['x1'] - m['x0']})*{ease})"
    y = f"(ih-ih/zoom)*({m['y0']}+({m['y1'] - m['y0']})*{ease})"
    vf = (f"scale={bw}:{bh}:force_original_aspect_ratio=increase,crop={bw}:{bh},"
          f"zoompan=z='{z}':x='{x}':y='{y}':d={frames}:s={WIDTH}x{HEIGHT}:fps={FPS},"
          f"setsar=1,format=yuv420p")
    ffmpeg("-i", str(image), "-vf", vf, "-frames:v", str(frames),
           "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-an", str(out))


def video_model_clip(image: Path, scene: str, out: Path, s: Settings) -> None:
    s.require("REPLICATE_API_TOKEN")
    import replicate

    raw = out.with_name(out.stem + "_raw.mp4")
    prompt = (f"{scene}. Gentle natural motion, subtle camera movement, "
              "consistent character, no text, no watermark")
    try:
        client = replicate.Client(api_token=s.replicate_api_token)
        with image.open("rb") as f:
            output = client.run(
                s.video_model,
                input={"prompt": prompt, s.video_image_key: f, "duration": 5, **s.video_extra_input},
            )
        save_replicate_output(output, raw)
    except PipelineError:
        raise
    except Exception as e:  # noqa: BLE001
        raise PipelineError(f"Video generation failed for {image.name}: {e}")
    ffmpeg("-i", str(raw), "-vf", f"{COVER},fps={FPS},format=yuv420p",
           "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-an", str(out))


def make_clips(images: list[Path], scenes: list[str], slot_seconds: float, folder: Path,
               s: Settings, costs: CostTracker) -> list[Path]:
    folder.mkdir(parents=True, exist_ok=True)
    clips = []
    for i, (img, scene) in enumerate(zip(images, scenes), 1):
        img_key = img.with_suffix(img.suffix + ".key")
        img_id = img_key.read_text() if img_key.exists() else str(img.stat().st_mtime)
        if s.use_video_model:
            out = folder / f"scene_{i:02d}_ai.mp4"
            key = f"{s.video_model}|{s.video_image_key}|{s.video_extra_input}|{img_id}|{scene}"
            if cached(out, key):
                info(f"scene {i}/{len(images)}: cached AI clip")
            else:
                info(f"scene {i}/{len(images)}: generating 5 s clip with {s.video_model}...")
                video_model_clip(img, scene, out, s)
                mark_cached(out, key)
                costs.add("Replicate video clip", s.cost_video_clip)
        else:
            out = folder / f"scene_{i:02d}_kenburns.mp4"
            key = f"kb|{img_id}|{slot_seconds:.3f}|{i}"
            if cached(out, key):
                info(f"scene {i}/{len(images)}: cached Ken Burns clip")
            else:
                info(f"scene {i}/{len(images)}: Ken Burns {slot_seconds:.1f} s (free)")
                ken_burns(img, out, slot_seconds, i - 1)
                mark_cached(out, key)
        clips.append(out)
        info(f"           -> {out.name} ({duration(out):.2f} s)")
    return clips
