import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // The page calls /v1/... on its own address; Vite passes those calls on to the API.
    // So one link (laptop, phone on Wi-Fi, or a Cloudflare tunnel) serves both the app and the API.
    proxy: { '/v1': 'http://localhost:3000' },
    // Allow temporary Cloudflare quick-tunnel links (https://<random>.trycloudflare.com).
    allowedHosts: ['.trycloudflare.com'],
  },
});
