"""Procedural sound-effect + score synthesis (100% original, generated from scratch with numpy).
Every function returns a float32 stereo array of shape (n, 2) at SR."""
import os, numpy as np
from scipy.signal import butter, sosfilt, stft, istft
from common import SR, reverb, ROOT

RNG = np.random.default_rng(7)

def T(d): return np.arange(int(d * SR)) / SR
def noise(d, rng=RNG): return rng.standard_normal(int(d * SR)).astype(np.float32)
def bp(x, lo, hi, o=2): return sosfilt(butter(o, [lo, hi], "bandpass", fs=SR, output="sos"), x)
def lp(x, f, o=2): return sosfilt(butter(o, f, "lowpass", fs=SR, output="sos"), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, "highpass", fs=SR, output="sos"), x)
def norm(x, peak=0.9): m = np.abs(x).max(); return x / m * peak if m > 0 else x
def st(x, pan=0.0, width=0.0):
    """mono -> stereo with constant-power pan; width adds a short decorrelating delay."""
    l = np.cos((pan + 1) * np.pi / 4); r = np.sin((pan + 1) * np.pi / 4)
    y = np.stack([x * l, x * r], 1) * 1.414
    if width > 0:
        k = int(width * 0.012 * SR); y[k:, 1] = 0.6 * y[k:, 1] + 0.4 * y[:-k, 1] if k else y[:, 1]
    return y.astype(np.float32)
def place(buf, x, t):
    i = int(t * SR)
    if i >= len(buf): return
    if i < 0: x = x[-i:]; i = 0
    n = min(len(x), len(buf) - i); buf[i:i + n] += x[:n]
def damped(f, d, decay, phase=0.0):
    t = T(d); return np.sin(2 * np.pi * f * t + phase) * np.exp(-t * decay)
def env_ad(n, a, d_curve=4.0):
    t = np.linspace(0, 1, n); a = max(a, 1e-4)
    return np.minimum(t / a, 1) * np.exp(-d_curve * np.maximum(t - a, 0))
def sweep(f0, f1, d, curve="exp"):
    t = T(d);
    f = f0 * (f1 / f0) ** (t / d) if curve == "exp" else f0 + (f1 - f0) * t / d
    return np.sin(2 * np.pi * np.cumsum(f) / SR)
def stereo_rev(x, wet, seconds=1.6, decay=3.0):
    l = reverb(x[:, 0], wet, seconds, decay, seed=1); r = reverb(x[:, 1], wet, seconds, decay, seed=2)
    n = min(len(l), len(r)); return np.stack([l[:n], r[:n]], 1).astype(np.float32)

# ---------------------------------------------------------------- roulette
def spin_ticks(profile="nightmare", **_):
    # tick schedule mirrors the reel deceleration in the supplied roulette footage
    t0, t1, r0 = (0.45, 3.3, 24.0) if profile == "nightmare" else (0.1, 4.1, 24.0)
    times, t = [], t0
    while t < t1:
        times.append(t); p = (t - t0) / (t1 - t0)
        rate = max(2.2, r0 * (1 - p) ** 1.35); t += 1.0 / rate
    times.append(t1 + 0.05)
    out = np.zeros((int((t1 + 1.0) * SR), 2), np.float32)
    for i, tt in enumerate(times):
        click = hp(noise(0.004), 2500) * np.linspace(1, 0, int(0.004 * SR)) * 0.6
        body = damped(2300 + RNG.uniform(-150, 150), 0.06, 140) * 0.35 + damped(820, 0.06, 90) * 0.4
        body[:len(click)] += click
        g = 1.0 if i == len(times) - 1 else 0.75
        place(out, st(body * g, pan=0.15 if i % 2 else -0.15), tt)
    return stereo_rev(out, 0.15, 0.6, 6)

def whoosh(d=2.6, **_):
    n = noise(d); t = T(d)
    f = 400 + 2200 * np.exp(-((t - 0.5) / 0.6) ** 2)
    y = np.zeros_like(n)
    for k in range(0, len(n), 2400):  # segment-wise moving bandpass
        seg = slice(k, k + 2400); fc = f[k]
        y[seg] = bp(n[max(0, k - 4800):k + 2400], fc * 0.6, min(fc * 1.6, 20000))[-len(n[seg]):]
    y *= env_ad(len(y), 0.15, 2.5)
    return st(norm(y, 0.5), width=1)

def impact(bright=False, dark=False, **_):
    d = 3.5 if dark else 2.6
    t = T(d)
    sub = np.sin(2 * np.pi * np.cumsum(28 + 52 * np.exp(-t * 3.0)) / SR) * np.exp(-t * (1.4 if dark else 2.0))
    hit = lp(noise(d), 900) * np.exp(-t * 18) * 1.4
    crack = hp(noise(d), 2500) * np.exp(-t * 45) * 0.5
    y = sub * 1.2 + hit + crack
    if bright:
        for f, dc in [(1180, 3), (1730, 3.5), (2650, 4.5), (3950, 5.5)]:
            y += damped(f, d, dc, RNG.uniform(0, 6)) * 0.07
    if dark:
        y += damped(41, d, 1.2) * 0.5
    y = np.tanh(y * 1.3) / 1.0
    return stereo_rev(st(norm(y, 0.95), width=1), 0.35, 2.4, 2.2)

# ---------------------------------------------------------------- creature
def _voice_source(f0, d, jitter=0.08, noise_mix=0.5, rough=28):
    t = T(d); n = len(t)
    jit = np.cumsum(RNG.standard_normal(n)) ; jit = lp(jit - jit.mean(), 8) ; jit /= (np.abs(jit).max() + 1e-9)
    f = f0 * (1 + jitter * jit)
    ph = np.cumsum(f) / SR
    saw = 2 * (ph % 1) - 1
    am = 1 + 0.5 * np.sin(2 * np.pi * rough * t + 3 * np.sin(2 * np.pi * 3 * t))
    return (saw * (1 - noise_mix) + noise(d) * noise_mix) * am

def growl(d=2.2, short=False, pain=False, roar=False, **_):
    d = 1.3 if short else d
    t = T(d)
    if pain: f0 = 190 - 60 * t / d
    elif roar: f0 = 95 + 25 * np.sin(np.pi * t / d)
    else: f0 = 62 + 18 * np.sin(np.pi * t / d)
    jit = lp(RNG.standard_normal(len(t)), 6); jit /= np.abs(jit).max()
    ph = np.cumsum(f0 * (1 + 0.1 * jit)) / SR
    saw = 2 * (ph % 1) - 1
    src = saw * 0.55 + noise(d) * 0.45
    src *= 1 + 0.6 * np.sin(2 * np.pi * (34 if roar else 24) * t)
    y = bp(src, 180, 420) * 1.0 + bp(src, 550, 900) * 0.8 + bp(src, 1100, 1700) * 0.45 + bp(src, 2300, 3600) * 0.25
    y = np.tanh(y * 3.0)
    e = np.minimum(t / 0.12, 1) * np.minimum((d - t) / 0.5, 1).clip(0, 1)
    y *= e
    y += lp(noise(d), 120) * e * 0.6  # chest rumble
    return stereo_rev(st(norm(y, 0.9), width=1), 0.3, 1.8, 2.8)

def roar(**kw): return growl(d=2.4, roar=True, **kw)

def breath(**_):
    d = 2.4; t = T(d)
    e = np.exp(-((t - 0.6) / 0.35) ** 2) + 1.3 * np.exp(-((t - 1.6) / 0.45) ** 2)
    y = bp(noise(d), 300, 1600) * e + bp(_voice_source(55, d, noise_mix=0.8), 150, 500) * e * 0.5
    return stereo_rev(st(norm(y, 0.7), width=1), 0.25, 1.4, 3)

def footsteps(count=4, **_):
    gap = 0.42; out = np.zeros((int((count * gap + 1.5) * SR), 2), np.float32)
    for i in range(count):
        d = 0.6; t = T(d)
        th = np.sin(2 * np.pi * (55 + 25 * np.exp(-t * 20)) * t) * np.exp(-t * 9) + lp(noise(d), 500) * np.exp(-t * 25) * 0.8
        th += bp(noise(d), 1500, 4000) * np.exp(-t * 60) * 0.25  # claw click
        place(out, st(norm(th, 0.9), pan=RNG.uniform(-0.3, 0.3)), i * gap + RNG.uniform(-0.03, 0.03))
    return stereo_rev(out, 0.25, 1.2, 4)

def scratch(**_):
    out = np.zeros((int(3.2 * SR), 2), np.float32)
    for i, (t0, d, pan) in enumerate([(0.0, 0.7, -0.6), (0.85, 0.55, -0.3), (1.6, 0.9, 0.4), (2.5, 0.5, 0.7)]):
        t = T(d); n = len(t)
        stick = (np.sin(2 * np.pi * (55 + 20 * RNG.random()) * t) > 0.6).astype(float)
        jag = lp(RNG.standard_normal(n), 60); jag = np.abs(jag) / np.abs(jag).max()
        y = bp(noise(d), 1800, 7000) * (0.4 + stick) * jag
        y += damped(2900 + 400 * RNG.random(), d, 3) * 0.15 * jag
        y *= np.sin(np.pi * t / d) ** 0.5
        place(out, st(lp(y, 5000), pan=pan), t0)
    return stereo_rev(norm(out, 0.8), 0.3, 1.5, 3)

# ---------------------------------------------------------------- environment
def wind(dur=10.0, soft=False, **_):
    d = dur + 0.5; t = T(d)
    out = []
    for ch in range(2):
        rng = np.random.default_rng(11 + ch)
        n = rng.standard_normal(len(t))
        lfo = 0.5 + 0.5 * np.sin(2 * np.pi * 0.07 * t + ch) * np.sin(2 * np.pi * 0.023 * t + 1.3)
        base = lp(n, 500) * (0.4 + 0.8 * lfo)
        gust = bp(n, 650, 1100) * (0.15 + 0.5 * lfo ** 3)
        whistle = bp(n, 1500, 1580, 3) * (lfo ** 4) * 2.5
        out.append(base + gust + whistle * (0.3 if soft else 1))
    y = np.stack(out, 1)
    fade = np.minimum(np.minimum(t / 1.2, 1), np.minimum((d - t) / 1.0, 1))[:, None]
    return norm(y * fade, 0.6 if not soft else 0.4).astype(np.float32)

def clock_tick(dur=3.0, **_):
    out = np.zeros((int((dur + 0.5) * SR), 2), np.float32); i = 0; t = 0.0
    while t < dur:
        f = 3200 if i % 2 == 0 else 2600
        k = damped(f, 0.04, 160) * 0.5
        place(out, st(k, 0.1), t); t += 0.5; i += 1
    return stereo_rev(out, 0.2, 0.8, 5)

def creak(**_):
    d = 1.1; t = T(d)
    f = 70 + 45 * np.sin(np.pi * t / d) + 6 * lp(RNG.standard_normal(len(t)), 10) / 0.05
    ph = np.cumsum(np.clip(f, 30, 200)) / SR
    pulses = (np.diff(np.floor(ph), prepend=0) > 0).astype(float)
    y = bp(pulses, 350, 500, 2) * 1.0 + bp(pulses, 850, 1000, 2) * 0.8 + bp(pulses, 1600, 1800, 2) * 0.4
    y *= np.sin(np.pi * t / d) ** 0.7
    return stereo_rev(st(norm(y, 0.7), pan=0.2), 0.2, 1.0, 4)

def _knock(distant=False):
    d = 0.5; t = T(d)
    y = sum(damped(f, d, dc) * a for f, dc, a in [(92, 22, 1.0), (176, 28, 0.7), (263, 35, 0.5), (412, 45, 0.35), (690, 60, 0.2)])
    y += lp(noise(d), 2500) * np.exp(-t * 120) * 0.9
    if distant: y = lp(y, 1200)
    return norm(y, 0.95)

def knocks(distant=False, **_):
    out = np.zeros((int(3.0 * SR), 2), np.float32)
    for i, tt in enumerate([0.0, 0.62, 1.24]):
        place(out, st(_knock(distant) * (0.85 if i == 1 else 1.0), pan=0.05), tt)
    return stereo_rev(out, 0.45 if distant else 0.28, 2.0 if distant else 1.3, 2.5 if distant else 3.5)

def heartbeat(dur=6.0, bpmFrom=70, bpmTo=110, deep=False, distort=False, **_):
    out = np.zeros((int((dur + 1) * SR), 2), np.float32); t = 0.0
    while t < dur:
        bpm = bpmFrom + (bpmTo - bpmFrom) * (t / max(dur, 1e-3)); per = 60.0 / bpm
        for off, amp, f in [(0, 1.0, 52 if deep else 58), (0.28 * per, 0.7, 46 if deep else 50)]:
            dd = 0.25; tt = T(dd)
            b = np.sin(2 * np.pi * (f + 30 * np.exp(-tt * 40)) * tt) * np.exp(-tt * 16) * amp
            b += lp(noise(dd), 150) * np.exp(-tt * 30) * 0.3 * amp
            if distort: b = np.tanh(b * 3) * 0.7
            place(out, st(b), t + off)
        t += per
    return norm(out, 0.9)

def snow_steps(dur=3.0, **_):
    out = np.zeros((int((dur + 0.5) * SR), 2), np.float32); t = 0.0; i = 0
    while t < dur:
        d = 0.18; tt = T(d)
        grains = (RNG.random(len(tt)) > 0.985).astype(float) * RNG.standard_normal(len(tt))
        y = bp(grains + noise(d) * 0.08, 900, 5000) * np.exp(-tt * 18) + lp(noise(d), 200) * np.exp(-tt * 30) * 0.4
        place(out, st(norm(y, 0.7), pan=-0.25 if i % 2 else 0.25), t); t += 0.34; i += 1
    # panting
    n = int(len(out)); tt = np.arange(n) / SR
    pant = bp(RNG.standard_normal(n), 500, 1800) * (0.5 + 0.5 * np.sin(2 * np.pi * 1.5 * tt)) ** 4 * 0.12
    out += st(pant)
    return out

def door_break(**_):
    d = 3.0; out = np.zeros((int(d * SR), 2), np.float32)
    place(out, impact(dark=False) * 0.8, 0)
    for k in range(22):
        tt = abs(RNG.normal(0.05, 0.18)); dd = 0.25; t = T(dd)
        c = bp(noise(dd), RNG.uniform(500, 1500), RNG.uniform(2500, 6000)) * np.exp(-t * RNG.uniform(25, 60))
        c += damped(RNG.uniform(180, 700), dd, 30) * 0.5
        place(out, st(c * RNG.uniform(0.4, 1.0), pan=RNG.uniform(-0.9, 0.9)), tt)
    for k in range(40):  # debris
        tt = 0.3 + RNG.uniform(0, 1.6); dd = 0.06; t = T(dd)
        place(out, st(damped(RNG.uniform(400, 2500), dd, 80) * 0.25, pan=RNG.uniform(-1, 1)), tt)
    return stereo_rev(norm(out, 0.95), 0.3, 1.6, 3)

def grab_hit(**_):
    d = 1.6; t = T(d)
    cloth = bp(noise(d), 400, 3000) * np.exp(-((t - 0.05) / 0.05) ** 2)
    thump = np.sin(2 * np.pi * 60 * t) * np.exp(-t * 14) * 0.9
    sting = sum(np.sin(2 * np.pi * f * t + RNG.uniform(0, 6)) for f in [415, 440, 466, 622, 880]) / 5
    sting *= np.exp(-t * 2.2) * np.minimum(t / 0.01, 1) * 0.5
    y = cloth * 0.7 + thump + sting
    return stereo_rev(st(norm(y, 0.9), width=1), 0.3, 1.8, 3)

# ---------------------------------------------------------------- crows
def crow_wings(count=6, **_):
    span = 0.4 + 0.12 * count
    out = np.zeros((int((span + 1.6) * SR), 2), np.float32)
    for i in range(count):
        d = RNG.uniform(0.6, 1.2); t = T(d); rate = RNG.uniform(8, 12)
        flaps = (0.5 + 0.5 * np.sin(2 * np.pi * rate * t)) ** 3
        y = bp(noise(d), 250, RNG.uniform(1800, 3500)) * flaps * np.sin(np.pi * t / d)
        place(out, st(y, pan=RNG.uniform(-0.9, 0.9)), RNG.uniform(0, span))
    return stereo_rev(norm(out, 0.85), 0.25, 1.4, 3.5)

def crow_caw(**_):
    out = np.zeros((int(2.5 * SR), 2), np.float32)
    for i in range(3):
        d = RNG.uniform(0.25, 0.38); t = T(d)
        f0 = 560 - 140 * t / d
        ph = np.cumsum(f0) / SR; saw = 2 * (ph % 1) - 1
        y = bp(saw + noise(d) * 0.3, 900, 2200) * np.sin(np.pi * t / d) ** 0.6
        y = np.tanh(y * 2)
        place(out, st(norm(y, 0.6), pan=RNG.uniform(-0.8, 0.8)), i * 0.45 + RNG.uniform(0, 0.1))
    return stereo_rev(lp(out.T, 3500).T.copy(), 0.45, 2.2, 2.2)

# ---------------------------------------------------------------- supernatural
def sharingan(big=False, **_):
    d = 3.0; t = T(d)
    rise = bp(noise(d), 300, 6000) * (t / 0.5).clip(0, 1) ** 2 * np.exp(-np.maximum(t - 0.5, 0) * 9)
    shing = sum(damped(f, d, dc, RNG.uniform(0, 6)) * a for f, dc, a in [(1830, 2.2, 0.5), (2770, 2.6, 0.4), (4410, 3.5, 0.3), (6020, 4.5, 0.2)])
    shing[:int(0.5 * SR)] = 0; shing = np.roll(shing, 0)
    y = rise * 0.6 + shing * 0.6
    if big:
        y += np.sin(2 * np.pi * np.cumsum(30 + 60 * np.exp(-np.maximum(t - 0.5, 0) * 3)) / SR) * (t > 0.5) * np.exp(-np.maximum(t - 0.5, 0) * 1.5) * 1.2
    return stereo_rev(st(norm(y, 0.9), width=1), 0.4, 2.5, 2.0)

def riser(dur=4.0, **_):
    t = T(dur); p = t / dur
    y = bp(noise(dur), 200, 8000) * p ** 2 * 0.6 + np.sin(2 * np.pi * np.cumsum(110 * 4 ** p) / SR) * p ** 2 * 0.4
    y += np.sin(2 * np.pi * np.cumsum(55 * 2 ** p) / SR) * p * 0.4
    return stereo_rev(st(norm(y, 0.8), width=1), 0.3, 1.5, 3)

def rumble(dur=6.0, **_):
    t = T(dur); p = t / dur
    y = lp(noise(dur), 110, 4) * 4 * (0.6 + 0.4 * np.sin(2 * np.pi * 0.5 * t)) + np.sin(2 * np.pi * 33 * t) * 0.7
    y *= np.minimum(t / 1.0, 1) * (0.5 + 0.5 * p) * np.minimum((dur - t) / 0.6, 1).clip(0, 1)
    return st(norm(y, 0.95), width=1)

def charge(dur=3.0, **_):
    t = T(dur); p = t / dur
    y = sum(np.sin(2 * np.pi * np.cumsum(f * 5 ** p) / SR) / k for k, f in enumerate([180, 270, 360, 540], 1))
    y = y * p ** 1.5 * 0.5 + hp(noise(dur), 3000) * (RNG.random(len(t)) > 0.97) * p * 0.6
    return stereo_rev(st(norm(y, 0.8), width=1), 0.25, 1.4, 3)

def sword_impact(**_):
    d = 4.0; out = np.zeros((int(d * SR), 2), np.float32)
    place(out, impact(bright=True, dark=True), 0)
    t = T(2.5); shing = sum(damped(f, 2.5, dc, RNG.uniform(0, 6)) * a for f, dc, a in [(2210, 2.0, 0.5), (3340, 2.5, 0.4), (5120, 3, 0.25)])
    place(out, st(shing * 0.5, width=1), 0)
    return norm(out, 0.95)

def seal(**_):
    d = 3.2; t = T(d)
    swell = bp(noise(d), 500, 9000) * (t / 1.6).clip(0, 1) ** 3 * (t < 1.6)
    suck = lp(noise(d), 1) * 0
    f = 2000 * np.exp(-np.maximum(t - 1.6, 0) * 3) + 60
    tone = np.sin(2 * np.pi * np.cumsum(f) / SR) * (t >= 1.6) * np.exp(-np.maximum(t - 1.6, 0) * 2.2)
    thump = np.sin(2 * np.pi * 38 * t) * (t >= 1.6) * np.exp(-np.maximum(t - 1.6, 0) * 4) * 1.2
    y = swell * 0.7 + tone * 0.5 + thump
    return stereo_rev(st(norm(y, 0.9), width=1), 0.35, 2.4, 2.0)

def drone_swell(d=6.0, **_):
    t = T(d)
    y = sum(np.sin(2 * np.pi * f * t + RNG.uniform(0, 6)) * a for f, a in [(36.7, 1), (55.0, 0.7), (73.6, 0.5), (77.8, 0.25), (110.3, 0.2)])
    y += lp(noise(d), 300) * 0.4
    y *= np.sin(np.pi * t / d) ** 2
    return st(norm(y, 0.8), width=1)

def distort_amb(dur=8.0, **_):
    t = T(dur)
    y = lp(noise(dur), 700) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.3 * t)) * np.sin(2 * np.pi * 63 * t)
    y += np.sin(2 * np.pi * 49 * t) * np.sin(2 * np.pi * 0.7 * t) * 0.5
    y *= np.minimum(t / 1.0, 1) * np.minimum((dur - t) / 1.0, 1).clip(0, 1)
    return stereo_rev(st(norm(y, 0.7), width=1), 0.3, 2.0, 2.0)

# ---------------------------------------------------------------- voice-derived FX (Kokoro, local)
_K = None
def _kokoro(text, voice, speed=0.9):
    global _K
    from kokoro_onnx import Kokoro
    from scipy.signal import resample_poly
    if _K is None:
        _K = Kokoro(os.path.join(ROOT, "models/kokoro-v1.0.onnx"), os.path.join(ROOT, "models/voices-v1.0.bin"))
    a, sr = _K.create(text, voice=voice, speed=speed, lang="en-us")
    return resample_poly(a, SR, sr).astype(np.float32)

def whisperize(x):
    """noise-vocode speech: keep spectral envelope, replace excitation with noise -> whisper."""
    f, t, Z = stft(x, SR, nperseg=1024)
    mag = np.abs(Z); ph = np.exp(1j * RNG.uniform(0, 2 * np.pi, Z.shape))
    _, y = istft(mag * ph, SR, nperseg=1024)
    return hp(y, 400).astype(np.float32)

def _cached(name, fn):
    p = os.path.join(ROOT, "assets/audio/sfx", name + ".npy")
    if os.path.exists(p): return np.load(p)
    y = fn(); os.makedirs(os.path.dirname(p), exist_ok=True); np.save(p, y); return y

def whisper_mimic(**_):
    def mk():
        out = np.zeros((int(4.5 * SR), 2), np.float32)
        for i, (txt, v, pan) in enumerate([("Help me... please.", "af_nicole", -0.7), ("It's me... open up.", "am_adam", 0.7), ("Come outside.", "af_sky", -0.2)]):
            w = whisperize(_kokoro(txt, v, 0.85))
            place(out, st(norm(w, 0.6), pan=pan), i * 1.0)
        return stereo_rev(out, 0.45, 2.2, 2.2)
    return _cached("whisper_mimic", mk)

def whisper_reverse(dur=4.0, **_):
    def mk():
        out = np.zeros((int(7 * SR), 2), np.float32)
        for i, (txt, v, pan) in enumerate([("You cannot escape this place. Wake up.", "am_onyx", -0.6), ("Every version of you is a lie.", "af_bella", 0.6), ("Look into my eyes.", "bm_lewis", 0.0)]):
            w = whisperize(_kokoro(txt, v, 0.8))[::-1].copy()
            place(out, st(norm(w, 0.6), pan=pan), i * 1.4)
        return stereo_rev(out, 0.5, 2.5, 2.0)
    y = _cached("whisper_reverse", mk)
    n = int(dur * SR); reps = int(np.ceil(n / len(y))) + 1
    y = np.concatenate([y] * reps)[:n]
    fade = np.minimum(np.minimum(np.arange(n) / (0.6 * SR), 1), np.minimum((n - np.arange(n)) / (0.6 * SR), 1))
    return (y * fade[:, None]).astype(np.float32)

# ---------------------------------------------------------------- score
def score(total, levels):
    """Dark ambient bed. `levels` = per-sample gain envelope (already includes ducking)."""
    t = np.arange(len(levels)) / SR
    notes = [(36.71, 1.0), (55.0, 0.55), (73.42, 0.45), (87.31, 0.22), (110.0, 0.2), (130.8, 0.1), (146.8, 0.08)]
    pad = np.zeros((len(t), 2), np.float32)
    for ch in range(2):
        acc = np.zeros(len(t))
        for f, a in notes:
            det = 1 + (0.0025 if ch else -0.0025)
            for h in (1, 2, 3):
                acc += np.sin(2 * np.pi * f * h * det * t + ch + h) * a / h ** 1.6 * (0.7 + 0.3 * np.sin(2 * np.pi * (0.03 + 0.01 * h) * t + f))
        acc += lp(np.random.default_rng(30 + ch).standard_normal(len(t)), 250) * 0.6
        pad[:, ch] = acc
    # slow sub pulse (tension)
    pulse = np.zeros(len(t))
    for k in np.arange(0, total, 2.4):
        i = int(k * SR); n = min(int(1.2 * SR), len(t) - i)
        if n <= 0: break
        tt = np.arange(n) / SR
        pulse[i:i + n] += np.sin(2 * np.pi * 41 * tt) * np.exp(-tt * 3.5)
    pad += st(pulse * 0.8)
    pad = pad / np.abs(pad).max() * 0.5
    return (pad * levels[:, None]).astype(np.float32)

REGISTRY = {k: v for k, v in globals().items() if callable(v) and not k.startswith("_")}
