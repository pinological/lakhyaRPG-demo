// The little brass bell on Kali's collar: a round one with a slit, the kind a house cat wears. It hangs from the front of the purple band wherever the
// scan's skin carries it, swings with her, and never sinks into her chest.
import * as THREE from 'three/webgpu';
import { attribute, float, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { low } from './env.js';
const V = () => new THREE.Vector3(), SIZE = .0185, HANG = .029, DOWN = new THREE.Vector3(0, -1, 0); // in her own measure, where she is about half a metre tall
// built round its middle, one unit in radius, the slit across the bottom
function shape() {
  const ball = new THREE.SphereGeometry(1, 20, 16), p = ball.attributes.position, c = new Float32Array(p.count * 3), paint = (g, r, q, b) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([r, q, b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  ball.setAttribute('color', new THREE.BufferAttribute(c.fill(1), 3)); paint(ball, .86, .5, .13);
  const slit = paint(new THREE.TorusGeometry(1.0, .085, 6, 14, 2.3).rotateZ(-Math.PI / 2 - 1.15), .03, .015, .01), hole = (s) => paint(new THREE.SphereGeometry(.2, 8, 6).translate(s * .9, -.36, 0), .03, .015, .01);
  const band = paint(new THREE.TorusGeometry(1.0, .09, 6, 22).rotateX(Math.PI / 2).translate(0, .04, 0), .95, .6, .2), loop = paint(new THREE.TorusGeometry(.3, .09, 6, 12).translate(0, 1.22, 0), .8, .46, .12);
  return mergeGeometries([ball, slit, hole(1), hole(-1), band, loop].map((g) => { g.deleteAttribute('uv'); return g; }));
}
export class Bell {
  constructor(scene, kali) {
    const sk = this.sk = kali.o, P = sk.geometry.attributes.position, near = (x, y, z) => { let b = 0, m = 9; for (let i = 0; i < P.count; i++) { const d = (P.getX(i) - x) ** 2 + (P.getY(i) - y) ** 2 + (P.getZ(i) - z) ** 2; if (d < m) { m = d; b = i; } } return b; };
    this.k = kali; this.front = near(.002, .4, .246); this.back = near(.005, .526, .092); this.at = V(); this.was = V(); this.pos = V(); this.vel = V(); this.out = V(); this.h = V(); this.q = new THREE.Quaternion(); this.fresh = true;
    const m = low ? new THREE.MeshLambertNodeMaterial() : new THREE.MeshStandardNodeMaterial({ metalness: .85, roughness: .28 }), col = attribute('color', 'vec3'); m.colorNode = col; m.emissiveNode = col.mul(vec3(1, .8, .5)).mul(float(low ? .3 : .2)); this.o = new THREE.Mesh(shape(), m); this.o.scale.setScalar(SIZE); this.o.receiveShadow = true; scene.add(this.o);
  }
  // after she has been posed, before the picture is drawn
  update(dt) {
    const K = this.k, sk = this.sk, o = this.o, on = K.root.visible && K.gone.value < .6; o.visible = on; if (!on) { this.fresh = true; return; }
    K.root.updateMatrixWorld(); const a = sk.getVertexPosition(this.front, this.at).applyMatrix4(sk.matrixWorld), d = sk.getVertexPosition(this.back, this.out).applyMatrix4(sk.matrixWorld).sub(a).negate().normalize(), s = K.root.scale.x, l = HANG * s, h = this.h, v = this.vel, p = this.pos;
    if (this.fresh || a.distanceTo(this.was) > .8) { p.copy(a).addScaledVector(DOWN, l); v.set(0, 0, 0); this.was.copy(a); this.fresh = false; }
    const n = 4, t = Math.min(dt, .05) / n; for (let i = 1; i <= n && t > 0; i++) { // a weight on a short loop; the collar moves under it a little at a time
      const x = this.was.x + (a.x - this.was.x) * i / n, y = this.was.y + (a.y - this.was.y) * i / n, z = this.was.z + (a.z - this.was.z) * i / n, ox = p.x, oy = p.y, oz = p.z; v.y -= 9.8 * t; v.multiplyScalar(Math.exp(-5 * t)); p.addScaledVector(v, t); h.set(p.x - x, p.y - y, p.z - z).normalize(); const f = h.dot(d); if (f < .62) h.addScaledVector(d, .62 - f).normalize(); p.set(x + h.x * l, y + h.y * l, z + h.z * l); v.set((p.x - ox) / t, (p.y - oy) / t, (p.z - oz) / t); }
    this.was.copy(a); h.copy(p).sub(a).normalize(); o.position.copy(p); o.quaternion.setFromUnitVectors(DOWN, h).multiply(this.q.setFromAxisAngle(DOWN, -K.root.rotation.y)); o.scale.setScalar(SIZE * s * (1 - K.gone.value));
  }
}
