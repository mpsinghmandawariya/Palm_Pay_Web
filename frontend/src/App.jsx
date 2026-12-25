import { Suspense, lazy } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ThemeProvider } from "./context/ThemeContext.jsx";
import { ToastProvider } from "./context/ToastContext.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import Login from "./pages/Login.jsx";

// Route-level code splitting: load heavy feature pages, charts, QR & webcam bundles on demand
const Register = lazy(() => import("./pages/Register.jsx"));
const PalmRegister = lazy(() => import("./pages/PalmRegister.jsx"));
const Dashboard = lazy(() => import("./pages/Dashboard.jsx"));
const PayAmount = lazy(() => import("./pages/PayAmount.jsx"));
const PayScan = lazy(() => import("./pages/PayScan.jsx"));
const Transactions = lazy(() => import("./pages/Transactions.jsx"));
const Profile = lazy(() => import("./pages/Profile.jsx"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy.jsx"));
const TermsOfService = lazy(() => import("./pages/TermsOfService.jsx"));
const SecurityPage = lazy(() => import("./pages/SecurityPage.jsx"));
const BillsPage = lazy(() => import("./pages/BillsPage.jsx"));
const AutoPayPage = lazy(() => import("./pages/AutoPayPage.jsx"));
const SavingsRewardsPage = lazy(() => import("./pages/SavingsRewardsPage.jsx"));
const MerchantPage = lazy(() => import("./pages/MerchantPage.jsx"));
const AdminPage = lazy(() => import("./pages/AdminPage.jsx"));
const ReceiveMoney = lazy(() => import("./pages/ReceiveMoney.jsx"));
const RequestsPage = lazy(() => import("./pages/RequestsPage.jsx"));
const POSHome = lazy(() => import("./pages/POSHome.jsx"));
const POSScan = lazy(() => import("./pages/POSScan.jsx"));
const POSReceipt = lazy(() => import("./pages/POSReceipt.jsx"));

function RouteLoader() {
  return (
    <div className="route-loader-shell" role="status" aria-live="polite">
      <div className="route-loader-spinner" aria-hidden="true" />
      <span>Loading Palm Pay module...</span>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <BrowserRouter>
          <ErrorBoundary>
          <Suspense fallback={<RouteLoader />}>
          <Routes>
            {/* PUBLIC AUTH ROUTES */}
            <Route path="/" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/privacy" element={<PrivacyPolicy />} />
            <Route path="/terms" element={<TermsOfService />} />

            {/* PHASE 1: CUSTOMER WEB APP ROUTES */}
            <Route
              path="/palm-register"
              element={
                <ProtectedRoute>
                  <PalmRegister />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/pay"
              element={
                <ProtectedRoute>
                  <PayAmount />
                </ProtectedRoute>
              }
            />
            <Route
              path="/pay/scan"
              element={
                <ProtectedRoute>
                  <PayScan />
                </ProtectedRoute>
              }
            />
            <Route
              path="/pay-with-palm"
              element={
                <ProtectedRoute>
                  <PayAmount />
                </ProtectedRoute>
              }
            />
            <Route
              path="/transactions"
              element={
                <ProtectedRoute>
                  <Transactions />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <Profile />
                </ProtectedRoute>
              }
            />

            {/* PHASE 1: ADDITIONAL CUSTOMER PAGES */}
            <Route
              path="/security"
              element={
                <ProtectedRoute>
                  <SecurityPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/bills"
              element={
                <ProtectedRoute>
                  <BillsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/autopay"
              element={
                <ProtectedRoute>
                  <AutoPayPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/savings-rewards"
              element={
                <ProtectedRoute>
                  <SavingsRewardsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/merchant"
              element={
                <ProtectedRoute>
                  <MerchantPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute>
                  <AdminPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/receive-money"
              element={
                <ProtectedRoute>
                  <ReceiveMoney />
                </ProtectedRoute>
              }
            />
            <Route
              path="/requests"
              element={
                <ProtectedRoute>
                  <RequestsPage />
                </ProtectedRoute>
              }
            />

            {/* PHASE 2: MERCHANT POS WEB APP ROUTES */}
            <Route
              path="/pos"
              element={
                <ProtectedRoute>
                  <POSHome />
                </ProtectedRoute>
              }
            />
            <Route
              path="/pos/scan"
              element={
                <ProtectedRoute>
                  <POSScan />
                </ProtectedRoute>
              }
            />
            <Route
              path="/pos/receipt"
              element={
                <ProtectedRoute>
                  <POSReceipt />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </Suspense>
          </ErrorBoundary>
        </BrowserRouter>
      </ToastProvider>
    </ThemeProvider>
  );
}
