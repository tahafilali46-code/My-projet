#!/usr/bin/env python3
"""Turn one script JSON into a finished vertical TikTok video.

    python make_video.py scripts/01_slow_blink.json
    python make_video.py scripts/01_slow_blink.json --offline   # no API calls, free
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

from pipeline.config import FPS, HEIGHT, MAX_SECONDS, MIN_SECONDS, ROOT, WIDTH, PipelineError, Settings
from pipeline.edit import export_final, plan_shots, render_shots, verify_output, write_captions
from pipeline.images import make_images
from pipeline.motion import make_clips
from pipeline.transcribe import transcribe
from pipeline.util import CostTracker, check_tools, duration, info, step
from pipeline.voiceover import make_voiceover

TAIL_SECONDS = 0.5  # small breath after the last word
STEPS = 8


def load_script(path: Path) -> dict:
    if not path.exists():
        raise PipelineError(f"Script not found: {path}")
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        raise PipelineError(f"{path} is not valid JSON: {e}")
    for field in ("id", "voiceover", "scenes"):
        if not data.get(field):
            raise PipelineError(f"{path} needs a non-empty '{field}'")
    if not isinstance(data["scenes"], list) or not all(isinstance(s, str) and s.strip() for s in data["scenes"]):
        raise PipelineError(f"'scenes' in {path} must be a list of text descriptions")
    return data


def check_length(seconds: float, what: str, allow_any: bool) -> None:
    if MIN_SECONDS <= seconds <= MAX_SECONDS:
        return
    msg = (f"{what} is {seconds:.1f} s, but the video must be {MIN_SECONDS:.0f}-{MAX_SECONDS:.0f} s. "
           + ("Make the voiceover text longer." if seconds < MIN_SECONDS else "Make the voiceover text shorter.")
           + " (Use --allow-any-length to skip this check.)")
    if allow_any:
        info("warning: " + msg)
    else:
        raise PipelineError(msg)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("script", type=Path, help="path to scripts/<id>.json")
    ap.add_argument("--offline", action="store_true",
                    help="no API calls: silent voiceover, estimated captions, placeholder images, Ken Burns")
    ap.add_argument("--allow-any-length", action="store_true", help="don't fail when outside 62-75 s")
    args = ap.parse_args()

    t0 = time.time()
    check_tools()
    s = Settings.load()
    if args.offline:
        s.use_video_model = False
    costs = CostTracker()
    script = load_script(args.script)
    vid, text, scenes = script["id"], script["voiceover"].strip(), script["scenes"]

    out_dir = ROOT / "output" / vid
    out_dir.mkdir(parents=True, exist_ok=True)
    mode = "OFFLINE test" if args.offline else ("AI video clips" if s.use_video_model else "Ken Burns (free motion)")
    print(f"Making '{vid}': {len(scenes)} scenes, {len(text.split())} words, mode: {mode}")

    from pipeline.images import load_characters
    load_characters(script.get("characters", "characters.json"))  # fail early if the file is wrong

    # 1. Voiceover
    step(1, STEPS, "Voiceover")
    if args.offline:
        from pipeline.offline import fake_voiceover
        voice = fake_voiceover(text, out_dir / "voiceover_offline.mp3")
    else:
        voice = make_voiceover(text, out_dir / "voiceover.mp3", s, costs)
    vo_seconds = duration(voice)
    total_seconds = vo_seconds + TAIL_SECONDS
    info(f"voiceover: {vo_seconds:.2f} s -> video length {total_seconds:.2f} s")
    check_length(total_seconds, "The video", args.allow_any_length)  # fail before paying for images

    # 2. Word timings
    step(2, STEPS, "Word timings")
    if args.offline:
        from pipeline.offline import fake_words
        words = fake_words(text, vo_seconds, out_dir / "words_offline.json")
        info("estimated timings (offline); real runs use Whisper")
    else:
        words = transcribe(voice, text, out_dir / "words.json", s, costs)
    info(f"{len(words)} words")

    # 3. Images
    step(3, STEPS, "Images")
    if args.offline:
        from pipeline.offline import placeholder_images
        images = placeholder_images(scenes, out_dir / "images")
        info(f"{len(images)} placeholder images")
    else:
        images = make_images(scenes, out_dir / "images", s, costs,
                             script.get("characters", "characters.json"))

    # 4. Motion
    slot = total_seconds / len(scenes)
    step(4, STEPS, f"Motion ({'video model' if s.use_video_model else 'Ken Burns'})")
    clips = make_clips(images, scenes, slot, out_dir / "clips", s, costs)

    # 5. Timing + cuts
    step(5, STEPS, "Timing and cuts")
    clip_frames = [round(duration(c) * FPS) for c in clips]
    shots = plan_shots(len(scenes), total_seconds, clip_frames)
    info(f"{len(scenes)} scenes x ~{slot:.1f} s, {len(shots)} shots "
         f"(avg {total_seconds / len(shots):.1f} s, full / 1.3x zoom alternating)")
    joined = render_shots(clips, shots, out_dir / "work")

    # 6. Captions
    step(6, STEPS, "Captions")
    captions = write_captions(words, out_dir / "captions.ass", total_seconds, s.caption_size)
    info(f"one word at a time -> {captions.name}")

    # 7 + 8. Audio and export
    step(7, STEPS, "Audio mix")
    music = ROOT / "assets" / "music.mp3"
    info("voiceover + assets/music.mp3 at -22 dB with fade-out" if music.exists()
         else "voiceover only (add assets/music.mp3 for background music)")
    step(8, STEPS, "Export")
    final = out_dir / "final.mp4"
    export_final(joined, voice, captions, total_seconds, final, music if music.exists() else None)
    final_seconds = verify_output(final)
    check_length(final_seconds, "final.mp4", args.allow_any_length)
    size_mb = final.stat().st_size / 1e6
    info(f"{final.relative_to(ROOT)}  {WIDTH}x{HEIGHT}, {FPS} fps, {final_seconds:.2f} s, {size_mb:.1f} MB")

    print(f"\nDone in {time.time() - t0:.0f} s.\nApproximate API cost for this run:")
    print(costs.summary())
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except PipelineError as e:
        print(f"\nERROR: {e}", file=sys.stderr)
        sys.exit(1)
    except KeyboardInterrupt:
        print("\nStopped.", file=sys.stderr)
        sys.exit(130)
