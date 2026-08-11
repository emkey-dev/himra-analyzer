import { formatLyricsFullText } from '../../lib/lyrics-lines';

interface LyricsPanelProps {
  fullText?: string | null;
  language?: string | null;
  model?: string | null;
  loading?: boolean;
  error?: string | null;
}

/**
 * Paroles complètes — une phrase / ligne, séparées du sync timed.
 */
export function LyricsPanel({
  fullText,
  language,
  model,
  loading,
  error,
}: LyricsPanelProps) {
  const lines = formatLyricsFullText(fullText ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <div className="space-y-4 rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-6">
      <div>
        <h2 className="font-display text-3xl tracking-wide">Paroles complètes</h2>
        <p className="mt-1 text-sm text-[color:var(--color-fog)]">
          Une phrase par ligne · orthographe approximative possible
          {language ? ` · ${language}` : ''}
          {model ? ` · ${model}` : ''}
        </p>
      </div>

      {loading ? (
        <p className="text-[color:var(--color-fog)]">Chargement des paroles…</p>
      ) : null}
      {error ? (
        <p className="text-[color:var(--color-ember)]">{error}</p>
      ) : null}

      {!loading && !error && lines.length === 0 ? (
        <p className="text-[color:var(--color-fog)]">
          Aucune parole détectée. Relancez une analyse si le morceau contient de
          la voix.
        </p>
      ) : null}

      {lines.length > 0 ? (
        <div className="max-h-[28rem] space-y-2 overflow-y-auto rounded-xl border border-[color:var(--color-line)] bg-black/25 p-4">
          {lines.map((line, index) => (
            <p key={`${index}-${line.slice(0, 24)}`} className="text-base leading-relaxed text-white">
              {line}
            </p>
          ))}
        </div>
      ) : null}
    </div>
  );
}
