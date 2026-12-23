import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
// every file under public, with its size and a fingerprint: what the loading screen must have before the game starts (src/game/download.js)
const list = () => ({ name: 'asset-list', apply: 'build', generateBundle() {
  const out = [], walk = (d) => { for (const n of readdirSync(d)) { const p = `${d}/${n}`; if (statSync(p).isDirectory()) walk(p); else if (/^public\/(models|tex|sfx|ui|audio|story|fonts)\//.test(p) && !/\.(txt|md)$/i.test(p)) { const b = readFileSync(p); out.push([p.slice(6), b.length, createHash('sha1').update(b).digest('hex').slice(0, 12)]); } } }; walk('public');
  this.emitFile({ type: 'asset', fileName: 'assets.json', source: JSON.stringify(out) });
} });
export default defineConfig({ plugins: [react(), list()], server: { port: 5179 }, preview: { port: 4179, strictPort: true, allowedHosts: ['.trycloudflare.com'] }, build: { target: 'esnext', chunkSizeWarningLimit: 3000 } });
