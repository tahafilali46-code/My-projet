"""Derives visual/audio cue times from build/timeline.json + script.json."""
import json
import os
import re

from geo import BUILD, ROOT


def _norm(w):
    return re.sub(r"[^a-z']", "", w.lower())


def word_time(seg_tl, word, default=None):
    target = _norm(word)
    for w in seg_tl["words"]:
        if _norm(w["w"]) == target:
            return w["t"]
    if default is None:
        raise KeyError(word)
    return default


def load():
    script = json.load(open(os.path.join(ROOT, "script.json")))
    tl = json.load(open(os.path.join(BUILD, "timeline.json")))
    by_id = {s["id"]: s for s in tl["segments"]}
    segs = []
    for seg in script["segments"]:
        t = by_id[seg["id"]]
        e = dict(seg)
        e["start"], e["end"], e["words"] = t["start"], t["end"], t["words"]
        if seg.get("country"):
            first_name_word = seg["name"].split()[-1]
            if seg["id"] == "usa":
                first_name_word = "USA,"
            e["name_t"] = word_time(t, first_name_word, t["start"] + 0.2) - 0.06
            e["fly"] = (t["start"] - 0.45, t["start"] + 0.3)
            if seg.get("type") == "finale":
                e["fly"] = (t["start"] - 0.75, t["start"] + 0.35)
            e["warrior_t"] = [word_time(t, w["word"]) - 0.12 for w in seg["warriors"]]
        segs.append(e)
    return {"duration": tl["duration"], "segments": segs}


if __name__ == "__main__":
    ev = load()
    for s in ev["segments"]:
        print(s["id"], round(s["start"], 2), s.get("name_t"), s.get("warrior_t"))
