from __future__ import annotations

import logging

from fastapi import APIRouter, HTTPException

from app.schemas import (
    AudioFeaturesResponse,
    AudioObjectRequest,
    EnergyPoint,
    EngagementKpisOut,
    IntensityPeakOut,
)
from app.services.audio_pipeline import prepared_wav
from app.services.features import extract_audio_features
from app.services.preprocess import AudioPreprocessError

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/internal/v1", tags=["audio-features"])


@router.post("/audio-features", response_model=AudioFeaturesResponse)
def audio_features(payload: AudioObjectRequest) -> AudioFeaturesResponse:
    try:
        # 22050 Hz is a good default for librosa musical features
        with prepared_wav(
            analysis_id=payload.analysis_id,
            bucket=payload.bucket,
            object_key=payload.object_key,
            sample_rate=22050,
        ) as wav_path:
            result = extract_audio_features(wav_path, target_sr=22050)

        return AudioFeaturesResponse(
            analysis_id=payload.analysis_id,
            duration_seconds=result.duration_seconds,
            sample_rate=result.sample_rate,
            bpm=result.bpm,
            bpm_confidence=result.bpm_confidence,
            key_approximate=result.key_approximate,
            mode=result.mode,
            mean_rms=result.mean_rms,
            mean_energy=result.mean_energy,
            energy_timeline=[
                EnergyPoint(t=point.t, energy=point.energy) for point in result.energy_timeline
            ],
            peak=(
                IntensityPeakOut(
                    start=result.peak.start,
                    end=result.peak.end,
                    score=result.peak.score,
                )
                if result.peak
                else None
            ),
            spectral_centroid_mean=result.spectral_centroid_mean,
            spectral_bandwidth_mean=result.spectral_bandwidth_mean,
            zero_crossing_rate_mean=result.zero_crossing_rate_mean,
            engagement=EngagementKpisOut(
                energy=result.engagement.energy,
                tonus=result.engagement.tonus,
                appeal=result.engagement.appeal,
                replayability=result.engagement.replayability,
                popularity=result.engagement.popularity,
                version=result.engagement.version,
            ),
            notes=result.notes,
        )
    except AudioPreprocessError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:  # noqa: BLE001
        logger.exception("Audio feature extraction failed for %s", payload.analysis_id)
        raise HTTPException(status_code=500, detail=f"Audio analysis failed: {exc}") from exc
