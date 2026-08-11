from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

import librosa
import numpy as np


@dataclass(frozen=True)
class EnergyPoint:
    t: float
    energy: float


@dataclass(frozen=True)
class IntensityPeak:
    start: float
    end: float
    score: float


@dataclass(frozen=True)
class EngagementKpis:
    """Listener-facing scores 0–1 (display as %). Heuristic INTERPRETATION."""

    energy: float
    tonus: float
    appeal: float
    replayability: float
    popularity: float
    version: str = "engagement-heuristic-v2"


@dataclass(frozen=True)
class AudioFeaturesResult:
    duration_seconds: float
    sample_rate: int
    bpm: float | None
    bpm_confidence: float | None
    key_approximate: str | None
    mode: str | None
    mean_rms: float
    mean_energy: float
    energy_timeline: list[EnergyPoint]
    peak: IntensityPeak | None
    spectral_centroid_mean: float | None
    spectral_bandwidth_mean: float | None
    zero_crossing_rate_mean: float | None
    engagement: EngagementKpis
    notes: list[str]


KEY_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]


def _clamp01(value: float) -> float:
    return float(max(0.0, min(1.0, value)))


def _perceptual_lift(value: float) -> float:
    x = _clamp01(value)
    return _clamp01(0.08 + (x**0.72) * 0.92)


def _downsample_energy(times: np.ndarray, energy: np.ndarray, max_points: int = 160) -> list[EnergyPoint]:
    if len(energy) == 0:
        return []
    if len(energy) <= max_points:
        return [
            EnergyPoint(t=float(t), energy=float(e))
            for t, e in zip(times, energy, strict=False)
        ]

    indices = np.linspace(0, len(energy) - 1, num=max_points, dtype=int)
    return [
        EnergyPoint(t=float(times[i]), energy=float(energy[i]))
        for i in indices
    ]


def find_peak_window(
    times: np.ndarray,
    energy: np.ndarray,
    *,
    window_seconds: float = 12.0,
) -> IntensityPeak | None:
    """Find the densest energy window. Heuristic, not a perfect measurement."""
    if len(energy) < 2:
        return None

    duration = float(times[-1] - times[0]) if len(times) else 0.0
    if duration <= 0:
        return None

    hop = float(times[1] - times[0]) if len(times) > 1 else duration / len(energy)
    window_frames = max(1, int(window_seconds / max(hop, 1e-6)))
    if window_frames >= len(energy):
        score = float(np.mean(energy))
        return IntensityPeak(start=float(times[0]), end=float(times[-1]), score=min(1.0, score))

    # Sliding mean of normalized energy
    kernel = np.ones(window_frames, dtype=np.float64) / window_frames
    rolling = np.convolve(energy, kernel, mode="valid")
    best_idx = int(np.argmax(rolling))
    start = float(times[best_idx])
    end_idx = min(best_idx + window_frames - 1, len(times) - 1)
    end = float(times[end_idx])
    score = float(rolling[best_idx])
    return IntensityPeak(start=start, end=end, score=min(1.0, max(0.0, score)))


def estimate_key_mode(y: np.ndarray, sr: int) -> tuple[str | None, str | None]:
    """Approximate musical key via chroma correlation (experimental)."""
    try:
        chroma = librosa.feature.chroma_cqt(y=y, sr=sr)
        chroma_mean = np.mean(chroma, axis=1)
        major_profile = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
        minor_profile = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])

        best_key = None
        best_mode = None
        best_score = -1e9
        for shift in range(12):
            major_score = float(np.corrcoef(np.roll(major_profile, shift), chroma_mean)[0, 1])
            minor_score = float(np.corrcoef(np.roll(minor_profile, shift), chroma_mean)[0, 1])
            if major_score > best_score:
                best_score = major_score
                best_key = KEY_NAMES[shift]
                best_mode = "major"
            if minor_score > best_score:
                best_score = minor_score
                best_key = KEY_NAMES[shift]
                best_mode = "minor"
        return best_key, best_mode
    except Exception:  # noqa: BLE001 - key estimation is best-effort
        return None, None


def _tempo_drive(bpm: float | None) -> float:
    """How much tempo contributes to punch (sweet spot ~95–135 BPM)."""
    if bpm is None or bpm <= 0:
        return 0.48
    if 95 <= bpm <= 135:
        return _clamp01(0.88 + 0.12 * (1.0 - abs(bpm - 115.0) / 40.0))
    if 80 <= bpm < 95:
        return _clamp01(0.55 + (bpm - 80.0) / 15.0 * 0.33)
    if 135 < bpm <= 170:
        return _clamp01(0.82 - (bpm - 135.0) / 35.0 * 0.25)
    return 0.38


def _duration_replay_score(duration: float) -> float:
    """Tracks around 2–4 minutes tend to be re-listened more often."""
    if duration <= 0:
        return 0.45
    peak = 200.0
    if duration < 75:
        return _clamp01(duration / 75.0 * 0.5)
    if duration <= peak:
        return _clamp01(0.55 + (duration - 75.0) / (peak - 75.0) * 0.45)
    if duration <= 420:
        return _clamp01(1.0 - (duration - peak) / (420.0 - peak) * 0.5)
    return 0.38


def compute_engagement_kpis(
    *,
    energy: np.ndarray,
    times: np.ndarray,
    mean_rms: float,
    mean_energy: float,
    peak: IntensityPeak | None,
    bpm: float | None,
    bpm_confidence: float | None,
    duration: float,
    spectral_centroid_mean: float | None,
    sample_rate: int,
    onset_env: np.ndarray | None = None,
) -> EngagementKpis:
    """
    Derive listener KPIs from MIR proxies (v2).

    Fixes v1 bias against constantly intense / wall-of-sound tracks where
    peak≈mean contrast was low and scores stayed mediocre.
    """
    peak_score = float(peak.score) if peak is not None else mean_energy
    if len(energy):
        p75 = float(np.percentile(energy, 75))
        p90 = float(np.percentile(energy, 90))
        energy_std = float(np.std(energy))
        sustain = _clamp01(max(mean_energy, float(np.mean(energy))))
    else:
        p75 = mean_energy
        p90 = mean_energy
        energy_std = 0.0
        sustain = _clamp01(mean_energy)

    high_band = _clamp01(0.45 * p75 + 0.55 * p90)
    dynamics = _clamp01(energy_std * 2.4)
    loudness = _clamp01(float(np.log1p(max(mean_rms, 0.0) * 28.0) / np.log1p(6.0)))
    intensity = _clamp01(0.28 * sustain + 0.34 * high_band + 0.22 * peak_score + 0.16 * loudness)
    tempo = _tempo_drive(bpm)
    energy_kpi = _perceptual_lift(_clamp01(0.55 * intensity + 0.30 * loudness + 0.15 * tempo))

    if onset_env is not None and len(onset_env) > 2:
        onset_norm = _clamp01(float(np.mean(onset_env)) * 4.5)
    else:
        onset_norm = _clamp01(max(dynamics, high_band * 0.7))

    tonus = _perceptual_lift(
        _clamp01(0.36 * energy_kpi + 0.26 * tempo + 0.22 * onset_norm + 0.16 * max(dynamics, high_band * 0.7))
    )

    contrast = _clamp01((peak_score - mean_energy) * 1.6 + 0.25)
    sustained_hook = _clamp01(high_band * 0.85 + sustain * 0.15)
    hook_signal = max(contrast, sustained_hook * 0.92)

    if peak is not None and duration > 0:
        mid = (peak.start + peak.end) / 2.0
        peak_placement = _clamp01(1.0 - abs(mid / duration - 0.48) / 0.48)
    else:
        peak_placement = 0.55

    if spectral_centroid_mean is not None and sample_rate > 0:
        brightness = spectral_centroid_mean / (sample_rate / 2.0)
        brightness_score = _clamp01(1.0 - abs(brightness - 0.24) / 0.30)
    else:
        brightness_score = 0.55

    appeal = _perceptual_lift(
        _clamp01(0.34 * energy_kpi + 0.30 * hook_signal + 0.20 * peak_placement + 0.16 * brightness_score)
    )

    duration_score = _duration_replay_score(duration)
    stability = _clamp01(bpm_confidence if bpm_confidence is not None else 0.5)
    variety = _clamp01(0.40 + max(dynamics, 0.25) * 0.60)
    replayability = _perceptual_lift(
        _clamp01(0.32 * appeal + 0.24 * duration_score + 0.24 * variety + 0.20 * stability)
    )

    sonic_pop = _clamp01(0.40 * energy_kpi + 0.35 * appeal + 0.25 * tonus)
    popularity = _perceptual_lift(_clamp01(0.55 * sonic_pop + 0.45 * replayability))

    return EngagementKpis(
        energy=round(energy_kpi, 4),
        tonus=round(tonus, 4),
        appeal=round(appeal, 4),
        replayability=round(replayability, 4),
        popularity=round(popularity, 4),
    )


def extract_audio_features(wav_path: str | Path, *, target_sr: int = 22050) -> AudioFeaturesResult:
    notes = [
        "BPM, key, peak and engagement KPIs are experimental estimates.",
        "Engagement scores (energy / tonus / appeal / replay) are INTERPRETATION heuristics.",
        "Always treat values as approximate with limited confidence.",
    ]

    y, sr = librosa.load(str(wav_path), sr=target_sr, mono=True)
    duration = float(librosa.get_duration(y=y, sr=sr))

    rms = librosa.feature.rms(y=y)[0]
    times = librosa.frames_to_time(np.arange(len(rms)), sr=sr)
    # Normalize energy 0-1 for visualization
    max_rms = float(np.max(rms)) if len(rms) else 1.0
    energy = (rms / max_rms) if max_rms > 0 else rms
    timeline = _downsample_energy(times, energy)
    mean_rms = float(np.mean(rms)) if len(rms) else 0.0
    mean_energy = float(np.mean(energy)) if len(energy) else 0.0
    peak = find_peak_window(times, energy)

    bpm: float | None = None
    bpm_confidence: float | None = None
    try:
        tempo, beat_frames = librosa.beat.beat_track(y=y, sr=sr)
        tempo_value = float(np.atleast_1d(tempo)[0])
        if tempo_value > 0:
            bpm = tempo_value
            if len(beat_frames) >= 3:
                beat_times = librosa.frames_to_time(beat_frames, sr=sr)
                intervals = np.diff(beat_times)
                if len(intervals) and float(np.mean(intervals)) > 0:
                    cv = float(np.std(intervals) / np.mean(intervals))
                    bpm_confidence = float(max(0.0, min(1.0, 1.0 - cv)))
                else:
                    bpm_confidence = 0.4
            else:
                bpm_confidence = 0.3
        else:
            notes.append("No reliable tempo detected for this audio.")
    except Exception:  # noqa: BLE001
        notes.append("BPM estimation failed; value left empty.")

    spectral_centroid_mean = None
    spectral_bandwidth_mean = None
    zero_crossing_rate_mean = None
    onset_env = None
    try:
        spectral_centroid_mean = float(np.mean(librosa.feature.spectral_centroid(y=y, sr=sr)))
        spectral_bandwidth_mean = float(np.mean(librosa.feature.spectral_bandwidth(y=y, sr=sr)))
        zero_crossing_rate_mean = float(np.mean(librosa.feature.zero_crossing_rate(y)))
        onset_env = librosa.onset.onset_strength(y=y, sr=sr)
    except Exception:  # noqa: BLE001
        notes.append("Some spectral features could not be computed.")

    key_approximate, mode = estimate_key_mode(y, sr)
    if key_approximate is None:
        notes.append("Key/mode estimation uncertain.")

    engagement = compute_engagement_kpis(
        energy=energy,
        times=times,
        mean_rms=mean_rms,
        mean_energy=mean_energy,
        peak=peak,
        bpm=bpm,
        bpm_confidence=bpm_confidence,
        duration=duration,
        spectral_centroid_mean=spectral_centroid_mean,
        sample_rate=sr,
        onset_env=onset_env,
    )

    return AudioFeaturesResult(
        duration_seconds=duration,
        sample_rate=sr,
        bpm=bpm,
        bpm_confidence=bpm_confidence,
        key_approximate=key_approximate,
        mode=mode,
        mean_rms=mean_rms,
        mean_energy=mean_energy,
        energy_timeline=timeline,
        peak=peak,
        spectral_centroid_mean=spectral_centroid_mean,
        spectral_bandwidth_mean=spectral_bandwidth_mean,
        zero_crossing_rate_mean=zero_crossing_rate_mean,
        engagement=engagement,
        notes=notes,
    )
