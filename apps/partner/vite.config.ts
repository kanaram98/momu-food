import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Each build gets its own id, baked into the app and written to /version.json. A shop tablet
 * that keeps the app open all day checks that file and offers "Reload" when a newer build is
 * live (doc 02 P-APP-01: the web version of "Please update").
 */
const BUILD_ID = Date.now().toString(36);

function versionFile(): Plugin {
  return {
    name: 'momu-version-file',
    apply: 'build',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: JSON.stringify({ build: BUILD_ID }),
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), versionFile()],
  define: { __BUILD_ID__: JSON.stringify(BUILD_ID) },
  server: {
    // The page calls /v1/... on its own address; Vite passes those calls on to the API.
    // So one link (laptop, phone on Wi-Fi, or a Cloudflare tunnel) serves both the app and the API.
    proxy: { '/v1': 'http://localhost:3000' },
    // Allow temporary Cloudflare quick-tunnel links (https://<random>.trycloudflare.com).
    allowedHosts: ['.trycloudflare.com'],
  },
});
