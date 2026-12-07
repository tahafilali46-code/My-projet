#!/usr/bin/env python3
"""
Synthesise every sound effect used by the video into public/sfx/*.wav
(48 kHz stereo). Pure numpy: no samples, no licences to worry about.

Drop your own file with the same name (e.g. public/sfx/growl.wav or .mp3)
to replace any of them; existing files are kept unless --force is given.
"""
import sys
import wave
from pathlib import Path

import numpy as np

SR = 48000
OUT = Path(__file__).resolve().parent.parent / "public" / "sfx"
FORCE = "--force" in sys.argv
rng = np.random.default_rng(1234)


# --------------------------------------------------------------------------- #
# DSP helpers
# --------------------------------------------------------------------------- #
def t_axis(d):
    return np.arange(int(round(d * SR))) / SR


def noise(d):
    return rng.uniform(-1, 1, int(round(d * SR)))


def onepole_lp(x, fc):
    fc = np.broadcast_to(np.asarray(fc, np.float64), x.shape)
    a = np.exp(-2 * np.pi * fc / SR)
    y = np.empty_like(x)
    s = 0.0
    for i in range(len(x)):
        s = (1 - a[i]) * x[i] + a[i] * s
        y[i] = s
    return y


def fft_filter(x, lo=None, hi=None, order=2):
    """Smooth band-pass in the frequency domain (zero-phase)."""
    n = len(x)
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(n, 1 / SR)
    g = np.ones_like(f)
    if lo:
        g *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1e-3)) ** (2 * order))
    if hi:
        g *= 1 / np.sqrt(1 + (f / hi) ** (2 * order))
    return np.fft.irfft(X * g, n)


def bandpass_sweep(x, centers, q=8.0):
    """Resonant band-pass (state-variable filter) with time-varying centre."""
    centers = np.broadcast_to(np.asarray(centers, np.float64), x.shape)
    y = np.empty_like(x)
    low = band = 0.0
    damp = 1.0 / q
    for i in range(len(x)):
        f = 2 * np.sin(np.pi * min(centers[i], SR / 6) / SR)
        high = x[i] - low - damp * band
        band += f * high
        low += f * band
        y[i] = band
    return y


def env_adsr(n, a, d, s, r, sustain_len=None):
    a, d, r = int(a * SR), int(d * SR), int(r * SR)
    sl = n - a - d - r if sustain_len is None else int(sustain_len * SR)
    sl = max(sl, 0)
    e = np.concatenate([np.linspace(0, 1, a, endpoint=False), np.linspace(1, s, d, endpoint=False),
                        np.full(sl, s), np.linspace(s, 0, r)])
    return np.pad(e, (0, max(0, n - len(e))))[:n]


def exp_decay(d, tau):
    return np.exp(-t_axis(d) / tau)


def reverb(x, size=2.5, mix=0.35, damp=4000, seed=5):
    r = np.random.default_rng(seed)
    n = int(size * SR)
    ir = r.normal(0, 1, n) * np.exp(-t_axis(size) * 6.9 / size)
    ir = fft_filter(ir, hi=damp)
    ir /= np.sqrt(np.sum(ir ** 2))
    L = len(x) + n
    nfft = 1 << (L - 1).bit_length()
    wet = np.fft.irfft(np.fft.rfft(x, nfft) * np.fft.rfft(ir, nfft), nfft)[:L]
    dry = np.pad(x, (0, n))
    return dry * (1 - mix) + wet * mix * 1.4


def saturate(x, drive=2.0):
    return np.tanh(x * drive) / np.tanh(drive)


def save(name, x, peak=0.95, st=None):
    path = OUT / f"{name}.wav"
    if path.exists() and not FORCE:
        print("keep", path.name)
        return
    if x.ndim == 1:
        x = np.stack([x, x], -1) if st is None else st
    x = x / (np.max(np.abs(x)) + 1e-9) * peak
    # tiny fades to avoid clicks
    f = min(64, len(x) // 4)
    x[:f] *= np.linspace(0, 1, f)[:, None]
    x[-f:] *= np.linspace(1, 0, f)[:, None]
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((x * 32767).astype("<i2").tobytes())
    print("wrote", path.name, f"{len(x) / SR:.2f}s")


def pan_lr(l, r):
    n = max(len(l), len(r))
    return np.stack([np.pad(l, (0, n - len(l))), np.pad(r, (0, n - len(r)))], -1)


# --------------------------------------------------------------------------- #
# sounds
# --------------------------------------------------------------------------- #
def clunk():
    d = 0.9
    t = t_axis(d)
    thump = np.sin(2 * np.pi * (70 * t + 40 * (1 - np.exp(-t * 30)) / 30)) * exp_decay(d, 0.09)
    metal = sum(np.sin(2 * np.pi * f * t + p) * exp_decay(d, tau)
                for f, tau, p in ((523, 0.25, 0), (1170, 0.18, 1), (1893, 0.12, 2), (2740, 0.08, 3), (3301, 0.06, 1.3)))
    click = fft_filter(noise(d), lo=1500) * exp_decay(d, 0.01)
    # ratchet before the clunk
    ratchet = np.zeros_like(t)
    for k in range(6):
        i = int((0.0 + k * 0.022) * SR)
        ln = int(0.006 * SR)
        ratchet[i:i + ln] += fft_filter(noise(ln / SR), lo=2500) * 0.5
    x = np.concatenate([ratchet[: int(0.14 * SR)], thump * 1.4 + metal * 0.35 + click * 0.8])
    return saturate(reverb(x, 1.2, 0.25), 1.5)


def tick():
    d = 0.06
    t = t_axis(d)
    x = fft_filter(noise(d), lo=2000, hi=9000) * exp_decay(d, 0.004)
    x += np.sin(2 * np.pi * 2300 * t) * exp_decay(d, 0.008) * 0.6
    x += np.sin(2 * np.pi * 180 * t) * exp_decay(d, 0.012) * 0.8
    return x


def heartbeat():
    d = 0.75
    t = t_axis(d)

    def beat(t0, amp, f0):
        tt = np.clip(t - t0, 0, None)
        e = (tt > 0) * np.exp(-tt / 0.07) * (1 - np.exp(-tt / 0.004))
        return amp * np.sin(2 * np.pi * (f0 * tt - 25 * tt * tt)) * e

    x = beat(0.0, 1.0, 55) + beat(0.2, 0.75, 48)
    x = fft_filter(x, hi=180)
    return saturate(x * 1.4, 2.5)


def impact():
    d = 3.2
    t = t_axis(d)
    sub = np.sin(2 * np.pi * (35 * t + 90 * (1 - np.exp(-t * 6)) / 6)) * exp_decay(d, 0.9)
    body = fft_filter(noise(d), hi=900) * exp_decay(d, 0.25) * 3
    crack = fft_filter(noise(d), lo=1200) * exp_decay(d, 0.03) * 1.2
    metal = sum(np.sin(2 * np.pi * f * t) * exp_decay(d, tau) for f, tau in ((147, 1.2), (311, 0.8), (622, 0.5), (877, 0.35)))
    x = sub * 1.6 + body + crack + metal * 0.25
    x = saturate(x, 3)
    return reverb(x, 3.0, 0.35, damp=2500)


def stamp():
    d = 1.5
    t = t_axis(d)
    x = np.sin(2 * np.pi * (45 * t + 60 * (1 - np.exp(-t * 15)) / 15)) * exp_decay(d, 0.25) * 1.5
    x += fft_filter(noise(d), hi=2500) * exp_decay(d, 0.06) * 1.2
    return reverb(saturate(x, 3), 1.6, 0.3)


def glass():
    d = 2.2
    t = t_axis(d)
    x = np.zeros_like(t)
    # initial crack: sharp filtered burst + crackle
    x += fft_filter(noise(d), lo=2500) * exp_decay(d, 0.02) * 1.5
    for k in range(70):
        t0 = rng.exponential(0.25)
        if t0 > d - 0.2:
            continue
        i = int(t0 * SR)
        f = rng.uniform(2500, 9000)
        ln = int(rng.uniform(0.02, 0.18) * SR)
        tt = np.arange(ln) / SR
        ping = np.sin(2 * np.pi * f * tt) * np.exp(-tt / rng.uniform(0.01, 0.06))
        ping += fft_filter(rng.uniform(-1, 1, ln), lo=3000) * np.exp(-tt / 0.004) * 0.7
        x[i:i + ln] += ping[: len(x) - i] * rng.uniform(0.2, 0.9) * np.exp(-t0 * 1.6)
    # crackle
    cr = (rng.random(len(t)) > 0.997) * rng.uniform(-1, 1, len(t)) * np.exp(-t / 0.4)
    x += fft_filter(cr, lo=1500) * 2
    l = reverb(x, 1.5, 0.3, seed=1)
    r = reverb(np.roll(x, 300), 1.5, 0.3, seed=2)
    return pan_lr(l, r)


def growl(d=2.6):
    t = t_axis(d)
    f0 = 62 + 25 * np.exp(-t * 2) - 10 * t / d
    f0 *= 1 + 0.04 * np.sin(2 * np.pi * 7 * t)
    phase = 2 * np.cumsum(f0) * np.pi / SR
    saw = sum(np.sin(k * phase) / k for k in range(1, 30))
    flutter = 0.55 + 0.45 * np.sign(np.sin(2 * np.pi * 28 * t + 1.7 * np.sin(2 * np.pi * 3 * t)))
    flutter = onepole_lp(flutter, 300)
    rasp = noise(d) * (0.5 + 0.5 * np.sin(phase))
    src = saw * 0.7 + rasp * 0.6
    formant = bandpass_sweep(src, 400 + 350 * np.sin(np.pi * t / d) + 120 * np.sin(2 * np.pi * 1.3 * t), q=3) * 2
    formant += bandpass_sweep(src, 1100 + 400 * np.sin(np.pi * t / d), q=4)
    sub = np.sin(phase / 2) * 0.8
    e = env_adsr(len(t), 0.12, 0.3, 0.85, 0.7)
    x = (formant + sub) * flutter * e
    x = saturate(x * 1.2, 3.5)
    # octave-down layer for size
    x = x + fft_filter(x, hi=250) * 1.5
    l = reverb(x, 2.2, 0.25, seed=3)
    r = reverb(x, 2.2, 0.25, seed=4)
    return pan_lr(l, r)


def drone(d=14.0):
    t = t_axis(d)
    x = np.zeros_like(t)
    for f, a in ((36.7, 1.0), (37.2, 0.9), (55.0, 0.6), (55.6, 0.5), (73.4, 0.35), (77.8, 0.3)):  # D, A, D, Eb (tritone-ish dissonance)
        ph = 2 * np.pi * f * t + 0.3 * np.sin(2 * np.pi * 0.07 * t * f / 36)
        x += a * sum(np.sin(k * ph) / k ** 1.5 for k in range(1, 8))
    x = fft_filter(x, hi=420)
    rumble = fft_filter(noise(d), hi=120) * 3
    air = fft_filter(noise(d), lo=800, hi=3000) * 0.08 * (0.5 + 0.5 * np.sin(2 * np.pi * 0.11 * t))
    x = x + rumble + air
    swell = 0.7 + 0.3 * np.sin(2 * np.pi * t / 6.5 - 1.5)
    e = np.minimum(1, t / 1.0) * np.minimum(1, (d - t) / 0.8)
    x = x * swell * e
    return pan_lr(x, np.roll(x, 900))


def breath(d=14.0):
    """Breathing + whispers: noise shaped by breath envelopes & moving formants."""
    t = t_axis(d)
    x = np.zeros_like(t)
    period = 2.6
    for k in range(int(d / period) + 1):
        t0 = k * period + rng.uniform(-0.2, 0.2)
        for (st, ln, amp, lo, hi) in ((0.0, 1.1, 1.0, 300, 2500), (1.25, 1.0, 0.7, 500, 4000)):  # in / out
            i = int(max(0, (t0 + st)) * SR)
            n = int(ln * SR)
            if i >= len(x):
                continue
            n = min(n, len(x) - i)
            seg = fft_filter(noise(n / SR), lo=lo, hi=hi) * np.sin(np.linspace(0, np.pi, n)) ** 2
            x[i:i + n] += seg * amp
    # whispers: bursts through vowel formants, randomly panned
    wl = np.zeros_like(t)
    wr = np.zeros_like(t)
    for k in range(int(d * 1.1)):
        t0 = rng.uniform(0, d - 1)
        n = int(rng.uniform(0.3, 0.9) * SR)
        i = int(t0 * SR)
        n = min(n, len(t) - i)
        src = noise(n / SR)
        f1 = rng.choice([700, 400, 300, 550])
        seg = bandpass_sweep(src, np.linspace(f1 * 3, f1 * 4.5, n), q=6) + fft_filter(src, lo=4000) * 0.4
        # syllable-like amplitude
        syl = np.abs(np.sin(np.linspace(0, np.pi * rng.integers(2, 5), n))) ** 1.5
        seg *= syl * rng.uniform(0.3, 0.8)
        p = rng.uniform(0, 1)
        wl[i:i + n] += seg * (1 - p)
        wr[i:i + n] += seg * p
    l = reverb(x * 0.7 + wl, 2.5, 0.45, seed=7)
    r = reverb(x * 0.7 + wr, 2.5, 0.45, seed=8)
    return pan_lr(l, r)


def siren(d=4.6):
    t = t_axis(d)
    f = 420 + 300 * (0.5 - 0.5 * np.cos(2 * np.pi * t / 2.3))
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) + 0.4 * np.sin(2 * ph + 0.3) + 0.25 * np.sin(1.5 * ph)  # detuned fifth for dread
    x = saturate(x, 2.2) * env_adsr(len(t), 0.6, 0.2, 1, 0.8)
    x = fft_filter(x, lo=150, hi=3000)
    l = reverb(x, 3.5, 0.55, seed=9)
    r = reverb(np.roll(x, 600), 3.5, 0.55, seed=10)
    return pan_lr(l, r)


def whoosh(d=1.2):
    t = t_axis(d)
    n = noise(d)
    c = 300 + 3500 * np.sin(np.pi * np.clip(t / d, 0, 1)) ** 2
    x = bandpass_sweep(n, c, q=1.5) * np.sin(np.pi * t / d) ** 1.5
    x += np.sin(2 * np.pi * (60 * t - 15 * t * t)) * np.sin(np.pi * t / d) * 0.6
    return reverb(x, 1.0, 0.3)


def riser(d=2.0):
    """reverse-cymbal style tension riser into the lock"""
    t = t_axis(d)
    x = fft_filter(noise(d), lo=1500) * (t / d) ** 3
    tone = np.sin(2 * np.pi * (220 * t + 220 * t * t / d)) * (t / d) ** 2 * 0.3
    return reverb(x + tone, 1.2, 0.3)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, fn, peak in (
        ("clunk", clunk, 0.95), ("tick", tick, 0.9), ("heartbeat", heartbeat, 0.98),
        ("impact", impact, 0.98), ("stamp", stamp, 0.95), ("glass", glass, 0.9),
        ("growl", growl, 0.98), ("drone", drone, 0.9), ("breath", breath, 0.85),
        ("siren", siren, 0.8), ("whoosh", whoosh, 0.9), ("riser", riser, 0.8),
    ):
        save(name, fn(), peak)


if __name__ == "__main__":
    main()
