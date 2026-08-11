import { Link } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import { Button } from '../components/ui/Button';
import { useAuthStore } from '../lib/auth-store';

export function LandingPage() {
  const user = useAuthStore((state) => state.user);

  return (
    <div className="relative overflow-hidden">
      <section className="relative isolate min-h-[100svh]">
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_0%,rgba(163,40,56,0.45),transparent_50%),radial-gradient(ellipse_at_90%_30%,rgba(228,87,46,0.18),transparent_40%),linear-gradient(180deg,#090909_0%,#050505_70%)]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[45vh] opacity-40 [mask-image:linear-gradient(to_top,black,transparent)]"
        >
          <div className="ams-wave-grid absolute inset-0" />
        </div>

        <div className="relative mx-auto flex min-h-[100svh] max-w-6xl flex-col justify-end px-4 pb-16 pt-28 md:justify-center md:pb-24">
          <div className="ams-fade-up">
            <BrandLogo size="hero" />
          </div>
          <h1 className="ams-fade-up ams-delay-1 mt-6 max-w-2xl text-2xl font-medium text-[color:var(--color-fog)] md:text-4xl">
            Analysez n’importe quel morceau — paroles, flow, structure, insight.
          </h1>
          <p className="ams-fade-up ams-delay-2 mt-4 max-w-xl text-base text-[color:var(--color-fog)]/75 md:text-lg">
            Upload autorisé → transcription, énergie, langage, structure musicale
            et questions grounded. Pour artistes, labels et curateurs.
          </p>
          <div className="ams-fade-up ams-delay-3 mt-8 flex flex-wrap gap-3">
            {user ? (
              <Link to="/app">
                <Button>Entrer dans l’espace</Button>
              </Link>
            ) : (
              <>
                <Link to="/register">
                  <Button>Commencer gratuitement</Button>
                </Link>
                <Link to="/login">
                  <Button variant="ghost">Se connecter</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      <section className="border-t border-[color:var(--color-line)] bg-black/40 py-20">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="font-display text-5xl tracking-wide text-white md:text-6xl">
            Une lecture claire du son
          </h2>
          <p className="mt-3 max-w-2xl text-[color:var(--color-fog)]">
            Chaque analyse reste grounded : faits mesurés, interprétations
            marquées, incertitudes assumées.
          </p>
          <div className="mt-12 grid gap-10 md:grid-cols-3">
            {[
              {
                title: 'Paroles fidèles',
                body: 'ASR orienté français / langues locales pour coller à ce qui est entendu.',
              },
              {
                title: 'Flow & structure',
                body: 'Densité, peaks, intro / verse / hook — pour lire le morceau.',
              },
              {
                title: 'Ask AI',
                body: 'Questions bornées à ton analyse, sans hallucination libre.',
              },
            ].map((item) => (
              <div key={item.title} className="space-y-2">
                <h3 className="font-display text-3xl tracking-wide text-white">
                  {item.title}
                </h3>
                <p className="text-sm leading-relaxed text-[color:var(--color-fog)]">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
