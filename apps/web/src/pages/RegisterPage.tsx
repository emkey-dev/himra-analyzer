import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { api } from '../lib/api';
import { useAuthStore } from '../lib/auth-store';
import { Button } from '../components/ui/Button';
import { Field } from '../components/ui/Field';

const schema = z.object({
  displayName: z.string().min(1).max(80).optional(),
  email: z.string().email('Email invalide'),
  password: z.string().min(8, '8 caractères minimum'),
});

type FormValues = z.infer<typeof schema>;

export function RegisterPage() {
  const navigate = useNavigate();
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
      const result = await api.register(values);
      setSession(result.user, result.tokens);
      navigate('/onboarding', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Inscription impossible');
    }
  });

  return (
    <section className="mx-auto max-w-md space-y-6 pt-28">
      <div>
        <h1 className="font-display text-5xl tracking-wide">Créer un compte</h1>
        <p className="mt-2 text-[color:var(--color-fog)]">
          Inscrivez-vous pour importer de l’audio autorisé.
        </p>
      </div>
      <form
        onSubmit={onSubmit}
        className="space-y-4 rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-6"
      >
        <Field
          label="Nom affiché"
          error={errors.displayName?.message}
          {...register('displayName')}
        />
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
          autoComplete="new-password"
          error={errors.password?.message}
          {...register('password')}
        />
        {error ? (
          <p className="text-sm text-[color:var(--color-ember)]">{error}</p>
        ) : null}
        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? 'Création…' : 'Créer mon compte'}
        </Button>
      </form>
      <p className="text-sm text-[color:var(--color-fog)]">
        Déjà inscrit ?{' '}
        <Link to="/login" className="text-white underline">
          Se connecter
        </Link>
      </p>
    </section>
  );
}
