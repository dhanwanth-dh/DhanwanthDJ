import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Link previews need a full address. Vercel provides its own; set SITE_URL anywhere else.
const host = process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '');

export default defineConfig({
  plugins: [react(), { name: 'site-url', transformIndexHtml: (html) => html.replaceAll('%SITE%', host.replace(/\/$/, '')) }],
  server: { port: 5173 },
  build: {
    target: 'es2020',
    assetsDir: '_app',
    chunkSizeWarningLimit: 900,
    rollupOptions: { output: { manualChunks: { three: ['three'] } } }
  }
});
