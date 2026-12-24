// What a spirit leaves behind: a Yomari, for Yomari Punhi. It lies where it fell until you walk near enough to draw it in.
// One draw call for all of them: 432 triangles, one 128 px picture, lit by a few sums in its own shader.
import * as THREE from 'three/webgpu';
import { texture, uv, normalWorld, normalView, positionViewDirection, vec3, mix, attribute, sin, time } from 'three/tsl';
const MAX = 160, COL = [[1, 1, 1], [1.2, .92, .5], [1.35, .7, .42]]; // white dough worth 1, golden for a few, chaku-brown glow for many
export class Gems {
  constructor(scene, geometry, map) {
    const m = new THREE.MeshBasicNodeMaterial(); m.fog = false;
    // steamed dough: soft light from above, a shine, and a warm edge so it is easy to see at night
    const n = normalWorld, light = n.dot(vec3(.36, .8, .48)).mul(.5).add(.5), rim = normalView.dot(positionViewDirection).abs().oneMinus().clamp(0, 1).pow(2.5), pulse = sin(time.mul(4)).mul(.2).add(.8), tint = attribute('tint', 'vec3');
    const skin = texture(map, uv()).rgb, dough = skin.g.smoothstep(.12, .5); // the chaku stays dark: only the dough takes the tint and the warm edge
    m.colorNode = skin.mul(mix(vec3(1.25), tint, dough)).mul(light.mul(light).mul(.68).add(.24)).add(vec3(1, .9, .72).mul(light.pow(14).mul(.22))).add(vec3(1, .55, .14).mul(rim.mul(pulse).mul(dough).mul(.55)));
    const g = geometry.clone(); this.tint = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3).fill(1), 3); g.setAttribute('tint', this.tint);
    this.o = new THREE.InstancedMesh(g, m, MAX); this.o.frustumCulled = false; this.L = []; this.d = new THREE.Object3D(); this.d.rotation.order = 'YXZ'; this.o.count = 0; scene.add(this.o);
  }
  warm(on) { this.o.count = on ? 1 : 0; this.d.position.set(0, .5, 2); this.d.updateMatrix(); this.o.setMatrixAt(0, this.d.matrix); this.o.instanceMatrix.needsUpdate = true; }
  clear() { this.L.length = 0; this.o.count = 0; }
  drop(x, z, v) {
    if (this.L.length >= MAX) { let b = this.L[0], m = 1e9; for (const q of this.L) { const d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < m) { m = d; b = q; } } b.v += v; return; } // too many lying about: the nearest one grows
    const a = Math.random() * 6.283, r = Math.random() * .7; this.L.push({ x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, y: 1, up: 2 + Math.random() * 2, v, t: Math.random() * 6, pull: 0 });
  }
  update(dt, hero, reach, take) {
    let n = 0; for (let i = this.L.length - 1; i >= 0; i--) {
      const q = this.L[i]; q.t += dt; const dx = hero.x - q.x, dz = hero.z - q.z, d = Math.hypot(dx, dz) || .01; if (!q.pull && d < reach) q.pull = 4;
      if (q.pull) { q.pull += dt * 34; const s = Math.min(d, q.pull * dt); q.x += dx / d * s; q.z += dz / d * s; q.y += (hero.y + 1 - q.y) * Math.min(1, dt * 10); if (d < .55) { this.L.splice(i, 1); take(q.v, q); continue; } }
      else if (q.up > -20) { q.up -= 11 * dt; q.y += q.up * dt; if (q.y <= .46) { q.y = .46; q.up = -99; } }
      const k = q.v >= 8 ? 2 : q.v >= 2 ? 1 : 0; this.d.position.set(q.x, q.y + Math.sin(q.t * 3) * .06, q.z); this.d.rotation.set(0, q.t * 2.2, .42); /* turning, a little tipped, like a dropped thing in a block game */ this.d.scale.setScalar((1.35 + k * .2) * (1 + Math.sin(q.t * 6) * .04)); this.d.updateMatrix(); this.o.setMatrixAt(n, this.d.matrix); this.tint.setXYZ(n, ...COL[k]); n++;
    }
    this.o.count = n; if (n) { this.o.instanceMatrix.needsUpdate = true; this.tint.needsUpdate = true; }
  }
}
