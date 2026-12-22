import * as THREE from 'three/webgpu';
import { attribute, uniform, texture, vec2, vec3, vec4, float, mix, smoothstep, cameraProjectionMatrix, cameraViewMatrix, positionGeometry, positionLocal, normalLocal, uv, time, sin, cos, floor, fract, mod, screenUV, perspectiveDepthToViewZ, cameraNear, cameraFar, positionView, mx_noise_float, mx_fractal_noise_float, mx_worley_noise_float, atan, length, varying, clamp, pow, normalize, cross, abs, max, normalView, positionViewDirection } from 'three/tsl';

import { env, mobile } from './env.js';

const MAX = mobile ? 2048 : 6144, SPK = mobile ? 3072 : 16384, DEC = mobile ? 14 : 28, LESS = mobile ? .6 : 1;
// Particles live on the GPU: a spawn writes one slot of a ring buffer, and the vertex shader works out where that
// particle is now from its birth time, velocity, drag and the wind. The CPU never touches it again.
export const T = { BURST: 0, FLAME: 1, SMOKE: 2, GLOW: 3, DUST: 4 };
const R = (a, b) => a + Math.random() * (b - a);
const ramp = (h) => mix(mix(vec3(.5, .018, .002), vec3(1, .13, .012), smoothstep(.06, .4, h)), mix(vec3(1, .34, .04), vec3(1, .74, .3), smoothstep(.66, 1, h)), smoothstep(.36, .78, h));
const premul = (m) => { m.transparent = true; m.depthWrite = false; m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.OneFactor; m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor; m.toneMapped = false; m.fog = false; return m; };
// NormalBlending with premultipliedAlpha would divide; the materials below output premultiplied rgb themselves.

export class Fx {
  constructor(scene, atlas) {
    this.scene = scene; atlas.colorSpace = THREE.NoColorSpace; atlas.generateMipmaps = false; atlas.minFilter = THREE.LinearFilter;
    this.jobs = []; this.time = 0; this.uT = uniform(0); this.onBurn = () => {};
    this._sprites(atlas); this._sparks(); this._decals(); this._rings(); this._lights();
  }
  _inst(n, base, attrs) {
    const g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('uv', base.attributes.uv); g.setAttribute('normal', base.attributes.normal);
    const o = {}; for (const a of attrs) { const b = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(a, b); o[a] = b; } g.instanceCount = 1; return [g, o];
  }
  _ring(n, names) { const [g, a] = this._inst(n, new THREE.PlaneGeometry(1, 1), names); g.instanceCount = n; const l = Object.values(a); l[0].array.fill(-999); return { g, a, l, n, head: 0, from: 0, count: 0 }; }
  _slot(r) { const i = r.head; r.head = (r.head + 1) % r.n; r.count++; return i; }
  _flush(r) { if (!r.count) return; const c = Math.min(r.count, r.n), a = Math.min(c, r.n - r.from); for (const b of r.l) { b.addUpdateRange(r.from * 4, a * 4); if (c > a) b.addUpdateRange(0, (c - a) * 4); b.needsUpdate = true; } r.from = r.head; r.count = 0; }
  _sprites(atlas) { this.P = this._ring(MAX, ['iPos', 'iVel', 'iDat', 'iSiz', 'iCol']); this._spriteMesh(atlas, true, 10); this._spriteMesh(atlas, false, 10.5); } // smoke first, fire over it: no sorting needed
  _spriteMesh(atlas, smoke, order) {
    const g = this.P.g, iPos = attribute('iPos', 'vec4'), iVel = attribute('iVel', 'vec4'), iDa = attribute('iDat', 'vec4'), iSiz = attribute('iSiz', 'vec4'), iCol = attribute('iCol', 'vec4');
    const m = premul(new THREE.MeshBasicNodeMaterial()), t0 = max(this.uT.sub(iPos.w), 0), kk = t0.div(iVel.w), dr = iSiz.z, isSm = iDa.x.equal(2).or(iDa.x.equal(4)), live = kk.lessThan(1).and(smoke ? isSm : isSm.not()).select(float(1), float(0));
    const wnd = vec3(env.wind.x, 0, env.wind.y).mul(t0.mul(t0)).mul(isSm.select(float(.55), float(.9))), curl = vec3(sin(iPos.y.mul(2.1).add(t0.mul(3.1)).add(iDa.w.mul(40))), 0, cos(iPos.y.mul(1.7).add(t0.mul(2.7)).add(iDa.w.mul(31)))).mul(t0).mul(.22);
    const wp = iPos.xyz.add(iVel.xyz.mul(float(1).sub(dr.negate().mul(t0).exp()).div(dr))).add(wnd).add(curl).add(vec3(0, iSiz.w.mul(t0).mul(t0).mul(.5), 0)), size = mix(iSiz.x, iSiz.y, float(1).sub(kk.oneMinus().mul(kk.oneMinus()))).mul(live), ro = iDa.y.add(iDa.z.mul(t0)), iDat = vec4(clamp(kk, 0, 1), iDa.x, ro, iDa.w);
    const c = cos(ro), s = sin(ro), q = positionGeometry.xy.mul(size), vp = cameraViewMatrix.mul(vec4(wp, 1)).add(vec4(q.x.mul(c).sub(q.y.mul(s)), q.x.mul(s).add(q.y.mul(c)), 0, 0));
    m.vertexNode = cameraProjectionMatrix.mul(vp);
    const d = varying(iDat), k = varying(iCol), vz = varying(vp.z), ty = d.y;
    const cell = (f) => { const i = mod(floor(f), 64), side = ty.equal(1).select(float(.5), float(0)); const x = mod(i, 8), y = floor(i.div(8)); const u = clamp(uv(), .01, .99); return texture(atlas, vec2(x.add(u.x).div(16).add(side), float(1).sub(y.add(u.y.oneMinus()).div(8)))); };
    const fr = ty.equal(1).select(time.mul(24).add(d.w.mul(64)), d.x.mul(62)), t = mix(cell(fr), cell(fr.add(1)), fract(fr));   // cross-faded flipbook
    const r = length(uv().sub(.5)).mul(2), fire = ty.lessThan(1.5), glow = ty.equal(3);
    const fade = smoothstep(1, .72, d.x).mul(smoothstep(0, .05, d.x));
    const heat = clamp(t.r.mul(1.25), 0, 1), dens = t.g;
    const rgbFire = ramp(heat).mul(pow(heat, 1.25)).mul(k.rgb).mul(fade);
    const smokeA = dens.mul(k.a).mul(ty.equal(1).select(float(.12), smoothstep(1, .35, d.x)));
    const soft = (mobile ? float(1) : clamp(this._soft(vz).mul(1.6), 0, 1)).mul(smoothstep(.7, 3, vz.negate())); // also clear smoke right at the lens
    const gl = pow(clamp(r.oneMinus(), 0, 1), 2.2);
    const dustA = dens.mul(k.a).mul(smoothstep(1, .2, d.x)).mul(smoothstep(0, .08, d.x));
    const rgb = fire.select(rgbFire.add(vec3(.035, .026, .022).mul(smokeA)), glow.select(k.rgb.mul(gl).mul(fade), k.rgb.mul(dustA)));
    const al = fire.select(smokeA, glow.select(float(0), dustA));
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
    const cp = cameraViewMatrix.mul(vec4(w, 1)), dir = normalize(cv.xy.add(vec2(.0001))), si = vec2(dir.y.negate(), dir.x), sz = d.x.mul(live), len = sz.mul(1.4).add(length(cv.xy).mul(.035).mul(live)), off = dir.mul(positionGeometry.y.mul(len)).add(si.mul(positionGeometry.x.mul(sz)));
    m.vertexNode = cameraProjectionMatrix.mul(cp.add(vec4(off, 0, 0))); const h = k.oneMinus(), c = varying(vec4(1, h.mul(.35).add(.25), h.mul(.12).add(.04), d.y.mul(h)));
    const q = uv().sub(.5).mul(2), a = clamp(float(1).sub(length(vec2(q.x, q.y.mul(.95)))), 0, 1); m.colorNode = vec4(c.rgb.mul(a).mul(c.a), 0);
    const o = new THREE.Mesh(r.g, m); o.frustumCulled = false; o.renderOrder = 11; this.scene.add(o);
  }
  _decals() { // scorch marks with cooling lava cracks
    const base = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), [g, a] = this._inst(DEC, base, ['iPos', 'iDat']); this.dg = g; this.da = a; this.di = 0; g.instanceCount = DEC;
    const p = attribute('iPos', 'vec4'), d = attribute('iDat', 'vec4'), m = premul(new THREE.MeshBasicNodeMaterial());
    m.positionNode = positionGeometry.mul(p.w).add(p.xyz);
    const v = varying(d), u = uv().sub(.5).mul(2), r = length(u), age = this.uT, t = age.sub(v.x), w = u.mul(v.z).add(v.y.mul(17));
    const n = mx_fractal_noise_float(vec3(w, v.y), 3).mul(.35), body = smoothstep(1, .35, r.add(n));
    const cell = mx_worley_noise_float(vec3(w.mul(1.5).add(n), 3)), cell2 = mx_worley_noise_float(vec3(w.mul(1.5).add(vec2(.09, .05)).add(n), 3));
    const crack = smoothstep(.05, .0, abs(cell.sub(cell2))).mul(smoothstep(.4, .7, cell)).mul(body), hot = smoothstep(v.w, 0, t);
    const vein = crack.add(smoothstep(.75, 1.1, mx_noise_float(vec3(w.mul(2.6), 5)).add(.35)).mul(.12)).mul(smoothstep(.95, .1, r.add(n)));
    const life = smoothstep(v.w.mul(2.6).add(6), v.w.mul(2.2), t).mul(smoothstep(0, .05, t));
    m.colorNode = vec4(ramp(hot.mul(vein).mul(.62)).mul(vein).mul(hot).mul(2.1).mul(life), body.mul(.86).mul(life));
    m.polygonOffset = true; m.polygonOffsetFactor = -4; m.polygonOffsetUnits = -4;
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 2; this.scene.add(o); for (let i = 0; i < DEC; i++) a.iPos.setXYZW(i, 0, -50, 0, .01);
  }
  decal(x, z, size, hot = 3, y = .03) { const i = this.di++ % DEC; this.da.iPos.setXYZW(i, x, y + (i % 7) * .002, z, size); this.da.iDat.setXYZW(i, this.time, Math.random() * 9, size * .55, hot); this.da.iPos.needsUpdate = this.da.iDat.needsUpdate = true; this.onBurn(x, z, size); }
  _rings() {
    this.rings = []; const rim = (a, b) => smoothstep(a, b, abs(normalView.dot(positionViewDirection))), obj = (k) => uniform(0).onObjectUpdate(({ object }) => object.userData[k] ?? 0);
    const m = premul(new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide })), a = obj('a'), u = uv(), n = mx_noise_float(vec3(u.x.mul(26), u.y.mul(3).sub(a.mul(4)), a.mul(3)));
    const s = smoothstep(0, .25, u.y).mul(smoothstep(1, .15, u.y.add(n.mul(.45)))).mul(a.oneMinus()).mul(rim(.0, .45)); m.colorNode = vec4(ramp(s.mul(.8)).mul(s.pow(1.4)).mul(1.5), s.mul(.25));
    const g = new THREE.CylinderGeometry(1.12, 1, 1, 72, 6, true).translate(0, .5, 0);
    for (let i = 0; i < 6; i++) { const o = new THREE.Mesh(g, m); o.visible = false; o.frustumCulled = false; o.renderOrder = 9; o.userData.a = 1; this.scene.add(o); this.rings.push(o); }
    // spiralling fire column for the ultimate
    const tm = premul(new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide })), k = obj('k'), sp = u.x.mul(3).add(u.y.mul(2.2)).sub(time.mul(1.5));
    const wrapped = vec3(cos(sp.mul(6.2832 / 3)), sin(sp.mul(6.2832 / 3)), u.y.mul(3).sub(time.mul(2.4))), f = mx_fractal_noise_float(wrapped.mul(1.6), 3).mul(.5).add(.5);
    const q = smoothstep(.42, .85, f.add(u.y.oneMinus().mul(.18))).mul(smoothstep(1, .6, u.y)).mul(smoothstep(0, .14, u.y)).mul(k).mul(rim(.08, .75)); tm.colorNode = vec4(ramp(q.mul(.72)).mul(q).mul(.62), q.mul(.16));
    const tw = sin(positionLocal.y.mul(7).sub(time.mul(5))).mul(.09).mul(positionLocal.y); tm.positionNode = positionLocal.add(vec3(tw, 0, cos(positionLocal.y.mul(6).sub(time.mul(4))).mul(.09).mul(positionLocal.y)));
    this.columns = [1, .62].map((w) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(2.6 * w, .95 * w, 1, 56, 24, true).translate(0, .5, 0), tm); o.visible = false; o.frustumCulled = false; o.renderOrder = 8; o.userData.k = 0; this.scene.add(o); return o; });
  }
  ring(p, r, dur = .6, h = 1.1) { const o = this.rings.find((x) => !x.visible) || this.rings[0]; o.visible = true; o.position.copy(p); o.userData.a = 0; this.jobs.push({ t: 0, dur, f: (k) => { const e = 1 - (1 - k) ** 3; o.userData.a = k; o.scale.set(.3 + r * e, h * (1 - k * .6), .3 + r * e); }, end: () => { o.visible = false; } }); }
  _lights() { this.lights = []; for (let i = 0; i < (mobile ? 3 : 6); i++) { const l = new THREE.PointLight(0xff7a26, 0, 17, 1.9); l.position.y = -20; this.scene.add(l); this.lights.push({ l, hold: null }); } }
  flash(p, i = 90, dur = .5, c = 0xff7a26) { const s = this.lights.slice(0, 3).sort((a, b) => a.l.intensity - b.l.intensity)[0]; const l = s.l; s.id = (s.id || 0) + 1; const id = s.id; l.color.setHex(c); l.position.copy(p); this.jobs.push({ t: 0, dur, f: (k) => { if (s.id === id) l.intensity = i * (1 - k) ** 2; }, end: () => { if (s.id === id) l.intensity = 0; } }); }
  take() { const s = this.lights.slice(3).find((x) => !x.hold); if (s) s.hold = 1; return s && s.l; }
  give(l) { const s = this.lights.find((x) => x.l === l); if (s) { s.hold = null; l.intensity = 0; } }
  sprite(type, x, y, z, o = {}) {
    const r = this.P, i = this._slot(r), a = r.a, c = o.c || (type < 2 ? [3, 3, 3] : [1, 1, 1]), s0 = o.s0 ?? 1;
    a.iPos.setXYZW(i, x, y, z, this.time); a.iVel.setXYZW(i, o.vx || 0, o.vy || 0, o.vz || 0, o.life || 1); a.iDat.setXYZW(i, type, o.rot ?? (type === 1 ? R(-.15, .15) : R(0, 6.28)), o.vr ?? 0, Math.random()); a.iSiz.setXYZW(i, s0, o.s1 ?? s0, Math.max(.05, o.drag ?? 1.5), o.buoy || 0); a.iCol.setXYZW(i, c[0], c[1], c[2], o.a ?? .8);
  }
  spark(x, y, z, vx, vy, vz, o = {}) { const r = this.S, i = this._slot(r), a = r.a; a.iPos.setXYZW(i, x, y, z, this.time); a.iVel.setXYZW(i, vx, vy, vz, o.life || R(.5, 1.3)); a.iDat.setXYZW(i, o.size || R(.02, .055), o.k || 9, o.g ?? 9, o.drag ?? .8); }
  clear() { for (const r of [this.P, this.S]) { r.l[0].array.fill(-999); r.head = r.from = 0; r.count = r.n; } this.jobs.length = 0; }
  sparks(p, n, sp, o = {}) { if (mobile) n *= .45; for (let i = 0; i < n; i++) { const a = R(0, 6.283), e = R(-.2, 1), c = Math.sqrt(1 - Math.min(1, e * e)), v = sp * R(.35, 1); this.spark(p.x, p.y, p.z, Math.cos(a) * c * v, e * v + (o.up || 0), Math.sin(a) * c * v, o); } }
  explode(p, k = 1) {
    for (let i = 0; i < (7 * k + 3) * LESS; i++) { const a = R(0, 6.28), v = R(.4, 2.6) * k; this.sprite(T.BURST, p.x + Math.cos(a) * .2 * k, p.y + R(-.1, .5) * k, p.z + Math.sin(a) * .2 * k, { vx: Math.cos(a) * v, vy: R(.4, 2.4) * k, vz: Math.sin(a) * v, s0: 2 * k, s1: R(4, 6.2) * k, life: R(.7, 1.35) * (.8 + k * .25), a: .9, c: [1.5, 1.4, 1.3], vr: R(-.5, .5) }); }
    for (let i = 0; i < 5 * k * LESS; i++) this.sprite(T.SMOKE, p.x + R(-.5, .5) * k, p.y + R(.2, .8) * k, p.z + R(-.5, .5) * k, { vx: R(-.5, .5), vy: R(.7, 1.6), vz: R(-.5, .5), s0: 2 * k, s1: R(5, 8) * k, life: R(1.6, 3), a: .3, c: [.05, .04, .04], drag: .5 });
    this.sprite(T.GLOW, p.x, p.y + .2, p.z, { s0: 7 * k, s1: 3 * k, life: .22, c: [1.3, .5, .12] }); this.sparks(p, 90 * k + 30, 8 * Math.sqrt(k), { up: 2 }); this.flash({ x: p.x, y: p.y + 1.2, z: p.z }, 42 * Math.sqrt(k), .6);
  }
  dust(p, r, n = 8) { n *= LESS; for (let i = 0; i < n; i++) { const a = R(0, 6.28), d = R(.2, 1) * r; this.sprite(T.DUST, p.x + Math.cos(a) * d, p.y + R(.2, .9), p.z + Math.sin(a) * d, { vx: Math.cos(a) * R(.4, 1.6), vy: R(.2, .9), vz: Math.sin(a) * R(.4, 1.6), s0: r * .9 + 1, s1: r * 1.8 + R(2, 4), life: R(1.5, 3.2), a: .34, c: [.27, .19, .15], drag: .9 }); } }
  after(t, fn) { this.jobs.push({ t: 0, dur: t, f: () => {}, end: fn }); }
  tween(dur, f, end) { this.jobs.push({ t: 0, dur, f, end: end || (() => {}) }); }
  update(dt) {
    this.time += dt; this.uT.value = this.time;
    for (let i = this.jobs.length - 1; i >= 0; i--) { const j = this.jobs[i]; j.t += dt; if (j.t >= j.dur) { this.jobs.splice(i, 1); j.f(1); j.end(); } else j.f(j.t / j.dur); }
    this._flush(this.P); this._flush(this.S);
  }
}
export const fireballMaterial = () => { const m = new THREE.MeshBasicNodeMaterial(); const n = mx_fractal_noise_float(positionLocal.mul(3.4).sub(vec3(0, 0, time.mul(5))), 3); m.positionNode = positionLocal.add(normalLocal.mul(n.mul(.32))); const h = clamp(n.mul(.75).add(.55), 0, 1); m.colorNode = ramp(h).mul(h.mul(7).add(1)); m.toneMapped = false; m.fog = false; return m; };
