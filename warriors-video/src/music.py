"""Procedural epic soundtrack + SFX, mixed with the voiceover -> build/mix.wav.

Everything here is synthesised from scratch (no samples), so the track is
original and free to use. 120 BPM, D minor, bars locked to the first country.
"""
import os

import numpy as np
import soundfile as sf
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

import events
from geo import BUILD

SR = 44100
rng = np.random.default_rng(7)


def note(n):  # MIDI -> Hz
    return 440.0 * 2 ** ((n - 69) / 12)


def lp(x, f, order=2):
    return sosfilt(butter(order, f, "low", fs=SR, output="sos"), x)


def hp(x, f, order=2):
    return sosfilt(butter(order, f, "high", fs=SR, output="sos"), x)


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], "band", fs=SR, output="sos"), x)


def saw(f, n, detune=(0.0,), phase_rand=True):
    t = np.arange(n) / SR
    out = np.zeros(n)
    for d in detune:
        ff = f * 2 ** (d / 1200)
        ph = rng.random() if phase_rand else 0
        out += 2 * ((t * ff + ph) % 1.0) - 1
    return out / len(detune)


def env_adsr(n, a, d, s, r):
    e = np.ones(n) * s
    na, nd, nr = int(a * SR), int(d * SR), int(r * SR)
    na = min(na, n)
    e[:na] = np.linspace(0, 1, na)
    if nd:
        e[na:na + nd] = np.linspace(1, s, len(e[na:na + nd]))
    if nr and nr < n:
        e[-nr:] *= np.linspace(1, 0, nr)
    return e


class Track:
    def __init__(self, dur):
        self.n = int(dur * SR)
        self.bus = {k: np.zeros(self.n) for k in ("drums", "strings", "brass", "choir", "fx", "sub")}

    def add(self, bus, t, sig, gain=1.0):
        i = int(t * SR)
        if i >= self.n or i + len(sig) <= 0:
            return
        if i < 0:
            sig, i = sig[-i:], 0
        j = min(self.n, i + len(sig))
        self.bus[bus][i:j] += sig[: j - i] * gain


# ---------- instruments ----------
def taiko(big=False):
    n = int((1.2 if big else 0.6) * SR)
    t = np.arange(n) / SR
    f0, f1 = (110, 38) if big else (150, 62)
    f = f1 + (f0 - f1) * np.exp(-t * 30)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * (3.2 if big else 7))
    skin = lp(rng.standard_normal(n), 900) * np.exp(-t * 40) * 0.9
    return np.tanh((body + skin) * (2.2 if big else 1.6))


def snare():
    n = int(0.35 * SR)
    t = np.arange(n) / SR
    nz = bp(rng.standard_normal(n), 900, 7000) * np.exp(-t * 18)
    tone = np.sin(2 * np.pi * 190 * t) * np.exp(-t * 25)
    return (nz * 0.8 + tone * 0.5)


def string_stab(midi, dur):
    n = int(dur * SR)
    x = saw(note(midi), n, (-9, 0, 8)) + 0.5 * saw(note(midi + 12), n, (-6, 5))
    x = lp(x, 1800)
    return x * env_adsr(n, 0.008, 0.08, 0.45, 0.05)


def brass_chord(midis, dur, bright=1.0):
    n = int(dur * SR)
    x = np.zeros(n)
    for m in midis:
        x += saw(note(m), n, (-7, 0, 6))
    x /= len(midis)
    t = np.arange(n) / SR
    # filter sweep opens with the swell
    cut = 600 + 2200 * bright * np.minimum(1, t / 0.35)
    y = np.zeros(n)
    blk = 2048
    for i in range(0, n, blk):
        y[i:i + blk] = lp(x[max(0, i - 512):i + blk], cut[min(i, n - 1)])[-len(x[i:i + blk]):]
    return np.tanh(y * 1.6) * env_adsr(n, 0.12, 0.3, 0.75, 0.35)


def choir(midis, dur):
    n = int(dur * SR)
    x = np.zeros(n)
    t = np.arange(n) / SR
    vib = 1 + 0.004 * np.sin(2 * np.pi * 5.2 * t)
    for m in midis:
        for d in (-12, -4, 3, 11):
            ff = note(m) * 2 ** (d / 1200) * vib
            x += 2 * ((np.cumsum(ff) / SR + rng.random()) % 1.0) - 1
    x /= len(midis) * 4
    y = bp(x, 600, 820) * 1.0 + bp(x, 1050, 1300) * 0.6 + bp(x, 2400, 2800) * 0.25
    return y * env_adsr(n, 0.45, 0.2, 0.9, 0.7)


def boom():
    n = int(3.0 * SR)
    t = np.arange(n) / SR
    f = 28 + 55 * np.exp(-t * 6)
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.3)
    crack = lp(rng.standard_normal(n), 2500) * np.exp(-t * 9) * 0.7
    return np.tanh((sub * 1.4 + crack) * 1.8)


def riser(dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = rng.standard_normal(n)
    y = np.zeros(n)
    blk = 1024
    for i in range(0, n, blk):
        fc = 300 + 7000 * (i / n) ** 2
        y[i:i + blk] = bp(x[max(0, i - 512):i + blk], fc * 0.7, fc * 1.3)[-len(x[i:i + blk]):]
    tone = saw(1, n) * 0  # placeholder for clarity
    f = 200 * 2 ** (3 * t / dur)
    tone = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.25
    return (y * 1.4 + tone) * (t / dur) ** 2


def whoosh(dur=0.55):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = rng.standard_normal(n)
    y = np.zeros(n)
    blk = 512
    for i in range(0, n, blk):
        u = i / n
        fc = 500 + 3500 * np.sin(np.pi * u)
        y[i:i + blk] = bp(x[max(0, i - 256):i + blk], fc * 0.6, fc * 1.4)[-len(x[i:i + blk]):]
    return y * np.sin(np.pi * t / dur) ** 2


def pop_hit():
    n = int(0.7 * SR)
    t = np.arange(n) / SR
    f = 70 + 140 * np.exp(-t * 40)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7)
    metal = hp(rng.standard_normal(n), 3000) * np.exp(-t * 22) * 0.35
    return np.tanh((body + metal) * 1.5)


def reverb_ir(seconds=2.4, decay=3.0):
    n = int(seconds * SR)
    t = np.arange(n) / SR
    ir = rng.standard_normal(n) * np.exp(-t * decay)
    ir = lp(ir, 5000)
    ir[0] = 0
    return ir / np.sqrt(np.sum(ir ** 2))


# ---------- composition ----------
def compose(ev):
    dur = ev["duration"]
    segs = {s["id"]: s for s in ev["segments"]}
    tr = Track(dur)
    beat = 0.5
    t0 = segs["japan"]["start"]                      # bar 1 downbeat = first country
    brk0 = segs["usa"]["end"] - 0.05                  # break before the finale
    fin = segs["morocco"]["start"]
    outro = segs["outro"]["start"]

    # D minor epic progression (root MIDI, chord tones)
    prog = [(38, [62, 65, 69]), (34, [58, 62, 65]), (31, [55, 58, 62, 67]), (33, [57, 61, 64])]
    prog_fin = [(38, [62, 65, 69, 74]), (34, [58, 62, 65, 70]), (41, [60, 65, 69, 72]), (36, [60, 64, 67, 72])]

    # Intro: drone + heartbeat taikos + riser into the drop
    n_int = int(t0 * SR)
    tt = np.arange(n_int) / SR
    drone = lp(saw(note(38), n_int, (-10, 0, 9)) + saw(note(26), n_int, (-5, 5)), 500)
    tr.add("strings", 0, drone * np.minimum(1, tt / 1.5) * 0.5)
    tr.add("choir", 0.5, choir([62, 69], t0 - 0.3), 0.55)
    for k, tb in enumerate(np.arange(t0 - 8 * beat * 4, t0, beat * 2)):
        if tb >= 0.0:
            tr.add("drums", tb, taiko(big=True), 0.55 + 0.04 * k)
    tr.add("fx", t0 - 2.6, riser(2.6), 0.5)
    tr.add("sub", t0, boom(), 1.0)

    # Main groove
    eighth = beat / 2
    sixteenth = beat / 4
    t = t0
    bar = 0
    while t < brk0 - 1e-6:
        root, chord = prog[bar % 4]
        inten = min(1.0, 0.65 + 0.35 * (t - t0) / (brk0 - t0))
        # taiko pattern (8ths): X . . X X . X X
        for i, a in zip((0, 3, 4, 6, 7), (1.0, 0.7, 0.85, 0.7, 0.8)):
            tb = t + i * eighth
            if tb < brk0:
                tr.add("drums", tb, taiko(big=(i == 0 and bar % 2 == 0)), a * 0.75)
        for i in (2, 6):
            tb = t + i * eighth
            if tb < brk0:
                tr.add("drums", tb, snare(), 0.22 * inten)
        # 16th string ostinato
        pat = [0, 0, 12, 0, 7, 0, 12, 7, 0, 0, 12, 0, 7, 12, 10, 7]
        for k in range(16):
            tb = t + k * sixteenth
            if tb < brk0:
                tr.add("strings", tb, string_stab(root + 12 + pat[k], sixteenth * 0.9), (0.30 if k % 4 == 0 else 0.2) * inten)
        # brass chord per bar (enters bar 3, gets bigger)
        if bar >= 2:
            tr.add("brass", t, brass_chord([m - 12 for m in chord], min(2.0, brk0 - t), bright=inten), 0.33 * inten)
        if (t - t0) > 18:
            tr.add("choir", t, choir(chord, min(2.0, brk0 - t)), 0.30 * inten)
        t += beat * 4
        bar += 1

    # Break: silence + riser + reversed swell into the finale boom
    tr.add("fx", fin - 1.4, riser(1.4), 0.65)
    tr.add("sub", fin, boom(), 1.15)
    tr.add("drums", fin, taiko(big=True), 1.0)

    # Finale: half-time, huge
    t = fin
    bar = 0
    while t < outro + 0.6:
        root, chord = prog_fin[bar % 4]
        for i, a in zip((0, 3, 4, 6), (1.0, 0.6, 0.9, 0.7)):
            tr.add("drums", t + i * beat * 0.5, taiko(big=(i in (0, 4))), a * 0.9)
        tr.add("drums", t + 2 * beat, snare(), 0.3)
        tr.add("drums", t + 6 * eighth, snare(), 0.3)
        pat = [0, 12, 7, 12, 0, 12, 7, 15, 0, 12, 7, 12, 0, 12, 10, 7]
        for k in range(16):
            tr.add("strings", t + k * sixteenth, string_stab(root + 12 + pat[k], sixteenth * 0.9), 0.3 if k % 4 == 0 else 0.2)
        tr.add("brass", t, brass_chord([m - 12 for m in chord] + [root + 12], 2.0, 1.0), 0.45)
        tr.add("choir", t, choir(chord, 2.0), 0.5)
        t += beat * 4
        bar += 1

    # Outro: final hit and long ring
    end_hit = t
    tr.add("sub", end_hit, boom(), 1.0)
    tr.add("drums", end_hit, taiko(big=True), 1.0)
    ring = dur - end_hit
    tr.add("brass", end_hit, brass_chord([50, 57, 62, 66], ring, 1.0) * np.linspace(1, 0, int(ring * SR)) ** 1.5, 0.45)
    tr.add("choir", end_hit, choir([62, 66, 69], ring), 0.5)
    tr.add("strings", end_hit, lp(saw(note(26), int(ring * SR), (-6, 6)), 400) * np.linspace(1, 0, int(ring * SR)), 0.5)

    # SFX: whoosh on every camera flight, impact on every warrior pop
    for s in ev["segments"]:
        if "fly" in s:
            a, b = s["fly"]
            tr.add("fx", a, whoosh(b - a + 0.15), 0.55)
            for wt in s["warrior_t"]:
                tr.add("fx", wt, pop_hit(), 0.55)
    return tr, brk0, fin


def mix(tr, voice, brk0, fin):
    n = tr.n
    ir = reverb_ir()
    wet = {"drums": 0.25, "strings": 0.35, "brass": 0.45, "choir": 0.7, "fx": 0.2, "sub": 0.0}
    gain = {"drums": 0.9, "strings": 0.55, "brass": 0.6, "choir": 0.55, "fx": 0.9, "sub": 0.9}
    L = np.zeros(n)
    R = np.zeros(n)
    for k, x in tr.bus.items():
        x = x * gain[k]
        if wet[k]:
            rv = fftconvolve(x, ir)[:n] * wet[k]
            rv2 = fftconvolve(x, ir[::-1][: len(ir)] * 0 + np.roll(ir, 37))[:n] * wet[k]
        else:
            rv = rv2 = 0
        L += x + rv
        R += x + rv2
    # ducking under the voice
    v = voice[:n] if len(voice) >= n else np.pad(voice, (0, n - len(voice)))
    env = lp(np.abs(v), 6)
    env = env / (env.max() + 1e-9)
    duck = 1 - 0.68 * np.clip(env * 3, 0, 1)
    music = np.stack([L, R], 1)
    music /= np.abs(music).max() + 1e-9
    music *= duck[:, None] * 0.5
    out = music + v[:, None] * 0.95
    # gentle master limiter
    out = np.tanh(out * 1.15) / np.tanh(1.15)
    out /= np.abs(out).max() / 0.97
    return out


def main():
    ev = events.load()
    tr, brk0, fin = compose(ev)
    v, sr = sf.read(os.path.join(BUILD, "voice.wav"))
    v = resample_poly(v, SR, sr)
    out = mix(tr, v, brk0, fin)
    sf.write(os.path.join(BUILD, "mix.wav"), out.astype(np.float32), SR)
    print("mix", out.shape[0] / SR, "s")


if __name__ == "__main__":
    main()
