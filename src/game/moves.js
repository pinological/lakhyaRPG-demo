// Lakhey's feet, hips and hands, placed where they should be and solved back to the joints. On top of the recorded clips it gives him
// real footwork in a fight, a Lakhey dance, and a way to kneel down to a cat.
import * as THREE from 'three/webgpu';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), ss = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, eu = new THREE.Euler(), SIDES = [['Left', 1], ['Right', -1]];
const qa = Q(), qb = Q(), a0 = V(), b0 = V(), c0 = V(), d0 = V(), e0 = V(), Yup = V(0, 1, 0);
const at = (b, o) => o.setFromMatrixPosition(b.matrixWorld);
// turn a joint by a rotation given in world space
function turn(b, q) { b.parent.getWorldQuaternion(qa); qb.copy(qa).invert(); b.quaternion.premultiply(qa.premultiply(q).premultiply(qb)); b.updateMatrixWorld(true); }
// bend a limb so its end lands on the target, with the knee or elbow towards the pole
function reach(A, B, C, to, pole) {
  at(A, a0); at(B, b0); at(C, c0); const l1 = a0.distanceTo(b0), l2 = b0.distanceTo(c0), d = d0.subVectors(to, a0); let D = d.length(); const mx = (l1 + l2) * .996; d.divideScalar(D || 1); D = Math.min(mx, Math.max(Math.abs(l1 - l2) + .02, D));
  const x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), p = e0.copy(pole).addScaledVector(d, -pole.dot(d)).normalize(), end = a0.clone().addScaledVector(d, D), k = a0.clone().addScaledVector(d, x).addScaledVector(p, h);
  turn(A, Q().setFromUnitVectors(b0.sub(a0).normalize(), k.clone().sub(a0).normalize())); at(C, c0); turn(B, Q().setFromUnitVectors(c0.sub(k).normalize(), end.sub(k).normalize()));
}
// ---- the dance. Sides are written outwards, so one pose mirrors into the other.
// hips: x, height, z, twist, pitch, roll. chest and head: pitch, twist, roll. hands: out, up, forward (in arm lengths). feet: out, up, forward, turned out, pitch
const pose = (h, c, hd, L, R, fl, fr) => ({ h, c, hd, L, R, fl, fr }), F = (o = .36, u = 0, f = 0, t = .65, p = 0) => [o, u, f, t, p];
const flip = (q) => pose([-q.h[0], q.h[1], q.h[2], -q.h[3], q.h[4], -q.h[5]], [q.c[0], -q.c[1], -q.c[2]], [q.hd[0], -q.hd[1], -q.hd[2]], q.R, q.L, q.fr, q.fl);
const squat = pose([0, .74, 0, 0, .1, 0], [.12, 0, 0], [-.12, 0, 0], [.72, -.05, .5], [.72, -.05, .5], F(), F()), low = pose([0, .62, 0, 0, .16, 0], [.2, 0, 0], [-.3, 0, 0], [.6, .3, .6], [.6, .3, .6], F(.44), F(.44));
const knee = pose([-.17, .95, 0, .1, -.02, .07], [-.04, -.25, -.14], [.02, .3, .2], [.42, .86, .16], [.9, -.18, .22], F(.2, .5, .3, .55, .55), F(.17, 0, 0, .6)), knee2 = flip(knee);
const gather = pose([0, .68, 0, -.35, .18, 0], [.22, -.2, 0], [.15, .1, 0], [-.05, .02, .72], [-.05, -.12, .66], F(.26), F(.26)), wide = pose([0, .88, 0, .2, 0, .04], [-.06, .2, 0], [-.05, .35, .08], [.95, .16, .05], [.95, .02, .1], F(.22), F(.22)), wide2 = flip(wide);
const lunge = pose([-.26, .68, .08, .35, .12, .06], [.12, .35, -.12], [-.08, .15, .14], [.62, .72, -.25], [.4, .16, .88], F(.42, 0, -.12, .3), F(.66, 0, .16, .85)), lunge2 = flip(lunge);
const tall = pose([0, .99, 0, 0, -.06, 0], [-.16, 0, 0], [-.28, 0, 0], [.34, .92, .14], [.34, .92, .14], F(.2), F(.2)), hop = pose([0, 1.17, 0, 0, .04, 0], [-.05, 0, 0], [-.15, 0, 0], [.86, .45, .1], [.86, .45, .1], F(.36, .36, .08, .7, .5), F(.36, .36, .08, .7, .5));
const LINE = [[0, squat], [1, knee], [1.45, knee], [2, squat], [3, knee2], [3.45, knee2], [4, squat], [4.75, knee], [5.25, squat], [6, knee2], [6.5, squat], [7, wide], [7.5, wide2], [8, gather], [8.8, wide], [9.5, wide2], [10.2, wide], [10.7, low], [11.4, lunge], [12.1, lunge], [12.8, lunge2], [13.5, lunge2], [14, low], [14.8, tall], [15.3, gather], [15.7, hop], [16.2, low], [17, squat]], LEN = 17, STOMP = [[2, .8, 1], [4, .8, -1], [5.25, .6, 1], [6.5, .7, -1], [10.7, 1, 0], [12.8, .5, 1], [16.2, 1.3, 0]], BEAT = .47;
const KEYS = Object.keys(squat);
function sampleDance(b) {
  let i = LINE.length - 1; while (i > 0 && LINE[i][0] > b) i--; const n = LINE.length - 1, A = LINE[i], B = LINE[Math.min(n, i + 1)], P = LINE[Math.max(0, i - 1)], N = LINE[Math.min(n, i + 2)], len = B[0] - A[0] || 1, t = Math.min(1, (b - A[0]) / len), e = ss(t), o = {};
  for (const k of KEYS) o[k] = A[1][k].map((v, j) => { const w = B[1][k][j]; if (k[0] === 'f' || (k === 'h' && j === 1)) return v + (w - v) * e; const m0 = (w - P[1][k][j]) * .38, m1 = (N[1][k][j] - v) * .38, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * w + (t3 - t2) * m1; }); return o;
}
const kneel = pose([-.02, .56, -.04, -.12, .3, 0], [.3, -.12, 0], [.12, 0, .05], [.42, -.62, .5], [.2, -.5, .75], F(.2, 0, .34, .2), F(.2, .03, -.36, .1, 1.05));
export class Moves {
  // rest: the first frame of standing still. Everything is measured from it, in his own space
  constructor(pl) {
    this.p = pl; this.B = pl.bones; this.sc = pl.root.scale.x; const r = pl.root, L = (n) => r.worldToLocal(at(this.B[n], V())); r.updateMatrixWorld(true); this.hip = L('Hips').y; this.ank = Math.min(L('LeftFoot').y, L('RightFoot').y); this.arm = (L('LeftArm').distanceTo(L('LeftForeArm')) + L('LeftForeArm').distanceTo(L('LeftHand'))) * this.sc;
    this.q0 = {}; for (const n in this.B) this.q0[n] = this.B[n].quaternion.clone(); r.getWorldQuaternion(qa).invert(); this.fq = {}; for (const [s] of SIDES) { this.fq[s] = qa.clone().multiply(this.B[s + 'Foot'].getWorldQuaternion(Q())); const e = V(0, 0, 1).applyQuaternion(this.fq[s]); this.fq[s].t = 0; }
    this.gaze = null; this.gz = { y: 0, p: 0 }; this.ges = null; this.w = 0; this.on = false; this.b = 0; this.kn = 0; this.kneeling = false; this.pet = null; this.fw = null; this.t = 0; this.fl = { x: 0, z: 0, vx: 0, vz: 0 }; this.lift = 0; this.spin = 0; this.alt = 1; this.body = ['Hips', 'Spine', 'Spine2', 'Neck', 'Head', ...SIDES.flatMap(([s]) => ['Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot'].map((n) => s + n))];
  }
  // the clips only write a joint when its value changes, so give back what we bent before they run again
  undo() { if (this.raw) { this.body.forEach((n, i) => this.B[n].quaternion.copy(this.raw[i])); this.B.Hips.position.copy(this.rawP); } }
  note() { this.raw ||= this.body.map(() => Q()); this.rawP ||= V(); this.body.forEach((n, i) => this.raw[i].copy(this.B[n].quaternion)); this.rawP.copy(this.B.Hips.position); }
  keep(names) { this.sv = names.map((n) => this.B[n].quaternion.clone()); this.sp = this.B.Hips.position.clone(); this.sn = names; }
  blend(w) { if (w >= .999) return; this.sn.forEach((n, i) => { const q = this.B[n].quaternion; qa.copy(this.sv[i]).slerp(q, w); q.copy(qa); }); this.B.Hips.position.lerpVectors(this.sp, this.B.Hips.position.clone(), w); this.p.root.updateMatrixWorld(true); }
  hipsTo(v) { const h = this.B.Hips; h.position.copy(h.parent.worldToLocal(v)); h.updateMatrixWorld(true); }
  leg(s, k, to, rq, toe, pitch, out = .35) { const B = this.B; reach(B[s + 'UpLeg'], B[s + 'Leg'], B[s + 'Foot'], to, V(k * out, .15, 1).applyQuaternion(rq)); const f = B[s + 'Foot'], q = rq.clone().multiply(Q().setFromEuler(eu.set(pitch, k * toe, 0, 'YXZ'))).multiply(this.fq[s]); f.parent.getWorldQuaternion(qa).invert(); f.quaternion.copy(qa.multiply(q)); f.updateMatrixWorld(true); }
  // hit: seconds until the fist lands. He steps in with the lead foot, plants it, and the back foot follows
  stepIn(hit, gap, c, fly = 0) { const B = this.B, g = (s) => at(B[s + 'Foot'], V()); this.fw = { t: 0, hit, end: Math.max(gap, hit + .2), lead: c % 2 ? 'Right' : 'Left', c, from: { Left: g('Left'), Right: g('Right') }, down: {}, w0: this.fw ? this.fw.w : 0, w: 0, fly }; }
  gesture(k) { this.ges = { k, t: 0 }; }
  // shoo: two sweeps of the arm and a shake of the head. raise: a hand comes up to do it again, hangs there, and thinks better of it
  arms(dt) {
    const g = this.ges, B = this.B, root = this.p.root; g.t += dt; const shoo = g.k === 'shoo', dur = shoo ? 1.35 : 2.3; if (g.t > dur) { this.ges = null; return; } const w = ss(g.t / .16) * ss((dur - g.t) / .4); root.updateMatrixWorld(true); this.keep(['Hips', 'Spine', 'Spine2', 'Head', 'RightArm', 'RightForeArm', 'RightHand', 'LeftArm', 'LeftForeArm', 'LeftHand']); const rq = Q().setFromAxisAngle(Yup, root.rotation.y), ri = rq.clone().invert(), q = (x, y, z) => rq.clone().multiply(Q().setFromEuler(eu.set(x, y, z, 'YXZ'))).multiply(ri), to = (s, k, h) => { const t = V(k * h[0], h[1], h[2]).multiplyScalar(this.arm * .97).applyQuaternion(rq).add(at(B[s + 'Arm'], V())); reach(B[s + 'Arm'], B[s + 'ForeArm'], B[s + 'Hand'], t, V(k * .7, -.6, -.4).applyQuaternion(rq)); };
    if (shoo) { const s = Math.sin(g.t * 8.5 - 1.2), a = s * .5 + .5; turn(B.Spine2, q(.1, -s * .35, 0)); to('Right', -1, [.95 - a * 1.35, .02 + Math.sin(a * Math.PI) * .12, .35 + Math.sin(a * Math.PI) * .5]); to('Left', 1, [.72, .1, .12]); turn(B.Head, q(0, Math.sin(g.t * 21) * .28, 0)); }
    else { const u = g.t < .9 ? ss(g.t / .6) : 1 - ss((g.t - 1.25) / .9); to('Right', -1, [.62 - u * .15, -.72 + u * 1.35, .22 + u * .35]); turn(B.RightHand, q(-u * .4 + Math.sin(g.t * 11) * .05 * u, 0, 0)); }
    this.blend(w);
  }
  // both hands round the orb: cup is how far into the stance he is, push 0 holds it at the chest and 1 thrusts it out. A low, wide stance if he is standing
  hold_() {
    const p = this.p, B = this.B, root = p.root, S = this.sc, w = Math.min(1, this.cup), still = p.ground && Math.hypot(p.vel.x, p.vel.z) < .6; root.updateMatrixWorld(true); this.keep(['Hips', 'Spine', 'Spine2', 'Head', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot']);
    const rq = Q().setFromAxisAngle(Yup, root.rotation.y), ri = rq.clone().invert(), turnBy = (x, y, z) => rq.clone().multiply(Q().setFromEuler(eu.set(x, y, z, 'YXZ'))).multiply(ri), push = this.push_ || 0;
    if (still) { const feet = SIDES.map(([s, k]) => at(B[s + 'Foot'], V()).add(V(k * .1 * S, 0, (s === 'Left' ? .12 : -.1) * S).applyQuaternion(rq))); const hp = at(B.Hips, V()); hp.y -= (.13 - push * .04) * S; this.hipsTo(hp); SIDES.forEach(([s, k], i) => this.leg(s, k, feet[i], rq, .35, 0)); }
    turn(B.Spine2, turnBy(-.04 + push * .16, -.5 * (1 - push), 0)); turn(B.Head, turnBy(.04, .45 * (1 - push), 0));
    const mid = at(B.LeftArm, V()).add(at(B.RightArm, V())).multiplyScalar(.5), fw = V(0, 0, 1).applyQuaternion(rq), rt = V(1, 0, 0).applyQuaternion(rq), c = mid.addScaledVector(fw, this.arm * (.26 + push * .68)).addScaledVector(rt, -this.arm * .72 * (1 - push)).addScaledVector(Yup, -this.arm * (.46 - push * .4)); (this.orbAt ||= V()).copy(c); /* wound up at the right hip, where the camera behind him can see it */
    for (const [s, k] of SIDES) { const to = c.clone().addScaledVector(rt, k * (this.gap_ || .2)).addScaledVector(Yup, k * .05).addScaledVector(fw, -.07); reach(B[s + 'Arm'], B[s + 'ForeArm'], B[s + 'Hand'], to, V(k * .9, -.7, -.3).applyQuaternion(rq)); turn(B[s + 'Hand'], turnBy(-.35, -k * .5, k * .3)); }
    this.blend(ss(w)); root.updateMatrixWorld(true);
  }
  watch(dt) { // eyes follow whatever he is minding
    const z = this.gz, k = 1 - Math.exp(-6 * dt); let y = 0, p = 0; if (this.gaze) { const h = at(this.B.Head, V()), d = this.gaze.clone().sub(h), a = Math.atan2(d.x, d.z) - this.p.root.rotation.y; y = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(y) > 2) y = 0; y = Math.max(-1.05, Math.min(1.05, y)); p = Math.max(-.75, Math.min(.7, -Math.atan2(d.y, Math.hypot(d.x, d.z)))); } z.y += (y - z.y) * k; z.p += (p - z.p) * k; if (Math.abs(z.y) + Math.abs(z.p) < .01) return;
    const rq = Q().setFromAxisAngle(Yup, this.p.root.rotation.y), ri = rq.clone().invert(); for (const [n, f] of [['Spine2', .12], ['Neck', .34], ['Head', .54]]) turn(this.B[n], rq.clone().multiply(Q().setFromEuler(eu.set(z.p * f, z.y * f, 0, 'YXZ'))).multiply(ri));
  }
  flinch(x, z, k) { const y = -this.p.root.rotation.y, c = Math.cos(y), s = Math.sin(y); this.fl.vx += (x * c + z * s) * k; this.fl.vz += (z * c - x * s) * k; }
  update(dt) {
    this.t += dt; const p = this.p, B = this.B, root = p.root, S = this.sc; this.w += ((this.on || this.kneeling ? 1 : 0) - this.w) * (1 - Math.exp(-5 * dt)); this.kn += ((this.kneeling ? 1 : 0) - this.kn) * (1 - Math.exp(-4 * dt)); this.lift = 0;
    if (this.w > .004) this.dance(dt); else { this.b = 0; this.spin = 0; }
    if (this.fw) this.feet(dt); if (this.ges) this.arms(dt); if (this.cup > .004) this.hold_(); this.watch(dt); const f = this.fl; if (Math.abs(f.x) + Math.abs(f.z) + Math.abs(f.vx) + Math.abs(f.vz) > .002) { const h = Math.min(dt, .03); f.vx += (-f.x * 170 - f.vx * 13) * h; f.vz += (-f.z * 170 - f.vz * 13) * h; f.x += f.vx * h; f.z += f.vz * h; const rq = root.getWorldQuaternion(Q()), q = (k) => rq.clone().multiply(Q().setFromEuler(eu.set(f.z * k, 0, -f.x * k, 'XYZ'))).multiply(rq.clone().invert()); for (const [n, k] of [['Spine', .5], ['Spine2', .45], ['Neck', -.25], ['Head', .8]]) turn(B[n], q(k)); }
  }
  dance(dt) {
    const p = this.p, B = this.B, root = p.root, S = this.sc, was = this.b; this.b += dt / BEAT; for (const [b, k, s] of STOMP) if (was < b && this.b >= b && this.kn < .4) p.onStomp?.(k, s * this.alt); if (this.b >= LEN) { this.b -= LEN; this.alt = -this.alt; } let q = sampleDance(this.b); if (this.alt < 0) q = flip(q);
    const T = this.t, kn = ss(this.kn), quake = (this.b > 11.4 && this.b < 12.1) || (this.b > 12.9 && this.b < 13.5) || (this.b > 14 && this.b < 14.5) ? 1 : 0; this.qk = (this.qk || 0) + (quake - (this.qk || 0)) * (1 - Math.exp(-14 * dt)); this.spin = this.alt * ss((this.b - 8.1) / 2.4) * Math.PI * 2 * (1 - kn); const step = this.b > 8.2 && this.b < 10.6 ? Math.sin(this.b * Math.PI * 2.2) : 0;
    q.h[1] += Math.sin(this.b * Math.PI * 2) * .014; q.hd[1] += Math.sin(T * 31) * .3 * this.qk; q.hd[2] += Math.sin(T * 31 + 1.2) * .14 * this.qk; q.fl[1] += Math.max(0, step) * .13; q.fr[1] += Math.max(0, -step) * .13; if (kn > 0) for (const k of KEYS) q[k] = q[k].map((v, j) => v + (kneel[k][j] - v) * kn);
    this.keep(this.body); root.rotation.y = p.face + this.spin; root.updateMatrixWorld(true); for (const n of this.body) B[n].quaternion.copy(this.q0[n]); root.updateMatrixWorld(true); const rq = Q().setFromAxisAngle(Yup, root.rotation.y), ri = rq.clone().invert(), W = (x, y, z) => V(x * S, y * S, z * S).applyQuaternion(rq).add(root.position), wr = (e, k = 1) => rq.clone().multiply(Q().setFromEuler(eu.set(e[0] * k, e[1] * k, e[2] * k, 'YXZ'))).multiply(ri);
    this.hipsTo(W(q.h[0], q.h[1] * this.hip, q.h[2])); turn(B.Hips, wr([q.h[4], q.h[3], q.h[5]])); turn(B.Spine, wr(q.c, .45)); turn(B.Spine2, wr(q.c, .55)); const br = Math.sin(T * 2) * .02; turn(B.Neck, wr([q.hd[0] + br, q.hd[1], q.hd[2]], .4)); turn(B.Head, wr(q.hd, .6));
    const aq = rq.clone().multiply(Q().setFromAxisAngle(Yup, q.h[3] + q.c[1])); for (const [s, k] of SIDES) {
      const h = q[s[0]], flut = Math.sin(T * 9 + k) * .025 * (1 - kn), to = V(k * h[0], h[1] + flut, h[2]).multiplyScalar(this.arm * .97).applyQuaternion(aq).add(at(B[s + 'Arm'], V())); if (kn > .02 && this.pet && k < 0) to.lerp(this.pet, kn); reach(B[s + 'Arm'], B[s + 'ForeArm'], B[s + 'Hand'], to, V(k * .75, -.55 + Math.max(0, h[1]) * .5, -.55).applyQuaternion(aq)); turn(B[s + 'Hand'], aq.clone().multiply(Q().setFromEuler(eu.set((-.55 * Math.max(0, h[1] + .3) + Math.sin(T * 7 + k * 1.4) * .16) * (1 - kn), 0, k * .25 * (1 - kn)))).multiply(aq.clone().invert()));
      const f = q['f' + s[0].toLowerCase()]; this.leg(s, k, W(k * f[0], this.ank + f[1] + Math.sin(Math.max(0, f[4])) * .1 * (f[1] < .1 ? 1 : 0), f[2]), rq, f[3], f[4], .35 + f[3]); this.lift = Math.max(this.lift, f[1]);
    } this.lift *= this.w; this.blend(ss(this.w)); root.updateMatrixWorld(true);
  }
  feet(dt) {
    const f = this.fw, p = this.p, B = this.B, S = this.sc, root = p.root; f.t += dt; const over = f.t - f.end, off = f.fly ? .16 : Math.hypot(p.vel.x, p.vel.z) > 2 ? .1 : .2; f.w = Math.max(f.w0, Math.min(1, f.t / .045)) * (over > 0 ? 1 - over / off : 1); if (f.w <= 0 || p.rag) { this.fw = null; return; }
    root.updateMatrixWorld(true); this.keep(['Hips', 'Spine', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot']); const rq = Q().setFromAxisAngle(Yup, root.rotation.y), ri = rq.clone().invert(), u = Math.min(1, f.t / f.hit), hitK = ss(u), late = ss((f.t - f.hit) / .22), W = (x, y, z) => V(x * S, y * S, z * S).applyQuaternion(rq).add(root.position), y = root.position.y;
    const tw = (f.c === 1 || f.c === 2 ? -1 : 1) * .34 * hitK * (1 - late * .6), dip = f.fly ? 0 : (.07 + (f.c === 3 ? .1 * Math.sin(Math.min(1, u * 1.1) * Math.PI) - .05 * late : .03 * hitK)) * (1 - late * .35), hp = at(B.Hips, V()); hp.y -= dip * S; hp.add(V(0, 0, f.fly ? 0 : .09 * hitK * S * (1 - late * .5)).applyQuaternion(rq)); this.hipsTo(hp); const yq = (a) => Q().setFromAxisAngle(Yup, a); turn(B.Hips, yq(tw)); turn(B.Spine, yq(-tw * .75));
    for (const [s, k] of SIDES) {
      const lead = s === f.lead; let to, pitch = 0, toe = lead ? .12 : .6;
      if (f.fly) { const e = ss(f.t / .1); to = lead ? W(k * .13, this.ank + .42 * e, .3 * e) : W(k * .16, this.ank + .34 * e, -.62 * e); pitch = lead ? .35 * e : 1.15 * e; } // flying punch: front knee up, back leg streaming
      else if (f.down[s]) { to = f.down[s].clone(); pitch = lead ? 0 : .55 * (1 - late * .5); if (!lead) to.y += .06 * S * (1 - late * .5); }
      else { const v = lead ? ss(f.t / (f.hit * .96)) : ss((f.t - f.hit * .55) / (f.hit * .45 + .13)), goal = lead ? W(k * .17, this.ank, .4) : W(k * .22, this.ank, -.34); to = f.from[s].clone(); to.y = y + this.ank * S; to.lerp(goal, v); to.y += Math.sin(v * Math.PI) * (lead ? .19 : .08) * S * (f.c === 3 ? 1.35 : 1); pitch = lead ? -.4 * Math.sin(v * Math.PI) : .6 * Math.min(1, f.t / .06); if (!lead) to.y += .06 * S * v; if (v >= .999) { f.down[s] = goal; if (lead && p.ground) p.onStep?.(goal, f.c === 3 ? 1 : .5); } }
      this.leg(s, k, to, rq, toe, pitch);
    } this.blend(ss(f.w));
  }
}
