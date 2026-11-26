"""Step 1: text -> MP3 with ElevenLabs."""
from __future__ import annotations

from pathlib import Path

import requests

from .config import PipelineError, Settings
from .util import CostTracker, cached, info, mark_cached


def make_voiceover(text: str, out: Path, s: Settings, costs: CostTracker) -> Path:
    # Voice settings for a warm, friendly, slightly fast read.
    voice_settings = {
        "stability": 0.45,
        "similarity_boost": 0.8,
        "style": 0.35,
        "use_speaker_boost": True,
        "speed": s.voice_speed,
    }
    key = f"{s.elevenlabs_voice_id}|{s.elevenlabs_model}|{voice_settings}|{text}"
    if cached(out, key):
        info(f"cached: {out.name}")
        return out

    s.require("ELEVENLABS_API_KEY", "ELEVENLABS_VOICE_ID")
    info(f"calling ElevenLabs ({len(text)} characters)...")
    resp = requests.post(
        f"https://api.elevenlabs.io/v1/text-to-speech/{s.elevenlabs_voice_id}",
        params={"output_format": "mp3_44100_128"},
        headers={"xi-api-key": s.elevenlabs_api_key, "Content-Type": "application/json"},
        json={"text": text, "model_id": s.elevenlabs_model, "voice_settings": voice_settings},
        timeout=180,
    )
    if resp.status_code != 200:
        raise PipelineError(f"ElevenLabs error {resp.status_code}: {resp.text[:400]}")
    out.write_bytes(resp.content)
    mark_cached(out, key)
    costs.add("ElevenLabs voiceover", len(text) / 1000 * s.cost_tts_per_1k_chars)
    return out
