import { Link, useLocation } from 'react-router-dom';
import { Button } from './ui/Button';

export function LoginRequired({
  title,
  description = 'Connectez-vous pour accéder à cette section.',
}: {
  title: string;
  description?: string;
}) {
  const location = useLocation();
  const next = `${location.pathname}${location.search}`;

  return (
    <div className="space-y-4 rounded-2xl border border-dashed border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-6">
      <div>
        <h2 className="font-display text-3xl tracking-wide text-white">{title}</h2>
        <p className="mt-2 text-sm text-[color:var(--color-fog)]">{description}</p>
      </div>
      <p className="rounded-xl border border-[color:var(--color-ember)]/40 bg-[color:var(--color-ember)]/10 px-3 py-2 text-sm text-[color:var(--color-ember)]">
        Connexion requise pour consulter les paroles et la lecture synchronisée.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link to={`/login?next=${encodeURIComponent(next)}`}>
          <Button type="button">Se connecter</Button>
        </Link>
        <Link to={`/register?next=${encodeURIComponent(next)}`}>
          <Button type="button" variant="ghost">
            Créer un compte
          </Button>
        </Link>
      </div>
    </div>
  );
}
