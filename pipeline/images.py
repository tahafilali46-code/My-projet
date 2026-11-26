"""Step 3: one 9:16 still per scene on Replicate, cached per prompt."""
from __future__ import annotations

import json
from pathlib import Path

import requests

from .config import ROOT, PipelineError, Settings
from .util import CostTracker, cached, info, mark_cached

NEGATIVE = "no text, no captions, no watermark, no logo, no signature"


def load_characters(name: str = "characters.json") -> dict:
    """Style blocks: the pet (PET, or CAT in older files), OWNER, SET, and
    OWNER_NAME = the word in a scene that brings the owner into the picture."""
    path = ROOT / name
    if not path.exists():
        raise PipelineError(f"Characters file not found: {name}")
    data = json.loads(path.read_text())
    data.setdefault("PET", data.get("CAT"))
    data.setdefault("OWNER_NAME", "Lina")
    for k in ("PET", "OWNER", "SET"):
        if not data.get(k):
            raise PipelineError(f"{name} is missing the '{k}' block")
    return data


def build_prompt(scene: str, chars: dict) -> str:
    parts = [chars["PET"]]
    if chars["OWNER_NAME"].lower() in scene.lower():
        parts.append(chars["OWNER"])
    parts.append(chars["SET"])
    parts.append(f"Scene: {scene}")
    parts.append(NEGATIVE)
    return ". ".join(p.rstrip(". ") for p in parts)


def save_replicate_output(output, out: Path) -> None:
    """Replicate returns a FileOutput, a URL, or a list of those."""
    if isinstance(output, (list, tuple)):
        if not output:
            raise PipelineError("Replicate returned an empty result")
        output = output[0]
    if hasattr(output, "read"):
        out.write_bytes(output.read())
        return
    url = str(output)
    if not url.startswith("http"):
        raise PipelineError(f"Unexpected Replicate output: {output!r}")
    r = requests.get(url, timeout=300)
    r.raise_for_status()
    out.write_bytes(r.content)


def make_images(scenes: list[str], folder: Path, s: Settings, costs: CostTracker,
                characters: str = "characters.json") -> list[Path]:
    folder.mkdir(parents=True, exist_ok=True)
    chars = load_characters(characters)
    paths = []
    for i, scene in enumerate(scenes, 1):
        prompt = build_prompt(scene, chars)
        out = folder / f"scene_{i:02d}.png"
        key = f"{s.image_model}|{s.image_extra_input}|{prompt}"
        paths.append(out)
        if cached(out, key):
            info(f"scene {i}/{len(scenes)}: cached")
            continue
        s.require("REPLICATE_API_TOKEN")
        import replicate

        info(f"scene {i}/{len(scenes)}: generating with {s.image_model}...")
        try:
            client = replicate.Client(api_token=s.replicate_api_token)
            output = client.run(
                s.image_model,
                input={"prompt": prompt, "aspect_ratio": "9:16", "output_format": "png",
                       **s.image_extra_input},
            )
            save_replicate_output(output, out)
        except PipelineError:
            raise
        except Exception as e:  # noqa: BLE001
            raise PipelineError(f"Image generation failed for scene {i}: {e}")
        (folder / f"scene_{i:02d}.prompt.txt").write_text(prompt)
        mark_cached(out, key)
        costs.add("Replicate image", s.cost_image)
    return paths
