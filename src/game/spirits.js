// Newari spirits: Khyah, the hairy house spirit, and Kichkandi, whose feet point backwards. Each kind is one draw call for the near ones and one for the swarm (see puppet.js).
import * as THREE from 'three/webgpu';
import { texture, uniform, vec3, smoothstep, sin, abs, positionGeometry, varying, mx_noise_float, uv, length, atan, interleavedGradientNoise, screenCoordinate, positionView, normalView, positionViewDirection } from 'three/tsl';
import { Puppet, dropPuppet } from './puppet.js';
import { env, mobile } from './env.js';
import { T } from './fx.js';
import { sfx, from } from './audio.js';
import { noiseTex } from './lite.js';
const R = (a, b) => a + Math.random() * (b - a), CAP = 28, VIO = [.75, .3, 2.1];
export const KINDS = { khyah: { hp: 3, sp: 2.5, rad: .55, h: 1.95, eyes: 4, fill: [.4, .37, .38], rim: [.3, .26, .55] }, kichkandi: { hp: 2, sp: 4.3, rad: .42, h: 1.95, eyes: 2, fill: [.12, .12, .17], rim: [.42, .3, 1.15] } }, LIE = mobile ? 4 : 9, BODIES = mobile ? 7 : 14; // LIE: bodies left on the ground at once
// NEAR: how many get their own cloth and physics. Everyone past that is posed by the graphics card. SWARM: most of one kind at once
export const NEAR = mobile ? 6 : 12, SWARM = mobile ? 72 : 160, CLIPS = ['Idle', 'Walk', 'Jog', 'Sprint', 'PunchR', 'PunchL', 'Swing', 'Cast'], GRID = 27, CELL = 2;
// seconds into each clip at which the blow lands
const HIT = { Swing: .42, PunchR: .27, PunchL: .22, Cast: .28, Slam: .87, Ultimate: 1.07 };

export class Spirits {
  constructor(scene, eng, A) { this.scene = scene; this.e = eng; this.fx = eng.fx; this.w = eng.world; this.list = []; this.shots = []; this.hard = 1; this.lod = 9; this.head = new Int16Array(GRID * GRID); this.link = new Int16Array(SWARM * 2); this._mesh(A); this._marks(); }
  _mesh(A) {
    this.im = {}; for (const kind in KINDS) {
      const pup = new Puppet(A[kind], CAP); pup.crowd(CLIPS.filter((c) => pup.clips[c]), SWARM, A.far[kind]); const make = ({ pos, st }) => { const t = (n) => texture(A.tex[`${kind}_${n}`]), m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), K = KINDS[kind], lp = varying(positionGeometry); // st: dissolve, flash, seed
      const n = mobile ? texture(noiseTex(), lp.xy.add(lp.z).mul(.42).add(st.z)).g.sub(.5).mul(1.6).add(.5) : mx_noise_float(lp.mul(7).add(st.z.mul(9))).mul(.5).add(.5), cut = st.x.mul(1.25).sub(.12), solid = n.greaterThan(cut), edge = smoothstep(.2, 0, n.sub(cut)).mul(smoothstep(0, .06, st.x)), lens = interleavedGradientNoise(screenCoordinate.xy).greaterThan(smoothstep(2.3, 1, positionView.z.negate()).mul(.9)); m.maskNode = solid.and(lens); m.maskShadowNode = solid;
      m.positionNode = pos; m.map = A.tex[kind + '_albedo']; m.normalMap = A.tex[kind + '_normal']; const orm = t('orm'), alb = t('albedo').rgb, rim = normalView.dot(positionViewDirection).abs().oneMinus().pow(2.6); m.aoNode = orm.r; m.roughnessNode = orm.g; m.metalnessNode = orm.b.mul(.8);
      m.emissiveNode = t('emissive').rgb.mul(K.eyes).add(alb.mul(vec3(...K.fill))).add(vec3(...K.rim).mul(rim).mul(alb.add(.12)).mul(.85)).add(vec3(.55, .22, 1.7).mul(edge).mul(3)).add(vec3(1, .42, .14).mul(st.y).mul(alb.add(.12)).mul(1.15));
      return m; };
      const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = !mobile; o.receiveShadow = true; o.frustumCulled = false; o.visible = false; this.scene.add(o); return o; }; this.im[kind] = { o: mesh(pup.geo, make(pup.nodes())), c: mesh(pup.cgeo, make(pup.crowdNodes())), pup };
    }
  }
  _marks() { // ground warnings: the ring fills as the blow winds up
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); m.fog = false; m.toneMapped = false; const a = uniform(0).onObjectUpdate(({ object }) => object.userData.a ?? 0), q = uv().sub(.5).mul(2), r = length(q), rim = smoothstep(.06, 0, abs(r.sub(.95))), fill = smoothstep(a, a.sub(.12), r).mul(.3), notch = smoothstep(.2, .5, sin(atan(q.y, q.x).mul(16))).mul(smoothstep(.1, 0, abs(r.sub(.84)))).mul(.6);
    m.colorNode = vec3(1, .16, .42).mul(rim.add(fill).add(notch)).mul(smoothstep(1.02, .98, r)).mul(1.5); m.polygonOffset = true; m.polygonOffsetFactor = -6; m.polygonOffsetUnits = -6; const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.marks = Array.from({ length: 10 }, () => { const o = new THREE.Mesh(g, m); o.visible = false; o.renderOrder = 3; o.position.y = .06; this.scene.add(o); return o; });
  }
  warm(on) { for (const k in this.im) { const q = this.im[k]; const p = q.pup; q.o.visible = q.c.visible = on; p.geo.instanceCount = p.cgeo.instanceCount = on ? 1 : 0; if (on) { p.put(0, 1, 0, 4, 0, 0, 0, 1, 1, 0, 0, 0, 0); p.ca.forEach((a) => { a.needsUpdate = true; }); } if (on) { p.sample(p.scratch, 'Idle', 0); const a = new Float32Array(p.nb * 12); p.place(p.scratch, a, 1, 0, 4, 0, 0, 1); p.write(0, a, 0, 0, 0); p.tex.needsUpdate = true; } } this.marks[0].visible = on; }
  mark(x, z, r, dur) { const o = this.marks.find((q) => !q.visible); if (!o) return; o.visible = true; o.position.set(x, .06, z); o.scale.setScalar(r); this.fx.tween(dur, (k) => { o.userData.a = k; }, () => { o.visible = false; }); }
  clear() { this.list.forEach((s) => this.drop(s)); this.list.length = this.shots.length = 0; this.marks.forEach((m) => { m.visible = false; }); this._draw(); }
  get alive() { return this.list.reduce((n, s) => n + (s.st !== 'dead'), 0); }
  get minis() { let n = 0; for (const s of this.list) if (s.mini && s.st !== 'dead') n++; return n; }
  // a pack of little ones pours in from one side
  pack(n, kind = 'khyah') { const h = this.e.player.pos; let x = 0, z = 0; for (let i = 0; i < 30; i++) { const a = R(0, 6.283), r = R(12, 19); x = h.x + Math.cos(a) * r; z = h.z + Math.sin(a) * r; if (Math.abs(x) < 21 && Math.abs(z) < 21 && !this.w.hit(x, .3, z, 1)) break; } x = THREE.MathUtils.clamp(x, -20, 20); z = THREE.MathUtils.clamp(z, -20, 20); for (let i = 0; i < n; i++) this.spawn(kind, false, { x, z }, true); this.fx.dust({ x, y: 0, z }, 2.5, 6); from(x, z).spook(); }
  // borrowed matrices, cloth and physics go back to the pool
  drop(s) { const p = this.im[s.kind].pup; if (s.kit) { p.give(s.kit); s.kit = s.mats = s.cloth = null; } if (s.rag) { p.rags.push(s.rag); s.rag = null; } if (s.body) { p.rags.push(s.body.g); s.body = null; } }
  // from the swarm to a body of its own, posed exactly as it stands
  own(s) { if (s.kit) return; const p = this.im[s.kind].pup; s.kit = p.lend(); s.mats = s.kit.mats; s.cloth = s.kit.cloth; this.pose(s, 0); }
  get boss() { return this.list.find((s) => s.boss && s.st !== 'dead'); }
  spawn(kind, boss = false, at, mini = false) {
    let have = 0; for (const s of this.list) if (s.kind === kind) have++; if (have >= SWARM) return null; const K = KINDS[kind], h = this.e.player.pos; let x = 0, z = 0;
    for (let i = 0; i < 60; i++) { const a = R(0, 6.283), r = at ? R(2, 4.5) : R(6, 21); x = THREE.MathUtils.clamp((at?.x ?? 0) + Math.cos(a) * r, -22, 22); z = THREE.MathUtils.clamp((at?.z ?? 0) + Math.sin(a) * r, -22, 22); if (Math.hypot(x - h.x, z - h.z) > (at ? 2.5 : 7) && !this.w.hit(x, .3, z, boss ? 1.6 : .7) && !this.w.hit(x, 1.2, z, boss ? 1.6 : .7)) break; }
    const sc = mini ? R(.5, .64) : boss ? (kind === 'khyah' ? 2.1 : 1.8) : kind === 'khyah' ? R(.86, .98) : R(.88, .98), hp = boss ? (kind === 'khyah' ? 80 : 135) : mini ? .9 : K.hp * this.hard, s = { kind, boss, mini, x, z, y: 0, yaw: R(0, 6.283), hp, max: hp, sc, rad: K.rad * sc, h: K.h * sc, sp: K.sp * (boss ? (kind === 'khyah' ? .95 : .85) : R(.88, 1.12)) * (mini ? 1.35 : 1), st: 'rise', t: 0, ph: R(0, 6), atk: 0, dis: 1, fl: 0, inv: 0, walk: 0, lean: 0, kx: 0, kz: 0, cool: R(.2, 1), think: 0, seed: Math.random(), detour: 0, thrower: !boss && !mini && kind === 'kichkandi' && Math.random() < this.throwers, lag: 1, an: null, kit: null, mats: null, cloth: null, c1: 0, c0: 0, ck: 1, ckey: '' };
    this.list.push(s); if (mini) { this.fx.sprite(T.SMOKE, x, .5, z, { vy: .7, s0: .8, s1: 1.9, life: 1, a: .3, c: [.09, .05, .17] }); return s; } this.fx.sprite(T.GLOW, x, .6 * sc, z, { s0: 3.4 * sc, s1: .6, life: .9, c: VIO }); for (let i = 0; i < 5; i++) this.fx.sprite(i % 2 ? T.WISP : T.SMOKE, x + R(-.4, .4) * sc, R(.2, .8) * sc, z + R(-.4, .4) * sc, { vy: .7, s0: .8 * sc, s1: 2.4 * sc, life: R(.9, 1.6), a: .3, c: [.09, .05, .17] }); if (boss) { sfx.roar(); this.e.shake(.8); this.mark(x, z, 3.4, 1.4); } else from(x, z).spook(); return s;
  }
  touch(x, y, z, m) { for (const s of this.list) if (s.st !== 'dead' && s.dis < .6 && y < s.h + m && Math.hypot(x - s.x, z - s.z) < s.rad + m) return s; return null; }
  damage(x, y, z, r, dmg) {
    for (const s of this.list) { if (s.rag && s.dis < .5) { const p = s.rag.x[0], d = Math.hypot(p.x - x, p.z - z); if (d < r + .8) s.rag.blast(x, y, z, 5 / s.sc); } if (s.st === 'dead' || s.dis > .6 || s.inv > 0) continue; const dx = s.x - x, dz = s.z - z, d = Math.hypot(dx, dz); if (d - s.rad > r || y - s.h > r) continue;
      const B = this.e.blow, h = this.e.player.pos; let ux = dx / (d || 1), uz = dz / (d || 1); if (B) { ux = s.x - h.x; uz = s.z - h.z; const l = Math.hypot(ux, uz) || 1; ux /= l; uz /= l; if (!s.boss) { if (s.st === 'wind' || s.st === 'charge') s.st = 'go'; s.stun = B.kb > 10 ? .7 : .38; s.cool = Math.max(s.cool, .55); s.lean = 0; } } // a fist breaks the attack it lands on
      s.hp -= dmg; s.hx = ux; s.hz = uz; const heavy = B ? B.kb > 9 : dmg >= 1.8; if (s.hp > 0 && s.st !== 'rise' && s.st !== 'blink') this.react(s, ux, uz, s.boss ? 2.2 : heavy ? R(7, 9) : 6 + (this.hits = ((this.hits || 0) + 1) % 3), heavy); if (heavy && !s.boss) { s.st = 'go'; s.stun = Math.max(s.stun || 0, 1); } s.inv = .11; s.fl = 1; const k = s.boss ? .5 : B ? B.kb : 5.5; s.kx += ux * k; s.kz += uz * k; this.fx.sparks({ x: s.x, y: s.h * .55, z: s.z }, 14, 4.5, { up: 1.5 }); this.e.onSpiritHit(s, dmg); if (s.hp <= 0) this.die(s); }
  }
  // a light scratch: it hurts and nudges, but never breaks an attack or floors anybody
  scratch(s, dmg, ux, uz) { s.hp -= dmg; s.hx = ux; s.hz = uz; s.fl = .7; if (!s.boss) { s.kx += ux * 1.4; s.kz += uz * 1.4; } this.fx.sparks({ x: s.x, y: s.h * .55, z: s.z }, 5, 3, { up: 1 }); const e = this.e; e.auto = true; e.onSpiritHit(s, dmg); e.auto = false; if (s.hp <= 0) this.die(s); }
  // A living body that gets hit: physics takes it over, its muscles fight back to the animation, and a heavy blow floors it until it gets up
  react(s, ux, uz, k, down) {
    if (s.mini) return; if (s.boss) down = false; const b = s.body, h = s.h, live = this.dolls; if (!b && live >= BODIES) return; if (b) { b.g.shove(ux, down ? .55 : .1, uz, k * 1.2, h * .68); if (down && !b.down) { b.down = R(.75, 1.15); b.t = 0; } else if (b.down && b.t < b.down) b.t = Math.max(0, b.t - .3); else if (!b.down) b.t = Math.min(b.t, .1); return; }
    this.own(s); const g = dropPuppet(this.im[s.kind].pup, s.mats, s.sc, { x: s.kx * .5, y: 0, z: s.kz * .5 }, .25, this.w); g.shove(ux, down ? .6 : .08, uz, k, h * (down ? .55 : .7)); s.body = { g, t: 0, down: down ? R(.75, 1.15) : 0, w: 1 }; s.cloth.limp = !!down; if (down) { s.lean = 0; s.an = null; }
  }
  // blends physics and animation into s.mats. `want` holds the animated pose
  wrestle(s, want, dt) {
    const p = this.im[s.kind].pup, b = s.body, g = b.g; b.t += dt; let m, done; if (b.down) { const u = b.t - b.down; m = u < 0 ? 0 : .015 + Math.min(1, u / .75) ** 2 * .3; if (u < .75) { s.stun = Math.max(s.stun || 0, .3); s.x = g.x[0].x; s.z = g.x[0].z; s.kx = s.kz = 0; this.w.collide(s, Math.min(s.rad, .9)); if (Math.max(Math.abs(s.x), Math.abs(s.z)) > 24.5) { s.x = THREE.MathUtils.clamp(s.x, -24.5, 24.5); s.z = THREE.MathUtils.clamp(s.z, -24.5, 24.5); } } if (u >= 0) s.cloth.limp = false; done = u > .85; } else { m = .012 + Math.min(1, b.t / .42) ** 2 * .26; done = b.t > .42; }
    g.aim((n, o) => p.joint(want, p.id[n], o), m); g.update(dt); if (done) b.w -= dt * 6; if (b.w <= 0) { p.rags.push(g); s.body = null; s.cloth.limp = false; s.mats.set(want); return; } const a = p.tmp ||= new Float32Array(p.nb * 12); a.set(want); g.toMats(p, a); const w = b.w; for (const j of p.core) for (let e = j * 12; e < j * 12 + 12; e++) s.mats[e] = want[e] + (a[e] - want[e]) * w;
    // a body sent flying bowls over whoever stands in its way
    if (b.down && b.t < .7) this.bowl(s, g);
  }
  bowl(s, g) { const v = g.speed; if (v < 2.6) return; const p = g.x[0], dx = p.x - g.o[0].x, dz = p.z - g.o[0].z, l = Math.hypot(dx, dz) || 1; for (const q of this.list) { if (q === s || q.boss || q.st === 'dead' || q.st === 'rise' || q.body?.down || q.hitBy === s) continue; if (Math.hypot(q.x - p.x, q.z - p.z) < q.rad + .5) { q.hitBy = s; this.react(q, dx / l, dz / l, Math.min(6, v * 1.1), true); if (q.st === 'wind' || q.st === 'charge') q.st = 'go'; q.stun = Math.max(q.stun || 0, .8); g.x.forEach((x, i) => g.o[i].lerp(x, .35)); from(q.x, q.z).thud(); this.e.hitT = Math.max(this.e.hitT || 0, 2); } } }
  anim(s, clip, dur, after = 1) { s.an = { clip, t: 0, sp: dur ? HIT[clip] / dur : 1.6, at: dur || 0, after, w: 0 }; }
  get dolls() { let n = 0; for (const q of this.list) if (q.body || q.rag) n++; return n; }
  // a little one, or one too many for the physics: knocked flying in one piece, and gone
  puff(s) { s.st = 'dead'; s.t = 0; const F = s.mini ? R(6, 10) : R(4, 6); s.vx = (s.hx || 0) * F; s.vz = (s.hz || 0) * F; s.vy = R(3, 5.5); s.whirl = 0; s.yaw = Math.atan2(-(s.hx || 0), -(s.hz || 1e-3)); this.fx.sprite(T.GLOW, s.x, s.h * .5, s.z, { s0: 2.2 * s.sc, s1: .6, life: .3, c: VIO }); this.fx.sprite(T.SMOKE, s.x, s.h * .5, s.z, { vy: 1.4, s0: .7, s1: 1.7, life: .9, a: .3, c: [.1, .055, .2] }); from(s.x, s.z).wail(s.mini ? .62 : 1, s.kind); this.e.onKill(s); }
  die(s) { if (s.mini || (!s.boss && !s.body && this.dolls >= BODIES)) return this.puff(s); this.own(s); if (s.body) { this.im[s.kind].pup.rags.push(s.body.g); s.body = null; } s.st = 'dead'; s.t = 0; const F = s.boss ? 2.2 : R(4, 7); s.rag = dropPuppet(this.im[s.kind].pup, s.mats, s.sc, { x: (s.hx || 0) * F + s.kx * .15, y: s.boss ? 1.5 : R(1.8, 3.6), z: (s.hz || 0) * F + s.kz * .15 }, s.boss ? 1.2 : 3, this.w); s.kx = s.kz = 0; s.cloth.limp = true; this.fx.sprite(T.GLOW, s.x, s.h * .5, s.z, { s0: 4 * s.sc, s1: 1, life: .5, c: VIO }); this.fx.sprite(T.MAGIC, s.x, s.h * .55, s.z, { s0: 1.1 * s.sc, s1: 3.4 * s.sc, life: .7, vr: 4, c: VIO }); for (let i = 0; i < (s.boss ? 26 : 6); i++) this.fx.sprite(T.SMOKE, s.x + R(-.5, .5) * s.sc, R(.1, s.h), s.z + R(-.5, .5) * s.sc, { vy: R(.8, 2.4), s0: .8 * s.sc, s1: 2.2 * s.sc, life: R(.7, 1.5), a: .3, c: [.1, .055, .2] }); from(s.x, s.z).wail(s.boss ? 1.6 : 1, s.kind); if (s.boss) { this.e.stop(.16); this.e.shake(1); sfx.boom(1.2); for (const q of this.list) if (q !== s && q.st !== 'dead') this.die(q); } this.e.onKill(s); }
  shoot(x, y, z, a, sp = 9) { if (this.shots.length < 40) this.shots.push({ x, y, z, vx: Math.sin(a) * sp, vz: Math.cos(a) * sp, t: 0 }); }
  gap(p, x, z) { const a = x - p.x, b = z - p.z; return Math.hypot(Math.max(0, Math.abs(a * p.c - b * p.n) - p.hx), Math.max(0, Math.abs(a * p.n + b * p.c) - p.hz)); }
  strike(x, z, r, dmg) { const h = this.e.player.pos; if (Math.hypot(h.x - x, h.z - z) < r + .35 && h.y < 1.3) this.e.hurt(dmg, x, z); }
  smash(x, z, r, dmg) { this.w.damage(x, .5, z, r, dmg, 1.2, true); }
  update(dt) {
    const E = this.e, h = E.player.pos, f = this.fx; let busy = 0; for (const s of this.list) if (s.mini && (s.st === 'wind' || s.st === 'charge')) busy++; this._grid(); this.odd = !this.odd; // only a few of the swarm strike at once
    for (let i = this.list.length - 1; i >= 0; i--) {
      const s = this.list[i]; s.t += dt; s.inv -= dt; s.fl = Math.max(0, s.fl - dt * 6); s.cool -= dt; s.stun = Math.max(0, (s.stun || 0) - dt); let vx = 0, vz = 0; const dx = h.x - s.x, dz = h.z - s.z, D = Math.hypot(dx, dz) || 1;
      const face = (a, k = 9) => { const d = Math.atan2(Math.sin(a - s.yaw), Math.cos(a - s.yaw)); s.yaw += d * (1 - Math.exp(-k * dt)); };
      if (s.st === 'dead' && !s.rag) { s.x += s.vx * dt; s.z += s.vz * dt; s.vy -= 15 * dt; s.y = Math.max(0, s.y + s.vy * dt); if (s.y === 0) { s.vx *= .9; s.vz *= .9; } s.lean = Math.max(-1.45, s.lean - dt * 5); s.dis = Math.max(0, (s.t - .28) / .55); if (s.dis >= 1) { this.drop(s); this.list.splice(i, 1); continue; } this.pose(s, dt); continue; }
      if (s.st === 'dead') { const T0 = s.boss ? 4.2 : 2.6; s.rag.update(dt); if (s.t < .6) this.bowl(s, s.rag); s.x = s.rag.x[0].x; s.z = s.rag.x[0].z; s.dis = Math.min(1, Math.max(0, s.t - T0) / 1.1); if (s.dis > 0 && s.dis < .7 && Math.random() < dt * 18) f.sprite(Math.random() < .6 ? T.WISP : T.SMOKE, s.x + R(-.5, .5), .3, s.z + R(-.5, .5), { vy: R(.6, 1.5), s0: .5 * s.sc, s1: 1.6 * s.sc, life: R(.8, 1.4), a: .22, c: [.1, .055, .2] }); if (s.dis >= 1) { this.drop(s); this.list.splice(i, 1); continue; } this.pose(s, dt); continue; }
      else if (s.st === 'rise') { s.dis = Math.max(0, 1 - s.t / (s.boss ? 1.5 : .9)); s.y = 0; if (s.t > (s.boss ? 1.6 : .95)) { s.st = 'go'; s.y = 0; } }
      else if (s.st === 'go' && s.stun) s.detour = 0;
      else if (s.st === 'go') {
        s.atk += (0 - s.atk) * (1 - Math.exp(-9 * dt)); if ((s.think -= dt) < 0) { s.think = R(.6, 1.1); s.home = null; if (s.kind === 'khyah' && !s.boss && !s.mini && D > 4.2) { let b = 1e9; for (const p of this.w.props) if (p.house && !p.state) { const g = this.gap(p, s.x, s.z) + (Math.sin(p.x * 3 + p.z + s.seed * 40) + 1) * 4; if (g < b) { b = g; s.home = p; } } } const moved = Math.hypot(s.x - (s.ox ?? 1e3), s.z - (s.oz ?? 1e3)); if (moved < s.sp * .16 && s.walk > .5) s.detour = (Math.random() < .5 ? -1 : 1) * R(.9, 1.5); else s.detour *= .3; s.ox = s.x; s.oz = s.z; }
        const p = s.home && !s.home.state ? s.home : null, tx = p ? p.x : h.x, tz = p ? p.z : h.z, reach = p ? this.gap(p, s.x, s.z) - s.rad : D - s.rad, want = p ? .45 : s.boss ? (s.kind === 'khyah' ? 2.4 : 5.5) : s.thrower ? 8 : 1.15, a = Math.atan2(tx - s.x, tz - s.z);
        if (reach > want) { const b = a + s.detour; vx = Math.sin(b) * s.sp; vz = Math.cos(b) * s.sp; face(b); } else { face(a); s.detour = 0; if (s.cool < 0) { if (!s.mini) this.wind(s, p, D); else if (busy < (mobile ? 3 : 4)) { busy++; this.wind(s, null, D); } else s.cool = R(.3, .8); } } if (s.boss && s.cool < -1.6 && D < 17) this.wind(s, null, D);
      } else if (s.st === 'wind') { s.atk = Math.min(1, s.t / s.dur); if (!s.lockYaw) face(s.home ? Math.atan2(s.home.x - s.x, s.home.z - s.z) : Math.atan2(dx, dz), 6); s.lean = s.act === 'roll' ? -.2 : 0; if (s.t >= s.dur) this.act(s, D); }
      else if (s.st === 'charge') { vx = s.cx; vz = s.cz; s.lean = .5; s.ph += dt * 14; if (!s.done && Math.hypot(h.x - s.x, h.z - s.z) < s.rad + .75 && h.y < 1.2) { s.done = 1; E.hurt(s.dmg, s.x, s.z); } if (s.boss) { this.smash(s.x + s.cx * .05, s.z + s.cz * .05, 1.1, 2); if (Math.random() < dt * 20) f.dust({ x: s.x, y: 0, z: s.z }, .8, 1); } if (s.t > s.dur) { s.st = 'go'; s.lean = 0; s.t = 0; } }
      else if (s.st === 'blink') { const k = s.t / .5; s.dis = k < .5 ? k * 2 : Math.max(0, 2 - k * 2); if (k >= .5 && !s.done) { s.done = 1; const b = E.player.yaw + Math.PI + R(-.7, .7); s.x = THREE.MathUtils.clamp(h.x + Math.sin(b) * 3.1, -23, 23); s.z = THREE.MathUtils.clamp(h.z + Math.cos(b) * 3.1, -23, 23); s.yaw = b + Math.PI; f.sprite(T.GLOW, s.x, 1.4, s.z, { s0: 5, s1: 1, life: .5, c: VIO }); } if (k >= 1) { s.dis = 0; s.st = 'wind'; s.act = 'spin'; s.t = 0; s.dur = .62; this.anim(s, 'Ultimate', .62, 1.6); this.mark(s.x, s.z, 3.5, .62); } }
      const e = Math.exp(-7 * dt), m = Math.hypot(vx, vz); s.x += (vx + s.kx) * dt; s.z += (vz + s.kz) * dt; s.kx *= e; s.kz *= e; s.walk += ((m > .3 ? 1 : 0) - s.walk) * (1 - Math.exp(-9 * dt)); const mv = m / s.sc; s.gait = mv < 3 ? 'Walk' : mv < 7.5 ? 'Jog' : 'Sprint'; s.ph += dt * (mv < 3 ? Math.max(.7, mv / 1.9) : mv < 7.5 ? Math.max(.8, mv / 5) : mv / 9.5);
      if (s.st !== 'dead' && s.st !== 'rise') { const gx = this.cell(s.x), gz = this.cell(s.z); for (let v = Math.max(0, gz - 1); v <= Math.min(GRID - 1, gz + 1); v++) for (let u = Math.max(0, gx - 1); u <= Math.min(GRID - 1, gx + 1); u++) for (let j = this.head[v * GRID + u]; j >= 0; j = this.link[j]) { const q = this.near[j]; if (q === s || q.st === 'dead') continue; const a = s.x - q.x, b = s.z - q.z, d = Math.hypot(a, b) || .01, o = s.rad + q.rad - d; if (o > 0) { const k = o * (s.boss ? .05 : .5) / d; s.x += a * k; s.z += b * k; } } const o = s.rad + .35 - Math.hypot(s.x - h.x, s.z - h.z); if (o > 0 && s.st === 'go') { s.x -= dx / D * o; s.z -= dz / D * o; } if (!s.mini || (i & 1) === +this.odd) this.w.collide(s, Math.min(s.rad, .9)); }
      s.lag += (Math.max(0, s.hp / s.max) - s.lag) * (1 - Math.exp(-3 * dt)); this.pose(s, dt);
    }
    for (let i = this.shots.length - 1; i >= 0; i--) { const q = this.shots[i]; q.t += dt; q.x += q.vx * dt; q.z += q.vz * dt; f.sprite(T.GLOW, q.x, q.y, q.z, { s0: 1.15, s1: .25, life: .24, c: [1.1, .45, 3] }); if (Math.random() < dt * 30) f.sprite(T.WISP, q.x, q.y, q.z, { s0: .5, s1: 1.3, life: .6, a: .4, c: [.1, .05, .22] }); const hitHero = Math.hypot(q.x - h.x, q.z - h.z) < .62 && h.y < 1.2; if (hitHero) E.hurt(9, q.x, q.z); if (hitHero || q.t > 3.2 || this.w.hit(q.x, q.y, q.z, 0)) { f.sprite(T.GLOW, q.x, q.y, q.z, { s0: 2.2, s1: .4, life: .25, c: VIO }); this.shots.splice(i, 1); } }
    this._draw();
  }
  cell(x) { return Math.min(GRID - 1, Math.max(0, (x + GRID * CELL / 2) / CELL | 0)); }
  // who stands near whom, sorted into squares, so a crowd does not have to ask everybody about everybody
  _grid() { this.head.fill(-1); const L = this.near ||= []; L.length = 0; for (const s of this.list) { if (s.st === 'dead' || L.length >= this.link.length) continue; const c = this.cell(s.z) * GRID + this.cell(s.x), i = L.length; L.push(s); this.link[i] = this.head[c]; this.head[c] = i; } }
  // in the swarm: only the clocks run here. A change of clip is blended over a tenth of a second
  far(s, dt, p) {
    s.t0 = (s.t0 ?? s.seed * 3) + dt; const n = s.an; if (n) { n.t += dt * (n.at > 0 && n.t < HIT[n.clip] ? n.sp : n.at > 0 ? n.after : n.sp); const left = p.clips[n.clip].dur - n.t; n.w = Math.min(1, n.w + dt * 11, Math.max(0, left * 6)); if (left <= .16) s.an = null; }
    const k = s.an ? s.an.clip : s.walk > .4 ? s.gait || 'Walk' : 'Idle'; if (k !== s.ckey) { s.c0 = s.ckey ? s.c1 : p.row(k, 0, true); s.ck = s.ckey ? 0 : 1; s.ckey = k; } s.ck = Math.min(1, s.ck + dt * 9); s.c1 = s.an ? p.row(k, s.an.t, false) : p.row(k, k === 'Idle' ? s.t0 : s.ph, true);
  }
  pose(s, dt) {
    const p = this.im[s.kind].pup, a = p.scratch; if (!s.kit) return this.far(s, dt, p); if (s.rag) s.rag.toMats(p, s.mats); else {
      p.sample(a, 'Idle', s.t0 = (s.t0 ?? s.seed * 3) + dt); p.sample(a, s.gait || 'Walk', s.ph, s.walk); const n = s.an;
      if (n) { n.t += dt * (n.at > 0 && n.t < HIT[n.clip] ? n.sp : n.at > 0 ? n.after : n.sp); const c = p.clips[n.clip], left = c.dur - n.t; n.w = Math.min(1, n.w + dt * 11, Math.max(0, left * 6)); if (left <= 0) s.an = null; else p.sample(a, n.clip, n.t, n.w, false); }
      const out = s.body ? (p.want ||= new Float32Array(p.nb * 12)) : s.mats; p.place(a, out, s.x, s.y, s.z, s.yaw + (s.whirl || 0), s.lean, s.sc); if (s.body) { for (const c of p.chains) for (const i of c.ids) for (let e = i * 12; e < i * 12 + 12; e++) out[e] = s.mats[e]; this.wrestle(s, out, dt); } }
    s.cloth.step(s.mats, s.sc, dt, env.wind.value, this.fx.time + s.seed * 20);
  }
  bars(b, cam) { for (const s of this.list) { if (s.mini || s.st === 'dead' || s.dis > .5) continue; const d = Math.hypot(s.x - cam.x, s.z - cam.z), k = Math.min(1, Math.max(0, (34 - d) / 8)); if (k > 0) b.add(s.x, s.y + s.sc * 2.02 + .22, s.z, s.boss ? 2.2 : .8, Math.max(0, s.hp / s.max), s.lag, -1, k); } }
  wind(s, house, D) {
    s.st = 'wind'; s.t = 0; s.done = 0; s.lockYaw = 0; s.home = house; s.act = house ? 'pound' : s.thrower ? 'throw' : 'lunge'; s.dur = house ? .55 : s.thrower ? .7 : .48;
    if (s.boss && s.kind === 'khyah') { s.n = (s.n || 0) + 1; const far = D > 6.5 || s.n % 3 === 0; s.act = far ? 'roll' : 'quake'; s.dur = far ? .85 : .95; if (!far) this.mark(s.x, s.z, 5.2, .95); else this.mark(this.e.player.pos.x, this.e.player.pos.z, 1.9, .85); sfx.growl(); }
    if (s.boss && s.kind === 'kichkandi') { s.n = (s.n || 0) + 1; if (s.n % 2) { s.act = 'fan'; s.dur = .7; } else { s.st = 'blink'; s.act = 'blink'; } sfx.growl(1.7); }
    if (s.st === 'wind') this.anim(s, s.act === 'pound' ? (Math.random() < .5 ? 'Swing' : 'PunchR') : s.act === 'quake' ? 'Slam' : s.act === 'throw' || s.act === 'fan' ? 'Cast' : s.act === 'roll' ? 'PunchL' : s.kind === 'khyah' ? 'PunchR' : 'Swing', s.dur); if (s.boss && s.hp < s.max * .5 && !s.called) { s.called = 1; for (let i = 0; i < 4; i++) this.spawn(s.kind, false, s); }
  }
  act(s, D) { s.whirl = 0;
    const h = this.e.player.pos, a = Math.atan2(h.x - s.x, h.z - s.z), go = (sp, dur, dmg) => { s.st = 'charge'; s.t = 0; s.done = 0; s.cx = Math.sin(a) * sp; s.cz = Math.cos(a) * sp; s.dur = dur; s.dmg = dmg; }; s.cool = R(.9, 1.5); s.st = 'go'; s.t = 0; s.think = R(.1, .5);
    if (s.act === 'pound') { const p = s.home; if (p && !p.state) { this.w.foe = 1; this.w.harm(p, 1, s.x, s.z); this.w.foe = 0; this.fx.dust({ x: s.x + Math.sin(s.yaw) * .8, y: .3, z: s.z + Math.cos(s.yaw) * .8 }, .5, 3); from(s.x, s.z).thud(); this.e.onAttacked(p); } }
    else if (s.act === 'lunge') go(s.mini ? 8 : 11, .26, s.mini ? 3 : 8); else if (s.act === 'throw') { this.shoot(s.x, 1.15, s.z, a); s.cool = R(1.6, 2.6); sfx.spit(); }
    else if (s.act === 'quake') { this.fx.ring({ x: s.x, y: .05, z: s.z }, 5.6, .55, 1.2); this.fx.dust({ x: s.x, y: 0, z: s.z }, 4, 12); this.strike(s.x, s.z, 5.2, 18); this.smash(s.x, s.z, 5, 2); this.e.shake(.7); sfx.boom(1); s.cool = R(1, 1.5); }
    else if (s.act === 'roll') { go(14, .95, 15); s.cool = 1.3; sfx.dash(); }
    else if (s.act === 'fan') { const n = s.hp < s.max * .5 ? 9 : 6; for (let i = 0; i < n; i++) this.shoot(s.x, 1.25, s.z, a + (i - (n - 1) / 2) * .19, 10); s.cool = R(.9, 1.3); sfx.spit(); }
    else if (s.act === 'spin') { this.strike(s.x, s.z, 3.5, 18); this.fx.ring({ x: s.x, y: .4, z: s.z }, 3.8, .4, .9); this.smash(s.x, s.z, 3, 2); this.e.shake(.4); sfx.dash(); s.cool = R(.9, 1.4); }
  }
  _draw() {
    let lying = 0; for (let i = this.list.length - 1; i >= 0; i--) { const s = this.list[i]; if (s.rag && ++lying > LIE) s.t = Math.max(s.t, s.boss ? 4.2 : 2.6); }
    // the closest few get cloth and physics of their own; the ring they are picked from grows and shrinks to keep their number steady
    const h = this.e.player.pos; let own = 0; for (const s of this.list) { if (s.mini) continue; const d = Math.hypot(s.x - h.x, s.z - h.z), must = s.boss || s.rag || s.body; if (must || (d < this.lod && s.st !== 'dead')) { if (must || own < NEAR) this.own(s); if (!must) own++; } else if (s.kit && d > this.lod + 1.2 && s.st !== 'dead') { this.drop(s); s.ckey = ''; } }
    this.lod = own > NEAR ? this.lod * .96 : Math.min(40, this.lod * 1.02 + .02);
    for (const k in this.im) { const { o, c, pup } = this.im[k]; let n = 0, m = 0; for (const s of this.list) { if (s.kind !== k) continue; if (s.kit && n < CAP) pup.write(n++, s.mats, s.dis, s.fl, s.seed); else if (!s.kit && m < SWARM) pup.put(m++, s.x, s.y, s.z, s.yaw + (s.whirl || 0), s.c1, s.c0, s.ck, s.sc, s.dis, s.fl, s.seed, s.lean); }
      pup.geo.instanceCount = n; o.visible = n > 0; if (n) pup.tex.needsUpdate = true; pup.cgeo.instanceCount = m; c.visible = m > 0; if (m) for (const a of pup.ca) { a.clearUpdateRanges(); a.addUpdateRange(0, m * 4); a.needsUpdate = true; } }
  }
}
