import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * In development the Vite server proxies /api to Express, so the browser
 * talks to a single origin and CORS never gets in the way. In production,
 * set VITE_API_URL to the deployed API (e.g. https://api.yatswap.app/api).
 */
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        // Split large vendor libraries into their own cacheable chunks.
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          supabase: ['@supabase/supabase-js'],
        },
      },
    },
  },
  server: {
    // Expose on local network so other devices can access the dev server
    host: true,
    port: 5173,
    strictPort: true,
    cors: true,
    proxy: {
      '/api': {
        // Override with API_PROXY_TARGET to point the dev server at another API.
        target: process.env.API_PROXY_TARGET || 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
  preview: {
    host: true,
    port: 5173,
    strictPort: true,
    cors: true,
  },
});
