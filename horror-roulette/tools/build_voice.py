"""Generate all narration / dialogue lines with Kokoro-82M (Apache-2.0, local, offline).
Each line is synthesized phrase-by-phrase ("..." = dramatic pause) so phrase timing is exact.
Writes assets/audio/voice/<id>.wav (48 kHz) and assets/audio/voice/manifest.json."""
import os, re, sys, json, subprocess, tempfile, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from common import *
from scipy.signal import resample_poly, butter, sosfilt
from kokoro_onnx import Kokoro

ELLIPSIS_PAUSE = 0.3

def trim(x, sr, thr=0.012, pad=0.03):
    idx = np.where(np.abs(x) > thr)[0]
    if len(idx) == 0: return x
    a = max(0, idx[0] - int(pad * sr)); b = min(len(x), idx[-1] + int(pad * sr))
    return x[a:b]

def ffmpeg_filter(x, sr, af):
    with tempfile.TemporaryDirectory() as d:
        i, o = f"{d}/i.wav", f"{d}/o.wav"
        sf.write(i, x, sr)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", i, "-af", af, "-ar", str(sr), o], check=True)
        y, _ = sf.read(o, dtype="float32")
    return y

def to_phonemes(k, text, pron):
    """Phonemize with espeak, then swap in the episode's custom pronunciations."""
    for a, b in pron.get("spoken", {}).items():
        text = text.replace(a, b)
    custom = pron.get("phonemes", {})
    words = sorted(custom, key=len, reverse=True)
    parts = re.split("(" + "|".join(re.escape(w) for w in words) + ")", text) if words else [text]
    out = []
    for part in parts:
        if part in custom: out.append(custom[part])
        elif part.strip(): out.append(k.tokenizer.phonemize(part, "en-us").strip())
        if part.endswith(" ") and out: out[-1] += " "
        if part.startswith(" ") and len(out) > 1: out[-2] = out[-2].rstrip() + " "
    return re.sub(r"\s+", " ", "".join(out)).strip()

def main():
    ep = load_episode(sys.argv[1] if len(sys.argv) > 1 else None)
    k = Kokoro(os.path.join(ROOT, "models/kokoro-v1.0.onnx"), os.path.join(ROOT, "models/voices-v1.0.bin"))
    outdir = os.path.join(ROOT, "assets/audio/voice"); os.makedirs(outdir, exist_ok=True)
    manifest = {}
    for scene, beat, line in all_lines(ep):
        vc = ep["voices"][line["speaker"]]
        phrases = [p.strip() for p in line["text"].split("...") if p.strip()]
        chunks, spans, t = [], [], 0.0
        for pi, ph in enumerate(phrases):
            # keep the ellipsis prosody (trailing off) by ending non-final phrases with a comma/ellipsis
            txt = ph if pi == len(phrases) - 1 else ph + "..."
            a, sr = k.create(to_phonemes(k, txt, ep.get("pronunciation", {})), voice=vc["voice"],
                             speed=vc["speed"], lang="en-us", is_phonemes=True)
            a = trim(a, sr)
            a = resample_poly(a, SR, sr).astype(np.float32)
            if pi > 0:
                gap = np.zeros(int(ELLIPSIS_PAUSE * SR), np.float32); chunks.append(gap); t += len(gap) / SR
            spans.append({"text": ph, "start": t, "end": t + len(a) / SR})
            chunks.append(a); t += len(a) / SR
        x = np.concatenate(chunks)
        # voice processing
        af = []
        if vc.get("pitch"):
            af.append(f"rubberband=pitch={2 ** (vc['pitch'] / 12):.5f}:formant=preserved")
        if line["speaker"] == "narrator":
            af.append("bass=g=3.5:f=110:w=0.7,equalizer=f=3200:t=q:w=1:g=1.5")
        if line["speaker"] == "itachi":
            af.append("bass=g=2:f=140:w=0.7,highpass=f=70")
        if vc.get("muffled"):
            af.append("highpass=f=260,lowpass=f=2600,equalizer=f=900:t=q:w=1:g=3")
        if vc.get("tremble"):
            af.append("vibrato=f=5.5:d=0.12,tremolo=f=4:d=0.12")
        if af:
            x = ffmpeg_filter(x, SR, ",".join(af))
        x = reverb(x, wet=vc.get("reverb", 0), seconds=1.8 if vc.get("muffled") else 1.2, decay=3.2)
        speech_len = spans[-1]["end"]
        x = x / (np.abs(x).max() + 1e-9) * 0.89 * vc.get("gain", 1.0)
        write_wav(os.path.join(outdir, f"{line['id']}.wav"), x)
        manifest[line["id"]] = {"speaker": line["speaker"], "text": line["text"], "duration": round(speech_len, 3),
                                "fileDuration": round(len(x) / SR, 3), "phrases": spans}
        print(f"{line['id']:4s} {speech_len:5.2f}s  {line['text']}")
    with open(os.path.join(outdir, "manifest.json"), "w") as f:
        json.dump(manifest, f, indent=1)
    print("total speech", round(sum(m["duration"] for m in manifest.values()), 1), "s")

if __name__ == "__main__":
    main()
