"""Generate every voice line of an episode with local Kokoro TTS, apply per-line FX,
and align word timestamps with faster-whisper.

usage: python scripts/gen_voice.py episodes/ep01-wendigo/script.json public/assets/audio/voice
Writes <id>.wav (48 kHz mono, processed) + voice_manifest.json (durations + word timings).
"""
import json, os, sys, subprocess, re
import numpy as np, soundfile as sf
from scipy import signal
from kokoro_onnx import Kokoro

SR = 48000
script = json.load(open(sys.argv[1]))
OUT = sys.argv[2]
os.makedirs(OUT, exist_ok=True)
RAW = os.path.join(OUT, "_raw"); os.makedirs(RAW, exist_ok=True)
rng = np.random.default_rng(7)

kok = Kokoro("/home/user/models/kokoro-v1.0.onnx", "/home/user/models/voices-v1.0.bin")


def style_for(cfg):
    return sum(w * kok.get_voice_style(v) for v, w in cfg["blend"].items())


def ff(inp, out, af):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", inp, "-af", af, "-ar", str(SR), "-ac", "1", out], check=True)


def trim(x, thr=0.012, pad=0.04):
    env = np.convolve(np.abs(x), np.ones(480) / 480, "same")
    idx = np.where(env > thr)[0]
    if len(idx) == 0:
        return x
    a = max(0, idx[0] - int(pad * SR)); b = min(len(x), idx[-1] + int(pad * SR * 2))
    y = x[a:b].copy()
    f = int(0.01 * SR); y[:f] *= np.linspace(0, 1, f); y[-f:] *= np.linspace(1, 0, f)
    return y


def reverb(x, secs=1.2, wet=0.18, damp=3000):
    n = int(secs * SR)
    ir = rng.standard_normal(n) * np.exp(-np.linspace(0, 7, n))
    b, a = signal.butter(2, damp / (SR / 2)); ir = signal.lfilter(b, a, ir)
    ir /= np.sqrt((ir ** 2).sum())
    y = np.concatenate([x, np.zeros(n)])
    w = signal.fftconvolve(x, ir)[: len(y)]
    w = np.pad(w, (0, len(y) - len(w)))
    return y * (1 - wet) + w * wet * 0.6


def whisperize(x):
    """Noise-excited copy: keep spectral envelope, randomise phase -> breathy whisper."""
    f, t, Z = signal.stft(x, SR, nperseg=1024)
    mag = np.abs(Z)
    ph = np.exp(1j * rng.uniform(0, 2 * np.pi, Z.shape))
    _, y = signal.istft(mag * ph, SR, nperseg=1024)
    b, a = signal.butter(2, 900 / (SR / 2), "high"); y = signal.lfilter(b, a, y)
    return y[: len(x)]


def pitch(inp_arr, semis, formant="preserved"):
    tmp_i, tmp_o = os.path.join(RAW, "_p_in.wav"), os.path.join(RAW, "_p_out.wav")
    sf.write(tmp_i, inp_arr, SR)
    ff(tmp_i, tmp_o, f"rubberband=pitch={2 ** (semis / 12):.5f}:formant={formant}:pitchq=quality")
    y, _ = sf.read(tmp_o)
    return y[: len(inp_arr)] if len(y) >= len(inp_arr) else np.pad(y, (0, len(inp_arr) - len(y)))


def norm(x, peak=0.89):
    return x / (np.abs(x).max() + 1e-9) * peak


def static_noise(n, level=0.06):
    s = rng.standard_normal(n)
    b, a = signal.butter(2, [1200 / (SR / 2), 6000 / (SR / 2)], "band"); s = signal.lfilter(b, a, s)
    crackle = (rng.random(n) < 0.0015) * rng.standard_normal(n) * 6
    return (s + crackle) * level


def fx_chain(x, fx):
    if fx == "radio":
        b, a = signal.butter(4, [380 / (SR / 2), 3100 / (SR / 2)], "band")
        y = signal.lfilter(b, a, x) * 3.2
        y = np.tanh(y * 1.8) / np.tanh(1.8)            # driven, compressed walkie-talkie
        y = np.round(y * 64) / 64                        # light bit-crush grit
        y += static_noise(len(y), 0.05)
        # squelch bursts before/after the transmission
        pre, post = static_noise(int(0.35 * SR), 0.35), static_noise(int(0.28 * SR), 0.3)
        beep = 0.25 * np.sin(2 * np.pi * 1850 * np.arange(int(0.06 * SR)) / SR)
        return norm(np.concatenate([pre, y, post, np.zeros(int(0.03 * SR)), beep]), 0.8), 0.35
    if fx == "through_door":
        b, a = signal.butter(2, 3200 / (SR / 2)); y = signal.lfilter(b, a, x)
        return norm(reverb(y, 0.6, 0.12)), 0.0
    if fx == "room":
        return norm(reverb(x, 0.8, 0.1)), 0.0
    if fx == "wendigo":
        low = pitch(x, -4.0, "shifted")                   # darker throat layer
        sub = pitch(x, -12.0, "preserved")                 # sub-octave growl shadow
        t = np.arange(len(x)) / SR
        trem = 1 + 0.12 * np.sin(2 * np.pi * 7.3 * t)      # unnatural flutter
        y = x * 0.9 + low * 0.45 * trem + sub * 0.22 + whisperize(x) * 0.35
        y = np.tanh(y * 1.4) / np.tanh(1.4)
        y = reverb(y, 1.8, 0.3, 2400)
        return norm(y), 0.0
    if fx == "whisper":
        return None, 0.0
    return norm(reverb(x, 0.5, 0.05)), 0.0


def gen(text, cfg, speed):
    s, sr = kok.create(text, voice=style_for(cfg), speed=speed, lang="en-us")
    p = os.path.join(RAW, "_k.wav"); sf.write(p, s, sr)
    o = os.path.join(RAW, "_k48.wav")
    semis = cfg.get("pitch_semitones", 0)
    af = f"aresample={SR}"
    if semis:
        af += f",rubberband=pitch={2 ** (semis / 12):.5f}:formant=preserved:pitchq=quality"
    af += ",highpass=f=55,equalizer=f=140:t=q:w=1:g=2.5,equalizer=f=3500:t=q:w=1.5:g=1.5,acompressor=threshold=-20dB:ratio=3:attack=8:release=120"
    ff(p, o, af)
    y, _ = sf.read(o)
    return trim(y)


# ---------------- word alignment ----------------
from faster_whisper import WhisperModel
wm = WhisperModel("small.en", device="cpu", compute_type="int8")


def words_of(text):
    return re.findall(r"[A-Za-z0-9']+[^\sA-Za-z0-9']*", text)


def align(path, text, lead):
    target = text.split()
    a16 = signal.resample_poly(sf.read(path)[0], 1, 3).astype(np.float32)
    segs, _ = wm.transcribe(a16, word_timestamps=True, beam_size=5, initial_prompt=text, language="en")
    got = [w for s in segs for w in (s.words or [])]
    dur = sf.info(path).duration
    out = []
    if len(got) == len(target):
        for t, g in zip(target, got):
            out.append({"word": t, "start": round(max(0, g.start), 3), "end": round(min(dur, g.end), 3)})
    else:  # fall back: spread across the speech region proportionally to letters
        print(f"   align fallback ({len(got)} vs {len(target)}) for: {text}")
        a, b = lead, dur - (0.35 if lead else 0.05)
        L = [len(re.sub(r'\W', '', w)) + 1 for w in target]; tot = sum(L); c = a
        for w, l in zip(target, L):
            d = (b - a) * l / tot; out.append({"word": w, "start": round(c, 3), "end": round(c + d, 3)}); c += d
    return out


manifest = {"sampleRate": SR, "lines": []}
for ln in script["lines"]:
    cfg = dict(script["voices"][ln["speaker"]])
    speed = ln.get("speed", 1.0) * cfg.get("speed", 1.0)
    x = gen(ln["text"], cfg, speed)
    fx = ln.get("fx")
    y, lead = fx_chain(x, fx)
    if fx == "whisper":  # narrator says it, surrounded by whispering locals
        layers = [x * 0.75]
        for i, v in enumerate(["am_puck", "bm_lewis", "am_echo", "bm_daniel"]):
            w = trim(gen(ln["text"], {"blend": {v: 1.0}, "pitch_semitones": 0}, 0.85))
            w = whisperize(w) * 0.55
            d = int((0.05 + 0.11 * i) * SR)
            buf = np.zeros(len(x) + int(0.7 * SR)); buf[d:d + len(w)] += w[: len(buf) - d]
            layers.append(buf)
        L = max(len(l) for l in layers)
        y = norm(reverb(sum(np.pad(l, (0, L - len(l))) for l in layers), 1.0, 0.25), 0.85)
    path = os.path.join(OUT, f"{ln['id']}.wav")
    sf.write(path, y.astype(np.float32), SR, subtype="PCM_16")
    # align on the clean voice (better recognition), offset by FX lead-in
    clean = os.path.join(RAW, f"{ln['id']}_clean.wav"); sf.write(clean, x, SR)
    words = align(clean, ln["text"], 0)
    for w in words:
        w["start"] = round(w["start"] + lead, 3); w["end"] = round(w["end"] + lead, 3)
    dur = len(y) / SR
    manifest["lines"].append({**ln, "file": f"assets/audio/voice/{ln['id']}.wav", "duration": round(dur, 3), "words": words})
    print(f"{ln['id']:4s} {dur:5.2f}s  {ln['text']}")

json.dump(manifest, open(os.path.join(OUT, "voice_manifest.json"), "w"), indent=1)
print("total speech", sum(l["duration"] + l["pause"] for l in manifest["lines"]))
