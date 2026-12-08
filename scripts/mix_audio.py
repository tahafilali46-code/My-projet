"""Compose the original score and mix the full soundtrack from the timeline.

usage: python scripts/mix_audio.py src/episodes/ep01-wendigo/timeline.json public/assets/audio
writes music/score.wav (score stem) and master.wav (final, loudness-normalised, 48 kHz stereo)
"""
import json, os, sys, subprocess
import numpy as np, soundfile as sf
from scipy import signal

SR = 48000
tl = json.load(open(sys.argv[1]))
A = sys.argv[2]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
N = int(np.ceil(tl["duration"] * SR)) + SR
ev = tl["events"]; SC = {s["id"]: s for s in tl["scenes"]}; LN = {l["id"]: l for l in tl["lines"]}
rng = np.random.default_rng(13)

def load(p):
    x, sr = sf.read(p, always_2d=True)
    assert sr == SR, p
    return x if x.shape[1] == 2 else np.repeat(x, 2, 1)
SFX = {f[:-4]: load(os.path.join(A, "sfx", f)) for f in os.listdir(os.path.join(A, "sfx")) if f.endswith(".wav")}
db = lambda d: 10 ** (d / 20)

voice = np.zeros((N, 2)); sfx = np.zeros((N, 2)); bed = np.zeros((N, 2)); music = np.zeros((N, 2))

def place(buf, x, t, gain_db=0.0, pan=0.0, length=None, fade_out=0.0):
    p = int(t * SR)
    if p >= N: return
    x = x[: (int(length * SR) if length else len(x))].copy()
    if fade_out:
        f = min(len(x), int(fade_out * SR)); x[-f:] *= np.linspace(1, 0, f)[:, None]
    if pan:
        x[:, 0] *= np.sqrt(1 - pan); x[:, 1] *= np.sqrt(1 + pan)
    e = min(N, p + len(x)); buf[p:e] += x[: e - p] * db(gain_db)

def loop(buf, x, t0, t1, gain_db, fin=1.0, fout=1.0):
    p0, p1 = int(t0 * SR), min(N, int(t1 * SR)); n = p1 - p0
    reps = int(np.ceil(n / len(x))) + 1
    y = np.tile(x, (reps, 1))[:n].copy()
    fi, fo = int(fin * SR), int(fout * SR)
    y[:fi] *= np.linspace(0, 1, fi)[:, None]; y[-fo:] *= np.linspace(1, 0, fo)[:, None]
    buf[p0:p1] += y * db(gain_db)

# ---------------- VOICE ----------------
for l in tl["lines"]:
    x = load(os.path.join(ROOT, "public", l["file"]))
    g = {"radio": -1.5, "through_door": -2.0, "wendigo": 0.5}.get(l.get("fx"), 0.0)
    place(voice, x, l["start"], g)

# ---------------- ROULETTE ----------------
R = tl["roulette"]; stop = R["stopTime"]; P = R["easePower"]; D = R["loops"] * len(R["order"])
def rx(t):  # cage units travelled
    u = min(max(t / stop, 0), 1); return D * (1 - (1 - u) ** P)
ts = np.arange(0, stop, 1 / 1000)
xs = np.array([rx(t) for t in ts])
cross = np.where(np.diff(np.floor(xs + 0.5)) > 0)[0]
for i in cross:
    t = ts[i]; place(sfx, SFX["click"], t, -9 + 4 * (t / stop), pan=rng.uniform(-.2, .2))
loop(sfx, SFX["roulette_motor"], 0.0, stop + 0.15, -13, 0.05, 0.6)
place(sfx, SFX["riser_short"], max(0, stop - 2.1), -10)
place(sfx, SFX["alarm"], 0.05, -20, length=2.2, fade_out=0.8)
# selection: stop slam, escaped, alarm, growl
place(sfx, SFX["impact"], stop, -1.5)
place(sfx, SFX["alarm"], ev["escaped"] + 0.1, -12, length=4.0, fade_out=1.5)
place(sfx, SFX["growl"], ev["escaped"] + 0.45, -4)
place(sfx, SFX["growl_low"], ev["escaped"] + 1.4, -9)
place(sfx, SFX["whoosh"], SC["location"]["start"] - 0.4, -9)

# ---------------- STORY BEDS ----------------
loop(bed, SFX["wind_loop"], SC["location"]["start"] - 0.3, SC["knocks"]["start"] + 0.5, -15, 1.0, 1.5)
loop(bed, SFX["wind_loop"], SC["knocks"]["start"], SC["reveal"]["end"], -27, 1.0, 0.05)     # muffled through walls
loop(bed, SFX["wind_loop"], SC["ending"]["start"], tl["duration"], -21, 1.5, 1.0)
place(sfx, SFX["wolf_howl"], SC["location"]["start"] + 1.0, -16, pan=-0.3)
place(sfx, SFX["wolf_howl"], LN["n09"]["words"][-2]["start"], -17, pan=0.4)   # "...the wolves"
place(sfx, SFX["footsteps_snow"], SC["hunter"]["start"] + 0.6, -15, length=3.5, fade_out=0.8)
place(sfx, SFX["impact_soft"], LN["n12"]["start"] + 0.3, -15)                   # footprints reveal
place(sfx, SFX["footsteps_snow"], LN["n16"]["start"] + 1.0, -13, length=5.5, fade_out=2.0)
place(sfx, SFX["wolf_howl"], LN["n16"]["start"] + 2.6, -21, pan=-0.5)
loop(sfx, SFX["clock_tick"], LN["n17"]["start"] - 0.2, SC["knocks"]["start"] + 1.0, -14, 0.2, 0.8)
# three knocks + handle
for t in ev["knocks"]:
    place(sfx, SFX["knock"], t, -1.0)
place(sfx, SFX["handle_rattle"], LN["n20"]["speechEnd"] - 0.2, -14)
# radio
place(sfx, SFX["radio_static"], ev["radioOn"] - 0.05, -14)
# reveal
for i, t in enumerate(ev["scratch"]):
    place(sfx, SFX["scratch_glass" if i == 0 else "scratch_glass2"], t, -6)
place(sfx, SFX["bone_creak"], LN["n24"]["start"] + 0.2, -9)
place(sfx, SFX["bone_creak"], ev["headTilt"] + 0.6, -6)
place(sfx, SFX["breathing"], LN["n25"]["start"], -12)
place(sfx, SFX["breathing"], ev["letMeIn"] - 2.2, -10, length=5.0, fade_out=1.0)
place(sfx, SFX["impact_soft"], LN["n26"]["start"] + 0.25, -13)
place(sfx, SFX["stinger"], ev["finalImpact"], 0.0, length=0.75, fade_out=0.15)   # hard cut to black
place(sfx, SFX["impact"], ev["finalImpact"], -1.0, length=0.6, fade_out=0.1)
# ending
for t in ev["finalKnocks"]:
    place(sfx, SFX["knock"], t, -2.0)
for t in ev["choices"]:
    place(sfx, SFX["impact_soft"], t, -16, length=1.5, fade_out=0.6)

# ---------------- HEARTBEAT ----------------
def heartbeats(t0, t1, bpm0, bpm1, g0, g1):
    t = t0
    while t < t1:
        u = (t - t0) / max(1e-6, t1 - t0)
        place(sfx, SFX["heartbeat"], t, g0 + (g1 - g0) * u)
        t += 60 / (bpm0 + (bpm1 - bpm0) * u)
heartbeats(LN["n13"]["start"], SC["forest"]["start"], 58, 62, -20, -17)
heartbeats(SC["knocks"]["start"] + 0.3, ev["knocks"][0] - 0.3, 66, 72, -16, -14)
heartbeats(ev["knocks"][2] + 0.5, ev["musicCut"] + 1.2, 78, 112, -13, -8)
heartbeats(LN["n27"]["start"], ev["finalImpact"] - 0.1, 90, 120, -13, -7)
heartbeats(SC["ending"]["start"] + 0.5, ev["finalKnocks"][0] - 0.5, 56, 52, -14, -16)

# ---------------- SCORE ----------------
t = np.arange(N) / SR
def note_f(n): return 440 * 2 ** ((n - 69) / 12)
def drone(notes, detune=0.003):
    y = np.zeros(N)
    for n in notes:
        f = note_f(n)
        for d in (-detune, 0, detune):
            y += signal.sawtooth(2 * np.pi * f * (1 + d) * t + rng.uniform(0, 6))
    return y / (3 * len(notes))
def lpf_var(x, cut):  # time-varying lowpass via short blocks
    out = np.zeros_like(x); B = 4800; zi = None
    for i in range(0, len(x), B):
        c = float(np.clip(cut[min(i, len(cut) - 1)], 40, 18000))
        b, a = signal.butter(2, c / (SR / 2)); zi = signal.lfilter_zi(b, a) * 0 if zi is None or zi.shape[0] != 2 else zi
        out[i:i + B], zi = signal.lfilter(b, a, x[i:i + B], zi=zi)
    return out
def env_pts(pts):  # [(time, value), ...] linear
    tt, vv = zip(*pts); return np.interp(t, tt, vv)

end = tl["duration"]
low = drone([38, 45, 50])            # D2 A2 D3
dis = drone([51, 53], 0.005)         # Eb3 F3 dissonance
high = drone([74, 75, 81], 0.004)    # strings-ish cluster
sub = np.sin(2 * np.pi * note_f(26) * t)   # D1 sub
# pulse for roulette (industrial)
pulse = np.zeros(N); bpm = 112
for k in range(int(stop * bpm / 60) + 2):
    tk = k * 60 / bpm
    i = int(tk * SR); n = int(0.4 * SR)
    if i + n < N:
        tt = np.arange(n) / SR
        pulse[i:i + n] += np.sin(2 * np.pi * (50 + 80 * np.exp(-tt * 25)) * tt) * np.exp(-tt * 9)
        if k % 2: pulse[i:i + n] += signal.lfilter(*signal.butter(2, [2000 / 24000, 7000 / 24000], "band"), rng.standard_normal(n)) * np.exp(-tt * 30) * 0.3

mc, se = ev["musicCut"], ev["silenceEnd"]; fi = ev["finalImpact"]; es = SC["ending"]["start"]
g_low = env_pts([(0, .5), (stop, .7), (stop + .2, 1.0), (SC["location"]["start"], .55), (SC["footprints"]["start"], .65),
                 (SC["knocks"]["start"], .8), (mc - .05, 1.0), (mc, 0), (se, 0), (se + 3, .5), (fi - .01, 1.1), (fi, 0), (es + .3, 0), (es + 2.5, .6), (end - 1.5, .5), (end, 0)])
g_dis = env_pts([(0, 0), (stop, 0), (stop + .1, .6), (SC["location"]["start"], .1), (SC["footprints"]["start"], .35), (SC["forest"]["start"], .45),
                 (mc - .05, .9), (mc, 0), (se + 2, 0), (fi - .01, 1.0), (fi, 0), (es + 1, 0), (es + 4, .35), (end, 0)])
g_high = env_pts([(0, 0), (SC["knocks"]["start"], 0), (ev["knocks"][2] + .5, .35), (mc - .05, .7), (mc, 0), (LN["n24"]["start"], 0), (fi - .01, .8), (fi, 0), (end, 0)])
g_pulse = env_pts([(0, 1), (stop - .4, .7), (stop, 0), (end, 0)])
g_sub = env_pts([(0, .6), (stop, .9), (stop + 2.5, .3), (SC["location"]["start"], .2), (mc - .05, .5), (mc, 0), (se, 0), (fi - .01, 1.0), (fi, 0), (es + .5, 0), (es + 3, .4), (end, 0)])
cut = env_pts([(0, 900), (stop, 2400), (SC["location"]["start"], 500), (SC["knocks"]["start"], 900), (mc, 1800), (se, 300), (fi, 2600), (es, 400), (end, 500)])
trem = 0.6 + 0.4 * np.sin(2 * np.pi * 7 * t)
score = (lpf_var(low, cut) * g_low * 0.9 + lpf_var(dis, cut * 0.8) * g_dis * 0.55 + lpf_var(high, cut * 2.5) * g_high * trem * 0.3
         + sub * g_sub * 0.45 + pulse * g_pulse * 0.6)
# sparse eerie piano-like motif in the story section
motif = [62, 65, 69, 68, 62, 65, 61, 62]
ts_m = np.arange(SC["location"]["start"] + 1.5, mc - 1.0, 2.6)
for i, tm in enumerate(ts_m):
    f = note_f(motif[i % len(motif)]); n = int(3.0 * SR); tt = np.arange(n) / SR
    tone = (np.sin(2 * np.pi * f * tt) + 0.4 * np.sin(4 * np.pi * f * tt) + 0.15 * np.sin(6 * np.pi * f * 1.002 * tt)) * np.exp(-tt * 1.6)
    p = int(tm * SR); e = min(N, p + n); score[p:e] += tone[: e - p] * 0.10
# stereo + reverb on score
b = np.stack([score, np.roll(score, int(0.011 * SR))], 1)
n = int(3.5 * SR); ir = rng.standard_normal((n, 2)) * np.exp(-np.linspace(0, 6, n))[:, None]
ir = signal.lfilter(*signal.butter(2, 3500 / 24000), ir, axis=0); ir /= np.sqrt((ir ** 2).sum(0))
wet = np.stack([signal.fftconvolve(b[:, c], ir[:, c])[:N] for c in range(2)], 1)
music = b * 0.75 + wet * 0.35
# hard gates: silence after the radio warning and at the cut to black
gate = np.ones(N); gate[int(mc * SR):int(se * SR)] = 0; gate[int(fi * SR):int(es * SR)] = 0
gate = np.convolve(gate, np.ones(240) / 240, "same")
music *= gate[:, None]
music = music / (np.abs(music).max() + 1e-9) * db(-11)
os.makedirs(os.path.join(A, "music"), exist_ok=True)
sf.write(os.path.join(A, "music", "score.wav"), music.astype(np.float32), SR, subtype="PCM_16")

# ---------------- DUCKING ----------------
venv = np.abs(voice).max(1)
k = int(0.05 * SR); venv = np.convolve(venv, np.ones(k) / k, "same")
active = (venv > 0.02).astype(float)
att = np.convolve(active, np.ones(int(0.25 * SR)) / int(0.25 * SR), "same")
duck = 1 - 0.55 * np.clip(att * 1.5, 0, 1)          # about -7 dB under dialogue
mix = voice * db(0) + music * duck[:, None] + bed * (1 - 0.3 * np.clip(att, 0, 1))[:, None] + sfx * (1 - 0.35 * np.clip(att, 0, 1))[:, None]
# hard digital silence at the cut to black (except the stinger tail head)
cb0, cb1 = int((fi + 0.62) * SR), int((es - 0.02) * SR)
mix[cb0:cb1] *= 0.0
mix = mix[: int(tl["duration"] * SR)]
fo = int(0.25 * SR); mix[-fo:] *= np.linspace(1, 0, fo)[:, None] ** 2
pre = os.path.join(A, "_premaster.wav")
mix = mix / (np.abs(mix).max() + 1e-9) * 0.7
sf.write(pre, mix.astype(np.float32), SR, subtype="FLOAT")

# ---------------- LOUDNESS (2-pass EBU R128, -14 LUFS, -1.5 dBTP) ----------------
r = subprocess.run(["ffmpeg", "-hide_banner", "-i", pre, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"], capture_output=True, text=True)
js = json.loads(r.stderr[r.stderr.rfind("{"):])
af = (f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={js['input_i']}:measured_TP={js['input_tp']}:measured_LRA={js['input_lra']}"
      f":measured_thresh={js['input_thresh']}:offset={js['target_offset']}:linear=true,alimiter=limit=0.84:level=false")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", pre, "-af", af, "-ar", str(SR), "-c:a", "pcm_s16le", os.path.join(A, "master.wav")], check=True)
print("measured", js["input_i"], "LUFS ->", "master.wav written,", round(len(mix) / SR, 2), "s")
