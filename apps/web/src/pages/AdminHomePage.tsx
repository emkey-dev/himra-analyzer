import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../lib/auth-store';
import { AdminDashboardPage } from './AdminDashboardPage';

/** ADMIN sees KPI home; EDITOR lands on lexicon tools */
export function AdminHomePage() {
  const role = useAuthStore((state) => state.user?.role);
  if (role === 'EDITOR') {
    return <Navigate to="/admin/nouchi" replace />;
  }
  return <AdminDashboardPage />;
}
