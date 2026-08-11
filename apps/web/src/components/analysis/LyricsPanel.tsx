interface LyricsPanelProps {
  fullText?: string | null;
  language?: string | null;
  model?: string | null;
  loading?: boolean;
  error?: string | null;
}

/**
 * Complete lyrics block (ASR full text) — separate from timed synced lines.
 * Orthography may be approximate; content aims to match what is heard.
 */
export function LyricsPanel({
  fullText,
  language,
  model,
  loading,
  error,
}: LyricsPanelProps) {
  const text = fullText?.trim() ?? '';

  return (
    <div className="space-y-4 rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-6">
      <div>
        <h2 className="font-display text-3xl tracking-wide">Paroles complètes</h2>
        <p className="mt-1 text-sm text-[color:var(--color-fog)]">
          Texte intégral tel qu’entendu (ASR) · orthographe approximative possible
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

      {!loading && !error && !text ? (
        <p className="text-[color:var(--color-fog)]">
          Aucune parole détectée. Relance une analyse après mise à jour du modèle
          Whisper si le morceau contient de la voix.
        </p>
      ) : null}

      {text ? (
        <pre className="max-h-[28rem] overflow-y-auto whitespace-pre-wrap rounded-xl border border-[color:var(--color-line)] bg-black/25 p-4 font-sans text-base leading-relaxed text-white">
          {text}
        </pre>
      ) : null}
    </div>
  );
}
