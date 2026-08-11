import { useEffect, useState } from 'react';
import type { AnalysisStatus } from '../../lib/types';

const STEPS: { key: string; label: string; match: AnalysisStatus[] }[] = [
  {
    key: 'queue',
    label: 'Mise en file',
    match: ['QUEUED'],
  },
  {
    key: 'prep',
    label: 'Préparation audio',
    match: ['PREPROCESSING'],
  },
  {
    key: 'asr',
    label: 'Transcription des paroles',
    match: ['TRANSCRIBING'],
  },
  {
    key: 'audio',
    label: 'Signature musicale (BPM, énergie)',
    match: ['AUDIO_ANALYZING'],
  },
  {
    key: 'lang',
    label: 'Nouchi & langues',
    match: ['LANGUAGE_ANALYZING'],
  },
  {
    key: 'structure',
    label: 'Structure & flow',
    match: ['LYRICAL_ANALYZING', 'FLOW_ANALYZING'],
  },
  {
    key: 'insight',
    label: 'Synthèse ancrée',
    match: ['THEME_ANALYZING', 'FINALIZING'],
  },
];

const TIPS = [
  'Restez sur la plateforme — les résultats s’affichent ici dès qu’ils sont prêts.',
  'L’empreinte Chromaprint évite de réanalyser une chanson déjà connue.',
  'Vous pourrez corriger les paroles si Whisper a trébuché sur le nouchi.',
  'Chaque étape s’appuie sur l’audio réel, pas seulement sur le titre.',
];

/** Smooth the reported progress so the bar feels alive between API ticks. */
function useAnimatedProgress(target: number, enabled: boolean) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!enabled) {
      setDisplay(target);
      return;
    }

    const id = window.setInterval(() => {
      setDisplay((current) => {
        if (current < target) {
          return Math.min(target, current + Math.max((target - current) * 0.18, 0.6));
        }
        // Idle creep while waiting for the next real progress tick.
        if (target < 92 && current < Math.min(target + 3.5, 94)) {
          return current + 0.12;
        }
        return current;
      });
    }, 40);

    return () => window.clearInterval(id);
  }, [target, enabled]);

  useEffect(() => {
    if (enabled && target === 0) setDisplay(0);
  }, [enabled, target]);

  return enabled ? display : target;
}

export function AnalysisProgress({
  status,
  progress,
  currentStep,
  errorMessage,
}: {
  status?: AnalysisStatus;
  progress?: number;
  currentStep?: string | null;
  errorMessage?: string | null;
}) {
  const target = progress ?? 0;
  const animating =
    status !== 'COMPLETED' &&
    status !== 'FAILED' &&
    status !== 'CANCELLED';
  const display = useAnimatedProgress(target, animating);
  const tip =
    TIPS[Math.min(TIPS.length - 1, Math.floor(display / 25))] ?? TIPS[0];
  const shownPct = Math.round(display);

  if (status === 'FAILED' || status === 'CANCELLED') {
    return (
      <div className="space-y-3 rounded-2xl border border-[color:var(--color-ember)]/40 bg-[color:var(--color-panel)] p-6">
        <h2 className="font-display text-3xl tracking-wide text-white">
          Analyse interrompue
        </h2>
        <p className="text-[color:var(--color-ember)]">
          {errorMessage ?? 'Une erreur est survenue pendant le pipeline.'}
        </p>
      </div>
    );
  }

  if (status === 'COMPLETED') {
    return null;
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-6">
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          background:
            'radial-gradient(ellipse at 20% 0%, rgba(140,20,50,0.35), transparent 55%), radial-gradient(ellipse at 80% 100%, rgba(255,120,60,0.12), transparent 50%)',
        }}
      />
      <div className="relative space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-[color:var(--color-ember)]">
              Analyse en cours
            </p>
            <h2 className="mt-1 font-display text-4xl tracking-wide text-white">
              On reste focus
            </h2>
            <p className="mt-2 max-w-xl text-sm text-[color:var(--color-fog)]">
              {tip}
            </p>
          </div>
          <div className="text-right">
            <p className="font-display text-5xl tabular-nums text-white">
              {shownPct}%
            </p>
            <p className="text-xs text-[color:var(--color-fog)]">
              {status ?? '…'}
              {currentStep ? ` · ${currentStep}` : ''}
            </p>
          </div>
        </div>

        <div
          className="h-3 overflow-hidden rounded-full bg-black/50"
          role="progressbar"
          aria-valuenow={shownPct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="ams-progress-fill relative h-full overflow-hidden rounded-full"
            style={{ width: `${Math.max(display, 2)}%` }}
          >
            <div className="ams-progress-sheen absolute inset-0" />
          </div>
        </div>

        <ol className="grid gap-2 sm:grid-cols-2">
          {STEPS.map((step) => {
            const active = status ? step.match.includes(status) : false;
            const done =
              status &&
              STEPS.findIndex((s) => s.key === step.key) <
                STEPS.findIndex((s) => status && s.match.includes(status));
            return (
              <li
                key={step.key}
                className={`rounded-xl border px-3 py-2 text-sm transition-colors duration-500 ${
                  active
                    ? 'ams-step-pulse border-[color:var(--color-bordeaux-bright)] bg-[color:var(--color-bordeaux)]/20 text-white'
                    : done
                      ? 'border-[color:var(--color-line)] text-white/80'
                      : 'border-transparent text-[color:var(--color-fog)]'
                }`}
              >
                <span className="mr-2 opacity-70">
                  {done ? '✓' : active ? '●' : '○'}
                </span>
                {step.label}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
