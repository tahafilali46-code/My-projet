"""Steps 5-8: timing and cuts, captions, audio mix, final export."""
from __future__ import annotations

import math
from pathlib import Path

from .config import FPS, HEIGHT, ROOT, WIDTH, PipelineError
from .util import duration, ffmpeg, info

ZOOM = 1.3
MAX_SHOT_SECONDS = 3.0   # visual change at least this often
FONT_DIR = ROOT / "assets" / "fonts"
FONT_FILE = FONT_DIR / "Montserrat-ExtraBold.ttf"


# ---------- Step 5: timing ----------

def plan_shots(n_scenes: int, total_seconds: float, clip_frames: list[int]) -> list[dict]:
    """Spread scenes evenly, then split each scene into 2-3 s shots that
    alternate between the full frame and a 1.3x crop of the same clip."""
    total = round(total_seconds * FPS)
    bounds = [round(i * total / n_scenes) for i in range(n_scenes + 1)]
    shots = []
    for i in range(n_scenes):
        scene_frames = bounds[i + 1] - bounds[i]
        k = max(1, math.ceil(scene_frames / (MAX_SHOT_SECONDS * FPS)))
        cuts = [round(j * scene_frames / k) for j in range(k + 1)]
        clip_len = clip_frames[i]
        for j in range(k):
            offset, n = cuts[j], cuts[j + 1] - cuts[j]
            if clip_len >= scene_frames:
                src = offset                       # clip is long enough: play straight through
            else:
                # clip too short: spread the shots over the whole clip (start ... end)
                room = max(clip_len - n, 0)
                src = round(j * room / (k - 1)) if k > 1 else 0
            if src + n > clip_len:
                raise PipelineError(f"Scene {i + 1}: clip is {clip_len / FPS:.1f} s but a shot needs {n / FPS:.1f} s")
            shots.append({"scene": i, "src_frame": src, "frames": n, "zoom": j % 2 == 1})
    return shots


def render_shots(clips: list[Path], shots: list[dict], folder: Path) -> Path:
    folder.mkdir(parents=True, exist_ok=True)
    for old in folder.glob("shot_*.mp4"):
        old.unlink()
    lines = []
    for idx, sh in enumerate(shots):
        out = folder / f"shot_{idx:03d}.mp4"
        start, end = sh["src_frame"], sh["src_frame"] + sh["frames"]
        vf = f"trim=start_frame={start}:end_frame={end},setpts=PTS-STARTPTS"
        if sh["zoom"]:
            # 1.3x crop, a little above centre where the faces usually are
            vf += (f",crop=iw/{ZOOM}:ih/{ZOOM}:(iw-iw/{ZOOM})/2:(ih-ih/{ZOOM})*0.4,"
                   f"scale={WIDTH}:{HEIGHT}:flags=lanczos")
        vf += ",setsar=1,format=yuv420p"
        ffmpeg("-i", str(clips[sh["scene"]]), "-vf", vf, "-frames:v", str(sh["frames"]),
               "-r", str(FPS), "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-an", str(out))
        lines.append(f"file '{out.name}'")
    concat_list = folder / "shots.txt"
    concat_list.write_text("\n".join(lines) + "\n")
    joined = folder / "joined.mp4"
    ffmpeg("-f", "concat", "-safe", "0", "-i", str(concat_list), "-c", "copy", str(joined))
    return joined


# ---------- Step 6: captions ----------

def _ts(t: float) -> str:
    cs = max(0, round(t * 100))
    h, cs = divmod(cs, 360000)
    m, cs = divmod(cs, 6000)
    s, cs = divmod(cs, 100)
    return f"{h}:{m:02d}:{s:02d}.{cs:02d}"


def _ass_escape(text: str) -> str:
    return text.replace("\\", "").replace("{", "(").replace("}", ")")


def write_captions(words: list[dict], out: Path, end_time: float, size: int = 110) -> Path:
    if FONT_FILE.exists():
        font, bold = "Montserrat ExtraBold", 0
    else:
        info("note: assets/fonts/Montserrat-ExtraBold.ttf missing, falling back to DejaVu Sans Bold")
        font, bold = "DejaVu Sans", -1
    x, y = WIDTH // 2, round(HEIGHT * 0.55)
    header = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {WIDTH}
PlayResY: {HEIGHT}
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Word,{font},{size},&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,{bold},0,0,0,100,100,0,0,1,8,0,5,40,40,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    events = []
    for i, w in enumerate(words):
        start = w["start"]
        if i + 1 < len(words):
            nxt = words[i + 1]["start"]
            # stay on screen until the next word, unless there is a real pause
            end = nxt if nxt - w["end"] < 0.6 else w["end"] + 0.2
        else:
            end = min(w["end"] + 0.4, end_time)
        end = max(end, start + 0.08)
        pop = r"{\pos(%d,%d)\fscx85\fscy85\t(0,90,\fscx100\fscy100)}" % (x, y)
        events.append(f"Dialogue: 0,{_ts(start)},{_ts(end)},Word,,0,0,0,,{pop}{_ass_escape(w['word'])}")
    out.write_text(header + "\n".join(events) + "\n", encoding="utf-8")
    return out


# ---------- Steps 7-8: audio mix + export ----------

def _filter_path(p: Path) -> str:
    """Escape a path for use inside an ffmpeg filter argument."""
    s = str(p).replace("\\", "/").replace(":", r"\:").replace("'", r"\'")
    return f"'{s}'"


def export_final(video: Path, voice: Path, captions: Path, total_seconds: float,
                 out: Path, music: Path | None) -> Path:
    T = f"{total_seconds:.3f}"
    fade_len = min(3.0, total_seconds / 4)
    inputs = ["-i", str(video), "-i", str(voice)]
    vf = f"[0:v]ass={_filter_path(captions)}:fontsdir={_filter_path(FONT_DIR)},format=yuv420p[v]"
    if music:
        inputs += ["-stream_loop", "-1", "-i", str(music)]
        af = (f"[1:a]aresample=48000,apad=whole_dur={T}[vo];"
              f"[2:a]aresample=48000,volume=-22dB,atrim=0:{T},"
              f"afade=t=out:st={total_seconds - fade_len:.3f}:d={fade_len:.3f}[m];"
              f"[vo][m]amix=inputs=2:duration=first:normalize=0[a]")
    else:
        af = f"[1:a]aresample=48000,apad=whole_dur={T}[a]"
    ffmpeg(*inputs, "-filter_complex", f"{vf};{af}", "-map", "[v]", "-map", "[a]",
           "-t", T, "-r", str(FPS),
           "-c:v", "libx264", "-profile:v", "high", "-preset", "medium", "-crf", "18",
           "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
           "-movflags", "+faststart", str(out))
    return out


def verify_output(path: Path) -> float:
    import json
    import subprocess

    proc = subprocess.run(["ffprobe", "-v", "error", "-print_format", "json", "-show_streams",
                           "-show_format", str(path)], capture_output=True, text=True)
    data = json.loads(proc.stdout or "{}")
    v = next((s for s in data.get("streams", []) if s["codec_type"] == "video"), None)
    a = next((s for s in data.get("streams", []) if s["codec_type"] == "audio"), None)
    if not v or not a:
        raise PipelineError("Final video is missing a video or audio stream")
    problems = []
    if (v["width"], v["height"]) != (WIDTH, HEIGHT):
        problems.append(f"size is {v['width']}x{v['height']}")
    if v["codec_name"] != "h264" or a["codec_name"] != "aac":
        problems.append(f"codecs are {v['codec_name']}/{a['codec_name']}")
    if v.get("r_frame_rate") != f"{FPS}/1":
        problems.append(f"frame rate is {v.get('r_frame_rate')}")
    if problems:
        raise PipelineError("Final video check failed: " + "; ".join(problems))
    return duration(path)
