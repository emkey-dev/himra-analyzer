import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Navigate, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { api } from '../lib/api';
import { useAuthStore } from '../lib/auth-store';
import { BrandLogo } from '../components/BrandLogo';
import { Button } from '../components/ui/Button';
import { Field } from '../components/ui/Field';

const schema = z.object({
  email: z.string().email('Email invalide'),
  password: z.string().min(8, 'Mot de passe trop court'),
});

type FormValues = z.infer<typeof schema>;

export function LoginPage() {
  const navigate = useNavigate();
  const tokens = useAuthStore((state) => state.tokens);
  const user = useAuthStore((state) => state.user);
  const setSession = useAuthStore((state) => state.setSession);
  const clearSession = useAuthStore((state) => state.clearSession);
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
  });

  if (tokens?.accessToken && (user?.role === 'ADMIN' || user?.role === 'EDITOR')) {
    return <Navigate to="/dashboard" replace />;
  }

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    try {
      const result = await api.login(values);
      if (result.user.role !== 'ADMIN' && result.user.role !== 'EDITOR') {
        clearSession();
        setError('Accès réservé aux administrateurs et éditeurs.');
        return;
      }
      setSession(result.user, result.tokens);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connexion impossible');
    }
  });

  return (
    <section className="mx-auto flex min-h-screen max-w-md flex-col justify-center space-y-6 px-4">
      <div>
        <BrandLogo size="md" />
        <p className="mt-4 text-xs uppercase tracking-[0.25em] text-[color:var(--color-ember)]">
          Console admin
        </p>
        <p className="mt-2 text-[color:var(--color-fog)]">
          Connexion réservée à l’équipe ops — distincte de l’app utilisateur.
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
    </section>
  );
}
