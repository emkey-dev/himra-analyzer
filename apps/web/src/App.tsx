import { Navigate, Route, Routes } from 'react-router-dom';
import { MarketingShell } from './components/MarketingShell';
import { OnboardingGate } from './components/OnboardingGate';
import { ProtectedRoute } from './components/ProtectedRoute';
import { UserAppShell } from './components/UserAppShell';
import { AnalysisPage } from './pages/AnalysisPage';
import { CatalogPage } from './pages/CatalogPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { RegisterPage } from './pages/RegisterPage';
import { TracksPage } from './pages/TracksPage';
import { UploadPage } from './pages/UploadPage';
import { UserDashboardPage } from './pages/UserDashboardPage';

function PublicCatalogLayout() {
  return (
    <div className="min-h-screen">
      <main className="mx-auto max-w-6xl px-4 pb-16 pt-28">
        <CatalogPage />
      </main>
    </div>
  );
}

export function App() {
  return (
    <Routes>
      <Route element={<MarketingShell />}>
        <Route index element={<LandingPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="catalogue" element={<PublicCatalogLayout />} />
        <Route path="analyses/:id" element={<AnalysisPage />} />
        <Route
          path="onboarding"
          element={
            <ProtectedRoute>
              <OnboardingPage />
            </ProtectedRoute>
          }
        />
      </Route>

      <Route
        path="app"
        element={
          <ProtectedRoute>
            <OnboardingGate>
              <UserAppShell />
            </OnboardingGate>
          </ProtectedRoute>
        }
      >
        <Route index element={<UserDashboardPage />} />
        <Route path="catalogue" element={<CatalogPage />} />
        <Route path="tracks" element={<TracksPage />} />
        <Route path="upload" element={<UploadPage />} />
        <Route path="analyses/:id" element={<AnalysisPage />} />
      </Route>

      <Route path="tracks" element={<Navigate to="/app/tracks" replace />} />
      <Route path="upload" element={<Navigate to="/app/upload" replace />} />
      <Route path="admin/*" element={<Navigate to="/" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
