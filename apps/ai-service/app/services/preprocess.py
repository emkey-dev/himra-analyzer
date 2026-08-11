from __future__ import annotations

import subprocess
from pathlib import Path


class AudioPreprocessError(RuntimeError):
    pass


def convert_to_wav_mono_16k(
    source: Path,
    destination: Path,
    *,
    sample_rate: int = 16000,
) -> Path:
    """Normalize audio to mono PCM WAV for ASR / feature extraction."""
    destination.parent.mkdir(parents=True, exist_ok=True)
    command = [
        "ffmpeg",
        "-y",
        "-i",
        str(source),
        "-ac",
        "1",
        "-ar",
        str(sample_rate),
        "-vn",
        str(destination),
    ]
    try:
        completed = subprocess.run(
            command,
            check=False,
            capture_output=True,
            text=True,
        )
    except FileNotFoundError as exc:
        raise AudioPreprocessError("ffmpeg is not installed in the AI service image") from exc

    if completed.returncode != 0:
        raise AudioPreprocessError(
            f"ffmpeg failed: {completed.stderr.strip() or completed.stdout.strip()}"
        )
    if not destination.exists() or destination.stat().st_size == 0:
        raise AudioPreprocessError("ffmpeg produced an empty output file")
    return destination
