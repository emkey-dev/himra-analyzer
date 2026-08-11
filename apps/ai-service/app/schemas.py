from __future__ import annotations

from pathlib import Path

from pydantic import BaseModel, Field


class AudioObjectRequest(BaseModel):
    analysis_id: str = Field(min_length=1)
    bucket: str = Field(min_length=1)
    object_key: str = Field(min_length=1)


class TranscribeRequest(AudioObjectRequest):
    language: str | None = Field(
        default=None,
        description="Optional language hint for Whisper (e.g. fr).",
    )


class TranscriptSegmentOut(BaseModel):
    index: int
    start: float
    end: float
    text: str
    confidence: float | None = None


class TranscribeResponse(BaseModel):
    analysis_id: str
    language: str | None
    language_probability: float | None
    full_text: str
    model: str
    duration_seconds: float | None
    sample_rate: int
    segments: list[TranscriptSegmentOut]


class EnergyPoint(BaseModel):
    t: float
    energy: float


class IntensityPeakOut(BaseModel):
    start: float
    end: float
    score: float


class AudioFeaturesResponse(BaseModel):
    analysis_id: str
    duration_seconds: float
    sample_rate: int
    bpm: float | None
    bpm_confidence: float | None
    key_approximate: str | None
    mode: str | None
    mean_rms: float
    mean_energy: float
    energy_timeline: list[EnergyPoint]
    peak: IntensityPeakOut | None
    spectral_centroid_mean: float | None
    spectral_bandwidth_mean: float | None
    zero_crossing_rate_mean: float | None
    notes: list[str] = Field(
        default_factory=list,
        description="Caveats: estimates are approximate, not perfect measurements.",
    )
