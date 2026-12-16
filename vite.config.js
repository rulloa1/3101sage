import { resolve } from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Hostnames allowed to hit the dev server, supplied per environment (e.g. the
// cloud preview hostname) so no machine-specific host is committed to the repo.
// Deliberately NOT prefixed with VITE_: this is server-side dev config, not a
// client-exposed value. VITE_ALLOWED_HOSTS is still read for older run commands.
const rawAllowedHosts = process.env.PREVIEW_ALLOWED_HOSTS || process.env.VITE_ALLOWED_HOSTS || '';

const extraAllowedHosts = rawAllowedHosts
  .split(',')
  .map((host) => host.trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, ''))
  .filter(Boolean);

export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    host: '0.0.0.0',
    port: 3000,
    hmr: process.env.DISABLE_HMR !== 'true',
    allowedHosts: extraAllowedHosts.length > 0 ? extraAllowedHosts : true,
  },
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        app: resolve(__dirname, 'app.html'),
        stay: resolve(__dirname, 'stay/index.html'),
        owner: resolve(__dirname, 'owner/index.html'),
        arrival: resolve(__dirname, 'arrival/index.html'),
        intakePreview: resolve(__dirname, 'arrival/intake-preview.html'),
      },
    },
  },
});
