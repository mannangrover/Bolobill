import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import MotionProvider from './lib/MotionProvider';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { AccountProvider } from './context/AccountContext';
import { ApprovalsProvider } from './context/ApprovalsContext';
import AppShell from './components/AppShell';
import PageLoader from './components/ui/PageLoader';

// Route-level code splitting: each page downloads only when first visited.
// The voice screen is the product, so it is not code-split away behind a
// lazy boundary: it is the first and usually only thing anyone loads.
import Voice from './pages/Voice';
// The landing page is the front door and sits outside the Suspense
// boundary, so it is imported directly rather than lazily.
import Landing from './pages/Landing';
const Login = lazy(() => import('./pages/Login'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const PayBill = lazy(() => import('./pages/PayBill'));
const Recurring = lazy(() => import('./pages/Recurring'));
const Approvals = lazy(() => import('./pages/Approvals'));
const History = lazy(() => import('./pages/History'));
const Profile = lazy(() => import('./pages/Profile'));

function Gate() {
  const { user, loading } = useAuth();

  if (loading) return <PageLoader full />;

  // The voice screen signs itself in to the demo household when there is no
  // session, so it is reachable whether or not anyone has logged in. Every
  // other screen is the family view and still needs a real session.
  if (!user) {
    return (
      <Suspense fallback={<PageLoader full />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/app" element={<Voice />} />
          <Route path="/login" element={<Login />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    );
  }

  return (
    <AccountProvider>
      <ApprovalsProvider>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/app" element={<Voice />} />
          <Route element={<AppShell />}>
            <Route path="/family" element={<Dashboard />} />
            <Route path="/pay" element={<PayBill />} />
            <Route path="/recurring" element={<Recurring />} />
            <Route path="/approvals" element={<Approvals />} />
            <Route path="/history" element={<History />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </ApprovalsProvider>
    </AccountProvider>
  );
}

export default function App() {
  return (
    <BrowserRouter basename="/ui">
      <MotionProvider>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              <a
                href="#main"
                className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-sm focus:bg-surface focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-ink focus:outline-2 focus:outline-accent"
              >
                Skip to main content
              </a>
              <Gate />
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </MotionProvider>
    </BrowserRouter>
  );
}
