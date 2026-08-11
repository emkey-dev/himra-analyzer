import type { FlowDensity, FlowPayload } from '../../lib/types';
import { formatTime } from '../../lib/format';

interface FlowPanelProps {
  flow?: FlowPayload | null;
  loading?: boolean;
  error?: string | null;
  currentTime?: number;
  onSeek?: (seconds: number) => void;
}

function densityClass(density: FlowDensity): string {
  switch (density) {
    case 'BURST':
      return 'bg-[color:var(--color-ember)]';
    case 'HIGH':
      return 'bg-[color:var(--color-bordeaux-bright)]';
    case 'MEDIUM':
      return 'bg-[color:var(--color-bordeaux)]/80';
    default:
      return 'bg-white/25';
  }
}

export function FlowPanel({
  flow,
  loading,
  error,
  currentTime = 0,
  onSeek,
}: FlowPanelProps) {
  return (
    <div className="space-y-4 rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-6">
      <div>
        <h2 className="font-display text-3xl tracking-wide">Flow</h2>
        <p className="mt-1 text-sm text-[color:var(--color-fog)]">
          Heuristic density from transcript timing · labeled INTERPRETATION
        </p>
      </div>

      {loading ? (
        <p className="text-[color:var(--color-fog)]">Loading flow…</p>
      ) : null}
      {error ? (
        <p className="text-[color:var(--color-ember)]">{error}</p>
      ) : null}

      {flow ? (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <div className="rounded-xl border border-[color:var(--color-line)] bg-black/20 p-3">
              <p className="text-xs text-[color:var(--color-fog)]">Mean WPS</p>
              <p className="text-2xl font-semibold text-white">
                {flow.meanWordsPerSecond?.toFixed(1) ?? '—'}
              </p>
            </div>
            <div className="rounded-xl border border-[color:var(--color-line)] bg-black/20 p-3">
              <p className="text-xs text-[color:var(--color-fog)]">Peak WPS</p>
              <p className="text-2xl font-semibold text-white">
                {flow.peakWordsPerSecond?.toFixed(1) ?? '—'}
              </p>
            </div>
            <div className="rounded-xl border border-[color:var(--color-line)] bg-black/20 p-3">
              <p className="text-xs text-[color:var(--color-fog)]">Mean SPS</p>
              <p className="text-2xl font-semibold text-white">
                {flow.meanSyllablesPerSecond?.toFixed(1) ?? '—'}
              </p>
            </div>
            <div className="rounded-xl border border-[color:var(--color-line)] bg-black/20 p-3">
              <p className="text-xs text-[color:var(--color-fog)]">Dominant</p>
              <p className="text-2xl font-semibold text-white">
                {flow.densityDominant ?? '—'}
              </p>
            </div>
          </div>

          {flow.segments.length === 0 ? (
            <p className="text-sm text-[color:var(--color-fog)]">
              No flow segments. Expected when the transcript has no speech.
            </p>
          ) : (
            <div className="space-y-2">
              <div className="flex h-24 items-end gap-[3px]">
                {flow.segments.map((segment) => {
                  const active =
                    currentTime >= segment.start && currentTime < segment.end;
                  const height = Math.min(
                    100,
                    Math.max(8, (segment.wordsPerSecond / 7) * 100),
                  );
                  return (
                    <button
                      key={segment.id}
                      type="button"
                      title={`${formatTime(segment.start)} · ${segment.density} · ${segment.wordsPerSecond.toFixed(1)} wps`}
                      className={`flex-1 rounded-t-sm transition ${densityClass(segment.density)} ${
                        active ? 'ring-2 ring-white/70' : 'opacity-85 hover:opacity-100'
                      }`}
                      style={{ height: `${height}%` }}
                      onClick={() => onSeek?.(segment.start)}
                    />
                  );
                })}
              </div>
              <p className="text-xs text-[color:var(--color-fog)]">
                Click a bar to seek · taller = faster delivery
              </p>

              <ul className="max-h-48 space-y-2 overflow-y-auto pr-1">
                {flow.segments.map((segment) => {
                  const active =
                    currentTime >= segment.start && currentTime < segment.end;
                  return (
                    <li key={`row-${segment.id}`}>
                      <button
                        type="button"
                        onClick={() => onSeek?.(segment.start)}
                        className={`w-full rounded-xl border px-3 py-2 text-left transition ${
                          active
                            ? 'border-[color:var(--color-bordeaux-bright)] bg-[color:var(--color-bordeaux)]/25'
                            : 'border-[color:var(--color-line)] hover:border-[color:var(--color-bordeaux)]/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs text-[color:var(--color-fog)]">
                            {formatTime(segment.start)} → {formatTime(segment.end)} ·{' '}
                            {segment.wordsPerSecond.toFixed(1)} wps
                          </p>
                          <span className="text-[10px] uppercase tracking-wide text-[color:var(--color-ember)]">
                            {segment.density}
                          </span>
                        </div>
                        <p className="line-clamp-2 text-sm text-white">
                          {segment.text}
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
