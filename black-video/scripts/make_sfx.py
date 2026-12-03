"""Generate soft sound effects into public/sfx/ as WAV.

    python scripts/make_sfx.py

A sound is only generated when public/sfx/<name>.mp3 (your own file) is NOT there.
Existing generated .wav files are overwritten. Needs numpy.
"""
from __future__ import annotations

import wave
from pathlib import Path

import numpy as np

SR = 44100
OUT = Path(__file__).resolve().parent.parent / "public" / "sfx"
rng = np.random.default_rng(7)


def t_axis(seconds: float) -> np.ndarray:
    return np.arange(int(SR * seconds)) / SR


def fade(x: np.ndarray, a: float = 0.003, r: float = 0.01) -> np.ndarray:
    """Tiny fade in/out so nothing clicks."""
    half = max(1, len(x) // 2)
    n_a, n_r = min(half, max(1, int(SR * a))), min(half, max(1, int(SR * r)))
    env = np.ones_like(x)
    env[:n_a] = np.linspace(0, 1, n_a)
    env[-n_r:] = np.minimum(env[-n_r:], np.linspace(1, 0, n_r))
    return x * env


def lowpass(x: np.ndarray, cutoff: np.ndarray | float) -> np.ndarray:
    """One-pole low-pass; cutoff may change per sample (for sweeps)."""
    cutoff = np.broadcast_to(np.asarray(cutoff, dtype=float), x.shape)
    alpha = 1 - np.exp(-2 * np.pi * cutoff / SR)
    y = np.zeros_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc += alpha[i] * (x[i] - acc)
        y[i] = acc
    return y


def chirp(f0: float, f1: float, seconds: float, curve: str = "lin") -> np.ndarray:
    t = t_axis(seconds)
    if curve == "exp":
        f = f0 * (f1 / f0) ** (t / seconds)
    else:
        f = f0 + (f1 - f0) * t / seconds
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def bell(freq: float, seconds: float, decay: float) -> np.ndarray:
    t = t_axis(seconds)
    tone = np.sin(2 * np.pi * freq * t) + 0.45 * np.sin(2 * np.pi * freq * 2 * t) + 0.15 * np.sin(2 * np.pi * freq * 3.01 * t)
    return tone * np.exp(-t / decay)


def pad(x: np.ndarray, seconds: float) -> np.ndarray:
    out = np.zeros(int(SR * seconds))
    out[: len(x)] = x[: len(out)]
    return out


# ---------------- the sounds ----------------

def pop():
    t = t_axis(0.06)
    return chirp(600, 900, 0.06) * np.exp(-t / 0.018)


def whoosh(seconds=0.35):
    t = t_axis(seconds)
    noise = rng.standard_normal(len(t))
    p = t / seconds
    env = np.sin(np.pi * p) ** 2  # fast rise and fall
    sweep = 400 + 3600 * np.sin(np.pi * p)  # low-pass opens then closes
    return lowpass(noise, sweep) * env


def swoosh_soft():
    return whoosh(0.25) * 0.55


def ding():
    return bell(1200, 0.8, 0.22)


def click():
    t = t_axis(0.015)
    return rng.standard_normal(len(t)) * np.exp(-t / 0.003)


def tick():
    t = t_axis(0.008)
    return 0.5 * np.sin(2 * np.pi * 2000 * t) * np.exp(-t / 0.0025)


def glitch():
    out = np.zeros(int(SR * 0.12))
    for start, length in [(0.0, 0.018), (0.045, 0.012), (0.085, 0.022)]:
        t = t_axis(length)
        burst = rng.standard_normal(len(t)) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 180 * t)))
        s = int(SR * start)
        out[s : s + len(burst)] += fade(burst, 0.001, 0.003) * 0.7
    return out


def heartbeat():
    out = np.zeros(int(SR * 0.42))
    for start, amp in [(0.0, 1.0), (0.27, 0.75)]:  # thumps 150 ms apart
        t = t_axis(0.12)
        thump = np.sin(2 * np.pi * (60 + 25 * np.exp(-t / 0.02)) * t) * np.exp(-t / 0.04) * amp
        s = int(SR * start)
        out[s : s + len(thump)] += thump
    return lowpass(out, 400)


def unlock():
    c = click() * 0.8
    t = t_axis(0.012)
    metal = np.sin(2 * np.pi * 3200 * t) * np.exp(-t / 0.004) * 0.6
    rise = chirp(900, 1500, 0.09, "exp") * np.exp(-t_axis(0.09) / 0.06) * 0.5
    d = bell(1500, 0.5, 0.15) * 0.6
    out = np.zeros(int(SR * 0.65))
    out[: len(c)] += c
    out[: len(metal)] += metal
    s = int(SR * 0.05)
    out[s : s + len(rise)] += rise
    s = int(SR * 0.13)
    out[s : s + len(d)] += d[: len(out) - s]
    return out


def sparkle():
    out = np.zeros(int(SR * 0.3))
    for i, f in enumerate([1500, 1900, 2400, 3000]):
        t = t_axis(0.11)
        note = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.035)
        s = int(SR * i * 0.06)
        out[s : s + len(note)] += note[: len(out) - s] * (0.6 + 0.1 * i)
    return out


def drop():
    t = t_axis(0.4)
    return chirp(400, 80, 0.4, "exp") * np.exp(-t / 0.2)


def rain():
    """soft rain: filtered noise with tiny random drops, 2.2 s, fades in and out"""
    t = t_axis(2.2)
    base = lowpass(rng.standard_normal(len(t)), 2500) * 0.5
    drops = np.zeros(len(t))
    for _ in range(140):
        i = rng.integers(0, len(t) - 400)
        drops[i : i + 400] += np.sin(2 * np.pi * rng.uniform(2500, 5000) * t[:400]) * np.exp(-t[:400] / 0.004) * rng.uniform(0.1, 0.35)
    env = np.minimum(1, np.minimum(t / 0.4, (2.2 - t) / 0.5))
    return (base + drops) * env


def crack():
    """short noise burst + low thump"""
    out = np.zeros(int(SR * 0.35))
    t = t_axis(0.04)
    out[: len(t)] += rng.standard_normal(len(t)) * np.exp(-t / 0.008)
    t2 = t_axis(0.3)
    thump = np.sin(2 * np.pi * (70 + 40 * np.exp(-t2 / 0.03)) * t2) * np.exp(-t2 / 0.08) * 0.9
    s = int(SR * 0.01)
    out[s : s + len(thump)] += thump[: len(out) - s]
    return out


SOUNDS = {
    "pop": (pop, 0.55),
    "whoosh": (whoosh, 0.5),
    "swoosh_soft": (swoosh_soft, 0.5),
    "ding": (ding, 0.5),
    "click": (click, 0.5),
    "tick": (tick, 0.4),
    "glitch": (glitch, 0.45),
    "heartbeat": (heartbeat, 0.8),
    "unlock": (unlock, 0.55),
    "sparkle": (sparkle, 0.45),
    "drop": (drop, 0.55),
    "rain": (rain, 0.4),
    "crack": (crack, 0.7),
}


def write_wav(path: Path, x: np.ndarray, peak: float) -> None:
    x = fade(x)
    m = np.max(np.abs(x)) or 1.0
    x = x / m * peak
    data = (np.clip(x, -1, 1) * 32767).astype(np.int16)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for name, (fn, peak) in SOUNDS.items():
        if (OUT / f"{name}.mp3").exists():
            print(f"using your file:  sfx/{name}.mp3")
            continue
        write_wav(OUT / f"{name}.wav", fn(), peak)
        print(f"generated:        sfx/{name}.wav")


if __name__ == "__main__":
    main()
