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
  email: z.string().email(),
  password: z.string().min(8),
});

type FormValues = z.infer<typeof schema>;

export function LoginPage() {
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
      const result = await api.login(values);
      setSession(result.user, result.tokens);
      navigate('/upload');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    }
  });

  return (
    <section className="mx-auto max-w-md space-y-6">
      <div>
        <h1 className="font-display text-5xl tracking-wide">Login</h1>
        <p className="mt-2 text-[color:var(--color-fog)]">
          Access your authorized uploads.
        </p>
      </div>
      <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-6">
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <Field
          label="Password"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        {error ? <p className="text-sm text-[color:var(--color-ember)]">{error}</p> : null}
        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
      <p className="text-sm text-[color:var(--color-fog)]">
        No account? <Link to="/register" className="text-white underline">Register</Link>
      </p>
    </section>
  );
}
