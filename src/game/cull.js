// Draw only what can be seen. Every standing thing is checked against the view each frame, and against the buildings in front of it a few
// times a second. Shadows still come from everything.
import * as THREE from 'three/webgpu';
import { C, X0, Z0, W, D } from './light.js';
import { low, least } from './env.js';
const FAR = least ? 30 : low ? 42 : 1e4, BIG = low ? 78 ** 2 : 1e9, EVERY = low ? 12 : 6; // how far small things and grass are drawn, and how often each building is asked what hides it
const COARSE = /brick|wood|roof|stone|lime|plaster/; // all that shows of a building fifty metres away
const NIL = new THREE.Matrix4().makeScale(0, 0, 0).elements, fr = new THREE.Frustum(), pm = new THREE.Matrix4(), sp = new THREE.Sphere();
export class Cull {
  constructor(field) { this.f = field; this.groups = []; this.regions = []; this.tick = 0; this.on = true; this.sort = true; }
  // meshes that share one list of places. at: [{ x, z, r, h }], follow: other per-instance numbers that must stay in step
  add(meshes, mats, at, follow = []) {
    const n = mats.length, base = new Float32Array(n * 16), live = new THREE.InstancedBufferAttribute(new Float32Array(n * 16), 16); mats.forEach((m, i) => m.toArray(base, i * 16)); live.array.set(base); const g = { meshes, n, base, live, at, follow, here: new Uint8Array(n).fill(1), seen: new Uint8Array(n).fill(1), hid: new Uint8Array(n), old: new Uint8Array(n).fill(9), was: new Uint8Array(n), all: n, vis: n };
    for (const m of meshes) { m.instanceMatrix = live; m.frustumCulled = false; m.onBeforeShadow = () => { m.count = g.all; }; m.onAfterShadow = () => { m.count = g.vis; }; } this.groups.push(g); return g;
  }
  // what is drawn as one piece per area: left out when the whole area is far off
  away(mesh) { const g = mesh.geometry; g.boundingSphere || g.computeBoundingSphere(); (this.areas ||= []).push(mesh); }
  region(mesh, x, z, r, h) { this.regions.push({ mesh, x, z, r, h }); }
  hidden(c, a) { // is every ray to its top edge stopped by a building?
    const dx = a.x - c.x, dz = a.z - c.z, d = Math.hypot(dx, dz), wall = this.f.wall; if (d < a.r + 4) return 0; const k = Math.max(2, Math.ceil(a.r / 1.2)), px = -dz / d, pz = dx / d, end = d - a.r - .3;
    for (let q = -k; q <= k; q++) { const o = q / k * a.r * 1.05, tx = a.x + px * o, tz = a.z + pz * o; let stop = false; for (let s = 1; s < end; s += .45) { const u = s / d, i = (c.x + (tx - c.x) * u - X0) / C | 0, j = (c.z + (tz - c.z) * u - Z0) / C | 0; if (i < 0 || j < 0 || i >= W || j >= D) continue; if (wall[j * W + i] > c.y + (a.h - c.y) * u + .35) { stop = true; break; } } if (!stop) return 0; } return 1;
  }
  update(cam, sort, light) { // light: the one whose shadows are about to be drawn, if they are
    if (!this.on) return; cam.updateMatrixWorld(); fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem); const c = cam.position, t = this.tick = (this.tick + 1) % EVERY, ci = (c.x - X0) / C | 0, cj = (c.z - Z0) / C | 0, inside = ci >= 0 && cj >= 0 && ci < W && cj < D && this.f.wall[cj * W + ci] > c.y; const far = FAR * (this.ease ?? 1), lim = far * far; let idx = 0; if (sort !== this.sort) { this.sort = sort; for (const g of this.groups) g.old.fill(9); }
    const jump = !this.last || this.last.distanceToSquared(c) > 1; (this.last ||= new THREE.Vector3()).copy(c); // after a cut, or when something swings back into view, look again at once so nothing pops in late
    const see = (a) => { sp.center.set(a.x, a.h / 2, a.z); sp.radius = Math.hypot(a.r, a.h / 2) + .4; return fr.intersectsSphere(sp); };
    for (const g of this.groups) {
      let diff = false; for (let i = 0; i < g.n; i++) { const a = g.at[i]; let s = g.here[i] && (g.grand || (a.x - c.x) ** 2 + (a.z - c.z) ** 2 < (a.r > 2.4 ? BIG : lim)) && see(a) ? 1 : 0; if (inside) g.hid[i] = 0; else if (s && (jump || !g.was[i] || (idx + i) % EVERY === t)) g.hid[i] = this.hidden(c, a); g.was[i] = s; if (g.hid[i]) s = 0; g.seen[i] = s; const v = g.here[i] * 2 + s; if (v !== g.old[i]) { g.old[i] = v; diff = true; } } idx += g.n; if (!diff) continue;
      const A = g.live.array; let k = 0, last = 0; if (sort) { for (const w of [3, 2]) { for (let i = 0; i < g.n; i++) if (g.old[i] === w) { for (let e = 0; e < 16; e++) A[k * 16 + e] = g.base[i * 16 + e]; for (const f of g.follow) f.live.array[k] = f.base[i]; k++; } if (w === 3) g.vis = k; } g.all = k; for (const f of g.follow) f.live.needsUpdate = true; }
      else { for (let i = 0; i < g.n; i++) { if (g.seen[i]) last = i + 1; for (let e = 0; e < 16; e++) A[i * 16 + e] = g.here[i] ? g.base[i * 16 + e] : NIL[e]; for (const f of g.follow) f.live.array[i] = f.base[i]; } g.vis = last; g.all = g.n; for (const f of g.follow) f.live.needsUpdate = true; } // the temporal filter needs every place to keep its number, so only the tail can be dropped
      g.live.needsUpdate = true; for (const m of g.meshes) m.count = g.vis;
    }
    const shade = !light || light.shadow.autoUpdate || light.shadow.needsUpdate; for (const g of this.groups) { let near = 1e9; if (g.vis) for (let i = 0; i < g.n; i++) if (g.seen[i]) near = Math.min(near, (g.at[i].x - c.x) ** 2 + (g.at[i].z - c.z) ** 2); const v = shade ? 3 : !g.vis ? 0 : near < 2500 || g.grand ? 3 : 1; if (g.vis0 !== v) { g.vis0 = v; for (const m of g.meshes) m.visible = v === 3 || (v === 1 && COARSE.test(m.material.name)); } } // a kind of building with nothing in view is not even looked at
    if (this.areas) for (const m of this.areas) { const q = m.geometry.boundingSphere; m.visible = Math.hypot(q.center.x - c.x, q.center.z - c.z) < q.radius + 34; }
    for (const r of this.regions) { const s = Math.hypot(r.x - c.x, r.z - c.z) < far + r.r && see(r); if (s && !inside && (jump || !r.was || idx % EVERY === t)) r.hid = this.hidden(c, r); idx++; r.was = s; r.mesh.visible = s && (inside || !r.hid); const q = r.mesh.geometry, all = q.userData.all; if (all && r.mesh.visible) q.instanceCount = Math.ceil(all * (this.ease ?? 1) * Math.max(.3, Math.min(1, 1.3 - Math.max(0, Math.hypot(r.x - c.x, r.z - c.z) - 9) / 30))); /* the blades are in no order, so grass far away can be thinner */ }
  }
  stats() { let a = 0, b = 0; for (const g of this.groups) { a += g.seen.reduce((x, y) => x + y, 0); b += g.n; } return `${a} of ${b}, grass ${this.regions.filter((r) => r.mesh.visible).length} of ${this.regions.length}`; }
}
