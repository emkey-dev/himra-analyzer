import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { RightsStatus } from '../lib/types';
import { api } from '../lib/api';
import { Button } from '../components/ui/Button';
import { Field } from '../components/ui/Field';

const RIGHTS_OPTIONS: RightsStatus[] = [
  'USER_OWNED',
  'LICENSED',
  'AUTHORIZED',
  'DEMO',
  'UNKNOWN',
];

export function UploadPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [artistName, setArtistName] = useState('HIMRA');
  const [rightsStatus, setRightsStatus] = useState<RightsStatus>('DEMO');
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!file) {
        throw new Error('Select an audio file');
      }
      const form = new FormData();
      form.append('file', file);
      if (title.trim()) form.append('title', title.trim());
      if (artistName.trim()) form.append('artistName', artistName.trim());
      form.append('rightsStatus', rightsStatus);
      return api.uploadTrack(form);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['tracks'] });
      navigate('/tracks');
    },
    onError: (err: unknown) => {
      setError(err instanceof Error ? err.message : 'Upload failed');
    },
  });

  return (
    <section className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-5xl tracking-wide">Upload a track</h1>
        <p className="mt-2 text-[color:var(--color-fog)]">
          Only upload audio you are legally authorized to use. Formats: MP3,
          WAV, M4A, FLAC, OGG.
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
          <span className="text-[color:var(--color-fog)]">Audio file</span>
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
          label="Title (optional)"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Track title"
        />
        <Field
          label="Artist name"
          value={artistName}
          onChange={(event) => setArtistName(event.target.value)}
        />

        <label className="block space-y-2 text-sm">
          <span className="text-[color:var(--color-fog)]">Rights status</span>
          <select
            value={rightsStatus}
            onChange={(event) =>
              setRightsStatus(event.target.value as RightsStatus)
            }
            className="w-full rounded-xl border border-[color:var(--color-line)] bg-[color:var(--color-panel-elevated)] px-3 py-2.5 text-white outline-none focus:border-[color:var(--color-bordeaux-bright)]"
          >
            {RIGHTS_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>

        <p className="rounded-xl border border-[color:var(--color-line)] bg-black/30 px-3 py-2 text-xs text-[color:var(--color-fog)]">
          Tracks marked <strong>UNKNOWN</strong> must not be made publicly
          accessible. Prefer DEMO / AUTHORIZED / LICENSED / USER_OWNED.
        </p>

        {error ? (
          <p className="text-sm text-[color:var(--color-ember)]">{error}</p>
        ) : null}

        <Button type="submit" disabled={mutation.isPending || !file} className="w-full">
          {mutation.isPending ? 'Uploading…' : 'Upload track'}
        </Button>
      </form>
    </section>
  );
}
