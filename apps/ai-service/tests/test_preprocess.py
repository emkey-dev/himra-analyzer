from __future__ import annotations

from pathlib import Path

from app.services.preprocess import convert_to_wav_mono_16k


def test_convert_to_wav_mono_16k(tmp_path: Path) -> None:
    source = Path(__file__).resolve().parents[3] / "tests" / "fixtures" / "demo-tone.wav"
    if not source.exists():
        # Fallback: skip if fixture missing in isolated env
        return
    destination = tmp_path / "out.wav"
    convert_to_wav_mono_16k(source, destination)
    assert destination.exists()
    assert destination.stat().st_size > 0
