import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { api } from '../lib/api';
import type { NouchiLexiconEntry } from '../lib/types';
import { Button } from '../components/ui/Button';
import { Field } from '../components/ui/Field';

const emptyForm = {
  term: '',
  aliases: '',
  glossFr: '',
  category: '',
  kind: 'DETECTED' as 'DETECTED' | 'POTENTIAL' | 'UNKNOWN',
};

export function AdminLexiconPage() {
  const queryClient = useQueryClient();
  const [q, setQ] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState<string | null>(null);

  const lexiconQuery = useQuery({
    queryKey: ['admin-nouchi-lexicon', q],
    queryFn: () => api.listNouchiLexicon({ q: q || undefined }),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      api.createNouchiLexicon({
        term: form.term.trim(),
        aliases: form.aliases
          .split(',')
          .map((value) => value.trim())
          .filter(Boolean),
        glossFr: form.glossFr.trim() || null,
        category: form.category.trim() || null,
        kind: form.kind,
      }),
    onSuccess: async () => {
      setForm(emptyForm);
      setError(null);
      await queryClient.invalidateQueries({ queryKey: ['admin-nouchi-lexicon'] });
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : 'Create failed');
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (entry: NouchiLexiconEntry) =>
      entry.active
        ? api.deactivateNouchiLexicon(entry.id)
        : api.updateNouchiLexicon(entry.id, { active: true }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-nouchi-lexicon'] });
    },
  });

  const entries = useMemo(() => lexiconQuery.data ?? [], [lexiconQuery.data]);

  return (
    <section className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="font-display text-5xl tracking-wide">Admin · Nouchi</h1>
        <p className="mt-2 text-[color:var(--color-fog)]">
          Manage the starter lexicon used by rule-based detection.
        </p>
      </div>

      <div className="rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-6 space-y-4">
        <h2 className="font-display text-3xl tracking-wide">Add term</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <Field
            label="Term"
            value={form.term}
            onChange={(event) =>
              setForm((state) => ({ ...state, term: event.target.value }))
            }
          />
          <Field
            label="Aliases (comma-separated)"
            value={form.aliases}
            onChange={(event) =>
              setForm((state) => ({ ...state, aliases: event.target.value }))
            }
          />
          <Field
            label="Gloss (FR)"
            value={form.glossFr}
            onChange={(event) =>
              setForm((state) => ({ ...state, glossFr: event.target.value }))
            }
          />
          <Field
            label="Category"
            value={form.category}
            onChange={(event) =>
              setForm((state) => ({ ...state, category: event.target.value }))
            }
          />
        </div>
        <label className="block space-y-2 text-sm">
          <span className="text-[color:var(--color-fog)]">Kind</span>
          <select
            className="w-full rounded-xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] px-3 py-2.5 text-white"
            value={form.kind}
            onChange={(event) =>
              setForm((state) => ({
                ...state,
                kind: event.target.value as typeof form.kind,
              }))
            }
          >
            <option value="DETECTED">DETECTED</option>
            <option value="POTENTIAL">POTENTIAL</option>
            <option value="UNKNOWN">UNKNOWN</option>
          </select>
        </label>
        {error ? (
          <p className="text-sm text-[color:var(--color-ember)]">{error}</p>
        ) : null}
        <Button
          type="button"
          disabled={!form.term.trim() || createMutation.isPending}
          onClick={() => createMutation.mutate()}
        >
          {createMutation.isPending ? 'Saving…' : 'Add to lexicon'}
        </Button>
      </div>

      <div className="space-y-3">
        <Field
          label="Search"
          value={q}
          placeholder="go, drap, greeting…"
          onChange={(event) => setQ(event.target.value)}
        />
        {lexiconQuery.isLoading ? (
          <p className="text-[color:var(--color-fog)]">Loading lexicon…</p>
        ) : null}
        {lexiconQuery.error ? (
          <p className="text-[color:var(--color-ember)]">
            {lexiconQuery.error instanceof Error
              ? lexiconQuery.error.message
              : 'Failed to load lexicon'}
          </p>
        ) : null}
        <ul className="space-y-2">
          {entries.map((entry) => (
            <li
              key={entry.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] px-4 py-3"
            >
              <div>
                <p className="font-medium text-white">
                  {entry.term}
                  <span className="ml-2 text-xs uppercase tracking-wide text-[color:var(--color-fog)]">
                    {entry.kind}
                    {!entry.active ? ' · inactive' : ''}
                  </span>
                </p>
                <p className="text-sm text-[color:var(--color-fog)]">
                  {entry.glossFr ?? '—'}
                  {entry.aliases.length > 0
                    ? ` · aliases: ${entry.aliases.join(', ')}`
                    : ''}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                disabled={toggleMutation.isPending}
                onClick={() => toggleMutation.mutate(entry)}
              >
                {entry.active ? 'Deactivate' : 'Activate'}
              </Button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
