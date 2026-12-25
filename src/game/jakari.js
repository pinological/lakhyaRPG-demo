// Jakari, who sends the spirits. His power is the green of the forest: a shield of living veins, thorns that run through the ground,
// leaves that fly like knives, a drum whose beat rolls over the square, and vines that hold Lakhey until his fire burns them away.
import * as THREE from 'three/webgpu';
import { Fn, attribute, uniform, texture, vec2, vec3, vec4, float, mix, smoothstep, sin, cos, abs, time, uv, normalize, acos, clamp, dot, positionGeometry, normalGeometry, normalLocal, positionLocal, normalView, positionViewDirection, varying } from 'three/tsl';
import { mobile } from './env.js';
import { noiseTex } from './lite.js';
import { T } from './fx.js';
import { sfx, from } from './audio.js';
export const GREEN = [.3, 2, .5], LEAF = [.75, 1.9, .3];
const R = (a, b) => a + Math.random() * (b - a), cl = THREE.MathUtils.clamp, MANY = 48;
const PLAN = [['leaf', 'vine', 'drum'], ['thorn', 'drum', 'vine', 'leaf'], ['drum', 'vine', 'thorn', 'leaf', 'thorn']], CLIP = { leaf: ['PunchR', .6], vine: ['Cast', 1], drum: ['Slam', .95], thorn: ['Swing', .8] };

// A tapering stem along a curve. aC holds the middle of the stem at every point and how far along it is, so it can grow out of nothing
function stem(path, r, seg, sides, leaves, size) {
  const P = [], N = [], C = [], I = [], a = new THREE.Vector3(), b = new THREE.Vector3(), t = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) { const k = i / seg; path(k, a); path(Math.min(1, k + .01), b); path(Math.max(0, k - .01), t); t.subVectors(b, t).normalize(); u.set(0, 1, 0).cross(t); if (u.lengthSq() < .01) u.set(1, 0, 0); u.normalize(); v.crossVectors(t, u); const w = r * (1 - k ** 1.6) * (i % 4 === 2 ? 1.35 : 1) + .002; for (let j = 0; j < sides; j++) { const q = j / sides * 6.2832, c = Math.cos(q), s = Math.sin(q), n = [u.x * c + v.x * s, u.y * c + v.y * s, u.z * c + v.z * s]; P.push(a.x + n[0] * w, a.y + n[1] * w, a.z + n[2] * w); N.push(...n); C.push(a.x, a.y, a.z, k); if (i < seg) { const x = i * sides + j, y = i * sides + (j + 1) % sides; I.push(x, y, x + sides, y, y + sides, x + sides); } } }
  for (let l = 0; l < leaves; l++) { const k = (l + .7) / (leaves + .3), g = l * 2.4, h = size * (1 - k * .4), o = P.length / 3; path(k, a); const d = [Math.cos(g), .45, Math.sin(g)], s = [-Math.sin(g), 0, Math.cos(g)]; for (const [f, w, up] of [[0, 0, 0], [.45, .3, .06], [.45, -.3, .06], [1, 0, -.12]]) { P.push(a.x + (d[0] * f + s[0] * w) * h, a.y + (d[1] * f + up) * h, a.z + (d[2] * f + s[2] * w) * h); N.push(-d[0] * .4, 1, -d[2] * .4); C.push(a.x, a.y, a.z, k); } I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); G.setAttribute('aC', new THREE.Float32BufferAttribute(C, 4)); G.setIndex(I); return G;
}
const SHAPE = {
  coil: () => stem((k, o) => { const a = k * 15, r = .54 - k * .1 + Math.sin(k * 9) * .02; return o.set(Math.cos(a) * r, k * 1.62, Math.sin(a) * r); }, .062, mobile ? 44 : 64, mobile ? 5 : 7, 9, .2),
  thorn: () => stem((k, o) => o.set(Math.sin(k * 2.2) * .34, k * 1.5, (1 - Math.cos(k * 1.7)) * .42), .15, 12, 6, 3, .3),
  dart: () => stem((k, o) => o.set(0, Math.sin(k * 3.14) * .03, k * .7 - .35), .03, 5, 4, 5, .24) };

export class Jakari {
  constructor(scene, S) {
    this.S = S; this.e = S.e; this.fx = S.fx; this.vines = []; this.old = []; this.beats = []; this.s = null; this.in = {};
    for (const k in SHAPE) this.in[k] = this._vines(scene, SHAPE[k]());
    this._shield(scene); this._beats(scene);
  }
  _vines(scene, b) { // iA: place and turn. iB: size, grown, heat (past one it burns away), seed
    const g = new THREE.InstancedBufferGeometry(); g.index = b.index; for (const k of ['position', 'normal', 'aC']) g.setAttribute(k, b.attributes[k]); const at = ['iA', 'iB'].map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MANY * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }); g.instanceCount = 0;
    const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: .7 }), A = attribute('iA', 'vec4'), B = attribute('iB', 'vec4'), C = attribute('aC', 'vec4');
    m.positionNode = Fn(() => { const c = cos(A.w), s = sin(A.w), turn = (v) => vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s))), k = smoothstep(0, .16, B.y.mul(1.17).sub(C.w)), p = mix(C.xyz, positionGeometry, k).toVar(); p.x.addAssign(sin(time.mul(2.6).add(B.w.mul(40)).add(C.y.mul(3))).mul(.035).mul(C.w)); normalLocal.assign(normalize(turn(normalGeometry))); return turn(p).mul(B.x).add(A.xyz); })();
    const v = varying(vec4(C.w, B.z, B.w, B.y)), q = varying(positionGeometry), n = texture(noiseTex(), q.xy.add(q.z).mul(.5).add(v.z)).g, vein = smoothstep(.05, 0, abs(n.sub(.5))), rim = normalView.dot(positionViewDirection).abs().oneMinus().pow(2.2), hot = clamp(v.y, 0, 1), cut = v.y.sub(1).max(0), edge = smoothstep(.16, 0, n.sub(cut)).mul(smoothstep(0, .05, cut));
    m.colorNode = mix(mix(vec3(.11, .075, .035), vec3(.15, .33, .06), smoothstep(.35, .7, n.add(v.x.mul(.35)))), vec3(.02, .012, .008), hot.mul(.8)); m.maskNode = n.greaterThan(cut.mul(1.1).sub(.06));
    m.emissiveNode = vec3(.03, 1.45, .14).mul(vein.mul(.7).add(rim.mul(.75)).add(.2).add(smoothstep(.8, 1, v.x).mul(.5)).add(smoothstep(.72, 1, sin(v.x.mul(9).sub(time.mul(4.5)).add(v.z.mul(6)))).mul(.65))).mul(hot.oneMinus()).add(vec3(3, .75, .1).mul(hot.mul(vein.mul(1.4).add(rim.mul(.8)).add(.12)))).add(vec3(5, 1.5, .25).mul(edge));
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.visible = false; o.receiveShadow = true; scene.add(o); return { o, g, at, n: 0 };
  }
  _shield(scene) {
    const u = this.u = { k: uniform(0), hit: uniform(new THREE.Vector3(0, 0, 1)), ht: uniform(9), hurt: uniform(0), brk: uniform(0) }, m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true }); m.fog = false; m.toneMapped = false;
    const p = normalize(positionGeometry), tx = (s, d) => texture(noiseTex(), vec2(p.x.add(p.z.mul(.7)), p.y.add(p.z.mul(.5))).mul(s).add(d)).g, a = tx(.11, time.mul(.006)), b = tx(.23, time.mul(-.01).add(.4)), veins = smoothstep(.045, 0, abs(a.sub(.5))).add(smoothstep(.03, 0, abs(b.sub(.5))).mul(.6));
    const rim = normalView.dot(positionViewDirection).abs().oneMinus().pow(2.4), hex = (() => { const q = vec2(uv().x.mul(26), uv().y.mul(13)), c = (x) => cos(x.mul(6.2832)); return smoothstep(.35, -.7, c(q.x).add(c(q.x.mul(.5).add(q.y.mul(.866)))).add(c(q.x.mul(-.5).add(q.y.mul(.866))))); })();
    const ang = acos(clamp(dot(p, u.hit), -.999, .999)), wave = smoothstep(.22, 0, abs(ang.sub(u.ht.mul(3.4)))).mul(smoothstep(.7, 0, u.ht)), spot = smoothstep(.9, 0, ang).mul(smoothstep(.35, 0, u.ht)), crack = smoothstep(.03, 0, abs(tx(.17, .8).sub(.5))).mul(smoothstep(.15, 1, u.hurt)), sweep = smoothstep(.12, 0, abs(p.y.sub(sin(time.mul(1.3)).mul(1.1)))).mul(.3);
    const c = vec3(.1, .95, .28).mul(rim.mul(1.5).add(veins.mul(.42)).add(hex.mul(.1).mul(rim.add(.35))).add(sweep.mul(hex.add(.3))).add(.035)).add(vec3(.45, 1.7, .5).mul(wave.mul(hex.add(.45)).add(spot.mul(.5)))).add(vec3(1.6, 1.5, .5).mul(crack));
    const grow = smoothstep(0, .14, u.k.mul(2.3).sub(p.y.add(1))), gone = smoothstep(u.brk.sub(.04), u.brk.add(.06), b); m.colorNode = c.mul(grow).mul(gone).mul(u.brk.oneMinus()); m.positionNode = positionLocal.mul(u.brk.mul(.4).add(1));
    const o = this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, mobile ? 32 : 48, mobile ? 20 : 32), m); o.visible = false; o.frustumCulled = false; o.renderOrder = 9.5; scene.add(o);
  }
  _beats(scene) { // the drum rolls outwards as a low wall of green. Jump over it, or roll through
    const a = uniform(0).onObjectUpdate(({ object }) => object.userData.a ?? 0), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true }); m.fog = false; m.toneMapped = false; const u = uv(), n = texture(noiseTex(), vec2(u.x.mul(6), u.y.mul(.12).sub(a.mul(.7)))).g, s = smoothstep(1, .1, u.y.add(n.sub(.5).mul(1.3))).mul(smoothstep(1, .8, a)); m.colorNode = vec3(.16, 1.25, .35).mul(s).mul(n.add(.35)).add(vec3(.6, 1.7, .5).mul(smoothstep(.14, 0, u.y)).mul(smoothstep(1, .8, a)));
    const g = new THREE.CylinderGeometry(1, 1, 1, 64, 4, true).translate(0, .5, 0); this.walls = Array.from({ length: 5 }, () => { const o = new THREE.Mesh(g, m); o.visible = false; o.frustumCulled = false; o.renderOrder = 9; scene.add(o); return o; });
  }
  warm(on) { for (const k in this.in) { const q = this.in[k]; q.o.visible = on; q.g.instanceCount = on ? 1 : 0; if (on) { q.at[0].setXYZW(0, 1, 0, 4, 0); q.at[1].setXYZW(0, 1, 1, .5, 0); q.at.forEach((a) => { a.needsUpdate = true; }); } } this.dome.visible = this.walls[0].visible = on; this.u.k.value = on ? 1 : 0; this.dome.position.set(-1, 1, 4); }
  clear() { this.old.push(...this.vines); this.vines.length = 0; this.beats.forEach((b) => { b.o.visible = false; }); this.beats.length = 0; this.dome.visible = false; this.s = null; this.draw(); }
  grow(shape, x, z, o = {}) { if (this.vines.length >= 90) return null; const v = this.old.pop() || {}; Object.assign(v, { shape, x, z, y: 0, yaw: R(0, 6.28), s: 1, t: 0, up: .16, hold: .55, down: .4, heat: 0, seed: Math.random(), stay: false }, o); this.vines.push(v); return v; }
  motes(x, y, z, n, sp = 2, c = GREEN) { for (let i = 0; i < n * (mobile ? .6 : 1); i++) { const a = R(0, 6.283); this.fx.sprite(T.GLOW, x + Math.cos(a) * .3, y + R(-.3, .4), z + Math.sin(a) * .3, { vx: Math.cos(a) * sp * R(.3, 1), vy: R(.5, 1.5) * sp * .5, vz: Math.sin(a) * sp * R(.3, 1), s0: R(.12, .3), s1: .04, life: R(.5, 1.2), drag: 1.6, c }); } }
  // the ground opens: a cluster of thorns
  burst(x, z, n = 4, s = 1) { for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R(-.4, .4), r = R(.15, .65) * s; this.grow('thorn', x + Math.cos(a) * r, z + Math.sin(a) * r, { yaw: a + Math.PI / 2 - 1.2, s: R(.75, 1.15) * s }); } this.fx.dust({ x, y: -.1, z }, .8 * s, 3); this.fx.sprite(T.GLOW, x, .3, z, { s0: 2.4 * s, s1: .5, life: .3, c: GREEN }); this.motes(x, .5, z, 5); }
  live(s) { return this.s === s && s.st !== 'dead' && this.S.list.includes(s); }
  phase(s) { const k = s.hp / s.max; return k > .66 ? 0 : k > .33 ? 1 : 2; }
  meet(s) { this.s = s; s.turn = 0; s.ph0 = 0; s.sh = 0; s.open = 0; s.cool = 1.2; this.S.own(s); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; this.fx.after(i * .05, () => this.burst(s.x + Math.cos(a) * 2, s.z + Math.sin(a) * 2, 2, .9)); } this.motes(s.x, 1.5, s.z, 26, 4); }
  wind(s) { // choose what comes next, and show where it will land
    const E = this.e, h = E.player.pos, p = this.phase(s), S = this.S; let k = PLAN[p][s.turn++ % PLAN[p].length]; if (k === 'vine' && E.bound) k = 'leaf'; const [clip, dur] = CLIP[k]; s.st = 'wind'; s.t = 0; s.done = 0; s.home = null; s.act = k; s.dur = dur * (1 - p * .08); s.lockYaw = k === 'thorn'; S.anim(s, clip, s.dur);
    if (k === 'vine') { const v = E.player.vel; s.vt = [{ x: h.x, z: h.z }]; if (p) s.vt.push({ x: h.x + cl(v.x, -4, 4) * .7 + R(-1, 1), z: h.z + cl(v.z, -4, 4) * .7 + R(-1, 1) }); if (p > 1) s.vt.push({ x: h.x + R(-4, 4), z: h.z + R(-4, 4) }); s.vt.forEach((q) => { S.mark(q.x, q.z, 1.75, s.dur, 2); this.motes(q.x, .2, q.z, 6, 1); }); from(h.x, h.z).vine(.5); }
    if (k === 'thorn') { const a = Math.atan2(h.x - s.x, h.z - s.z); s.yaw = a; s.vt = []; const lanes = p > 1 ? [-.42, 0, .42] : [0]; for (const b of lanes) for (let i = 1; i <= 8; i++) { const x = s.x + Math.sin(a + b) * (i * 1.45 + .6), z = s.z + Math.cos(a + b) * (i * 1.45 + .6); if (this.e.world.hit(x, 2.5, z, 0) === 'house') break; s.vt.push({ x, z, i }); if (i % (p > 1 ? 3 : 1) === (p > 1 ? 1 : 0)) S.mark(x, z, 1, s.dur + i * .06, 2); } from(s.x, s.z).vine(.6); }
    if (k === 'drum') S.mark(s.x, s.z, 2.6, s.dur, 2); if (k === 'leaf') this.motes(s.x, 1.8, s.z, 14, 2, LEAF);
  }
  act(s) {
    const E = this.e, h = E.player.pos, p = this.phase(s), S = this.S, k = s.act; s.st = 'go'; s.t = 0; s.think = R(.1, .5); s.cool = (E.bound ? 1.9 : 1.5) - p * .35 + R(0, .3); const a = Math.atan2(h.x - s.x, h.z - s.z);
    if (k === 'drum') for (let i = 0; i <= p; i++) this.fx.after(i * .5, () => this.live(s) && s.st !== 'chant' && this.beat(s));
    if (k === 'leaf') for (let v = 0; v < (p > 1 ? 2 : 1); v++) this.fx.after(v * .4, () => { if (!this.live(s)) return; const n = 7 + p * 2, b = Math.atan2(h.x - s.x, h.z - s.z); for (let i = 0; i < n; i++) S.shoot(s.x, 1.2, s.z, b + (i - (n - 1) / 2) * .17 + (v ? .085 : 0), 10.5, 1); from(s.x, s.z).leaf(); });
    if (k === 'thorn') { for (const q of s.vt) this.fx.after(q.i * .06, () => { if (!this.live(s)) return; this.burst(q.x, q.z, 3, .95); S.strike(q.x, q.z, 1.05, 14); }); from(s.x, s.z).vine(1); E.shake(.35); }
    if (k === 'vine') { let got = false; for (const q of s.vt) { this.burst(q.x, q.z, 5, 1.15); if (!got && Math.hypot(h.x - q.x, h.z - q.z) < 1.85 && h.y < 1 && E.snare(s)) got = true; } from(h.x, h.z).vine(1); E.shake(.3); }
  }
  beat(s, mine) { const o = this.walls.find((w) => !w.visible); if (!o) return; o.visible = true; o.position.set(s.x, .03, s.z); this.beats.push({ o, r: .8, hit: 0, mine: mine && new Set() }); this.fx.dust({ x: s.x, y: -.1, z: s.z }, 1.4, 4); this.fx.sprite(T.MAGIC, s.x, 1.4, s.z, { s0: 1.4, s1: 5, life: .5, vr: 3, c: GREEN }); from(s.x, s.z).drum(1); this.e.shake(.4); }
  // twice in the fight he shuts himself in and calls for help
  chant(s) { const E = this.e, S = this.S; s.st = 'chant'; s.t = 0; s.shT = 0; s.sh = s.shm = s.max * .11; s.lean = 0; s.beatT = 1.6; this.u.brk.value = this.u.hurt.value = this.u.k.value = 0; this.u.ht.value = 9; S.anim(s, 'Ultimate', 1.07); E.run.say('Break his green shield', 2.6); from(s.x, s.z).shield(); sfx.roar(); S.pack(mobile ? 7 : 10); for (let i = 0; i < 2 + s.ph0; i++) S.spawn(i % 2 ? 'khyah' : 'kichkandi', false, s); }
  // true when the shield takes the blow
  soak(s, dmg, x, z) {
    if (!(s.sh > 0)) return false; const u = this.u; s.sh -= dmg; u.hit.value.set(x - s.x, R(-.3, .5), z - s.z).normalize(); u.ht.value = 0; const c = this.dome.position, r = this.dome.scale.x, p = u.hit.value; this.motes(c.x + p.x * r, c.y + p.y * r, c.z + p.z * r, 6, 2.5); from(s.x, s.z).ping(); if (s.sh <= 0) this.shatter(s); return true;
  }
  shatter(s) { s.sh = 0; s.st = 'go'; s.stun = 3.4; s.open = 3.4; s.cool = 3.6; s.an = null; const f = this.fx, c = this.dome.position, r = this.dome.scale.x; this.breaking = .001; for (let i = 0; i < 22; i++) { const a = R(0, 6.283), b = R(-.6, 1); f.sprite(i % 3 ? T.GLOW : T.MAGIC, c.x + Math.cos(a) * r * .9, c.y + b * r * .8, c.z + Math.sin(a) * r * .9, { vx: Math.cos(a) * 5, vy: 1.5 + b * 3, vz: Math.sin(a) * 5, drag: 1.4, s0: R(.4, 1), s1: .1, life: R(.5, 1.1), c: GREEN }); } f.flash({ x: c.x, y: 2, z: c.z }, 70, .5, 0x6dff8a); this.e.stop(.12); this.e.shake(.8); from(s.x, s.z).shatter(); this.e.run.say('His shield is broken. Strike now', 2.4); }
  end(s) { if (this.s !== s) return; s.sh = 0; if (this.dome.visible && !this.breaking) this.breaking = .001; this.beats.forEach((b) => { b.r = Math.max(b.r, 10.5); b.hit = 1; }); this.e.loose(false); this.motes(s.x, 1.4, s.z, 40, 5); this.motes(s.x, 1.4, s.z, 20, 3, LEAF); this.s = null; }
  update(dt) {
    const E = this.e, h = E.player.pos, u = this.u, s = this.s; u.ht.value += dt;
    if (s && s.st !== 'dead') {
      s.open = Math.max(0, s.open - dt); if (s.st !== 'rise' && s.st !== 'chant' && !s.open) { const p = this.phase(s); if (p > s.ph0 && !E.bound) { s.ph0 = p; this.chant(s); } }
      if (s.st === 'chant') { s.shT += dt; if (!s.an) { this.S.anim(s, 'Ultimate', 1.07); s.an.t = 1; s.an.w = .9; } if ((s.beatT -= dt) < 0) { s.beatT = 2.7; this.beat(s); } if (s.shT > 16) { s.sh = 0; s.st = 'go'; s.cool = 1; this.breaking = .001; this.S.strike(s.x, s.z, 6, 20); this.fx.ring({ x: s.x, y: .05, z: s.z }, 6, .5, 1); this.motes(s.x, 1.4, s.z, 30, 7); from(s.x, s.z).shatter(); E.shake(.8); } }
      this.dome.position.set(s.x, s.h * .47, s.z); this.dome.scale.setScalar(s.h * .66); if (s.sh > 0) { this.dome.visible = true; u.k.value = Math.min(1, u.k.value + dt * 1.6); u.hurt.value = 1 - s.sh / s.shm; if (Math.random() < dt * 9) { const a = R(0, 6.283), r = this.dome.scale.x; this.fx.sprite(T.GLOW, s.x + Math.cos(a) * r, .1, s.z + Math.sin(a) * r, { vy: R(.8, 1.8), s0: .22, s1: .05, life: 1.3, c: GREEN }); } }
    }
    if (this.breaking) { this.breaking += dt * 2.2; u.brk.value = Math.min(1, this.breaking); if (this.breaking >= 1) { this.breaking = 0; this.dome.visible = false; u.k.value = 0; } }
    for (let i = this.beats.length - 1; i >= 0; i--) { const b = this.beats[i]; b.r += dt * 8.5; const k = b.r / 13; b.o.scale.set(b.r, .75, b.r); b.o.userData.a = k; if (b.mine) { for (const q of this.S.list) if (q.st !== 'dead' && q.dis < .6 && !b.mine.has(q) && Math.abs(Math.hypot(q.x - b.o.position.x, q.z - b.o.position.z) - b.r) < .5 + q.rad) { b.mine.add(q); this.S.damage(q.x, .8, q.z, .1, 2.6 * E.mods.dmg); } } else if (!b.hit && Math.abs(Math.hypot(h.x - b.o.position.x, h.z - b.o.position.z) - b.r) < .4) { if (h.y > .55) b.hit = 1; else { b.hit = 1; E.hurt(12, b.o.position.x, b.o.position.z); } } if (k >= 1) { b.o.visible = false; this.beats.splice(i, 1); } }
    for (let i = this.vines.length - 1; i >= 0; i--) { const v = this.vines[i]; v.t += dt; if (v.burn) { v.heat += dt * 1.7; if (v.heat > 2) v.t = 99; } if (v.t >= v.up + v.hold + v.down && !(v.stay && !v.burn)) { this.old.push(v); this.vines.splice(i, 1); v.burn = false; } }
    this.draw();
  }
  draw() {
    for (const k in this.in) this.in[k].n = 0; const add = (k, x, y, z, yaw, s, g, heat, seed) => { const q = this.in[k]; if (q.n >= MANY) return; q.at[0].setXYZW(q.n, x, y, z, yaw); q.at[1].setXYZW(q.n++, s, g, heat, seed); };
    for (const v of this.vines) { if (v.heat < .5 && this.e.fx.time > (v.lit || 0)) { v.lit = this.e.fx.time + .16; this.e.fx.sprite(T.GLOW, v.x, v.y + .35, v.z, { s0: 2 * v.s, s1: 1.5 * v.s, life: .34, a: .3, c: [.01, .42, .05] }); } // light on the ground and air around it
      const g = v.stay ? Math.min(1, v.t / v.up) : v.t < v.up ? v.t / v.up : Math.min(1, Math.max(0, (v.up + v.hold + v.down - v.t) / v.down)); add(v.shape, v.x, v.y, v.z, v.yaw, v.s, v.burn ? 1 : 1 - (1 - g) ** 2, v.heat, v.seed); }
    if (this.e.as?.on) for (const q of this.e.as.leaves) add('dart', q.x, q.y, q.z, Math.atan2(q.vx, q.vz), 1.1, 1, 0, q.leaf);
    for (const q of this.S.shots) if (q.leaf) add('dart', q.x, q.y, q.z, Math.atan2(q.vx, q.vz), 1.25, 1, 0, q.leaf);
    for (const k in this.in) { const q = this.in[k]; q.g.instanceCount = q.n; q.o.visible = q.n > 0; if (q.n) for (const a of q.at) { a.clearUpdateRanges(); a.addUpdateRange(0, q.n * 4); a.needsUpdate = true; } }
  }
  // three vines wind round him
  coil(p) { this.held = [0, 1, 2].map((i) => this.grow('coil', p.x, p.z, { y: p.y, yaw: i * 2.09, s: 1 + i * .07, up: .3 + i * .08, stay: true })).filter(Boolean); }
  warmth(k, p) { this.held?.forEach((v) => { v.heat = k * .85; v.x = p.x; v.z = p.z; v.y = p.y; }); }
  uncoil(burn) { this.held?.forEach((v) => { v.stay = false; if (burn) { v.burn = true; v.heat = Math.max(1, v.heat); } else { v.t = v.up; v.hold = 0; } }); this.held = null; }
}
