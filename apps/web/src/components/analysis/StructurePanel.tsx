import type { StructureLabel, StructurePayload } from '../../lib/types';
import { formatTime } from '../../lib/format';

interface StructurePanelProps {
  structure?: StructurePayload | null;
  loading?: boolean;
  error?: string | null;
  currentTime?: number;
  onSeek?: (seconds: number) => void;
}

function labelClass(label: StructureLabel): string {
  switch (label) {
    case 'INTRO':
      return 'bg-sky-500/70';
    case 'VERSE':
      return 'bg-[color:var(--color-bordeaux)]/80';
    case 'HOOK':
      return 'bg-[color:var(--color-ember)]';
    case 'BRIDGE':
      return 'bg-amber-500/70';
    case 'OUTRO':
      return 'bg-white/30';
    default:
      return 'bg-white/15';
  }
}

export function StructurePanel({
  structure,
  loading,
  error,
  currentTime = 0,
  onSeek,
}: StructurePanelProps) {
  const duration = structure?.durationSeconds ?? 0;

  return (
    <div className="space-y-4 rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-6">
      <div>
        <h2 className="font-display text-3xl tracking-wide">Structure</h2>
        <p className="mt-1 text-sm text-[color:var(--color-fog)]">
          Hybrid heuristic (energy + speech) · labeled INTERPRETATION
        </p>
      </div>

      {loading ? (
        <p className="text-[color:var(--color-fog)]">Loading structure…</p>
      ) : null}
      {error ? (
        <p className="text-[color:var(--color-ember)]">{error}</p>
      ) : null}

      {structure ? (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-[color:var(--color-line)] bg-black/20 p-3">
              <p className="text-xs text-[color:var(--color-fog)]">Segments</p>
              <p className="text-2xl font-semibold text-white">
                {structure.segmentCount}
              </p>
            </div>
            <div className="rounded-xl border border-[color:var(--color-line)] bg-black/20 p-3">
              <p className="text-xs text-[color:var(--color-fog)]">Duration</p>
              <p className="text-2xl font-semibold text-white">
                {structure.durationSeconds != null
                  ? formatTime(structure.durationSeconds)
                  : '—'}
              </p>
            </div>
          </div>

          {structure.segments.length === 0 ? (
            <p className="text-sm text-[color:var(--color-fog)]">
              No structure segments available.
            </p>
          ) : (
            <>
              <div className="flex h-10 overflow-hidden rounded-xl border border-[color:var(--color-line)]">
                {structure.segments.map((segment) => {
                  const widthPct =
                    duration > 0
                      ? ((segment.end - segment.start) / duration) * 100
                      : 100 / structure.segments.length;
                  const active =
                    currentTime >= segment.start && currentTime < segment.end;
                  return (
                    <button
                      key={segment.id}
                      type="button"
                      title={`${segment.label} · ${formatTime(segment.start)}–${formatTime(segment.end)}`}
                      className={`h-full transition ${labelClass(segment.label)} ${
                        active ? 'ring-2 ring-inset ring-white/80' : 'opacity-90 hover:opacity-100'
                      }`}
                      style={{ width: `${Math.max(widthPct, 2)}%` }}
                      onClick={() => onSeek?.(segment.start)}
                    />
                  );
                })}
              </div>
              <p className="text-xs text-[color:var(--color-fog)]">
                Click a block to seek · intro / verse / hook / bridge / outro
              </p>

              <ul className="max-h-56 space-y-2 overflow-y-auto pr-1">
                {structure.segments.map((segment) => {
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
                            {formatTime(segment.start)} → {formatTime(segment.end)}
                          </p>
                          <span className="text-[10px] uppercase tracking-wide text-[color:var(--color-ember)]">
                            {segment.label}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-[color:var(--color-fog)]">
                          energy{' '}
                          {segment.meanEnergy != null
                            ? `${Math.round(segment.meanEnergy * 100)}%`
                            : '—'}
                          {' · '}
                          speech{' '}
                          {segment.speechDensity != null
                            ? `${Math.round(segment.speechDensity * 100)}%`
                            : '—'}
                          {' · '}
                          conf{' '}
                          {segment.confidence != null
                            ? `${Math.round(segment.confidence * 100)}%`
                            : '—'}
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </>
      ) : null}
    </div>
  );
}
