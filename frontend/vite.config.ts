import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // In development the API runs on :8080; the browser only ever talks to /api.
    proxy: { '/api': 'http://localhost:8080' },
  },
});
