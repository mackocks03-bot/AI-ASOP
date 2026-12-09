import type { ReactElement } from "react";
import { Navigate, Route, Routes, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { PremiumSpinner } from "@/components/PremiumSpinner";
import Home from "@/pages/Home";
import Login from "@/pages/Login";
import ForgotPassword from "@/pages/ForgotPassword";
import Register from "@/pages/Register";
import Admin from "@/pages/Admin";
import PaymentHistory from "@/pages/PaymentHistory";
import Deposit from "@/pages/Deposit";
import Withdraw from "@/pages/Withdraw";
import Support from "@/pages/Support";
import PaymentReturn from "@/pages/PaymentReturn";
import PaymentCancel from "@/pages/PaymentCancel";
import Account from "@/pages/Account";
import Wealth from "@/pages/Wealth";
import Upgrade from "@/pages/Upgrade";
import Tasks from "@/pages/Tasks";
import Notifications from "@/pages/Notifications";
import Affiliate from "@/pages/Affiliate";
import Earnings from "@/pages/Earnings";
import Spin from "@/pages/Spin";

/** Spinner shown while Firebase Auth determines the current session */
function AuthLoadingScreen() {
  return <PremiumSpinner fullScreen label="Loading AI-ASOP" sublabel="Securing your session" />;
}

/** Route wrapper for protected pages: redirects unauthenticated users to /login */
function ProtectedLayout() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <AuthLoadingScreen />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}

/** Route wrapper for public auth pages: redirects already-logged-in users to / */
function PublicOnlyRoute({ children }: { children: ReactElement }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <AuthLoadingScreen />;
  }

  if (user) {
    return <Navigate to="/" replace />;
  }

  return children;
}

/** Route wrapper for admin pages: requires user and admin role */
function AdminRoute({ children }: { children: ReactElement }) {
  const { user, isAdmin, loading } = useAuth();

  if (loading) {
    return <AuthLoadingScreen />;
  }

  if (!user) return <Navigate to="/login" replace />;
  if (!isAdmin) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      {/* Public auth pages */}
      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <Login />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/register"
        element={
          <PublicOnlyRoute>
            <Register />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/forgot-password"
        element={
          <PublicOnlyRoute>
            <ForgotPassword />
          </PublicOnlyRoute>
        }
      />

      {/* Authenticated pages: any unauthenticated visit redirects to /login */}
      <Route element={<ProtectedLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/affiliate" element={<Affiliate />} />
        <Route path="/payments" element={<PaymentHistory />} />
        <Route path="/deposit" element={<Deposit />} />
        <Route path="/withdraw" element={<Withdraw />} />
        <Route path="/support" element={<Support />} />
        <Route path="/account" element={<Account />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/tasks" element={<Tasks />} />
        <Route path="/wealth" element={<Wealth />} />
        <Route path="/upgrade" element={<Upgrade />} />
        <Route path="/bots" element={<Navigate to="/wealth" replace />} />
        <Route path="/my-bots" element={<Wealth />} />
        <Route path="/earnings" element={<Earnings />} />
        <Route path="/spin" element={<Spin />} />
        <Route path="/payment/return" element={<PaymentReturn />} />
        <Route path="/payment/cancel" element={<PaymentCancel />} />
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <Admin />
            </AdminRoute>
          }
        />
      </Route>

      {/* Catch-all fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
