import React, { useEffect, useState } from 'react';
import { BrowserRouter, HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { apiRequest, clearToken, getToken, warmUpBackend } from './api';
import DashboardLayout from './components/DashboardLayout';
import AdminPage from './pages/AdminPage';
import AuthPage from './pages/AuthPage';
import BillingPage from './pages/BillingPage';
import CardsPage from './pages/CardsPage';
import CustomersPage from './pages/CustomersPage';
import ExpensesPage from './pages/ExpensesPage';
import HomePage from './pages/HomePage';
import MessagesPage from './pages/MessagesPage';
import PublicJoinPage from './pages/PublicJoinPage';
import PublicPassPage from './pages/PublicPassPage';
import ReportsPage from './pages/ReportsPage';
import ScanPage from './pages/ScanPage';
import ShopsPage from './pages/ShopsPage';

function ProtectedApp({ merchant, onLogout }) {
  if (!getToken()) {
    return <Navigate to="/login" replace />;
  }
  return <DashboardLayout merchant={merchant} onLogout={onLogout} />;
}

function OwnerOnlyRoute({ merchant, children }) {
  if (merchant?.role === 'staff') {
    return <Navigate to="/app/home" replace />;
  }
  return children;
}

export default function App() {
  const [merchant, setMerchant] = useState(null);
  const [checking, setChecking] = useState(() => Boolean(getToken()));

  useEffect(() => {
    warmUpBackend();
    if (!getToken()) return;

    let active = true;
    apiRequest('/api/auth/me')
      .then((res) => {
        if (active) setMerchant(res);
      })
      .catch(() => {
        clearToken();
        if (active) setMerchant(null);
      })
      .finally(() => {
        if (active) setChecking(false);
      });

    return () => {
      active = false;
    };
  }, []);

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-[#5E7066]">
        Loading BitePass...
      </div>
    );
  }

  const Router = window.location.protocol === 'file:' ? HashRouter : BrowserRouter;

  return (
    <Router>
      <Routes>
        <Route path="/" element={<Navigate to={getToken() ? '/app/home' : '/login'} replace />} />
        <Route
          path="/login"
          element={<AuthPage mode="login" onAuthSuccess={(m) => setMerchant(m)} />}
        />
        <Route
          path="/register"
          element={<AuthPage mode="register" onAuthSuccess={(m) => setMerchant(m)} />}
        />

        {/* Public Customer QR Join & Mobile Wallet Pass */}
        <Route path="/join/:joinCode" element={<PublicJoinPage />} />
        <Route path="/pass/:passToken" element={<PublicPassPage />} />

        {/* Authenticated Merchant & Staff Dashboard */}
        <Route
          path="/app"
          element={<ProtectedApp merchant={merchant} onLogout={() => setMerchant(null)} />}
        >
          <Route index element={<Navigate to="home" replace />} />
          <Route path="home" element={<HomePage />} />
          <Route path="billing" element={<BillingPage merchant={merchant} />} />
          <Route
            path="expenses"
            element={
              <OwnerOnlyRoute merchant={merchant}>
                <ExpensesPage merchant={merchant} />
              </OwnerOnlyRoute>
            }
          />
          <Route
            path="cards"
            element={
              <OwnerOnlyRoute merchant={merchant}>
                <CardsPage
                  merchant={merchant}
                  onLogoUpdated={(logoUrl) =>
                    setMerchant((prev) => (prev ? { ...prev, logo_url: logoUrl } : prev))
                  }
                />
              </OwnerOnlyRoute>
            }
          />
          <Route path="scan" element={<ScanPage merchant={merchant} />} />
          <Route path="customers" element={<CustomersPage />} />
          <Route
            path="messages"
            element={
              <OwnerOnlyRoute merchant={merchant}>
                <MessagesPage merchant={merchant} />
              </OwnerOnlyRoute>
            }
          />
          <Route
            path="shops"
            element={
              <OwnerOnlyRoute merchant={merchant}>
                <ShopsPage merchant={merchant} />
              </OwnerOnlyRoute>
            }
          />
          <Route
            path="reports"
            element={
              <OwnerOnlyRoute merchant={merchant}>
                <ReportsPage />
              </OwnerOnlyRoute>
            }
          />
          <Route
            path="admin"
            element={
              <OwnerOnlyRoute merchant={merchant}>
                <AdminPage merchant={merchant} />
              </OwnerOnlyRoute>
            }
          />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}
