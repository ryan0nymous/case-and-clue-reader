import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { textEditorServer } from './scripts/text-editor-server.mjs';

// NOTE (iOS 16.7.16 constraint): build.target is pinned to 'safari16' so esbuild
// down-levels any syntax newer than what Safari 16.6 supports. Do not raise this
// target without re-checking caniuse against Safari iOS 16.6 specifically.
export default defineConfig({
  // textEditorServer is dev-only (apply: 'serve'): the save endpoint for the live text editor.
  plugins: [react(), textEditorServer()],
  build: {
    target: 'safari16',
    cssTarget: 'safari16',
  },
  server: {
    // Bind IPv4 all-interfaces explicitly ('0.0.0.0') rather than host:true (which
    // can bind IPv6-only '::' on Windows) so the iOS 16.7.16 device reaches it via IPv4.
    host: '0.0.0.0',
    // Honour a harness-assigned PORT (the preview launcher passes one when autoPort
    // is set, so a busy 5173 doesn't block startup); fall back to 5173 for a plain
    // `npm run dev`. Vite does not read PORT on its own.
    port: Number(process.env.PORT) || 5173,
    // Allow tunnel hostnames during on-device testing (Vite host-check otherwise
    // returns "Blocked request. This host is not allowed."). Dev-only.
    allowedHosts: ['.trycloudflare.com', '.loca.lt'],
  },
  // `vite preview` (serving a built dist over a tunnel for on-device testing) has its
  // OWN host allowlist, separate from `server` — without this it blocks the tunnel host.
  preview: {
    allowedHosts: ['.trycloudflare.com', '.loca.lt'],
  },
});
