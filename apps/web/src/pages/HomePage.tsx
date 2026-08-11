import { Link } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import { Button } from '../components/ui/Button';
import { useAuthStore } from '../lib/auth-store';

export function HomePage() {
  const user = useAuthStore((state) => state.user);

  return (
    <section className="grid min-h-[70vh] items-end gap-10 py-8 md:grid-cols-[1.1fr_0.9fr]">
      <div className="space-y-6">
        <BrandLogo size="hero" />
        <h1 className="max-w-xl text-2xl font-medium text-[color:var(--color-fog)] md:text-3xl">
          Explorez le son derrière la musique.
        </h1>
        <p className="max-w-lg text-[color:var(--color-fog)]/80">
          Importez un morceau que vous êtes autorisé à analyser. Transcription,
          énergie, flow et insight — pour tous les styles.
        </p>
        <div className="flex flex-wrap gap-3">
          {user ? (
            <Link to="/upload">
              <Button>Importer un morceau</Button>
            </Link>
          ) : (
            <>
              <Link to="/register">
                <Button>Commencer</Button>
              </Link>
              <Link to="/login">
                <Button variant="ghost">Connexion</Button>
              </Link>
            </>
          )}
        </div>
      </div>

      <div
        aria-hidden
        className="relative min-h-[280px] overflow-hidden rounded-[2rem] border border-[color:var(--color-line)] bg-[color:var(--color-panel)]"
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(163,40,56,0.55),transparent_45%),radial-gradient(circle_at_80%_70%,rgba(228,87,46,0.25),transparent_40%)]" />
        <div className="absolute inset-x-8 bottom-8 space-y-3">
          {[40, 70, 55, 90, 65, 80, 45].map((height, index) => (
            <div
              key={index}
              className="h-2 rounded-full bg-white/15"
              style={{ width: `${height}%` }}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
