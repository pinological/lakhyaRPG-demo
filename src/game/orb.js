// The charged blow: hands brought together round a ball of spirit, red fire for Lakhey and green for Jakari, then thrown.
import * as THREE from 'three/webgpu';
import { uniform, vec3, vec4, float, mix, smoothstep, time, positionLocal, normalView, positionViewDirection, mx_noise_float } from 'three/tsl';
import { T } from './fx.js';
import { mobile } from './env.js';
const R = (a, b) => a + Math.random() * (b - a);
const HUE = { fire: { hot: [2.2, 1.15, .28], mid: [1.3, .12, .01], rim: [1.3, .05, .01], light: 0xff5a1e }, leaf: { hot: [1, 2, .7], mid: [.02, .8, .1], rim: [.01, .65, .22], light: 0x4dff7a } };

export class Orb {
  constructor(scene, fx) {
    this.fx = fx; this.u = { hot: uniform(new THREE.Vector3()), mid: uniform(new THREE.Vector3()), rim: uniform(new THREE.Vector3()) };
    const { hot, mid, rim } = this.u, edge = normalView.dot(positionViewDirection).abs().oneMinus(), mat = () => { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); m.fog = false; m.toneMapped = false; return m; };
    // the heart: churning tongues, white hot where the noise piles up
    const a = mat(), at = positionLocal.mul(2.4).add(vec3(0, time.mul(-2.6), time.mul(1.1))), n = mx_noise_float(at).add(mx_noise_float(at.mul(2.3)).mul(.5));
    a.positionNode = positionLocal.mul(mx_noise_float(positionLocal.mul(2).add(time.mul(3))).mul(.22).add(1)); a.colorNode = mix(mid, hot, smoothstep(.05, .75, n)).mul(smoothstep(-.6, .35, n)).add(rim.mul(edge.pow(2))).mul(edge.mul(.35).oneMinus());
    // the shell round it: thin bright bands that turn
    const b = mat(), w = positionLocal.mul(1.7).add(vec3(time.mul(1.6), time.mul(-1.2), 0)), band = smoothstep(.16, 0, mx_noise_float(w).abs());
    b.colorNode = rim.mul(band.mul(edge.add(.25)).add(edge.pow(3).mul(.9))).add(mid.mul(edge.oneMinus().pow(3)).mul(.6)).mul(float(.95)); // a soft heart of its own, for when the real one is behind him
    b.depthTest = false; // the shell shows through the body, so the charge can be seen from behind, past all that mane
    const g = new THREE.SphereGeometry(1, mobile ? 20 : 32, mobile ? 14 : 22);
    this.core = new THREE.Mesh(g, a); this.shell = new THREE.Mesh(g, b); this.shell.scale.setScalar(1.42); this.o = new THREE.Group(); this.o.add(this.core, this.shell); this.o.visible = false; this.core.frustumCulled = this.shell.frustumCulled = false; this.core.renderOrder = 10; this.shell.renderOrder = 11; scene.add(this.o);
  }
  hue(kind) { const H = HUE[kind]; this.kind = kind; this.H = H; this.u.hot.value.set(...H.hot); this.u.mid.value.set(...H.mid); this.u.rim.value.set(...H.rim); }
  warm(on) { if (on) this.hue('fire'); this.o.visible = on; this.o.position.set(0, 1, 2); this.o.scale.setScalar(.3); }
  // where it is, how big, and everything it gives off
  show(p, size, k, dt, flying) {
    const f = this.fx, H = this.H, leaf = this.kind === 'leaf'; this.o.visible = true; this.o.position.copy(p); this.o.scale.setScalar(size); this.shell.rotation.y += dt * 4; this.shell.scale.setScalar(flying ? 1.42 : 1.5 + k * .7);
    if ((this.e = (this.e || 0) - dt) < 0) {
      this.e = mobile ? .06 : .035; f.sprite(T.GLOW, p.x, p.y, p.z, { s0: size * 3.6, s1: size * 2.2, life: .1, a: .2, c: H.mid });
      if (leaf) f.sprite(T.MAGIC, p.x, p.y, p.z, { s0: size * 2.8, s1: size * 1.2, life: .28, vr: 7, c: H.mid }); else f.sprite(T.LICK, p.x + R(-.6, .6) * size, p.y + R(-.3, .5) * size, p.z + R(-.6, .6) * size, { dir: [R(-.3, .3), 1, R(-.3, .3)], vy: flying ? 0 : R(.3, .9), s0: size * 2.4, s1: size * .9, life: R(.12, .22), c: [1, .65, .5] });
      for (let i = 0; i < (flying ? 3 : 2); i++) { const a = R(0, 6.283), b = R(-1, 1), d = flying ? size : size + .25 + (1 - k) * .7; f.sprite(T.GLOW, p.x + Math.cos(a) * d, p.y + b * d * .7, p.z + Math.sin(a) * d, { vx: flying ? R(-.6, .6) : -Math.cos(a) * d * 3.4 - Math.sin(a) * 1.6, vy: flying ? R(-.4, .8) : -b * d * 2.4, vz: flying ? R(-.6, .6) : -Math.sin(a) * d * 3.4 + Math.cos(a) * 1.6, s0: .09 + k * .08, s1: .02, life: .3, c: H.hot }); }
    }
    if ((this.l = (this.l || 0) - dt) < 0) { this.l = .12; f.flash(p, 5 + k * 11, .18, H.light); }
  }
  hide() { this.o.visible = false; }
}

// Hands are placed by turning whole limbs of an already posed body: a matrix per bone, turned about a joint
const v = () => new THREE.Vector3(), a = v(), b = v(), c = v(), d = v(), e = v(), q = new THREE.Quaternion(), UP = v().set(0, 1, 0);
export function turnAbout(m, ids, pivot, rot) { for (const i of ids) { const o = i * 12; for (let k = 0; k < 4; k++) { e.set(m[o + k], m[o + 4 + k], m[o + 8 + k]); if (k === 3) e.sub(pivot); e.applyQuaternion(rot); if (k === 3) e.add(pivot); m[o + k] = e.x; m[o + 4 + k] = e.y; m[o + 8 + k] = e.z; } } }
function limb(pup, m, s, target, pole, w) {
  const id = pup.id, up = id[s + 'Arm'], lo = id[s + 'ForeArm'], h = id[s + 'Hand'], end = id[s + 'HandEnd']; const S = pup.joint(m, up, v()), E = pup.joint(m, lo, v()), H = pup.joint(m, h, v()), l1 = S.distanceTo(E), l2 = E.distanceTo(H), to = H.clone().lerp(target, w), dir = to.clone().sub(S); let D = dir.length(); dir.normalize(); D = Math.min((l1 + l2) * .995, Math.max(Math.abs(l1 - l2) + .02, D));
  const x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), k = Math.sqrt(Math.max(0, l1 * l1 - x * x)), side = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize(), K = S.clone().addScaledVector(dir, x).addScaledVector(side, k), end2 = S.clone().addScaledVector(dir, D);
  q.setFromUnitVectors(a.subVectors(E, S).normalize(), b.subVectors(K, S).normalize()); turnAbout(m, [up, lo, h, end], S, q); pup.joint(m, h, c); q.setFromUnitVectors(a.subVectors(c, K).normalize(), b.subVectors(end2, K).normalize()); turnAbout(m, [lo, h, end], K, q);
}
// Jakari is posed from recorded matrices; this brings both hands to the orb. push: 0 held at the chest, 1 thrust out. Returns where the orb sits
export function cupHands(pup, m, yaw, sc, gap, push, w, out) {
  const fw = v().set(Math.sin(yaw), 0, Math.cos(yaw)), rt = v().set(Math.cos(yaw), 0, -Math.sin(yaw)), L = pup.joint(m, pup.id.LeftArm, v()), Rr = pup.joint(m, pup.id.RightArm, v()), arm = L.distanceTo(pup.joint(m, pup.id.LeftForeArm, d)) * 2, mid = L.clone().add(Rr).multiplyScalar(.5);
  out.copy(mid).addScaledVector(fw, arm * (.5 + push * .48)).addScaledVector(rt, -arm * .78 * (1 - push)).addScaledVector(UP, -arm * (.55 - push * .43));
  for (const [s, k, P] of [['Left', 1, L], ['Right', -1, Rr]]) { const out_ = v().copy(rt).multiplyScalar(Math.sign(a.subVectors(P, mid).dot(rt)) || k); const t = out.clone().addScaledVector(out_, gap).addScaledVector(UP, k * .05).addScaledVector(fw, -.05); limb(pup, m, s, t, out_.clone().addScaledVector(UP, -.8).addScaledVector(fw, -.3), w); }
  return out;
}
