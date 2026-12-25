// Every model, picture and sound is fetched and checked before the game starts, so a weak line never leaves a night with no enemies in it.
// A file that fails or stalls is tried again, for as long as it takes. The files are kept on the device (public/sw.js hands them out),
// so the next visit only fetches what has changed. The list is written at build time (vite.config.js).
import { mobile, handheld } from './env.js';
// Only what this device will use: small textures or full ones, and the plain monuments only if the squeezed ones cannot be opened here
const open = typeof DecompressionStream !== 'undefined', small = (mobile || handheld) && typeof createImageBitmap !== 'undefined';
const wanted = ([u]) => !(small ? /^\/tex\/[^/]+\.jpg$/ : /^\/tex\/s\//).test(u) && !(open && u === '/models/landmarks.glb');
const unsqueeze = async (b) => { const h = new Uint8Array(await b.slice(0, 2).arrayBuffer()); return h[0] === 0x1f && h[1] === 0x8b ? new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).blob() : b; }; // a host may have unpacked it on the way
const BOX = 'lakhey-assets', STALL = 25000, wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function get(url, size, heard) {
  const c = new AbortController(); let t = setTimeout(() => c.abort(), STALL);
  try {
    const r = await fetch(url, { cache: 'no-cache', signal: c.signal }); if (!r.ok || /text\/html/.test(r.headers.get('content-type') || '')) throw new Error(`${r.status} ${url}`);
    const parts = [], rd = r.body.getReader(); let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; clearTimeout(t); t = setTimeout(() => c.abort(), STALL); parts.push(value); n += value.length; heard(Math.min(n, size)); }
    if (n < size && !r.headers.get('content-encoding')) throw new Error(`cut short ${url}`); return new Blob(parts, { type: r.headers.get('content-type') || '' });
  } finally { clearTimeout(t); }
}
// The music is not worth waiting for: it comes after the game has started, once, and only for those who have music switched on
const LATER = /^\/audio\//; let rest = [], kept = null;
export async function late(url) {
  const f = rest.find((q) => q[0] === url); if (!f) return; const old = await kept?.match(url).catch(() => null); if (old && old.headers.get('x-mark') === f[2]) return;
  try { const b = await get(url, f[1], () => {}); await kept?.put(url, new Response(b, { headers: { 'content-type': b.type || 'audio/mpeg', 'content-length': String(b.size), 'x-mark': f[2] } })); } catch (e) { console.warn('music not kept', e.message); }
}
export async function download(show) {
  if (import.meta.env.DEV) return;
  let list; for (let n = 0; !list; n++) { try { list = await (await fetch('/assets.json', { cache: 'no-cache' })).json(); } catch { show(0, 'Waiting for the connection'); await wait(Math.min(8000, 1000 + n * 1000)); } }
  let box = null; try { if (navigator.serviceWorker && window.caches) { await navigator.serviceWorker.register('/sw.js'); box = await caches.open(BOX); if (!navigator.serviceWorker.controller) await Promise.race([new Promise((ok) => navigator.serviceWorker.addEventListener('controllerchange', ok, { once: true })), wait(4000)]); navigator.storage?.persist?.(); } } catch (e) { console.warn('files will not be kept', e); }
  list = list.filter(wanted); rest = list.filter((f) => LATER.test(f[0])); list = list.filter((f) => !LATER.test(f[0])); kept = box; const wire = (f) => (box && open && f[3]) || f[1]; // bytes that have to cross the line
  const total = list.reduce((a, f) => a + wire(f), 0), have = new Map(), left = []; let trouble = 0;
  const tell = () => { let n = 0; for (const v of have.values()) n += v; show(n / total, trouble ? 'Weak connection, trying again' : `Downloading ${(n / 1048576).toFixed(0)} of ${(total / 1048576).toFixed(0)} MB`); };
  for (const f of list) { const [url, , mark] = f, old = await box?.match(url); if (old && old.headers.get('x-mark') === mark) have.set(url, wire(f)); else left.push(f); }
  tell();
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let f; (f = left.shift());) { const [url, size, mark] = f, packed = wire(f) !== size;
      for (let n = 0; ; n++) { try { let b = await get(packed ? `/z${url}.gz` : url, wire(f), (k) => { have.set(url, k); tell(); }); if (packed) { b = await unsqueeze(b); if (b.size !== size) throw new Error(`cut short ${url}`); } try { await box?.put(url, new Response(b, { headers: { 'content-type': /glb$/.test(url) ? 'model/gltf-binary' : /json$/.test(url) ? 'application/json' : b.type || 'application/octet-stream', 'content-length': String(b.size), 'x-mark': mark } })); } catch {} have.set(url, wire(f)); if (n) trouble--; tell(); break; } catch (e) { console.warn(e); if (!n) trouble++; have.set(url, 0); tell(); await wait(Math.min(10000, 800 * (n + 1))); } } }
  }));
}
