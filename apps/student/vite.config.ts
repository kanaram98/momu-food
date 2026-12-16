import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        // Libraries change rarely, so each gets its own file. After a deploy that only
        // changes our screens, phones download just the small app file again.
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'router', test: /node_modules[\\/]react-router[\\/]/ },
            { name: 'query', test: /node_modules[\\/]@tanstack[\\/]/ },
            { name: 'zod', test: /node_modules[\\/]zod[\\/]/ },
          ],
        },
      },
    },
  },
  server: {
    // The page calls /v1/... on its own address; Vite passes those calls on to the API.
    // So one link (laptop, phone on Wi-Fi, or a Cloudflare tunnel) serves both the app and the API.
    // 127.0.0.1, not localhost: on some PCs localhost means IPv6 first, where another program may
    // be listening on port 3000; the API listens on IPv4.
    proxy: { '/v1': 'http://127.0.0.1:3000' },
    // Allow temporary Cloudflare quick-tunnel links (https://<random>.trycloudflare.com).
    allowedHosts: ['.trycloudflare.com'],
  },
});
