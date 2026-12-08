"""Procedurally synthesise the NIGHTMARE ROULETTE sound-effects library (original, royalty free).

usage: python scripts/gen_sfx.py public/assets/audio/sfx
All files: 48 kHz, stereo 16-bit WAV.
"""
import os, sys, numpy as np, soundfile as sf
from scipy import signal

SR = 48000
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(1666)
T = lambda d: np.arange(int(d * SR)) / SR


def bp(x, lo, hi, o=2):
    b, a = signal.butter(o, [lo / (SR / 2), hi / (SR / 2)], "band"); return signal.lfilter(b, a, x)
def lp(x, f, o=2):
    b, a = signal.butter(o, f / (SR / 2)); return signal.lfilter(b, a, x)
def hp(x, f, o=2):
    b, a = signal.butter(o, f / (SR / 2), "high"); return signal.lfilter(b, a, x)
def env_exp(n, k):
    return np.exp(-np.arange(n) / SR * k)
def noise(d):
    return rng.standard_normal(int(d * SR))
def reson(x, f, q):
    b, a = signal.iirpeak(f / (SR / 2), q); return signal.lfilter(b, a, x)
def norm(x, p=0.9):
    return x / (np.abs(x).max() + 1e-9) * p
def reverb(x, secs=1.5, wet=0.3, damp=4000, seed=0):
    r = np.random.default_rng(seed); n = int(secs * SR)
    ir = r.standard_normal(n) * np.exp(-np.linspace(0, 6.5, n)); ir = lp(ir, damp); ir /= np.sqrt((ir ** 2).sum())
    y = np.concatenate([x, np.zeros(n)]); w = signal.fftconvolve(y, ir)[: len(y)]
    return y * (1 - wet) + w * wet * 0.7
def stereo(x, width=0.0, pan=0.0):
    d = int(0.012 * SR * width)
    l = x.copy(); r = np.concatenate([np.zeros(d), x[: len(x) - d]]) if d else x.copy()
    gl, gr = np.sqrt(0.5 * (1 - pan)), np.sqrt(0.5 * (1 + pan))
    return np.stack([l * gl * 1.414, r * gr * 1.414], 1)
def save(name, x, p=0.9, width=0.4, pan=0.0):
    if x.ndim == 1: x = stereo(x, width, pan)
    x = x / (np.abs(x).max() + 1e-9) * p
    fade = int(0.004 * SR); x[:fade] *= np.linspace(0, 1, fade)[:, None]; x[-fade * 4:] *= np.linspace(1, 0, fade * 4)[:, None]
    sf.write(os.path.join(OUT, name + ".wav"), x.astype(np.float32), SR, subtype="PCM_16"); print(name, round(len(x) / SR, 2))


# --- metallic click (cage passing the laser) ---
def click():
    n = int(0.12 * SR); x = noise(0.12) * env_exp(n, 160)
    y = sum(reson(x, f, 30) * g for f, g in [(2350, 1), (3710, .7), (5120, .5), (1270, .6)])
    y += np.sin(2 * np.pi * 180 * T(0.12)) * env_exp(n, 60) * 0.4
    return y
save("click", click(), 0.8, 0.2)

# --- mechanical roulette motor loop (servo whine + rumble + chain rattle) ---
d = 8.0; t = T(d)
whine = sum(np.sin(2 * np.pi * f * t + 3 * np.sin(2 * np.pi * 0.7 * t)) * g for f, g in [(220, .3), (440, .15), (660, .08)])
rumble = lp(noise(d), 120, 4) * 3
rattle = bp(noise(d), 1800, 5000) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 23 * t))) * 0.25
save("roulette_motor", whine * 0.4 + rumble + rattle, 0.7, 0.8)

# --- industrial prison alarm (two-tone klaxon with metallic reflections) ---
d = 3.2; t = T(d)
f = np.where((t * 2.5) % 1 < 0.5, 620, 465)
ph = 2 * np.pi * np.cumsum(f) / SR
klax = signal.square(ph, 0.4) * 0.5 + np.sin(ph * 2) * 0.2
klax = bp(klax, 300, 3500) * (0.6 + 0.4 * np.abs(np.sin(np.pi * t * 2.5)))
save("alarm", reverb(klax, 1.8, 0.35), 0.75, 0.7)

# --- heavy cinematic bass impact with metallic slam ---
def impact(d=4.0, metal=True):
    t = T(d); n = len(t)
    fsweep = 30 + 55 * np.exp(-t * 6)
    sub = np.sin(2 * np.pi * np.cumsum(fsweep) / SR) * env_exp(n, 1.1)
    crack = lp(noise(d), 2500) * env_exp(n, 22) * 0.9
    y = sub * 1.2 + crack
    if metal:
        m = noise(d) * env_exp(n, 9)
        y += sum(reson(m, f, 60) * g for f, g in [(146, .8), (311, .6), (523, .5), (887, .4), (1490, .25)]) * 0.5
    return reverb(np.tanh(y * 1.5), 3.0, 0.35, 3000)
save("impact", impact(), 0.95, 0.9)
save("impact_soft", impact(3.0, False), 0.9, 0.9)

# --- monster growl (rough vocal-fold pulse through throat formants) ---
def growl(d=2.8, f0=58, seed=3):
    r = np.random.default_rng(seed); t = T(d); n = len(t)
    jit = np.cumsum(r.standard_normal(n)) / np.sqrt(n) * 25
    f = f0 + 12 * np.sin(2 * np.pi * 0.6 * t) + jit
    pulse = signal.sawtooth(2 * np.pi * np.cumsum(f) / SR) * (1 + 0.6 * r.standard_normal(n) * 0.3)
    am = 0.5 + 0.5 * np.abs(np.sin(2 * np.pi * 11 * t + r.standard_normal() ))
    src = pulse * am + noise(d) * 0.35
    y = sum(reson(src, fr, 6) * g for fr, g in [(300, 1), (620, .8), (1150, .5), (2400, .25)])
    e = np.minimum(1, t / 0.25) * np.minimum(1, (d - t) / 0.8)
    return reverb(np.tanh(y * e * 2.0), 1.6, 0.3, 2500)
save("growl", growl(), 0.9, 0.6)
save("growl_low", growl(3.5, 42, 9), 0.9, 0.6)

# --- cold winter wind loop (20 s, seamless crossfade) ---
d = 20.0; t = T(d)
w = noise(d + 2)
c = 500 + 350 * np.sin(2 * np.pi * t / 7.1) + 200 * np.sin(2 * np.pi * t / 3.3)
f, tt, Z = signal.stft(w[: len(t)], SR, nperseg=2048)
fc = np.interp(tt, t, c)
gain = np.exp(-((f[:, None] - fc[None, :]) / (fc[None, :] * 0.5)) ** 2) + 0.15 * np.exp(-f[:, None] / 300)
_, wind = signal.istft(Z * gain, SR, nperseg=2048); wind = wind[: len(t)]
gust = 0.6 + 0.4 * np.sin(2 * np.pi * t / 9.0) ** 2
wl = wind * gust
whistle = np.sin(2 * np.pi * np.cumsum(900 + 150 * np.sin(2 * np.pi * t / 5)) / SR) * 0.015 * gust
wl = wl + whistle
xf = int(2 * SR); wl[:xf] = wl[:xf] * np.linspace(0, 1, xf) + wl[-xf:] * np.linspace(1, 0, xf)
wr = np.roll(wl, int(0.37 * SR))
save("wind_loop", np.stack([wl[: len(t) - xf], wr[: len(t) - xf]], 1), 0.8)

# --- snow footsteps (crunch) ---
def crunch(seed):
    r = np.random.default_rng(seed); d = 0.38; n = int(d * SR)
    grains = (r.random(n) < 0.02) * r.standard_normal(n)
    grains = bp(grains, 600, 7000) * 3 + lp(r.standard_normal(n), 400) * 0.6
    e = np.minimum(1, np.arange(n) / (0.03 * SR)) * env_exp(n, 9)
    return grains * e
steps = np.zeros(int(6.5 * SR))
for i in range(10):
    s = crunch(i); p = int((0.15 + i * 0.62 + rng.uniform(-.03, .03)) * SR); steps[p:p + len(s)] += s * (1 - i * 0.07)
save("footsteps_snow", steps, 0.8, 0.3)

# --- distant wolf howl ---
def howl(d=3.6, base=440, seed=5):
    t = T(d)
    contour = base * (0.85 + 0.45 * np.sin(np.pi * np.minimum(t / (d * 0.55), 1)) - 0.25 * np.maximum(0, (t - d * 0.6) / (d * 0.4)))
    vib = 1 + 0.012 * np.sin(2 * np.pi * 5.5 * t)
    ph = 2 * np.pi * np.cumsum(contour * vib) / SR
    y = np.sin(ph) + 0.3 * np.sin(2 * ph) + 0.1 * np.sin(3 * ph) + bp(noise(d), 300, 2500) * 0.05
    e = np.minimum(1, t / 0.5) * np.minimum(1, (d - t) / 0.9)
    return lp(reverb(y * e, 3.5, 0.55, 2500, seed), 3000)
h = howl(); h2 = howl(3.0, 520, 7); y = np.zeros(int(10 * SR)); y[:len(h)] += h; y[int(1.6 * SR):int(1.6 * SR) + len(h2)] += h2 * 0.6
save("wolf_howl", y, 0.7, 1.0)

# --- clock tick-tock (12 s) ---
def tick(f):
    n = int(0.08 * SR); x = noise(0.08) * env_exp(n, 220)
    return reson(x, f, 25) + reson(x, f * 2.7, 30) * 0.5
cl = np.zeros(int(12 * SR))
for i in range(12):
    s = tick(2600 if i % 2 == 0 else 2100); p = int(i * SR); cl[p:p + len(s)] += s
save("clock_tick", reverb(cl, 0.8, 0.15), 0.6, 0.1)

# --- wooden door knock (single; timeline places three) ---
def knock(seed=0, power=1.0):
    r = np.random.default_rng(seed); d = 0.7; n = int(d * SR)
    ex = r.standard_normal(n) * env_exp(n, 300)
    body = sum(reson(ex, f, q) * g for f, g, q in [(95, 1.4, 8), (180, 1.0, 10), (330, .7, 12), (610, .4, 15), (1200, .2, 20)])
    thump = np.sin(2 * np.pi * 70 * T(d)) * env_exp(n, 30) * 0.8
    return reverb(np.tanh((body + thump) * 2 * power), 0.9, 0.22, 2000, seed)
save("knock", knock(), 0.95, 0.2)
three = np.zeros(int(2.6 * SR))
for i in range(3):
    k = knock(i, 1.0 + 0.15 * i); p = int(i * 0.42 * SR); three[p:p + len(k)] += k
save("knock3", three, 0.95, 0.2)

# --- radio static burst / crackle ---
d = 1.2; s = bp(noise(d), 1000, 6000) + (rng.random(int(d * SR)) < 0.003) * rng.standard_normal(int(d * SR)) * 8
s *= np.minimum(1, (d - T(d)) / 0.3)
save("radio_static", s, 0.7, 0.1)

# --- heartbeat (single lub-dub; mixer schedules tempo) ---
def beat():
    d = 0.9; t = T(d); n = len(t)
    def thump(t0, f, a):
        tt = np.maximum(0, t - t0); e = (tt > 0) * np.exp(-tt * 18) * np.minimum(1, tt / 0.005)
        return np.sin(2 * np.pi * f * tt * (1 - 0.3 * tt)) * e * a
    return lp(thump(0.0, 55, 1.0) + thump(0.18, 48, 0.75), 180)
save("heartbeat", beat(), 0.95, 0.0)

# --- claws scratching glass ---
def scratch(d=1.6, seed=4):
    r = np.random.default_rng(seed); t = T(d); n = len(t)
    f = 1800 + 900 * np.sin(2 * np.pi * 0.9 * t) + 400 * r.standard_normal(n).cumsum() / np.sqrt(n)
    stick = np.sin(2 * np.pi * np.cumsum(f) / SR) * (r.random(n) < 0.35)
    y = sum(reson(stick + hp(noise(d), 2000) * 0.3, fr, 40) * g for fr, g in [(2800, 1), (4200, .7), (6100, .5), (1500, .3)])
    e = np.minimum(1, t / 0.08) * np.minimum(1, (d - t) / 0.2) * (0.6 + 0.4 * np.sin(2 * np.pi * 3 * t) ** 2)
    return reverb(y * e, 0.9, 0.2)
save("scratch_glass", scratch(), 0.75, 0.6)
save("scratch_glass2", scratch(2.2, 8), 0.75, 0.6, pan=0.3)

# --- unnatural breathing (slow, wet, low) ---
def breathing(d=6.0):
    t = T(d); y = np.zeros(len(t))
    for i, (st, ln, inhale) in enumerate([(0.0, 1.3, 1), (1.6, 1.8, 0), (3.6, 1.1, 1), (4.8, 1.2, 0)]):
        n = int(ln * SR); tt = np.arange(n) / SR
        e = np.sin(np.pi * tt / ln) ** (1.5 if inhale else 0.8)
        src = noise(ln)
        fc = 700 if inhale else 450
        b = bp(src, fc * 0.6, fc * 2.2) + reson(src, 260, 8) * 0.4 + lp(src, 150) * 0.6
        b += signal.sawtooth(2 * np.pi * (46 + 6 * tt) * tt) * 0.12 * (1 - inhale)
        p = int(st * SR); y[p:p + n] += b * e
    return reverb(y, 1.2, 0.25)
save("breathing", breathing(), 0.8, 0.5)

# --- bone creak (stick-slip impulses through hollow resonances) ---
def creak(d=1.4, seed=2):
    r = np.random.default_rng(seed); t = T(d); n = len(t)
    rate = 40 + 90 * np.sin(np.pi * t / d) + 20 * r.standard_normal(n).cumsum() / np.sqrt(n)
    ph = np.cumsum(rate) / SR; imp = np.diff(np.floor(ph), prepend=0) * (0.6 + 0.4 * r.random(n))
    y = sum(reson(imp, f, 25) * g for f, g in [(420, 1), (980, .7), (1730, .5), (2900, .3)])
    return reverb(y * np.sin(np.pi * t / d), 0.7, 0.2)
save("bone_creak", creak(), 0.8, 0.5)

# --- transition whoosh / reverse riser / stinger ---
d = 1.4; t = T(d); w = bp(noise(d), 200, 4000) * (t / d) ** 2.2
save("riser_short", reverb(w, 0.8, 0.3), 0.7, 0.9)
d = 0.9; t = T(d); wh = noise(d); f, tt, Z = signal.stft(wh, SR, nperseg=1024)
fc = np.interp(tt, t, 300 + 3000 * np.sin(np.pi * t / d)); g = np.exp(-((f[:, None] - fc) / 900) ** 2)
_, who = signal.istft(Z * g, SR, nperseg=1024); who = who[: len(t)] * np.sin(np.pi * t / d) ** 2
save("whoosh", who, 0.7, 1.0)
d = 3.0; t = T(d)
cluster = sum(np.sin(2 * np.pi * f * t + 2 * np.sin(2 * np.pi * f * 1.41 * t) * np.exp(-t * 2)) for f in [233, 247, 311, 349, 466]) * env_exp(len(t), 1.6)
save("stinger", reverb(cluster + impact(3.0, True)[: len(t)] * 0.6, 2.5, 0.4), 0.9, 1.0)

# --- door handle rattle ---
d = 0.6; n = int(d * SR); y = np.zeros(n)
for i in range(5):
    p = int(rng.uniform(0, 0.5) * SR); c = click()[: n - p] * rng.uniform(.3, .8); y[p:p + len(c)] += lp(c, 2500)
save("handle_rattle", y, 0.6, 0.2)

# --- electrical flicker buzz ---
d = 2.0; t = T(d); bz = signal.square(2 * np.pi * 120 * t) * 0.3 + bp(noise(d), 2000, 6000) * 0.2
bz *= (rng.random(len(t)) > 0.0) * (0.5 + 0.5 * (np.sin(2 * np.pi * 9 * t) > 0))
save("flicker_buzz", lp(bz, 5000), 0.35, 0.3)
print("sfx done")
