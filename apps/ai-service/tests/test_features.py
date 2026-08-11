from __future__ import annotations

import numpy as np

from app.services.features import find_peak_window


def test_find_peak_window_prefers_loudest_region() -> None:
    times = np.linspace(0, 30, num=301)
    energy = np.zeros_like(times)
    energy[200:260] = 1.0  # loud region near the end
    peak = find_peak_window(times, energy, window_seconds=5.0)
    assert peak is not None
    assert peak.start >= 18.0
    assert peak.score > 0.5
