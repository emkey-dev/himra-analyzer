import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function applyGlobalReplace(text: string, from: string, to: string): string {
  const trimmed = from.trim();
  if (!trimmed) return text;
  if (/\s/.test(trimmed)) {
    return text.replace(new RegExp(escapeRegExp(trimmed), 'gi'), to);
  }
  return text.replace(
    new RegExp(`(?<![\\p{L}\\p{N}_])${escapeRegExp(trimmed)}(?![\\p{L}\\p{N}_])`, 'giu'),
    to,
  );
}

export function CorrectionPanel({
  analysisId,
  fullText,
  enabled,
}: {
  analysisId: string;
  fullText?: string | null;
  enabled: boolean;
}) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState(fullText ?? '');
  const [findFrom, setFindFrom] = useState('');
  const [findTo, setFindTo] = useState('');
  const [glossFr, setGlossFr] = useState('');
  const [replacements, setReplacements] = useState<
    Array<{ from: string; to: string; glossFr?: string | null }>
  >([]);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setDraft(fullText ?? '');
    setReplacements([]);
  }, [fullText]);

  const historyQuery = useQuery({
    queryKey: ['corrections', analysisId],
    queryFn: () => api.listCorrections(analysisId),
    enabled,
  });

  const submitMutation = useMutation({
    mutationFn: () =>
      api.submitCorrection(analysisId, {
        proposedFullText: draft,
        replacements,
      }),
    onSuccess: async () => {
      setMessage('Correction soumise — en attente de validation admin.');
      setReplacements([]);
      await queryClient.invalidateQueries({
        queryKey: ['corrections', analysisId],
      });
    },
    onError: (err) => {
      setMessage(
        err instanceof Error ? err.message : 'Soumission impossible',
      );
    },
  });

  if (!enabled) {
    return null;
  }

  return (
    <div className="space-y-4 rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-6">
      <div>
        <h2 className="font-display text-3xl tracking-wide">
          Corriger les paroles
        </h2>
        <p className="mt-1 text-sm text-[color:var(--color-fog)]">
          Remplacez un mot ou une expression partout dans le texte, puis
          soumettez. Un admin validera — les timings, le flow et le Nouchi seront
          mis à jour.
        </p>
      </div>

      <div className="space-y-3 rounded-xl border border-[color:var(--color-line)] bg-black/20 p-4">
        <p className="text-sm font-medium text-white">
          Remplacer partout dans le texte
        </p>
        <div className="grid gap-3 md:grid-cols-2">
          <Field
            label="Mot / expression à corriger"
            value={findFrom}
            onChange={(event) => setFindFrom(event.target.value)}
            placeholder="ex. go"
          />
          <Field
            label="Remplacement"
            value={findTo}
            onChange={(event) => setFindTo(event.target.value)}
            placeholder="ex. goh"
          />
        </div>
        <Field
          label="Signification Nouchi (optionnel)"
          value={glossFr}
          onChange={(event) => setGlossFr(event.target.value)}
          placeholder="ex. partir / s’en aller"
        />
        <Button
          type="button"
          variant="ghost"
          disabled={!findFrom.trim() || !findTo.trim()}
          onClick={() => {
            const from = findFrom.trim();
            const to = findTo.trim();
            const nextDraft = applyGlobalReplace(draft, from, to);
            setDraft(nextDraft);
            setReplacements((prev) => {
              const without = prev.filter(
                (item) => item.from.toLowerCase() !== from.toLowerCase(),
              );
              return [
                ...without,
                {
                  from,
                  to,
                  glossFr: glossFr.trim() || null,
                },
              ];
            });
            setMessage(
              `« ${from} » remplacé par « ${to} » dans tout le texte.`,
            );
            setFindFrom('');
            setFindTo('');
            setGlossFr('');
          }}
        >
          Remplacer partout
        </Button>
        {replacements.length > 0 ? (
          <ul className="space-y-1 text-xs text-[color:var(--color-fog)]">
            {replacements.map((item) => (
              <li key={`${item.from}-${item.to}`}>
                {item.from} → {item.to}
                {item.glossFr ? ` · ${item.glossFr}` : ''}
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <textarea
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        rows={12}
        className="w-full rounded-xl border border-[color:var(--color-line)] bg-black/25 px-4 py-3 text-base leading-relaxed text-white outline-none focus:border-[color:var(--color-bordeaux-bright)]"
      />

      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          disabled={
            submitMutation.isPending ||
            !draft.trim() ||
            draft.trim() === (fullText ?? '').trim()
          }
          onClick={() => {
            setMessage(null);
            submitMutation.mutate();
          }}
        >
          {submitMutation.isPending ? 'Envoi…' : 'Soumettre la correction'}
        </Button>
        {message ? (
          <p className="text-sm text-[color:var(--color-fog)]">{message}</p>
        ) : null}
      </div>

      <div className="space-y-2">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-[color:var(--color-fog)]">
          Historique de vos soumissions
        </h3>
        {(historyQuery.data ?? []).length === 0 ? (
          <p className="text-sm text-[color:var(--color-fog)]">
            Aucune correction pour ce morceau.
          </p>
        ) : (
          <ul className="space-y-2">
            {(historyQuery.data ?? []).map((row) => (
              <li
                key={row.id}
                className="rounded-xl border border-[color:var(--color-line)] bg-black/20 px-3 py-2 text-sm"
              >
                <p className="text-white">
                  {row.status === 'PENDING'
                    ? 'En attente'
                    : row.status === 'APPROVED'
                      ? 'Approuvée'
                      : 'Rejetée'}{' '}
                  · {new Date(row.createdAt).toLocaleString('fr-FR')}
                </p>
                {row.reviewNote ? (
                  <p className="text-[color:var(--color-fog)]">
                    Note : {row.reviewNote}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
