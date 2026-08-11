import { Navigate, Route, Routes } from 'react-router-dom';
import { AdminShell } from './components/AdminShell';
import { ProtectedRoute } from './components/ProtectedRoute';
import { RoleProtectedRoute } from './components/RoleProtectedRoute';
import { useAuthStore } from './lib/auth-store';
import { CorrectionsPage } from './pages/CorrectionsPage';
import { DashboardPage } from './pages/DashboardPage';
import { LexiconPage } from './pages/LexiconPage';
import { LoginPage } from './pages/LoginPage';

function AdminHome() {
  const role = useAuthStore((state) => state.user?.role);
  if (role === 'EDITOR') {
    return <Navigate to="/nouchi" replace />;
  }
  return <DashboardPage />;
}

export function App() {
  return (
    <Routes>
      <Route path="/" element={<LoginPage />} />
      <Route
        element={
          <ProtectedRoute>
            <RoleProtectedRoute roles={['ADMIN', 'EDITOR']}>
              <AdminShell />
            </RoleProtectedRoute>
          </ProtectedRoute>
        }
      >
        <Route path="dashboard" element={<AdminHome />} />
        <Route path="nouchi" element={<LexiconPage />} />
        <Route path="corrections" element={<CorrectionsPage />} />
        <Route path="corrections/:id" element={<CorrectionsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
