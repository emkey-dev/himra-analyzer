from __future__ import annotations

import numpy as np

from app.services.features import (
    IntensityPeak,
    compute_engagement_kpis,
    find_peak_window,
)


def test_find_peak_window_prefers_loudest_region() -> None:
    times = np.linspace(0, 30, num=301)
    energy = np.zeros_like(times)
    energy[200:260] = 1.0  # loud region near the end
    peak = find_peak_window(times, energy, window_seconds=5.0)
    assert peak is not None
    assert peak.start >= 18.0
    assert peak.score > 0.5


def test_engagement_kpis_are_bounded_and_responsive() -> None:
    times = np.linspace(0, 180, num=181)
    soft = np.full_like(times, 0.25)
    hot = np.clip(soft + np.linspace(0, 0.7, num=181), 0, 1)
    peak = IntensityPeak(start=70.0, end=85.0, score=0.9)

    soft_kpis = compute_engagement_kpis(
        energy=soft,
        times=times,
        mean_rms=0.03,
        mean_energy=0.25,
        peak=IntensityPeak(start=20.0, end=30.0, score=0.3),
        bpm=72.0,
        bpm_confidence=0.4,
        duration=180.0,
        spectral_centroid_mean=1200.0,
        sample_rate=22050,
        onset_env=np.full(50, 0.05),
    )
    hot_kpis = compute_engagement_kpis(
        energy=hot,
        times=times,
        mean_rms=0.18,
        mean_energy=0.62,
        peak=peak,
        bpm=112.0,
        bpm_confidence=0.8,
        duration=195.0,
        spectral_centroid_mean=2800.0,
        sample_rate=22050,
        onset_env=np.full(50, 0.25),
    )

    for value in (
        soft_kpis.energy,
        soft_kpis.tonus,
        soft_kpis.appeal,
        soft_kpis.replayability,
        hot_kpis.energy,
        hot_kpis.tonus,
        hot_kpis.appeal,
        hot_kpis.replayability,
    ):
        assert 0.0 <= value <= 1.0

    assert hot_kpis.energy > soft_kpis.energy
    assert hot_kpis.tonus > soft_kpis.tonus
    assert hot_kpis.appeal > soft_kpis.appeal
    assert hot_kpis.popularity > soft_kpis.popularity
    assert hot_kpis.energy > 0.65
