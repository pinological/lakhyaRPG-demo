// A house being pulled down is lit up: a pulsing red frame round all of it, and a tall shaft of light standing over its roof,
// seen over the other roofs from anywhere in the town. A gold shaft marks ground that is to be held.
import * as THREE from 'three/webgpu';
import { uv, vec3, float, smoothstep, sin, time, min } from 'three/tsl';
const glow = (colour) => { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); m.fog = false; m.toneMapped = false; return m; };
// strong at the foot, fading out at the top, with bands of light climbing it
const shaft = (c) => { const m = glow(), y = uv().y; m.colorNode = vec3(...c).mul(y.oneMinus().pow(1.4).mul(1.5)).mul(sin(y.mul(34).sub(time.mul(9))).mul(.3).add(.7)).mul(sin(time.mul(6)).mul(.2).add(.8)); return m; };
export class Raids {
  constructor(scene) {
    const m = glow(), u = uv(), edge = smoothstep(.07, .0, min(min(u.x, u.x.oneMinus()), min(u.y, u.y.oneMinus()))), pulse = sin(time.mul(9)).mul(.35).add(.65);
    m.colorNode = vec3(1, .12, .05).mul(edge.mul(3).add(u.y.oneMinus().mul(.55)).add(.3)).mul(pulse);
    const box = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), tube = new THREE.CylinderGeometry(.55, .55, 1, 12, 1, true).translate(0, .5, 0);
    const make = (g, mat) => { const o = new THREE.Mesh(g, mat); o.visible = false; o.renderOrder = 7; scene.add(o); return o; };
    const red = shaft([1, .1, .04]);
    this.pool = Array.from({ length: 3 }, () => ({ frame: make(box, m), beam: make(tube, red) }));
    this.spot = make(tube, shaft([.36, .24, .04])); this.n = 0;
  }
  warm(on) { for (const o of [this.pool[0].frame, this.pool[0].beam, this.spot]) { o.visible = on; o.position.set(0, 0, 2); } }
  begin() { this.n = 0; this.spot.visible = false; }
  put(p, far) {
    const o = this.pool[this.n++]; if (!o) return; o.frame.visible = o.beam.visible = true; o.frame.position.set(p.x, 0, p.z); o.frame.rotation.y = Math.atan2(p.n, p.c); o.frame.scale.set(p.hx * 2 + 1.1, p.h + .3, p.hz * 2 + 1.5);
    const w = 1 + Math.min(1.6, far / 25); o.beam.position.set(p.x, p.h, p.z); o.beam.scale.set(w, 16, w); // wider the further off, so it does not thin to nothing
  }
  hold(x, z, r) { this.spot.visible = true; this.spot.position.set(x, 0, z); this.spot.scale.set(r * 1.8, 9, r * 1.8); }
  end() { for (let i = this.n; i < this.pool.length; i++) this.pool[i].frame.visible = this.pool[i].beam.visible = false; }
}
