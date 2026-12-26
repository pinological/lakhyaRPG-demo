// The hoops of the timed runs: a ring of split bamboo bound with strips of cloth in the five prayer-flag colours. One geometry, drawn once for all of them.
import * as THREE from 'three/webgpu';
import { attribute, varying, float, vec3, sin, smoothstep, mix, fwidth } from 'three/tsl';
const CLOTH = [[.03, .12, .5], [.82, .8, .74], [.62, .03, .02], [.03, .3, .07], [.85, .5, .03]], CANE = [.42, .24, .07]; // blue, white, red, green, yellow: always in that order
export function hoop(R = .62, r = .034) {
  const A = 100, B = 7, P = [], N = [], C = [], D = [], I = [], per = A / 10; // ten bindings: twice round the colours, a little bare cane between them
  for (let i = 0; i < A; i++) { const k = i % per, cloth = k < per - 2, col = cloth ? CLOTH[Math.floor(i / per) % 5] : CANE;
    // each step has rows of its own, so a colour ends in a clean edge, and the cloth stands proud of the cane
    for (let e = 0; e < 2; e++) { const t = (i + e) / A * Math.PI * 2 + Math.PI / 2, w = cloth ? r * (1.42 + .16 * Math.sin((i + e) * 2.4)) : r * (k + e === per - 1 ? .86 : 1), x = Math.cos(t), y = Math.sin(t);
      for (let j = 0; j <= B; j++) { const u = j / B * Math.PI * 2, n = Math.cos(u), z = Math.sin(u); P.push(x * (R + w * n), y * (R + w * n), w * z); N.push(x * n, y * n, z); C.push(...col); D.push((i + e) / A, j / B, cloth ? 1 : 0); } }
    const a = i * 2 * (B + 1), b = a + B + 1; for (let j = 0; j < B; j++) I.push(a + j, b + j, a + j + 1, b + j, b + j + 1, a + j + 1); }
  // the loose ends of two of the strips, hanging at the sides
  for (const [s, col] of [[1, CLOTH[2]], [-1, CLOTH[0]]]) { const o = P.length / 3, x = s * (R + r); for (let i = 0; i < 4; i++) { const y = -i * .11, w = .035 + i * .008, z = Math.sin(i * 1.7) * .03; for (const q of [-1, 1]) { P.push(x + s * i * .012 + q * w, y - (i === 3 ? q * .03 : 0), z + q * .01); N.push(0, .3, .95); C.push(...col); D.push(i * .02, .2, 1); } if (i < 3) { const a = o + i * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3, a, a + 1, a + 2, a + 1, a + 3, a + 2); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('face', new THREE.Float32BufferAttribute(D, 3)); g.setIndex(I); return g;
}
// the turns of the cloth, slanting round the cane; they fade out before they get too fine to draw
export function wound() { const f = varying(attribute('face', 'vec3')), a = f.x.mul(420).add(f.y.mul(6.2832)), turn = smoothstep(-.9, .3, sin(a)).mul(.4).add(.66); return vec3(mix(float(.92), mix(turn, float(.92), smoothstep(.8, 2.4, fwidth(a))), f.z)); }
