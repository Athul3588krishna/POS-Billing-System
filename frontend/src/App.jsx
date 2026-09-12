import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { useCallback, useEffect, useMemo, useState } from "react";
import "./App.css";
import { clearSession, createApi, fetchPublicSettings, login, readSession, saveSession } from "./api/client";
import { DEFAULT_SETTINGS } from "./utils/reports";
import { SettingsContext } from "./context/SettingsContext";
import Dashboard from "./pages/dashboard";
import DailyReport from "./pages/dailyReport";
import Login from "./pages/login";
import MonthlyReport from "./pages/monthlyReport";
import StaffDashboard from "./pages/staffdashboard";
import ProductManagement from "./pages/productManagement";
import InvoicesHistory from "./pages/invoicesHistory";
import SettingsPage from "./pages/settings";

const ProtectedRoute = ({ children, session, allowedRoles }) => {
  if (!session?.token) return <Navigate to="/" replace />;
  if (allowedRoles && !allowedRoles.includes(session.user?.role)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return children;
};

const Unauthorized = () => (
  <div className="unauthorized-page">
    <div className="unauthorized-card">
      <div className="unauthorized-icon">!</div>
      <h2>Access Denied</h2>
      <p>You don't have permission to view this page.</p>
      <button
        onClick={() => {
          const session = readSession();
          const role = session?.user?.role || localStorage.getItem("userRole");
          window.location.hash = role === "owner" ? "#/dashboard" : "#/invoice";
        }}
      >
        Go Back
      </button>
    </div>
  </div>
);

function App() {
  const [session, setSession] = useState(readSession);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [products, setProducts] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const api = useMemo(() => createApi(session), [session]);

  useEffect(() => {
    fetchPublicSettings()
      .then((data) => {
        if (data) setSettings({ ...DEFAULT_SETTINGS, ...data });
      })
      .catch(() => {});
  }, []);

  const loadData = useCallback(async () => {
    if (!session?.token) return;

    setLoading(true);
    setError("");

    try {
      await api.restoreSession(session.user);
      const [productData, invoiceData, settingsData] = await Promise.all([
        api.getProducts(),
        api.getInvoices(),
        api.getSettings()
      ]);
      setProducts(productData);
      setInvoices(invoiceData);
      if (settingsData) setSettings({ ...DEFAULT_SETTINGS, ...settingsData });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [api, session]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const syncLogout = () => {
      clearSession();
      setSession(null);
      setProducts([]);
      setInvoices([]);
    };

    window.addEventListener("pos-session-cleared", syncLogout);
    return () => window.removeEventListener("pos-session-cleared", syncLogout);
  }, []);

  const handleLogin = async (form) => {
    const { rememberMe, ...credentials } = form;
    const sessionData = await login(credentials);
    if (sessionData?.requiresOtp) {
      return sessionData;
    }
    saveSession(sessionData, Boolean(rememberMe));
    setSession(sessionData);
    return sessionData;
  };

  const createInvoice = async (payload) => {
    setError("");
    const invoice = await api.createInvoice(payload);
    await loadData();
    return invoice;
  };

  return (
    <SettingsContext.Provider value={{ settings, setSettings }}>
      <HashRouter>
        {error && <div className="app-error">{error}</div>}
        {loading && <div className="loading-bar">Loading...</div>}
        <Routes>
          <Route
            path="/"
            element={session?.token ? (
              <Navigate to={session.user?.role === "owner" ? "/dashboard" : "/invoice"} replace />
            ) : (
              <Login onLogin={handleLogin} />
            )}
          />

          <Route
            path="/dashboard"
            element={
              <ProtectedRoute session={session} allowedRoles={["owner"]}>
                <Dashboard products={products} invoices={invoices} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/products"
            element={
              <ProtectedRoute session={session} allowedRoles={["owner"]}>
                <ProductManagement onRefresh={loadData} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute session={session} allowedRoles={["owner"]}>
                <SettingsPage api={api} onSettingsSaved={(next) => setSettings({ ...DEFAULT_SETTINGS, ...next })} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/daily-report"
            element={
              <ProtectedRoute session={session} allowedRoles={["owner", "staff"]}>
                <DailyReport invoices={invoices} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/monthly-report"
            element={
              <ProtectedRoute session={session} allowedRoles={["owner"]}>
                <MonthlyReport invoices={invoices} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/invoice"
            element={
              <ProtectedRoute session={session} allowedRoles={["owner", "staff"]}>
                <StaffDashboard productsCatalog={products} onCreateInvoice={createInvoice} invoices={invoices} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/invoices"
            element={
              <ProtectedRoute session={session} allowedRoles={["owner", "staff"]}>
                <InvoicesHistory invoices={invoices} onRefresh={loadData} api={api} />
              </ProtectedRoute>
            }
          />

          <Route path="/unauthorized" element={<Unauthorized />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
    </SettingsContext.Provider>
  );
}

export default App;
