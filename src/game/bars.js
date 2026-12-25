// Floating health and mana bars, drawn as one instanced quad each, plus name tags.
import * as THREE from 'three/webgpu';
import { attribute, uniform, texture, vec2, vec3, vec4, float, mix, smoothstep, step, cameraProjectionMatrix, cameraViewMatrix, positionGeometry, uv, varying, abs, max, length, min } from 'three/tsl';
const CAP = 72, clear = (m) => { m.transparent = true; m.depthWrite = false; m.toneMapped = false; m.fog = false; return m; };
export class Bars {
  constructor(scene) {
    const b = new THREE.PlaneGeometry(1, 1), g = this.g = new THREE.InstancedBufferGeometry(); g.index = b.index; g.setAttribute('position', b.attributes.position); g.setAttribute('uv', b.attributes.uv); this.a = {}; for (const k of ['bPos', 'bVal']) { const q = this.a[k] = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, q); } g.instanceCount = 0;
    const P = attribute('bPos', 'vec4'), Q = attribute('bVal', 'vec4'), m = clear(new THREE.MeshBasicNodeMaterial()), two = Q.y.greaterThanEqual(0).select(float(1), float(0)), H = mix(float(.1), float(.135), two); // bVal: health, mana (-1 hides it), trailing health, alpha
    m.vertexNode = cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(P.xyz, 1)).add(vec4(positionGeometry.x.mul(P.w), positionGeometry.y.mul(H).mul(max(P.w, 1)), 0, 0)));
    const v = varying(Q), t = varying(two), asp = varying(P.w.div(H.mul(max(P.w, 1)))), u = uv(), p = vec2(u.x.sub(.5).mul(asp), u.y.sub(.5)), hx = asp.mul(.5), d = length(max(abs(p).sub(vec2(hx.sub(.22), .28)), 0)).sub(.22), shape = smoothstep(.03, -.03, d), inner = smoothstep(-.09, -.15, d);
    const fx = u.x.sub(.5).mul(1.05).add(.5), split = t.greaterThan(.5).select(step(.42, u.y), float(1)), gap = t.greaterThan(.5).select(smoothstep(.02, .05, abs(u.y.sub(.42))), float(1)), sheen = smoothstep(.3, 1, u.y).mul(.35).add(.8);
    const life = mix(vec3(.62, .015, .02), vec3(.72, .05, .012), t).mul(sheen), hp = mix(mix(vec3(.05, .025, .03), vec3(.75, .5, .3), step(fx, v.z)), life, step(fx, v.x)), mana = mix(vec3(.03, .035, .07), vec3(.02, .16, .78).mul(sheen), step(fx, v.y));
    m.colorNode = vec4(mix(vec3(.02, .012, .012), mix(mana, hp, split), inner.mul(gap)), shape.mul(v.w)); const o = this.o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 13; scene.add(o); this.n = 0;
  }
  begin() { this.n = 0; }
  add(x, y, z, w, hp, lag, mana = -1, alpha = 1) { if (this.n >= CAP) return; const i = this.n++; this.a.bPos.setXYZW(i, x, y, z, w); this.a.bVal.setXYZW(i, hp, mana, lag, alpha); }
  end() { this.g.instanceCount = this.n; this.o.visible = this.n > 0; if (this.n) for (const k in this.a) this.a[k].needsUpdate = true; }
}
export function nameTag(scene, text, h = .3) {
  const c = document.createElement('canvas'); c.width = 768; c.height = 160; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const draw = () => { const x = c.getContext('2d'); x.clearRect(0, 0, 768, 160); x.font = '400 104px Rakkas, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.shadowColor = '#b48cff'; x.shadowBlur = 26; x.strokeStyle = '#1a0e2c'; x.lineWidth = 14; x.strokeText(text, 384, 84); x.shadowBlur = 0; x.fillStyle = '#f7eeff'; x.fillText(text, 384, 84); t.needsUpdate = true; }; draw(); document.fonts?.load('104px Rakkas').then(draw).catch(() => {});
  const m = clear(new THREE.MeshBasicNodeMaterial()), at = uniform(new THREE.Vector3()), fade = uniform(1); m.depthTest = false; m.vertexNode = cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(at, 1)).add(vec4(positionGeometry.x.mul(h * 4.8), positionGeometry.y.mul(h), 0, 0))); const s = texture(t); m.colorNode = vec4(s.rgb, s.a.mul(fade)); const o = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); o.frustumCulled = false; o.renderOrder = 14; scene.add(o); return { o, at: at.value, fade };
}
// Damage numbers: every digit is one instanced quad cut from a small painted strip.
export class Pops {
  constructor(scene) {
    const c = document.createElement('canvas'); c.width = 640; c.height = 88; const t = new THREE.CanvasTexture(c), draw = () => { const x = c.getContext('2d'); x.clearRect(0, 0, 640, 88); x.font = '400 82px Rakkas, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 9; x.strokeStyle = '#000'; x.fillStyle = '#fff'; for (let i = 0; i < 10; i++) { x.strokeText(i, i * 64 + 32, 47); x.fillText(i, i * 64 + 32, 47); } t.needsUpdate = true; }; draw(); document.fonts?.load('82px Rakkas').then(draw).catch(() => {});
    const b = new THREE.PlaneGeometry(1, 1), g = this.g = new THREE.InstancedBufferGeometry(); g.index = b.index; for (const k of ['position', 'uv']) g.setAttribute(k, b.attributes[k]); this.a = ['nPos', 'nVal'].map((k) => { const q = new THREE.InstancedBufferAttribute(new Float32Array(96 * 4), 4); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, q); return q; }); g.instanceCount = 0;
    const m = clear(new THREE.MeshBasicNodeMaterial()), P = attribute('nPos', 'vec4'), Q = attribute('nVal', 'vec4'); m.depthTest = false; m.vertexNode = cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(P.xyz, 1)).add(vec4(positionGeometry.x.mul(P.w.mul(.73)).add(Q.y.mul(P.w)), positionGeometry.y.mul(P.w), 0, 0))); // nVal: digit, offset, alpha, big
    const s = texture(t, vec2(uv().x.add(varying(Q.x)).div(10), uv().y)); m.colorNode = vec4(mix(vec3(1, .86, .62), vec3(1, .42, .06), varying(Q.w)).mul(s.r), s.a.mul(varying(Q.z))); const o = this.o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 15; scene.add(o); this.L = [];
  }
  // blows on the same spirit within a moment add up in one number, so a fight shows a few clear totals and not a cloud of digits
  add(x, y, z, n, big, who) {
    const e = who && this.L.find((q) => q.who === who && q.t < .38); if (e) { e.n += n; e.s = String(e.n); e.big = Math.max(e.big, big || e.n >= 40 ? 1 : 0); e.t = Math.min(e.t, .05); return; }
    this.L.push({ who, n, x: x + (Math.random() - .5) * .3, y, z, s: String(n), t: 0, big: big ? 1 : 0, vx: (Math.random() - .5) * .7 }); if (this.L.length > 12) this.L.splice(Math.max(0, this.L.findIndex((q) => !q.big)), 1); }
  clear() { this.L.length = 0; this.g.instanceCount = 0; this.o.visible = false; }
  update(dt) {
    let n = 0; const [p, q] = this.a; this.L = this.L.filter((e) => (e.t += dt) < .85); for (const e of this.L) { const k = e.t / .85, pop = 1 + Math.max(0, 1 - e.t * 9) * .9, h = (e.big ? .6 : .36) * pop, y = e.y + (1 - (1 - k) ** 3) * .8; for (let i = 0; i < e.s.length && n < 96; i++) { p.setXYZW(n, e.x + e.vx * k, y, e.z, h); q.setXYZW(n, +e.s[i], (i - (e.s.length - 1) / 2) * .46, Math.min(1, (1 - k) * 3), e.big); n++; } } this.g.instanceCount = n; this.o.visible = n > 0; if (n) p.needsUpdate = q.needsUpdate = true;
  }
}
