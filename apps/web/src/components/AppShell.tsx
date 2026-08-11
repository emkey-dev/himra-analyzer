import { Link, NavLink, Outlet } from 'react-router-dom';
import { BrandLogo } from './BrandLogo';
import { useAuthStore } from '../lib/auth-store';

export function AppShell() {
  const user = useAuthStore((state) => state.user);
  const clearSession = useAuthStore((state) => state.clearSession);

  return (
    <div className="min-h-screen">
      <header className="border-b border-[color:var(--color-line)]/80 bg-black/40 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4">
          <Link to="/" className="hover:opacity-90">
            <BrandLogo size="sm" />
          </Link>
          <nav className="flex items-center gap-4 text-sm text-[color:var(--color-fog)]">
            {user ? (
              <>
                <NavLink
                  to="/tracks"
                  className={({ isActive }) =>
                    isActive ? 'text-white' : 'hover:text-white'
                  }
                >
                  Tracks
                </NavLink>
                <NavLink
                  to="/upload"
                  className={({ isActive }) =>
                    isActive ? 'text-white' : 'hover:text-white'
                  }
                >
                  Upload
                </NavLink>
                {user.role === 'ADMIN' || user.role === 'EDITOR' ? (
                  <NavLink
                    to="/admin/nouchi"
                    className={({ isActive }) =>
                      isActive ? 'text-white' : 'hover:text-white'
                    }
                  >
                    Admin
                  </NavLink>
                ) : null}
                <button
                  type="button"
                  onClick={clearSession}
                  className="rounded-full border border-[color:var(--color-line)] px-3 py-1.5 hover:border-[color:var(--color-bordeaux-bright)]"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login" className="hover:text-white">
                  Login
                </NavLink>
                <NavLink
                  to="/register"
                  className="rounded-full bg-[color:var(--color-bordeaux)] px-3 py-1.5 text-white hover:bg-[color:var(--color-bordeaux-bright)]"
                >
                  Register
                </NavLink>
              </>
            )}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
