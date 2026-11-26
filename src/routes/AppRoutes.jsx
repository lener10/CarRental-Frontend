import { useCallback, useEffect, useState } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import MainLayout from "../layouts/MainLayout.jsx";
import AuthLayout from "../layouts/AuthLayout.jsx";
import Login from "../pages/Login.jsx";
import Register from "../pages/Register.jsx";
import PasswordRecovery from "../pages/PasswordRecovery.jsx";
import { getApiError } from "../services/api.js";
import { getSetupStatus } from "../services/authService.js";
import Dashboard from "../pages/Dashboard.jsx";
import UsersPage from "../pages/Users/UsersPage.jsx";
import ClientsPage from "../pages/Clients/ClientsPage.jsx";
import VehiclesPage from "../pages/Vehicles/VehiclesPage.jsx";
import CategoriesPage from "../pages/Categories/CategoriesPage.jsx";
import ReservationsPage from "../pages/Reservations/ReservationsPage.jsx";
import RentalsPage from "../pages/Rentals/RentalsPage.jsx";
import PaymentsPage from "../pages/Payments/PaymentsPage.jsx";
import ExpensesPage from "../pages/Expenses/ExpensesPage.jsx";
import SuppliersPage from "../pages/Suppliers/SuppliersPage.jsx";
import ReportsPage from "../pages/Reports/ReportsPage.jsx";
import ActivityLogsPage from "../pages/ActivityLogsPage.jsx";

function ProtectedRoute({
  children,
  allowedRoles = ["ADMIN", "MANAGER", "EMPLOYEE"],
}) {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="loading-screen">Chargement de votre session…</div>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.mustChangePassword) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

function SetupRoute({ requireSetup, children }) {
  const location = useLocation();
  const justCreatedInitialAdmin =
    !requireSetup && location.state?.initialAdminCreated === true;
  const [setupRequired, setSetupRequired] = useState(null);
  const [error, setError] = useState("");

  const checkSetup = useCallback(async () => {
    setSetupRequired(null);
    setError("");
    try {
      const status = await getSetupStatus();
      setSetupRequired(status.setupRequired);
    } catch (err) {
      setError(getApiError(err));
    }
  }, []);

  useEffect(() => {
    if (!justCreatedInitialAdmin) void checkSetup();
  }, [checkSetup, justCreatedInitialAdmin]);

  if (justCreatedInitialAdmin) return children;
  if (error) {
    return (
      <div className="loading-screen setup-error" role="alert">
        <p>{error}</p>
        <button type="button" className="primary-button" onClick={checkSetup}>
          Réessayer
        </button>
      </div>
    );
  }
  if (setupRequired === null)
    return <div className="loading-screen">Vérification de la configuration…</div>;
  if (setupRequired !== requireSetup)
    return <Navigate to={requireSetup ? "/login" : "/register"} replace />;

  return children;
}

export default function AppRoutes() {
  const { user } = useAuth();

  return (
    <Routes>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route
        path="/login"
        element={
          user && !user.mustChangePassword ? (
            <Navigate to="/dashboard" replace />
          ) : (
            <SetupRoute requireSetup={false}>
              <AuthLayout>
                <Login />
              </AuthLayout>
            </SetupRoute>
          )
        }
      />
      <Route
        path="/register"
        element={
          <SetupRoute requireSetup>
            <AuthLayout mode="register">
              <Register />
            </AuthLayout>
          </SetupRoute>
        }
      />

      <Route path="/forgot-password" element={<AuthLayout><PasswordRecovery mode="request" /></AuthLayout>} />
      <Route path="/reset-password" element={<AuthLayout><PasswordRecovery mode="reset" /></AuthLayout>} />
      <Route path="/change-password" element={<Navigate to="/login" replace />} />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <MainLayout>
              <Dashboard />
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/users"
        element={
          <ProtectedRoute allowedRoles={["ADMIN"]}>
            <MainLayout>
              <UsersPage />
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/clients"
        element={
          <ProtectedRoute allowedRoles={["ADMIN", "MANAGER", "EMPLOYEE"]}>
            <MainLayout>
              <ClientsPage />
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/vehicles"
        element={
          <ProtectedRoute allowedRoles={["ADMIN", "MANAGER", "EMPLOYEE"]}>
            <MainLayout>
              <VehiclesPage />
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/categories"
        element={
          <ProtectedRoute allowedRoles={["ADMIN", "MANAGER", "EMPLOYEE"]}>
            <MainLayout>
              <CategoriesPage />
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/reservations"
        element={
          <ProtectedRoute allowedRoles={["ADMIN", "MANAGER", "EMPLOYEE"]}>
            <MainLayout>
              <ReservationsPage />
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/rentals"
        element={
          <ProtectedRoute allowedRoles={["ADMIN", "MANAGER", "EMPLOYEE"]}>
            <MainLayout>
              <RentalsPage />
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/payments"
        element={
          <ProtectedRoute allowedRoles={["ADMIN", "MANAGER", "EMPLOYEE"]}>
            <MainLayout>
              <PaymentsPage />
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/expenses"
        element={
          <ProtectedRoute allowedRoles={["ADMIN", "MANAGER", "EMPLOYEE"]}>
            <MainLayout>
              <ExpensesPage />
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/suppliers"
        element={
          <ProtectedRoute allowedRoles={["ADMIN", "MANAGER", "EMPLOYEE"]}>
            <MainLayout>
              <SuppliersPage />
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/reports"
        element={
          <ProtectedRoute allowedRoles={["ADMIN", "MANAGER", "EMPLOYEE"]}>
            <MainLayout>
              <ReportsPage />
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/activity-logs"
        element={
          <ProtectedRoute allowedRoles={["ADMIN", "MANAGER"]}>
            <MainLayout>
              <ActivityLogsPage />
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/404"
        element={<div className="not-found">Page introuvable.</div>}
      />
      <Route path="*" element={<Navigate to="/404" replace />} />
    </Routes>
  );
}




