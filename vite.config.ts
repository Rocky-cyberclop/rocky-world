import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const page = (file: string) => fileURLToPath(new URL(file, import.meta.url));

// Where the dev server forwards /api (the backend in portfolio/api).
// Inside Docker, the backend on the PC is reached via host.docker.internal.
const apiTarget = process.env.API_PROXY_TARGET ?? 'http://host.docker.internal:3000';

export default defineConfig({
  base: './', // relative paths so the build works on any static host / sub-path
  plugins: [react()], // React is used only by the /admin page
  server: {
    host: true, // reachable from Docker (and from a phone on the same Wi-Fi)
    port: 5173,
    watch: { usePolling: true, ignored: ['**/api/**'] }, // polling for Docker on Windows; backend has its own watcher
    proxy: { '/api': { target: apiTarget, changeOrigin: true } },
  },
  build: {
    chunkSizeWarningLimit: 2000, // Phaser is big; that's expected
    rollupOptions: {
      // three pages: the game, the plain "skip the game" version (no Phaser), and the private admin
      input: { main: page('index.html'), about: page('about.html'), admin: page('admin/index.html') },
    },
  },
});
