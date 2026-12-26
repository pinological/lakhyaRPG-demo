// Light worked out ahead of time from one height map of the whole level: how much open sky every spot sees (ambient occlusion), how much
// sun its surroundings throw back at it, and pictures of the square and the court taken from inside, for puddles, the pond and gold to mirror.
import * as THREE from 'three/webgpu';
import { texture, cubeTexture, uniform, vec2, vec3, float, mix, smoothstep, positionWorld, normalWorldGeometry, normalView, positionViewDirection, reflectVector, getParallaxCorrectNormal } from 'three/tsl';
import { env, mobile } from './env.js';
import { SUN } from './sky.js';
import { TREES, DURBAR, HILL, ASON, INDRA, OLD } from './env.js';
export const C = .5, X0 = -86, Z0 = -98, W = 342, D = 296; // half-metre cells
const data = new Uint8Array(W * D * 4).fill(255), tex = new THREE.DataTexture(data, W, D); tex.magFilter = tex.minFilter = THREE.LinearFilter; for (let i = 0; i < W * D; i++) data[i * 4 + 1] = data[i * 4 + 2] = 0; tex.needsUpdate = true;
const at = (xz) => texture(tex, xz.sub(vec2(X0, Z0)).div(vec2(W * C, D * C)));
// 1 in the open, darker in corners, under eaves and along the foot of walls
export const skyAt = () => { const n = normalWorldGeometry, y = positionWorld.y, out = at(positionWorld.xz.add(n.xz.mul(.55))), here = at(positionWorld.xz), side = smoothstep(.75, .3, n.y.abs()), roofed = smoothstep(.7, 1.8, here.b.mul(16).sub(y)).mul(side.oneMinus()); return mix(here.r.mul(.62).add(.4).min(1), mix(out.r.mul(1.1).add(.36).min(1), float(1), smoothstep(0, 5, y)), side).mul(roofed.mul(-.4).add(1)); };
// warm light off sunlit paving, reaching a few metres up the walls around it
export const bounceAt = () => { const n = normalWorldGeometry; return vec3(1, .62, .4).mul(at(positionWorld.xz.add(n.xz.mul(1.2))).g).mul(smoothstep(7, .3, positionWorld.y)).mul(smoothstep(.9, .2, n.y)).mul(env.day).mul(.34); };

// where the old road runs: a round of flagstones where he dances, one road through the gate to the court, one across the square
export const LANE_X = 1.9, onRoad = (x, z) => { const k = Math.min(1, Math.max(0, (-14 - z) / 12)), cx = LANE_X * k * k * (3 - 2 * k), r = Math.hypot(x, z - 1.5); return Math.abs(x - cx) < 1.95 && z > -52 && z < 27 || Math.abs(z - 1.5) < 1.5 && Math.abs(x) < 26 || r < 5.4 || (Math.abs(z - DURBAR.z) < 1.9 && x > LANE_X + 9 && x < DURBAR.x + 11) || (Math.abs(x - DURBAR.x) < 6.6 && Math.abs(z - DURBAR.z) < 6.6) || (Math.abs(x - DURBAR.x - 3) < 1.7 && z > DURBAR.z && z < DURBAR.z + 13) || (Math.abs(x - DURBAR.x + 5.5) < 1.7 && z < DURBAR.z && z > DURBAR.z - 14) || (Math.abs(x - LANE_X) < 11.4 && Math.abs(z + 66.5) < 15.2 && !(Math.abs(x - LANE_X) < 8.6 && Math.abs(z + 66.5) < 12.4)) || (Math.abs(x - HILL.gate) < 1.8 && z > DURBAR.z && z < -26) || (Math.abs(x - HILL.x) < 2.5 && z > -28 && z < -13) || (Math.hypot(x - HILL.x, z + 27) < 6.2) || (Math.abs(z + 27) < 1.6 && x > 45 && x < 79) || (Math.abs(z - ASON.z) < 1.9 && x > ASON.x && x < LANE_X - 9) || (Math.abs(x - OLD.gate) < 1.9 && z > ASON.z && z < INDRA.z) || (Math.abs(z - OLD.west) < 1.7 && x > INDRA.x && x < -24) || Math.hypot(x - ASON.x, z - ASON.z) < 8.2 || Math.hypot(x - INDRA.x, z - INDRA.z) < 7.6 || (Math.abs(x - INDRA.x) < 1.8 && z > INDRA.z && z < OLD.west); };
export const LAWNS = [...TREES.map(([x, z]) => [x, z, 4.6]), [-22, 22, 5], [22, 22, 5], [22, -22, 4.4], [-22, -21, 4.4], [-8.5, 16.5, 2.4], [8.7, 17, 2.4], [-17, -5, 3], [17.5, -4, 3], [LANE_X - 16, -48.5, 5], [LANE_X + 16, -88, 5.5], [LANE_X + 17, -78, 4], [76, -89, 4], [38.5, -51.5, 3.6], [76.5, -50.6, 3], [39, -87.5, 3], [51.5, -52, 2.4], [47, -37.5, 4.5], [77, -36, 5], [66, -39.5, 3.4], [58, -39.8, 2.6], [54.5, -15.6, 2.6], [70, -15.8, 3], ...[[48.5, 3, 5.4], [75.5, 3, 5.4], [47, 14, 4.6], [77, 14, 4.6], [48.5, 27, 6.4], [75.5, 27, 6.4], [55, .6, 3.4], [69, .6, 3.4], [62, 31.6, 3], [52, -7, 2.9], [72, -7, 2.9], [46.6, -7, 2.8], [77.4, -7, 2.8]], ...[[-18.5, -18.5, 4], [18.5, -18, 3.6], [18.5, 18.5, 4], [-18.5, 18, 4.2]].flatMap(([x, z, r]) => [[ASON.x + x, ASON.z + z, r], [INDRA.x + x, INDRA.z + z, r]])];
export const inLawn = (x, z) => { let m = 0; for (const [a, b, r] of LAWNS) m = Math.max(m, 1 - Math.hypot(x - a, z - b) / r); return onRoad(x, z) ? 0 : m; };
// the same two masks painted into a texture: r road edge, g lawn
const GX = -90, GW = 420, GD = 340, gd = new Uint8Array(GW * GD * 4); { const L = new Float32Array(GW * GD), cell = (v, o, n) => Math.max(0, Math.min(n - 1, Math.floor((v - o) / .42))); for (const [a, b, r] of LAWNS) for (let j = cell(b - r, -100, GD); j <= cell(b + r, -100, GD); j++) for (let i = cell(a - r, GX, GW); i <= cell(a + r, GX, GW); i++) L[j * GW + i] = Math.max(L[j * GW + i], 1 - Math.hypot(GX + (i + .5) * .42 - a, -100 + (j + .5) * .42 - b) / r);
  for (let j = 0; j < GD; j++) for (let i = 0; i < GW; i++) { const x = GX + (i + .5) * .42, z = -100 + (j + .5) * .42; let n = 0; for (const [a, b] of [[-.14, -.14], [.14, -.14], [-.14, .14], [.14, .14]]) n += onRoad(x + a, z + b); const o = (j * GW + i) * 4; gd[o] = n * 63; gd[o + 1] = 255 * Math.min(1, Math.max(0, (onRoad(x, z) ? 0 : L[j * GW + i]) * 3 + .1 * Math.sin(x * 3.1) * Math.sin(z * 2.7))); gd[o + 3] = 255; } }
// 2 road, 1 lawn, 0 neither: the same picture, read back for the map
export const groundAt = (x, z) => { const i = Math.floor((x - GX) / .42), j = Math.floor((z + 100) / .42); if (i < 0 || j < 0 || i >= GW || j >= GD) return 0; const o = (j * GW + i) * 4; return gd[o] > 120 ? 2 : gd[o + 1] > 92 ? 1 : 0; };
export const paint = new THREE.DataTexture(gd, GW, GD); paint.magFilter = paint.minFilter = THREE.LinearFilter; paint.needsUpdate = true; export const paintAt = (xz) => texture(paint, xz.sub(vec2(GX, -100)).div(vec2(GW * .42, GD * .42)));

export class Field {
  constructor(world) { this.w = world; this.h = new Float32Array(W * D); this.sun = new Float32Array(W * D); this.wall = new Float32Array(W * D); this.fill(0, 0, W, D); }
  // heights: buildings by their body, not their eaves; `wall` is what surely blocks a view
  raise(p, a, b, c, d) {
    const hs = this.w.heights(), k = p.sc || 1, r = Math.hypot(p.hx, p.hz), g = p.name && hs[p.name], i0 = Math.max(a, Math.floor((p.x - r - X0) / C)), i1 = Math.min(c - 1, Math.ceil((p.x + r - X0) / C)), j0 = Math.max(b, Math.floor((p.z - r - Z0) / C)), j1 = Math.min(d - 1, Math.ceil((p.z + r - Z0) / C)), big = p.house || /^house/.test(p.name || '') || p.box; if (p === this.w.park.door) return;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = X0 + (i + .5) * C - p.x, z = Z0 + (j + .5) * C - p.z, u = x * p.c - z * p.n, v = x * p.n + z * p.c; if (Math.abs(u) > p.hx || Math.abs(v) > p.hz) continue; let y = p.h; if (g) { const m = Math.round((u / k - g.x0) / g.C), n = Math.round((v / k - g.z0) / g.C); y = m < 0 || n < 0 || m >= g.W || n >= g.D ? 0 : g.h[n * g.W + m] * k; if (y) y += p.y0 || 0; } const o = j * W + i; if (y > this.h[o]) this.h[o] = y; if (big && p.h > 3 && Math.abs(v) < p.hz - .3) this.wall[o] = Math.max(this.wall[o], Math.min(y, p.h * .7)); }
  }
  fill(a, b, c, d) {
    const h = this.h, { w } = this; for (let j = b; j < d; j++) { h.fill(0, j * W + a, j * W + c); this.wall.fill(0, j * W + a, j * W + c); } for (const p of [...w.blocks, ...w.street]) if (!p.state) this.raise(p, a, b, c, d); for (const t of TREES.map(([x, z]) => ({ x, z }))) for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const u = Math.floor((t.x - X0) / C) + i, v = Math.floor((t.z - Z0) / C) + j; if (Math.hypot(i, j) < 3 && u >= a && v >= b && u < c && v < d) h[v * W + u] = Math.max(h[v * W + u], .48); }
    const N = 12, steps = [1, 2, 3, 5, 8, 13, 20], sx = SUN.x / Math.hypot(SUN.x, SUN.z), sz = SUN.z / Math.hypot(SUN.x, SUN.z), up = SUN.y / Math.hypot(SUN.x, SUN.z), get = (i, j) => (i < 0 || j < 0 || i >= W || j >= D ? 0 : h[j * W + i]), dirs = Array.from({ length: N }, (_, q) => [Math.cos(q / N * 6.2832), Math.sin(q / N * 6.2832)]);
    for (let j = b; j < d; j++) for (let i = a; i < c; i++) { const o = j * W + i, y = h[o]; let s = 0; for (const [e, f] of dirs) { let m = 0; for (const t of steps) { const q = (get(Math.round(i + e * t), Math.round(j + f * t)) - y) / (t * C); if (q > m) m = q; } s += m * m / (1 + m * m); } data[o * 4] = 255 * Math.pow(1 - s / N, 1.15); data[o * 4 + 2] = Math.min(255, y * 16); let lit = 1; for (let t = 1; t < 44 && lit; t += t < 12 ? 1 : 2) if (get(Math.round(i + sx * t), Math.round(j + sz * t)) > y + t * C * up) lit = 0; this.sun[o] = y < 1.5 ? lit : 0; }
    const R = 4, A = (this.tmp ||= new Float32Array(W * D)); for (let j = Math.max(0, b - R); j < Math.min(D, d + R); j++) for (let i = a; i < c; i++) { let s = 0; for (let q = -R; q <= R; q++) s += this.sun[j * W + Math.min(W - 1, Math.max(0, i + q))]; A[j * W + i] = s / (R * 2 + 1); } for (let j = b; j < d; j++) for (let i = a; i < c; i++) { let s = 0; for (let q = -R; q <= R; q++) s += A[Math.min(D - 1, Math.max(0, j + q)) * W + i]; data[(j * W + i) * 4 + 1] = 255 * s / (R * 2 + 1); } tex.needsUpdate = true;
  }
  // something big fell or came back: work that corner out again
  touch(p) { const r = Math.max(p.hx, p.hz) + 7, i = (p.x - X0) / C, j = (p.z - Z0) / C, q = r / C; this.fill(Math.max(0, Math.floor(i - q)), Math.max(0, Math.floor(j - q)), Math.min(W, Math.ceil(i + q)), Math.min(D, Math.ceil(j + q))); }
}

// ---- reflection probes: the square by night and by day, the court by day
const side = mobile ? 64 : 256;
// the reflection pictures: six sides each, painted once (see bake) and loaded as files. Stored as the square root of the light, so bright lamps survive
const BRIGHT = 8, cube = () => { const t = new THREE.CubeTexture(Array.from({ length: 6 }, () => { const c = document.createElement('canvas'); c.width = c.height = side; c.getContext('2d').fillRect(0, 0, side, side); return c; })); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t; };
const P = { night: { t: cube(), p: [0, 2.4, 2] }, day: { t: cube(), p: [0, 2.4, 2] }, court: { t: cube(), p: [1.9, 1.6, -57] } }, on = uniform(0); export const probeK = uniform(1);
const boxed = (size, mid) => getParallaxCorrectNormal(reflectVector, vec3(...size), vec3(...mid)), take = (n, dir, l) => { const c = cubeTexture(P[n].t, dir, l).rgb; return c.mul(c).mul(BRIGHT); };
const fres = () => normalView.dot(positionViewDirection).clamp().oneMinus().pow(5).mul(.93).add(.07);
export const squareMirror = (blur) => { const d = boxed([54, 40, 54], [0, 9, 0]); return mix(take('night', d, blur), take('day', d, blur), env.day).mul(fres()).mul(on).mul(probeK).mul(smoothstep(-34, -27, positionWorld.z)); };
export const pondMirror = () => take('court', boxed([45, 40, 45], [1.9, 9, -70]), float(0)).mul(fres()).mul(on);
export const goldMirror = (l) => mix(take('night', reflectVector, l), take('day', reflectVector, l), env.day).mul(on);
export async function loadProbes() {
  await Promise.all(Object.keys(P).map((n) => new Promise((ok, no) => { const i = new Image(); i.onerror = no; i.onload = () => { P[n].t.image.forEach((c, k) => c.getContext('2d').drawImage(i, k * 256, 0, 256, 256, 0, 0, side, side)); P[n].t.needsUpdate = true; ok(); }; i.src = `/tex/probe_${n}.webp`; }))); on.value = 1;
}
// developer tool: paints the three pictures again after the square has changed. Returns a strip of six sides for each. See docs/design/light.md
export async function bake(E, hide) {
  const r = E.renderer, s = E.scene, was = hide.map((o) => o.visible), day = env.day.value, auto = E.moon.shadow.autoUpdate, out = {}, one = new THREE.PerspectiveCamera(-90, 1, .3, 260), rt = new THREE.CubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false }); hide.forEach((o) => { o.visible = false; }); on.value = 0; E.moon.shadow.autoUpdate = false;
  for (const n in P) {
    E.setDay(n !== 'night'); const c = new THREE.CubeCamera(.3, 260, rt), x = Object.assign(document.createElement('canvas'), { width: 1536, height: 256 }).getContext('2d'); c.position.set(...P[n].p); c.coordinateSystem = r.coordinateSystem; c.updateCoordinateSystem(); c.updateMatrixWorld(true); E.moon.shadow.needsUpdate = true;
    for (let i = 0; i < 6; i++) { c.children[i].matrixWorld.decompose(one.position, one.quaternion, one.scale); one.updateMatrixWorld(true); r.setRenderTarget(rt, i); r.render(s, one); const px = await r.readRenderTargetPixelsAsync(rt, 0, 0, 256, 256, 0, i), im = x.createImageData(256, 256); for (let k = 0; k < 65536 * 4; k++) im.data[k] = k % 4 === 3 ? 255 : Math.sqrt(Math.min(1, Math.max(0, THREE.DataUtils.fromHalfFloat(px[k])) / BRIGHT)) * 255; x.putImageData(im, i * 256, 0); } out[n] = x.canvas;
  }
  r.setRenderTarget(null); E.setDay(!!day); on.value = 1; E.moon.shadow.autoUpdate = auto; E.moon.shadow.needsUpdate = true; hide.forEach((o, i) => { o.visible = was[i]; }); rt.dispose(); return out;
}
