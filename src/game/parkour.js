// Everything a cat can climb that is not a house: a second court with a pond and a tall temple behind the north gate, prayer-flag ropes to
// balance on, bamboo towers, awnings that bounce, and three timed runs through marigold hoops.
import * as THREE from 'three/webgpu';
import { mala, petals } from './marigold.js';
import { texture, attribute, positionGeometry, normalGeometry, positionWorld, vec2, vec3, float, sin, cos, mix, smoothstep, time, varying, transformNormalToView, uniform, uv, length, atan } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { env, mobile } from './env.js';
import { pondMirror } from './light.js';
import { DURBAR, HILL } from './env.js';
import { shaded } from './landmarks.js';
import { noiseTex } from './lite.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), P = Math.PI;
export const LANE = 1.9, COURT = { x: LANE, z: -70, r: 21.6 }; // the lane runs north from the gate; the court lies beyond it
const POND = { x: LANE, z: -59.5, hx: 7, hz: 4.6 };
const flat = (o = {}) => (mobile ? new THREE.MeshLambertNodeMaterial(o) : new THREE.MeshStandardNodeMaterial({ roughness: .8, ...o }));
// a box whose texture is measured in metres
function box(w, h, d, x = 0, y = 0, z = 0, ry = 0) { const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) Math.abs(n.getY(i)) > .5 ? u.setXY(i, p.getX(i), p.getZ(i)) : u.setXY(i, Math.abs(n.getX(i)) > .5 ? p.getZ(i) : p.getX(i), p.getY(i)); return g.rotateY(ry).translate(x, y, z); }

const area = (x, z) => (x > 38.5 && z > -45.5 ? 4 : z > -38 ? (x < 0 ? 0 : 1) : x < 27 ? 2 : 3);
export class Parkour {
  constructor(world, scene) { this.w = world; this.scene = scene; this.decks = []; this.ropes = []; this.geo = {}; this.poles = []; this._court(); }
  // kept apart by area, so an area behind you or far away is not drawn
  put(mat, g) { g.computeBoundingSphere(); const c = g.boundingSphere.center; (this.geo[mat + '|' + area(c.x, c.z)] ||= []).push(g); }
  block(x, z, hx, hz, h, mat, y0 = 0) { this.w.solids.push({ x, z, hx, hz, h, c: 1, n: 0, state: 0, solid: 1, box: 1, s: {} }); this.put(mat, box(hx * 2, h - y0, hz * 2, x, (h + y0) / 2, z)); return this.w.solids.at(-1); }
  deck(x, z, y, hx = .75, hz = .75, legs = true, ry = 0) { this.decks.push({ x, z, y, hx, hz, c: Math.cos(ry), n: Math.sin(ry) }); const N = Math.round(hx * 2 / .19); for (let i = 0; i < N; i++) { const u = (i + .5) / N * hx * 2 - hx, g = new THREE.CylinderGeometry(.085, .085, hz * 2 + .16, 7).rotateX(P / 2).translate(u, y - .085, 0); g.rotateY(ry).translate(x, 0, z); this.put('bamboo', g); } if (legs) for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) this.pole(x + a * (hx - .08), z + b * (hz - .08), y + .05); }
  pole(x, z, h, r = .055) { this.put('bamboo', new THREE.CylinderGeometry(r * .85, r, h, 7).translate(x, h / 2, z)); }
  awning(x, z, y, hx, hz, ry = 0) { this.decks.push({ x, z, y, hx, hz, c: Math.cos(ry), n: Math.sin(ry), bounce: 1 }); const g = new THREE.PlaneGeometry(hx * 2, hz * 2, 10, 6).rotateX(-P / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, y - .02 - .13 * (1 - (p.getX(i) / hx) ** 2) * (1 - (p.getZ(i) / hz) ** 2)); g.computeVertexNormals(); this.put('awning', g.rotateY(ry).translate(x, 0, z)); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const c = Math.cos(ry), s = Math.sin(ry), u = a * hx, v = b * hz; this.pole(x + u * c + v * s, z - u * s + v * c, y + .06, .04); } }
  rope(a, b, sag = .8, walk = true) { const r = { a, b, sag, rope: 1, dx: b.x - a.x, dz: b.z - a.z }; r.l2 = r.dx * r.dx + r.dz * r.dz; r.l = Math.sqrt(r.l2); r.at = (t, o = V()) => o.set(a.x + r.dx * t, a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t), a.z + r.dz * t); r.walk = walk; this.ropes.push(r); const n = Math.ceil(r.l * 1.2), cv = new THREE.CatmullRomCurve3(Array.from({ length: n + 1 }, (_, i) => r.at(i / n).add(V(0, -.03, 0)))); this.put('cord', new THREE.TubeGeometry(cv, n, walk ? .035 : .012, 5)); return r; }
  // top of the walkable things over a point
  over(x, z, each) {
    for (const d of this.decks) { const a = x - d.x, b = z - d.z; if (Math.abs(a) > 4 || Math.abs(b) > 4) continue; if (Math.abs(a * d.c - b * d.n) < d.hx + .05 && Math.abs(a * d.n + b * d.c) < d.hz + .05) each(d.y, d, false); }
    for (const r of this.ropes) { if (!r.walk) continue; const a = x - r.a.x, b = z - r.a.z, t = (a * r.dx + b * r.dz) / r.l2; if (t < 0 || t > 1) continue; if (Math.abs(a * r.dz - b * r.dx) / r.l < .2) each(r.a.y + (r.b.y - r.a.y) * t - r.sag * 4 * t * (1 - t), r, false); }
    if (z < POND.z + POND.hz && z > POND.z - POND.hz && Math.abs(x - POND.x) < POND.hx) each(.1, this.water, false);
  }
  _court() {
    const W = this.w, X = LANE, C = COURT; this.water = { water: 1 }; const fix = (n, x, z, ry = 0, s = 1, y = 0) => W.fix(n, x, z, ry, s, y);
    // the gate: two brick piers and a beam that joins the roofs
    for (const s of [-1, 1]) this.block(X + s * 3.55, -26.6, .95, 1.2, 4.6, 'brick'); this.put('wood', box(9.2, .5, 1.5, X, 4.85, -26.6)); this.decks.push({ x: X, z: -26.6, y: 5.1, hx: 4.6, hz: .75, c: 1, n: 0 }); this.put('stone', box(9.4, .1, 1.7, X, 5.13, -26.6)); for (const s of [-1, 1]) this.put('gold', new THREE.ConeGeometry(.16, .6, 10).translate(X + s * 3.5, 5.45, -26.6));
    this.door = { x: X, z: -26.9, hx: 2.6, hz: .2, h: 4.5, c: 1, n: 0, state: 0, solid: 1, box: 1, s: {} }; W.solids.push(this.door); this.gate2 = { x: 29.5, z: DURBAR.z, hx: .2, hz: 2.6, h: 4.5, c: 1, n: 0, state: 0, solid: 1, box: 1, s: {} }; W.solids.push(this.gate2); this.gates = [Object.assign(this.door, { label: 'north gate', to: 1 }), Object.assign(this.gate2, { label: 'palace gate', to: 2 })]; this.gate3 = { x: HILL.gate, z: -46.9, hx: 2.6, hz: .2, h: 4.5, c: 1, n: 0, state: 0, solid: 1, box: 1, s: {}, label: 'hill gate', to: 3 }; W.solids.push(this.gate3); this.gates.push(this.gate3); for (const g of this.gates) g.hp = g.max = 70; this.doorG = [box(2.55, 4.4, .16, X - 1.3, 2.2, -26.9), box(2.55, 4.4, .16, X + 1.3, 2.2, -26.9), ...[-1, 1].flatMap((s) => [.7, 1.9, 3.1].map((y) => box(2.2, .14, .1, X + s * 1.3, y, -26.76)))];
    // lane
    for (const s of [-1, 1]) [-31, -37.1, -43.2].forEach((z, i) => fix(i === 1 ? 'house2' : 'house0', X + s * 3.75, z, -s * P / 2)); this.rope(V(X - 2.5, 5.2, -34), V(X + 2.5, 5.2, -34), .5, false); this.rope(V(X - 2.5, 5, -40), V(X + 2.5, 5, -40), .5, false);
    // houses round the court
    const row = (ox, oz, ax, az, ry, skip) => { let u = -22.4, i = 0; const seq = ['house1', 'house3', 'house0', 'house1', 'house2', 'house3', 'house0', 'house1']; while (u < 22) { const n = seq[(i++ + Math.abs(Math.round(ox + oz))) % 8], w = W.A.man[n].w + .06; const g = skip === true ? 0 : skip; if (g !== undefined && u + w > g - 4.95 && u < g + 4.95) { if (u < g - 5.1) { fix('house2', ox + ax * (g - 4.95 - 2.5), oz + az * (g - 4.95 - 2.5), ry); } u = g + 4.95; continue; } fix(n, ox + ax * (u + w / 2), oz + az * (u + w / 2), ry); u += w; } };
    row(C.x, C.z + 22.9, 1, 0, P, true); row(C.x, C.z - 22.9, 1, 0, 0); row(C.x - 23, C.z, 0, 1, P / 2); row(C.x + 23, C.z, 0, 1, -P / 2, true); this._durbar(fix, row); this._hill(fix);
    fix('pagoda', X, -78.5, 0, 1.7); fix('shrine', X - 14.5, -59, P / 2, 1.15); fix('shrine', X + 14.5, -59, -P / 2, 1.15); fix('chaitya', X - 9.6, -68.5, 0, 1.7); fix('chaitya', X + 9.6, -68.5, 0, 1.7); fix('bell', X - 14, -76, P / 2); fix('lantern', X - 8.4, -54, 0); fix('lantern', X + 8.4, -54, 0); fix('lantern', X - 8.4, -65.3, 0); fix('lantern', X + 8.4, -65.3, 0); fix('stall', X + 15, -72, -P / 2); fix('wall', X - 12.5, -51.5, 0); fix('wall', X + 12.5, -51.5, 0);
    // the pond: a low stone rim, still water, lotus leaves big enough to hop across
    const p = POND; for (const s of [-1, 1]) { this.block(p.x, p.z + s * (p.hz + .3), p.hx + .6, .3, .34, 'stone'); this.block(p.x + s * (p.hx + .3), p.z, .3, p.hz, .34, 'stone'); }
    this.pads = [[-5, 3.3], [-3.6, 1.7], [-1.9, 2.5], [-.4, .9], [1.4, 1.6], [2.8, -.2], [1.2, -1.6], [3.1, -3], [5.2, -1.6], [-4.8, -1.2], [-2.6, -2.6]].map(([x, z], i) => ({ x: p.x + x, z: p.z + z, r: .55 + (i % 3) * .07 })); for (const q of this.pads) this.decks.push({ x: q.x, z: q.z, y: .19, hx: q.r * .8, hz: q.r * .8, c: 1, n: 0, pad: 1 });
  }
  // the Basantapur court: the landmarks stand closer together than in Kathmandu, but each faces the square the way it does there
  _durbar(fix, row) {
    const D = DURBAR, W = this.w, d = (n, x, z, ry = 0, s = 1) => { fix(n, D.x + x, D.z + z, ry, s); return W.solids.at(-1); }, guard = (q) => { if (Math.abs(q.n) > .5) [q.hx, q.hz] = [q.hz, q.hx]; q.box = q.holy = 1; q.h = 9; };
    fix('house3', 29.5, D.z - 3.75, 0); fix('house3', 29.5, D.z + 3.75, P); row(D.x - 23, D.z, 0, 1, P / 2, true); row(D.x + 23, D.z, 0, 1, -P / 2); row(D.x, D.z - 23, 1, 0, 0); row(D.x, D.z + 23, 1, 0, P, HILL.gate - D.x);
    d('dabali', 0, 0); d('basantapur', 14.6, -1, -P / 2); d('gaddi', -6.5, -17.3); d('kumari', 3, 16.5, P); d('shivaparvati', 14.5, 13.5, -P / 2); d('bigbell', -16.5, -8.5); d('hiti', 15.4, -14.5, -P / 2); d('chaitya', -4.6, 9.6, 0, 1.4); d('chaitya', 8.5, -9.5, 0, 1.2);
    guard(d('bhairav', 6.5, -18)); guard(d('hanuman', 9.4, 5.5, -P / 2)); guard(d('column', -5.5, -7.5)); const k = d('kastha', -12.5, 10.5); k.hx = k.hz = .95; k.holy = 1; for (const a of [-2.2, 2.2]) for (const b of [-2.2, 2.2]) this.decks.push({ x: k.x + a, z: k.z + b, y: .42, hx: 2.25, hz: 2.25, c: 1, n: 0 });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (i % 3 === 0 || j % 3 === 0) W.solids.push({ x: k.x - 3.6 + i * 2.4, z: k.z - 3.6 + j * 2.4, hx: .18, hz: .18, h: 3.4, c: 1, n: 0, state: 0, solid: 1, box: 1, holy: 1, s: {} });
    for (const [x, z] of [[-4.9, -4.9], [4.9, -4.9], [-4.9, 4.9], [4.9, 4.9]]) d('lantern', x, z); d('stall', -18.4, 3.4, P / 2);
    this.put('wood', new THREE.CylinderGeometry(.07, .13, 13, 8).translate(D.x + 7.2, 6.5, D.z - 5)); this.put('gold', new THREE.SphereGeometry(.16, 10, 7).translate(D.x + 7.2, 13.1, D.z - 5)); this.put('stone', new THREE.CylinderGeometry(.5, .6, .4, 10).translate(D.x + 7.2, .2, D.z - 5)); // the pole raised for Indra Jatra
  }
  // Swayambhu hill. Below: a level forecourt with the small golden Ganesh of Maru. Then the stairs with their lions, the thunderbolt at the head of
  // them, and the stupa whose eyes look out over the whole valley. The parapet at the top faces north, to the snows
  _hill(fix) {
    const { x: X, stupa: SZ, low: L, top: T, gate: G } = HILL, W = this.w, holy = (n, x, z, ry, s, y) => { fix(n, x, z, ry, s, y); W.solids.at(-1).holy = 1; return W.solids.at(-1); };
    for (const s of [-1, 1]) fix('house2', G + s * 5.05, -46.2, -s * P / 2); this.put('wood', box(5.4, .5, 1, G, 4.75, -46.9)); this.put('stone', box(5.6, .1, 1.2, G, 5.05, -46.9)); for (const s of [-1, 1]) this.put('gold', new THREE.ConeGeometry(.14, .5, 10).translate(G + s * 2.3, 5.35, -46.9));
    // low walls round the forecourt, topped with stone
    const wall = (x, z, hx, hz, h = 1.15) => { this.block(x, z, hx, hz, h, 'brick'); this.put('stone', box(hx * 2 + .16, .09, hz * 2 + .16, x, h + .04, z)); }; wall(42.6, -28.4, .22, 14.4); wall(81.4, -28.4, .22, 14.4); wall(45.4, -43, 3, .22); wall(69, -43, 12.6, .22);
    // two terraces cut into the hill, and the stairs up the middle
    this.block(X, -7, 19.2, 3.4, L, 'brick'); this.block(X, 15.8, 19.2, 19.4, T, 'brick'); this.put('turf', box(38.4, .05, 6.8, X, L + .01, -7)); this.put('turf', box(38.4, .05, 38.8, X, T + .01, 15.8)); this.put('stone', box(38.7, .16, .5, X, L + .02, -10.3)); this.put('stone', box(38.7, .16, .5, X, T + .02, -3.5));
    const N1 = 8, N2 = 9, step = (i, n, z0, z1, a, b) => { const d = (z1 - z0) / n, y = a + (b - a) * (i + 1) / n; this.block(X, z0 + d * (i + .5), 2.7, d / 2 + .01, y, 'stone', Math.max(0, y - .4)); }; for (let i = 0; i < N1; i++) step(i, N1, -14, -10.4, 0, L); for (let i = 0; i < N2; i++) step(i, N2, -7.6, -3.6, L, T);
    for (const s of [-1, 1]) { this.block(X + s * 2.95, -12.2, .25, 1.8, L + .42, 'brick'); this.block(X + s * 2.95, -5.6, .25, 2, T + .42, 'brick'); this.put('stone', box(.6, .1, 3.7, X + s * 2.95, L + .46, -12.2)); this.put('stone', box(.6, .1, 4.1, X + s * 2.95, T + .46, -5.6)); this.block(X + s * 11.2, -3.35, 8, .2, T + .5, 'brick'); this.put('stone', box(16.2, .09, .54, X + s * 11.2, T + .54, -3.35)); }
    // paving: a ring to walk round the stupa clockwise, and a way to it from the stairs
    { const g = new THREE.CylinderGeometry(11.4, 11.4, .06, 48).translate(X, T + .035, SZ), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i), p.getZ(i)); this.put('stone', g); this.put('stone', box(6, .06, 11, X, T + .034, 2)); }
    holy('swayambhu', X, SZ, 0, 1, 0); holy('vajra', X, 1.7, P / 2, 1, 0); const ga = holy('maruganesh', 73.6, -31, -P / 2, 1.1); ga.box = 1; ga.h = 9; for (const s of [-1, 1]) fix('guardian', X + s * 4.2, -15.3, P, 1.1); for (const [x, z, k] of [[-13.5, 3.4, 1.5], [13.5, 3.4, 1.5], [-15.5, 26, 1.3], [15.5, 26, 1.3], [-14.8, 14.5, 1], [14.8, 14.5, 1]]) holy('chaitya', X + x, z, 0, k, T);
    for (const [x, z] of [[-6, 10.5], [6, 10.5], [-14, 3], [14, 3], [-13, -10], [13, -10]]) fix('lantern', X + x, HILL.z + z); for (const s of [-1, 1]) { fix('lantern', X + s * 5.2, -.6, 0, 1, T); fix('lantern', X + s * 12, 10, 0, 1, T); } fix('stall', 45, -30.5, P / 2);
    for (const [x, z] of [[-17.5, -1.8], [17.5, -1.8], [-17.5, 32.5], [17.5, 32.5]]) { this.pole(X + x, z, T + 4.6, .07); this.rope(V(X, T + 13.2, SZ), V(X + x, T + 4.5, z), 2.2, false); } this.rope(V(X - 17.5, T + 4.5, -1.8), V(X + 17.5, T + 4.5, -1.8), 1.7, false); this.rope(V(G - 2.4, 4.9, -44.4), V(G + 2.4, 4.9, -44.4), .4, false);
  }
  // needs roof heights, so it runs once the props are all placed
  finish() {
    const W = this.w, top = (x, z) => { let h = 0; W.over(x, z, (y, q) => { if (!q.rope && y > h) h = y; }); return h; }, at = (x, z, up = .04) => V(x, top(x, z) + up, z), X = LANE;
    // west side: wall, platform, rope, temple
    this.deck(-12.9, 1.2, 2.2); this.r1 = this.rope(V(-12.9, 2.24, .5), at(-10.05, -11.05), .55); this.r2 = this.rope(at(-10.85, -11.85), at(11.85, -10.85), 1.15); this.r3 = this.rope(at(10.95, -9.95), at(13.35, 6.85), .8);
    // bamboo towers up to the roofs, west and east
    [[-22.6, 11.4, 1.5], [-22.6, 9.5, 3], [-22.6, 7.6, 4.5], [-23.4, 5.7, 6.1]].forEach(([x, z, y]) => this.deck(x, z, y)); this.r4 = this.rope(V(-21.9, 4.54, 7.6), at(-12.9, 8.4), .5); [[22.7, -12.2, 1.5], [22.7, -14.1, 3], [22.7, -16, 4.5], [23.4, -17.9, 6.1]].forEach(([x, z, y]) => this.deck(x, z, y));
    this.awning(-7, -23.9, 2.6, 1.7, 1); this.awning(11, -23.9, 2.6, 1.7, 1); this.awning(-23.9, -10.4, 2.6, 1.7, 1, P / 2); this.awning(X - 9, -49.6, 2.7, 1.7, 1); this.awning(X + 9, -49.6, 2.7, 1.7, 1);
    // court: ropes from the roofs to the great temple
    this.r5 = this.rope(at(X - 9.5, -47.6), at(X - 3, -75.4), 1.3); this.r6 = this.rope(at(X + 3, -75.4), at(X + 23, -64), 1.1); [[X + 19, -84, 1.5], [X + 19, -85.9, 3], [X + 19, -87.8, 4.5], [X + 19.6, -89.7, 6.1]].forEach(([x, z, y]) => this.deck(x, z, y));
    this.deck(X + 3.5, -72.5, 4.3, .8, .7); this.deck(X + 2.9, -73.9, 8.4, .7, .6); // scaffolding up the great temple
    { const D = DURBAR, q = (x, z) => at(D.x + x, D.z + z); [[-14.9, -13.4, 1.5], [-14.9, -15.3, 3], [-14.9, -17.2, 4.5], [-14.9, -19.1, 6.1]].forEach(([x, z, y]) => this.deck(D.x + x, D.z + z, y)); this.r7 = this.rope(q(.2, -16.8), q(11.2, -4), .9); this.r8 = this.rope(q(-10.5, -16), q(-12.5, 6.6), 1.2); this.r9 = this.rope(q(-8.8, 11.2), q(-1.4, 16), .5); this.awning(D.x - 19.6, D.z + 17.5, 2.6, 1.7, 1, P / 2); for (const [a, b] of [[V(D.x + 7.2, 12.9, D.z - 5), q(-14, -21.6)], [V(D.x + 7.2, 12.9, D.z - 5), q(-21.8, 8.5)], [V(D.x + 7.2, 12.9, D.z - 5), q(6, 21.6)], [V(D.x + 7.2, 12.9, D.z - 5), q(21.8, -13)], [V(28, 5.6, D.z - 2.5), V(28, 5.6, D.z + 2.5)], [V(31.5, 5.4, D.z - 2.5), V(31.5, 5.4, D.z + 2.5)]]) this.rope(a, b, a.y > 8 ? 1.5 : .45, false); }
    // flags too high to reach, only for the eye
    const pw = V(-12.5, 9.2, -13.5), pe = V(13.5, 9.2, -12.5); for (const [a, b] of [[pw, at(-25.4, 2.3)], [pw, at(-15.5, -25.4)], [pe, at(25.4, -.2)], [pe, at(11, -25.4)], [V(X, 15.6, -78.5), at(X - 22, -58)], [V(X, 15.6, -78.5), at(X + 22, -80)], [V(X, 15.6, -78.5), at(X + 9, -48)]]) this.rope(a, b, 1.4, false);
    this._meshes(); this._flags(); this._pond(); this._runs(top);
  }
  _meshes() {
    const M = this.w.mat, bamboo = flat(); { const y = positionGeometry; bamboo.colorNode = mix(vec3(.2, .13, .045), vec3(.44, .3, .11), sin(y.x.mul(31).add(y.z.mul(23))).mul(.5).add(.5)).mul(smoothstep(.0, .035, y.y.mul(2.6).fract()).mul(.45).add(.55)); }
    const cord = flat(); cord.colorNode = vec3(.32, .22, .12); const awn = flat({ side: THREE.DoubleSide }); awn.colorNode = mix(vec3(.55, .02, .02), vec3(.8, .62, .3), smoothstep(-.1, .1, sin(uv().x.mul(38)))); const mats = { bamboo, cord, awning: awn, brick: M.brick, wood: M.wood, stone: M.stone, gold: M.gold, turf: flat() }; { const w = positionWorld.xz, a = texture(noiseTex(), w.mul(.09)).g, b = texture(noiseTex(), w.mul(.41)).r; mats.turf.colorNode = mix(vec3(.052, .085, .016), vec3(.12, .15, .03), a.mul(.7).add(b.mul(.35))); }
    for (const k in this.geo) { const g = shaded(mergeGeometries(this.geo[k].map((q) => (q.index ? q.toNonIndexed() : q)))), m = new THREE.Mesh(g, mats[k.split('|')[0]]); m.castShadow = m.receiveShadow = true; m.userData.s = {}; this.scene.add(m); (this.meshes ||= []).push(m); } this.geo = null;
    const d = this.doorM = new THREE.Mesh(shaded(mergeGeometries(this.doorG)), M.wood); d.userData.s = {}; d.castShadow = d.receiveShadow = true; this.scene.add(d);
    { const x = 29.5, z = DURBAR.z, G = [box(.16, 4.4, 2.55, x, 2.2, z - 1.3), box(.16, 4.4, 2.55, x, 2.2, z + 1.3), ...[-1, 1].flatMap((s) => [.7, 1.9, 3.1].map((y) => box(.1, .14, 2.2, x - .14, y, z + s * 1.3)))], d2 = new THREE.Mesh(shaded(mergeGeometries(G)), M.wood); d2.userData.s = {}; d2.castShadow = d2.receiveShadow = true; this.scene.add(d2); this.door.mesh = d; this.gate2.mesh = d2; }
    { const { x, z } = this.gate3, G = [box(2.55, 4.4, .16, x - 1.3, 2.2, z), box(2.55, 4.4, .16, x + 1.3, 2.2, z), ...[-1, 1].flatMap((s) => [.7, 1.9, 3.1].map((y) => box(2.2, .14, .1, x + s * 1.3, y, z - .14)))], q = this.gate3.mesh = new THREE.Mesh(shaded(mergeGeometries(G)), M.wood); q.userData.s = {}; q.castShadow = q.receiveShadow = true; this.scene.add(q); }
  }
  open(v) { for (const g of this.gates) { g.state = v ? 1 : 0; g.mesh.visible = !v; g.mesh.position.set(0, 0, 0); g.hp = g.max; } } // open by day, barred at night
  // a blow of the hero's near a barred gate wears it down; a big one counts for more, up to a limit
  strike(x, y, z, r, dmg) {
    const F = this.w.fx;
    for (const g of this.gates) { if (g.state || Math.hypot(Math.max(0, Math.abs(x - g.x) - g.hx), Math.max(0, Math.abs(z - g.z) - g.hz), Math.max(0, y - g.h)) > r + .4) continue;
      const was = g.hp; g.hp -= Math.min(dmg, 8); const at = { x: g.x, y: 1.6, z: g.z }; F.sparks(at, 14, 5); F.dust({ x: g.x, y: .3, z: g.z }, 1.4, 4); F.tween(.22, (k) => { const q = Math.sin(k * 25) * .07 * (1 - k); g.mesh.position.set(g.hx < g.hz ? q : 0, 0, g.hx < g.hz ? 0 : q); });
      if (g.hp <= 0) { g.state = 1; g.mesh.visible = false; F.explode(new THREE.Vector3(g.x, 1.6, g.z), 1.6); F.dust({ x: g.x, y: .4, z: g.z }, 3.4, 22); F.sparks(at, 60, 7); this.w.onGate(g, true); }
      else if (Math.ceil(was / g.max * 4) !== Math.ceil(g.hp / g.max * 4)) this.w.onGate(g, false); }
  }
  _flags() {
    const a = [], step = mobile ? .5 : .34; for (const r of this.ropes) { const n = Math.floor(r.l / step), yaw = Math.atan2(r.dx, r.dz); for (let i = 1; i < n; i++) { const q = r.at(i / n); a.push([q.x, q.y - .04, q.z, yaw, i % 5]); } }
    const b = new THREE.PlaneGeometry(1, 1, mobile ? 4 : 6, mobile ? 3 : 5).translate(0, -.5, 0), geo = (a) => { const g = new THREE.InstancedBufferGeometry(); g.index = b.index; for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, b.attributes[k]); g.setAttribute('iF', new THREE.InstancedBufferAttribute(new Float32Array(a.flatMap((q) => q.slice(0, 4))), 4)); g.setAttribute('iK', new THREE.InstancedBufferAttribute(new Float32Array(a.map((q) => q[4])), 1)); g.instanceCount = a.length; g.boundingSphere = new THREE.Sphere().setFromPoints(a.map((q) => new THREE.Vector3(q[0], q[1], q[2]))); g.boundingSphere.radius += 1; return g; };
    const m = flat({ side: THREE.DoubleSide }), F = attribute('iF', 'vec4'), k = attribute('iK', 'float'), p = positionGeometry, c = cos(F.w), s = sin(F.w), w = float(step * .84), // sine waves run along each cloth and down it: still at the cord, widest at the hem, bigger when the wind picks up
      hang = p.y.negate(), ph = F.x.mul(1.7).add(F.z.mul(1.3)), a1 = time.mul(3.4).add(ph).sub(p.x.mul(4.6)).sub(hang.mul(2.4)), a2 = time.mul(5.7).add(ph.mul(1.9)).add(p.x.mul(7)).sub(hang.mul(3.6)), amp = env.gust.mul(.11).add(.075), fl = sin(a1).add(sin(a2).mul(.42)).mul(amp).add(env.gust.mul(.16)).mul(hang), slope = cos(a1).mul(-4.6).add(cos(a2).mul(2.9)).mul(amp).mul(hang).div(w), along = p.x.mul(w).add(sin(a1.mul(.6)).mul(hang).mul(.025)), side = fl, yy = p.y.mul(.3).add(fl.abs().mul(.2));
    m.positionNode = vec3(F.x.add(s.mul(along)).add(c.mul(side)), F.y.add(yy), F.z.add(c.mul(along)).sub(s.mul(side))); m.normalNode = transformNormalToView(vec3(c.sub(s.mul(slope)), .25, s.negate().sub(c.mul(slope))).normalize()); const pick = (i, col, r) => mix(r, vec3(...col), smoothstep(i - .5, i - .49, k)), col = pick(4, [.75, .5, .03], pick(3, [.03, .3, .08], pick(2, [.6, .03, .03], pick(1, [.72, .7, .64], vec3(.03, .1, .5))))); m.colorNode = varying(col).mul(smoothstep(.02, .06, uv().x).mul(smoothstep(.98, .94, uv().x)).mul(.25).add(.75)).mul(varying(slope).mul(.22).clamp(-.3, .3).add(1)); m.emissiveNode = varying(col).mul(.12);
    this.flags = new THREE.Group(); this.scene.add(this.flags); for (let i = 0; i < 5; i++) { const l = a.filter((q) => area(q[0], q[2]) === i); if (!l.length) continue; const o = new THREE.Mesh(geo(l), m); o.receiveShadow = !mobile; this.flags.add(o); }
  }
  _pond() {
    const p = POND, m = new THREE.MeshStandardNodeMaterial({ roughness: .05, metalness: 0 }), q = positionWorld.xz, rip = (f, s, a) => vec2(cos(q.x.mul(f).add(q.y.mul(f * .6)).add(time.mul(s))), sin(q.y.mul(f * 1.1).sub(q.x.mul(f * .4)).add(time.mul(s * .8)))).mul(a), r = rip(2.1, .9, .012).add(rip(5.3, 1.5, .009)); m.colorNode = vec3(.012, .05, .042); m.normalNode = transformNormalToView(vec3(r.x, 1, r.y).normalize()); m.aoNode = float(.12); m.emissiveNode = pondMirror(); const o = new THREE.Mesh(new THREE.PlaneGeometry(p.hx * 2, p.hz * 2).rotateX(-P / 2).translate(p.x, .1, p.z), m); o.receiveShadow = !mobile; this.scene.add(o); this.waterM = m;
    const leaf = [], fl = []; this.pads.forEach((d, i) => { leaf.push(new THREE.CircleGeometry(d.r, 18, .25, P * 2 - .5).rotateX(-P / 2).rotateY(i * 1.7).translate(d.x, .15, d.z)); if (i % 2 === 0) { const x = d.x + d.r * .7, z = d.z - d.r * .75; for (let j = 0; j < 14; j++) { const inr = j > 7, a = j / (inr ? 6 : 8) * P * 2, t = inr ? .35 : .85; fl.push(new THREE.ConeGeometry(.055, .24, 4).scale(1, 1, .35).translate(0, .12, 0).rotateX(t).rotateY(a).translate(x + Math.sin(a) * .03, .17, z + Math.cos(a) * .03)); } } });
    const lm = flat({ side: THREE.DoubleSide }); lm.colorNode = mix(vec3(.035, .13, .03), vec3(.09, .24, .05), sin(atan(uv().y.sub(.5), uv().x.sub(.5)).mul(11)).mul(.5).add(.5)); const fm = flat(); fm.colorNode = mix(vec3(.85, .6, .68), vec3(.8, .1, .3), smoothstep(.25, .4, positionGeometry.y)); fm.emissiveNode = fm.colorNode.mul(.12); for (const [g, mm] of [[leaf, lm], [fl, fm]]) { const x = new THREE.Mesh(mergeGeometries(g), mm); x.receiveShadow = true; this.scene.add(x); }
  }
  // ---- timed runs: go through the big hoop to begin, then follow the hoops before the clock beats you
  _runs(top) {
    const on = (r, t) => r.at(t).add(V(0, .5, 0)), g = (x, z, u = .5) => V(x, top(x, z) + u, z), X = LANE;
    this.runs = [
      { name: 'Prayer rope run', par: 46, p: [g(-10, 5.6), g(-10, 2.6), g(-12.9, 1.2), on(this.r1, .35), on(this.r1, .7), g(-10.05, -11.05), g(-10.85, -11.85), on(this.r2, .12), on(this.r2, .3), on(this.r2, .5), on(this.r2, .7), on(this.r2, .88), g(11.85, -10.85), g(10.95, -9.95), on(this.r3, .3), on(this.r3, .65), g(13.4, 6.9), V(9.5, .5, 11)] },
      { name: 'Rooftop run', par: 51, p: [V(-20.4, .5, 12.6), g(-22.6, 11.4), g(-22.6, 9.5), g(-22.6, 7.6), g(-23.4, 5.7), ...[2.3, -3.3, -10.4, -17.9, -24].map((z) => g(-26.6, z)), ...[-23.2, -15.5, -7.1].map((x) => g(x, -26.6)), V(X, 5.7, -26.6), g(11, -26.6), g(20, -26.6)] },
      { name: 'Lotus temple run', par: 62, p: [V(X, .5, -30.5), V(X, .5, -38), V(X, .5, -46), ...[0, 2, 4, 6, 8].map((i) => V(this.pads[i].x, .7, this.pads[i].z)), V(X, .5 + top(X, -67.4), -67.4), g(X + 1.4, -72.3), g(X + 3.5, -72.5), g(X + 4.4, -74.2), g(X + 2.9, -73.9), g(X + 3, -75.4), on(this.r6, .25), on(this.r6, .55), on(this.r6, .85), g(X + 23, -64)] },
      { name: 'Royal square run', par: 60, p: [V(50, .5, -70), V(45.5, .5, -78), ...[[-14.9, -13.4], [-14.9, -15.3], [-14.9, -17.2], [-14.9, -19.1], [-12, -17.3], [-6.5, -17.3], [-1.5, -17]].map(([x, z]) => g(DURBAR.x + x, DURBAR.z + z)), ...[.15, .38, .6, .82].map((t) => on(this.r7, t)), g(DURBAR.x + 11.2, DURBAR.z - 4)] },
      { name: 'Swayambhu run', par: 40, p: [V(HILL.gate, .5, -44), V(HILL.gate + 1, .5, -36), V(HILL.x - 3, .5, -26), ...[-15, -11.5, -8, -5, -1.4].map((z) => g(HILL.x, z)), ...[-2.2, -2.9, 2.75, 1.9, 1.05, .25].map((a) => g(HILL.x + Math.sin(a) * 10.3, HILL.stupa + Math.cos(a) * 10.3)), g(HILL.x + 4, -.6), g(HILL.x + 9, -3.35)] }];
    const tor = mala(28, .62, .62, .085), N = this.N = 12, G = new THREE.InstancedBufferGeometry(); for (const k of ['position', 'normal', 'tint', 'face']) G.setAttribute(k, tor.attributes[k]); this.hA = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.hB = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); for (const a of [this.hA, this.hB]) a.setUsage(THREE.DynamicDrawUsage); G.setAttribute('iA', this.hA); G.setAttribute('iB', this.hB); G.instanceCount = 0;
    const m = flat(), A = attribute('iA', 'vec4'), B = attribute('iB', 'vec4'), q = positionGeometry.mul(B.x), shade = petals(), petal = attribute('tint', 'vec3').mul(vec3(shade, shade.mul(shade.mul(.45).add(.55)), shade)), c = cos(A.w), s = sin(A.w); m.positionNode = vec3(q.x.mul(c).add(q.z.mul(s)), q.y, q.z.mul(c).sub(q.x.mul(s))).add(A.xyz); const hue = varying(B.y); m.colorNode = mix(petal, vec3(.5, .12, 1).mul(petal.r), hue); m.emissiveNode = m.colorNode.mul(varying(B.z)).mul(sin(time.mul(5)).mul(.25).add(.9)); // violet: a run starts here
    const o = this.hoops = new THREE.Mesh(G, m); o.frustumCulled = false; o.visible = false; this.scene.add(o);
  }
  start() { this.cur = null; this.hoops.visible = true; this.open(true); }
  stop() { this.cur = null; this.hoops.visible = false; this.open(false); }
  // pos: the cat. say, sfx, push: how it talks to the rest of the game
  update(dt, pos, cam, { say, chime, done, fail, hud }) {
    const c = this.cur; let n = 0; const add = (p, next, size, violet, glow) => { if (n >= this.N) return; const a = next ? Math.atan2(next.x - p.x, next.z - p.z) : Math.atan2(cam.x - p.x, cam.z - p.z); this.hA.setXYZW(n, p.x, p.y, p.z, a); this.hB.setXYZW(n++, size, violet, glow, 0); }, hit = (p, r = .95) => Math.hypot(p.x - pos.x, p.z - pos.z) < r && Math.abs(p.y - pos.y - .3) < 1.05;
    if (!c) { for (const r of this.runs) { add(r.p[0], r.p[1], 1.25, 1, .9); if (r.wait > 0) r.wait -= dt; else if (hit(r.p[0], 1)) { this.cur = { r, i: 1, t: 0, gap: 0 }; say(`${r.name}: follow the hoops`, 2.4); chime(0); } } }
    else { const p = c.r.p; c.t += dt; c.gap += dt; for (let k = 0; k < 4 && c.i + k < p.length; k++) add(p[c.i + k], p[c.i + k + 1], k ? .82 : 1.15, 0, k ? .3 : 1.1); if (hit(p[c.i])) { c.i++; c.gap = 0; chime(c.i % 9); if (c.i >= p.length) { let best = 0; const key = 'lakhya.run.' + c.r.name; try { best = +localStorage.getItem(key) || 0; if (!best || c.t < best) localStorage.setItem(key, c.t.toFixed(1)); } catch {} const fast = c.t <= c.r.par; done(c.t, fast, best); c.r.wait = 4; this.cur = null; hud(null); } } else if (c.gap > 16) { c.r.wait = 3; this.cur = null; hud(null); fail(); } if (this.cur && (c.h = (c.h || 0) + dt) > .1) { c.h = 0; hud({ name: c.r.name, n: c.i, all: p.length, t: c.t, par: c.r.par }); } }
    this.hoops.geometry.instanceCount = n; this.hA.needsUpdate = this.hB.needsUpdate = true;
  }
}
