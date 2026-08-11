import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { RightsStatus } from '../lib/types';
import { api } from '../lib/api';
import { Button } from '../components/ui/Button';
import { Field } from '../components/ui/Field';

const RIGHTS_OPTIONS: { value: RightsStatus; label: string }[] = [
  { value: 'USER_OWNED', label: 'Propriété utilisateur' },
  { value: 'LICENSED', label: 'Licence' },
  { value: 'AUTHORIZED', label: 'Autorisé' },
  { value: 'DEMO', label: 'Démo' },
  { value: 'UNKNOWN', label: 'Inconnu' },
];

export function UploadPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [artistName, setArtistName] = useState('');
  const [rightsStatus, setRightsStatus] = useState<RightsStatus>('DEMO');
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<'idle' | 'upload' | 'analyze'>('idle');

  const mutation = useMutation({
    mutationFn: async () => {
      if (!file) {
        throw new Error('Sélectionnez un fichier audio');
      }
      setPhase('upload');
      const form = new FormData();
      form.append('file', file);
      if (title.trim()) form.append('title', title.trim());
      if (artistName.trim()) form.append('artistName', artistName.trim());
      form.append('rightsStatus', rightsStatus);

      const uploaded = await api.uploadTrack(form);

      if (uploaded.duplicate && uploaded.analysis?.id) {
        return { analysisId: uploaded.analysis.id, reused: true as const };
      }

      setPhase('analyze');
      const analysis = await api.createAnalysis(uploaded.track.id);
      return {
        analysisId: analysis.id,
        reused: Boolean(analysis.reused),
      };
    },
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ['tracks'] });
      await queryClient.invalidateQueries({ queryKey: ['catalog'] });
      navigate(`/app/analyses/${result.analysisId}`);
    },
    onError: (err: unknown) => {
      setPhase('idle');
      setError(err instanceof Error ? err.message : 'Échec de l’import');
    },
  });

  const pendingLabel =
    phase === 'analyze'
      ? 'Lancement de l’analyse…'
      : phase === 'upload'
        ? 'Vérification de l’empreinte…'
        : 'Importer et analyser';

  return (
    <section className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-5xl tracking-wide">
          Importer un morceau
        </h1>
        <p className="mt-2 text-[color:var(--color-fog)]">
          N’importez que des fichiers que vous êtes autorisé à utiliser. Formats :
          MP3, WAV, M4A, FLAC, OGG. L’analyse démarre automatiquement après
          l’import (sauf si la chanson est déjà dans le catalogue).
        </p>
      </div>

      <form
        className="space-y-4 rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-6"
        onSubmit={(event) => {
          event.preventDefault();
          setError(null);
          mutation.mutate();
        }}
      >
        <label className="block space-y-2 text-sm">
          <span className="text-[color:var(--color-fog)]">Fichier audio</span>
          <input
            type="file"
            accept=".mp3,.wav,.m4a,.flac,.ogg,audio/*"
            className="block w-full text-sm text-[color:var(--color-fog)] file:mr-4 file:rounded-full file:border-0 file:bg-[color:var(--color-bordeaux)] file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white"
            onChange={(event) => {
              setFile(event.target.files?.[0] ?? null);
            }}
          />
        </label>

        <Field
          label="Titre (optionnel)"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Titre du morceau"
        />
        <Field
          label="Artiste"
          value={artistName}
          onChange={(event) => setArtistName(event.target.value)}
        />

        <label className="block space-y-2 text-sm">
          <span className="text-[color:var(--color-fog)]">Statut des droits</span>
          <select
            value={rightsStatus}
            onChange={(event) =>
              setRightsStatus(event.target.value as RightsStatus)
            }
            className="w-full rounded-xl border border-[color:var(--color-line)] bg-[color:var(--color-panel-elevated)] px-3 py-2.5 text-white outline-none focus:border-[color:var(--color-bordeaux-bright)]"
          >
            {RIGHTS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <p className="rounded-xl border border-[color:var(--color-line)] bg-black/30 px-3 py-2 text-xs text-[color:var(--color-fog)]">
          Les morceaux marqués <strong>Inconnu</strong> ne doivent pas être
          rendus publics. Préférez Démo / Autorisé / Licence / Propriété.
        </p>

        {error ? (
          <p className="text-sm text-[color:var(--color-ember)]">{error}</p>
        ) : null}

        <Button
          type="submit"
          disabled={mutation.isPending || !file}
          className="w-full"
        >
          {mutation.isPending ? pendingLabel : 'Importer et analyser'}
        </Button>
      </form>
    </section>
  );
}
