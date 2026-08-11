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


# Nudge Whisper toward Ivorian French / Nouchi lyric style without inventing lines.
DEFAULT_INITIAL_PROMPT = (
    "Paroles de rap ivoirien en français et nouchi. "
    "Transcrire exactement ce qui est chanté ou parlé."
)


@lru_cache
def get_whisper_model() -> WhisperModel:
    settings = get_settings()
    return WhisperModel(
        settings.whisper_model,
        device=settings.whisper_device,
        compute_type=settings.whisper_compute_type,
    )


def format_lyrics_full_text(segments: list[AsrSegment], *, pause_break_seconds: float = 0.65) -> str:
    """Join timed segments into readable full lyrics (line breaks on pauses)."""
    if not segments:
        return ""

    lines: list[str] = []
    current: list[str] = []
    previous_end: float | None = None

    for segment in segments:
        text = segment.text.strip()
        if not text:
            continue
        if (
            previous_end is not None
            and segment.start - previous_end >= pause_break_seconds
            and current
        ):
            lines.append(" ".join(current).strip())
            current = []
        current.append(text)
        previous_end = segment.end

    if current:
        lines.append(" ".join(current).strip())

    return "\n".join(line for line in lines if line).strip()


def transcribe_wav(
    wav_path: Path,
    *,
    language: str | None = None,
    settings: Settings | None = None,
) -> AsrResult:
    cfg = settings or get_settings()
    model = get_whisper_model()

    # Prefer explicit request language, else configured default (fr for HIMRA).
    resolved_language = language or cfg.whisper_language or None
    if resolved_language == "":
        resolved_language = None

    # Music/rap: VAD often drops sung vocals — keep it off by default.
    segments_iter, info = model.transcribe(
        str(wav_path),
        language=resolved_language,
        task="transcribe",
        vad_filter=cfg.whisper_vad_filter,
        beam_size=cfg.whisper_beam_size,
        best_of=max(cfg.whisper_beam_size, 5),
        patience=1.0,
        temperature=(0.0, 0.2, 0.4),
        condition_on_previous_text=True,
        initial_prompt=cfg.whisper_initial_prompt or DEFAULT_INITIAL_PROMPT,
        word_timestamps=False,
        compression_ratio_threshold=2.4,
        log_prob_threshold=-1.0,
        no_speech_threshold=0.6,
    )

    segments: list[AsrSegment] = []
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

    return AsrResult(
        language=info.language,
        language_probability=float(info.language_probability)
        if info.language_probability is not None
        else None,
        full_text=format_lyrics_full_text(segments),
        model=cfg.whisper_model,
        duration_seconds=float(info.duration) if info.duration is not None else None,
        segments=segments,
    )
