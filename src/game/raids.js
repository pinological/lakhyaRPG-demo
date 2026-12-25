// A house being pulled down is lit up: its own shape glows red at the edges, and a tall shaft of light stands over its roof,
// seen over the other roofs from anywhere in the town. A gold shaft marks ground that is to be held.
import * as THREE from 'three/webgpu';
import { uv, vec3, sin, time, normalView, positionViewDirection, uniform } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const glow = (colour) => { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true }); m.fog = false; m.toneMapped = false; return m; };
// strong at the foot, fading out at the top, with bands of light climbing it
const shaft = (c, k = 1) => { const m = glow(), y = uv().y; m.colorNode = vec3(...c).mul(k).mul(y.oneMinus().pow(1.4).mul(1.5)).mul(sin(y.mul(34).sub(time.mul(9))).mul(.3).add(.7)).mul(sin(time.mul(6)).mul(.2).add(.8)); return m; };
export class Raids {
  constructor(scene, world) {
    this.world = world; this.shapes = {};
    // fresnel: faint where a wall faces you, bright where it turns away, so the house is outlined in its own shape
    const m = glow(), rim = normalView.dot(positionViewDirection).abs().oneMinus().clamp(0, 1).pow(2.2), pulse = sin(time.mul(7)).mul(.22).add(.78);
    m.colorNode = vec3(1, .16, .05).mul(rim.mul(1.6).add(.11)).mul(pulse); m.side = THREE.FrontSide; m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; this.rim = m;
    const tube = new THREE.CylinderGeometry(.55, .55, 1, 12, 1, true).translate(0, .5, 0);
    const make = (g, mat) => { const o = new THREE.Mesh(g, mat); o.visible = false; o.renderOrder = 7; scene.add(o); return o; };
    const red = shaft([1, .1, .04]);
    this.pool = Array.from({ length: 3 }, () => ({ shell: make(new THREE.BufferGeometry(), m), beam: make(tube, red) }));
    this.spot = make(tube, shaft([.36, .24, .04], this.near = uniform(1))); this.n = 0;
  }
  // one plain copy of each kind of house, made the first time it is needed
  shape(name) { return (this.shapes[name] ||= mergeGeometries(this.world.proto[name].map((q) => { const g = q.geometry.index ? q.geometry.toNonIndexed() : q.geometry, o = new THREE.BufferGeometry(); o.setAttribute('position', g.attributes.position); o.setAttribute('normal', g.attributes.normal); return o; }))); }
  warm(on) { const o = this.pool[0]; o.shell.geometry = this.shape('house0'); for (const q of [o.shell, o.beam, this.spot]) { q.visible = on; q.position.set(0, 0, 2); } }
  begin() { this.n = 0; this.spot.visible = false; }
  put(p, far) {
    const o = this.pool[this.n++]; if (!o) return; o.shell.visible = o.beam.visible = true; o.shell.geometry = this.shape(p.name); o.shell.position.set(p.x, 0, p.z); o.shell.rotation.y = p.ry; o.shell.scale.setScalar(1.008);
    const w = 1 + Math.min(1.6, far / 25); o.beam.position.set(p.x, p.h, p.z); o.beam.scale.set(w, 16, w); // wider the further off, so it does not thin to nothing
  }
  // a beacon from afar. Close by it would lie over the whole picture, so it thins away as Lakhey or the camera comes near
  hold(x, z, r, cam, who) { const d = Math.min(Math.hypot(cam.x - x, cam.z - z), Math.hypot(who.x - x, who.z - z)) / r; this.near.value = .1 + .9 * Math.min(1, Math.max(0, d - 1) / 2.5); this.spot.visible = true; this.spot.position.set(x, 0, z); this.spot.scale.set(r * 1.8, 9, r * 1.8); }
  end() { for (let i = this.n; i < this.pool.length; i++) this.pool[i].shell.visible = this.pool[i].beam.visible = false; }
}
