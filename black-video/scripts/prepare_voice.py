"""Prepare a recorded voiceover for the video (works offline, no speech model needed).

    python scripts/prepare_voice.py path/to/recording.(mp3|m4a|wav|ogg|opus)

1. Cleans the audio and removes the silent gaps: long pauses are shortened to
   MAX_PAUSE seconds (natural breathing is kept), start/end silence is cut.
2. Finds the speech parts and lines them up with the script lines in src/script.ts:
   the biggest pauses become the breaks between lines (one line per scene).
3. Spreads each line's words over its speech parts (longer words get more time),
   so the karaoke captions follow the voice.

Writes public/voiceover.mp3 and public/voiceover.json ([{word, start, end}, ...]),
which the video picks up automatically (scenes then start where their line starts).
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_MP3 = ROOT / "public" / "voiceover.mp3"
OUT_JSON = ROOT / "public" / "voiceover.json"

SILENCE_DB = -38  # quieter than this counts as silence
MIN_GAP = 0.12  # a pause must last this long to count
MAX_PAUSE = 0.25  # pauses are shortened to about this...
EXTRA = 0.15  # ...plus up to this much for very long pauses (so line breaks stay the longest)


def run(cmd: list[str]) -> str:
    p = subprocess.run(cmd, capture_output=True, text=True)
    if p.returncode != 0:
        sys.exit(f"ffmpeg failed: {p.stderr[-800:]}")
    return p.stderr


def duration(path: Path) -> float:
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
                         capture_output=True, text=True).stdout
    return float(out.strip())


def silences(path: Path) -> list[tuple[float, float]]:
    log = run(["ffmpeg", "-hide_banner", "-i", str(path), "-af", f"silencedetect=noise={SILENCE_DB}dB:d={MIN_GAP}", "-f", "null", "-"])
    starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", log)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", log)]
    total = duration(path)
    if len(ends) < len(starts):
        ends.append(total)
    return list(zip(starts, ends))


def script_lines() -> list[str]:
    src = (ROOT / "src" / "script.ts").read_text(encoding="utf-8")
    block = src[src.index("export const SCENES"): src.index("];", src.index("export const SCENES"))]
    out = []
    for m in re.finditer(r"line:\s*(['\"])(.*?)(?<!\\)\1", block):
        out.append(m.group(2).replace("\\'", "'").replace('\\"', '"'))
    return out


def blue_lines() -> list[str]:
    src = (ROOT / "src" / "blueScript.ts").read_text(encoding="utf-8")
    block = src[src.index("export const BLUE_SCENES"): src.index("export const BLUE_UI")]
    lines = []
    for m in re.finditer(r"line:\s*(['\"])(.*?)(?<!\\)\1", block, re.S):
        txt = m.group(2).replace("\\'", "'").replace('\\"', '"')
        if txt:
            lines.append(txt)
    return lines


def main_blue() -> None:
    """Blue video: keep the recording as it is, find where each line starts.

    python scripts/prepare_voice.py --blue   (reads public/voiceover_blue.mp3)
    Silence: -40 dB, at least 0.25 s. Speech parts are merged so there is one per line.
    Writes public/voiceover_blue.json {lead, lines:[{start, end}]} (times after the lead-in).
    """
    src = ROOT / "public" / "voiceover_blue.mp3"
    if len(sys.argv) > 2:
        src = Path(sys.argv[2])
    if not src.exists():
        sys.exit(f"Not found: {src}")
    total = duration(src)
    log = run(["ffmpeg", "-hide_banner", "-i", str(src), "-af", "silencedetect=noise=-40dB:d=0.25", "-f", "null", "-"])
    starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", log)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", log)]
    if len(ends) < len(starts):
        ends.append(total)
    speech, t = [], 0.0
    for s0, e0 in zip(starts, ends):
        if s0 > t + 0.03:
            speech.append([t, s0])
        t = e0
    if t < total - 0.03:
        speech.append([t, total])
    lines = blue_lines()
    n = len(lines)
    if len(speech) < n:
        sys.exit(f"Found only {len(speech)} speech parts for {n} lines: leave a short pause between lines.")
    # merge the parts separated by the smallest pauses until there is one part per line
    while len(speech) > n:
        gaps = [speech[i + 1][0] - speech[i][1] for i in range(len(speech) - 1)]
        i = gaps.index(min(gaps))
        speech[i] = [speech[i][0], speech[i + 1][1]]
        del speech[i + 1]
    lead = max(0.0, speech[0][0] - 0.05)
    out = {"lead": round(lead, 3), "lines": [{"start": round(a - lead, 3), "end": round(b - lead, 3)} for a, b in speech]}
    (ROOT / "public" / "voiceover_blue.json").write_text(json.dumps(out, indent=1))
    print(f"lead-in silence trimmed: {lead:.2f} s; {n} lines detected:")
    for (a, b), line in zip(speech, lines):
        print(f"  {a - lead:6.2f}s - {b - lead:6.2f}s  {line[:70]}")


def main() -> None:
    if len(sys.argv) >= 2 and sys.argv[1] == "--blue":
        return main_blue()
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    src = Path(sys.argv[1])
    tmp = Path(tempfile.mkdtemp())
    clean = tmp / "clean.wav"
    # mono 48 kHz, remove rumble, gentle level
    run(["ffmpeg", "-y", "-hide_banner", "-i", str(src), "-ac", "1", "-ar", "48000",
         "-af", "highpass=f=70,lowpass=f=12000,dynaudnorm=f=200:g=11", str(clean)])

    # 1) keep speech, shorten pauses
    total = duration(clean)
    gaps = silences(clean)
    keep: list[tuple[float, float]] = []  # (start, end) of audio pieces to keep
    t = 0.0
    lead = gaps[0][1] - 0.05 if gaps and gaps[0][0] <= 0.05 else 0.0
    t = max(0.0, lead)
    for s, e in gaps:
        if e <= t:
            continue
        if s > t:
            keep.append((t, s))
        pause = e - s
        if e >= total - 0.01:  # trailing silence
            t = total
            break
        if pause > MAX_PAUSE:
            new = MAX_PAUSE + EXTRA * min(1.0, (pause - MAX_PAUSE) / 1.0)  # longer pause stays a bit longer
            keep.append((s, s + new / 2))  # half before, half after the cut
            t = e - new / 2
        else:
            keep.append((s, e))
            t = e
    if t < total:
        keep.append((t, total))
    keep = [(a, b) for a, b in keep if b - a > 0.005]

    sel = "+".join(f"between(t,{a:.4f},{b:.4f})" for a, b in keep)
    trimmed = tmp / "trimmed.wav"
    run(["ffmpeg", "-y", "-hide_banner", "-i", str(clean), "-af", f"aselect='{sel}',asetpts=N/SR/TB,afade=t=in:d=0.02", str(trimmed)])
    run(["ffmpeg", "-y", "-hide_banner", "-i", str(trimmed), "-c:a", "libmp3lame", "-b:a", "192k", str(OUT_MP3)])
    new_total = duration(OUT_MP3)

    # 2) speech parts in the trimmed audio
    g2 = [(s, e) for s, e in silences(OUT_MP3)]
    speech: list[tuple[float, float]] = []
    t = 0.0
    for s, e in g2:
        if s > t + 0.03:
            speech.append((t, s))
        t = e
    if t < new_total - 0.03:
        speech.append((t, new_total))
    if not speech:
        sys.exit("No speech found in the recording.")

    lines = script_lines()
    n = len(lines)
    # the (n-1) biggest pauses between speech parts = breaks between lines
    pauses = sorted(range(len(speech) - 1), key=lambda i: speech[i + 1][0] - speech[i][1], reverse=True)
    if len(speech) >= n:
        cuts = sorted(pauses[: n - 1])
        groups, start = [], 0
        for c in cuts:
            groups.append(speech[start: c + 1])
            start = c + 1
        groups.append(speech[start:])
    else:
        # not enough pauses: split the whole speech by the share of words in each line
        print("warning: fewer pauses than lines, timing lines by word count")
        a, b = speech[0][0], speech[-1][1]
        counts = [len(l.split()) for l in lines]
        tot = sum(counts)
        groups, acc = [], a
        for c in counts:
            d = (b - a) * c / tot
            groups.append([(acc, acc + d)])
            acc += d

    # 3) words of each line over its speech parts, weighted by length
    words = []
    for line, parts in zip(lines, groups):
        toks = line.split()
        weights = [max(2, len(re.sub(r"[^\w']", "", w))) + 1 for w in toks]
        span = sum(b - a for a, b in parts)
        per = span / sum(weights)
        # walk through the speech parts placing words back to back
        pi, pos = 0, parts[0][0]
        for tok, wgt in zip(toks, weights):
            need = wgt * per
            start = pos
            while need > 1e-6:
                a, b = parts[pi]
                room = b - pos
                if need <= room or pi == len(parts) - 1:
                    pos += need
                    need = 0
                else:
                    need -= room
                    pi += 1
                    pos = parts[pi][0]
            words.append({"word": tok, "start": round(start, 3), "end": round(min(pos, new_total), 3)})

    OUT_JSON.write_text(json.dumps(words, indent=1, ensure_ascii=False))
    print(f"voice: {total:.1f}s -> {new_total:.1f}s after removing pauses; {len(speech)} speech parts; "
          f"{len(words)} words for {n} lines")
    for line, parts in zip(lines, groups):
        print(f"  {parts[0][0]:6.2f}s  {line}")


if __name__ == "__main__":
    main()
