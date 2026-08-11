import { Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuthStore } from '../lib/auth-store';

/** Sends authenticated users without onboarding to /onboarding */
export function OnboardingGate({ children }: { children: ReactNode }) {
  const user = useAuthStore((state) => state.user);
  if (user && !user.onboardingCompletedAt) {
    return <Navigate to="/onboarding" replace />;
  }
  return children;
}
