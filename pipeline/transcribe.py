"""Step 2: MP3 -> word-level timestamps with OpenAI Whisper."""
from __future__ import annotations

import json
import re
from pathlib import Path

from .config import PipelineError, Settings
from .util import CostTracker, cached, duration, info, mark_cached, write_json


def _clean(word: str) -> str:
    # Keep letters, digits, apostrophes and inner hyphens; drop surrounding punctuation.
    return re.sub(r"^[^\w']+|[^\w'!?]+$", "", word.strip())


def script_words(text: str) -> list[str]:
    return [w for w in (_clean(t) for t in text.split()) if w]


def transcribe(audio: Path, script: str, out: Path, s: Settings, costs: CostTracker) -> list[dict]:
    key = audio.with_suffix(audio.suffix + ".key").read_text() if audio.with_suffix(audio.suffix + ".key").exists() else ""
    if cached(out, key):
        info(f"cached: {out.name}")
        return json.loads(out.read_text())

    s.require("OPENAI_API_KEY")
    from openai import OpenAI

    info("calling Whisper for word timestamps...")
    client = OpenAI(api_key=s.openai_api_key)
    try:
        with audio.open("rb") as f:
            result = client.audio.transcriptions.create(
                model="whisper-1",
                file=f,
                response_format="verbose_json",
                timestamp_granularities=["word"],
                prompt=script[:800],  # helps Whisper spell names like "Mochi" correctly
            )
    except Exception as e:  # noqa: BLE001 - show any API error clearly
        raise PipelineError(f"Whisper error: {e}")

    raw = [{"word": w.word, "start": float(w.start), "end": float(w.end)} for w in (result.words or [])]
    if not raw:
        raise PipelineError("Whisper returned no word timestamps.")

    words = align_to_script(raw, script)
    write_json(out, words)
    mark_cached(out, key)
    costs.add("Whisper transcription", duration(audio) / 60 * s.cost_whisper_per_min)
    return words


def align_to_script(raw: list[dict], script: str) -> list[dict]:
    """Use the script's own spelling when Whisper found the same number of words."""
    ours = script_words(script)
    if len(ours) == len(raw):
        return [{**w, "word": t} for w, t in zip(raw, ours)]
    info(f"note: Whisper heard {len(raw)} words, script has {len(ours)}; using Whisper's words")
    return [{**w, "word": _clean(w["word"])} for w in raw if _clean(w["word"])]
