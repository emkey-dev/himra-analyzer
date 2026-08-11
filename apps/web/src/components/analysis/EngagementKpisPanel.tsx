import type { EngagementKpis } from '../../lib/types';

const KPI_ROWS: Array<{
  key: keyof Pick<
    EngagementKpis,
    'energy' | 'tonus' | 'appeal' | 'replayability' | 'popularity'
  >;
  label: string;
  hint: string;
}> = [
    {
      key: 'energy',
      label: 'Énergie',
      hint: 'À quel point le son est intense / puissant',
    },
    {
      key: 'tonus',
      label: 'Tonus',
      hint: 'Drive, punch, envie de bouger',
    },
    {
      key: 'appeal',
      label: 'Envie d’écoute',
      hint: 'Hook / envie de continuer à écouter',
    },
    {
      key: 'replayability',
      label: 'Rejouabilité',
      hint: 'Envie de réécouter plusieurs fois',
    },
    {
      key: 'popularity',
      label: 'Popularité',
      hint: 'Notoriété / hit potential estimé',
    },
  ];

export function EngagementKpisPanel({
  kpis,
}: {
  kpis?: EngagementKpis | null;
}) {
  if (!kpis) return null;

  const sourceLabel =
    kpis.source === 'heuristic+llm'
      ? 'heuristique + IA'
      : 'heuristique audio';

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className="font-display text-2xl tracking-wide text-white">
            KPIs d’écoute
          </h3>
          <p className="text-xs text-[color:var(--color-fog)]">
            INTERPRÉTATION · {sourceLabel} · {kpis.version}
          </p>
        </div>
      </div>
      <div className="space-y-3">
        {KPI_ROWS.map((row) => {
          const raw = kpis[row.key];
          const value = Math.round((raw ?? 0) * 100);
          return (
            <div key={row.key} className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-white">{row.label}</p>
                  <p className="text-[11px] text-[color:var(--color-fog)]">
                    {row.hint}
                  </p>
                </div>
                <p className="font-display text-3xl tabular-nums text-white">
                  {value}%
                </p>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-black/50">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[color:var(--color-bordeaux)] via-[color:var(--color-bordeaux-bright)] to-[color:var(--color-ember)] transition-[width] duration-700 ease-out"
                  style={{ width: `${Math.max(value, 2)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
      {kpis.rationale ? (
        <p className="rounded-xl border border-[color:var(--color-line)] bg-black/25 px-3 py-2 text-xs text-[color:var(--color-fog)]">
          {kpis.rationale}
        </p>
      ) : null}
    </div>
  );
}
