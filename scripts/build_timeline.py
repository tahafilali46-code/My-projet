"""Build the master timeline from the REAL generated voice durations.

usage: python scripts/build_timeline.py episodes/ep01-wendigo
reads  public/assets/audio/voice/voice_manifest.json + <episode>/episode.json
writes src/episodes/<id>/timeline.json  (consumed by Remotion AND the audio mixer)
"""
import json, sys, os
import numpy as np, soundfile as sf

EP = sys.argv[1]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ep = json.load(open(os.path.join(EP, "episode.json")))
man = json.load(open(os.path.join(ROOT, "public/assets/audio/voice/voice_manifest.json")))
FPS = ep["fps"]


def speech_bounds(path, lead_hint=0.0):
    """Energy based: where the actual speech (not reverb tail / static) ends."""
    x, sr = sf.read(path)
    env = np.convolve(np.abs(x), np.ones(int(0.02 * sr)) / int(0.02 * sr), "same")
    thr = env.max() * 0.06
    idx = np.where(env > thr)[0]
    return idx[-1] / sr


t = ep["voiceStart"]
lines = []
for ln in man["lines"]:
    path = os.path.join(ROOT, "public", ln["file"])
    if ln.get("fx") == "radio":
        end = ln["words"][-1]["end"] + 0.25          # static tail after the words is not speech
    else:
        end = max(speech_bounds(path), ln["words"][-1]["end"])
    pause = ln["pause"] * ep.get("pauseScale", 1.0)
    ln2 = {k: ln[k] for k in ("id", "scene", "speaker", "text", "file", "duration")}
    ln2["fx"] = ln.get("fx")
    ln2["start"] = round(t, 3)
    ln2["speechEnd"] = round(t + end, 3)
    ln2["words"] = [{"word": w["word"], "start": round(t + w["start"], 3), "end": round(t + w["end"], 3)} for w in ln["words"]]
    lines.append(ln2)
    t += end + pause

L = {l["id"]: l for l in lines}
scene_order = []
for l in lines:
    if l["scene"] not in scene_order:
        scene_order.append(l["scene"])

# --- scene boundaries: each scene starts slightly before its first line ---
lead = ep["sceneLead"]
starts = {}
for s in scene_order:
    first = next(l for l in lines if l["scene"] == s)
    starts[s] = max(0.0, first["start"] - lead.get(s, lead["default"]))
starts[scene_order[0]] = 0.0

# --- events -----------------------------------------------------------------
ev = {}
ev["rouletteStop"] = round(L["n03"]["start"] - 0.18, 3)          # stop just before "Wendigo."
ev["escaped"] = round(ev["rouletteStop"] + 0.08, 3)
kn = L["n19"]["speechEnd"] + 0.3
ev["knocks"] = [round(kn + i * 0.42, 3) for i in range(3)]
ev["radioOn"] = L["f02"]["start"]
ev["musicCut"] = round(L["f02"]["speechEnd"] + 0.3, 3)
ev["silenceEnd"] = round(L["n23"]["start"], 3)
ev["scratch"] = [round(L["n23"]["start"] + 0.55, 3), round(L["n23"]["start"] + 1.6, 3)]
ev["headTilt"] = L["n27"]["start"]
ev["letMeIn"] = L["w02"]["start"]
ev["finalImpact"] = round(L["w02"]["speechEnd"] + 0.35, 3)
ev["cutToBlack"] = ev["finalImpact"]
# the ending starts after a hard black beat
starts["ending"] = round(ev["cutToBlack"] + 0.55, 3)
words31 = L["n31"]["words"]
ev["choices"] = [words31[0]["start"], words31[1]["start"], words31[3]["start"]]
ev["question"] = L["n30"]["start"]
end_speech = L["n31"]["speechEnd"]
ev["finalKnocks"] = [round(end_speech + ep["endHold"] - 1.55 + i * 0.4, 3) for i in range(3)]
total = round(end_speech + ep["endHold"], 3)
ev["finalCut"] = round(total - 0.25, 3)

# roulette motion (shared with Remotion + click SFX)
r = ep["roulette"]
roul = {"stopTime": ev["rouletteStop"], "startTime": 0.0, "cageWidth": r["cageWidth"],
        "order": r["order"], "loops": r["loops"], "easePower": r["easePower"], "targetIndex": r["order"].index(r["target"])}

scenes = []
for i, s in enumerate(scene_order):
    st = starts[s]
    en = starts[scene_order[i + 1]] if i + 1 < len(scene_order) else total
    if s == "reveal":
        en = ev["cutToBlack"]
    scenes.append({"id": s, "start": round(st, 3), "end": round(en, 3)})

tl = {"fps": FPS, "width": ep["width"], "height": ep["height"], "duration": total,
      "durationInFrames": int(round(total * FPS)), "lines": lines, "scenes": scenes, "events": ev, "roulette": roul}
out = os.path.join(ROOT, "src", "episodes", ep["id"], "timeline.json")
os.makedirs(os.path.dirname(out), exist_ok=True)
json.dump(tl, open(out, "w"), indent=1)
print("total", total, "s,", tl["durationInFrames"], "frames")
for s in scenes:
    print(f"  {s['id']:11s} {s['start']:6.2f} -> {s['end']:6.2f}  ({s['end']-s['start']:.2f}s)")
print(json.dumps(ev))
