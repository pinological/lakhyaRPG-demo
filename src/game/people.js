// Townspeople going about their day in cat mode and free roam: men in daura suruwal and Dhaka topi, women in black haku
// patasi with a red border, porters under a doko basket. Built here from a few simple shapes, one draw for each of the three,
// and their legs and arms swing on the graphics card.
import * as THREE from 'three/webgpu';
import { attribute, positionGeometry, normalGeometry, vec3, sin, cos, abs, mix, int, floor, varying, uniformArray, transformNormalToView } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AREAS, areaAt } from './areas.js';
import { mobile } from './env.js';
const R = (a, b) => a + Math.random() * (b - a), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const SKIN = 0x9a6544, BLACK = 0x17120f, RED = 0x9c1b16, CREAM = 0xd8d0bc, INK = 0x2b2a36;
const DYES = [0xd8d0bc, 0x6f8294, 0x9c6b3f, 0x7d8a5c, 0xb8b2a6, 0x8a4a52].map((c) => new THREE.Color(c));
// one shape of a body: its colour, how it swings (k times the stride, about the height piv) and whether it takes the person's own dye
function part(g, colour, k = 0, piv = 0, dye = 0) {
  g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const n = g.attributes.position.count, c = new THREE.Color(colour), fill = (v) => new THREE.BufferAttribute(new Float32Array(Array.from({ length: n }, () => v).flat()), v.length);
  g.setAttribute('tint', fill([c.r, c.g, c.b])); g.setAttribute('swing', fill([k, piv, dye])); return g;
}
const tube = (rt, rb, h, x, y, z = 0, seg = 8) => new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y, z), ball = (r, x, y, z = 0, sy = 1) => new THREE.SphereGeometry(r, 9, 7).scale(1, sy, 1).translate(x, y, z), slab = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
function body(kind) {
  const P = [part(new THREE.CircleGeometry(.3, 12).rotateX(-Math.PI / 2).translate(0, .025, 0), 0x241a16)], woman = kind === 'woman', HIP = .82, SH = 1.34;
  for (const s of [-1, 1]) { // legs and arms, the two sides half a stride apart
    P.push(part(tube(.065, .05, .78, s * .09, .43), woman ? SKIN : CREAM, s, HIP, woman ? 0 : 1), part(slab(.1, .06, .2, s * .09, .05, .04), BLACK, s, HIP));
    P.push(part(tube(.048, .036, .56, s * .23, 1.07), woman ? RED : CREAM, -s * .7, SH, woman ? 0 : 1), part(ball(.042, s * .23, .76), SKIN, -s * .7, SH));
  }
  if (woman) { P.push(part(tube(.15, .25, .72, 0, .52, 0, 11), BLACK), part(tube(.252, .258, .09, 0, .21, 0, 11), RED), part(tube(.17, .15, .5, 0, 1.13), RED), part(tube(.162, .162, .07, 0, .9), CREAM), part(slab(.09, .52, .36, .04, 1.16, 0), BLACK), part(ball(.085, 0, 1.6, -.12), BLACK)); }
  else P.push(part(tube(.16, .2, .66, 0, 1.06), CREAM, 0, 0, 1), part(tube(.178, .19, .44, 0, 1.15), kind === 'porter' ? 0x4a2c20 : INK));
  P.push(part(tube(.055, .06, .09, 0, 1.43), SKIN), part(ball(.125, 0, 1.57, 0, 1.12), SKIN), part(ball(.13, 0, 1.615, -.025, .95), BLACK), part(slab(.022, .022, .02, -.045, 1.58, .122), BLACK), part(slab(.022, .022, .02, .045, 1.58, .122), BLACK));
  if (!woman) P.push(part(tube(.085, .13, .12, 0, 1.73, -.015), kind === 'porter' ? RED : 0x8c3b52), part(tube(.133, .133, .025, 0, 1.68, -.015), BLACK));
  if (kind === 'porter') P.push(part(tube(.27, .13, .55, 0, 1.2, -.34, 9), 0x8d6a34), part(tube(.285, .285, .05, 0, 1.47, -.34, 9), 0x5d4320), part(ball(.21, 0, 1.47, -.34, .55), 0x55733a), part(slab(.3, .03, .03, 0, 1.69, -.1), 0x5d4320));
  return mergeGeometries(P);
}
export class People {
  constructor(scene, world) {
    this.w = world; this.list = []; this.o = new THREE.Group(); this.o.visible = false; scene.add(this.o);
    const kinds = ['man', 'woman', 'porter'], N = mobile ? [8, 8, 3] : [13, 13, 5], A = attribute('iA', 'vec4'), B = attribute('iB', 'vec4'), sw = attribute('swing', 'vec3'); // iA: x, z, yaw, stride phase. iB: walking, dye, size
    const a = sin(A.w).mul(B.x).mul(sw.x).mul(.6), P = positionGeometry, ry = P.y.sub(sw.y), limb = vec3(P.x, sw.y.add(ry.mul(cos(a))).sub(P.z.mul(sin(a))), ry.mul(sin(a)).add(P.z.mul(cos(a)))), q = mix(P, limb, abs(sw.x).min(1).ceil()).mul(B.z), y = q.y.add(abs(cos(A.w)).mul(B.x).mul(.035)), c = cos(A.z), s = sin(A.z), turn = (v) => vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s)));
    const m = new THREE.MeshLambertNodeMaterial(); m.positionNode = turn(vec3(q.x, y, q.z)).add(vec3(A.x, 0, A.y)); m.normalNode = transformNormalToView(turn(normalGeometry)); m.colorNode = varying(mix(attribute('tint', 'vec3'), uniformArray(DYES).element(int(floor(B.y.mul(DYES.length - .01)))), sw.z));
    kinds.forEach((kind, k) => { const base = body(kind), g = new THREE.InstancedBufferGeometry(); for (const n in base.attributes) g.setAttribute(n, base.attributes[n]); g.instanceCount = N[k]; const at = new THREE.InstancedBufferAttribute(new Float32Array(N[k] * 4), 4), as = new THREE.InstancedBufferAttribute(new Float32Array(N[k] * 4), 4); g.setAttribute('iA', at); g.setAttribute('iB', as); const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; this.o.add(mesh);
      for (let i = 0; i < N[k]; i++) this.list.push({ at, as, i, kind, court: i % 5 < 3 ? 0 : i % 5 === 3 ? 1 : 2, sp: kind === 'porter' ? R(.55, .75) : R(.7, 1.15), size: R(.9, 1.04) * (kind === 'woman' ? .95 : 1), dye: Math.random(), yaw: R(0, 6.28), ph: R(0, 6), walk: 0, wait: R(0, 3), x: 0, z: 0, to: null, placed: false }); });
  }
  // a clear spot in one of the courts
  spot(court) { const A = AREAS[court]; for (let i = 0; i < 30; i++) { const x = A.x + R(-A.r, A.r) * .95, z = A.z + R(-A.r, A.r) * .95; if (this.clear(x, z)) return { x, z }; } return { x: A.x, z: A.z + 6 }; }
  clear(x, z) { return !this.w.hit(x, .5, z, .45) && !this.w.hit(x, 1.3, z, .45) && !(Math.abs(x - 1.9) < 8 && Math.abs(z + 59.5) < 5.6); /* the pond */ }
  // is the way there open? looked at every metre
  path(p, t) { const d = Math.hypot(t.x - p.x, t.z - p.z); for (let k = 1; k < d; k += .8) if (!this.clear(p.x + (t.x - p.x) * k / d, p.z + (t.z - p.z) * k / d)) return false; return true; }
  update(dt, show, cat) {
    this.o.visible = show; if (!show) return;
    for (const p of this.list) {
      if (!p.placed) { Object.assign(p, this.spot(p.court)); p.placed = true; }
      let want = 0; const near = cat && Math.hypot(cat.x - p.x, cat.z - p.z) < 1.5 && cat.y < 1.2;
      if (near) p.yaw += wrap(Math.atan2(cat.x - p.x, cat.z - p.z) - p.yaw) * Math.min(1, dt * 6); // they stop for the cat
      else if ((p.wait -= dt) <= 0) {
        if (!p.to) { const t = this.spot(p.court); if (Math.hypot(t.x - p.x, t.z - p.z) > 3 && this.path(p, t)) p.to = t; }
        if (p.to) { const dx = p.to.x - p.x, dz = p.to.z - p.z, d = Math.hypot(dx, dz), turn = wrap(Math.atan2(dx, dz) - p.yaw); p.yaw += turn * Math.min(1, dt * 5); want = Math.max(0, Math.cos(turn)); p.x += Math.sin(p.yaw) * p.sp * want * dt; p.z += Math.cos(p.yaw) * p.sp * want * dt; if (d < .5) { p.to = null; p.wait = R(1.5, 7); } else if (!this.clear(p.x + Math.sin(p.yaw) * .35, p.z + Math.cos(p.yaw) * .35)) { p.to = null; p.wait = R(.2, 1); } }
      }
      p.walk += (want - p.walk) * Math.min(1, dt * 7); p.ph += dt * p.sp * 6.2 * p.walk;
      p.at.setXYZW(p.i, p.x, p.z, p.yaw, p.ph); p.as.setXYZW(p.i, p.walk, p.dye, p.size, 0); p.at.needsUpdate = p.as.needsUpdate = true;
    }
  }
}
