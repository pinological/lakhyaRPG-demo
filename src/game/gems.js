// What a spirit leaves behind, as in Vampire Survivors: a gem that lies where it fell until you walk near enough to draw it in. One draw call for all of them.
import * as THREE from 'three/webgpu';
const MAX = 160, COL = [[.25, .75, 2.6], [.3, 2.2, .7], [2.6, .5, 1.6]]; // worth 1, a few, many
export class Gems {
  constructor(scene) {
    const g = new THREE.OctahedronGeometry(.17, 0).scale(1, 1.45, 1), m = new THREE.MeshBasicMaterial({ toneMapped: false, fog: false });
    this.o = new THREE.InstancedMesh(g, m, MAX); this.o.frustumCulled = false; this.L = []; this.d = new THREE.Object3D(); this.c = new THREE.Color();
    for (let i = 0; i < MAX; i++) this.o.setColorAt(i, this.c.setRGB(...COL[0])); this.o.count = 0; scene.add(this.o);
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
      else if (q.up > -20) { q.up -= 11 * dt; q.y += q.up * dt; if (q.y <= .34) { q.y = .34; q.up = -99; } }
      const k = q.v >= 8 ? 2 : q.v >= 2 ? 1 : 0; this.d.position.set(q.x, q.y + Math.sin(q.t * 3) * .06, q.z); this.d.rotation.y = q.t * 2.2; this.d.scale.setScalar((k ? 1.1 + k * .2 : 1) * (1 + Math.sin(q.t * 6) * .06)); this.d.updateMatrix(); this.o.setMatrixAt(n, this.d.matrix); this.o.setColorAt(n, this.c.setRGB(...COL[k])); n++;
    }
    this.o.count = n; if (n) { this.o.instanceMatrix.needsUpdate = true; this.o.instanceColor.needsUpdate = true; }
  }
}
