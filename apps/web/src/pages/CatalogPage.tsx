import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuthStore } from '../lib/auth-store';
import { Button } from '../components/ui/Button';

function formatDuration(seconds: number | null | undefined): string {
  if (seconds == null || Number.isNaN(seconds)) return '—';
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60)
    .toString()
    .padStart(2, '0');
  return `${mins}:${secs}`;
}

export function CatalogPage() {
  const isAuthed = Boolean(useAuthStore((state) => state.tokens?.accessToken));
  const { data, isLoading, error } = useQuery({
    queryKey: ['catalog', isAuthed ? 'auth' : 'public'],
    queryFn: () =>
      isAuthed ? api.listCatalog() : api.listPublicCatalog(),
  });

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-5xl tracking-wide">Catalogue</h1>
          <p className="mt-2 max-w-2xl text-[color:var(--color-fog)]">
            Chansons déjà analysées, accessibles à tous. Les paroles et la
            lecture synchronisée nécessitent une connexion.
          </p>
        </div>
        {isAuthed ? (
          <Link to="/app/upload">
            <Button variant="ghost">Importer un nouveau morceau</Button>
          </Link>
        ) : (
          <Link to="/login?next=/catalogue">
            <Button>Se connecter</Button>
          </Link>
        )}
      </div>

      {isLoading ? (
        <p className="text-[color:var(--color-fog)]">Chargement du catalogue…</p>
      ) : null}
      {error ? (
        <p className="text-[color:var(--color-ember)]">
          {error instanceof Error
            ? error.message
            : 'Impossible de charger le catalogue'}
        </p>
      ) : null}

      {data && data.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[color:var(--color-line)] p-8 text-[color:var(--color-fog)]">
          Aucune analyse terminée pour l’instant.
        </div>
      ) : null}

      <ul className="space-y-3">
        {data?.map((entry) => (
          <li
            key={entry.id}
            className="rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] px-5 py-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-lg font-semibold text-white">
                  {entry.track.title}
                </p>
                <p className="text-sm text-[color:var(--color-fog)]">
                  {entry.track.artist.name} ·{' '}
                  {formatDuration(entry.track.durationSeconds)}
                  {entry.completedAt
                    ? ` · analysée le ${new Date(entry.completedAt).toLocaleDateString('fr-FR')}`
                    : ''}
                </p>
              </div>
              <Link
                to={
                  isAuthed
                    ? `/app/analyses/${entry.id}`
                    : `/analyses/${entry.id}`
                }
              >
                <Button type="button">
                  {isAuthed ? 'Voir les résultats' : 'Aperçu'}
                </Button>
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
