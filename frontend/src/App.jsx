import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import MotionProvider from './lib/MotionProvider';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { LanguageProvider } from './i18n';
import PageLoader from './components/ui/PageLoader';

// One product, two screens.
//
// `/`     the website, for someone deciding whether this is for their parents
// `/app`  the app itself — talking, bills, spending and settings, all tabs
//
// There was briefly a second application here with its own navigation for
// the "family view". That was a mistake: it is the same household and the
// same account, and asking a 68-year-old and her son to learn two different
// interfaces solved nothing. Spending, approvals and settings are tabs
// inside the app now, and the old paths redirect there.
import Landing from './pages/Landing';
import Voice from './pages/Voice';

const Login = lazy(() => import('./pages/Login'));

// Paths the separate shell used to own.
const MERGED_PATHS = ['/family', '/history', '/approvals', '/recurring', '/profile', '/pay'];

export default function App() {
  return (
    <BrowserRouter basename="/ui">
      <MotionProvider>
        <ThemeProvider>
          <ToastProvider>
            <LanguageProvider>
            <AuthProvider>
              <a
                href="#main"
                className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-sm focus:bg-surface focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-ink focus:outline-2 focus:outline-accent"
              >
                Skip to main content
              </a>

              <Suspense fallback={<PageLoader full />}>
                <Routes>
                  <Route path="/" element={<Landing />} />
                  <Route path="/app" element={<Voice />} />
                  <Route path="/login" element={<Login />} />
                  {MERGED_PATHS.map((path) => (
                    <Route key={path} path={path} element={<Navigate to="/app" replace />} />
                  ))}
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </AuthProvider>
            </LanguageProvider>
          </ToastProvider>
        </ThemeProvider>
      </MotionProvider>
    </BrowserRouter>
  );
}
