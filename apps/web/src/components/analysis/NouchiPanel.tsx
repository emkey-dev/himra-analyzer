import type { NouchiSummary } from '../../lib/types';

interface NouchiPanelProps {
  summary?: NouchiSummary | null;
  loading?: boolean;
  error?: string | null;
  onSeek?: (seconds: number) => void;
}

export function NouchiPanel({
  summary,
  loading,
  error,
  onSeek,
}: NouchiPanelProps) {
  return (
    <div className="space-y-4 rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-6">
      <div>
        <h2 className="font-display text-3xl tracking-wide">Nouchi</h2>
        <p className="mt-1 text-sm text-[color:var(--color-fog)]">
          Lexicon rule-based detections (DETECTED / POTENTIAL). Not exhaustive.
        </p>
      </div>

      {loading ? (
        <p className="text-[color:var(--color-fog)]">Loading Nouchi…</p>
      ) : null}
      {error ? (
        <p className="text-[color:var(--color-ember)]">{error}</p>
      ) : null}

      {summary ? (
        <>
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-[color:var(--color-line)] bg-black/20 p-3">
              <p className="text-xs text-[color:var(--color-fog)]">Hits</p>
              <p className="text-2xl font-semibold text-white">{summary.total}</p>
            </div>
            <div className="rounded-xl border border-[color:var(--color-line)] bg-black/20 p-3">
              <p className="text-xs text-[color:var(--color-fog)]">Unique</p>
              <p className="text-2xl font-semibold text-white">
                {summary.uniqueTerms}
              </p>
            </div>
            <div className="rounded-xl border border-[color:var(--color-line)] bg-black/20 p-3">
              <p className="text-xs text-[color:var(--color-fog)]">Detected</p>
              <p className="text-2xl font-semibold text-white">
                {summary.byKind.DETECTED}
              </p>
            </div>
          </div>

          {summary.detections.length === 0 ? (
            <p className="text-sm text-[color:var(--color-fog)]">
              No lexicon hits on this transcript. Expected for instrumental /
              DEMO tones or lyrics outside the starter dictionary.
            </p>
          ) : (
            <ul className="max-h-64 space-y-2 overflow-y-auto pr-1">
              {summary.detections.map((hit) => (
                <li key={hit.id}>
                  <button
                    type="button"
                    onClick={() => onSeek?.(hit.start)}
                    className="w-full rounded-xl border border-[color:var(--color-line)] px-3 py-2 text-left transition hover:border-[color:var(--color-bordeaux)]/60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium text-white">
                        {hit.surfaceForm}
                        <span className="ml-2 text-xs text-[color:var(--color-fog)]">
                          {hit.lexicon?.glossFr ?? hit.normalizedForm}
                        </span>
                      </p>
                      <span
                        className={`text-[10px] uppercase tracking-wide ${
                          hit.kind === 'DETECTED'
                            ? 'text-[color:var(--color-ember)]'
                            : 'text-amber-300'
                        }`}
                      >
                        {hit.kind}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[color:var(--color-fog)]">
                      {hit.contextSnippet}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : null}
    </div>
  );
}
