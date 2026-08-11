import type { EnergyPoint } from '../../lib/types';
import { formatTime } from '../../lib/format';

interface EnergyTimelineProps {
  points: EnergyPoint[];
  currentTime?: number;
  peakStart?: number | null;
  peakEnd?: number | null;
  onSeek?: (seconds: number) => void;
}

export function EnergyTimeline({
  points,
  currentTime = 0,
  peakStart,
  peakEnd,
  onSeek,
}: EnergyTimelineProps) {
  if (points.length === 0) {
    return <p className="text-sm text-[color:var(--color-fog)]">No energy data.</p>;
  }

  const sampled =
    points.length > 64
      ? points.filter((_, index) => index % Math.ceil(points.length / 64) === 0)
      : points;

  return (
    <div className="space-y-2">
      <div className="flex h-28 items-end gap-[2px]">
        {sampled.map((point, index) => {
          const inPeak =
            peakStart != null &&
            peakEnd != null &&
            point.t >= peakStart &&
            point.t <= peakEnd;
          const isCurrent =
            index < sampled.length - 1
              ? currentTime >= point.t && currentTime < (sampled[index + 1]?.t ?? point.t + 1)
              : Math.abs(currentTime - point.t) < 0.5;

          return (
            <button
              key={`${point.t}-${index}`}
              type="button"
              title={`${formatTime(point.t)} · ${(point.energy * 100).toFixed(0)}%`}
              className={`flex-1 rounded-t-sm transition ${
                inPeak
                  ? 'bg-[color:var(--color-ember)]'
                  : isCurrent
                    ? 'bg-white'
                    : 'bg-[color:var(--color-bordeaux-bright)]/80 hover:bg-[color:var(--color-bordeaux-bright)]'
              }`}
              style={{ height: `${Math.max(6, point.energy * 100)}%` }}
              onClick={() => onSeek?.(point.t)}
            />
          );
        })}
      </div>
      <p className="text-xs text-[color:var(--color-fog)]">
        Click a bar to seek · orange = peak window
      </p>
    </div>
  );
}
