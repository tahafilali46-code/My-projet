"""Settings loaded from .env, plus fixed video constants."""
from __future__ import annotations

import json
import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent

# Fixed output format
WIDTH, HEIGHT, FPS = 1080, 1920, 30
MIN_SECONDS, MAX_SECONDS = 62.0, 75.0


class PipelineError(RuntimeError):
    """An error with a message meant for the user (no traceback needed)."""


def _bool(value: str | None, default: bool) -> bool:
    if value is None or value.strip() == "":
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def _float(name: str, default: float) -> float:
    raw = os.getenv(name, "").strip()
    try:
        return float(raw) if raw else default
    except ValueError:
        raise PipelineError(f"{name} in .env must be a number, got {raw!r}")


def _json(name: str) -> dict:
    raw = os.getenv(name, "").strip()
    if not raw:
        return {}
    try:
        value = json.loads(raw)
    except json.JSONDecodeError as e:
        raise PipelineError(f"{name} in .env must be JSON like {{\"key\": \"value\"}}: {e}")
    if not isinstance(value, dict):
        raise PipelineError(f"{name} in .env must be a JSON object")
    return value


@dataclass
class Settings:
    elevenlabs_api_key: str
    elevenlabs_voice_id: str
    elevenlabs_model: str
    voice_speed: float
    openai_api_key: str
    replicate_api_token: str
    image_model: str
    video_model: str
    video_image_key: str
    image_extra_input: dict
    video_extra_input: dict
    use_video_model: bool
    caption_size: int
    # Rough prices in USD, only used for the cost summary
    cost_tts_per_1k_chars: float
    cost_whisper_per_min: float
    cost_image: float
    cost_video_clip: float

    @classmethod
    def load(cls) -> "Settings":
        load_dotenv(ROOT / ".env")
        return cls(
            elevenlabs_api_key=os.getenv("ELEVENLABS_API_KEY", "").strip(),
            elevenlabs_voice_id=os.getenv("ELEVENLABS_VOICE_ID", "").strip(),
            elevenlabs_model=os.getenv("ELEVENLABS_MODEL", "eleven_multilingual_v2").strip(),
            voice_speed=_float("VOICE_SPEED", 1.08),
            openai_api_key=os.getenv("OPENAI_API_KEY", "").strip(),
            replicate_api_token=os.getenv("REPLICATE_API_TOKEN", "").strip(),
            image_model=os.getenv("IMAGE_MODEL", "black-forest-labs/flux-1.1-pro").strip(),
            video_model=os.getenv("VIDEO_MODEL", "kwaivgi/kling-v2.1").strip(),
            video_image_key=os.getenv("VIDEO_IMAGE_KEY", "start_image").strip(),
            image_extra_input=_json("IMAGE_EXTRA_INPUT"),
            video_extra_input=_json("VIDEO_EXTRA_INPUT"),
            use_video_model=_bool(os.getenv("USE_VIDEO_MODEL"), False),
            caption_size=int(_float("CAPTION_SIZE", 110)),
            cost_tts_per_1k_chars=_float("COST_TTS_PER_1K_CHARS", 0.30),
            cost_whisper_per_min=_float("COST_WHISPER_PER_MIN", 0.006),
            cost_image=_float("COST_IMAGE", 0.04),
            cost_video_clip=_float("COST_VIDEO_CLIP", 0.28),
        )

    def require(self, *names: str) -> None:
        missing = [n for n in names if not getattr(self, n.lower())]
        if missing:
            raise PipelineError(
                "Missing in .env: " + ", ".join(missing)
                + "\nCopy .env.example to .env and fill them in (or run with --offline to test without APIs)."
            )
