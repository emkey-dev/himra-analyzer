export function formatTime(seconds: number, precision: 0 | 1 = 1): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return '0:00';
  }
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (precision === 0) {
    return `${mins}:${Math.floor(secs).toString().padStart(2, '0')}`;
  }
  return `${mins}:${secs.toFixed(1).padStart(4, '0')}`;
}

export function formatBpm(bpm: number | null | undefined): string {
  if (bpm == null || Number.isNaN(bpm) || bpm <= 0) return '—';
  return Math.round(bpm).toString();
}
