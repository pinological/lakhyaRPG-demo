// Weather: clear, mist, rain, storm. Rain and splashes are placed entirely by the vertex shader.
import * as THREE from 'three/webgpu';
import { attribute, vec2, vec3, vec4, float, uv, smoothstep, mod, floor, fract, sin, cos, normalize, cross, positionGeometry, cameraPosition, cameraViewMatrix, cameraProjectionMatrix, varying, length, clamp } from 'three/tsl';
import { env, h1, h2, mobile } from './env.js';
import { sfx, rainVol } from './audio.js';
import { set } from '../store.js';
export const KIND = { Clear: { gust: .35, rain: 0, wet: .1, storm: 0, fog: .0085 }, Mist: { gust: .18, rain: 0, wet: .35, storm: .3, fog: .03 }, Rain: { gust: .75, rain: .6, wet: .85, storm: .6, fog: .017 }, Storm: { gust: 1.7, rain: 1, wet: 1, storm: 1, fog: .021 } };
const ORDER = Object.keys(KIND), calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion:reduce)').matches;
const premul = (m) => { m.side = THREE.DoubleSide; m.forceSinglePass = true; m.transparent = true; m.depthWrite = false; m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.toneMapped = false; m.fog = false; return m; };
export class Weather {
  constructor(scene, moon) { this.scene = scene; this.moon = moon; this.kind = 'Clear'; this.t = 0; this.next = 45; this.strike = 5; this.dir = .5; this.N = mobile ? 1600 : 7000; this._rain(); this._splash(); }
  _inst(n, w, h) { const b = new THREE.PlaneGeometry(w, h), g = new THREE.InstancedBufferGeometry(); g.index = b.index; for (const k of ['position', 'uv', 'normal']) g.setAttribute(k, b.attributes[k]); const s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.setAttribute('iR', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n; return g; }
  _rain() {
    const g = this._inst(this.N, 1, 1), m = premul(new THREE.MeshBasicNodeMaterial()), r = attribute('iR', 'vec4'), B = vec3(26, 15, 26), fall = r.w.mul(5).add(15), sl = vec3(env.wind.x.mul(3.2), fall.negate(), env.wind.y.mul(3.2));
    // a box of drops that wraps round the camera, so a few thousand cover any distance
    const p = mod(r.xyz.mul(B).add(vec3(env.blow.mul(3), env.clock.mul(fall).negate(), env.blow.mul(1.6))).sub(cameraPosition), B).sub(B.mul(.5)).add(cameraPosition), dir = normalize(sl), side = normalize(cross(dir, p.sub(cameraPosition)));
    const w = p.add(dir.mul(positionGeometry.y.mul(r.w.mul(.35).add(.45)))).add(side.mul(positionGeometry.x.mul(varying(length(p.sub(cameraPosition))).mul(.0016).add(.012)))); m.vertexNode = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(w, 1));
    const d = varying(length(p.sub(cameraPosition))), e = uv(), a = smoothstep(0, .5, e.y).mul(smoothstep(1, .5, e.y)).mul(smoothstep(.0, .5, e.x)).mul(smoothstep(1, .5, e.x)).mul(smoothstep(.6, 2.5, d)).mul(smoothstep(13, 7, d)); m.colorNode = vec4(vec3(.42, .5, .68).mul(env.bolt.mul(3).add(1)).mul(a).mul(.8), a.mul(.12));
    const o = this.rain = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 12; o.visible = false; this.scene.add(o);
  }
  _splash() {
    const n = this.S = mobile ? 200 : 900, g = this._inst(n, 1, 1), m = premul(new THREE.MeshBasicNodeMaterial()), r = attribute('iR', 'vec4'), t = env.clock.mul(2.6).add(r.w), k = fract(t), c = floor(t), q = vec2(h2(vec2(c, r.x.mul(91))), h2(vec2(c.add(7), r.y.mul(53)))).sub(.5).mul(22);
    const o = floor(cameraPosition.xz.div(4)).mul(4), p = vec3(o.x.add(q.x), k.mul(.09), o.y.add(q.y)), s = k.mul(.16).add(.04), vp = cameraViewMatrix.mul(vec4(p, 1)).add(vec4(positionGeometry.xy.mul(vec2(s, s.mul(.8))), 0, 0)); m.vertexNode = cameraProjectionMatrix.mul(vp);
    const e = uv().sub(vec2(.5, .15)), a = smoothstep(.13, 0, length(e).sub(.38).abs()).mul(smoothstep(.0, .2, uv().y)).mul(varying(k).oneMinus()); m.colorNode = vec4(vec3(.5, .6, .8).mul(a).mul(.4), a.mul(.08)); const x = this.splash = new THREE.Mesh(g, m); x.frustumCulled = false; x.renderOrder = 7; x.visible = false; this.scene.add(x);
  }
  go(k) { this.kind = k; this.next = 40 + Math.random() * 35; set({ weather: k }); }
  cycle() { this.go(ORDER[(ORDER.indexOf(this.kind) + 1) % ORDER.length]); }
  update(dt, hero) {
    const K = KIND[this.kind], e = (u, v, r) => { u.value += (v - u.value) * (1 - Math.exp(-dt * r)); }; if ((this.next -= dt) < 0) this.go(ORDER[(ORDER.indexOf(this.kind) + (Math.random() < .3 ? 3 : 1)) % ORDER.length]);
    env.clock.value += dt; e(env.gust, K.gust, .5); e(env.rain, K.rain, .6); const sun = env.day.value; e(env.wet, sun > .5 && K.wet < .2 ? 0 : K.wet, K.wet > env.wet.value ? .22 : .07); e(env.storm, K.storm, .4); e(env.fogD, K.fog * (1 - sun * .6), .35); env.blow.value += dt * (.5 + env.gust.value * 1.9); this.dir += dt * .03; env.wind.value.set(Math.cos(this.dir), Math.sin(this.dir)).multiplyScalar(env.gust.value * .8); env.hero.value.copy(hero);
    const r = env.rain.value; this.rain.visible = this.splash.visible = r > .02; this.rain.geometry.instanceCount = Math.max(1, Math.floor(this.N * r)); this.splash.geometry.instanceCount = Math.max(1, Math.floor(this.S * r)); rainVol(r);
    let b = env.bolt.value * Math.exp(-dt * 7); if (this.kind === 'Storm' && (this.strike -= dt) < 0) { this.strike = 6 + Math.random() * 9; this.hits = calm ? 1 : 3; this.gap = 0; const far = .3 + Math.random() * 1.5; sfx.thunder(far); this.onBolt?.(far); } if (this.hits > 0 && (this.gap -= dt) < 0) { this.hits--; this.gap = .06 + Math.random() * .1; b = calm ? .15 : .3 + Math.random() * .3; } env.bolt.value = b;
    const day = env.day.value; const E = this.e; this.moon.intensity = E.sunI * (1 - env.storm.value * (.55 + day * .25)) + b * 7; this.scene.environmentIntensity = E.envI * (1 - env.storm.value * .3) + b * 2.5;
  }
}
