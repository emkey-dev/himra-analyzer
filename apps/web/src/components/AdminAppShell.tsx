import { Link, NavLink, Outlet } from 'react-router-dom';
import { BrandLogo } from './BrandLogo';
import { useAuthStore } from '../lib/auth-store';

/** Operations console — distinct from the creative user product */
export function AdminAppShell() {
  const clearSession = useAuthStore((state) => state.clearSession);

  return (
    <div className="min-h-screen bg-[#050505]">
      <div className="flex min-h-screen">
        <aside className="hidden w-60 shrink-0 border-r border-[color:var(--color-line)] bg-black/70 p-5 md:block">
          <Link to="/admin" className="block hover:opacity-90">
            <BrandLogo size="sm" />
            <p className="mt-1 text-[10px] uppercase tracking-[0.22em] text-[color:var(--color-ember)]">
              Admin
            </p>
          </Link>
          <p className="mt-1 text-xs uppercase tracking-[0.2em] text-[color:var(--color-fog)]">
            Operations
          </p>
          <nav className="mt-8 space-y-2 text-sm text-[color:var(--color-fog)]">
            <NavLink
              to="/admin"
              end
              className={({ isActive }) =>
                `block rounded-lg px-3 py-2 ${
                  isActive
                    ? 'bg-[color:var(--color-bordeaux)]/30 text-white'
                    : 'hover:bg-white/5 hover:text-white'
                }`
              }
            >
              KPI Dashboard
            </NavLink>
            <NavLink
              to="/admin/nouchi"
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
            <Link
              to="/app"
              className="mt-6 block rounded-lg px-3 py-2 hover:bg-white/5 hover:text-white"
            >
              ← App utilisateur
            </Link>
          </nav>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center justify-between border-b border-[color:var(--color-line)] px-4 py-4 md:px-8">
            <div className="md:hidden">
              <Link to="/admin" className="hover:opacity-90">
                <BrandLogo size="sm" />
              </Link>
            </div>
            <div className="ml-auto flex items-center gap-3 text-sm text-[color:var(--color-fog)]">
              <NavLink to="/admin" className="md:hidden hover:text-white">
                KPI
              </NavLink>
              <NavLink to="/admin/nouchi" className="md:hidden hover:text-white">
                Nouchi
              </NavLink>
              <button
                type="button"
                onClick={clearSession}
                className="rounded-full border border-[color:var(--color-line)] px-3 py-1.5 hover:border-[color:var(--color-ember)]"
              >
                Logout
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
