import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({ plugins: [react()], server: { port: 5179 }, preview: { port: 4179, strictPort: true, allowedHosts: ['.trycloudflare.com'] }, build: { target: 'esnext', chunkSizeWarningLimit: 3000 } });
