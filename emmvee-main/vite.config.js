import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const api = { '/api': 'http://127.0.0.1:3071' }; // deliveries server (server/index.js)

export default defineConfig({
  plugins: [react()],
  server: { proxy: api },
  preview: { proxy: api }
});
