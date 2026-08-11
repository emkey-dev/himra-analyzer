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
  const { data, isLoading, error: loadError } = useQuery({
    queryKey: ['tracks'],
    queryFn: () => api.listTracks(),
  });

  const analyzeMutation = useMutation({
    mutationFn: (trackId: string) => api.createAnalysis(trackId),
    onSuccess: (analysis) => {
      navigate(`/analyses/${analysis.id}`);
    },
    onError: (err: unknown) => {
      setError(err instanceof Error ? err.message : 'Failed to start analysis');
    },
  });

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-5xl tracking-wide">Your tracks</h1>
          <p className="mt-2 text-[color:var(--color-fog)]">
            Upload authorized audio, then launch transcription analysis.
          </p>
        </div>
        <Link to="/upload">
          <Button>Upload a track</Button>
        </Link>
      </div>

      {isLoading ? (
        <p className="text-[color:var(--color-fog)]">Loading tracks…</p>
      ) : null}

      {loadError ? (
        <p className="text-[color:var(--color-ember)]">
          {loadError instanceof Error ? loadError.message : 'Failed to load tracks'}
        </p>
      ) : null}

      {error ? (
        <p className="text-[color:var(--color-ember)]">{error}</p>
      ) : null}

      {data && data.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[color:var(--color-line)] p-8 text-[color:var(--color-fog)]">
          No tracks yet. Upload a DEMO or authorized file to continue.
        </div>
      ) : null}

      <ul className="space-y-3">
        {data?.map((track) => {
          const audio = track.audioFiles[0];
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
                      {(audio.sizeBytes / 1024 / 1024).toFixed(2)} MB
                    </p>
                  ) : null}
                </div>
                <Button
                  type="button"
                  disabled={analyzeMutation.isPending}
                  onClick={() => {
                    setError(null);
                    analyzeMutation.mutate(track.id);
                  }}
                >
                  {analyzeMutation.isPending ? 'Starting…' : 'Analyze'}
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
