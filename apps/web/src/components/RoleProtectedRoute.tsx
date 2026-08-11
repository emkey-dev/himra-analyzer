import { Navigate, Outlet } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuthStore } from '../lib/auth-store';

export function RoleProtectedRoute({
  roles,
  children,
}: {
  roles: Array<'USER' | 'EDITOR' | 'ADMIN'>;
  children?: ReactNode;
}) {
  const user = useAuthStore((state) => state.user);
  if (!user || !roles.includes(user.role)) {
    return <Navigate to="/app" replace />;
  }
  return children ? <>{children}</> : <Outlet />;
}
