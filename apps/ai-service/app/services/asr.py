from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from faster_whisper import WhisperModel

from app.config import Settings, get_settings


@dataclass(frozen=True)
class AsrSegment:
    index: int
    start: float
    end: float
    text: str
    confidence: float | None


@dataclass(frozen=True)
class AsrResult:
    language: str | None
    language_probability: float | None
    full_text: str
    model: str
    duration_seconds: float | None
    segments: list[AsrSegment]


@lru_cache
def get_whisper_model() -> WhisperModel:
    settings = get_settings()
    return WhisperModel(
        settings.whisper_model,
        device=settings.whisper_device,
        compute_type=settings.whisper_compute_type,
    )


def transcribe_wav(
    wav_path: Path,
    *,
    language: str | None = None,
    settings: Settings | None = None,
) -> AsrResult:
    cfg = settings or get_settings()
    model = get_whisper_model()
    segments_iter, info = model.transcribe(
        str(wav_path),
        language=language,
        vad_filter=True,
        beam_size=1,
    )

    segments: list[AsrSegment] = []
    texts: list[str] = []
    for index, segment in enumerate(segments_iter):
        text = segment.text.strip()
        if not text:
            continue
        confidence = None
        if segment.avg_logprob is not None:
            # Map logprob to a soft 0-1 confidence (heuristic, not exact).
            confidence = max(0.0, min(1.0, 1.0 + float(segment.avg_logprob)))
        segments.append(
            AsrSegment(
                index=index,
                start=float(segment.start),
                end=float(segment.end),
                text=text,
                confidence=confidence,
            )
        )
        texts.append(text)

    return AsrResult(
        language=info.language,
        language_probability=float(info.language_probability)
        if info.language_probability is not None
        else None,
        full_text=" ".join(texts).strip(),
        model=cfg.whisper_model,
        duration_seconds=float(info.duration) if info.duration is not None else None,
        segments=segments,
    )
