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
if ('serviceWorker' in navigator) {
  const secure = window.isSecureContext;
  if (secure) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/ui/sw.js', { scope: '/ui/' }).catch(() => {
        // An app that cannot cache still works; it just works online only.
      });
    });
  }
}
