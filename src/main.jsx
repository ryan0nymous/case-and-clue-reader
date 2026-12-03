import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles/global.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);

/* Service worker: REMOVED (2026-09-17).
 *
 * The app no longer registers a service worker — install/offline was never a product
 * goal (titles ship as a self-contained .html or a hosted page), and a cache-first SW
 * on a HOSTED title is actively harmful: after any redeploy the asset hashes change but
 * the SW keeps serving the stale (or, on a gated site, a login-page-as-JS) shell from
 * cache, so the app won't load. That is exactly what bit Cinecide.
 *
 * So on EVERY load we do the teardown unconditionally: unregister any service worker a
 * previous build registered on this device and delete its caches. Combined with the
 * self-erasing `public/service-worker.js` (which the browser picks up via its normal
 * update check and which clears caches + unregisters + reloads), any device stuck on an
 * old cache-first SW recovers on its next visit. Kept guarded to http(s) — a file:// open
 * has no origin for a SW and would throw. */
const swCapable = location.protocol === 'https:' || location.protocol === 'http:';
if ('serviceWorker' in navigator && swCapable) {
  navigator.serviceWorker
    .getRegistrations()
    .then((regs) => regs.forEach((reg) => reg.unregister()))
    .catch(() => {});
  if (window.caches) {
    caches.keys().then((keys) => keys.forEach((k) => caches.delete(k))).catch(() => {});
  }
}
