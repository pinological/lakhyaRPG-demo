import * as THREE from 'three/webgpu';
import { lit, stand } from './lit.js';
import { texture, vec3, float, mix, uniform, uv, time, mx_noise_float, positionLocal, normalView, positionViewDirection, output, luminance, vec4, sin } from 'three/tsl';
import { T } from './fx.js';
import { mobile } from './env.js';
import { sfx } from './audio.js';
import { Ragdoll, Skirt, clean } from './puppet.js';
import { Moves } from './moves.js';
const UP = /Spine|Neck|Head|Shoulder|Arm|Hand/, SC = 1.12, v = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), ax = new THREE.Vector3();
const R = (a, b) => a + Math.random() * (b - a);
export class Player {
  constructor(scene, fx, A) {
    this.fx = fx; const o = this.root = A.lakhya.scene; o.scale.setScalar(SC); scene.add(o); this.pos = o.position; this.pos.set(0, 0, 8); this.vel = new THREE.Vector3(); this.yaw = Math.PI; this.ground = true; this.heat = uniform(0);
    const t = A.tex, m = mobile ? new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }) : new THREE.MeshSSSNodeMaterial({ side: THREE.DoubleSide }), orm = texture(t.lakhya_orm), s = texture(t.lakhya_sss);
    m.map = t.lakhya_albedo; m.normalMap = t.lakhya_normal; m.normalScale.set(.8, .8); m.roughnessNode = mix(orm.g.mul(.35).add(.62), orm.g.mul(.6).add(.3), orm.b); /* skin and cloth are dry; only the metal shines */ m.metalnessNode = orm.b; m.aoNode = orm.r.mul(.75).add(.25);
    const flick = (mobile ? sin(uv().x.mul(40).add(time.mul(7))).mul(sin(uv().y.mul(33).sub(time.mul(5)))) : mx_noise_float(vec3(uv().mul(9), time.mul(2.4)))).mul(.7).add(1); m.emissiveNode = texture(t.lakhya_emissive).rgb.mul(flick).mul(this.heat.mul(4).add(2.6)).add(texture(t.lakhya_albedo).rgb.mul(vec3(1, .22, .04)).mul(this.heat).mul(.35));
    // Hero light: a cool moon rim plus a warm fill in the hair and skin, so he never sinks into the night
    const alb = texture(t.lakhya_albedo).rgb, rim = normalView.dot(positionViewDirection).abs().oneMinus().pow(3);
    m.emissiveNode = m.emissiveNode.add(alb.add(.03).mul(vec3(.55, .75, 1.3)).mul(rim).mul(.45)).add(lit(alb, 1.1)).add(alb.mul(vec3(1.25, .8, .7)).mul(stand(.9)).add(vec3(.02, .002, .001)).mul(s.r.mul(.16).add(.09)));
    // Soft shoulder: fire at arm's length keeps its detail instead of burning him flat orange
    const lum = luminance(output.rgb), over = lum.sub(.55).max(0), soft = lum.min(.55).add(over.div(over.div(1.25).add(1))); m.outputNode = vec4(output.rgb.mul(soft.div(lum.max(.001))), output.a);
    // Subsurface: red scatter, strongest where TextureCraft's thickness bake says the body is thin
    m.thicknessColorNode = vec3(1, .2, .09).mul(s.r.mul(s.r)).mul(s.g.oneMinus().mul(.85).add(.15)); m.thicknessDistortionNode = float(.25); m.thicknessAmbientNode = float(.06); m.thicknessAttenuationNode = float(.5); m.thicknessPowerNode = float(3); m.thicknessScaleNode = float(.4);
    this.bones = {}; o.traverse((b) => { if (b.isMesh) { b.material = m; b.castShadow = !mobile; b.receiveShadow = true; b.frustumCulled = false; } if (b.isBone) this.bones[b.name.replace('mixamorig', '')] = b; });
    this.mx = new THREE.AnimationMixer(o); this.act = {}; for (const c of A.lakhya.animations) { c.tracks = c.tracks.filter((k) => !/Skirt/.test(k.name)); /* the cloth moves those */ this.act[c.name] = this.mx.clipAction(c); if (/Cast$|Punch|Swing|Hook|Uppercut|Hit$/.test(c.name)) { const u = c.clone(); u.name += 'Up'; u.tracks = u.tracks.filter((k) => UP.test(k.name)); this.act[u.name] = this.mx.clipAction(u); } }
    this.w = {}; for (const n of ['Idle', 'Walk', 'Jog', 'Sprint', 'JumpLoop']) { this.act[n].play(); this.w[n] = n === 'Idle' ? 1 : 0; this.act[n].setEffectiveWeight(this.w[n]); }
    this.mx.update(0); this.face = this.yaw; this.mv = new Moves(this);
    this.skirt = new Skirt(o); this.spr = ['HairA', 'HairB', 'HairC', 'Sash'].map((n, i) => ({ b: this.bones[n], rest: this.bones[n].quaternion.clone(), x: 0, z: 0, vx: 0, vz: 0, k: [90, 60, 42, 34][i], c: [9, 7, 5.5, 5][i], g: [.035, .05, .07, .12][i], ph: i, full: [1.1, 1.07, 1.07][i] })); this.lv = new THREE.Vector3(); this.emit = 0; this.step = 0;
  }
  // let go of the animation and fall
  fall(vel, world) {
    const root = this.root, rest = {}, rq = {}, B = this.bones; root.updateMatrixWorld(true); let sk; root.traverse((o) => { if (o.isSkinnedMesh) sk = o; }); sk.skeleton.bones.forEach((b, i) => { const m = sk.skeleton.boneInverses[i].clone().invert(), n = clean(b.name); rest[n] = new THREE.Vector3().setFromMatrixPosition(m).toArray(); rq[n] = new THREE.Quaternion().setFromRotationMatrix(m); });
    const add = (n, d) => { rest[n + 'End'] = rest[n].map((x, i) => x + d[i]); }; add('Head', [0, .32, .02]); for (const s of ['Left', 'Right']) { const h = rest[s + 'Hand'], e = rest[s + 'ForeArm'], d = new THREE.Vector3(h[0] - e[0], h[1] - e[1], h[2] - e[2]).setLength(.18); add(s + 'Hand', d.toArray()); add(s + 'Foot', [0, -.09, .2]); }
    const at = (n) => { const e = n.endsWith('End'), b = e ? n.slice(0, -3) : n, p = B[b].getWorldPosition(new THREE.Vector3()); if (e) { const q = B[b].getWorldQuaternion(new THREE.Quaternion()).multiply(rq[b].clone().invert()); p.add(v.fromArray(rest[n]).sub(ax.fromArray(rest[b])).applyQuaternion(q).multiplyScalar(SC)); } return p; };
    this.rq = rq; this.rag = new Ragdoll(rest, at, SC, vel, 2, world); this.one?.stop(); this.one = null; this.vel.set(0, 0, 0);
  }
  rise() { this.rag = null; this.mv.raw = null; this.mx.stopAllAction(); for (const n in this.w) { this.act[n].reset().play(); this.w[n] = n === 'Idle' ? 1 : 0; this.act[n].setEffectiveWeight(this.w[n]); } }
  limp(dt) {
    const g = this.rag, B = this.bones; g.update(dt); this.pos.set(g.x[0].x, 0, g.x[0].z); this.root.updateMatrixWorld(true); const W = {};
    for (const n in g.q) { const b = B[n], want = W[n] = g.q[n].clone().multiply(this.rq[n]), pn = clean(b.parent.name || ''); if (n === 'Hips') { b.parent.getWorldQuaternion(q); b.position.copy(b.parent.worldToLocal(v.copy(g.pos.Hips))); } else q.copy(W[pn] || b.parent.getWorldQuaternion(q)); b.quaternion.copy(q.invert().multiply(want)); } this.springs(dt); this.root.updateMatrixWorld(true);
  }
  bone(n, out = new THREE.Vector3(), y = 0) { return out.set(0, y, 0).applyMatrix4(this.bones[n].matrixWorld); }
  palm(side, out) { return this.bone(side + 'Hand', out, .2); }
  // one-shot; `up` keeps the legs running underneath
  play(name, { up = false, speed = 1, fade = .1, out = .2 } = {}) { const a = this.act[up ? name + 'Up' : name]; if (this.one && this.one !== a) this.one.fadeOut(.08); a.reset().setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.timeScale = speed; a.setEffectiveWeight(12).fadeIn(fade).play(); this.one = a; this.oneT = a.getClip().duration / speed - out; this.oneOut = out; return a.getClip().duration / speed; }
  update(dt, st) {
    if (this.rag) return this.limp(dt);
    const sp = Math.hypot(this.vel.x, this.vel.z), W = this.w, t = { Idle: 0, Walk: 0, Jog: 0, Sprint: 0, JumpLoop: 0 };
    if (!this.ground && this.pos.y > .15) t.JumpLoop = 1; else if (sp < .4) t.Idle = 1; else if (sp < 7) { const k = THREE.MathUtils.smoothstep(sp, 1, 4); t.Jog = k; t.Walk = 1 - k; } else { const k = THREE.MathUtils.smoothstep(sp, 6.5, 9); t.Sprint = k; t.Jog = 1 - k; }
    for (const n in W) { W[n] += (t[n] - W[n]) * (1 - Math.exp(-11 * dt)); this.act[n].setEffectiveWeight(W[n]); } const way = this.vel.x * Math.sin(this.root.rotation.y) + this.vel.z * Math.cos(this.root.rotation.y) < -.35 * sp ? -1 : 1; this.act.Jog.setEffectiveTimeScale(way * Math.max(.7, sp / 6.8)); this.act.Sprint.setEffectiveTimeScale(Math.max(.7, sp / 10.5)); this.act.Walk.setEffectiveTimeScale(way * Math.max(.6, sp / 1.6));
    if (this.one) { this.oneT -= dt; if (this.oneT <= 0) { this.one.fadeOut(this.oneOut); this.one = null; } }
    const d = Math.atan2(Math.sin(this.yaw - this.root.rotation.y), Math.cos(this.yaw - this.root.rotation.y)); this.root.rotation.y += d * (1 - Math.exp(-14 * dt)); this.turn = d;
    this.mv.undo(); this.mx.update(dt); this.mv.note(); this.mv.update(dt); this.springs(dt); this.root.updateMatrixWorld(true);
    if (this.ground && sp > 1) { const a = this.act[sp > 7.7 ? 'Sprint' : sp > 2.4 ? 'Jog' : 'Walk'], n = Math.floor(a.time / a.getClip().duration * 2 + .35); /* two footfalls in every turn of the clip */ if (n !== this.step) { this.step = n; sfx.bells(sp > 6 ? 1 : 0); if (sp > 7) this.fx.dust({ x: this.pos.x, y: -.1, z: this.pos.z }, .25, 1); } }
    if (!this.hidden) this.flames(dt, st);
  }
  springs(dt) { // hair, skirt and sash lag behind the body
    v.copy(this.vel).applyAxisAngle(ax.set(0, 1, 0), -this.root.rotation.y); const acX = (v.x - this.lv.x) / Math.max(dt, .008), acZ = (v.z - this.lv.z) / Math.max(dt, .008); this.lv.lerp(v, 1 - Math.exp(-20 * dt)); this.root.updateMatrixWorld(true); const T0 = this.fx.time, h = Math.min(dt, .033);
    this.root.getWorldQuaternion(q2);
    if (!Number.isFinite(this.lv.x + this.lv.y + this.lv.z)) this.lv.set(0, 0, 0); // one bad number here used to make his mane and skirt vanish for good
    for (const s of this.spr) { if (!Number.isFinite(s.x + s.z + s.vx + s.vz)) s.x = s.z = s.vx = s.vz = 0; if (s.full) s.b.scale.setScalar(s.full); const tx = THREE.MathUtils.clamp((v.z * s.g + acZ * .0025 - this.vel.y * s.g * .55) + Math.sin(T0 * 2.1 + s.ph) * .025, -1.05, .75), tz = THREE.MathUtils.clamp(v.x * s.g + acX * .0025 + (this.turn || 0) * .22 + Math.sin(T0 * 1.6 + s.ph * 1.3) * .03, -.6, .6); s.vx += ((tx - s.x) * s.k - s.vx * s.c) * h; s.vz += ((tz - s.z) * s.k - s.vz * s.c) * h; s.x += s.vx * h; s.z += s.vz * h;
      // rotate about the character's own right / forward axes, expressed in the parent bone's space
      s.b.parent.getWorldQuaternion(q).invert().multiply(q2); const e = new THREE.Quaternion().setFromEuler(new THREE.Euler(s.x, 0, s.z)), inv = q.clone().invert(); s.b.quaternion.copy(q).multiply(e).multiply(inv).multiply(s.rest); s.b.updateMatrixWorld(true); }
    this.air ||= { x: 0, y: 0 }; this.air.x = -this.vel.x * .5; this.air.y = -this.vel.z * .5; this.skirt.step(SC, dt, this.air, T0);
  }
  // Fire grows out of the palms and the mane. It rides along with him, and streams back from whichever way the hand is moving.
  flames(dt, st) {
    const fx = this.fx, pow = st.power, W = this.vel, H = this.hands ||= { Left: { p: new THREE.Vector3(), v: new THREE.Vector3() }, Right: { p: new THREE.Vector3(), v: new THREE.Vector3() } }, n = (this.emit += dt * (st.calm ? 46 : 60 + pow * 70)) | 0; this.emit -= n; const rn = (k) => (Math.random() - .5) * k;
    for (const k in H) { const h = H[k]; this.palm(k, v); h.o = h.p.clone(); if (h.p.distanceToSquared(v) > 4) h.o.copy(v); h.v.lerp(ax.copy(v).sub(h.o).divideScalar(Math.max(dt, .008)).sub(W).clampLength(0, 12), .6); h.p.copy(v); }
    for (let i = 0; i < n; i++) { const r = Math.random(); if (r < .66 || st.noHead) { if (st.noHead && i % 2 === 0) continue; const h = H[i % 2 ? 'Left' : 'Right'], t = Math.random(), s = .5 + pow * .5, sp = Math.min(1, h.v.length() / 5), d = [-h.v.x * .3 + rn(.5), 1.1 - h.v.y * .3 + rn(.3), -h.v.z * .3 + rn(.5)]; v.lerpVectors(h.o, h.p, t); fx.sprite(T.LICK, v.x + rn(.05), v.y - .03, v.z + rn(.05), { dir: d, vx: W.x * .95 + d[0] * .25, vy: W.y * .9 + d[1] * .25, vz: W.z * .95 + d[2] * .25, drag: .1, s0: s * R(.7, 1.1) * (1 + sp * .35), s1: s * .55, life: R(.16, .3), c: [1.2, 1.05, .95] }); if (r < .12) fx.sprite(T.GLOW, h.p.x, h.p.y, h.p.z, { vx: W.x, vy: W.y, vz: W.z, drag: .1, s0: .5 + pow * .4, s1: .2, life: .1, c: [1.5, .55, .14] }); }
      else { this.bone('Head', v, .35); const a = Math.random() * 6.28, x = Math.cos(a), z = Math.sin(a), d = [x * .35 - W.x * .16, 1, z * .35 - W.z * .16]; fx.sprite(T.LICK, v.x + x * .24, v.y + .02 + Math.random() * .16, v.z + z * .24, { dir: d, vx: W.x * .95, vy: W.y * .9 + .3, vz: W.z * .95, drag: .1, s0: R(.55, .85) + pow * .45, s1: .4, life: R(.22, .4), c: [1.15, 1, .9] }); } if (r < .16) fx.spark(v.x, v.y + .1, v.z, W.x * .5 + rn(1.2), 1 + Math.random() * 1.5, W.z * .5 + rn(1.2), { g: -1.5, life: 1.1, size: .02 }); }
  }
}
