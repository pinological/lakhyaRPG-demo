// Moonlit night from a real HDRI (Poly Haven, CC0), stored as a cube-root encoded JPEG. The same sky is captured into the
// environment map, so reflections and ambient light match what is overhead.
import * as THREE from 'three/webgpu';
import { texture, positionLocal, vec2, vec3, float, mix, smoothstep, normalize, time, pow, clamp, fract, sin, dot, floor, length, atan, asin, luminance } from 'three/tsl';
import { env, mobile } from './env.js';
import { himal } from './himal.js';
export const MOON = new THREE.Vector3(-24, 30, -34).normalize(), SUN = new THREE.Vector3(.4, 0, .62).normalize().multiplyScalar(Math.cos(.828)).setY(Math.sin(.828)); // the sun sits where the day photograph has it, 47 degrees up
export function makeSky(scene, renderer, map, dayMap, snows) {
  snows.colorSpace = THREE.NoColorSpace; snows.generateMipmaps = false; snows.minFilter = snows.magFilter = THREE.LinearFilter; snows.wrapS = THREE.RepeatWrapping; snows.needsUpdate = true;
  dayMap.colorSpace = THREE.NoColorSpace; dayMap.generateMipmaps = false; dayMap.minFilter = dayMap.magFilter = THREE.LinearFilter; dayMap.wrapS = THREE.RepeatWrapping; dayMap.needsUpdate = true;
  map.colorSpace = THREE.NoColorSpace; map.generateMipmaps = false; map.minFilter = map.magFilter = THREE.LinearFilter; map.wrapS = THREE.RepeatWrapping; map.needsUpdate = true;
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false }); m.fog = false;
  const d = normalize(positionLocal), h = d.y, md = clamp(dot(d, vec3(MOON.x, MOON.y, MOON.z)), 0, 1);
  const turn = (.5996 - .5) - Math.atan2(MOON.z, MOON.x) / (Math.PI * 2), at = vec2(atan(d.z, d.x).div(Math.PI * 2).add(.5 + turn), asin(clamp(h, .004, 1)).div(Math.PI).add(.5));
  const raw = pow(texture(map, at).rgb, vec3(3)).mul(1.5547), l = luminance(raw);
  let c = mix(vec3(l), raw, 1.35).mul(vec3(.5, .66, 1.02)).mul(l.mul(1.5).add(.07)).mul(.82);
  const g = d.mul(190), id = floor(g), rnd = fract(sin(dot(id, vec3(12.99, 78.23, 37.72))).mul(43758.5)), star = smoothstep(.42, .05, length(fract(g).sub(.5))).mul(smoothstep(.985, 1, rnd)).mul(sin(time.mul(2).add(rnd.mul(900))).mul(.3).add(.8));
  c = c.add(vec3(1, 1.05, 1.25).mul(star).mul(smoothstep(.34, .12, l)).mul(smoothstep(.05, .3, h)));
  c = c.add(vec3(.5, .62, .95).mul(pow(md, 90)).mul(.8)).add(vec3(1, 1.05, 1.2).mul(smoothstep(.9988, .9994, md)).mul(2.2));
  c = mix(c, vec3(.075, .075, .105), smoothstep(.16, -.02, h).mul(.75)); // sinks into the valley haze
  c = c.mul(env.storm.mul(.62).oneMinus()).add(vec3(.75, .85, 1.25).mul(env.bolt).mul(l.mul(2.4).add(.08)));
  const dt = (.59375 - .5) - Math.atan2(SUN.z, SUN.x) / (Math.PI * 2), da = vec2(atan(d.z, d.x).div(Math.PI * 2).add(.5 + dt), asin(clamp(h, .004, 1)).div(Math.PI).add(.5)), dr = pow(texture(dayMap, da).rgb, vec3(2.2)), sd = clamp(dot(d, vec3(SUN.x, SUN.y, SUN.z)), 0, 1);
  let q = mix(vec3(luminance(dr)), dr, 1.12).mul(luminance(dr).mul(.9).add(.95)).add(vec3(1, .82, .5).mul(pow(sd, 60)).mul(.35)).add(vec3(1, .93, .75).mul(smoothstep(.9985, .9994, sd)).mul(9));
  q = mix(q, vec3(.72, .78, .84), smoothstep(.14, -.02, h).mul(.8)).mul(env.storm.mul(.5).oneMinus()); // low sun: embers along the rooftops, rose higher up, strongest on the sun's side
  const low = smoothstep(.5, 0, h), side = sd.mul(.65).add(.35), fire = mix(vec3(.42, .16, .3), vec3(1.5, .46, .1), low).mul(low.mul(.8).add(.12)).mul(side); /* the evening sun itself, low, where the light really comes from */ const kd = clamp(dot(d, env.key), 0, 1), low_ = env.dusk.mul(smoothstep(.45, .55, env.day)).mul(env.storm.mul(.85).oneMinus()), orb = vec3(1.5, .62, .2).mul(pow(kd, 14).mul(.32).add(pow(kd, 160).mul(.8))).add(vec3(1, .72, .4).mul(smoothstep(.9982, .9992, kd)).mul(7)).mul(low_); m.colorNode = himal(snows, d, mix(c, q, env.day).mul(env.dusk.mul(.45).oneMinus()).add(fire.mul(env.dusk).mul(env.storm.mul(.6).oneMinus())).add(orb));
  const s = new THREE.Mesh(new THREE.SphereGeometry(230, 48, 32), m); s.frustumCulled = false; s.renderOrder = 6; // last of the solid things, so hidden sky is never shaded
  const cap = new THREE.Scene(); cap.add(s); const gen = new THREE.PMREMGenerator(renderer); const night = gen.fromScene(cap, 0, .1, 400).texture; env.day.value = 1; const day = gen.fromScene(cap, 0, .1, 400).texture; env.day.value = 0; const live = gen.fromScene(cap, 0, .1, 400).texture; scene.environment = live; scene.environmentIntensity = 2.5; scene.add(s); s.userData = { night, day, live, now: night }; return s;
}
// k: 0 is midnight, 1 is noon. The moon sinks until the middle, then the sun comes up low and orange on the other side
const L = THREE.MathUtils.lerp, C = (a) => new THREE.Color(a), cN = C(0xa9c2ff), cD = C(0xffecd0), cL = C(0xff8a3c), hN = C(0x7f9ce0), hD = C(0xc9d2ff), gN = C(0x5a3826), gD = C(0xb08a78), dir = new THREE.Vector3();
export function heaven(E, k) {
  const sun = k > .5, up = Math.abs(k * 2 - 1), rise = THREE.MathUtils.smoothstep(up, 0, .75), S = E.sky.userData, m = E.moon; E.sunAt = k; env.day.value = k; env.dusk.value = Math.max(0, 1 - Math.abs(k - .6) / .34);
  const e = sun ? S.day : S.night; if (S.now !== e) { S.now = e; E.renderer.copyTextureToTexture(e, S.live); } // new light in the same map: another map would mean building every material again, a freeze in the middle of a fight
  dir.copy(sun ? SUN : MOON); dir.y *= L(.34, 1, rise); m.position.copy(dir.normalize()).multiplyScalar(48).add(m.target.position); env.key.value.copy(dir); m.color.copy(sun ? cL : cN).lerp(sun ? cD : cN, rise); E.sunI = (sun ? 4.6 : 3.1) * Math.min(1, up * 4) * L(sun ? .62 : .8, 1, rise); E.envI = sun ? L(.75, 1.15, rise) : L(1.7, 2.5, rise);
  E.hemi.color.copy(hN).lerp(hD, k); E.hemi.groundColor.copy(gN).lerp(gD, k); E.hemi.intensity = mobile ? L(2.35, 2.45, k) : L(.95, .85, k); E.renderer.toneMappingExposure = L(1.25, .92, k); E.world.dirty = Math.max(E.world.dirty, 1);
}
