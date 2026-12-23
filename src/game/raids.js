// A house being pulled down is lit up: a pulsing red frame round all of it, and the mark over its roof.
import * as THREE from 'three/webgpu';
import { uv, vec3, smoothstep, sin, time, min } from 'three/tsl';
export class Raids {
  constructor(scene) {
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); m.fog = false; m.toneMapped = false;
    const u = uv(), edge = smoothstep(.05, .0, min(min(u.x, u.x.oneMinus()), min(u.y, u.y.oneMinus()))), pulse = sin(time.mul(9)).mul(.35).add(.65);
    m.colorNode = vec3(1, .12, .05).mul(edge.mul(2.2).add(u.y.oneMinus().pow(2).mul(.34)).add(.05)).mul(pulse);
    const g = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0); this.pool = Array.from({ length: 5 }, () => { const o = new THREE.Mesh(g, m); o.visible = false; o.renderOrder = 7; scene.add(o); return o; }); this.n = 0;
  }
  warm(on) { this.pool[0].visible = on; this.pool[0].position.set(0, 0, 2); }
  begin() { this.n = 0; }
  put(p) { const o = this.pool[this.n++]; if (!o) return; o.visible = true; o.position.set(p.x, 0, p.z); o.rotation.y = Math.atan2(p.n, p.c); o.scale.set(p.hx * 2 + .35, p.h + .2, p.hz * 2 + .35); }
  end() { for (let i = this.n; i < this.pool.length; i++) this.pool[i].visible = false; }
}
