// What a tablet or phone needs: lighter meshes, painted shadows and a small noise texture instead of per-pixel noise maths.
import * as THREE from 'three/webgpu';
import { attribute, positionGeometry, uv, vec4, smoothstep, length, float } from 'three/tsl';
import { mobile, handheld } from './env.js';
import { MeshoptSimplifier as S } from 'three/addons/libs/meshopt_simplifier.module.js';

// fewer triangles over the same points, so skinning, UVs and textures stay valid
export async function thin(geo, keep, flags, slip = .02) {
  await S.ready; const p = geo.attributes.position, xyz = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) xyz.set([p.getX(i), p.getY(i), p.getZ(i)], i * 3);
  const ix = geo.index ? new Uint32Array(geo.index.array) : Uint32Array.from({ length: p.count }, (_, i) => i), [out] = S.simplify(ix, xyz, 3, Math.floor(ix.length * keep / 3) * 3, slip, flags); geo.setIndex(new THREE.BufferAttribute(out, 1)); return geo;
}
// keep a share of the leaf cards and grow the ones that stay, so the crown looks as full
export function thinCards(geo, keep, grow) {
  const p = geo.attributes.position, ix = geo.index.array, out = [], dad = Int32Array.from({ length: p.count }, (_, i) => i), top = (i) => { while (dad[i] !== i) i = dad[i] = dad[dad[i]]; return i; };
  for (let i = 0; i < ix.length; i += 3) { dad[top(ix[i])] = top(ix[i + 1]); dad[top(ix[i + 1])] = top(ix[i + 2]); }
  const card = new Map(); for (let i = 0; i < p.count; i++) { const r = top(i), c = card.get(r) || card.set(r, { x: 0, y: 0, z: 0, n: 0, on: (Math.imul(r + 7, 2654435761) >>> 0) / 4294967296 < keep }).get(r); c.x += p.getX(i); c.y += p.getY(i); c.z += p.getZ(i); c.n++; }
  for (let i = 0; i < p.count; i++) { const c = card.get(top(i)), f = (v, m) => m + (v - m) * grow; p.setXYZ(i, f(p.getX(i), c.x / c.n), f(p.getY(i), c.y / c.n), f(p.getZ(i), c.z / c.n)); }
  for (let i = 0; i < ix.length; i += 3) if (card.get(top(ix[i])).on) out.push(ix[i], ix[i + 1], ix[i + 2]); geo.setIndex(out); return geo;
}
let nt; // r: one octave, g: three octaves. Tiles every 16 units of noise space
export function noiseTex() {
  if (nt) return nt; const N = 128, d = new Uint8Array(N * N * 4), lay = (c, s) => { const g = Float32Array.from({ length: c * c }, (_, i) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); }); return (x, y) => { const u = x / N * c, v = y / N * c, i = Math.floor(u), j = Math.floor(v), e = (t) => t * t * (3 - 2 * t), a = e(u - i), b = e(v - j), q = (m, n) => g[(n % c) * c + m % c]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; }; }, a = lay(16, 1), b = lay(32, 2), c = lay(64, 3);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (y * N + x) * 4, r = a(x, y); d[o] = r * 255; d[o + 1] = (r * .57 + b(x, y) * .29 + c(x, y) * .14) * 255; d[o + 3] = 255; }
  nt = new THREE.DataTexture(d, N, N); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.magFilter = THREE.LinearFilter; nt.minFilter = THREE.LinearMipmapLinearFilter; nt.generateMipmaps = true; nt.needsUpdate = true; return nt;
}
// soft round shadows under everyone, one draw for all of them
export class Blobs {
  constructor(scene) {
    const b = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), g = this.g = new THREE.InstancedBufferGeometry(); g.index = b.index; for (const k of ['position', 'uv', 'normal']) g.setAttribute(k, b.attributes[k]); this.a = new THREE.InstancedBufferAttribute(new Float32Array(128 * 4), 4); this.a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iB', this.a); g.instanceCount = 0;
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), p = attribute('iB', 'vec4'); m.fog = false; m.positionNode = positionGeometry.mul(p.w).add(p.xyz); m.colorNode = vec4(0, 0, 0, smoothstep(float(.5), float(.05), length(uv().sub(.5))).mul(.62)); m.polygonOffset = true; m.polygonOffsetFactor = -3; m.polygonOffsetUnits = -3;
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 1; scene.add(o); this.n = 0;
  }
  begin() { this.n = 0; }
  add(x, z, r) { if (this.n < 128) this.a.setXYZW(this.n++, x, .035, z, r); }
  end() { this.g.instanceCount = this.n; this.a.needsUpdate = true; }
}
// A phone cannot see the difference between a 2048 and a 1024 texture on its screen, but it pays four times the memory for it.
const SMALL = [[/_sky$/, 2048], [/^(lakhya_(albedo|normal)|(khyah|kichkandi|masan|banjhankrini|jakari|kali)_albedo|\w+_diff)$/, 1024], [/^(khyah|kichkandi|masan|banjhankrini|jakari|kali)_(emissive|orm)$/, 256], [/./, 512]];
export async function loadTex(tl, n) {
  const url = `/tex/${n}.jpg`; if (!(mobile || handheld) || typeof createImageBitmap === 'undefined') return tl.loadAsync(url);
  try { const r = await fetch(`/tex/s/${n}.webp`), b = await (r.ok && /image/.test(r.headers.get('content-type')) ? r : await fetch(url)).blob(), /* the small copy (tools/shrink.py) */ full = await createImageBitmap(b, { imageOrientation: /^(lakhya|khyah|kichkandi|masan|banjhankrini|jakari|kali)_/.test(n) ? 'from-image' : 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), most = SMALL.find(([r]) => r.test(n))[1], k = Math.min(1, most / full.width); let im = full; if (k < 1) { im = await createImageBitmap(full, { resizeWidth: Math.round(full.width * k), resizeHeight: Math.round(full.height * k), resizeQuality: 'high' }); full.close(); }
    const t = new THREE.Texture(im); t.flipY = false; t.needsUpdate = true; return t; } catch { return tl.loadAsync(url); }
}
