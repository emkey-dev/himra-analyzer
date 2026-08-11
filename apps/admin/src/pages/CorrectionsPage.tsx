import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, type CorrectionRow } from '../lib/api';
import { Button } from '../components/ui/Button';

function statusLabel(status: CorrectionRow['status']) {
  if (status === 'PENDING') return 'En attente';
  if (status === 'APPROVED') return 'Approuvée';
  return 'Rejetée';
}

export function CorrectionsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>(
    'PENDING',
  );
  const [note, setNote] = useState('');

  const listQuery = useQuery({
    queryKey: ['admin-corrections', filter],
    queryFn: () =>
      api.listCorrections(filter === 'ALL' ? undefined : filter),
  });

  const detailQuery = useQuery({
    queryKey: ['admin-correction', id],
    queryFn: () => api.getCorrection(id!),
    enabled: Boolean(id),
  });

  const reviewMutation = useMutation({
    mutationFn: (input: {
      status: 'APPROVED' | 'REJECTED';
    }) =>
      api.reviewCorrection(id!, {
        status: input.status,
        reviewNote: note.trim() || null,
      }),
    onSuccess: async () => {
      setNote('');
      await queryClient.invalidateQueries({ queryKey: ['admin-corrections'] });
      await queryClient.invalidateQueries({ queryKey: ['admin-correction', id] });
    },
  });

  const selected = detailQuery.data;

  return (
    <section className="space-y-6">
      <div>
        <p className="text-xs uppercase tracking-[0.25em] text-[color:var(--color-ember)]">
          Modération
        </p>
        <h1 className="mt-2 font-display text-5xl tracking-wide text-white">
          Corrections de paroles
        </h1>
        <p className="mt-2 text-sm text-[color:var(--color-fog)]">
          Historique des soumissions utilisateurs avec diff ligne à ligne.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {(['PENDING', 'APPROVED', 'REJECTED', 'ALL'] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            className={`rounded-full border px-3 py-1.5 text-sm ${
              filter === value
                ? 'border-[color:var(--color-bordeaux-bright)] text-white'
                : 'border-[color:var(--color-line)] text-[color:var(--color-fog)]'
            }`}
          >
            {value === 'ALL'
              ? 'Toutes'
              : value === 'PENDING'
                ? 'En attente'
                : value === 'APPROVED'
                  ? 'Approuvées'
                  : 'Rejetées'}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <ul className="space-y-2">
          {listQuery.isLoading ? (
            <p className="text-[color:var(--color-fog)]">Chargement…</p>
          ) : null}
          {(listQuery.data ?? []).map((row) => (
            <li key={row.id}>
              <button
                type="button"
                onClick={() => navigate(`/corrections/${row.id}`)}
                className={`w-full rounded-2xl border px-4 py-3 text-left ${
                  id === row.id
                    ? 'border-[color:var(--color-bordeaux-bright)] bg-[color:var(--color-panel)]'
                    : 'border-[color:var(--color-line)] bg-black/20 hover:border-white/30'
                }`}
              >
                <p className="font-medium text-white">{row.track.title}</p>
                <p className="text-xs text-[color:var(--color-fog)]">
                  {row.submittedBy.displayName ?? row.submittedBy.email} ·{' '}
                  {statusLabel(row.status)} ·{' '}
                  {new Date(row.createdAt).toLocaleString('fr-FR')}
                </p>
              </button>
            </li>
          ))}
          {!listQuery.isLoading && (listQuery.data?.length ?? 0) === 0 ? (
            <p className="text-[color:var(--color-fog)]">Aucune correction.</p>
          ) : null}
        </ul>

        <div className="rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-5">
          {!id ? (
            <p className="text-[color:var(--color-fog)]">
              Sélectionnez une soumission pour voir le diff.
            </p>
          ) : detailQuery.isLoading ? (
            <p className="text-[color:var(--color-fog)]">Chargement du détail…</p>
          ) : selected ? (
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-3xl tracking-wide text-white">
                  {selected.track.title}
                </h2>
                <p className="text-sm text-[color:var(--color-fog)]">
                  Statut : {statusLabel(selected.status)}
                </p>
              </div>

              <div className="max-h-[28rem] space-y-1 overflow-y-auto rounded-xl border border-[color:var(--color-line)] bg-black/30 p-3 font-mono text-sm">
                {(selected.diff ?? []).map((line, index) => (
                  <div
                    key={`${index}-${line.type}`}
                    className={
                      line.type === 'added'
                        ? 'bg-emerald-500/15 text-emerald-200'
                        : line.type === 'removed'
                          ? 'bg-rose-500/15 text-rose-200'
                          : 'text-[color:var(--color-fog)]'
                    }
                  >
                    <span className="mr-2 opacity-60">
                      {line.type === 'added'
                        ? '+'
                        : line.type === 'removed'
                          ? '−'
                          : ' '}
                    </span>
                    {line.text || ' '}
                  </div>
                ))}
              </div>

              {selected.status === 'PENDING' ? (
                <div className="space-y-3">
                  <label className="block space-y-2 text-sm">
                    <span className="text-[color:var(--color-fog)]">
                      Note de revue (optionnel)
                    </span>
                    <textarea
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                      rows={3}
                      className="w-full rounded-xl border border-[color:var(--color-line)] bg-black/30 px-3 py-2 text-white outline-none"
                    />
                  </label>
                  <div className="flex flex-wrap gap-3">
                    <Button
                      type="button"
                      disabled={reviewMutation.isPending}
                      onClick={() => reviewMutation.mutate({ status: 'APPROVED' })}
                    >
                      Approuver
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={reviewMutation.isPending}
                      onClick={() => reviewMutation.mutate({ status: 'REJECTED' })}
                    >
                      Rejeter
                    </Button>
                  </div>
                  {reviewMutation.error ? (
                    <p className="text-sm text-[color:var(--color-ember)]">
                      {reviewMutation.error instanceof Error
                        ? reviewMutation.error.message
                        : 'Échec de la revue'}
                    </p>
                  ) : null}
                </div>
              ) : (
                <p className="text-sm text-[color:var(--color-fog)]">
                  Revue par{' '}
                  {selected.reviewedBy?.displayName ??
                    selected.reviewedBy?.email ??
                    '—'}
                  {selected.reviewNote ? ` — ${selected.reviewNote}` : ''}
                </p>
              )}

              <Link
                to="/corrections"
                className="text-sm text-[color:var(--color-fog)] underline hover:text-white"
              >
                ← Retour à la liste
              </Link>
            </div>
          ) : (
            <p className="text-[color:var(--color-ember)]">Correction introuvable</p>
          )}
        </div>
      </div>
    </section>
  );
}
