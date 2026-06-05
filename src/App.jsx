// src/App.jsx
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useEffect } from "react";
import toast, { Toaster } from "react-hot-toast";
import { AuthProvider, useAuth } from "./hooks/useAuth";
import { requestNotificationPermission, onMessageListener } from "./services/notificationService";

// Pages
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import EmployeeDashboard from "./pages/employee/EmployeeDashboard";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminEmployeeDetail from "./pages/admin/AdminEmployeeDetail";
import AdminAlerts from "./pages/admin/AdminAlerts";

// ── Route guard: redirects unauthenticated users to /login ───────────────────
const ProtectedRoute = ({ children, requireAdmin = false }) => {
  const { user, profile, loading } = useAuth();

  useEffect(() => {
    if (user && profile) {
      requestNotificationPermission(user.uid);
      
      onMessageListener().then((payload) => {
        toast((t) => (
          <span>
            <b>{payload.notification.title}</b>
            <br />
            {payload.notification.body}
          </span>
        ), { duration: 5000, icon: '🔔' });
      });
    }
  }, [user, profile]);

  if (loading) return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (requireAdmin && profile?.role !== "admin") return <Navigate to="/employee" replace />;
  return children;
};

// ── Root redirect based on role ───────────────────────────────────────────────
const RootRedirect = () => {
  const { user, profile, loading } = useAuth();
  if (loading) return <div className="loading-screen">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  return profile?.role === "admin"
    ? <Navigate to="/admin" replace />
    : <Navigate to="/employee" replace />;
};

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster position="top-right" />
        <Routes>
          {/* Public */}
          <Route path="/login"    element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          {/* Employee */}
          <Route path="/employee" element={
            <ProtectedRoute>
              <EmployeeDashboard />
            </ProtectedRoute>
          } />

          {/* Admin */}
          <Route path="/admin" element={
            <ProtectedRoute requireAdmin>
              <AdminDashboard />
            </ProtectedRoute>
          } />
          <Route path="/admin/employee/:uid" element={
            <ProtectedRoute requireAdmin>
              <AdminEmployeeDetail />
            </ProtectedRoute>
          } />
          <Route path="/admin/alerts" element={
            <ProtectedRoute requireAdmin>
              <AdminAlerts />
            </ProtectedRoute>
          } />

          {/* Default */}
          <Route path="*" element={<RootRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
