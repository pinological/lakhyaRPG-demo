// Short fur for Kali when you play her: her own skin a few times over, each copy a little further out and full of more holes, so what is left reads as hairs.
import * as THREE from 'three/webgpu';
import { attribute, texture, uv, vec2, vec3, float, mix, normalLocal, positionLocal, smoothstep, normalView, positionViewDirection } from 'three/tsl';
let dots; const speck = () => { if (dots) return dots; const n = 128, d = new Uint8Array(n * n * 4); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 255; dots = new THREE.DataTexture(d, n, n); dots.wrapS = dots.wrapT = THREE.RepeatWrapping; dots.magFilter = THREE.LinearFilter; dots.minFilter = THREE.LinearMipmapLinearFilter; dots.generateMipmaps = true; dots.needsUpdate = true; return dots; };
// how long the hair is at a place on her, 0 to 1: full on the back and tail, short on the legs and face, none on nose, eyes, paws and collar
function long(x, y, z, v) {
  if (v < .012) return 0; const ss = THREE.MathUtils.smoothstep, eye = Math.min(Math.hypot(x - .0273, y - .5294, z - .3189), Math.hypot(x + .061, y - .5306, z - .3043));
  let k = .45 + .55 * ss(y, .14, .34); if (z < -.42) k = 1; k *= 1 - .72 * ss(z, .2, .27) * ss(y, .4, .47); k *= ss(eye, .02, .04) * (1 - ss(z, .335, .35)) * (.25 + .75 * ss(y, .02, .07)) * (1 - .6 * ss(y, .585, .62)); return k;
}
export function fur(sk, map, { layers, length, index }) {
  const g = sk.geometry, n = g.attributes.position.count, P = g.attributes.position, U = g.attributes.uv, I = index || g.index, G = new THREE.BufferGeometry(), L = new Float32Array(n); for (let i = 0; i < n; i++) L[i] = long(P.getX(i), P.getY(i), P.getZ(i), U.getY(i));
  for (const k of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) { const a = g.attributes[k], w = a.itemSize, o = new a.array.constructor(n * w * layers); for (let l = 0; l < layers; l++) o.set(a.array.subarray(0, n * w), l * n * w); G.setAttribute(k, new THREE.BufferAttribute(o, w, a.normalized)); }
  const F = new Float32Array(n * layers * 2), T = []; for (let l = 0; l < layers; l++) for (let i = 0; i < n; i++) { F[(l * n + i) * 2] = (l + 1) / layers; F[(l * n + i) * 2 + 1] = L[i]; }
  for (let i = 0; i < I.count; i += 3) { const a = I.getX(i), b = I.getX(i + 1), c = I.getX(i + 2); if (L[a] + L[b] + L[c] > .12) T.push(a, b, c); } const X = new Uint32Array(T.length * layers); for (let l = 0; l < layers; l++) for (let i = 0; i < T.length; i++) X[l * T.length + i] = T[i] + l * n; G.setIndex(new THREE.BufferAttribute(X, 1)); G.setAttribute('aF', new THREE.BufferAttribute(F, 2));
  const m = new THREE.MeshStandardNodeMaterial(), f = attribute('aF', 'vec2'), k = f.x, lean = vec3(0, -.45, -1), flat = lean.sub(normalLocal.mul(lean.dot(normalLocal)));
  m.positionNode = positionLocal.add(normalLocal.add(flat.mul(k.mul(1.1))).mul(k).mul(f.y).mul(length));
  const c = texture(map, uv()).rgb, own = smoothstep(.012, .045, c.r.max(c.g).max(c.b).sub(c.r.min(c.g).min(c.b))), hair = texture(speck(), uv().mul(4.5)).r, rim = normalView.dot(positionViewDirection).abs().oneMinus();
  m.maskNode = hair.greaterThan(k.mul(.62).add(.2)).and(own.lessThan(.4)).and(f.y.greaterThan(.03)); m.colorNode = c.mul(mix(float(.35), float(1), k)).mul(mix(float(.7), float(1.25), hair)); m.roughnessNode = float(.72); m.metalness = 0; m.envMapIntensity = .8; m.emissiveNode = vec3(.012, .011, .014).mul(rim.pow(3)).mul(k);
  const o = new THREE.SkinnedMesh(G, m); o.bind(sk.skeleton, sk.bindMatrix); o.frustumCulled = false; o.castShadow = false; o.receiveShadow = true; o.visible = false; sk.parent.add(o); return o;
}
