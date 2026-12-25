// A mala of marigolds: real blossoms on a string, each a ruffled ball of petals, dark between them and bright at the tips. One geometry, drawn once for every garland in town.
import * as THREE from 'three/webgpu';
import { attribute, varying, float, vec3, floor, fract, abs, acos, atan, mix, smoothstep, normalize, fwidth, select } from 'three/tsl';
// n blossoms round an oval of rx by ry, each r wide; hang: one more flower and a tassel below, the way a mala ends
export function mala(n, rx, ry, r, hang = false) {
  let sd = 11; const R = (a, b) => { sd = (sd * 16807) % 2147483647; return a + sd / 2147483647 * (b - a); }, P = [], N = [], C = [], D = [], ball = new THREE.IcosahedronGeometry(1, 1), B = ball.attributes.position, v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Quaternion();
  const tones = [[1, .2, .004], [1, .4, .012], [1, .26, .006]], bloom = (x, y, z, r, tone, sq = .8) => { const lift = new Map(), at = (i, o) => { o.fromBufferAttribute(B, i); const k = o.toArray().map((e) => e.toFixed(2)).join(); if (!lift.has(k)) lift.set(k, R(.93, 1.08)); const l = lift.get(k); o.multiplyScalar(l); o.z *= sq; o.applyQuaternion(q); return l; }; q.setFromEuler(new THREE.Euler(R(-.5, .5), R(-.5, .5), R(0, 6)));
    for (let i = 0; i < B.count; i += 3) { for (let j = 0; j < 3; j++) { v.fromBufferAttribute(B, i + j); D.push(v.x, v.y, v.z); } at(i, a); at(i + 1, b); at(i + 2, c); [a, b, c].forEach((p) => { P.push(x + p.x * r, y + p.y * r, z + p.z * r); v.copy(p).normalize(); N.push(v.x, v.y, v.z); C.push(...tone); }); } };
  const leaf = (x, y, z, an, l) => { const d = [Math.cos(an), Math.sin(an)]; for (const [s, t] of [[1, 1], [-1, -1]]) { P.push(x, y, z, x + d[0] * l - d[1] * l * .28 * s, y + d[1] * l + d[0] * l * .28 * s, z + .012, x + d[0] * l * 1.9, y + d[1] * l * 1.9, z); for (let i = 0; i < 3; i++) { N.push(0, 0, t); C.push(.035, .16, .02); D.push(0, 0, 0); } } };
  for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2 + Math.PI / 2, x = Math.cos(t) * rx, y = Math.sin(t) * ry; bloom(x, y, R(-.1, .1) * r, r * R(.92, 1.08), tones[i % 3]); if (i % 4 === 2) leaf(x, y, 0, t + R(-.4, .4), r * 1.15); }
  if (hang) { bloom(0, -ry - r * 1.7, 0, r * 1.2, tones[0]); bloom(0, -ry - r * 3.5, 0, r * .85, tones[1]); leaf(0, -ry - r * 4, 0, -1.2, r); leaf(0, -ry - r * 4, 0, -1.95, r); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('face', new THREE.Float32BufferAttribute(D, 3)); return g;
}
// rings of petals, each ring tucked under the one inside it: bright at the frilled tip, dark where it goes under. 1 on leaves
export function petals() {
  const f = varying(attribute('face', 'vec3')), d = normalize(f.add(vec3(0, 0, 1e-4))), r = acos(abs(d.z).min(.9999)).mul(.6366).mul(4.4), ring = floor(r), u = fract(atan(d.y, d.x).mul(.15915).mul(ring.mul(5).add(5)).add(ring.mul(.37))).sub(.5), v = fract(r).add(u.mul(u).mul(1.9));
  const s = mix(float(.22), float(1.12), smoothstep(.1, .95, v)).mul(select(v.lessThan(1), float(1), float(.3))).mul(mix(float(.72), float(1), smoothstep(.4, 2, r)));
  return select(f.dot(f).lessThan(.2), float(1), mix(s, float(.7), smoothstep(.5, 1.3, fwidth(r))));
}
