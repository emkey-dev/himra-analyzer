import { useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Field } from '../components/ui/Field';
import { api } from '../lib/api';
import { useAuthStore } from '../lib/auth-store';

const INTENTS = [
  { id: 'artist' as const, label: 'Artiste / créateur' },
  { id: 'label' as const, label: 'Label / manager' },
  { id: 'fan' as const, label: 'Fan / curateur' },
  { id: 'researcher' as const, label: 'Chercheur / analyste' },
];

const FOCUSES = [
  { id: 'general' as const, label: 'Tous styles' },
  { id: 'ivorian_rap' as const, label: 'Rap ivoirien' },
  { id: 'himra' as const, label: 'Un artiste précis' },
];

export function OnboardingPage() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const tokens = useAuthStore((state) => state.tokens);
  const setSession = useAuthStore((state) => state.setSession);

  const [step, setStep] = useState(0);
  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [intent, setIntent] =
    useState<(typeof INTENTS)[number]['id']>('artist');
  const [focus, setFocus] =
    useState<(typeof FOCUSES)[number]['id']>('general');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const title = useMemo(() => {
    if (step === 0) return 'Bienvenue sur Analyse Mon Son';
    if (step === 1) return 'Tu es ici pour…';
    return 'Ton focus musical';
  }, [step]);

  if (user?.onboardingCompletedAt) {
    return <Navigate to="/app" replace />;
  }

  async function finish() {
    if (!tokens) return;
    setSubmitting(true);
    setError(null);
    try {
      const updated = await api.completeOnboarding({
        displayName: displayName.trim() || undefined,
        intent,
        focus,
      });
      setSession(updated, tokens);
      navigate('/app', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Onboarding failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="mx-auto flex min-h-[100svh] max-w-xl flex-col justify-center space-y-8 px-4 py-10 pt-28">
      <div>
        <p className="text-xs uppercase tracking-[0.25em] text-[color:var(--color-ember)]">
          Onboarding · {step + 1}/3
        </p>
        <h1 className="mt-3 font-display text-5xl tracking-wide text-white md:text-6xl">
          {title}
        </h1>
        <p className="mt-3 text-[color:var(--color-fog)]">
          60 secondes pour personnaliser ton espace SaaS.
        </p>
      </div>

      {step === 0 ? (
        <div className="space-y-4">
          <Field
            label="Comment on t’appelle ?"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            placeholder="Ex. Marx, Studio Abidjan…"
          />
        </div>
      ) : null}

      {step === 1 ? (
        <div className="grid gap-3">
          {INTENTS.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setIntent(option.id)}
              className={`rounded-2xl border px-4 py-4 text-left transition ${
                intent === option.id
                  ? 'border-[color:var(--color-bordeaux-bright)] bg-[color:var(--color-bordeaux)]/25 text-white'
                  : 'border-[color:var(--color-line)] text-[color:var(--color-fog)] hover:border-white/30'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      ) : null}

      {step === 2 ? (
        <div className="grid gap-3">
          {FOCUSES.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setFocus(option.id)}
              className={`rounded-2xl border px-4 py-4 text-left transition ${
                focus === option.id
                  ? 'border-[color:var(--color-bordeaux-bright)] bg-[color:var(--color-bordeaux)]/25 text-white'
                  : 'border-[color:var(--color-line)] text-[color:var(--color-fog)] hover:border-white/30'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      ) : null}

      {error ? (
        <p className="text-sm text-[color:var(--color-ember)]">{error}</p>
      ) : null}

      <div className="flex flex-wrap gap-3">
        {step > 0 ? (
          <Button
            type="button"
            variant="ghost"
            onClick={() => setStep((value) => value - 1)}
          >
            Retour
          </Button>
        ) : null}
        {step < 2 ? (
          <Button type="button" onClick={() => setStep((value) => value + 1)}>
            Continuer
          </Button>
        ) : (
          <Button
            type="button"
            disabled={submitting}
            onClick={() => void finish()}
          >
            {submitting ? 'Finalisation…' : 'Entrer dans l’app'}
          </Button>
        )}
      </div>
    </section>
  );
}
