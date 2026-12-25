import { useEffect, useRef } from 'react';
import { onRoad, inLawn } from './game/light.js';
import { PLACES } from './game/places.js';
import { saved } from './game/save.js';
// A round map that turns with the camera, so up is always ahead. The town is painted once from the real layout; only what moves is drawn again.
const X0 = -40, Z0 = -100, W = 128, H = 140, PX = 4, S = 336;
let town = null;
const box = (c, p, k, ox, oz, grow = 0) => { c.save(); c.translate((p.x - ox) * k, (p.z - oz) * k); c.transform(p.c, -p.n, p.n, p.c, 0, 0); c.beginPath(); c.rect(-(p.hx + grow) * k, -(p.hz + grow) * k, (p.hx + grow) * 2 * k, (p.hz + grow) * 2 * k); };
function paint(w) {
  const o = document.createElement('canvas'); o.width = W * PX; o.height = H * PX; const c = o.getContext('2d'); c.fillStyle = '#3b2a2b'; c.fillRect(0, 0, o.width, o.height);
  for (let j = 0; j < H * 2; j++) for (let i = 0; i < W * 2; i++) { const x = X0 + i / 2 + .25, z = Z0 + j / 2 + .25, g = inLawn(x, z) > .12, r = onRoad(x, z); if (g || r) { c.fillStyle = r ? '#7d6a60' : '#4c6b3c'; c.fillRect(i * 2, j * 2, 2.5, 2.5); } }
  for (const p of w.solids) if (p.box && !p.name && p.hx > 15) { box(c, p, PX, X0, Z0); c.fillStyle = p.h > 4 ? '#5d7a45' : '#4c6b3c'; c.fill(); c.restore(); }
  const big = /swayambhu|vajra|maruganesh|basantapur|gaddi|kumari|kastha|shivaparvati|pagoda|shrine|bhairav|bigbell|chaitya/; for (const p of w.solids) { if (!p.name || p.h < .8) continue; const b = big.test(p.name); box(c, p, PX, X0, Z0, .3); c.fillStyle = b ? '#c9803a' : /hiti/.test(p.name) ? '#4f93a3' : '#241617'; c.fill(); if (b) { c.strokeStyle = '#ffd98a'; c.lineWidth = 1.5; c.stroke(); } c.restore(); } return o;
}
export function MiniMap({ eng }) {
  const ref = useRef();
  useEffect(() => {
    const t = setInterval(() => {
      const g = eng.current, c = ref.current?.getContext('2d'); if (!g?.world || !c || g.paused) return; const cat = g.cat.on, P = (cat ? g.kali : g.player).pos, k = S / (cat ? 58 : 66), R = S / 2 - 9, yaw = g.cam.yaw, cs = Math.cos(yaw), sn = Math.sin(yaw), M = S / 2; town ||= paint(g.world);
      const at = (x, z) => { const a = x - P.x, b = z - P.z; return [(a * cs - b * sn) * k, (a * sn + b * cs) * k]; }, rim = (q, m = 13) => { const d = Math.hypot(q[0], q[1]), l = R - m; return d > l ? [q[0] / d * l, q[1] / d * l, Math.atan2(q[1], q[0])] : q; };
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, S, S); c.save(); c.beginPath(); c.arc(M, M, R, 0, 7); c.clip(); c.fillStyle = '#1c1214'; c.fillRect(0, 0, S, S); c.translate(M, M); c.save(); c.rotate(yaw); c.imageSmoothingEnabled = true; c.drawImage(town, (X0 - P.x) * k, (Z0 - P.z) * k, W * k, H * k);
      const blink = Math.floor(performance.now() / 180) % 2; for (const p of g.world.props) { if (!p.house) continue; if (g.run.on) p.alarm = Math.max(0, (p.alarm || 0) - .06); if (Math.hypot(p.x - P.x, p.z - P.z) > 40) continue; box(c, p, k, P.x, P.z, -.1); c.fillStyle = p.state ? '#57302a' : p.alarm > 0 && blink ? '#ff4a34' : g.run.on ? `hsl(${8 + 32 * Math.max(0, p.hp / p.max)} 72% 58%)` : '#b9774a'; c.fill(); c.strokeStyle = '#1c1214'; c.lineWidth = 2; c.stroke(); c.restore(); } c.restore();
      const arrow = (q, col) => { c.save(); c.translate(q[0], q[1]); c.rotate(q[2]); c.fillStyle = col; c.strokeStyle = '#1c1214'; c.lineWidth = 3; c.beginPath(); c.moveTo(12, 0); c.lineTo(-7, -9); c.lineTo(-7, 9); c.closePath(); c.stroke(); c.fill(); c.restore(); }, dot = (q, r, col) => { c.beginPath(); c.arc(q[0], q[1], r, 0, 7); c.fillStyle = col; c.fill(); c.strokeStyle = '#1c1214'; c.lineWidth = 2.5; c.stroke(); };
      if (g.run.on) for (const p of g.world.props) if (p.house && p.alarm > 0 && !p.state) { const q = rim(at(p.x, p.z)); if (q.length > 2) arrow(q, '#ff5a3c'); } // a house under attack beyond the edge
      for (const s of g.spirits.list) { if (s.st === 'dead') continue; const q = rim(at(s.x, s.z), s.boss ? 20 : 9); dot(q, s.boss ? 13 : s.mini ? 3 : q.length > 2 ? 4.5 : 7, s.kind === 'khyah' ? '#c79bff' : s.kind === 'jakari' ? '#63e38a' : s.kind === 'lakhey' ? '#ff9a4a' : s.kind === 'masan' ? '#d9d4cc' : s.kind === 'banjhankrini' ? '#d8f04a' : '#9fd8ff'); if (s.boss) dot(q, 5, '#ff4a34'); if (s.home && !s.home.state) { c.beginPath(); c.arc(q[0], q[1], 13, 0, 7); c.strokeStyle = '#ff3b1f'; c.lineWidth = 4; c.stroke(); } }
      if (g.run.on) for (const h of g.herbs) { const q = rim(at(h.x, h.z), 12); dot(q, 9, '#2fbf62'); c.fillStyle = '#eafff0'; c.fillRect(q[0] - 2, q[1] - 6, 4, 12); c.fillRect(q[0] - 6, q[1] - 2, 12, 4); }
      if (cat) { const f = saved().places, L = PLACES.map((p) => [p, Math.hypot(p.at[0] - P.x, p.at[1] - P.z)]).filter(([p]) => !f.includes(p.id)).sort((a, b) => a[1] - b[1]); L.forEach(([p, d], i) => { const q = rim(at(...p.at), 14); if (q.length > 2 && i) return; if (q.length > 2) return arrow(q, '#ffd05a'); c.save(); c.translate(q[0], q[1]); c.rotate(Math.PI / 4); c.fillStyle = '#ffd05a'; c.strokeStyle = '#1c1214'; c.lineWidth = 2.5; c.fillRect(-7, -7, 14, 14); c.strokeRect(-7, -7, 14, 14); c.restore(); }); }
      { const o = cat ? g.player : g.kali, q = rim(at(o.pos.x, o.pos.z), 12); if (cat) dot(q, 8, '#ff7a2c'); else { c.fillStyle = '#fff'; c.strokeStyle = '#8c5cf0'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(q[0] - 9, q[1] - 11); c.lineTo(q[0] - 3, q[1] - 6); c.lineTo(q[0] + 3, q[1] - 6); c.lineTo(q[0] + 9, q[1] - 11); c.lineTo(q[0] + 9, q[1] + 2); c.arc(q[0], q[1] + 1, 9, 0, Math.PI); c.closePath(); c.stroke(); c.fill(); } } // a cat's head
      { const a = (cat ? g.cat : g.player).yaw - yaw + Math.PI; c.save(); const v = c.createRadialGradient(0, 0, 4, 0, 0, 80); v.addColorStop(0, '#ffe9b855'); v.addColorStop(1, '#ffe9b800'); c.fillStyle = v; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 80, -Math.PI / 2 - .5, -Math.PI / 2 + .5); c.fill(); c.rotate(-a); c.fillStyle = cat ? '#b98cff' : '#ff7a2c'; c.strokeStyle = '#fff6e4'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -15); c.lineTo(11, 11); c.lineTo(0, 5); c.lineTo(-11, 11); c.closePath(); c.fill(); c.stroke(); c.restore(); }
      c.restore(); c.save(); c.translate(M, M); c.strokeStyle = '#1c1214'; c.lineWidth = 9; c.beginPath(); c.arc(0, 0, R, 0, 7); c.stroke(); c.strokeStyle = '#d9a441'; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, R, 0, 7); c.stroke(); c.rotate(yaw); c.fillStyle = '#d9a441'; c.beginPath(); c.moveTo(0, -R - 8); c.lineTo(9, -R + 8); c.lineTo(-9, -R + 8); c.fill(); c.restore();
    }, 50); return () => clearInterval(t); }, []);
  return <><canvas ref={ref} className="map" width={S} height={S} aria-label="Map" /><i className="mapring" /></>;
}
