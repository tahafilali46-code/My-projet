import json, os, re, numpy as np
from scipy.signal import fftconvolve
import soundfile as sf

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 48000

def episode_path(arg=None):
    return os.path.join(ROOT, arg or os.environ.get("EPISODE", "src/episodes/wendigo_vs_itachi.json"))

def load_episode(arg=None):
    with open(episode_path(arg)) as f:
        return json.load(f)

def all_lines(ep):
    for s in ep["scenes"]:
        for b in s["beats"]:
            if "line" in b:
                yield s, b, b["line"]

def syllables(word):
    w = re.sub(r"[^a-z0-9]", "", word.lower())
    if not w: return 0.5
    if w.isdigit() or ":" in word: return 3
    n = len(re.findall(r"[aeiouy]+", w))
    if w.endswith("e") and n > 1 and not w.endswith("le"): n -= 1
    return max(1, n)

def reverb_ir(seconds=1.6, decay=3.0, sr=SR, seed=1, damp=0.6):
    rng = np.random.default_rng(seed)
    n = int(seconds * sr); t = np.arange(n) / sr
    ir = rng.standard_normal(n) * np.exp(-decay * t)
    # simple one-pole lowpass increasing over time (air damping)
    out = np.empty_like(ir); y = 0.0
    a = damp
    for i in range(0, n, 256):
        seg = ir[i:i+256]
        for j in range(len(seg)):
            y = a * y + (1 - a) * seg[j]; out[i+j] = y
    out[:int(0.012*sr)] *= np.linspace(0, 1, int(0.012*sr))
    return out / np.sqrt((out**2).sum())

_IR = {}
def reverb(x, wet=0.2, seconds=1.6, decay=3.0, seed=1):
    if wet <= 0: return x
    key = (seconds, decay, seed)
    if key not in _IR: _IR[key] = reverb_ir(seconds, decay, seed=seed)
    y = fftconvolve(x, _IR[key])[:len(x) + len(_IR[key])]
    xx = np.concatenate([x, np.zeros(len(y) - len(x))])
    return xx * (1 - wet * 0.5) + y * wet

def write_wav(path, x, sr=SR):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    sf.write(path, np.asarray(x, np.float32), sr, subtype="PCM_24")

def read_wav(path):
    x, sr = sf.read(path, dtype="float32", always_2d=False)
    return x, sr
