import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import DashboardLayout from './layouts/DashboardLayout';

import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import PublicRegisterPage from './pages/PublicRegisterPage';
import AdminDashboard from './pages/AdminDashboard';
import SecurityDashboard from './pages/SecurityDashboard';
import HostDashboard from './pages/HostDashboard';
import ApprovalsPage from './pages/ApprovalsPage';
import VisitorsPage from './pages/VisitorsPage';
import HistoryPage from './pages/HistoryPage';
import AlertsPage from './pages/AlertsPage';
import SettingsPage from './pages/SettingsPage';
import NotificationsPage from './pages/NotificationsPage';

function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading, isAuthenticated, getDefaultRoute } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading AccessX workspace...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getDefaultRoute(user.role)} replace />;
  }

  return <DashboardLayout>{children}</DashboardLayout>;
}

function LoginRedirectWrapper() {
  const { isAuthenticated, user, getDefaultRoute } = useAuth();
  if (isAuthenticated) {
    return <Navigate to={getDefaultRoute(user?.role)} replace />;
  }
  return <LoginPage />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster
          position="bottom-right"
          toastOptions={{ duration: 3500 }}
          containerStyle={{ bottom: 20, right: 20 }}
        />
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginRedirectWrapper />} />
          <Route path="/register" element={<PublicRegisterPage />} />
          <Route path="/register/:orgSlug" element={<PublicRegisterPage />} />

          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ORG_ADMIN']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/security"
            element={
              <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ORG_ADMIN', 'SECURITY']}>
                <SecurityDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/host"
            element={
              <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ORG_ADMIN', 'HOST']}>
                <HostDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/approvals"
            element={
              <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ORG_ADMIN', 'HOST']}>
                <ApprovalsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/visitors"
            element={
              <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ORG_ADMIN', 'SECURITY']}>
                <VisitorsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/history"
            element={
              <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ORG_ADMIN', 'SECURITY', 'HOST']}>
                <HistoryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/alerts"
            element={
              <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ORG_ADMIN', 'SECURITY']}>
                <AlertsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ORG_ADMIN']}>
                <SettingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/notifications"
            element={
              <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ORG_ADMIN', 'SECURITY', 'HOST']}>
                <NotificationsPage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
