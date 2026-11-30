import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);

// Register the service worker after first paint, so it never competes with
// the app for the first few hundred milliseconds on a slow phone.
//
// Only over HTTPS or on localhost — browsers refuse it elsewhere, and a
// rejected registration logs a confusing error, so we skip it instead.
//
// Never in development. The worker caches the built shell, which in dev is
// a stale copy of a module graph Vite is actively replacing: edits appear
// not to take, and the reflex is to go looking for the bug in the CSS.
if ('serviceWorker' in navigator && !import.meta.env.DEV) {
  const secure = window.isSecureContext;
  if (secure) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/ui/sw.js', { scope: '/ui/' }).catch(() => {
        // An app that cannot cache still works; it just works online only.
      });
    });
  }
}
