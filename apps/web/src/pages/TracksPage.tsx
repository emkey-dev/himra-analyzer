import { useMutation, useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { api } from '../lib/api';
import { Button } from '../components/ui/Button';

function formatDuration(seconds: number | null | undefined): string {
  if (seconds == null || Number.isNaN(seconds)) return '—';
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60)
    .toString()
    .padStart(2, '0');
  return `${mins}:${secs}`;
}

export function TracksPage() {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const { data, isLoading, error: loadError } = useQuery({
    queryKey: ['tracks'],
    queryFn: () => api.listTracks(),
  });

  const analyzeMutation = useMutation({
    mutationFn: (trackId: string) => api.createAnalysis(trackId),
    onSuccess: (analysis) => {
      if (analysis.reused && analysis.message) {
        setInfo(analysis.message);
      }
      navigate(`/app/analyses/${analysis.id}`);
    },
    onError: (err: unknown) => {
      setError(
        err instanceof Error ? err.message : 'Impossible de lancer l’analyse',
      );
    },
  });

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-5xl tracking-wide">Vos morceaux</h1>
          <p className="mt-2 text-[color:var(--color-fog)]">
            Importez un audio autorisé. Si la chanson est déjà dans le catalogue,
            les résultats s’ouvrent sans nouvelle analyse.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/app/catalogue">
            <Button variant="ghost">Catalogue</Button>
          </Link>
          <Link to="/app/upload">
            <Button>Importer un morceau</Button>
          </Link>
        </div>
      </div>

      {isLoading ? (
        <p className="text-[color:var(--color-fog)]">Chargement des morceaux…</p>
      ) : null}

      {loadError ? (
        <p className="text-[color:var(--color-ember)]">
          {loadError instanceof Error
            ? loadError.message
            : 'Impossible de charger les morceaux'}
        </p>
      ) : null}

      {error ? (
        <p className="text-[color:var(--color-ember)]">{error}</p>
      ) : null}
      {info ? <p className="text-sm text-emerald-300">{info}</p> : null}

      {data && data.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[color:var(--color-line)] p-8 text-[color:var(--color-fog)]">
          Aucun morceau pour l’instant. Importez un fichier Démo ou autorisé, ou
          parcourez le{' '}
          <Link to="/app/catalogue" className="text-white underline">
            catalogue
          </Link>
          .
        </div>
      ) : null}

      <ul className="space-y-3">
        {data?.map((track) => {
          const audio = track.audioFiles[0];
          const existingId = track.existingAnalysisId;
          return (
            <li
              key={track.id}
              className="rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] px-5 py-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-lg font-semibold text-white">{track.title}</p>
                  <p className="text-sm text-[color:var(--color-fog)]">
                    {track.artist.name} · {formatDuration(track.durationSeconds)} ·{' '}
                    {track.rightsStatus}
                  </p>
                  {audio ? (
                    <p className="mt-1 text-xs text-[color:var(--color-fog)]/70">
                      {audio.originalFilename} ·{' '}
                      {(audio.sizeBytes / 1024 / 1024).toFixed(2)} Mo
                    </p>
                  ) : null}
                  {existingId ? (
                    <p className="mt-2 text-xs text-emerald-300/90">
                      Déjà analysée — résultats disponibles dans le catalogue
                    </p>
                  ) : null}
                </div>
                {existingId ? (
                  <Link to={`/app/analyses/${existingId}`}>
                    <Button type="button">Voir les résultats</Button>
                  </Link>
                ) : (
                  <Button
                    type="button"
                    disabled={analyzeMutation.isPending}
                    onClick={() => {
                      setError(null);
                      setInfo(null);
                      analyzeMutation.mutate(track.id);
                    }}
                  >
                    {analyzeMutation.isPending ? 'Lancement…' : 'Analyser'}
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
