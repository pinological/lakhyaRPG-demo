// Light you can see in the air. Long soft beams lean down between the buildings, along the way the sun or the moon really shines, and every lantern
// has a halo at night. Two draws for the whole town; a beam near the camera or far away folds up to nothing, so a fight is never behind a curtain.
import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, cross, float, mix, normalize, positionGeometry, positionWorld, sin, smoothstep, texture, time, uv, varying, vec2, vec3 } from 'three/tsl';
import { env, mobile } from './env.js';
import { noiseTex } from './lite.js';
import { AREAS } from './areas.js';
import { C, X0, Z0, W } from './light.js';
const glow = () => { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true }); m.fog = false; return m; };
const many = (base, list, n) => { const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k of ['position', 'uv', 'normal']) g.setAttribute(k, base.attributes[k]); g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(list.flat()), n)); g.instanceCount = list.length; return g; };
export function shafts(scene, world) {
  // where: on lit ground with a building's shadow beside it, which is where a beam would come through
  let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, sun = world.field.sun, H = world.field.h, at = [], lit = (x, z) => sun[Math.floor((z - Z0) / C) * W + Math.floor((x - X0) / C)], low = (x, z) => H[Math.floor((z - Z0) / C) * W + Math.floor((x - X0) / C)] < .6;
  for (const A of AREAS) for (let n = 0, t = 0; n < (mobile ? 8 : 12) && t < 900; t++) { const x = A.x + (rnd() * 2 - 1) * (A.r + 1), z = A.z + (rnd() * 2 - 1) * (A.r + 1); if (!lit(x, z) || !low(x, z) || at.some((q) => Math.hypot(q[0] - x, q[1] - z) < 5)) continue; let dark = false; for (const [a, b] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) if (!lit(x + a, z + b)) dark = true; if (!dark) continue; at.push([x, z, 1.1 + rnd() * 1.7, rnd()]); n++; }
  { const g = many(new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), at, 4), m = glow(), a = attribute('at', 'vec4'), root = vec3(a.x, -.2, a.y), mid = root.add(env.key.mul(5)), d = cameraPosition.sub(mid).length(), show = varying(smoothstep(4.5, 10, d).mul(smoothstep(52, 34, d))), side = normalize(cross(env.key, cameraPosition.sub(mid))), y = positionGeometry.y;
    m.positionNode = root.add(env.key.mul(y.mul(15))).add(side.mul(positionGeometry.x.mul(a.z).mul(y.mul(.5).add(1)).mul(show.greaterThan(.01).select(float(1), float(0)))));
    const across = sin(uv().x.mul(Math.PI)).pow(2), along = smoothstep(0, .12, uv().y).mul(smoothstep(1, .3, uv().y)), dust = texture(noiseTex(), vec2(uv().x.mul(.35).add(a.w), uv().y.mul(.5).sub(time.mul(.008)))).g.mul(1.1).add(.2), breath = sin(time.mul(.35).add(a.w.mul(20))).mul(.25).add(.75);
    const day = mix(vec3(1, .9, .68).mul(.045), vec3(1.5, .72, .3).mul(.15), env.dusk), night = vec3(.34, .48, 1).mul(.05); m.colorNode = mix(night, day, env.day).mul(across).mul(along).mul(dust).mul(breath).mul(show).mul(env.storm.oneMinus()); const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 9; scene.add(o); }
  { const L = [...world.lanterns, ...world.solids.filter((p) => p.name === 'lantern')].map((p) => [p.x, (p.y0 || 0) + 1.8, p.z, rnd()]), g = many(new THREE.PlaneGeometry(1, 1), L, 4), m = glow(), a = attribute('at', 'vec4'), to = normalize(cameraPosition.sub(a.xyz)), right = normalize(vec3(to.z, 0, to.x.negate())), up = cross(to, right), k = env.day.oneMinus(), size = k.greaterThan(.02).select(float(4.2), float(0)), flick = sin(time.mul(7).add(a.w.mul(40))).mul(.05).add(.95);
    m.positionNode = a.xyz.add(to.mul(.45)).add(right.mul(positionGeometry.x.mul(size))).add(up.mul(positionGeometry.y.mul(size))); const r = uv().sub(.5).length().mul(2); m.colorNode = vec3(1, .4, .1).mul(smoothstep(1, 0, r).pow(2.4)).mul(.34).mul(k).mul(varying(flick)).mul(smoothstep(-.1, .5, positionWorld.y)); const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 9; scene.add(o); }
}
