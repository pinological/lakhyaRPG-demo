// Crowd characters. Every clip is baked to skin matrices once; each frame the CPU blends a pose per spirit and writes it to
// one row of a texture, and the whole crowd draws in a single call. Because the CPU owns the pose, cloth and ragdolls are free to take it over.
import * as THREE from 'three/webgpu';
import { Fn, attribute, sin, cos, mix, textureLoad, instanceIndex, int, ivec2, vec3, vec4, dot, normalize, positionGeometry, normalGeometry, normalLocal, varying } from 'three/tsl';

const DOLL = /^(Hips|Spine2?|Neck|Head|(Left|Right)(Shoulder|Arm|ForeArm|Hand|UpLeg|Leg|Foot))$/; // what the ragdoll moves by itself
const LOOSE = /^(Hair|Pallu|Skirt[A-Z]|Flap[FB])(\d|End)$/, v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), m0 = new THREE.Matrix4();
const FALL = 46; // pictures in one recorded death, at 30 a second
export const clean = (n) => n.replace('mixamorig', '');
const put = (e, a, o) => { for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) a[o + r * 4 + c] = e[c * 4 + r]; };
// 3x4 (rows) times point
const px = (a, o, x, y, z) => a[o] * x + a[o + 1] * y + a[o + 2] * z + a[o + 3], py = (a, o, x, y, z) => a[o + 4] * x + a[o + 5] * y + a[o + 6] * z + a[o + 7], pz = (a, o, x, y, z) => a[o + 8] * x + a[o + 9] * y + a[o + 10] * z + a[o + 11];
// skin matrix from a world rotation, the joint's world position, the scale and the joint's rest position
export function seat(a, o, q, x, y, z, s, r) {
  const X = q.x, Y = q.y, Z = q.z, W = q.w, m = [1 - 2 * (Y * Y + Z * Z), 2 * (X * Y - Z * W), 2 * (X * Z + Y * W), 2 * (X * Y + Z * W), 1 - 2 * (X * X + Z * Z), 2 * (Y * Z - X * W), 2 * (X * Z - Y * W), 2 * (Y * Z + X * W), 1 - 2 * (X * X + Y * Y)], t = [x, y, z];
  for (let i = 0; i < 3; i++) { const b = i * 3, c = o + i * 4; a[c] = m[b] * s; a[c + 1] = m[b + 1] * s; a[c + 2] = m[b + 2] * s; a[c + 3] = t[i] - (a[c] * r[0] + a[c + 1] * r[1] + a[c + 2] * r[2]); }
}

export class Puppet {
  constructor(gltf, cap) {
    const root = gltf.scene; root.updateMatrixWorld(true); let sk; root.traverse((o) => { if (o.isSkinnedMesh) sk = o; }); const bones = [...sk.skeleton.bones], inv = [...sk.skeleton.boneInverses], tips = {}; { const at = (n) => bones.findIndex((b) => clean(b.name) === n), P = (i) => new THREE.Vector3().setFromMatrixPosition(m0.copy(inv[i]).invert()); if (at('HeadEnd') < 0) for (const n of ['Head', 'LeftHand', 'RightHand', 'LeftFoot', 'RightFoot']) { const i = at(n), p = P(i), d = n === 'Head' ? new THREE.Vector3(0, .32, .02) : n.endsWith('Foot') ? new THREE.Vector3(0, -.09, .2) : P(i).sub(P(at(n.replace('Hand', 'ForeArm')))).setLength(.18); tips[bones.length] = [n + 'End', p.add(d).toArray()]; bones.push(bones[i]); inv.push(inv[i]); } } // Lakhey's skeleton has no tips: they move with the bone they belong to
    const nb = this.nb = bones.length; this.cap = cap;
    this.id = {}; bones.forEach((b, i) => { this.id[tips[i] ? tips[i][0] : clean(b.name)] = i; }); this.rest = inv.map((m, i) => (tips[i] ? tips[i][1] : new THREE.Vector3().setFromMatrixPosition(m0.copy(m).invert()).toArray()));
    this.core = bones.map((b, i) => i).filter((i) => !LOOSE.test(clean(bones[i].name)));
    this.hang = this.core.filter((i) => !tips[i] && !/End$/.test(clean(bones[i].name)) && !DOLL.test(clean(bones[i].name))).map((i) => { let b = bones[i].parent; while (b && !DOLL.test(clean(b.name || ''))) b = b.parent; return [i, this.id[clean(b.name)]]; }); // Lakhey's hair, sash and skirt: they go where the body goes
    { const up = (b) => { for (; b; b = b.parent) if (clean(b.name || '') === 'Spine') return true; return false; }; this.upper = this.core.filter((i) => up(bones[i])); this.lower = this.core.filter((i) => !up(bones[i])); }
    const ch = {}; for (const n in this.id) { const k = n.match(LOOSE); if (k) (ch[k[1]] ||= []).push([k[2] === 'End' ? 9 : +k[2], this.id[n]]); }
    this.chains = Object.keys(ch).sort().map((n) => { const ids = ch[n].sort((a, b) => a[0] - b[0]).map((x) => x[1]), R = ids.map((i) => this.rest[i]), seg = R.slice(1).map((r, i) => { const d = r.map((x, j) => x - R[i][j]), l = Math.hypot(...d); return { d: d.map((x) => x / l), l }; }); return { n, ids, R, seg, anchor: this.id[clean(bones[ids[0]].parent.name)], skirt: n.startsWith('Skirt') }; });
    this.girth = this.id.Sash === undefined ? .125 : .165; // Lakhey's trousers are wide
    this.skirts = this.chains.map((c, i) => (c.skirt ? i : -1)).filter((i) => i >= 0);
    const mx = new THREE.AnimationMixer(root); this.clips = {};
    for (const c of gltf.animations) { const n = Math.max(2, Math.round(c.duration * 30) + 1), d = new Float32Array(n * nb * 12), a = mx.clipAction(c); a.play(); for (let f = 0; f < n; f++) { a.time = Math.min(c.duration - 1e-4, f / 30); mx.update(0); root.updateMatrixWorld(true); for (const i of this.core) put(m0.multiplyMatrices(bones[i].matrixWorld, inv[i]).elements, d, (f * nb + i) * 12); } a.stop(); this.clips[c.name] = { n, dur: (n - 1) / 30, d }; }
    // how fast the ground goes by under a planted foot in each gait, so the legs can be played at the speed the body really moves
    const pace = (k) => { const c = this.clips[k]; if (!c) return 0; const v = []; for (const f of ['LeftFootEnd', 'RightFootEnd']) { const P = []; for (let i = 0; i < c.n; i++) { this.joint(c.d.subarray(i * nb * 12, (i + 1) * nb * 12), this.id[f], v0); P.push([v0.y, v0.z]); } const lo = Math.min(...P.map((q) => q[0])) + .035; for (let i = 1; i < c.n; i++) if (P[i][0] < lo && P[i - 1][0] < lo) v.push((P[i - 1][1] - P[i][1]) * 30); } return v.sort((a, b) => a - b)[v.length >> 1] || 0; };
    { const w = Math.max(.6, pace('Walk') || 1.3), j = Math.max(w * 2.4, pace('Jog') || 5); this.pace = [w, j * .85, Math.max(j * 1.2, pace('Sprint'))]; }
    const W = this.w = nb * 3 + 1; this.data = new Float32Array(W * cap * 4); this.tex = new THREE.DataTexture(this.data, W, cap, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true;
    const g = this.geo = new THREE.InstancedBufferGeometry(), s = sk.geometry, f4 = (a) => { const o = new Float32Array(a.count * 4); for (let i = 0; i < a.count; i++) { o[i * 4] = a.getX(i); o[i * 4 + 1] = a.getY(i); o[i * 4 + 2] = a.getZ(i); o[i * 4 + 3] = a.getW(i); } return new THREE.BufferAttribute(o, 4); };
    g.index = s.index; for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, s.attributes[k]); g.setAttribute('aSki', f4(s.attributes.skinIndex)); g.setAttribute('aSkw', f4(s.attributes.skinWeight)); g.instanceCount = 0;
    this.scratch = new Float32Array(nb * 12); sk.geometry = null; this.kits = []; this.rags = [];
  }
  // which gait suits a speed (in body sizes a second), and how fast to play it
  stride(v) { const [w, j, s] = this.pace; return v < w * 2.1 ? ['Walk', Math.max(.6, v / w)] : v < j * 1.45 ? ['Jog', Math.max(.66, v / j)] : ['Sprint', Math.max(.8, v / s)]; }
  // a body's own matrices and cloth are big, so they are lent out and handed back, never made anew in the middle of a fight
  lend() { const k = this.kits.pop() || { mats: new Float32Array(this.nb * 12), cloth: new Cloth(this) }; k.cloth.fresh = true; k.cloth.limp = false; return k; }
  give(k) { this.kits.push(k); }
  // The swarm: whole clips, cloth included, are written to one texture, and the graphics card poses every body by itself.
  // Per body the CPU sends twelve numbers. index: a lighter mesh over the same points
  crowd(names, cap, index, falls = 0) {
    const W = this.nb * 3, rows = names.reduce((n, k) => n + this.clips[k].n, 0) + falls * FALL, d = new Uint16Array(W * rows * 4), m = new Float32Array(this.nb * 12), kit = this.lend(), calm = { x: 0, y: 0 }, half = THREE.DataUtils.toHalfFloat; this.at = {}; let r = 0;
    for (const k of names) { const n = this.clips[k].n; this.at[k] = { r, n }; kit.cloth.fresh = true; for (let f = -n; f < n; f++) { const i = (f + n) % n; this.sample(this.scratch, k, i / 30, 1, false); this.place(this.scratch, m, 0, 0, 0, 0, 0, 1); kit.cloth.step(m, 1, 1 / 30, calm, f / 30); if (f >= 0) for (let e = 0, o = (r + i) * W * 4; e < m.length; e++) d[o + e] = half(m[e]); } r += n; }
    // Deaths are acted out once, here, by the real ragdoll with its cloth. In the fight the graphics card only plays the recording: thrown far, spun round, knocked flat, folding on the spot
    const seed = Math.random; let sd = 7; Math.random = () => (sd = (sd * 16807) % 2147483647) / 2147483647; try { for (let v = 0; v < falls; v++) { this.at['Fall' + v] = { r, n: FALL }; const [F, up, spin] = [[6.5, 3.4, 2.5], [4.6, 2.6, 6.5], [4, 1.5, 1.5], [1.1, .5, 2]][v]; this.sample(this.scratch, v === 3 ? 'Walk' : 'Idle', .2 + v * .3, 1); this.place(this.scratch, m, 0, 0, 0, Math.PI + [0, .7, -.4, .2][v], 0, 1); kit.cloth.fresh = true; kit.cloth.limp = true; kit.cloth.step(m, 1, 1 / 30, calm, 0); const g = dropPuppet(this, m, 1, { x: 0, y: up, z: F }, spin, null); for (let f = 0; f < FALL; f++) { if (f) { g.update(1 / 30 + 1e-6); g.toMats(this, m); kit.cloth.step(m, 1, 1 / 30, calm, f / 30); } for (let e = 0, o = (r + f) * W * 4; e < m.length; e++) d[o + e] = half(m[e]); } this.rags.push(g); r += FALL; } } finally { Math.random = seed; } kit.cloth.limp = false; this.give(kit);
    const t = this.ctex = new THREE.DataTexture(d, W, rows, THREE.RGBAFormat, THREE.HalfFloatType); t.needsUpdate = true;
    const g = this.cgeo = new THREE.InstancedBufferGeometry(); g.index = index || this.geo.index; for (const k of ['position', 'normal', 'uv', 'aSki', 'aSkw']) g.setAttribute(k, this.geo.attributes[k]); this.ca = ['cA', 'cB', 'cC'].map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }); g.instanceCount = 0; this.ccap = cap;
  }
  // cA: x, y, z, yaw. cB: row now, row before, blend, scale. cC: dissolve, flash, seed, lean
  crowdNodes() {
    const A = attribute('cA', 'vec4'), B = attribute('cB', 'vec4'), C = attribute('cC', 'vec4'), pos = Fn(() => {
      const si = attribute('aSki', 'vec4'), sw = attribute('aSkw', 'vec4'), r1 = int(B.x.add(.5)), r0 = int(B.y.add(.5)), r = [vec4(0).toVar(), vec4(0).toVar(), vec4(0).toVar()];
      for (const k of ['x', 'y', 'z', 'w']) { const b = int(si[k].add(.5)).mul(3); for (let i = 0; i < 3; i++) r[i].addAssign(mix(textureLoad(this.ctex, ivec2(b.add(i), r0)), textureLoad(this.ctex, ivec2(b.add(i), r1)), B.z).mul(sw[k])); }
      const cy = cos(A.w), sy = sin(A.w), cl = cos(C.w), sl = sin(C.w), turn = (v) => { const y = v.y.mul(cl).sub(v.z.mul(sl)), z = v.y.mul(sl).add(v.z.mul(cl)); return vec3(v.x.mul(cy).add(z.mul(sy)), y, z.mul(cy).sub(v.x.mul(sy))); };
      const p = vec4(positionGeometry, 1), n = normalGeometry; normalLocal.assign(normalize(turn(vec3(dot(r[0].xyz, n), dot(r[1].xyz, n), dot(r[2].xyz, n)).toVar()))); return turn(vec3(dot(r[0], p), dot(r[1], p), dot(r[2], p)).toVar()).mul(B.w).add(A.xyz);
    })(); return { pos, st: varying(C) };
  }
  // which row of the baked texture shows a clip at time t
  row(name, t, loop) { const a = this.at[name] || this.at.Walk, d = (a.n - 1) / 30; return a.r + (loop ? Math.floor(((t / d) % 1 + 1) % 1 * (a.n - 1)) : Math.min(a.n - 1, Math.max(0, Math.floor(t * 30)))); }
  put(i, x, y, z, yaw, r1, r0, k, s, dis, fl, seed, lean) { const [a, b, c] = this.ca; a.setXYZW(i, x, y, z, yaw); b.setXYZW(i, r1, r0, k, s); c.setXYZW(i, dis, fl, seed, lean); }
  // vertex position in the world; also hands the skinned normal to the material
  nodes() {
    const row = int(instanceIndex), at = (x) => textureLoad(this.tex, ivec2(x, row)), pos = Fn(() => {
      const si = attribute('aSki', 'vec4'), sw = attribute('aSkw', 'vec4'), r = [vec4(0).toVar(), vec4(0).toVar(), vec4(0).toVar()]; for (const k of ['x', 'y', 'z', 'w']) { const b = int(si[k].add(.5)).mul(3); for (let i = 0; i < 3; i++) r[i].addAssign(at(b.add(i)).mul(sw[k])); }
      const p = vec4(positionGeometry, 1), n = normalGeometry; normalLocal.assign(normalize(vec3(dot(r[0].xyz, n), dot(r[1].xyz, n), dot(r[2].xyz, n)))); return vec3(dot(r[0], p), dot(r[1], p), dot(r[2], p));
    })(); return { pos, st: varying(at(int(this.w - 1))) };
  }
  // out = clip at time t, mixed over what is already there by w
  // a blow over a walk: arms and chest take the clip in full, the legs only as far as `wl`, and the chest stays seated on the hips it ends up with
  layer(out, name, t, w, wl) {
    if (w <= 0 || !this.clips[name]) return; const i = this.id.Spine, b = this.joint(out, i, v0), x = b.x, y = b.y, z = b.z; this.sample(out, name, t, w, false, this.upper); this.sample(out, name, t, wl, false, this.lower);
    this.joint(out, i, b); const k = wl / w - 1, dx = (b.x - x) * k, dy = (b.y - y) * k, dz = (b.z - z) * k; for (const j of this.upper) { const o = j * 12; out[o + 3] += dx; out[o + 7] += dy; out[o + 11] += dz; }
  }
  sample(out, name, t, w = 1, loop = true, ids = this.core) {
    const c = this.clips[name]; if (!c || w <= 0) return; let f = loop ? ((t / c.dur) % 1 + 1) % 1 * (c.n - 1) : Math.min(Math.max(0, t * 30), c.n - 1.001); const i = Math.floor(f), k = f - i, a = i * this.nb * 12, b = Math.min(i + 1, c.n - 1) * this.nb * 12, d = c.d;
    for (const j of ids) { const o = j * 12; for (let e = o; e < o + 12; e++) { const x = d[a + e] * (1 - k) + d[b + e] * k; out[e] = w >= 1 ? x : out[e] + (x - out[e]) * w; } }
  }
  place(src, dst, x, y, z, yaw, lean, s) { // model pose to world
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cl = Math.cos(lean), sl = Math.sin(lean), m = [cy * s, sy * sl * s, sy * cl * s, x, 0, cl * s, -sl * s, y, -sy * s, cy * sl * s, cy * cl * s, z];
    for (const j of this.core) { const o = j * 12; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) dst[o + r * 4 + c] = m[r * 4] * src[o + c] + m[r * 4 + 1] * src[o + 4 + c] + m[r * 4 + 2] * src[o + 8 + c] + (c === 3 ? m[r * 4 + 3] : 0); }
  }
  joint(a, i, out = v0) { const r = this.rest[i], o = i * 12; return out.set(px(a, o, r[0], r[1], r[2]), py(a, o, r[0], r[1], r[2]), pz(a, o, r[0], r[1], r[2])); }
  write(row, a, dis, fl, seed) { const o = row * this.w * 4; this.data.set(a, o); const e = o + this.nb * 12; this.data[e] = dis; this.data[e + 1] = fl; this.data[e + 2] = seed; }
}

// Cheap cloth: each strip is a short rope of points (Verlet), pulled gently towards its tailored shape, pushed by wind and by the legs, and tied to its neighbours.
export class Cloth {
  constructor(pup) { this.p = pup; this.c = pup.chains.map((c) => ({ x: new Float32Array(c.R.length * 3), o: new Float32Array(c.R.length * 3), t: new Float32Array(c.R.length * 3) })); this.fresh = true; this.vs = []; this.vi = 0; }
  vec() { return (this.vs[this.vi++] ||= new THREE.Vector3()); }
  step(a, s, dt, wind, time) {
    const P = this.p, h = Math.min(dt, .033), limp = this.limp; let far = this.fresh;
    P.chains.forEach((c, i) => { const q = this.c[i], o = c.anchor * 12; c.R.forEach((r, j) => { q.t[j * 3] = px(a, o, r[0], r[1], r[2]); q.t[j * 3 + 1] = py(a, o, r[0], r[1], r[2]); q.t[j * 3 + 2] = pz(a, o, r[0], r[1], r[2]);
      if (c.skirt && j) { const w = Math.min(1, Math.max(0, .5 + r[0] * 3)), k = (limp ? 1 : .85) * Math.min(1, j * .6), b = r[1] > .53 ? 'UpLeg' : 'Leg'; for (const [S, u] of [['Left', w], ['Right', 1 - w]]) { const e = P.id[S + b] * 12; v0.set(px(a, e, r[0], r[1], r[2]), py(a, e, r[0], r[1], r[2]), pz(a, e, r[0], r[1], r[2])); v1.addVectors(S === 'Left' ? v2.set(0, 0, 0) : v1, v0.multiplyScalar(u)); } q.t[j * 3] += (v1.x - q.t[j * 3]) * k; q.t[j * 3 + 1] += (v1.y - q.t[j * 3 + 1]) * k; q.t[j * 3 + 2] += (v1.z - q.t[j * 3 + 2]) * k; } }); let sum = 0; for (let j = 0; j < q.x.length; j++) sum += q.x[j] + q.o[j]; if (!Number.isFinite(sum) || Math.hypot(q.x[0] - q.t[0], q.x[2] - q.t[2]) > 1.6 * s) far = true; }); /* one bad number starts the cloth afresh */
    if (far) { this.c.forEach((q) => { q.x.set(q.t); q.o.set(q.t); }); this.fresh = false; }
    // the skirt wraps both legs like a hull: each strand point must lie further out, along its own outward direction, than either leg at that height
    this.vi = 0; const wall = []; if (P.skirts.length) { const o = P.id.Hips * 12, M = P.id, legAt = (S, y) => { const U = P.rest[M[S + 'UpLeg']], L = P.rest[M[S + 'Leg']], F = P.rest[M[S + 'Foot']], b = y > L[1], A = b ? U : L, B = b ? L : F, t = Math.min(1, Math.max(0, (A[1] - y) / (A[1] - B[1] || 1))), e = M[S + (b ? 'UpLeg' : 'Leg')] * 12, r = [0, 1, 2].map((d) => A[d] + (B[d] - A[d]) * t); const v = this.vec(); return v.set(px(a, e, r[0], r[1], r[2]), py(a, e, r[0], r[1], r[2]), pz(a, e, r[0], r[1], r[2])); };
      P.skirts.forEach((ci, n) => { const R = P.chains[ci].R; for (let j = 1; j < R.length; j++) { const pt = (wall[j] ||= [legAt('Left', R[j][1]), legAt('Right', R[j][1])]), dx = R[j][0], dz = R[j][2] - .07, l = Math.hypot(dx, dz) || 1, u = this.vec().set((a[o] * dx + a[o + 2] * dz) / l / s, (a[o + 4] * dx + a[o + 6] * dz) / l / s, (a[o + 8] * dx + a[o + 10] * dz) / l / s); (this.push ||= [])[n * 4 + j] = [u, Math.max(u.dot(pt[0]), u.dot(pt[1])) + ((P.girth || .125) - j * .006) * s]; } }); }
    const hull = () => P.skirts.forEach((ci, n) => { const x = this.c[ci].x; for (let j = 1; j < P.chains[ci].R.length; j++) { const [u, m] = this.push[n * 4 + j], e = j * 3, d = m - (x[e] * u.x + x[e + 1] * u.y + x[e + 2] * u.z); if (d > 0) { x[e] += u.x * d; x[e + 1] += u.y * d; x[e + 2] += u.z * d; } } });
    P.chains.forEach((c, i) => { const q = this.c[i], n = c.R.length, damp = Math.exp(-(c.skirt ? 5.5 : 2.6) * h); q.x[0] = q.t[0]; q.x[1] = q.t[1]; q.x[2] = q.t[2];
      for (let j = 1; j < n; j++) { const e = j * 3, k = 1 - Math.exp(-(limp ? (c.skirt ? 22 : .4) : (c.skirt ? 13 : 5) / j) * h), g = Math.sin(time * 2.3 + i * 1.9 + j) * .5 + .8; const f = [wind.x * g * 2.2, -9 * (c.skirt ? .5 : 1), wind.y * g * 2.2]; for (let d = 0; d < 3; d++) { const x = q.x[e + d]; let vx = (x - q.o[e + d]) * damp; q.o[e + d] = x; q.x[e + d] = x + vx + f[d] * h * h; q.x[e + d] += (q.t[e + d] - q.x[e + d]) * k; } } });
    for (let it = 0; it < 3; it++) {
      for (let k = 0; k < P.skirts.length; k++) { const A = P.skirts[k], B = P.skirts[(k + 1) % P.skirts.length], p = this.c[A], q = this.c[B], n = p.x.length / 3; for (let j = 1; j < n; j++) { const e = j * 3, L = Math.hypot(p.t[e] - q.t[e], p.t[e + 1] - q.t[e + 1], p.t[e + 2] - q.t[e + 2]), x = q.x[e] - p.x[e], y = q.x[e + 1] - p.x[e + 1], z = q.x[e + 2] - p.x[e + 2], l = Math.hypot(x, y, z) || 1e-5, w = l > L * 1.12 ? L * 1.12 : l < L * .7 ? L * .7 : l, f = (l - w) / l * .5; p.x[e] += x * f; p.x[e + 1] += y * f; p.x[e + 2] += z * f; q.x[e] -= x * f; q.x[e + 1] -= y * f; q.x[e + 2] -= z * f; } }
      P.chains.forEach((c, i) => { const x = this.c[i].x; for (let j = 1; j < c.R.length; j++) { const e = j * 3; 
        if (x[e + 1] < .03) x[e + 1] = .03; const L = c.seg[j - 1].l * s, dx = x[e] - x[e - 3], dy = x[e + 1] - x[e - 2], dz = x[e + 2] - x[e - 1], f = L / (Math.hypot(dx, dy, dz) || 1e-5); x[e] = x[e - 3] + dx * f; x[e + 1] = x[e - 2] + dy * f; x[e + 2] = x[e - 1] + dz * f; } }); hull();
    }
    P.chains.forEach((c, i) => { const x = this.c[i].x, o = c.anchor * 12; m0.set(a[o] / s, a[o + 1] / s, a[o + 2] / s, 0, a[o + 4] / s, a[o + 5] / s, a[o + 6] / s, 0, a[o + 8] / s, a[o + 9] / s, a[o + 10] / s, 0, 0, 0, 0, 1); q0.setFromRotationMatrix(m0).normalize(); c.seg.forEach((g, j) => { const e = j * 3; v1.fromArray(g.d).applyQuaternion(q0); v2.set(x[e + 3] - x[e], x[e + 4] - x[e + 1], x[e + 5] - x[e + 2]).normalize(); q1.setFromUnitVectors(v1, v2).multiply(q0); seat(a, c.ids[j] * 12, q1, x[e], x[e + 1], x[e + 2], s, c.R[j]); }); const l = c.ids.length - 1; a.copyWithin(c.ids[l] * 12, c.ids[l - 1] * 12, c.ids[l - 1] * 12 + 12); });
  }
}

// The same cloth for a body that is an ordinary skinned mesh: Lakhey himself. It reads where his hips and legs are and hangs the skirt bones round them.
export class Skirt {
  constructor(root) {
    root.updateMatrixWorld(true); let sk; root.traverse((o) => { if (o.isSkinnedMesh) sk = o; }); const B = this.B = sk.skeleton.bones, inv = this.inv = sk.skeleton.boneInverses; this.bind = inv.map((m) => m.clone().invert()); const id = {}, ch = {}; B.forEach((b, i) => { const n = clean(b.name), k = n.match(/^(Skirt[A-Z])(\d|End)$/); id[n] = i; if (k) (ch[k[1]] ||= []).push([k[2] === 'End' ? 9 : +k[2], i]); });
    const rest = this.bind.map((m) => new THREE.Vector3().setFromMatrixPosition(m).toArray()), chains = Object.keys(ch).sort().map((n) => { const ids = ch[n].sort((a, b) => a[0] - b[0]).map((x) => x[1]), R = ids.map((i) => rest[i]); return { n, ids, R, anchor: id.Hips, skirt: true, seg: R.slice(1).map((r, i) => { const d = r.map((x, j) => x - R[i][j]), l = Math.hypot(...d); return { d: d.map((x) => x / l), l }; }) }; });
    this.a = new Float32Array(B.length * 12); this.body = ['Hips', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'].map((n) => id[n]); this.c = chains; this.cloth = new Cloth({ chains, id, rest, girth: .165, skirts: chains.map((_, i) => i) }); this.w = new THREE.Matrix4();
  }
  step(s, dt, wind, time) {
    if (!this.c.length) return; const { a, B } = this; for (const i of this.body) put(m0.multiplyMatrices(B[i].matrixWorld, this.inv[i]).elements, a, i * 12); this.cloth.step(a, s, dt, wind, time);
    for (const c of this.c) for (const i of c.ids) { const o = i * 12, b = B[i]; m0.set(a[o], a[o + 1], a[o + 2], a[o + 3], a[o + 4], a[o + 5], a[o + 6], a[o + 7], a[o + 8], a[o + 9], a[o + 10], a[o + 11], 0, 0, 0, 1); m0.multiply(this.bind[i]); this.w.copy(b.parent.matrixWorld).invert().multiply(m0).decompose(b.position, b.quaternion, b.scale); b.updateMatrixWorld(true); }
  }
}

// Ragdoll: 21 points joined by sticks. Joints cannot fold past their limits, points rest on the ground, and the bones follow the sticks.
const SIDE = ['Left', 'Right'], PT = ['Hips', 'Spine2', 'Neck', 'Head', 'HeadEnd', ...SIDE.flatMap((s) => ['Arm', 'ForeArm', 'Hand', 'HandEnd', 'UpLeg', 'Leg', 'Foot', 'FootEnd'].map((n) => s + n))], K = Object.fromEntries(PT.map((n, i) => [n, i]));
const STICK = [['Hips', 'LeftUpLeg'], ['Hips', 'RightUpLeg'], ['LeftUpLeg', 'RightUpLeg'], ['Hips', 'Spine2'], ['LeftUpLeg', 'Spine2'], ['RightUpLeg', 'Spine2'], ['Spine2', 'Neck'], ['Spine2', 'LeftArm'], ['Spine2', 'RightArm'], ['Neck', 'LeftArm'], ['Neck', 'RightArm'], ['LeftArm', 'RightArm'], ['Neck', 'Head'], ['Head', 'HeadEnd'], ...SIDE.flatMap((s) => [['Arm', 'ForeArm'], ['ForeArm', 'Hand'], ['Hand', 'HandEnd'], ['UpLeg', 'Leg'], ['Leg', 'Foot'], ['Foot', 'FootEnd'], ['Leg', 'FootEnd']].map((k) => k.map((n) => s + n)))];
const LIMIT = [['HeadEnd', 'Spine2', .9], ['HeadEnd', 'LeftArm', .82], ['HeadEnd', 'RightArm', .82], ['LeftUpLeg', 'LeftArm', .9], ['RightUpLeg', 'RightArm', .9], ['LeftUpLeg', 'RightArm', .9], ['RightUpLeg', 'LeftArm', .9], ['LeftLeg', 'RightLeg', .9], ['LeftFoot', 'RightFoot', .8], ...SIDE.flatMap((s) => [[s + 'Arm', s + 'Hand', .74], [s + 'ForeArm', s + 'HandEnd', .85], [s + 'UpLeg', s + 'Foot', .84], [s + 'Leg', 'Neck', .8], [s + 'Leg', s + 'Arm', .72], [s + 'Hand', 'Spine2', .75], [s + 'ForeArm', 'Spine2', .85]])];
const frame = (out, X, Y) => { const y = Y.clone().normalize(), z = X.clone().cross(y).normalize(), x = y.clone().cross(z); return out.setFromRotationMatrix(m0.makeBasis(x, y, z)); };
export class Ragdoll {
  // rest: joint name -> model position; now: joint name -> world Vector3
  constructor(rest, now, s, vel, spin = 3, world = null) {
    this.rest = rest; this.R = PT.map((n) => new THREE.Vector3().fromArray(rest[n])); this.x = PT.map(() => new THREE.Vector3()); this.o = PT.map(() => new THREE.Vector3()); this.q = {}; this.pos = {}; for (const n of ['Hips', 'Spine', 'Spine2', 'Neck', 'Head', ...SIDE.flatMap((k) => ['Shoulder', 'Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot'].map((x) => k + x))]) { this.q[n] = new THREE.Quaternion(); this.pos[n] = new THREE.Vector3(); }
    const r = (n) => this.R[K[n]], D = (a, b) => this.R[K[a]].distanceTo(this.R[K[b]]); this.sk0 = STICK.map(([a, b]) => D(a, b)); this.li0 = LIMIT.map(([a, b, k]) => D(a, b) * k); this.sk = STICK.map(([a, b]) => [K[a], K[b], 0]); this.li = LIMIT.map(([a, b]) => [K[a], K[b], 0]); this.rad = PT.map(() => 0); this.rp = frame(new THREE.Quaternion(), r('LeftUpLeg').clone().sub(r('RightUpLeg')), r('Spine2').clone().sub(r('Hips'))).invert(); this.rc = frame(new THREE.Quaternion(), r('LeftArm').clone().sub(r('RightArm')), r('Neck').clone().sub(r('Spine2'))).invert(); this.start(now, s, vel, spin, world);
  }
  // the same doll can fall again and again
  start(now, s, vel, spin = 3, world = null) {
    this.s = s; this.w = world; this.t = this.acc = this.m = this.still = 0; PT.forEach((n, i) => this.x[i].copy(now(n))); const hy = this.x[0].y;
    this.x.forEach((p, i) => { const up = (p.y - hy) / s; this.o[i].copy(p).addScaledVector(v0.set(vel.x * (1 + up * .55) + (Math.random() - .5) * spin, vel.y + (Math.random() - .3) * spin * .5, vel.z * (1 + up * .55) + (Math.random() - .5) * spin), -1 / 60); });
    this.sk.forEach((e, i) => { e[2] = this.sk0[i] * s; }); this.li.forEach((e, i) => { e[2] = this.li0[i] * s; }); PT.forEach((n, i) => { this.rad[i] = (/Hips|Spine2/.test(n) ? .13 : /Head|Arm$|UpLeg|Neck/.test(n) ? .1 : .05) * s; }); this.solve(); return this;
  }
  blast(x, y, z, k) { this.x.forEach((p, i) => { v0.set(p.x - x, p.y - y + .6, p.z - z); const l = v0.length() || 1; this.o[i].addScaledVector(v0, -k * (.6 + Math.random() * .8) / l / Math.max(1, l) / 60); }); this.still = 0; }
  // muscles: how hard every point is pulled back to where the animation wants it. 0 is limp, .3 is standing firm
  aim(at, m) { this.goal ||= PT.map(() => new THREE.Vector3()); PT.forEach((n, i) => at(n, this.goal[i])); this.m = m; }
  shove(x, y, z, k, h) { this.x.forEach((p, i) => { const w = Math.exp(-(((p.y - h) / (.42 * this.s)) ** 2)) + .12; this.o[i].x -= x * k * w / 60; this.o[i].y -= y * k * w / 60; this.o[i].z -= z * k * w / 60; }); this.still = 0; }
  get speed() { return Math.hypot(this.x[0].x - this.o[0].x, this.x[0].z - this.o[0].z) * 60; }
  update(dt) { this.t += dt; this.acc = Math.min(.05, this.acc + dt); while (this.acc >= 1 / 60) { this.acc -= 1 / 60; this.tick(); } this.solve(); }
  tick() {
    const x = this.x, o = this.o, g = 15 / 3600; for (let i = 0; i < x.length; i++) { v0.subVectors(x[i], o[i]).multiplyScalar(.99); if (v0.length() > .5) v0.setLength(.5); o[i].copy(x[i]); x[i].add(v0); x[i].y -= g * (1 - Math.min(1, (this.m || 0) * 5)); if (this.m) { const G = this.goal[i], m = this.m * (i > 4 && i % 8 === 2 ? 1.6 : 1); x[i].lerp(G, Math.min(.9, m)); o[i].lerp(x[i], Math.min(.8, m * .55)); } }
    for (let it = 0; it < 9; it++) {
      for (const [a, b, l] of this.sk) { v0.subVectors(x[b], x[a]); const d = v0.length() || 1e-5; v0.multiplyScalar((d - l) / d * .5); x[a].add(v0); x[b].sub(v0); }
      for (const [a, b, l] of this.li) { v0.subVectors(x[b], x[a]); const d = v0.length() || 1e-5; if (d < l) { v0.multiplyScalar((d - l) / d * .35); x[a].add(v0); x[b].sub(v0); } }
      if (this.max) for (const [a, b, l] of this.max) { v0.subVectors(x[b], x[a]); const d = v0.length(); if (d > l) { v0.multiplyScalar((d - l) / d * .5); x[a].add(v0); x[b].sub(v0); } }
      for (let i = 0; i < x.length; i++) if (x[i].y < this.rad[i]) { x[i].y = this.rad[i]; if (it === 8) { o[i].x += (x[i].x - o[i].x) * .3; o[i].z += (x[i].z - o[i].z) * .3; o[i].y = x[i].y; } }
    }
    if (this.w) for (const n of [0, 4]) { const p = x[n], a = p.x, b = p.z; this.w.collide(p, .3 * Math.min(1.5, this.s)); if (p.x !== a || p.z !== b) { o[n].x = p.x; o[n].z = p.z; } }
  }
  solve() {
    const x = this.x, Q = this.q, Z = this.pos, at = (n) => x[K[n]], lim = (n, end, par) => { v1.subVectors(this.R[K[end]], this.R[K[n]]).normalize().applyQuaternion(par); v2.subVectors(at(end), at(n)).normalize(); Q[n].setFromUnitVectors(v1, v2).multiply(par); Z[n].copy(at(n)); };
    frame(Q.Hips, at('LeftUpLeg').clone().sub(at('RightUpLeg')), at('Spine2').clone().sub(at('Hips'))).multiply(this.rp); frame(Q.Spine2, at('LeftArm').clone().sub(at('RightArm')), at('Neck').clone().sub(at('Spine2'))).multiply(this.rc); Q.Spine.slerpQuaternions(Q.Hips, Q.Spine2, .5); Z.Hips.copy(at('Hips')); Z.Spine2.copy(at('Spine2'));
    const off = (n, base) => Z[n].fromArray(this.rest[n]).sub(v0.fromArray(this.rest[base])).multiplyScalar(this.s).applyQuaternion(Q[base]).add(Z[base]); off('Spine', 'Hips'); lim('Neck', 'Head', Q.Spine2); lim('Head', 'HeadEnd', Q.Neck);
    for (const s of SIDE) { Q[s + 'Shoulder'].copy(Q.Spine2); off(s + 'Shoulder', 'Spine2'); lim(s + 'Arm', s + 'ForeArm', Q.Spine2); lim(s + 'ForeArm', s + 'Hand', Q[s + 'Arm']); lim(s + 'Hand', s + 'HandEnd', Q[s + 'ForeArm']); lim(s + 'UpLeg', s + 'Leg', Q.Hips); lim(s + 'Leg', s + 'Foot', Q[s + 'UpLeg']); lim(s + 'Foot', s + 'FootEnd', Q[s + 'Leg']); }
  }
  toMats(pup, a) { for (const n in this.q) { const p = this.pos[n], i = pup.id[n]; seat(a, i * 12, this.q[n], p.x, p.y, p.z, this.s, pup.rest[i]); } for (const e of ['Head', 'LeftHand', 'RightHand', 'LeftFoot', 'RightFoot']) { const i = pup.id[e] * 12; a.copyWithin(pup.id[e + 'End'] * 12, i, i + 12); } for (const [i, p] of pup.hang) a.copyWithin(i * 12, p * 12, p * 12 + 12); }
}
export function dropPuppet(pup, a, s, vel, spin, world) {
  const now = (n) => pup.joint(a, pup.id[n]); let g = pup.rags.pop(); if (g) g.start(now, s, vel, spin, world); else { const rest = {}; for (const n in pup.id) rest[n] = pup.rest[pup.id[n]]; g = new Ragdoll(rest, now, s, vel, spin, world); }
  if (pup.skirts.length) g.max = [[K.LeftFoot, K.RightFoot, .3 * s], [K.LeftLeg, K.RightLeg, .27 * s]]; return g; // a sari keeps the legs together
}
