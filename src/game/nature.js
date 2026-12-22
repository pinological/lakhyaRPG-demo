// Grass, jacaranda trees and drifting petals. All of it is instanced and all of the motion happens in vertex shaders.
import * as THREE from 'three/webgpu';
import { attribute, texture, uv, vec2, vec3, vec4, float, mix, smoothstep, sin, cos, fract, floor, mod, clamp, length, positionLocal, positionGeometry, positionView, positionWorld, normalLocal, transformNormalToView, cameraPosition, cameraViewMatrix, cameraProjectionMatrix, interleavedGradientNoise, screenCoordinate, varying, normalMap, max, mx_noise_float } from 'three/tsl';
import { env, gustAt, h1, BURNS, mobile, lampAt } from './env.js';
import { noiseTex } from './lite.js';
import { T } from './fx.js';
const R = (a, b) => a + Math.random() * (b - a);
export const TREES = [[-10.5, 19, 1], [11.6, 19.4, .95], [-20.6, 16.5, .9], [21, 2.6, .92], [-20.8, -6.6, .95], [21, -6.2, .88], [-14.5, -86, 1.05], [18.6, -52.5, .95], [-15.8, -51.6, .9]];
const FAR = [[-30.8, -14], [-31, 8], [-12, -31], [9, -31.2], [31, -9], [30.8, 13], [-7, 31], [16, 31]];
const wind = (p, k) => { const g = gustAt(p.xz); return vec3(env.wind.x, 0, env.wind.y).mul(g).mul(k); };

export class Nature {
  constructor(scene, fx, world, A) { this.fx = fx; this.world = world; this.scene = scene; this.bi = 0; this._grass(world); this._trees(A); this._petals(); fx.onBurn = (x, z, s) => this.burn(x, z, s);  }
  _grass(world) {
    const N = mobile ? 9000 : 30000, g = new THREE.InstancedBufferGeometry(), v = [], ix = [0, 1, 2, 2, 1, 3, 2, 3, 4]; for (const [x, y] of [[-1, 0], [1, 0], [-.72, .45], [.72, .45], [0, 1]]) v.push(x, y, 0); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setIndex(ix);
    const a = new Float32Array(N * 4), b = new Float32Array(N * 2), free = (x, z) => !world.props.some((p) => { const u = x - p.x, w = z - p.z; return Math.abs(u * p.c - w * p.n) < p.hx * .96 && Math.abs(u * p.n + w * p.c) < p.hz * .96; }), beds = world.props.filter((p) => !p.house && p.name !== 'pot' && p.name !== 'urn'); let i = 0;
    for (let tries = 0; i < N && tries < N * 12; tries++) { let x, z, h = R(.16, .4); const k = Math.random();
      if (k < .42) { const t = TREES[tries % TREES.length], r = 1.5 + Math.abs(R(-1, 1) * R(0, 1)) * 3.4, q = R(0, 6.283); x = t[0] + Math.cos(q) * r; z = t[1] + Math.sin(q) * r; h *= 1.35; }
      else if (k < .72) { const s = R(-26, 26), d = 25.2 - Math.random() ** 2 * 1.7, o = tries % 4; if (Math.sin(s * .9 + o * 2) + Math.sin(s * .37 + o) < -.1) continue; x = o < 2 ? s : o === 2 ? d : -d; z = o === 0 ? d : o === 1 ? -d : s; }
      else if (k < .9) { const p = beds[Math.floor(Math.random() * beds.length)], e = R(0, .22) ** 1.3, sx = Math.random() < .5; const u = sx ? Math.sign(R(-1, 1)) * (p.hx + e) : R(-p.hx, p.hx), w = sx ? R(-p.hz, p.hz) : Math.sign(R(-1, 1)) * (p.hz + e); x = p.x + u * p.c + w * p.n; z = p.z - u * p.n + w * p.c; h *= .6; }
      else { x = R(-25, 25); z = R(28.2, 33) * (Math.random() < .5 ? 1 : -1); if (Math.random() < .5) [x, z] = [z, x]; h *= 1.5; }
      if ((Math.max(Math.abs(x), Math.abs(z)) < 28 || z < -46) && !free(x, z)) continue; a.set([x, z, h, R(0, 6.283)], i * 4); b.set([Math.random(), R(.6, 1.2)], i * 2); i++; }
    g.instanceCount = i; g.setAttribute('iG', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iS', new THREE.InstancedBufferAttribute(b, 2)); this.blades = i;
    const m = mobile ? new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide }) : new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), G = attribute('iG', 'vec4'), S = attribute('iS', 'vec2'), y = positionGeometry.y, root = vec3(G.x, 0, G.y);
    let ash = float(0), glow = float(0); // recent fires: burnt to stubble, glowing at first, grown back after half a minute
    for (let j = 0; j < BURNS; j++) { const e = env.burns.element(j), t = env.clock.sub(e.w), q = smoothstep(e.z, e.z.mul(.6), length(root.xz.sub(e.xy)).add(S.x.mul(.5))).mul(smoothstep(0, .5, t)).mul(smoothstep(34, 22, t)); ash = max(ash, q); glow = max(glow, q.mul(smoothstep(5, .4, t))); }
    const away = root.sub(env.hero), dist = length(away.xz), shove = smoothstep(1.25, .2, dist).mul(smoothstep(1.2, .2, env.hero.y)); // blades part around his feet
    const H = G.z.mul(mix(float(1), float(.22), ash)), bend = wind(root, 1).add(vec3(sin(S.x.mul(90)), 0, cos(S.x.mul(70))).mul(.28)).add(vec3(away.x, 0, away.z).div(dist.add(.05)).mul(shove).mul(1.5)).add(vec3(sin(env.blow.mul(9).add(S.x.mul(50))), 0, 0).mul(env.gust).mul(.09));
    const c = bend.mul(y.mul(y)).mul(H), w = positionGeometry.x.mul(.017).mul(S.y); m.positionNode = root.add(vec3(cos(G.w).mul(w), y.mul(H).sub(length(bend).mul(y.mul(y)).mul(H).mul(.32)), sin(G.w).mul(w))).add(c);
    m.normalNode = transformNormalToView(vec3(c.x.mul(-.6), 1, c.z.mul(-.6)).normalize());
    const vy = varying(y), vs = varying(S.x), va = varying(ash), vg = varying(glow), tip = mix(vec3(.13, .2, .055), vec3(.3, .29, .1), vs.mul(vs)); m.colorNode = mix(mix(vec3(.018, .03, .012), tip, vy), vec3(.012), va); if (mobile) m.colorNode = m.colorNode.mul(varying(lampAt(root)).mul(.8).add(1)); m.emissiveNode = vec3(1, .2, .02).mul(vg).mul(vy).mul(2.4); m.roughnessNode = mix(float(.75), float(.38), env.wet); m.metalnessNode = float(0);
    // one patch of grass per block of the map, so patches out of sight are skipped
    const cells = new Map(); for (let k = 0; k < i; k++) { const key = Math.floor((a[k * 4] + 48) / 18) * 100 + Math.floor((a[k * 4 + 1] + 98) / 18); (cells.get(key) || cells.set(key, []).get(key)).push(k); }
    for (const [key, L] of cells) { const q = new THREE.InstancedBufferGeometry(); q.index = g.index; q.setAttribute('position', g.attributes.position); q.setAttribute('normal', g.attributes.normal); const A = new Float32Array(L.length * 4), B = new Float32Array(L.length * 2); L.forEach((k, j) => { A.set(a.subarray(k * 4, k * 4 + 4), j * 4); B.set(b.subarray(k * 2, k * 2 + 2), j * 2); }); q.setAttribute('iG', new THREE.InstancedBufferAttribute(A, 4)); q.setAttribute('iS', new THREE.InstancedBufferAttribute(B, 2)); q.instanceCount = L.length; const o = new THREE.Mesh(q, m); o.frustumCulled = false; o.receiveShadow = true; this.scene.add(o); world.cull.region(o, Math.floor(key / 100) * 18 - 48 + 9, key % 100 * 18 - 98 + 9, 13, .8); }
  }
  _trees({ tree, tex }) {
    const src = {}; tree.traverse((o) => { if (o.isMesh) src[o.name.startsWith('leaves') ? 'leaf' : 'bark'] = o.geometry; });
    tex.leaves.colorSpace = THREE.SRGBColorSpace; tex.leaves.flipY = false; tex.leaves.needsUpdate = true;
    this.trees = TREES.map(([x, z, s]) => ({ x, z, s, burn: 0, on: 0, t: 0 })); const all = [[TREES, true], [(mobile ? FAR.filter((_, i) => i % 2) : FAR).map((p) => [...p, R(.95, 1.2)]), false]];
    const iB = attribute('iBurn', 'float'), P = positionLocal, k = clamp(P.y.div(8), 0, 1.2), sway = wind(P.mul(.35), .55).mul(k.mul(k));
    const bark = mobile ? new THREE.MeshLambertNodeMaterial() : new THREE.MeshStandardNodeMaterial(), bu = uv(); bark.positionNode = P.add(sway); const vb = varying(iB); bark.colorNode = texture(tex.bark_diff, bu).mul(mix(float(.85), float(.1), vb)); if (!mobile) bark.normalNode = normalMap(texture(tex.bark_nor, bu)); bark.roughnessNode = texture(tex.bark_arm, bu).g.mul(env.wet.mul(-.35).add(1)); bark.metalnessNode = float(0);
    bark.emissiveNode = vec3(1, .16, .015).mul((mobile ? smoothstep(.55, .75, texture(noiseTex(), positionWorld.xy.mul(.3)).g) : smoothstep(.25, .6, mx_noise_float(positionWorld.mul(5))))).mul(smoothstep(0, .4, vb).mul(smoothstep(1, .7, vb))).mul(3);
    const leaf = mobile ? new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide }) : new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), sd = attribute('_seed', 'float'), ph = sd.mul(40).add(env.blow.mul(7)), flut = vec3(sin(ph), sin(ph.mul(1.3)), cos(ph.mul(.9))).mul(env.gust).mul(.06);
    leaf.positionNode = P.add(sway).add(flut); leaf.normalNode = transformNormalToView(normalLocal); const vs = varying(sd), t = texture(tex.leaves, uv()), bl = smoothstep(.5, .56, fract(vs.mul(7.3))), near = interleavedGradientNoise(screenCoordinate.xy).greaterThan(smoothstep(5, 2.2, positionView.z.negate()).mul(.94));
    leaf.maskNode = t.a.greaterThan(.32).and(vs.greaterThan(vb.mul(1.02).sub(.01))).and(near); leaf.maskShadowNode = t.a.greaterThan(.32).and(vs.greaterThan(vb.mul(1.02).sub(.01)));
    // jacaranda in flower, as Kathmandu's streets are each spring
    const edge = smoothstep(.16, 0, vs.sub(vb)).mul(smoothstep(.0, .06, vb)); leaf.colorNode = mix(mix(t.rgb.mul(vec3(.5, .62, .42)), vec3(.4, .24, .78).mul(t.g.mul(2.1).add(.15)), bl), vec3(.03, .015, .01), edge); leaf.emissiveNode = vec3(1, .24, .03).mul(edge).mul(4); leaf.roughnessNode = mix(float(.7), float(.35), env.wet); leaf.metalnessNode = float(0);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
    for (const [L, near] of all) { const burn = new THREE.InstancedBufferAttribute(new Float32Array(L.length), 1); burn.setUsage(THREE.DynamicDrawUsage); const F = { live: burn, base: new Float32Array(L.length) }, ms = [], mats = L.map(([x, z, s], i) => M.compose(new THREE.Vector3(x, near ? .42 : 0, z), Q.setFromAxisAngle(Y, i * 2.4), new THREE.Vector3(s, s, s)).clone()); if (near) this.burnF = F; for (const n in src) { const g = src[n].clone(); // the same thinned mesh serves near and far
 g.setAttribute('iBurn', burn); const im = new THREE.InstancedMesh(g, n === 'leaf' ? leaf : bark, L.length); L.forEach(([x, z, s], i) => im.setMatrixAt(i, M.compose(new THREE.Vector3(x, near ? .42 : 0, z), Q.setFromAxisAngle(Y, i * 2.4), new THREE.Vector3(s, s, s)))); im.castShadow = near; im.receiveShadow = true; im.frustumCulled = false; this.scene.add(im); ms.push(im); } const G = this.world.cull.add(ms, mats, L.map(([x, z, s]) => ({ x, z, r: 4.6 * s, h: 8.6 * s })), [F]); if (near) this.burnG = G; }
    // chautari: the raised stone seat built round a resting tree
    const pl = (r, h, y, mat) => { const g = new THREE.CylinderGeometry(r, r, h, 20).translate(0, y, 0), uvA = g.attributes.uv; for (let i = 0; i < uvA.count; i++) uvA.setXY(i, uvA.getX(i) * r * 5, uvA.getY(i) * (Math.abs(g.attributes.normal.getY(i)) > .5 ? r * 2 : h * 1.4)); const im = new THREE.InstancedMesh(g, this.world.mat[mat], TREES.length); TREES.forEach(([x, z], i) => im.setMatrixAt(i, M.makeTranslation(x, 0, z))); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; this.scene.add(im); };
    pl(1.34, .4, .2, 'brick'); pl(1.44, .09, .43, 'stone'); this.world.trees = this.trees;
  }
  _petals() {
    const N = mobile ? 120 : 420, g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(.075, .05); g.index = b.index; g.setAttribute('position', b.attributes.position); g.setAttribute('uv', b.attributes.uv); g.setAttribute('normal', b.attributes.normal); const s = new Float32Array(N * 4); for (let i = 0; i < N; i++) { const t = TREES[i % TREES.length]; s.set([t[0] + R(-3.5, 3.5), t[1] + R(-3.5, 3.5), Math.random(), Math.random()], i * 4); } g.setAttribute('iP', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = N;
    const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), p = attribute('iP', 'vec4'), k = fract(env.clock.mul(p.w.mul(.03).add(.075)).add(p.z)), a = env.clock.mul(p.w.mul(2).add(2)).add(p.z.mul(60)), fall = clamp(k.mul(1.35), 0, 1), drift = vec3(env.wind.x, 0, env.wind.y).mul(fall.mul(5)).add(vec3(sin(a), 0, cos(a.mul(.8))).mul(.35).mul(fall.oneMinus().add(.1)));
    const q = positionGeometry, tl = a.mul(fall.lessThan(1).select(float(1), float(0))), r = vec3(q.x.mul(cos(tl)).sub(q.y.mul(sin(tl)).mul(sin(a.mul(.3)))), q.y.mul(cos(tl)).mul(fall.lessThan(1).select(float(1), float(.05))), q.x.mul(sin(tl)).add(q.y)); m.positionNode = r.mul(smoothstep(1, .93, k)).add(vec3(p.x, mix(p.w.mul(2).add(4.5), float(.02), fall), p.y)).add(drift);
    m.normalNode = transformNormalToView(vec3(0, 1, 0)); m.colorNode = vec3(.42, .25, .8); m.roughness = .6; const o = new THREE.Mesh(g, m); o.frustumCulled = false; this.scene.add(o);
  }
  burn(x, z, s) { env.burns.array[this.bi++ % BURNS].set(x, z, s * .62, env.clock.value); }
  ignite(x, z, r) { for (const t of this.trees) if (!t.on && Math.hypot(x - t.x, z - t.z) < r + 1.1) { t.on = 1; t.t = 0; } }
  reset() { for (const t of this.trees) if (t.on) t.t = Math.max(t.t, 24); for (const b of env.burns.array) b.w = Math.min(b.w, env.clock.value - 40); }
  update(dt) {
    let d = 0; this.trees.forEach((t, i) => { if (!t.on) return; t.t += dt; const was = t.burn; t.burn = t.t < 24 ? Math.min(1, t.t / 4.5) : Math.max(0, 1 - (t.t - 24) / 3); if (t.t > 27) t.on = 0;
      if (t.t < 5.5) { t.e = (t.e || 0) + dt * 34; while (t.e > 1) { t.e--; const a = R(0, 6.283), q = R(.2, 2.9) * t.s; this.fx.sprite(T.FLAME, t.x + Math.cos(a) * q, R(3, 7.4) * t.s, t.z + Math.sin(a) * q, { vy: 1.5, s0: R(1.3, 2.5), s1: .8, life: R(.5, .9), c: [1.5, 1.35, 1.25] }); if (Math.random() < .5) this.fx.spark(t.x + Math.cos(a) * q, R(3, 7), t.z + Math.sin(a) * q, R(-1, 1), R(1, 3), R(-1, 1), { g: -.6, life: R(1.5, 3), size: .03 }); if (Math.random() < .1) this.fx.sprite(T.SMOKE, t.x, 7 * t.s, t.z, { vy: 1.6, s0: 2, s1: 6, life: 2.8, a: .25, c: [.05, .045, .045] }); } }
      if (was !== t.burn) { this.burnF.base[i] = t.burn; d = 1; } }); if (d) { this.burnG.old.fill(9); this.world.dirty = Math.max(this.world.dirty, .3); }
  }
}
