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


class EngagementKpisOut(BaseModel):
    energy: float = Field(ge=0, le=1, description="Intensité / puissance perçue")
    tonus: float = Field(ge=0, le=1, description="Drive / punch / envie de bouger")
    appeal: float = Field(ge=0, le=1, description="Envie de continuer à écouter")
    replayability: float = Field(ge=0, le=1, description="Envie de réécouter")
    popularity: float = Field(
        ge=0,
        le=1,
        description="Popularité estimée (heuristique + optionnel LLM)",
    )
    version: str = "engagement-heuristic-v2"
    claim_kind: str = "INTERPRETATION"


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
    engagement: EngagementKpisOut
    notes: list[str] = Field(
        default_factory=list,
        description="Caveats: estimates are approximate, not perfect measurements.",
    )


class FingerprintResponse(BaseModel):
    duration: float
    fingerprint: str
    fingerprint_raw: list[int]


class FingerprintCompareRequest(BaseModel):
    duration_a: float
    fingerprint_a: str
    fingerprint_raw_a: str | list[int]
    duration_b: float
    fingerprint_b: str
    fingerprint_raw_b: str | list[int]
    threshold: float = 0.55


class FingerprintCompareResponse(BaseModel):
    matched: bool
    score: float
