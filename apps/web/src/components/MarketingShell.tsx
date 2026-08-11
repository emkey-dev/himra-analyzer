import { Link, NavLink, Outlet } from 'react-router-dom';
import { BrandLogo } from './BrandLogo';
import { useAuthStore } from '../lib/auth-store';

/** Marketing / auth chrome — minimal, brand-first */
export function MarketingShell() {
  const user = useAuthStore((state) => state.user);

  return (
    <div className="min-h-screen">
      <header className="absolute inset-x-0 top-0 z-20">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-5">
          <Link to="/" className="hover:opacity-90">
            <BrandLogo size="sm" />
          </Link>
          <nav className="flex items-center gap-3 text-sm text-[color:var(--color-fog)]">
            <NavLink to="/catalogue" className="hover:text-white">
              Catalogue
            </NavLink>
            {user ? (
              <Link
                to="/app"
                className="rounded-full bg-[color:var(--color-bordeaux)] px-4 py-2 text-white hover:bg-[color:var(--color-bordeaux-bright)]"
              >
                Ouvrir l’app
              </Link>
            ) : (
              <>
                <NavLink to="/login" className="hover:text-white">
                  Connexion
                </NavLink>
                <NavLink
                  to="/register"
                  className="rounded-full bg-[color:var(--color-bordeaux)] px-4 py-2 text-white hover:bg-[color:var(--color-bordeaux-bright)]"
                >
                  Essayer
                </NavLink>
              </>
            )}
          </nav>
        </div>
      </header>
      <Outlet />
    </div>
  );
}
