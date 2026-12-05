"""Voiceover: Kokoro-82M (offline) -> build/voice.wav + build/timeline.json.

Each sentence is synthesised separately and trimmed, so its start/end are exact.
Word times inside a sentence are spread by estimated syllable weight, which keeps
word-by-word captions in step with speech to within ~0.1 s.
"""
import json
import os
import re

import numpy as np
import soundfile as sf

from geo import BUILD, CACHE, ROOT

SR = 24000
SPEED = 1.0
GAP_SEGMENT = 0.40       # silence between two country lines
PAUSE_AFTER = {"…": 0.55, "?": 0.30, ".": 0.18, "!": 0.2}
LEAD_IN = 0.25
TOTAL = 60.0


def syllables(word):
    w = re.sub(r"[^a-z]", "", word.lower())
    if not w:
        return 0.5
    n = len(re.findall(r"[aeiouy]+", w))
    if w.endswith("e") and n > 1 and not w.endswith("le"):
        n -= 1
    return max(1, n) + (0.6 if word[-1:] in ",.?!…" else 0)


def split_sentences(text):
    parts = re.split(r"(?<=[.?!…])\s+", text.strip())
    return [p for p in parts if p]


def trim(a, thr=0.012):
    idx = np.where(np.abs(a) > thr)[0]
    if len(idx) == 0:
        return a
    s = max(0, idx[0] - int(0.02 * SR))
    e = min(len(a), idx[-1] + int(0.04 * SR))
    return a[s:e]


def main():
    from kokoro_onnx import Kokoro

    script = json.load(open(os.path.join(ROOT, "script.json")))
    k = Kokoro(os.path.join(CACHE, "tts", "kokoro-q8.onnx"), os.path.join(CACHE, "tts", "voices.bin"))
    fixes = script.get("phoneme_fixes", {})
    voice = script["voice"]

    audio = [np.zeros(int(LEAD_IN * SR), np.float32)]
    t = LEAD_IN
    timeline = []
    for seg in script["segments"]:
        disp_sent = split_sentences(seg["text"])
        tts_sent = split_sentences(seg.get("tts", seg["text"]))
        assert len(disp_sent) == len(tts_sent), seg["id"]
        pb = seg.get("pause_before", 0.0)
        if pb:
            audio.append(np.zeros(int(pb * SR), np.float32))
            t += pb
        entry = {"id": seg["id"], "start": t, "words": []}
        for di, (ds, ts) in enumerate(zip(disp_sent, tts_sent)):
            ph = k.tokenizer.phonemize(ts.replace("…", "..."), "en-us")
            for a_, b_ in fixes.items():
                ph = ph.replace(a_, b_)
            a, sr = k.create(ph, voice=voice, speed=SPEED, lang="en-us", is_phonemes=True)
            assert sr == SR
            a = trim(a.astype(np.float32))
            dur = len(a) / SR
            words = ds.split()
            wts = np.array([syllables(w) for w in words], float)
            cum = np.concatenate([[0], np.cumsum(wts)]) / wts.sum()
            for i, w in enumerate(words):
                entry["words"].append({"w": w, "t": round(t + cum[i] * dur * 0.97, 3),
                                       "end": round(t + cum[i + 1] * dur, 3)})
            audio.append(a)
            t += dur
            last = ds[-1]
            is_last = di == len(disp_sent) - 1
            pause = PAUSE_AFTER.get(last, 0.12) if not is_last else (
                0.35 if seg.get("type") in ("hook", "finale") else GAP_SEGMENT)
            audio.append(np.zeros(int(pause * SR), np.float32))
            t += pause
        entry["end"] = t
        timeline.append(entry)
    tail = max(1.2, TOTAL - t)
    audio.append(np.zeros(int(tail * SR), np.float32))
    v = np.concatenate(audio)
    v = v / (np.abs(v).max() + 1e-9) * 0.89
    os.makedirs(BUILD, exist_ok=True)
    sf.write(os.path.join(BUILD, "voice.wav"), v, SR)
    total = len(v) / SR
    json.dump({"duration": total, "segments": timeline},
              open(os.path.join(BUILD, "timeline.json"), "w"), indent=1, ensure_ascii=False)
    print(f"voice {total:.2f}s")
    for e in timeline:
        print(f"  {e['id']:12s} {e['start']:6.2f} -> {e['end']:6.2f}")


if __name__ == "__main__":
    main()
