from __future__ import annotations

import logging

from fastapi import APIRouter, HTTPException

from app.config import get_settings
from app.schemas import TranscribeRequest, TranscribeResponse, TranscriptSegmentOut
from app.services.asr import transcribe_wav
from app.services.audio_pipeline import prepared_wav
from app.services.preprocess import AudioPreprocessError

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/internal/v1", tags=["transcribe"])


@router.post("/transcribe", response_model=TranscribeResponse)
def transcribe(payload: TranscribeRequest) -> TranscribeResponse:
    settings = get_settings()
    try:
        with prepared_wav(
            analysis_id=payload.analysis_id,
            bucket=payload.bucket,
            object_key=payload.object_key,
            sample_rate=16000,
            settings=settings,
        ) as wav_path:
            result = transcribe_wav(wav_path, language=payload.language, settings=settings)

        return TranscribeResponse(
            analysis_id=payload.analysis_id,
            language=result.language,
            language_probability=result.language_probability,
            full_text=result.full_text,
            model=result.model,
            duration_seconds=result.duration_seconds,
            sample_rate=16000,
            segments=[
                TranscriptSegmentOut(
                    index=segment.index,
                    start=segment.start,
                    end=segment.end,
                    text=segment.text,
                    confidence=segment.confidence,
                )
                for segment in result.segments
            ],
        )
    except AudioPreprocessError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:  # noqa: BLE001 - return controlled 500 to orchestrator
        logger.exception("Transcription failed for analysis %s", payload.analysis_id)
        raise HTTPException(status_code=500, detail=f"Transcription failed: {exc}") from exc
