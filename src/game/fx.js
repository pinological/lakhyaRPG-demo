import * as THREE from 'three/webgpu';
import { attribute, uniform, texture, vec2, vec3, vec4, float, mix, smoothstep, cameraProjectionMatrix, cameraViewMatrix, positionGeometry, positionLocal, normalLocal, uv, time, sin, cos, floor, fract, mod, screenUV, perspectiveDepthToViewZ, cameraNear, cameraFar, positionView, mx_noise_float, mx_fractal_noise_float, mx_worley_noise_float, atan, length, varying, clamp, pow, normalize, cross, abs, max, normalView, positionViewDirection } from 'three/tsl';

import { env, mobile, low, least } from './env.js';
import { noiseTex } from './lite.js';

const LIT = least ? 0 : low ? 1 : 6; // every lamp is paid for by every pixel
const MAX = least ? 640 : low ? 1024 : mobile ? 2048 : 6144, SPK = least ? 768 : low ? 1280 : mobile ? 3072 : 16384, DEC = mobile ? 14 : 28, LESS = mobile ? .6 : 1;
// Particles live on the GPU: a spawn writes one slot of a ring buffer, and the vertex shader works out where that
// particle is now from its birth time, velocity, drag and the wind. The CPU never touches it again.
// The sheet holds eight animations (tools/build_flipbooks.py). Each particle picks among the ones that suit it, mirrored or not, at its own pace.
// LICK is a tongue of fire that grows out of a point in a direction (o.dir, else the way it flies).
export const T = { BURST: 0, FLAME: 1, SMOKE: 2, GLOW: 3, DUST: 4, LICK: 5, WISP: 6, MAGIC: 7 };
const R = (a, b) => a + Math.random() * (b - a);
const ramp = (h) => mix(mix(vec3(.5, .018, .002), vec3(1, .13, .012), smoothstep(.06, .4, h)), mix(vec3(1, .34, .04), vec3(1, .74, .3), smoothstep(.66, 1, h)), smoothstep(.36, .78, h));
// flat cards show one face only: without forceSinglePass three draws every one of them twice, back and front
const premul = (m) => { m.side = THREE.DoubleSide; m.forceSinglePass = true; m.transparent = true; m.depthWrite = false; m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.OneFactor; m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor; m.toneMapped = false; m.fog = false; return m; };
// NormalBlending with premultipliedAlpha would divide; the materials below output premultiplied rgb themselves.

// A phone has no time to work noise out for every pixel of a flame: it reads a small picture of noise instead (about -.5 to .5, like the real one)
const grain = (x, y, k = 1.5) => texture(noiseTex(), vec2(x, y)).g.sub(.5).mul(k);
// flames are round: eight corners instead of four leave out the empty corners, a sixth of what has to be painted
const round8 = () => { const g = new THREE.BufferGeometry(), c = .2929, v = [[c, 0], [1 - c, 0], [1, c], [1, 1 - c], [1 - c, 1], [c, 1], [0, 1 - c], [0, c]]; g.setAttribute('position', new THREE.Float32BufferAttribute(v.flatMap(([x, y]) => [x - .5, y - .5, 0]), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(v.flat(), 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(v.flatMap(() => [0, 0, 1]), 3)); g.setIndex([1, 2, 3, 4, 5, 6, 7].slice(0, 6).flatMap((i) => [0, i, i + 1])); return g; };

export class Fx {
  constructor(scene, atlas) {
    this.scene = scene; atlas.colorSpace = THREE.NoColorSpace; atlas.generateMipmaps = false; atlas.minFilter = THREE.LinearFilter;
    this.jobs = []; this.time = 0; this.load = 0; this.uT = uniform(0); this.onBurn = () => {};
    this._sprites(atlas); this._sparks(); this._bolts(); this._decals(); this._rings(); this._lights();
  }
  _inst(n, base, attrs) {
    const g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('uv', base.attributes.uv); g.setAttribute('normal', base.attributes.normal);
    const o = {}; for (const a of attrs) { const b = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(a, b); o[a] = b; } g.instanceCount = 1; return [g, o];
  }
  _ring(n, names, base = new THREE.PlaneGeometry(1, 1)) { const [g, a] = this._inst(n, base, names); g.instanceCount = n; const l = Object.values(a); l[0].array.fill(-999); return { g, a, l, n, head: 0, from: 0, count: 0 }; }
  _slot(r) { const i = r.head; r.head = (r.head + 1) % r.n; r.count++; return i; }
  _flush(r) { if (!r.count) return; const c = Math.min(r.count, r.n), a = Math.min(c, r.n - r.from); for (const b of r.l) { b.addUpdateRange(r.from * 4, a * 4); if (c > a) b.addUpdateRange(0, (c - a) * 4); b.needsUpdate = true; } r.from = r.head; r.count = 0; }
  _sprites(atlas) { this.P = this._ring(MAX, ['iPos', 'iVel', 'iDat', 'iSiz', 'iCol'], round8()); this._spriteMesh(atlas, true, 10); this._spriteMesh(atlas, false, 10.5); } // smoke first, fire over it: no sorting needed
  _spriteMesh(atlas, smoke, order) {
    const g = this.P.g, iPos = attribute('iPos', 'vec4'), iVel = attribute('iVel', 'vec4'), iDa = attribute('iDat', 'vec4'), iSiz = attribute('iSiz', 'vec4'), iCol = attribute('iCol', 'vec4');
    const m = premul(new THREE.MeshBasicNodeMaterial()), t0 = max(this.uT.sub(iPos.w), 0), kk = t0.div(iVel.w), dr = iSiz.z, ty0 = iDa.x, isSm = ty0.equal(2).or(ty0.equal(4)).or(ty0.equal(6)), lick = ty0.equal(5), one = fract(iDa.w.mul(7.31)), row = ty0.equal(0).select(one.lessThan(.55).select(float(0), float(1)), ty0.equal(1).select(one.lessThan(.6).select(float(2), float(3)), ty0.equal(2).select(one.lessThan(.65).select(float(5), float(6)), ty0.equal(4).select(float(5), ty0.equal(5).select(float(4), ty0.sub(0)))))), live = kk.lessThan(1).and(smoke ? isSm : isSm.not()).select(float(1), float(0));
    const wnd = vec3(env.wind.x, 0, env.wind.y).mul(t0.mul(t0)).mul(isSm.select(float(.55), float(.9))), curl = vec3(sin(iPos.y.mul(2.1).add(t0.mul(3.1)).add(iDa.w.mul(40))), 0, cos(iPos.y.mul(1.7).add(t0.mul(2.7)).add(iDa.w.mul(31)))).mul(t0).mul(.22);
    const wp = iPos.xyz.add(iVel.xyz.mul(float(1).sub(dr.negate().mul(t0).exp()).div(dr))).add(wnd).add(curl).add(vec3(0, iSiz.w.mul(t0).mul(t0).mul(.5), 0)), size = mix(iSiz.x, iSiz.y, float(1).sub(kk.oneMinus().mul(kk.oneMinus()))).mul(live), aim = cameraViewMatrix.mul(vec4(sin(iDa.y).mul(cos(iDa.z)), sin(iDa.z), cos(iDa.y).mul(cos(iDa.z)), 0)).xy, ro = lick.select(atan(aim.x.negate(), aim.y.add(.0001)), iDa.y.add(iDa.z.mul(t0))), iDat = vec4(clamp(kk, 0, 1), iDa.x, row, iDa.w);
    const c = cos(ro), s = sin(ro), q = positionGeometry.xy.add(vec2(0, lick.select(float(.42), float(0)))).mul(vec2(size, size.mul(lick.select(length(aim).mul(.75).add(.5), float(1))))), vp = cameraViewMatrix.mul(vec4(wp, 1)).add(vec4(q.x.mul(c).sub(q.y.mul(s)), q.x.mul(s).add(q.y.mul(c)), 0, 0));
    m.vertexNode = cameraProjectionMatrix.mul(vp);
    const upV = cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xy, low = varying(wp.y.add(upV.dot(vec2(q.x.mul(c).sub(q.y.mul(s)), q.x.mul(s).add(q.y.mul(c)))))), rest = smoothstep(.02, ty0.equal(1).or(lick).select(float(.12), float(.55)), low); // thins out where it meets the ground, so there is no cut line
    const d = varying(iDat), k = varying(iCol), vz = varying(vp.z), ty = floor(d.y.add(.5)); // whole numbers again: across a triangle 5 can arrive as 4.9999
    const cell = (f) => { const i = mod(floor(f), 16), u = clamp(uv(), .01, .99), x = fract(d.w.mul(13.7)).greaterThan(.5).select(u.x.oneMinus(), u.x); return texture(atlas, vec2(i.add(x).div(16), float(1).sub(floor(d.z.add(.5)).add(u.y.oneMinus()).div(8)))); };
    const fr = ty.equal(1).select(time.mul(d.w.mul(9).add(14)).add(d.w.mul(64)), d.x.mul(14.98)), t = mix(cell(fr), cell(fr.add(1)), fract(fr));   // cross-faded flipbook
    const r = length(uv().sub(.5)).mul(2), fire = ty.lessThan(1.5).or(ty.equal(5)), glow = ty.equal(3), magic = ty.equal(7), wear = d.x.mul(.42);
    const fade = smoothstep(1, .72, d.x).mul(smoothstep(0, .05, d.x));
    const heat = clamp(t.r.mul(ty.lessThan(.5).select(float(1.15), float(.72))), 0, 1), dens = smoothstep(wear, wear.add(.45), t.g), tone = mix(vec3(1.12, .84, .7), vec3(.95, 1.1, 1.1), fract(d.w.mul(3.7))); // smoke is eaten away from its thin edges instead of just fading
    const rgbFire = ramp(heat).mul(pow(heat, 1.25)).mul(k.rgb).mul(tone).mul(fade);
    const smokeA = dens.mul(k.a).mul(ty.lessThan(.5).select(smoothstep(1, .35, d.x), float(.1))), body = heat.mul(ty.lessThan(.5).select(float(.35), float(.75))).mul(fade); // overlapping flames cover each other instead of adding up to white
    const soft = (mobile ? float(1) : clamp(this._soft(vz).mul(1.6), 0, 1)).mul(smoothstep(.7, 3, vz.negate())).mul(rest); // also clear smoke right at the lens
    const gl = pow(clamp(r.oneMinus(), 0, 1), 2.2);
    const dustA = dens.mul(k.a).mul(smoothstep(1, .2, d.x)).mul(smoothstep(0, .08, d.x));
    const rgb = smoke ? k.rgb.mul(dustA).mul(t.b.mul(1.35).add(.5)) : fire.select(rgbFire.add(vec3(.035, .026, .022).mul(smokeA)), glow.select(k.rgb.mul(gl).mul(fade), magic.select(k.rgb.mul(pow(t.r, 1.4)).mul(fade).mul(1.6), vec3(0))));
    const al = smoke ? dustA : fire.select(max(smokeA, body), float(0));
    m.colorNode = vec4(rgb.mul(soft), al.mul(soft));
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; this.scene.add(o);
  }
  _soft(vz) { // fades billboards where they meet the scene
    this.dn ||= texture(new THREE.DepthTexture(1, 1)); this.softOn ||= uniform(0);
    return mix(float(1), vz.sub(perspectiveDepthToViewZ(this.dn.sample(screenUV).r, cameraNear, cameraFar)), this.softOn);
  }
  _sparks() {
    const r = this.S = this._ring(SPK, ['iPos', 'iVel', 'iDat']), p = attribute('iPos', 'vec4'), v = attribute('iVel', 'vec4'), d = attribute('iDat', 'vec4'), m = premul(new THREE.MeshBasicNodeMaterial()); // iDat: size, brightness, gravity, drag
    const t = max(this.uT.sub(p.w), 0), k = clamp(t.div(v.w), 0, 1), live = t.lessThan(v.w).select(float(1), float(0)), dr = max(d.w, .05), e = dr.negate().mul(t).exp(), sd = p.x.mul(13).add(p.z.mul(7)).add(v.x.mul(5));
    const swirl = vec3(sin(t.mul(4.3).add(sd)), sin(t.mul(3.1).add(sd.mul(1.7))).mul(.6), cos(t.mul(3.7).add(sd))).mul(t).mul(.34), w0 = p.xyz.add(v.xyz.mul(float(1).sub(e).div(dr))).add(swirl).add(vec3(env.wind.x, 0, env.wind.y).mul(t.mul(t)).mul(.7)).sub(vec3(0, d.z.mul(t).mul(t).mul(.5), 0));
    const y = w0.y.sub(.03), hop = clamp(abs(y).mul(.18), 0, .45).mul(abs(cos(t.mul(7).add(sd)))), w = vec3(w0.x, y.lessThan(0).select(hop, y).add(.03), w0.z), cv = cameraViewMatrix.mul(vec4(v.xyz.mul(e).sub(vec3(0, y.lessThan(0).select(float(0), d.z.mul(t)), 0)), 0)).xyz;
    const cp = cameraViewMatrix.mul(vec4(w, 1)), dir = normalize(cv.xy.add(vec2(.0001))), si = vec2(dir.y.negate(), dir.x), sz = d.x.mul(live), len = sz.mul(1.4).add(length(cv.xy).mul(.035).mul(live)), off = dir.mul(positionGeometry.y.mul(len)).add(si.mul(positionGeometry.x.mul(sz.mul(.62))));
    m.vertexNode = cameraProjectionMatrix.mul(cp.add(vec4(off, 0, 0))); const h = k.oneMinus(), fl = sin(t.mul(sd.mod(5).add(23)).add(sd.mul(3))).mul(.35).add(.75), c = varying(vec4(d.y.lessThan(0).select(vec3(h.mul(.5).add(.2), h.mul(.5).add(.3), 1), vec3(1, h.mul(h).mul(.6).add(.1), h.pow(3).mul(.4).add(.015))), abs(d.y).mul(h).mul(fl))); // o.k below zero: a blue electric spark
    // // white hot, then orange, then a dying red, flickering
    const q = uv().sub(.5).mul(2), a = clamp(float(1).sub(length(vec2(q.x, q.y.mul(.95)))), 0, 1); m.colorNode = vec4(c.rgb.mul(a).mul(c.a), 0);
    const o = new THREE.Mesh(r.g, m); o.frustumCulled = false; o.renderOrder = 11; this.scene.add(o);
  }
  // Lightning: a jagged path from one point to another, split into short glowing strips that always face the camera
  _bolts() {
    const r = this.Z = this._ring(low ? 160 : mobile ? 384 : 1024, ['iA', 'iB', 'iC']), a = attribute('iA', 'vec4'), b = attribute('iB', 'vec4'), k = attribute('iC', 'vec4'), m = premul(new THREE.MeshBasicNodeMaterial()), t = this.uT.sub(a.w), q = clamp(t.div(b.w), 0, 1), live = t.greaterThanEqual(0).and(t.lessThan(b.w)).select(float(1), float(0));
    const A = cameraViewMatrix.mul(vec4(a.xyz, 1)), B = cameraViewMatrix.mul(vec4(b.xyz, 1)), d = normalize(B.xy.sub(A.xy).add(vec2(.00001))), w = k.x.mul(live), y = positionGeometry.y, off = d.mul(y.mul(w).mul(.5)).add(vec2(d.y.negate(), d.x).mul(positionGeometry.x.mul(w))); m.vertexNode = cameraProjectionMatrix.mul(mix(A, B, y.add(.5)).add(vec4(off, 0, 0)));
    const lit = varying(q.oneMinus().pow(1.4).mul(fract(t.mul(27).add(a.w.mul(9))).lessThan(.62).select(float(1), float(.35)))), c = varying(k.yzw), x = abs(uv().x.sub(.5)).mul(2), core = smoothstep(.17, .03, x), halo = clamp(x.oneMinus(), 0, 1).pow(3).mul(.55); m.colorNode = vec4(c.mul(halo).add(vec3(2.2, 2.4, 3).mul(core)).mul(lit), 0);
    const o = new THREE.Mesh(r.g, m); o.frustumCulled = false; o.renderOrder = 12; this.scene.add(o);
  }
  bolt(a, b, o = {}) {
    const r = this.Z, c = o.c || [.7, 1, 3.2], n = o.n || 16, w = o.w ?? .5, len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), J = (o.rough ?? .09) * len, P = [a, b]; for (let s = 1, j = J; s < n; s *= 2, j *= .54) for (let i = P.length - 1; i > 0; i--) { const u = P[i - 1], v = P[i]; P.splice(i, 0, [(u[0] + v[0]) / 2 + R(-j, j), (u[1] + v[1]) / 2 + R(-j, j) * (o.flat ? .25 : .5), (u[2] + v[2]) / 2 + R(-j, j)]); }
    const at = this.time + (o.at || 0); for (let i = 0; i < P.length - 1; i++) { const s = this._slot(r), u = P[i], v = P[i + 1], th = w * (1 - (o.taper ?? .3) * i / P.length); r.a.iA.setXYZW(s, u[0], u[1], u[2], at); r.a.iB.setXYZW(s, v[0], v[1], v[2], o.life || .22); r.a.iC.setXYZW(s, th, c[0], c[1], c[2]); if (o.fork && i > 1 && i < P.length - 3 && Math.random() < o.fork) { const l = len * R(.12, .28); this.bolt(u, [u[0] + R(-1, 1) * l, u[1] + (v[1] - u[1] < 0 ? -1 : 1) * l * R(.4, 1), u[2] + R(-1, 1) * l], { n: 8, w: w * .5, c, life: (o.life || .22) * .8, taper: .9, at: o.at, rough: .14 }); } }
  }
  // struck by lightning: three strokes down the same way, arcs crawling over the ground, blue sparks, a scorched ring
  thunderbolt(x, z, k = 1) {
    const top = [x + R(-3, 3), 17, z + R(-3, 3)]; for (const [at, w, life] of [[0, .85, .2], [.08, .5, .13], [.16, .7, .3]]) this.bolt(top, [x, .05, z], { at, w: w * k, life, n: 32, fork: at === .08 ? .05 : .22, rough: .055 });
    for (let i = 0; i < (mobile ? 6 : 10); i++) { const a = i / 6 * 6.283 + R(-.4, .4), l = R(1.1, 2.7) * k; this.bolt([x, .1, z], [x + Math.cos(a) * l, .1, z + Math.sin(a) * l], { at: R(0, .22), w: .2, life: R(.12, .26), n: 8, rough: .13, flat: 1, taper: .8 }); }
    this.sprite(T.GLOW, x, .5, z, { s0: 7 * k, s1: 2, life: .3, c: [.55, .8, 2.2] }); this.sprite(T.GLOW, x, .4, z, { s0: 2.6 * k, s1: .5, life: .16, c: [3, 3.4, 5] }); for (let i = 0; i < 2; i++) this.sprite(T.MAGIC, x, .6, z, { s0: 1.1 * k, s1: 3.6 * k, life: .4 + i * .16, vr: 6 - i * 11, c: [.6, .95, 2.4] }); for (let i = 0; i < 4 * LESS; i++) this.sprite(T.WISP, x + R(-.5, .5), .4, z + R(-.5, .5), { vy: R(.7, 1.6), s0: .8, s1: 2.4, life: R(.8, 1.5), a: .35, c: [.2, .24, .36] });
    this.sparks({ x, y: .25, z }, 46 * k, 8, { up: 3.5, k: -11, size: .035 }); this.flash({ x, y: 2.4, z }, 95 * k, .32, 0x9fc0ff); this.decal(x, z, 2.1 * k, 1.8); this.ring({ x, y: .05, z }, 2.3 * k, .3, .5);
  }
  _decals() { // scorch marks with cooling lava cracks
    const base = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), [g, a] = this._inst(DEC, base, ['iPos', 'iDat']); this.dg = g; this.da = a; this.di = 0; g.instanceCount = DEC;
    const p = attribute('iPos', 'vec4'), d = attribute('iDat', 'vec4'), m = premul(new THREE.MeshBasicNodeMaterial());
    const age_ = this.uT.sub(d.x), gone = d.w.mul(2.6).add(6); m.positionNode = positionGeometry.mul(age_.lessThan(gone).select(p.w, float(0))).add(p.xyz); // burnt out: nothing left to paint
    const v = varying(d), u = uv().sub(.5).mul(2), r = length(u), age = this.uT, t = age.sub(v.x), w = u.mul(v.z).add(v.y.mul(17));
    const n = mobile ? grain(w.x.mul(.09).add(v.y), w.y.mul(.09), .7) : mx_fractal_noise_float(vec3(w, v.y), 3).mul(.35), body = smoothstep(1, .35, r.add(n));
    const hot = smoothstep(v.w, 0, t); let vein;
    if (mobile) vein = smoothstep(.05, .0, abs(texture(noiseTex(), w.mul(.075).add(n.mul(.05))).r.sub(.5))).mul(smoothstep(.95, .1, r.add(n))); // cracks run where the noise crosses its middle
    else {
      const cell = mx_worley_noise_float(vec3(w.mul(1.5).add(n), 3)), cell2 = mx_worley_noise_float(vec3(w.mul(1.5).add(vec2(.09, .05)).add(n), 3));
      const crack = smoothstep(.05, .0, abs(cell.sub(cell2))).mul(smoothstep(.4, .7, cell)).mul(body);
      vein = crack.add(smoothstep(.75, 1.1, mx_noise_float(vec3(w.mul(2.6), 5)).add(.35)).mul(.12)).mul(smoothstep(.95, .1, r.add(n)));
    }
    const life = smoothstep(v.w.mul(2.6).add(6), v.w.mul(2.2), t).mul(smoothstep(0, .05, t));
    m.colorNode = vec4(ramp(hot.mul(vein).mul(.62)).mul(vein).mul(hot).mul(2.1).mul(life), body.mul(.86).mul(life));
    m.polygonOffset = true; m.polygonOffsetFactor = -4; m.polygonOffsetUnits = -4;
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 2; this.scene.add(o); for (let i = 0; i < DEC; i++) a.iPos.setXYZW(i, 0, -50, 0, .01);
  }
  decal(x, z, size, hot = 3, y = .03) { const i = this.di++ % DEC; this.da.iPos.setXYZW(i, x, y + (i % 7) * .002, z, size); this.da.iDat.setXYZW(i, this.time, Math.random() * 9, size * .55, hot); this.da.iPos.needsUpdate = this.da.iDat.needsUpdate = true; this.onBurn(x, z, size); }
  _rings() {
    this.rings = []; const rim = (a, b) => smoothstep(a, b, abs(normalView.dot(positionViewDirection))), obj = (k) => uniform(0).onObjectUpdate(({ object }) => object.userData[k] ?? 0);
    const m = premul(new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide })), a = obj('a'), u = uv(), n = mobile ? grain(u.x.mul(2), u.y.mul(.2).sub(a.mul(.4)), 1.6) : mx_noise_float(vec3(u.x.mul(26), u.y.mul(3).sub(a.mul(4)), a.mul(3)));
    const s = smoothstep(0, .25, u.y).mul(smoothstep(1, .15, u.y.add(n.mul(.45)))).mul(a.oneMinus()).mul(rim(.0, .45)); m.colorNode = vec4(ramp(s.mul(.8)).mul(s.pow(1.4)).mul(1.5), s.mul(.25));
    const g = new THREE.CylinderGeometry(1.12, 1, 1, 72, 6, true).translate(0, .5, 0);
    for (let i = 0; i < 6; i++) { const o = new THREE.Mesh(g, m); o.visible = false; o.frustumCulled = false; o.renderOrder = 9; o.userData.a = 1; this.scene.add(o); this.rings.push(o); }
    // spiralling fire column for the ultimate
    const tm = premul(new THREE.MeshBasicNodeMaterial()), k = obj('k'), sp = u.x.mul(3).add(u.y.mul(2.2)).sub(time.mul(1.5));
    const wrapped = vec3(cos(sp.mul(6.2832 / 3)), sin(sp.mul(6.2832 / 3)), u.y.mul(3).sub(time.mul(2.4))), f = mobile ? grain(sp.div(3), u.y.mul(.55).sub(time.mul(.42)), 1.1).add(grain(sp.div(1.5), u.y.mul(1.2).sub(time.mul(.75)), .6)).add(.5) : mx_fractal_noise_float(wrapped.mul(1.6), 3).mul(.5).add(.5); if (mobile) tm.side = THREE.FrontSide; // half the layers
    const q = smoothstep(.42, .85, f.add(u.y.oneMinus().mul(.18))).mul(smoothstep(1, .6, u.y)).mul(smoothstep(0, .14, u.y)).mul(k).mul(rim(.08, .75)); tm.colorNode = vec4(ramp(q.mul(.72)).mul(q).mul(mobile ? .95 : .62), q.mul(.16));
    const tw = sin(positionLocal.y.mul(7).sub(time.mul(5))).mul(.09).mul(positionLocal.y); tm.positionNode = positionLocal.add(vec3(tw, 0, cos(positionLocal.y.mul(6).sub(time.mul(4))).mul(.09).mul(positionLocal.y)));
    this.columns = [1, .62].map((w) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(2.6 * w, .95 * w, 1, 56, 24, true).translate(0, .5, 0), tm); o.visible = false; o.frustumCulled = false; o.renderOrder = 8; o.userData.k = 0; this.scene.add(o); return o; });
  }
  ring(p, r, dur = .6, h = 1.1) { const o = this.rings.find((x) => !x.visible) || this.rings[0]; o.visible = true; o.position.copy(p); o.userData.a = 0; this.jobs.push({ t: 0, dur, f: (k) => { const e = 1 - (1 - k) ** 3; o.userData.a = k; o.scale.set(.3 + r * e, h * (1 - k * .6), .3 + r * e); }, end: () => { o.visible = false; } }); }
  _lights() { this.lights = []; for (let i = 0; i < (mobile ? 3 : 6); i++) { const l = new THREE.PointLight(0xff7a26, 0, 17, 1.9); l.position.y = -20; if (i < LIT) this.scene.add(l); this.lights.push({ l, hold: null }); } }
  flash(p, i = 90, dur = .5, c = 0xff7a26) { const s = this.lights.slice(0, low ? 1 : 3).sort((a, b) => a.l.intensity - b.l.intensity)[0]; const l = s.l; s.id = (s.id || 0) + 1; const id = s.id; l.color.setHex(c); l.position.copy(p); this.jobs.push({ t: 0, dur, f: (k) => { if (s.id === id) l.intensity = i * (1 - k) ** 2; }, end: () => { if (s.id === id) l.intensity = 0; } }); }
  take() { const s = this.lights.slice(3).find((x) => !x.hold); if (s) s.hold = 1; return s && s.l; }
  give(l) { const s = this.lights.find((x) => x.l === l); if (s) { s.hold = null; l.intensity = 0; } }
  sprite(type, x, y, z, o = {}) {
    const r = this.P, i = this._slot(r), a = r.a, c = o.c || (type < 2 ? [3, 3, 3] : [1, 1, 1]), s0 = o.s0 ?? 1; if (type === T.LICK) { const d = o.dir || [o.vx || 0, o.vy || 0, o.vz || 0], l = Math.hypot(...d) || 1; o.rot = Math.atan2(d[0], d[2]); o.vr = Math.asin(Math.max(-1, Math.min(1, d[1] / l || 1))); }
    a.iPos.setXYZW(i, x, y, z, this.time); a.iVel.setXYZW(i, o.vx || 0, o.vy || 0, o.vz || 0, o.life || 1); a.iDat.setXYZW(i, type, o.rot ?? (type === 1 ? R(-.15, .15) : R(0, 6.28)), o.vr ?? 0, Math.random()); a.iSiz.setXYZW(i, s0, o.s1 ?? s0, Math.max(.05, o.drag ?? 1.5), o.buoy || 0); a.iCol.setXYZW(i, c[0], c[1], c[2], o.a ?? .8);
  }
  spark(x, y, z, vx, vy, vz, o = {}) { const r = this.S, i = this._slot(r), a = r.a; a.iPos.setXYZW(i, x, y, z, this.time); a.iVel.setXYZW(i, vx, vy, vz, o.life || R(.5, 1.3)); a.iDat.setXYZW(i, o.size || R(.02, .055), o.k || 9, o.g ?? 9, o.drag ?? .8); }
  clear() { for (const r of [this.P, this.S, this.Z]) { r.l[0].array.fill(-999); r.head = r.from = 0; r.count = r.n; } this.jobs.length = 0; }
  sparks(p, n, sp, o = {}) { if (mobile) n *= .45; for (let i = 0; i < n; i++) { const a = R(0, 6.283), e = R(-.2, 1), c = Math.sqrt(1 - Math.min(1, e * e)), v = sp * R(.35, 1); this.spark(p.x, p.y, p.z, Math.cos(a) * c * v, e * v + (o.up || 0), Math.sin(a) * c * v, o); } }
  // One blast is shown whole. When they rain down, a phone would be painting the same pixel thirty times over, so each new one brings less: behind the others it is not missed
  explode(p, k = 1) {
    const q = mobile ? Math.max(.34, Math.min(1, 1.25 - this.load * .13)) : 1, L = LESS * q, wide = mobile ? Math.min(k, 1.05) : k; this.load += k * k;
    for (let i = 0; i < (5.5 * k + 2.5) * L; i++) { const a = R(0, 6.28), v = R(.4, 2.6) * k; this.sprite(T.BURST, p.x + Math.cos(a) * .2 * k, p.y + R(-.1, .5) * k, p.z + Math.sin(a) * .2 * k, { vx: Math.cos(a) * v, vy: R(.4, 2.4) * k, vz: Math.sin(a) * v, s0: 2 * wide, s1: R(2.9, 4.4) * wide, life: R(.5, .95) * (.8 + k * .25), a: .8, c: [1.5, 1.4, 1.3], vr: R(-.5, .5) }); }
    for (let i = 0; i < 3 * k * L; i++) this.sprite(T.SMOKE, p.x + R(-.5, .5) * k, p.y + R(.2, .8) * k, p.z + R(-.5, .5) * k, { vx: R(-.5, .5), vy: R(.7, 1.6), vz: R(-.5, .5), s0: 1.4 * wide, s1: R(3, 4.6) * wide * (mobile ? .85 : 1), life: R(1, 1.8) * (mobile ? .75 : 1), a: .15, c: [.05, .04, .04], drag: .5 });
    for (let i = 0; i < (6 + 5 * k) * L; i++) { const a = R(0, 6.28), u = R(.15, .9), v = R(2.5, 5) * k; this.sprite(T.LICK, p.x, p.y, p.z, { vx: Math.cos(a) * v, vy: u * v, vz: Math.sin(a) * v, s0: R(1.2, 2) * k, s1: R(1.6, 2.8) * k, life: R(.25, .5), drag: 3, c: [1.25, 1.1, 1] }); } // tongues thrown outwards
    this.sprite(T.GLOW, p.x, p.y + .2, p.z, { s0: 4.2 * k, s1: 2.4 * k, life: .16, c: [.6, .23, .06] }); this.sparks(p, (90 * k + 30) * q, 8 * Math.sqrt(k), { up: 2 }); this.flash({ x: p.x, y: p.y + 1.2, z: p.z }, 32 * Math.sqrt(k), .5);
  }
  dust(p, r, n = 8) { n *= LESS; for (let i = 0; i < n; i++) { const a = R(0, 6.28), d = R(.2, 1) * r; this.sprite(T.DUST, p.x + Math.cos(a) * d, p.y + R(.2, .9), p.z + Math.sin(a) * d, { vx: Math.cos(a) * R(.4, 1.6), vy: R(.2, .9), vz: Math.sin(a) * R(.4, 1.6), s0: r * .8 + .7, s1: r * 1.5 + R(1.2, 2.4), life: R(.9, 1.9), a: .22, c: [.27, .19, .15], drag: .9 }); } }
  after(t, fn) { this.jobs.push({ t: 0, dur: t, f: () => {}, end: fn }); }
  tween(dur, f, end) { this.jobs.push({ t: 0, dur, f, end: end || (() => {}) }); }
  update(dt) {
    this.time += dt; this.uT.value = this.time; this.load *= Math.exp(-dt * 1.2);
    for (let i = this.jobs.length - 1; i >= 0; i--) { const j = this.jobs[i]; j.t += dt; if (j.t >= j.dur) { this.jobs.splice(i, 1); j.f(1); j.end(); } else j.f(j.t / j.dur); }
    this._flush(this.P); this._flush(this.S); this._flush(this.Z);
  }
}
export const fireballMaterial = () => { const m = new THREE.MeshBasicNodeMaterial(); const n = mx_fractal_noise_float(positionLocal.mul(3.4).sub(vec3(0, 0, time.mul(5))), 3); m.positionNode = positionLocal.add(normalLocal.mul(n.mul(.32))); const h = clamp(n.mul(.75).add(.55), 0, 1); const h_ = mobile ? varying(h) : h; m.colorNode = ramp(h_).mul(h_.mul(7).add(1)); m.toneMapped = false; m.fog = false; return m; };
