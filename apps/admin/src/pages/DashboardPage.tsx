import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';

function KpiTile({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <div className="rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-5">
      <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--color-fog)]">
        {label}
      </p>
      <p className="mt-3 font-display text-5xl tracking-wide text-white">
        {value}
      </p>
      {hint ? (
        <p className="mt-2 text-xs text-[color:var(--color-fog)]">{hint}</p>
      ) : null}
    </div>
  );
}

export function DashboardPage() {
  const metricsQuery = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: () => api.getAdminDashboard(),
    refetchInterval: 30_000,
  });

  const data = metricsQuery.data;
  const kpis = data?.kpis;
  const statusEntries = Object.entries(data?.byStatus ?? {}).sort(
    (a, b) => b[1] - a[1],
  );
  const maxStatus = Math.max(1, ...statusEntries.map(([, count]) => count));

  return (
    <section className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-[color:var(--color-ember)]">
            Console admin
          </p>
          <h1 className="mt-2 font-display text-5xl tracking-wide text-white md:text-6xl">
            Tableau de bord
          </h1>
          <p className="mt-2 text-sm text-[color:var(--color-fog)]">
            Vue ops temps réel sur utilisateurs, analyses et lexique.
          </p>
        </div>
        <div className="flex flex-col items-end gap-2 text-sm">
          <Link
            to="/nouchi"
            className="text-[color:var(--color-fog)] underline hover:text-white"
          >
            Gérer le lexique Nouchi →
          </Link>
          <Link
            to="/corrections"
            className="text-[color:var(--color-fog)] underline hover:text-white"
          >
            Modérer les corrections →
          </Link>
        </div>
      </div>

      {metricsQuery.isLoading ? (
        <p className="text-[color:var(--color-fog)]">Chargement des KPI…</p>
      ) : null}
      {metricsQuery.error ? (
        <p className="text-[color:var(--color-ember)]">
          {metricsQuery.error instanceof Error
            ? metricsQuery.error.message
            : 'Impossible de charger les métriques'}
        </p>
      ) : null}

      {kpis ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiTile
              label="Utilisateurs"
              value={kpis.usersTotal}
              hint={`+${kpis.usersNew7d} / 7j`}
            />
            <KpiTile label="Morceaux" value={kpis.tracksTotal} />
            <KpiTile
              label="Analyses"
              value={kpis.analysesTotal}
              hint={`${kpis.analysesActive} en cours`}
            />
            <KpiTile
              label="Taux de réussite"
              value={`${kpis.completionRate}%`}
              hint={`${kpis.analysesCompleted24h} terminées / 24h`}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-5">
              <h2 className="font-display text-3xl tracking-wide text-white">
                Statuts pipeline
              </h2>
              <ul className="mt-5 space-y-3">
                {statusEntries.map(([status, count]) => (
                  <li key={status}>
                    <div className="mb-1 flex justify-between text-xs text-[color:var(--color-fog)]">
                      <span>{status}</span>
                      <span>{count}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-black/40">
                      <div
                        className="h-full rounded-full bg-[color:var(--color-bordeaux-bright)]"
                        style={{ width: `${(count / maxStatus) * 100}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-5">
              <h2 className="font-display text-3xl tracking-wide text-white">
                Nouchi & qualité
              </h2>
              <div className="mt-5 grid grid-cols-2 gap-4">
                <KpiTile label="Lexique actif" value={kpis.nouchiTerms} />
                <KpiTile label="Détections" value={kpis.nouchiDetections} />
                <KpiTile
                  label="Terminées 7j"
                  value={kpis.analysesCompleted7d}
                />
                <KpiTile label="Échecs" value={kpis.analysesFailed} />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-5">
            <h2 className="font-display text-3xl tracking-wide text-white">
              Analyses récentes
            </h2>
            <ul className="mt-4 divide-y divide-[color:var(--color-line)]">
              {(data?.recentAnalyses ?? []).map((row) => (
                <li
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                >
                  <div>
                    <p className="text-white">{row.trackTitle}</p>
                    <p className="text-xs text-[color:var(--color-fog)]">
                      {row.requestedBy}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-white">{row.status}</p>
                    <p className="text-xs text-[color:var(--color-fog)]">
                      {row.progress}%
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </>
      ) : null}
    </section>
  );
}
