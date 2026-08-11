import { Link, NavLink, Outlet } from 'react-router-dom';
import { BrandLogo } from './BrandLogo';
import { useAuthStore } from '../lib/auth-store';

const ADMIN_URL = import.meta.env.VITE_ADMIN_URL ?? 'http://localhost:5174';

/** Surface produit pour les utilisateurs finaux */
export function UserAppShell() {
  const user = useAuthStore((state) => state.user);
  const clearSession = useAuthStore((state) => state.clearSession);

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-[color:var(--color-line)]/80 bg-black/55 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4">
          <Link to="/app" className="hover:opacity-90">
            <BrandLogo size="sm" />
          </Link>
          <nav className="flex flex-wrap items-center gap-4 text-sm text-[color:var(--color-fog)]">
            <NavLink
              to="/app"
              end
              className={({ isActive }) =>
                isActive ? 'text-white' : 'hover:text-white'
              }
            >
              Hub
            </NavLink>
            <NavLink
              to="/app/catalogue"
              className={({ isActive }) =>
                isActive ? 'text-white' : 'hover:text-white'
              }
            >
              Catalogue
            </NavLink>
            <NavLink
              to="/app/tracks"
              className={({ isActive }) =>
                isActive ? 'text-white' : 'hover:text-white'
              }
            >
              Morceaux
            </NavLink>
            <NavLink
              to="/app/upload"
              className={({ isActive }) =>
                isActive ? 'text-white' : 'hover:text-white'
              }
            >
              Importer
            </NavLink>
            {user?.role === 'ADMIN' || user?.role === 'EDITOR' ? (
              <a
                href={ADMIN_URL}
                target="_blank"
                rel="noreferrer"
                className="rounded-full border border-[color:var(--color-line)] px-3 py-1.5 hover:border-[color:var(--color-ember)] hover:text-white"
              >
                Console admin ↗
              </a>
            ) : null}
            <button
              type="button"
              onClick={clearSession}
              className="rounded-full border border-[color:var(--color-line)] px-3 py-1.5 hover:border-[color:var(--color-bordeaux-bright)]"
            >
              Déconnexion
            </button>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
