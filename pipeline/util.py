"""Small helpers: logging, ffmpeg calls, cost tracking, simple caching."""
from __future__ import annotations

import json
import shutil
import subprocess
from pathlib import Path

from .config import PipelineError


def step(n: int, total: int, title: str) -> None:
    print(f"\n[{n}/{total}] {title}", flush=True)


def info(msg: str) -> None:
    print(f"      {msg}", flush=True)


def check_tools() -> None:
    for tool in ("ffmpeg", "ffprobe"):
        if not shutil.which(tool):
            raise PipelineError(f"'{tool}' was not found. Install ffmpeg and make sure it is on your PATH.")


def run(cmd: list[str]) -> None:
    """Run ffmpeg/ffprobe quietly; show the tail of stderr if it fails."""
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        tail = "\n".join(proc.stderr.strip().splitlines()[-15:])
        raise PipelineError(f"Command failed: {' '.join(cmd[:3])} ...\n{tail}")


def ffmpeg(*args: str) -> None:
    run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", *args])


def duration(path: Path) -> float:
    proc = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
        capture_output=True, text=True,
    )
    try:
        return float(proc.stdout.strip())
    except ValueError:
        raise PipelineError(f"Could not read the duration of {path}")


def cached(path: Path, key: str) -> bool:
    """True if `path` exists and was produced from the same `key` (e.g. the prompt)."""
    meta = path.with_suffix(path.suffix + ".key")
    return path.exists() and path.stat().st_size > 0 and meta.exists() and meta.read_text() == key


def mark_cached(path: Path, key: str) -> None:
    path.with_suffix(path.suffix + ".key").write_text(key)


class CostTracker:
    def __init__(self) -> None:
        self.items: list[tuple[str, float]] = []

    def add(self, label: str, usd: float) -> None:
        self.items.append((label, usd))

    def summary(self) -> str:
        if not self.items:
            return "      $0.00 (everything came from cache or ran offline)"
        groups: dict[str, float] = {}
        counts: dict[str, int] = {}
        for label, usd in self.items:
            groups[label] = groups.get(label, 0.0) + usd
            counts[label] = counts.get(label, 0) + 1
        lines = [f"      {label:<28} x{counts[label]:<3} ~${usd:.3f}" for label, usd in groups.items()]
        lines.append(f"      {'TOTAL (approx.)':<33} ~${sum(groups.values()):.2f}")
        return "\n".join(lines)


def write_json(path: Path, data) -> None:
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False))
