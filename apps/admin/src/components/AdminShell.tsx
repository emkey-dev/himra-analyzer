import { Link, NavLink, Outlet } from 'react-router-dom';
import { BrandLogo } from './BrandLogo';
import { useAuthStore } from '../lib/auth-store';

export function AdminShell() {
  const clearSession = useAuthStore((state) => state.clearSession);

  return (
    <div className="min-h-screen bg-[#050505]">
      <div className="flex min-h-screen">
        <aside className="hidden w-64 shrink-0 border-r border-[color:var(--color-line)] bg-black/70 p-5 md:block">
          <Link to="/dashboard" className="block hover:opacity-90">
            <BrandLogo size="sm" />
            <p className="mt-1 text-[10px] uppercase tracking-[0.22em] text-[color:var(--color-ember)]">
              Admin
            </p>
          </Link>
          <p className="mt-1 text-xs uppercase tracking-[0.2em] text-[color:var(--color-fog)]">
            Opérations
          </p>
          <nav className="mt-8 space-y-2 text-sm text-[color:var(--color-fog)]">
            <NavLink
              to="/dashboard"
              className={({ isActive }) =>
                `block rounded-lg px-3 py-2 ${
                  isActive
                    ? 'bg-[color:var(--color-bordeaux)]/30 text-white'
                    : 'hover:bg-white/5 hover:text-white'
                }`
              }
            >
              Tableau de bord
            </NavLink>
            <NavLink
              to="/nouchi"
              className={({ isActive }) =>
                `block rounded-lg px-3 py-2 ${
                  isActive
                    ? 'bg-[color:var(--color-bordeaux)]/30 text-white'
                    : 'hover:bg-white/5 hover:text-white'
                }`
              }
            >
              Lexique Nouchi
            </NavLink>
            <NavLink
              to="/corrections"
              className={({ isActive }) =>
                `block rounded-lg px-3 py-2 ${
                  isActive
                    ? 'bg-[color:var(--color-bordeaux)]/30 text-white'
                    : 'hover:bg-white/5 hover:text-white'
                }`
              }
            >
              Corrections paroles
            </NavLink>
          </nav>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center justify-between border-b border-[color:var(--color-line)] px-4 py-4 md:px-8">
            <div className="md:hidden">
              <Link to="/dashboard" className="hover:opacity-90">
                <BrandLogo size="sm" />
              </Link>
            </div>
            <div className="ml-auto flex items-center gap-3 text-sm text-[color:var(--color-fog)]">
              <NavLink to="/dashboard" className="md:hidden hover:text-white">
                KPI
              </NavLink>
              <NavLink to="/nouchi" className="md:hidden hover:text-white">
                Nouchi
              </NavLink>
              <NavLink to="/corrections" className="md:hidden hover:text-white">
                Corrections
              </NavLink>
              <button
                type="button"
                onClick={clearSession}
                className="rounded-full border border-[color:var(--color-line)] px-3 py-1.5 hover:border-[color:var(--color-ember)]"
              >
                Déconnexion
              </button>
            </div>
          </header>
          <main className="flex-1 px-4 py-8 md:px-8">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
