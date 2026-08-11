import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useState } from 'react';
import { api } from '../lib/api';
import { useAuthStore } from '../lib/auth-store';
import { Button } from '../components/ui/Button';
import { Field } from '../components/ui/Field';

const schema = z.object({
  email: z.string().email('Email invalide'),
  password: z.string().min(8, '8 caractères minimum'),
});

type FormValues = z.infer<typeof schema>;

function safeNext(raw: string | null): string | null {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) {
    return null;
  }
  return raw;
}

function resolvePostLoginPath(next: string | null, onboardingDone: boolean): string {
  if (next) {
    if (next.startsWith('/analyses/')) {
      return `/app${next}`;
    }
    if (next === '/catalogue') {
      return '/app/catalogue';
    }
    return next;
  }
  return onboardingDone ? '/app' : '/onboarding';
}

export function LoginPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const setSession = useAuthStore((state) => state.setSession);
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
  });

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    try {
      const result = await api.login(values);
      setSession(result.user, result.tokens);
      navigate(
        resolvePostLoginPath(
          safeNext(params.get('next')),
          Boolean(result.user.onboardingCompletedAt),
        ),
        { replace: true },
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connexion impossible');
    }
  });

  return (
    <section className="mx-auto max-w-md space-y-6 pt-28">
      <div>
        <h1 className="font-display text-5xl tracking-wide">Connexion</h1>
        <p className="mt-2 text-[color:var(--color-fog)]">
          Accédez aux paroles, à la lecture synchronisée et à vos imports.
        </p>
      </div>
      <form
        onSubmit={onSubmit}
        className="space-y-4 rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-6"
      >
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <Field
          label="Mot de passe"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        {error ? (
          <p className="text-sm text-[color:var(--color-ember)]">{error}</p>
        ) : null}
        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? 'Connexion…' : 'Se connecter'}
        </Button>
      </form>
      <p className="text-sm text-[color:var(--color-fog)]">
        Pas de compte ?{' '}
        <Link
          to={`/register${params.get('next') ? `?next=${encodeURIComponent(params.get('next')!)}` : ''}`}
          className="text-white underline"
        >
          Créer un compte
        </Link>
      </p>
    </section>
  );
}
