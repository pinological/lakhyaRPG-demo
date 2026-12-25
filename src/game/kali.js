// Kali the Cat. She was real. Here she is a spirit who finds the house under attack and leads Lakhey to it.
// Nothing collides with her: she is not in the world's lists, so shots, spirits and walls all pass through.
import { keep } from './areas.js';
import * as THREE from 'three/webgpu';
import { uniform, texture, normalMap, vec2, vec3, float, mix, smoothstep, sin, positionGeometry, normalLocal, normalView, positionViewDirection, positionLocal, varying, mx_noise_float, time, normalize } from 'three/tsl';
import { T } from './fx.js';
import { sfx } from './audio.js';
import { nameTag } from './bars.js';
import { mobile } from './env.js';
import { noiseTex } from './lite.js';
import { CatRig, addEars } from './catrig.js';
import { lvl } from './save.js';
const FIST = 1.625, CLAW = [.1, .2, .3, .3, .45, .6], REST = [2.2, 2, 1.4, 1.4, 1.3, 1.1], CHAIN = [1, 1, 1, 2, 2, 3]; // her strike as a share of his average punch, by level
const NIGHT = 1.36, GLOW = [.62, .4, 1.5], V = () => new THREE.Vector3(), R = (a, b) => a + Math.random() * (b - a);
// the model is thousands of little pieces that do not quite share corners, which shows as flat facets. Each point takes the
// average direction of the surface within a couple of centimetres of it, joined or not, so she catches the light smoothly
function smooth(g) {
  const P = g.attributes.position, I = g.index, n = P.count, RAD = .03, at = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < n; i++) at.push({ p: new THREE.Vector3().fromBufferAttribute(P, i), f: new THREE.Vector3() });
  for (let i = 0, N = I ? I.count : n; i < N; i += 3) { const t = [0, 1, 2].map((k) => (I ? I.getX(i + k) : i + k)); a.fromBufferAttribute(P, t[0]); b.fromBufferAttribute(P, t[1]); c.fromBufferAttribute(P, t[2]); b.sub(a); c.sub(a); b.cross(c); for (const v of t) at[v].f.add(b); }
  const grid = new Map(), cell = (p) => [Math.floor(p.x / RAD), Math.floor(p.y / RAD), Math.floor(p.z / RAD)];
  for (const v of at) { const k = cell(v.p).join(); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(v); }
  const out = new Float32Array(n * 3);
  at.forEach((v, i) => { const [x, y, z] = cell(v.p), sum = c.set(0, 0, 0); a.copy(v.f).normalize(); for (let dx = -1; dx < 2; dx++) for (let dy = -1; dy < 2; dy++) for (let dz = -1; dz < 2; dz++) for (const u of grid.get(`${x + dx},${y + dy},${z + dz}`) || []) { const d = v.p.distanceTo(u.p); if (d < RAD && u.f.dot(a) > 0) sum.addScaledVector(u.f, 1 - d / RAD); } (sum.lengthSq() ? sum : a).normalize().toArray(out, i * 3); });
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3));
}
export class Kali {
  constructor(scene, eng, A) {
    this.e = eng; this.fx = eng.fx; const t = A.tex; let sk; A.kali.scene.traverse((o) => { if (o.isMesh) sk = o; }); addEars(sk); smooth(sk.geometry); this.shut = uniform(0); this.real = uniform(0); this.gone = uniform(1); this.eye = uniform(V());
    const lp = varying(positionGeometry), n = mobile ? texture(noiseTex(), lp.xy.add(lp.z).mul(.9)).g.sub(.5).mul(1.6).add(.5) : mx_noise_float(lp.mul(14)).mul(.5).add(.5), there = n.greaterThan(this.gone.mul(1.3).sub(.15)), soul = this.real.oneMinus(), pulse = sin(time.mul(2.4)).mul(.18).add(.9);
    // her eyes, measured on the scan: where they sit, seen along her nose. A round iris in an almond opening, a slit pupil, one catch of light
    const eyeAt = (x, y, z) => { const d = lp.sub(vec3(x, y, z)), u = d.x.mul(.987).add(d.z.mul(.163)), v = d.y, near = smoothstep(.03, .024, d.length()), r = vec2(u, v).length(), open = smoothstep(.0012, -.0012, v.abs().sub(u.div(.0175).pow(2).oneMinus().mul(.0125))), iris = smoothstep(.0148, .0134, r).mul(open).mul(near), slit = smoothstep(1.15, .85, vec2(u.div(.0034), v.div(.0112)).length()); return { iris, slit, ring: smoothstep(.0085, .0135, r), gold: smoothstep(.009, .003, r), spark: smoothstep(.0026, .0014, vec2(u.sub(.0042), v.sub(.0048)).length()).mul(near) }; };
    const eL = eyeAt(.0273, .5294, .3189), eR = eyeAt(-.061, .5306, .3043), both = (k) => eL[k].mul(eL.iris).add(eR[k].mul(eR.iris)), iris = eL.iris.add(eR.iris).mul(this.shut.oneMinus()).mul(this.real);
    const eyeCol = mix(mix(vec3(.3, .52, .045), vec3(.72, .62, .08), both('gold')), vec3(.05, .12, .012), both('ring').mul(.8)).mul(both('slit').oneMinus()).add(both('spark').mul(.9));
    const lid = smoothstep(.034, .024, lp.sub(vec3(.0273, .5294, .3189)).length()).max(smoothstep(.034, .024, lp.sub(vec3(-.061, .5306, .3043)).length())).mul(this.shut), m = new THREE.MeshStandardNodeMaterial(), alb = mix(texture(t.kali_albedo).rgb, vec3(.045, .04, .042), lid), bd = lp.dot(vec3(-.0691, .7793, .6229)).sub(.464).abs(), band = smoothstep(.0125, .0095, bd).mul(smoothstep(.108, .1, lp.sub(vec3(.001, .46, .169)).length())), violet = mix(vec3(.2, .025, .62), vec3(.42, .1, 1), smoothstep(.004, .0085, bd)), rim = normalView.dot(positionViewDirection).abs().oneMinus(); // fine hairs running nose to tail, a pale sheen where the coat turns from the light, and green-gold eyes
    const hair = texture(noiseTex(), vec2(lp.x.add(lp.y).mul(9), lp.z.mul(1.6))).g.mul(.6).add(texture(noiseTex(), vec2(lp.x.sub(lp.y).mul(23), lp.z.mul(5))).g.mul(.4)), coat = mix(float(.72), float(1.3), smoothstep(.3, .7, hair));
    // by day the coat is one even black with the hairs drawn on it: the baked texture differs from piece to piece and shows as patches.
    // Only what has a colour of its own (eyes, mouth) is still taken from it
    const own = smoothstep(.012, .045, alb.r.max(alb.g).max(alb.b).sub(alb.r.min(alb.g).min(alb.b))), fur = mix(vec3(.0085, .0075, .0095).mul(coat.mul(coat)), alb.mul(mix(float(.6), float(.16), smoothstep(.026, .02, lp.sub(vec3(.0273, .5294, .3189)).length()).max(smoothstep(.026, .02, lp.sub(vec3(-.061, .5306, .3043)).length())))), own.max(lid));
    m.colorNode = mix(mix(mix(alb, fur, this.real), eyeCol, iris), violet, band); m.normalNode = normalMap(texture(t.kali_normal), mix(float(1), float(.55), this.real)); m.roughnessNode = mix(mix(texture(t.kali_orm).g.mul(.8), mix(float(.82), float(.95), hair), this.real), float(.42), band.max(iris.mul(.8))); m.envMapIntensity = .8; m.metalness = 0; m.maskNode = there; m.maskShadowNode = there;
    m.emissiveNode = texture(t.kali_emissive).rgb.mul(4).mul(soul).mul(lid.oneMinus()).add(vec3(...GLOW).mul(rim.pow(2.2)).mul(pulse).mul(1.5).mul(soul)).add(alb.mul(mix(vec3(.55, .5, .8), vec3(.02), this.real))).add(violet.mul(band).mul(mix(float(1.3), float(.16), this.real))).add(vec3(.025, .023, .038).mul(rim.pow(3)).mul(coat).mul(this.real)).add(eyeCol.mul(iris).mul(.18)); sk.material = m; this.o = sk;
    const h = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide }); h.positionNode = positionLocal.add(normalLocal.mul(.007)).add(normalize(positionLocal.sub(this.eye)).mul(.05)); // sits behind her, so only its rim shows
    h.colorNode = mix(vec3(...GLOW), vec3(1.5, 1.2, 2.3), smoothstep(.1, .6, lp.y)).mul(pulse).mul(1.25); h.maskNode = there; h.toneMapped = false; h.fog = false; const hull = this.hull = new THREE.SkinnedMesh(sk.geometry, h); hull.bind(sk.skeleton, sk.bindMatrix);
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); this.body.add(A.kali.scene); sk.parent.add(hull); this.rig = new CatRig(A.kali.scene); this.root.scale.setScalar(NIGHT); this.o.castShadow = !mobile; this.o.receiveShadow = true; this.o.frustumCulled = hull.frustumCulled = false; scene.add(this.root); this.pos = this.root.position; this.tag = nameTag(scene, 'Kali the Cat', .22);
    if (!mobile) { this.lamp = new THREE.PointLight(0xa98cff, 0, 9, 1.8); scene.add(this.lamp); } this.orb = V(); this.vis = 0; this.hold = 0; this.em = 0; this.yaw = 0; this.spoke = -99; this.home();
  }
  // as a guide she is small on screen, so she can be lighter than when you play her
  detail(near) { const u = this.o.geometry.userData; if (u.far) this.o.geometry.setIndex(near ? u.near : u.far); }
  home() { const p = this.e.player, y = p.yaw; this.pos.set(p.pos.x - Math.cos(y) * 1.45 + Math.sin(y) * .55, 0, p.pos.z + Math.sin(y) * 1.45 + Math.cos(y) * .55); this.yaw = y; this.orb.copy(this.pos).setY(1.2); this.goal = null; this.hold = 0; this.mind = null; this.sp = 0; if (!this.e.cat?.on) this.detail(false); }
  // the house being hit now; else the one with most spirits heading to it; else the nearest spirit
  seek() {
    const E = this.e, h = E.player.pos; if (!E.run.on) return null; const n = new Map(); for (const s of E.spirits.list) if (s.st !== 'dead' && s.home && !s.home.state) n.set(s.home, (n.get(s.home) || 0) + (s.act === 'pound' && s.st === 'wind' ? 3 : 1)); let b = null, m = -1e9;
    for (const [p, k] of n) { const sc = k * 6 + (p.alarm > 0 ? 14 : 0) + (p.max - p.hp) * 2.2 - Math.hypot(p.x - h.x, p.z - h.z) * .45 + (this.goal?.house === p ? 7 : 0); if (sc > m) { m = sc; b = p; } } if (b) return { house: b, x: b.x, z: b.z, hot: b.alarm > 0 };
    let q = null; m = 1e9; for (const s of E.spirits.list) if (s.st !== 'dead') { const d = Math.hypot(s.x - h.x, s.z - h.z); if (d < m) { m = d; q = s; } } return q && m > 7 ? { foe: q, x: q.x, z: q.z } : null;
  }
  // She fights beside him: runs at a spirit near him, leaps, scratches, comes back. Weak at first, his upgrades make her strong.
  prey(r, not) { const E = this.e, h = E.player.pos; let b = null, m = r; for (const s of E.spirits.list) { if (s.st === 'dead' || s.st === 'rise' || s.dis > .5 || not?.has(s) || Math.hypot(s.x - h.x, s.z - h.z) > 15) continue; const d = Math.hypot(s.x - this.pos.x, s.z - this.pos.z); if (d < m) { m = d; b = s; } } return b; }
  get claw() { const E = this.e; return FIST * (CLAW[E.powers.lv.claws || 0] + lvl('paws') * .05) * E.mods.dmg; }
  fight(dt) {
    const E = this.e, f = this.fx, p = this.pos, l = E.powers.lv.claws || 0; let A = this.atk; if (!E.run.on || E.run.state === 'pick' || E.hp <= 0) { this.atk = null; this.body.rotation.x = 0; return false; }
    if (!A) { this.claws = (this.claws ?? 1.5) - dt; if (this.claws > 0 || this.vis < .7) return false; const s = this.prey(7.5); if (!s) { this.claws = .3; return false; } A = this.atk = { s, st: Math.hypot(s.x - p.x, s.z - p.z) < s.rad + 1.5 && Math.random() < .6 ? 'paw' : 'run', t: 0, left: CHAIN[l], done: new Set() }; }
    const s = A.s, dx = s.x - p.x, dz = s.z - p.z, d = Math.hypot(dx, dz) || 1, end = () => { this.atk = null; this.claws = REST[l]; this.body.rotation.x = 0; }; A.t += dt; let y = 0, v = 10, air = false;
    if (A.st === 'paw') { // close enough to box: two quick swipes
      v = 1.5; const w = .24, i = Math.floor(A.t / w), reach = s.rad + .55; if (s.st === 'dead' || i > 1 || d > reach + 1.6) { this.sp = 0; end(); return false; } if (d > reach) { p.x += dx / d * 4 * dt; p.z += dz / d * 4 * dt; } if (A.i !== i) { A.i = i; this.rig.swat = 0; A.hit = false; } if (!A.hit && A.t % w > .1) { A.hit = true; E.spirits.scratch(s, this.claw * .5, dx / d, dz / d); sfx.scratch(); this.marks(s, dx / d, dz / d); this.hits = (this.hits || 0) + .5; } }
    else if (A.st === 'run') { if (s.st === 'dead' || A.t > 1.4) { end(); return false; } const q = Math.min(11 * dt, d); p.x += dx / d * q; p.z += dz / d * q; if (d < s.rad + 1.7) { A.st = 'leap'; A.t = 0; A.x = p.x; A.z = p.z; A.hit = false; this.rig.swat = 0; } }
    else { const k = Math.min(1, A.t / .34), gap = s.rad + .3, tx = s.x - dx / d * gap, tz = s.z - dz / d * gap; if (k < .75) { const q = Math.min(1, dt * 14); p.x += (tx - p.x) * q; p.z += (tz - p.z) * q; } y = Math.sin(Math.PI * k) * .62; air = true; this.body.rotation.x = -Math.cos(Math.PI * k) * .5;
      if (!A.hit && k > .55) { A.hit = true; A.done.add(s); if (s.st !== 'dead') { E.spirits.scratch(s, this.claw, dx / d, dz / d); sfx.scratch(); this.marks(s, dx / d, dz / d); this.hits = (this.hits || 0) + 1; } }
      if (k >= 1) { const n = --A.left > 0 ? this.prey(4.5, A.done) : null; if (n) { A.s = n; A.st = 'run'; A.t = 0; } else { if (l > 2) this.burst(s); this.sp = 3; this.mind && (this.mind.t = 0); end(); air = false; y = 0; } } }
    const want = Math.atan2(dx, dz), a = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)); this.yaw += a * (1 - Math.exp(-18 * dt)); this.root.rotation.y = this.yaw; p.y = .015 + y; this.still = 0; this.root.updateMatrixWorld(); this.shut.value = 0; this.rig.update(dt, { world: this.body.matrixWorld, floor: air ? null : 0, keen: 1, v: v / NIGHT, turn: a * 4, pose: 'stand', fast: 13, lookYaw: 0, lookPitch: 0 }); return true;
  }
  burst(s) { const f = this.fx, p = this.pos; for (let i = 0; i < 2; i++) f.sprite(T.MAGIC, p.x, .5, p.z, { s0: .8, s1: 3, life: .4 + i * .12, vr: 6 - i * 11, c: [1.1, .6, 2.6] }); for (const q of this.e.spirits.list) if (q !== s && q.st !== 'dead' && q.dis < .5) { const x = q.x - p.x, z = q.z - p.z, d = Math.hypot(x, z) || 1; if (d < 1.8 + q.rad) this.e.spirits.scratch(q, this.claw * .5, x / d, z / d); } } // from level three her landing bursts with moonlight
  marks(s, ux, uz) { const f = this.fx, h = Math.min(1.3, s.h * .55); for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) { const t = j / 4 - .5, o = (i - 1) * .17 + t * .3; f.sprite(T.GLOW, s.x - ux * s.rad + uz * o, h + .28 - t * -.6 - .2, s.z - uz * s.rad - ux * o, { s0: .2, s1: .03, life: .16 + j * .035, c: [1.7, 1, 3.4] }); } } // three claw lines
  // Where she wants to be is always a spot in the square, chosen by her and kept until she gets there or changes her mind. Never a place beside him.
  think(dt) {
    const E = this.e, h = E.player.pos, p = this.pos, g = this.goal, f = this.fx, D = Math.hypot(h.x - p.x, h.z - p.z), pv = E.player.vel, M = this.mind ||= { t: 0, x: p.x, z: p.z, sp: 0, wait: false }; M.t -= dt; const go = (x, z, sp, t) => { M.x = x; M.z = z; keep(E.world, M); M.sp = sp; M.t = t; }, there = Math.hypot(M.x - p.x, M.z - p.z) < .5;
    if (D > 30) { this.vis = 0; this.home(); M.x = p.x; M.z = p.z; return M; }
    const far = g ? Math.hypot(g.x - h.x, g.z - h.z) : 0, stop = g?.house ? Math.max(g.house.hx, g.house.hz) + 1.6 : 2.6; this.lead = !!g && far > stop + 5.5;
    if (this.lead) { // run to where the trouble is, but look back: if he falls behind she sits down and calls
      const mine = Math.hypot(g.x - p.x, g.z - p.z); if (M.wait ? D < 4.5 : D > 8 && mine < far) { M.wait = !M.wait; M.t = M.w = 0; if (M.wait && f.time - this.spoke > 3.5) { this.spoke = f.time; sfx.meow(); } } if (M.wait) { M.w = (M.w || 0) + dt; if (M.w < 3.5) go(p.x, p.z, 0, .2); else if (M.t <= 0 || there) go(h.x + R(-1.5, 1.5), h.z + R(-1.5, 1.5), 8.4, .6); return M; } // still not coming? she goes and fetches him
      if (M.t <= 0) { const a = Math.atan2(h.x - g.x, h.z - g.z) + (this.whim ||= R(-.5, .5)); go(g.x + Math.sin(a) * stop, g.z + Math.cos(a) * stop, D > 14 && mine > far ? 11 : 7.4, .5); } return M; }
    M.wait = false;
    if (D > 11) { if (M.t <= 0 || there) go(h.x + pv.x * .7 + R(-3, 3), h.z + pv.z * .7 + R(-3, 3), 9.5, .7); return M; } // too far from him: catch up
    const s = this.prey(13); if (s) { if (M.t <= 0 || there) { this.side = Math.random() < .25 ? -(this.side || 1) : this.side || 1; const a = Math.atan2(p.x - s.x, p.z - s.z) + this.side * R(.5, 1.1), r = s.rad + R(1.9, 2.9); go(s.x + Math.sin(a) * r, s.z + Math.cos(a) * r, R(2.6, 4.8), R(.5, 1)); } return M; } // circle it, waiting for an opening
    if (D > 6.5 && !M.sp) M.t = 0; if (M.t <= 0) { const a = R(0, 6.283), r = R(1.8, 5), lazy = Math.hypot(pv.x, pv.z) < 1; D > 6.5 ? go(h.x + pv.x * 1.1 + Math.sin(a) * 2.4, h.z + pv.z * 1.1 + Math.cos(a) * 2.4, lazy ? 3.2 : 8, 1.4) : lazy && Math.random() < .55 ? go(p.x, p.z, 0, R(2.5, 5)) : go(h.x + Math.sin(a) * r, h.z + Math.cos(a) * r, R(1.3, 2.6), R(2.5, 5)); } return M;
  }
  // walks the way she faces: she has to turn, speed up and slow down, and goes round what stands in the way
  walk(dt, M) {
    const p = this.pos, dx = M.x - p.x, dz = M.z - p.z, d = Math.hypot(dx, dz), W = this.e.world, open = (a) => !W.hit(p.x + Math.sin(a) * .95, .35, p.z + Math.cos(a) * .95, .22); let to = d > .25 && M.sp ? Math.atan2(dx, dz) : this.yaw;
    if (d > .25 && M.sp && !W.hit(p.x, .35, p.z, .2) && !open(to)) { for (const o of [.5, -.5, 1, -1, 1.6, -1.6]) if (open(to + o * (this.side || 1))) { to += o * (this.side || 1); break; } }
    const a = Math.atan2(Math.sin(to - this.yaw), Math.cos(to - this.yaw)), rate = 9 + this.sp * .3; this.turnV = THREE.MathUtils.clamp(a * 9, -rate, rate); this.yaw += this.turnV * dt; const want = d < .25 ? 0 : Math.min(M.sp, d * 3.2 + .4) * Math.max(.12, Math.cos(a)); this.sp += THREE.MathUtils.clamp(want - this.sp, -22 * dt, 15 * dt); p.x += Math.sin(this.yaw) * this.sp * dt; p.z += Math.cos(this.yaw) * this.sp * dt;
  }
  update(dt) {
    const E = this.e, h = E.player.pos, f = this.fx; if ((this.hold -= dt) <= 0 || (this.goal?.house && this.goal.house.state)) { const g = this.seek(), was = this.goal; this.hold = g?.house ? 2.2 : .8; this.goal = g; if (g?.house !== was?.house) this.whim = 0; if (g?.house && g.house !== was?.house && f.time - this.spoke > 7) { this.spoke = f.time; sfx.meow(); if (!this.told) { this.told = 1; E.run.say('Kali has found them. Follow her light', 3); } } }
    const g = this.goal; if (g?.foe) { g.x = g.foe.x; g.z = g.foe.z; } let go = 1; this.sp ??= 0;
    if (!this.fight(dt)) {
      const M = this.think(dt); this.walk(dt, M); this.root.rotation.y = this.yaw; go = this.sp > .3 ? 1 : 0; this.still = go ? 0 : (this.still || 0) + dt; const s = M.wait ? null : this.prey(9), at = s || h, look = Math.atan2(at.x - this.pos.x, at.z - this.pos.z) - this.yaw;
      this.pos.y = .015; this.root.updateMatrixWorld(); this.shut.value = this.rig.eye; this.rig.update(dt, { world: this.body.matrixWorld, floor: 0, keen: s || g ? .6 : 0, v: go ? Math.min(this.sp, 9) / NIGHT : 0, turn: go ? this.turnV * .5 : 0, pose: this.still > (M.wait ? .5 : 1.8) && !s ? 'sit' : 'stand', fast: 5, lookYaw: go ? 0 : THREE.MathUtils.clamp(Math.atan2(Math.sin(look), Math.cos(look)), -1.1, 1.1), lookPitch: go ? 0 : -.2 }); }
    const near = !this.lead; this.vis += (1 - this.vis) * (1 - Math.exp(-1.6 * dt)); this.gone.value = 1 - this.vis;
    // her light drifts after her
    const o = this.orb, k = 1 - Math.exp(-3.4 * dt), tx = this.pos.x - Math.sin(this.yaw) * .95 + Math.sin(f.time * 1.3) * .2, tz = this.pos.z - Math.cos(this.yaw) * .95 + Math.cos(f.time * 1.6) * .2; o.x += (tx - o.x) * k; o.z += (tz - o.z) * k; o.y += (1.5 + Math.sin(f.time * 2.2) * .13 - o.y) * k; if (this.lamp) { this.lamp.position.copy(o); this.lamp.intensity = 6.5 * this.vis * (1 + Math.sin(f.time * 5) * .07); }
    this.em += dt * 15; while (this.em > 1) { this.em--; f.sprite(T.GLOW, o.x, o.y, o.z, { s0: .26, s1: .06, life: .28, drag: .1, c: [1.3, 1, 2.6] }); if (Math.random() < .3) f.spark(o.x + R(-.1, .1), o.y, o.z + R(-.1, .1), R(-.3, .3), R(-.2, .5), R(-.3, .3), { g: .3, life: R(.8, 1.7), size: .02, k: -4, drag: .4 }); if (go && Math.random() < .35) f.sprite(T.GLOW, this.pos.x - Math.sin(this.yaw) * .5 + R(-.12, .12), .06, this.pos.z - Math.cos(this.yaw) * .5 + R(-.12, .12), { s0: .2, s1: .05, life: .9, c: [.8, .5, 1.9] }); }
    if (g && !near && (this.tr = (this.tr || 0) - dt) < 0) { this.tr = .2; const u = this.step = ((this.step || 0) + .13) % 1; f.sprite(T.GLOW, this.pos.x + (g.x - this.pos.x) * u, .22, this.pos.z + (g.z - this.pos.z) * u, { s0: .55, s1: .1, life: 1.3, vy: .25, c: [.9, .6, 2.2] }); } // breadcrumbs to the house
    this.root.updateMatrixWorld(); this.root.worldToLocal(this.eye.value.copy(E.camera.position)); this.tag.at.set(this.pos.x, 1.42 + Math.sin(f.time * 1.8) * .04, this.pos.z); this.tag.fade.value = this.vis * THREE.MathUtils.smoothstep(this.tag.at.distanceTo(E.camera.position), 2, 4);
  }
}
