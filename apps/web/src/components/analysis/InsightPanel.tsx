import type { ClaimKind, InsightPayload } from '../../lib/types';

interface InsightPanelProps {
  insight?: InsightPayload | null;
  loading?: boolean;
  error?: string | null;
}

function kindClass(kind: ClaimKind): string {
  switch (kind) {
    case 'FACT':
      return 'text-emerald-300';
    case 'INTERPRETATION':
      return 'text-[color:var(--color-ember)]';
    default:
      return 'text-amber-300';
  }
}

export function InsightPanel({ insight, loading, error }: InsightPanelProps) {
  return (
    <div className="space-y-4 rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-3xl tracking-wide">Insight</h2>
          <p className="mt-1 text-sm text-[color:var(--color-fog)]">
            Grounded summary + light RAG sources (lexical retrieval)
          </p>
        </div>
        {insight ? (
          <p className="text-xs uppercase tracking-wide text-[color:var(--color-fog)]">
            {insight.provider} · {insight.model} · {insight.promptVersion}
          </p>
        ) : null}
      </div>

      {loading ? (
        <p className="text-[color:var(--color-fog)]">Loading insight…</p>
      ) : null}
      {error ? (
        <p className="text-[color:var(--color-ember)]">{error}</p>
      ) : null}

      {insight ? (
        <>
          <p className="text-lg leading-relaxed text-white">{insight.summary}</p>
          <ul className="space-y-2">
            {insight.claims.map((claim, index) => (
              <li
                key={`${claim.kind}-${index}`}
                className="rounded-xl border border-[color:var(--color-line)] bg-black/20 px-3 py-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[10px] font-semibold uppercase tracking-wide ${kindClass(claim.kind)}`}
                  >
                    {claim.kind}
                  </span>
                  {claim.evidence ? (
                    <span className="truncate text-[10px] text-[color:var(--color-fog)]">
                      {claim.evidence}
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-sm text-white">{claim.text}</p>
              </li>
            ))}
          </ul>

          {insight.retrievalSources.length > 0 ? (
            <div className="space-y-2">
              <p className="text-sm text-[color:var(--color-fog)]">
                Retrieved context
              </p>
              <ul className="space-y-2">
                {insight.retrievalSources.map((source) => (
                  <li
                    key={`${source.source}-${source.id}`}
                    className="rounded-xl border border-[color:var(--color-line)] px-3 py-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-white">
                        {source.title}
                      </p>
                      <span className="text-[10px] uppercase tracking-wide text-[color:var(--color-fog)]">
                        {source.source} · {source.score.toFixed(2)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[color:var(--color-fog)]">
                      {source.text || '—'}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
