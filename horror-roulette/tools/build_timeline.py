"""Build the episode timeline from the episode JSON + measured voice durations.
Outputs:
  src/episodes/<id>.timeline.json   (scene/beat/caption timing consumed by Remotion)
  assets/audio/mix/<id>.wav         (full mix: voice + procedural SFX + score, loudness-normalised)
  output/<id>.srt                   (English subtitles)
"""
import os, re, sys, json, subprocess, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from common import *
import sfx as S

def fmt_srt(t):
    ms = int(round(t * 1000)); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"

def layout(ep, man):
    t = 0.0; scenes = []
    for s in ep["scenes"]:
        sc = {"id": s["id"], "type": s["type"], "start": t, "beats": []}
        if s["type"] == "roulette":
            spin = ep["roulette"][s["spin"]]; dur = spin["duration"]
            for b in s["beats"]:
                L = man[b["line"]["id"]]
                ls = b["endAt"] - L["duration"] if "endAt" in b else b["at"]
                sc["beats"].append({"shot": b.get("shot"), "start": t, "end": t + dur, "line": b["line"]["id"],
                                    "lineStart": t + ls, "lineEnd": t + ls + L["duration"]})
                dur = max(dur, ls + L["duration"] + 0.35)
            sc["beats"][-1]["end"] = t + dur
            t += dur
        else:
            for b in s["beats"]:
                pre, post = b.get("pre", 0.3), b.get("post", 0.3)
                bt = {"shot": b.get("shot"), "start": t}
                if "line" in b:
                    L = man[b["line"]["id"]]
                    bt.update(line=b["line"]["id"], lineStart=t + pre, lineEnd=t + pre + L["duration"])
                    t = bt["lineEnd"] + post
                else:
                    t += pre + post
                bt["end"] = t
                sc["beats"].append(bt)
        sc["end"] = t; sc["duration"] = t - sc["start"]
        scenes.append(sc)
    return scenes, t

def captions(ep, man, scenes):
    red = {w.lower() for w in ep["highlights"]["red"]}; blue = {w.lower() for w in ep["highlights"]["blue"]}
    caps = []
    for sc in scenes:
        for b in sc["beats"]:
            if "line" not in b: continue
            L = man[b["line"]]
            for ph in L["phrases"]:
                words = ph["text"].replace("...", "").split()
                # chunk into 3-5 words (never more than 6), keeping short tails attached
                groups, cur = [], []
                for w in words:
                    cur.append(w)
                    if len(cur) >= 4 and (w[-1] in ",.?!" or len(cur) >= 5): groups.append(cur); cur = []
                if cur:
                    if groups and len(cur) <= 2 and len(groups[-1]) + len(cur) <= 6: groups[-1] += cur
                    else: groups.append(cur)
                wts = [sum(syllables(w) + (0.6 if w[-1] in ",.?!" else 0) for w in g) for g in groups]
                tot = sum(wts); t0 = b["lineStart"] + ph["start"]; span = ph["end"] - ph["start"]
                for g, wt in zip(groups, wts):
                    d = span * wt / tot
                    toks = []
                    for w in g:
                        key = re.sub(r"[^a-z0-9':]", "", w.lower())
                        col = "red" if key in red else "blue" if key in blue else None
                        toks.append({"w": re.sub(r"[.,]+$", "", w).upper(), "c": col})
                    caps.append({"start": round(t0, 3), "end": round(t0 + d, 3), "words": toks, "speaker": L["speaker"]})
                    t0 += d
    # small hold so captions don't flicker off between chunks of the same sentence
    for a, b in zip(caps, caps[1:]):
        if 0 < b["start"] - a["end"] < 0.45: a["end"] = b["start"]
    for c in caps: c["end"] = round(c["end"] + 0.12, 3) if c is caps[-1] else c["end"]
    return caps

def resolve_time(expr, sc, beat):
    base = beat["start"] if beat else sc["start"]
    if isinstance(expr, (int, float)): return base + expr
    m = re.match(r"(end|lineEnd)([+-][\d.]+)?$", expr)
    off = float(m.group(2) or 0)
    if m.group(1) == "end": return sc["end"] + off
    return beat["lineEnd"] + off

def resolve_dur(expr, t, sc, beat, scenes_beats):
    if expr is None: return None
    if isinstance(expr, (int, float)): return expr
    if expr == "scene": return sc["end"] - t
    if expr.startswith("beats:"):
        a, b = map(int, expr[6:].split("-")); return scenes_beats[b]["end"] - t
    if expr.startswith("lineEnd"):
        return resolve_time(expr, sc, beat) - t
    raise ValueError(expr)

def build_mix(ep, man, scenes, total, src_scenes):
    n = int((total + 0.5) * SR)
    voice = np.zeros((n, 2), np.float32); fx = np.zeros((n, 2), np.float32)
    cues = []
    for sc, ssrc in zip(scenes, src_scenes):
        for b in sc["beats"]:
            if "line" in b:
                x, _ = read_wav(os.path.join(ROOT, "assets/audio/voice", b["line"] + ".wav"))
                S.place(voice, S.st(x), b["lineStart"])
        for cue in ssrc.get("sfx", []):
            beat = sc["beats"][cue["beat"]] if "beat" in cue else None
            t = resolve_time(cue["at"], sc, beat)
            d = resolve_dur(cue.get("dur"), t, sc, beat, sc["beats"])
            kw = dict(cue.get("params", {}))
            if d is not None: kw["dur"] = max(0.3, d)
            y = S.REGISTRY[cue["id"]](**kw) * cue.get("gain", 1.0)
            S.place(fx, y, t); cues.append({"id": cue["id"], "t": round(t, 3)})
    # score envelope: per-scene level, ducked under speech, muted on musicDuck beats
    lev = np.zeros(n)
    for sc, ssrc in zip(scenes, src_scenes):
        a, b = int(sc["start"] * SR), int(sc["end"] * SR); lev[a:b] = ssrc.get("music", 0.3)
        md = ssrc.get("musicDuck")
        if md:
            for bi in md["beats"]:
                bb = sc["beats"][bi]; lev[int(bb["start"] * SR):int(bb["end"] * SR)] = md["to"]
    k = int(0.8 * SR); lev = np.convolve(lev, np.ones(k) / k, mode="same")  # smooth level changes
    venv = np.abs(voice[:, 0]); w = int(0.25 * SR)
    venv = np.convolve(venv, np.ones(w) / w, mode="same"); venv = np.clip(venv / 0.05, 0, 1)
    duck = 1 - 0.45 * venv
    music = S.score(total, lev * duck)
    fx_duck = (1 - 0.3 * venv)[:, None]
    mix = voice * 1.0 + fx * 0.55 * fx_duck + music * 0.9
    # end in true silence after final knocks (cut to black)
    mix[int((total - 0.05) * SR):] = 0
    return mix, cues

def main():
    ep = load_episode(sys.argv[1] if len(sys.argv) > 1 else None)
    man = json.load(open(os.path.join(ROOT, "assets/audio/voice/manifest.json")))
    scenes, total = layout(ep, man)
    total = round(total + 0.0, 3)
    caps = captions(ep, man, scenes)
    mix, cues = build_mix(ep, man, scenes, total, ep["scenes"])
    mixdir = os.path.join(ROOT, "assets/audio/mix"); os.makedirs(mixdir, exist_ok=True)
    raw = os.path.join(mixdir, ep["id"] + "_raw.wav"); out = os.path.join(mixdir, ep["id"] + ".wav")
    write_wav(raw, mix / max(1.0, np.abs(mix).max()))
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-af",
                    "loudnorm=I=-14:TP=-1.5:LRA=14,alimiter=limit=0.84:level=false", "-ar", "48000", "-c:a", "pcm_s24le", out], check=True)
    os.remove(raw)
    tl = {"id": ep["id"], "fps": ep["fps"], "duration": total, "durationInFrames": int(np.ceil(total * ep["fps"])),
          "audio": f"audio/mix/{ep['id']}.wav", "scenes": scenes, "captions": caps, "sfxCues": cues}
    with open(os.path.join(ROOT, "src/episodes", ep["id"] + ".timeline.json"), "w") as f:
        json.dump(tl, f, indent=1)
    os.makedirs(os.path.join(ROOT, "output"), exist_ok=True)
    with open(os.path.join(ROOT, "output", ep["id"] + ".srt"), "w") as f:
        for i, c in enumerate(caps, 1):
            f.write(f"{i}\n{fmt_srt(c['start'])} --> {fmt_srt(c['end'])}\n{' '.join(w['w'] for w in c['words'])}\n\n")
    for sc in scenes:
        print(f"{sc['id']:24s} {sc['start']:6.2f} -> {sc['end']:6.2f}  ({sc['duration']:.2f}s)")
    print("TOTAL", total, "s;", len(caps), "captions;", len(cues), "sfx cues")

if __name__ == "__main__":
    main()
