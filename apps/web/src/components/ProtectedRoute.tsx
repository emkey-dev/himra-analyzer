import { Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuthStore } from '../lib/auth-store';

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const tokens = useAuthStore((state) => state.tokens);
  if (!tokens?.accessToken) {
    return <Navigate to="/login" replace />;
  }
  return children;
}
