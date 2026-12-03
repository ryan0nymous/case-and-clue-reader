/* Self-erasing kill switch (2026-09-17) — REPLACES the old cache-first app-shell SW.
 *
 * Why: the old SW was cache-first for the shell and assets. On a HOSTED title every
 * redeploy changes the hashed asset filenames, so the cached shell pointed at assets that
 * no longer exist (and on a password-gated site an asset fetched before unlock cached the
 * login PAGE in place of the JS) — the app wouldn't load. Install/offline was never a
 * product goal, so instead of caching we now UNREGISTER.
 *
 * The browser refetches this script on its normal update check (on navigation / ~daily),
 * bypassing the SW's own cache — so a device stuck on the old SW picks THIS up, which then
 * deletes every cache, unregisters itself, and reloads open tabs so they fetch fresh from
 * the network. After that the app registers no SW at all (see src/main.jsx). Everything
 * here is supported on the iOS 16.7.16 / Safari 16.6 floor.
 */
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      } catch {
        /* no cache API / already gone */
      }
      try {
        await self.registration.unregister();
      } catch {
        /* already unregistered */
      }
      // Reload any open tab so it drops the dead SW and loads current files from network.
      try {
        const clients = await self.clients.matchAll({ type: 'window' });
        for (const client of clients) {
          if ('navigate' in client) client.navigate(client.url);
        }
      } catch {
        /* nothing to reload */
      }
    })()
  );
});

// While this SW is briefly active, never serve from cache — always hit the network, so no
// stale response can slip through in the window before it unregisters.
self.addEventListener('fetch', () => {
  /* pass through to the network (no respondWith) */
});
