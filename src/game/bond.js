// Kali and Lakhey. He dances; when she comes near he stops and watches her. She climbs him, he shoos her off. She washes herself as if
// nothing happened, tries again, and this time he lets her stay on his shoulder. From then on they go about together.
import * as THREE from 'three/webgpu';
import { sfx, purr } from './audio.js';
import { saved, save } from './save.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ss = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, NEAR = 4.2, FAR = 5.8, HOME = [0, 1.5];
export class Bond {
  constructor(cat) { this.c = cat; this.reset(); }
  reset() { this.st = 'dance'; this.t = 0; this.still = 0; this.tries = 0; this.friend = saved().friend; this.rest = 0; this.ph = 0; this.back = 0; this.idle = 0; }
  go(st) { this.st = st; this.t = 0; this.ph = 0; this.still = 0; }
  // she is acting out a scene, or riding: the player does not steer her body
  get scene() { return this.st === 'try' || this.st === 'wash'; }
  get riding() { return this.st === 'ride'; }
  // the seat: one point of his own skin, on top of the left shoulder just outside the mane, chosen once. However he leans, twists or raises that arm, she is on it
  seatOn() {
    let m; this.c.e.player.root.traverse((o) => { if (o.isSkinnedMesh) m = o; }); const sk = m.skeleton, ix = (n) => sk.bones.findIndex((b) => b.name.replace('mixamorig', '') === n), at = (n) => V().setFromMatrixPosition(sk.boneInverses[ix(n)].clone().invert()), arm = at('LeftArm'), elbow = at('LeftForeArm'), L = arm.distanceTo(elbow), aim = arm.clone().lerp(elbow, .12), ok = [ix('LeftArm'), ix('LeftShoulder')];
    const P = m.geometry.attributes.position, I = m.geometry.attributes.skinIndex, W = m.geometry.attributes.skinWeight, v = V(); let best = -1, top = -1e9;
    for (let i = 0; i < P.count; i++) { let k = 0; for (let j = 1; j < 4; j++) if (W.getComponent(i, j) > W.getComponent(i, k)) k = j; if (!ok.includes(I.getComponent(i, k))) continue; v.fromBufferAttribute(P, i).applyMatrix4(m.bindMatrix); if (Math.hypot(v.x - aim.x, v.z - aim.z) < L * .28 && v.y > top) { top = v.y; best = i; } }
    return (this.skin = { m, i: best });
  }
  perch(out = V()) { const { m, i } = this.skin || this.seatOn(); if (i < 0) return this.c.e.player.bone('LeftArm', out); out.fromBufferAttribute(m.geometry.attributes.position, i); m.applyBoneTransform(i, out); out.applyMatrix4(m.matrixWorld); out.y -= .03; return out; }
  walk(dt, x, z, stop, top = 1.9) { const E = this.c.e, h = E.player, a = x - h.pos.x, b = z - h.pos.z, l = Math.hypot(a, b); if (l < stop) { h.vel.multiplyScalar(Math.exp(-12 * dt)); return true; } h.face = h.yaw = Math.atan2(a, b); const s = Math.min(top, .6 + l * 2); h.vel.set(a / l * s, 0, b / l * s); h.pos.addScaledVector(h.vel, dt); E.world.collide(h.pos, .45); return false; }
  look(dt, k = 5) { const c = this.c, h = c.e.player, a = wrap(Math.atan2(c.pos.x - h.pos.x, c.pos.z - h.pos.z) - h.yaw); if (Math.abs(a) > .5 || this.turning) { this.turning = Math.abs(a) > .08; h.face = h.yaw = h.yaw + a * (1 - Math.exp(-k * dt)); } }
  // Lakhey's side, every frame
  update(dt) {
    const c = this.c, E = c.e, h = E.player, mv = h.mv, p = c.pos, d = Math.hypot(p.x - h.pos.x, p.z - h.pos.z), low = p.y < .4 && !c.air && c.st === 'free', quiet = Math.hypot(c.vel.x, c.vel.z) < .25; this.t += dt; this.rest = Math.max(0, this.rest - dt); mv.gaze = null; c.petted = false; let calm = true;
    if (this.st === 'dance') {
      mv.kneeling = false; const far = Math.hypot(h.pos.x - HOME[0], h.pos.z - HOME[1]); if (far > 2.4 || (this.back && far > .3)) { this.back = 1; mv.on = false; this.walk(dt, ...HOME, .3); } else { this.back = 0; if (!mv.on && mv.kn < .15) { mv.on = true; mv.b = 0; h.face = h.yaw = 0; } h.vel.set(0, 0, 0); }
      if (d < NEAR && low && !this.rest) { this.go('watch'); if (!this.friend && !this.told) { this.told = 1; c.say('He stopped dancing to look at her. Stay still for a moment', 4); } }
    } else if (this.st === 'watch') { // idle, eyes on her
      mv.on = false; h.vel.set(0, 0, 0); mv.gaze = E.kali.rig.b.Head.o.getWorldPosition(this.g ||= V()); if (d > FAR) { this.go('dance'); return this.end(dt); } const sits = c.pose === 'sit' || c.pose === 'lie'; this.still = low && quiet && d < NEAR ? this.still + dt : 0;
      if (this.friend && sits && this.still > .7) { this.go('pet'); } else { this.look(dt); if (this.still > (this.friend ? 2.6 : this.tries ? 2 : 2.8) && !sits) this.begin(); else if (!this.friend && this.still > 3.4) this.begin(); }
    } else if (this.st === 'pet') { // he walks over, kneels and strokes her head
      mv.on = false; mv.gaze = p.clone().setY(p.y + .4); if (c.pose !== 'sit' && c.pose !== 'lie') { mv.kneeling = false; if (mv.kn < .2) this.go('watch'); } else if (this.walk(dt, p.x, p.z, mv.kneeling ? 1.3 : .98)) { h.vel.set(0, 0, 0); h.face = h.yaw = Math.atan2(p.x - h.pos.x, p.z - h.pos.z) + .28; mv.kneeling = true; const q = E.kali.rig.b.Head.o.getWorldPosition(mv.pet ||= V()), s = Math.sin(E.fx.time * 2.3); q.y += .19 + (1 - Math.abs(s)) * .01; q.x -= Math.sin(c.yaw) * (.05 + s * .07); q.z -= Math.cos(c.yaw) * (.05 + s * .07); c.petted = mv.kn > .7; }
    } else if (this.st === 'try') { mv.on = false; h.vel.set(0, 0, 0); mv.gaze = (this.g ||= V()).copy(p).setY(p.y + .25); this.look(dt, 3); }
    else if (this.st === 'wash') { mv.on = false; h.vel.set(0, 0, 0); if (Math.sin(this.t * 1.5) > -.1) mv.gaze = (this.g ||= V()).copy(p).setY(p.y + .4); else mv.gaze = (this.g ||= V()).set(h.pos.x + Math.sin(h.yaw + 1.1) * 3, 2.6, h.pos.z + Math.cos(h.yaw + 1.1) * 3); } // pretends not to care, peeks anyway
    else if (this.st === 'ride') this.ride(dt);
    this.end(dt);
  }
  end(dt) { const c = this.c, h = c.e.player, up = this.st === 'ride' || (this.st === 'try' && this.ph > 2); h.update(dt, { power: 0, calm: true, noHead: up || c.petted }); if (this.st === 'ride') this.perch(c.pos); /* his body has just moved: she moves with it, not a frame behind */ const rests = c.pose === 'sit' || c.pose === 'lie'; purr(c.petted || (up && this.friend) ? .7 : rests ? .3 : 0); }
  begin() { const c = this.c; this.go('try'); this.a = c.pos.clone(); this.tries++; c.rise(); c.habit = null; sfx.meow(); }
  // Kali's side of a scene. Fills in how her body should be posed and returns true while it is in charge
  drive(dt, o) {
    if (!this.scene && !this.riding) return false; const c = this.c, E = c.e, h = E.player, p = c.pos, mv = h.mv, yes = this.friend || this.tries > 1; this.pt = (this.pt || 0) + dt; const next = () => { this.ph++; this.pt = 0; };
    if (this.st === 'wash') { // sit where she landed and wash, dignity intact
      o.pose = 'sit'; c.pose = 'sit'; o.wash = this.t > .7 && this.t < 3.9 ? 1 : 0; if (this.t > 4.5 || (this.t > 1.4 && E.wish().lengthSq() > .1)) { c.rise(); this.go('watch'); this.still = this.t > 4 ? 1.2 : 0; if (E.wish().lengthSq() < .1) this.still = 1.2; } return true;
    }
    if (this.st === 'ride') { this.seat(dt, o); return true; }
    const dx = p.x - h.pos.x, dz = p.z - h.pos.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, to = Math.atan2(-ux, -uz), turn = (k = 9) => { c.yaw += wrap(to - c.yaw) * (1 - Math.exp(-k * dt)); }, chest = (y) => V(h.pos.x + ux * .33, y, h.pos.z + uz * .33);
    if (this.ph === 0) { turn(); const s = Math.min(3, .7 + (d - .95) * 2.4); if (d > 1.02) { p.x -= ux * s * dt; p.z -= uz * s * dt; o.v = s; p.y += (0 - p.y) * (1 - Math.exp(-14 * dt)); } else next(); if (this.pt > 4) next(); if (!this.f0) this.f0 = p.clone(); }
    else if (this.ph === 1) { turn(14); if (this.pt < .42) { o.pose = 'crouch'; o.act = 'wiggle'; this.f0 = p.clone(); if (yes && this.pt > .2 && !mv.ges) mv.gesture('raise'); } else { const u = Math.min(1, (this.pt - .42) / .3), e = chest(.72); p.lerpVectors(this.f0, e, u); p.y = this.f0.y + (e.y - this.f0.y) * Math.sin(u * Math.PI / 2); o.pose = 'up'; o.pitch = -1.2 * u; o.off = 1; if (u >= 1) { next(); sfx.scratch(); mv.flinch(-ux, -uz, 5); } } }
    else if (this.ph === 2) { c.yaw = to; const top = yes ? 1.35 : 1.02, e = chest(Math.min(top, .72 + this.pt * (yes ? .8 : .5))); p.copy(e); o.climb = 1; o.pitch = -Math.PI / 2; o.v = 1.7; o.off = 1; if (Math.random() < dt * 9) sfx.scratch(); if (!yes && this.pt > .3 && !mv.ges) { mv.gesture('shoo'); sfx.growl(1.1); } if (e.y >= top - .001) { if (yes || this.pt > .82) { next(); this.f0 = p.clone(); if (!yes) { sfx.swing(.9); sfx.meow(1.1); const s = h.yaw + .85; this.f1 = V(h.pos.x + Math.sin(s) * 2.7, 0, h.pos.z + Math.cos(s) * 2.7); E.world.collide(this.f1, .4); this.f1.y = 0; } } } }
    else if (this.ph === 3 && !yes) { // thrown, turns over in the air, and lands on her feet of course
      const u = Math.min(1, this.pt / .62), a = this.f0, b = this.f1; p.set(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u + Math.sin(u * Math.PI) * .75, a.z + (b.z - a.z) * u); c.yaw += dt * 7.5 * (1 - u * .6); o.pose = u < .6 ? 'roll' : 'down'; o.pitch = -Math.PI / 2 * (1 - ss(u * 1.6)); o.roll = Math.sin(u * Math.PI) * 1.9; o.off = 1; if (u >= 1) { p.y = 0; E.kali.rig.land(1.9); sfx.land(1); E.fx.dust({ x: p.x, y: -.05, z: p.z }, .3, 3); c.yaw = wrap(c.yaw); c.vel.set(0, 0, 0); this.go('wash'); c.say('He shooed her away. She does not give up that easily', 4); } }
    else if (this.ph === 3) { const u = Math.min(1, this.pt / .5), b = this.perch(), a = this.f0; p.lerpVectors(a, b, ss(u)); p.y = a.y + (b.y - a.y) * u + Math.sin(u * Math.PI) * .3; o.pose = u < .6 ? 'up' : 'down'; o.pitch = -Math.PI / 2 * (1 - ss(u * 1.5)); o.off = 1; if (u >= 1) { next(); E.kali.rig.land(1.3); sfx.land(.6); mv.flinch(0, .5, 3); } }
    else { this.seat(dt, o); if (this.pt > 1.5) { const first = !this.friend; this.friend = true; save({ friend: true }); this.go('ride'); this.idle = 0; if (first) { sfx.chime(3); sfx.chime(5); const q = this.perch(); for (let i = 0; i < 34; i++) E.fx.spark(q.x, q.y + .3, q.z, (Math.random() - .5) * 2.4, 1 + Math.random() * 2, (Math.random() - .5) * 2.4, { g: 1.6, life: 1 + Math.random(), size: .028 }); c.say('He lets her stay. Move to walk together, jump to hop down', 5); } } }
    return true;
  }
  seat(dt, o) { // on his shoulder, going wherever it goes
    const c = this.c, h = c.e.player, q = this.perch(), k = 1 - Math.exp(-30 * dt), sp = Math.hypot(h.vel.x, h.vel.z); c.pos.copy(q); const spin = h.mv.w > .3 ? h.root.rotation.y : h.yaw; c.yaw += wrap(spin - c.yaw) * (1 - Math.exp(-9 * dt)); o.off = 1; o.seat = 1; o.pose = sp > 3 || h.mv.w > .3 ? 'lie' : this.t % 34 < 26 ? 'sit' : 'lie'; o.wash = o.pose === 'sit' && this.t % 13 > 8 && this.t % 13 < 11 ? 1 : 0; o.pitch = -Math.min(.14, sp * .02);
  }
  ride(dt) { // the stick walks him, with her on board
    const c = this.c, E = c.e, h = E.player, mv = h.mv, w = E.wish(), m = w.length(), run = E.keys.ShiftLeft || E.keys.ShiftRight || Math.hypot(E.stick.x, E.stick.y) > .97; if (m > .12) { this.idle = 0; mv.on = false; const s = run ? 5.6 : 2 + m * 1.6, a = Math.atan2(w.x, w.z); h.yaw = a; h.face = a; const k = 1 - Math.exp(-6 * dt); h.vel.x += (w.x / m * s - h.vel.x) * k; h.vel.z += (w.z / m * s - h.vel.z) * k; } else { h.vel.multiplyScalar(Math.exp(-9 * dt)); if ((this.idle += dt) > 9) { if (!mv.on) { mv.on = true; mv.b = 0; h.face = h.yaw; } } else if (this.idle < 3 && this.t < 5) mv.gaze = (this.g ||= V()).set(h.pos.x + Math.sin(h.yaw + .65) * 1.6, h.pos.y + 1.95, h.pos.z + Math.cos(h.yaw + .65) * 1.6); }
    h.pos.addScaledVector(h.vel, dt); E.world.collide(h.pos, .5); c.vel.copy(h.vel);
  }
  hop() { // down she goes
    const c = this.c, h = c.e.player, w = c.e.wish(), a = w.lengthSq() > .1 ? Math.atan2(w.x, w.z) : h.yaw; this.go('watch'); h.mv.on = false; this.rest = 0; this.still = -4; const to = V(h.pos.x + Math.sin(a) * 1.9, 0, h.pos.z + Math.cos(a) * 1.9), g = c.ground(to.x, to.z, c.pos.y); to.y = g.f; c.yaw = a; c.leap(to); sfx.land(.5);
  }
}
