"""Chromaprint audio fingerprinting via fpcalc (AcoustID)."""

from __future__ import annotations

import json
import logging
import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path

logger = logging.getLogger(__name__)

# Pair Jaccard threshold for near-identical recordings (re-encodes, etc.)
DEFAULT_SIMILARITY_THRESHOLD = 0.55


class FingerprintError(RuntimeError):
    pass


@dataclass(frozen=True)
class FingerprintResult:
    duration: float
    fingerprint: str
    fingerprint_raw: list[int]


def _ensure_fpcalc() -> str:
    path = shutil.which("fpcalc")
    if not path:
        raise FingerprintError(
            "fpcalc introuvable — installez libchromaprint-tools (Chromaprint)",
        )
    return path


def compute_fingerprint(audio_path: Path, *, length_seconds: int = 120) -> FingerprintResult:
    """Compute Chromaprint fingerprint for the first N seconds of audio."""
    fpcalc = _ensure_fpcalc()
    path = str(audio_path)

    try:
        raw_out = subprocess.check_output(
            [fpcalc, "-raw", "-length", str(length_seconds), path],
            text=True,
            stderr=subprocess.STDOUT,
            timeout=120,
        )
        json_out = subprocess.check_output(
            [fpcalc, "-json", "-length", str(length_seconds), path],
            text=True,
            stderr=subprocess.STDOUT,
            timeout=120,
        )
    except subprocess.CalledProcessError as exc:
        raise FingerprintError(f"fpcalc a échoué: {exc.output}") from exc
    except subprocess.TimeoutExpired as exc:
        raise FingerprintError("fpcalc a dépassé le délai") from exc

    duration = 0.0
    raw_values: list[int] = []
    for line in raw_out.splitlines():
        if line.startswith("DURATION="):
            duration = float(line.split("=", 1)[1])
        elif line.startswith("FINGERPRINT="):
            payload = line.split("=", 1)[1].strip()
            if payload:
                raw_values = [int(part) for part in payload.split(",") if part]

    data = json.loads(json_out)
    fingerprint = str(data.get("fingerprint") or "")
    if not fingerprint or not raw_values:
        raise FingerprintError("Empreinte audio vide ou invalide")

    if duration <= 0:
        duration = float(data.get("duration") or 0)

    return FingerprintResult(
        duration=duration,
        fingerprint=fingerprint,
        fingerprint_raw=raw_values,
    )


def pair_jaccard(a: list[int], b: list[int]) -> float:
    """Similarity of consecutive int pairs — robust for near-identical Chromaprint raw FPs."""
    if len(a) < 2 or len(b) < 2:
        return 1.0 if a == b and a else 0.0
    sa = {(a[i], a[i + 1]) for i in range(len(a) - 1)}
    sb = {(b[i], b[i + 1]) for i in range(len(b) - 1)}
    if not sa or not sb:
        return 0.0
    return len(sa & sb) / len(sa | sb)


def parse_raw(raw: str | list[int] | None) -> list[int]:
    if raw is None:
        return []
    if isinstance(raw, list):
        return [int(x) for x in raw]
    raw = raw.strip()
    if not raw:
        return []
    return [int(part) for part in raw.split(",") if part.strip()]


def is_match(
    *,
    duration_a: float,
    raw_a: list[int],
    fingerprint_a: str,
    duration_b: float,
    raw_b: list[int],
    fingerprint_b: str,
    threshold: float = DEFAULT_SIMILARITY_THRESHOLD,
) -> tuple[bool, float]:
    if fingerprint_a and fingerprint_b and fingerprint_a == fingerprint_b:
        return True, 1.0

    if duration_a > 0 and duration_b > 0:
        ratio = min(duration_a, duration_b) / max(duration_a, duration_b)
        if ratio < 0.92:
            return False, 0.0

    score = pair_jaccard(raw_a, raw_b)
    return score >= threshold, score
