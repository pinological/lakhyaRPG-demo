// A rock pigeon, built here: plump body, shimmering neck, orange eye, two dark wing bars, pale rump, fanned tail and toed pink feet.
// Each vertex carries its colour ('tint') and whether it is a wing ('wing': -1, 0 or 1), which is what the flock's shader reads.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * Math.min(1, Math.max(0, t)));
const GREY = [.56, .6, .68], DARK = [.2, .22, .28], PALE = [.82, .84, .88], GREEN = [.16, .52, .42], PURPLE = [.46, .28, .58], PINK = [.78, .36, .34];

export function pigeon(low) {
  const parts = [];
  const add = (g, col, w = 0) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); if (!g.attributes.normal) g.computeVertexNormals(); const P = g.attributes.position, c = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) c.set(typeof col === 'function' ? col(P.getX(i), P.getY(i), P.getZ(i)) : col, i * 3); g.setAttribute('tint', new THREE.BufferAttribute(c, 3)); g.setAttribute('wing', new THREE.BufferAttribute(new Float32Array(P.count).fill(w), 1)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(P.count * 2), 2)); parts.push(g); };
  // rings along the line of a part: [z, height of the middle, half width, half height]
  const loft = (R, n, col) => { const pos = [], idx = []; for (const [z, y, rx, ry] of R) for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; pos.push(Math.sin(a) * rx, y - Math.cos(a) * ry, z); } for (let r = 0; r < R.length - 1; r++) for (let i = 0; i < n; i++) { const a = r * (n + 1) + i, b = a + n + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } const g = new THREE.BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); add(g, col); };
  const n = low ? 9 : 14, ball = (r, x, y, z, sx, sy, sz, col) => add(new THREE.SphereGeometry(r, low ? 8 : 12, low ? 6 : 9).scale(sx, sy, sz).translate(x, y, z), col);
  loft([[-.13, .102, .004, .004], [-.105, .1, .024, .02], [-.07, .097, .044, .038], [-.025, .096, .058, .054], [.02, .1, .061, .061], [.055, .11, .052, .055], [.08, .122, .036, .042], [.095, .13, .012, .016], [.101, .131, 0, 0]], n,
    (x, y, z) => (z < -.055 && y > .1 ? PALE : z < -.085 ? DARK : y > .12 ? mix(GREY, [.46, .5, .58], (y - .12) * 30) : y < .07 ? mix(GREY, PALE, (.07 - y) * 25) : GREY));
  loft([[.05, .122, .036, .036], [.072, .148, .03, .03], [.09, .172, .024, .024], [.1, .19, .022, .022]], n, (x, y) => (y < .132 ? GREY : y < .162 ? mix(GREEN, PURPLE, (y - .144) * 45) : mix(PURPLE, DARK, (y - .17) * 40))); // the neck, green going to purple
  ball(.029, 0, .197, .108, .92, .98, 1.12, [.34, .39, .48]);
  for (const k of [-1, 1]) { ball(.0085, k * .0245, .202, .118, .55, 1, 1, [.95, .5, .08]); ball(.0042, k * .0292, .202, .12, .5, 1, 1, [.04, .03, .03]); }
  add(new THREE.ConeGeometry(.0085, .034, 6).rotateX(Math.PI / 2 + .18).translate(0, .189, .152), (x, y, z) => (z > .158 ? DARK : [.32, .28, .28]));
  ball(.0075, 0, .1945, .139, 1.25, .8, 1.3, PALE); // the white knob over the beak
  // tail: a fan with a dark band near its end
  { const pos = [], idx = [], N = 6, L = [[-.11, .02], [-.165, .037], [-.2, .046], [-.215, .048]]; L.forEach(([z, w], r) => { for (let i = 0; i <= N; i++) { const u = i / N * 2 - 1; pos.push(u * w, .101 - r * .004 - u * u * .006, z - (r === 3 ? (1 - Math.abs(u)) * .008 : 0)); } }); for (let r = 0; r < L.length - 1; r++) for (let i = 0; i < N; i++) { const a = r * (N + 1) + i, b = a + N + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); add(g, (x, y, z) => (z < -.19 ? DARK : GREY)); }
  // legs and toes
  for (const k of [-1, 1]) { add(new THREE.CylinderGeometry(.0055, .0045, .055, 5).translate(k * .022, .033, 0), PINK); for (const [a, l] of [[0, .032], [.55, .026], [-.55, .026], [Math.PI, .018]]) add(new THREE.CylinderGeometry(.002, .0036, l, 4).rotateX(Math.PI / 2).translate(0, 0, l / 2).rotateY(a).translate(k * .022, .005, 0), PINK); }
  // wings, laid out open and flat: the shader folds them along the flanks. Pale cover, two dark bars, dark flight feathers with a ragged edge
  for (const k of [-1, 1]) { const S = low ? 8 : 12, C = 6, pos = [], idx = []; const front = (u) => .072 - u * u * .11, rear = (u, i) => -.092 + u * u * .02 - (u > .35 && i % 2 ? .016 : 0) + Math.max(0, u - .85) * .18;
    for (let i = 0; i <= S; i++) { const u = i / S; for (let j = 0; j <= C; j++) pos.push(k * u * .3, 0, front(u) + (Math.min(front(u) - .004, rear(u, i)) - front(u)) * j / C); }
    for (let i = 0; i < S; i++) for (let j = 0; j < C; j++) { const a = i * (C + 1) + j, b = a + C + 1; k > 0 ? idx.push(a, a + 1, b, a + 1, b + 1, b) : idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    add(g, (x, y, z) => { const u = Math.abs(x) / .3; if (u > .68) return mix(GREY, DARK, (u - .68) * 8); if (u < .55 && ((z < -.022 && z > -.044) || (z < -.062 && z > -.082))) return DARK; return z > .02 ? [.66, .7, .78] : PALE; }, k); }
  return mergeGeometries(parts);
}
