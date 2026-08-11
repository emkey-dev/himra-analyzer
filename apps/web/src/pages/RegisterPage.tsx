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
  email: z.string().email(),
  password: z.string().min(8),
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
      navigate('/upload');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    }
  });

  return (
    <section className="mx-auto max-w-md space-y-6">
      <div>
        <h1 className="font-display text-5xl tracking-wide">Register</h1>
        <p className="mt-2 text-[color:var(--color-fog)]">
          Create an account to upload authorized audio.
        </p>
      </div>
      <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-6">
        <Field
          label="Display name"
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
          label="Password"
          type="password"
          autoComplete="new-password"
          error={errors.password?.message}
          {...register('password')}
        />
        {error ? <p className="text-sm text-[color:var(--color-ember)]">{error}</p> : null}
        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? 'Creating…' : 'Create account'}
        </Button>
      </form>
      <p className="text-sm text-[color:var(--color-fog)]">
        Already registered? <Link to="/login" className="text-white underline">Login</Link>
      </p>
    </section>
  );
}
