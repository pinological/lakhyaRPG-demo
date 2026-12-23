// The other side of the story: you are Jakari, and the fire dancer is the one who comes to burn. The hero's own body steps aside, walks on unseen,
// and Jakari's is drawn in its place, so moving, jumping, rolling and the camera stay exactly the same. Lakhey's model is only fetched when this mode starts.
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mobile } from './env.js';
import { T } from './fx.js';
import { thin } from './lite.js';
import { dropPuppet } from './puppet.js';
import { GREEN, LEAF } from './jakari.js';
import { sfx, from } from './audio.js';
import { set } from '../store.js';
import { cupHands } from './orb.js';
import { run, borrow } from './gait.js';
const R = (a, b) => a + Math.random() * (b - a), cl = THREE.MathUtils.clamp;
export class AsJakari {
  constructor(e) { this.e = e; this.on = false; this.leaves = []; this.bound = []; this.n = 0; }
  async load() {
    const S = this.e.spirits; if (S.im.lakhey) return; const g = await (this.got ||= new GLTFLoader().loadAsync('/models/lakhya.glb')); if (S.im.lakhey) return; let m; g.scene.traverse((o) => { if (o.isSkinnedMesh) m = o; });
    const far = (await thin(m.geometry.clone(), mobile ? .3 : .25)).index; if (mobile) await thin(m.geometry, .45); S.A.lakhey = g; S.A.far.lakhey = far; S._kind('lakhey', S.A); this.e.hold(true); S.warm(true); await this.e.steep(() => this.e.pipe.render()); S.warm(false); this.e.hold(false);
  }
  start() { const e = this.e, S = e.spirits; this.on = true; e.player.hidden = true; e.player.root.visible = false; e.kali.gone.value = 1; e.kali.vis = 0; e.kali.tag.fade.value = 0; if (e.kali.root) e.kali.root.visible = false; const p = e.player.pos; const kit = S.im.jakari.pup.lend(); this.gt = { yaw: 0, ground: 0, w: 0 }; S.me = this.me = { tweak: (a, pup, dt) => this.stride(a, pup, dt), kind: 'jakari', kit, mats: kit.mats, cloth: kit.cloth, x: p.x, y: 0, z: p.z, yaw: 0, sc: 1.05, rad: .4, h: 2.1, walk: 0, gait: 'Walk', ph: 0, an: null, seed: .4, lean: 0, dis: 0, fl: 0, rag: null, body: null }; this.shield = 0; }
  stop() { if (!this.on) return; const e = this.e, S = e.spirits, pup = S.im.jakari.pup; this.on = false; this.clear(); if (this.me.rag) pup.rags.push(this.me.rag); pup.give(this.me.kit); S.me = this.me = null; e.player.hidden = false; e.player.root.visible = true; if (e.kali.root) e.kali.root.visible = true; e.kali.home(); }
  clear() { this.leaves.length = this.bound.length = 0; this.shield = 0; const j = this.e.spirits.jak; if (!j.s) j.dome.visible = false; if (this.me?.rag) { this.e.spirits.im.jakari.pup.rags.push(this.me.rag); this.me.rag = null; this.me.cloth.limp = false; this.me.cloth.fresh = true; } }
  fall(ux, uz) { const m = this.me; if (m.rag) return; m.rag = dropPuppet(this.e.spirits.im.jakari.pup, m.mats, m.sc, { x: ux * 4, y: 2.4, z: uz * 4 }, 2, this.e.world); m.cloth.limp = true; this.shield = 0; }
  // the dodge is Lakhey's own roll, acted out by Jakari's bones (gait.js)
  roll() { this.rollT = 0; }
  tumble(a, pup, dt) {
    const m = this.me, S = this.e.spirits, k = this.rollT += dt / .5; if (k >= 1 || m.rag) { this.rollT = undefined; return; }
    const from = S.im.lakhey.pup, model = this.rm ||= new Float32Array(pup.nb * 12), world = this.rw ||= new Float32Array(pup.nb * 12), w = Math.min(1, k / .12, (1 - k) / .18);
    borrow(from, pup, 'Roll', k * from.clips.Roll.dur, model); pup.place(model, world, m.x, m.y, m.z, m.yaw, 0, m.sc); for (const i of pup.core) for (let e = i * 12; e < i * 12 + 12; e++) a[e] += (world[e] - a[e]) * w;
  }
  // his running legs (gait.js): eased in with speed, off in the air
  stride(a, pup, dt) {
    if (this.rollT !== undefined) return this.tumble(a, pup, dt); const E = this.e, p = E.player, m = this.me, g = this.gt, v = Math.hypot(p.vel.x, p.vel.z), want = p.ground && v > 1.2 && !m.rag ? 1 : 0; g.w += (want - g.w) * (1 - Math.exp(-7 * dt)); if (g.w < .01) return;
    g.yaw = m.yaw; g.ground = m.y + pup.rest[pup.id.LeftFoot][1] * m.sc; run(g, pup, a, m.sc, v, p.vel.x * Math.sin(m.yaw) + p.vel.z * Math.cos(m.yaw) < -.35 * v ? -1 : 1, g.w, dt);
  }
  anim(c, dur, after = 1.2) { this.e.spirits.anim(this.me, c, dur, after); }
  // towards the foe he is locked on to, or where he is walking or looking
  aim(far = 14) { const E = this.e, p = E.player, foe = E.foe = E.prey(far), f = E.aimDir(); return p.yaw = E.faceA = foe ? E.toward(foe) : Math.atan2(f.x, f.z); }
  // where that foe is by the time the blow lands
  now(a, foe) { return foe && foe.st !== 'dead' ? this.e.toward(foe) : a; }
  hit(x, y, z, r, d) { const E = this.e; E.spirits.damage(x, y, z, r, d * E.mods.dmg * (1 + E.tier * .08)); }
  fire() { // leaves, leaves, leaves, then the drum swung like a hammer
    const E = this.e, p = E.player.pos, a0 = this.aim(), foe = E.foe, i = this.n = E.comboT > 0 ? (this.n + 1) % 4 : 0, big = i === 3, near = E.foe && Math.hypot(E.foe.x - p.x, E.foe.z - p.z) < 2.6 + E.foe.rad; E.buf = 0; const wind = big ? .34 : .22; E.cd.fire = big ? .66 : .38; E.comboT = 1.1; E.faceT = E.cd.fire + .2; this.anim(big ? 'Swing' : ['PunchR', 'PunchL', 'Cast'][i], wind, 1.1); sfx.swing(big ? .7 : 1.1); const id = E.pid = (E.pid || 0) + 1; if (big && foe) { const g = Math.hypot(foe.x - p.x, foe.z - p.z) - foe.rad - 1; if (g > .1 && g < 4) E.push = { v: new THREE.Vector3(Math.sin(a0), 0, Math.cos(a0)).multiplyScalar(g / .2), t: .2, to: foe }; } // the drum is swung at somebody, so he steps in to reach
    E.fx.after(wind, () => { if (E.hp <= 0 || !this.on || id !== E.pid) return; const a = this.now(a0, foe), x = p.x + Math.sin(a) * .7, z = p.z + Math.cos(a) * .7;
      if (big) { const cx = p.x + Math.sin(a) * 1.5, cz = p.z + Math.cos(a) * 1.5; this.hit(cx, .9, cz, 2 * E.mods.area, 2.6); from(cx, cz).drum(.8); E.fx.sprite(T.MAGIC, cx, 1, cz, { s0: 1.2, s1: 4, life: .4, vr: 4, c: GREEN }); E.spirits.jak.motes(cx, .8, cz, 12, 4); E.shake(.35); E.stop(.05); }
      const k = big ? 7 : 3; for (let j = 0; j < k; j++) this.leaf(x, 1.15, z, a + (j - (k - 1) / 2) * (big ? .2 : near ? .16 : .07), foe); sfx.leaf(); });
  }
  leaf(x, y, z, a, foe) { if (this.leaves.length < 30) this.leaves.push({ foe, x, y, z, vx: Math.sin(a) * 19, vz: Math.cos(a) * 19, t: 0, leaf: Math.random() + .01 }); }
  slam() { // the thorn road
    const E = this.e, p = E.player.pos, a0 = this.aim(), foe = E.foe; E.lock = .72; this.anim('Swing', .42, 1.1); from(p.x, p.z).vine(1); E.shake(.4); const x0 = p.x, z0 = p.z;
    E.fx.after(.42, () => { const a = this.now(a0, foe); for (let i = 1; i <= 9; i++) E.fx.after(i * .045, () => { if (!this.on) return; const x = x0 + Math.sin(a) * i * 1.35, z = z0 + Math.cos(a) * i * 1.35; if (E.world.hit(x, 2.5, z, 0) === 'house') return; E.spirits.jak.burst(x, z, 4, 1.15); this.hit(x, .5, z, 1.25 * E.mods.area, 2.4); }); });
  }
  dash() { // vines take hold of everyone around him
    const E = this.e, p = E.player.pos, S = E.spirits, j = S.jak; this.anim('Cast', .34, 1.1); E.lock = .42; from(p.x, p.z).vine(1); j.motes(p.x, .4, p.z, 16, 5); const L = S.list.filter((s) => s.st !== 'dead' && s.dis < .5 && Math.hypot(s.x - p.x, s.z - p.z) < 8.5 * E.mods.area).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).slice(0, mobile ? 8 : 12);
    E.fx.after(.34, () => { for (const s of L) { if (s.st === 'dead') continue; const v = j.grow('coil', s.x, s.z, { s: s.boss ? 1.7 : s.sc * 1.05, up: .2, hold: s.boss ? 1 : 2.6 }); if (s.st === 'wind' || s.st === 'charge') s.st = 'go'; s.stun = Math.max(s.stun || 0, s.boss ? 1.1 : 2.8); s.cool = Math.max(s.cool, s.boss ? 1 : 2.8); if (v) this.bound.push({ s, v }); this.hit(s.x, .8, s.z, .1, 1.1); } });
  }
  ult() { // the war drum, inside his shield
    const E = this.e, p = E.player.pos, j = E.spirits.jak; E.energy = 0; E.lock = 1.1; this.anim('Ultimate', .8, .5); this.shield = 13; j.u.brk.value = j.u.hurt.value = j.u.k.value = 0; j.breaking = 0; sfx.shield(); sfx.roar(); E.run.say('Drum of the forest', 1.8); for (let i = 0; i < 11; i++) E.fx.after(.7 + i * 1.05, () => { if (!this.on || E.hp <= 0) return; j.beat({ x: p.x, z: p.z }, 1); for (let k = 0; k < 4; k++) { const a = R(0, 6.283), r = R(3, 8), x = cl(p.x + Math.cos(a) * r, -23, 23), z = cl(p.z + Math.sin(a) * r, -23, 23); j.burst(x, z, 3, 1.1); this.hit(x, .5, z, 1.4, 1.6); } });
  }
  update(dt) {
    const E = this.e, p = E.player, m = this.me, S = E.spirits, j = S.jak; if (m.rag) { m.rag.update(dt); } else { const v = Math.hypot(p.vel.x, p.vel.z), mv = v / m.sc, k = 1 - Math.exp(-10 * dt); m.x = p.pos.x; m.y = p.pos.y; m.z = p.pos.z; m.yaw += Math.atan2(Math.sin(p.yaw - m.yaw), Math.cos(p.yaw - m.yaw)) * (1 - Math.exp(-(E.faceT > 0 ? 26 : 15) * dt)); m.walk += ((v > .4 ? 1 : 0) - m.walk) * k; const [gait, rate] = S.im.jakari.pup.stride(mv); m.gait = gait; m.ph += (p.vel.x * Math.sin(m.yaw) + p.vel.z * Math.cos(m.yaw) < -.35 * v ? -1 : 1) * dt * rate; m.lean += ((E.push ? .5 : p.ground ? 0 : .18) - m.lean) * k; } S.pose(m, dt); if (E.cupW > .01 && !m.rag) cupHands(S.im.jakari.pup, m.mats, m.yaw, m.sc, E.cupSize + .07, E.cupPush, E.cupW, E.orbPos); m.fl = Math.max(0, m.fl - dt * 5);
    if (this.shield > 0) { this.shield -= dt; E.inv = Math.max(E.inv || 0, .1); j.dome.visible = true; j.dome.position.set(m.x, m.y + 1, m.z); j.dome.scale.setScalar(1.5); j.u.k.value = Math.min(1, j.u.k.value + dt * 2); if (this.shield <= 0) { j.breaking = .001; sfx.shatter(); } }
    for (let i = this.leaves.length - 1; i >= 0; i--) { const q = this.leaves[i]; q.t += dt; const o = q.foe; if (o && o.st !== 'dead' && o.dis < .6) { const b = Math.atan2(q.vx, q.vz), d = Math.atan2(o.x - q.x, o.z - q.z) - b, c = b + cl(Math.atan2(Math.sin(d), Math.cos(d)), -7 * dt, 7 * dt); q.vx = Math.sin(c) * 19; q.vz = Math.cos(c) * 19; q.y += (Math.min(1.5, o.y + o.h * .55) - q.y) * Math.min(1, dt * 7); } q.x += q.vx * dt; q.z += q.vz * dt; if (Math.random() < dt * 24) E.fx.sprite(T.GLOW, q.x, q.y, q.z, { s0: .3, s1: .05, life: .3, c: LEAF }); const s = S.touch(q.x, q.y, q.z, .32), wall = !s && E.world.hit(q.x, q.y, q.z, 0); if (s) { this.hit(q.x, q.y, q.z, .35, .62); if (E.fx.time > (this.felt || 0)) { this.felt = E.fx.time + .2; E.stop(.035); E.shake(.16); E.cam.kick = 1.6; sfx.punch(.7); } } if (s || wall || q.t > .85) { j.motes(q.x, q.y, q.z, 3, 2, LEAF); this.leaves.splice(i, 1); } }
    for (let i = this.bound.length - 1; i >= 0; i--) { const b = this.bound[i]; b.v.x = b.s.x; b.v.z = b.s.z; if (b.s.st === 'dead' || b.v.t > b.v.up + b.v.hold) { b.v.t = Math.max(b.v.t, b.v.up + b.v.hold); this.bound.splice(i, 1); } }
  }
}
// What comes at him: fire dancers, their young, and Lakhey on the fourth night and the last
export const RAID = ['The fire dancers come for the forest', 'Spirits walk with them, turned by the fire', 'Their young run ahead of them', 'Lakhey, lord of the fire', 'They return with more torches', 'A ring of flames', 'The last of his dancers', 'Lakhey, the burning mask'].map((say, i) => { const w = i + 1; return { say, mix: [['lakhey', 1], ['khyah', w > 1 ? .55 : .3], ['kichkandi', w > 2 ? .5 : 0], ['masan', w > 3 ? .35 : 0]], hour: [0, .66, 1, .64, 0, .66, .64, 0][i], w: ['Clear', 'Mist', 'Rain', 'Storm', 'Clear', 'Rain', 'Mist', 'Storm'][i], k: w % 4 === 0 ? 3 : 4 + Math.round(w * .75), s: 0, m: w > 2 && w % 4 ? Array(Math.min(3, w - 2)).fill(5 + w) : [], boss: w % 4 === 0 ? ['lakhey'] : [] }; });
export const GIFTS = { heart: ['Sharper thorns', 'Your leaves and thorns hurt 35% more'], anklets: ['Swift feet', 'Move 14% faster'], leech: ['Deep roots', 'Each dancer that falls heals you 4'], beat: ['Quick drum', 'Skills recharge 25% faster'], mask: ['Thicker bark', '30 more health, and heals 30'], blaze: ['Wide roots', 'Your drum, thorns and vines reach 30% further'], fervour: ['Drummer’s fervour', 'The war drum charges 50% faster'] };
