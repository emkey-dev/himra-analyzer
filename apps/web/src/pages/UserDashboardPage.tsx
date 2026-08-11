import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Button } from '../components/ui/Button';
import { api } from '../lib/api';
import { useAuthStore } from '../lib/auth-store';

export function UserDashboardPage() {
  const user = useAuthStore((state) => state.user);
  const tracksQuery = useQuery({
    queryKey: ['tracks'],
    queryFn: () => api.listTracks(),
  });

  const trackCount = tracksQuery.data?.length ?? 0;

  return (
    <section className="space-y-10">
      <div className="space-y-3">
        <p className="text-xs uppercase tracking-[0.25em] text-[color:var(--color-ember)]">
          Espace utilisateur
        </p>
        <h1 className="font-display text-6xl tracking-wide text-white md:text-7xl">
          Salut {user?.displayName?.split(' ')[0] ?? 'là'}
        </h1>
        <p className="max-w-2xl text-[color:var(--color-fog)]">
          Importez un titre autorisé, lancez une analyse, lisez les paroles, le
          flow et l’insight — puis posez vos questions à Ask AI.
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <Link to="/app/catalogue">
          <Button>Catalogue</Button>
        </Link>
        <Link to="/app/upload">
          <Button variant="ghost">Importer un morceau</Button>
        </Link>
        <Link to="/app/tracks">
          <Button variant="ghost">Mes morceaux</Button>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-5">
          <p className="text-xs text-[color:var(--color-fog)]">Morceaux</p>
          <p className="mt-2 font-display text-5xl text-white">{trackCount}</p>
        </div>
        <div className="rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-5">
          <p className="text-xs text-[color:var(--color-fog)]">Intention</p>
          <p className="mt-2 text-xl text-white">
            {user?.onboardingIntent ?? '—'}
          </p>
        </div>
        <div className="rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-5">
          <p className="text-xs text-[color:var(--color-fog)]">Focus</p>
          <p className="mt-2 text-xl text-white">
            {user?.onboardingFocus ?? '—'}
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <h2 className="font-display text-3xl tracking-wide text-white">
          Récents
        </h2>
        {tracksQuery.isLoading ? (
          <p className="text-[color:var(--color-fog)]">Chargement…</p>
        ) : null}
        {(tracksQuery.data ?? []).slice(0, 5).map((track) => (
          <Link
            key={track.id}
            to="/app/tracks"
            className="flex items-center justify-between rounded-xl border border-[color:var(--color-line)] bg-black/20 px-4 py-3 hover:border-[color:var(--color-bordeaux)]"
          >
            <div>
              <p className="text-white">{track.title}</p>
              <p className="text-xs text-[color:var(--color-fog)]">
                {track.artist.name}
              </p>
            </div>
            <span className="text-xs uppercase tracking-wide text-[color:var(--color-fog)]">
              {track.rightsStatus}
            </span>
          </Link>
        ))}
        {!tracksQuery.isLoading && trackCount === 0 ? (
          <p className="text-[color:var(--color-fog)]">
            Aucun track encore — commence par un upload autorisé.
          </p>
        ) : null}
      </div>
    </section>
  );
}
