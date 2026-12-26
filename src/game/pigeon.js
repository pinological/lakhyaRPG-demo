// The pigeon: "Low-poly pigeon" by TenderMeatPopsicle (CC BY 4.0), packed by tools/build_pigeon.py. Its wings are separate pieces, modelled folded.
// 'position' is the bird standing, wings folded. 'open' is the same wing stretched out sideways, and 'wing' says which side it is on (-1, 0 for the body, 1): the flock's shader goes between the two.
import * as THREE from 'three/webgpu';
import * as D from './pigeon_data.js';
const raw = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
export const HINGE = .03; // how far from the middle a wing is joined on
export function pigeon() {
  const p = Float32Array.from(raw(D.P, Int16Array), (v) => v / 32767 * .4), n = Float32Array.from(raw(D.N, Int8Array), (v) => v / 127), uv = Float32Array.from(raw(D.U, Uint16Array), (v) => v / 65535), w = Float32Array.from(raw(D.W, Int8Array)), open = p.slice(), N = w.length;
  for (let i = 0; i < N; i++) if (w[i]) { const o = i * 3, k = w[i], s = (.117 - p[o + 2]) / .263; // 0 at the shoulder, 1 at the tip
    open[o] = k * (HINGE + s * .29); open[o + 1] = .14 + (Math.abs(p[o]) - .045) * .5; open[o + 2] = .05 - s * .02 + (.115 - s * .031 - p[o + 1]) * 1.35; }
  const g = new THREE.BufferGeometry(); g.setIndex(new THREE.BufferAttribute(Uint16Array.from(raw(D.I, Uint8Array)), 1));
  for (const [k, a, c] of [['position', p, 3], ['normal', n, 3], ['uv', uv, 2], ['open', open, 3], ['wing', w, 1]]) g.setAttribute(k, new THREE.BufferAttribute(a, c));
  return g;
}
