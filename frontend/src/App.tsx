import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/auth.store';
import AppLayout from './components/layout/AppLayout';
import AuthLayout from './components/layout/AuthLayout';

// Auth pages
import LoginPage from './pages/auth/LoginPage';
import VerificationPage from './pages/auth/VerificationPage';
import SetPasswordPage from './pages/auth/SetPasswordPage';
// Note: RegisterPage removed — registration is admin-only via account provisioning

// App pages
import DashboardPage from './pages/dashboard/DashboardPage';
import RequestsListPage from './pages/requests/RequestsListPage';
import NewRequestPage from './pages/requests/NewRequestPage';
import RequestDetailPage from './pages/requests/RequestDetailPage';
import AssetsPage from './pages/assets/AssetsPage';
import AssetDetailPage from './pages/assets/AssetDetailPage';
import NewAssetPage from './pages/assets/NewAssetPage';
import MaintenancePage from './pages/maintenance/MaintenancePage';
import IncidentsPage from './pages/incidents/IncidentsPage';
import IncidentDetailPage from './pages/incidents/IncidentDetailPage';
import NewIncidentPage from './pages/incidents/NewIncidentPage';
import KnowledgePage from './pages/knowledge/KnowledgePage';
import AnalyticsPage from './pages/analytics/AnalyticsPage';
import AdminPage from './pages/admin/AdminPage';

function RequireAuth({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated());
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      {/* Public auth routes — registration is admin-only, not public */}
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/verify" element={<VerificationPage />} />
        <Route path="/set-password" element={<SetPasswordPage />} />
      </Route>

      {/* Protected app routes */}
      <Route
        element={
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        }
      >
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardPage />} />

        <Route path="/requests" element={<RequestsListPage />} />
        <Route path="/requests/new" element={<NewRequestPage />} />
        <Route path="/requests/:id" element={<RequestDetailPage />} />

        <Route path="/assets" element={<AssetsPage />} />
        <Route path="/assets/new" element={<NewAssetPage />} />
        <Route path="/assets/:id" element={<AssetDetailPage />} />

        <Route path="/maintenance" element={<MaintenancePage />} />

        <Route path="/incidents" element={<IncidentsPage />} />
        <Route path="/incidents/new" element={<NewIncidentPage />} />
        <Route path="/incidents/:id" element={<IncidentDetailPage />} />

        <Route path="/knowledge" element={<KnowledgePage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/admin" element={<AdminPage />} />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
