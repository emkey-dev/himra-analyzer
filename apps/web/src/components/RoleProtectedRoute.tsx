import { Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuthStore } from '../lib/auth-store';
import type { PublicUser } from '../lib/types';

type Role = PublicUser['role'];

export function RoleProtectedRoute({
  children,
  roles,
}: {
  children: ReactNode;
  roles: Role[];
}) {
  const tokens = useAuthStore((state) => state.tokens);
  const user = useAuthStore((state) => state.user);

  if (!tokens?.accessToken) {
    return <Navigate to="/login" replace />;
  }
  if (!user || !roles.includes(user.role)) {
    return <Navigate to="/tracks" replace />;
  }
  return children;
}
