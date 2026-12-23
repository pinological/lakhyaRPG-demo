import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
// every file under public, with its size and a fingerprint: what the loading screen must have before the game starts (src/game/download.js)
const list = () => ({ name: 'asset-list', apply: 'build', generateBundle() {
  const out = [], walk = (d) => { for (const n of readdirSync(d)) { const p = `${d}/${n}`; if (statSync(p).isDirectory()) walk(p); else if (/^public\/(models|tex|sfx|ui|audio|story|fonts)\//.test(p) && !/\.(txt|md)$/i.test(p)) { const b = readFileSync(p); const f = [p.slice(6), b.length, createHash('sha1').update(b).digest('hex').slice(0, 12)];
    // models travel squeezed: the host does not do it for us (landmarks.bin is squeezed already)
    if (/^public\/models\/.*\.(glb|json|bin)$/.test(p) && !p.endsWith('landmarks.bin')) { const z = gzipSync(b, { level: 9 }); if (z.length < b.length * .85) { this.emitFile({ type: 'asset', fileName: `z${f[0]}.gz`, source: z }); f.push(z.length); } }
    out.push(f); } } }; walk('public');
  this.emitFile({ type: 'asset', fileName: 'assets.json', source: JSON.stringify(out) });
} });
export default defineConfig({ plugins: [react(), list()], server: { port: 5179 }, preview: { port: 4179, strictPort: true, allowedHosts: ['.trycloudflare.com'] }, build: { target: 'esnext', chunkSizeWarningLimit: 3000 } });
