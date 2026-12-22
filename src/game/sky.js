// Moonlit night from a real HDRI (Poly Haven, CC0), stored as a cube-root encoded JPEG. The same sky is captured into the
// environment map, so reflections and ambient light match what is overhead.
import * as THREE from 'three/webgpu';
import { texture, positionLocal, vec2, vec3, float, mix, smoothstep, normalize, time, pow, clamp, fract, sin, dot, floor, length, atan, asin, luminance } from 'three/tsl';
import { env } from './env.js';
export const MOON = new THREE.Vector3(-24, 30, -34).normalize(), SUN = new THREE.Vector3(.4, 0, .62).normalize().multiplyScalar(Math.cos(.828)).setY(Math.sin(.828)); // the sun sits where the day photograph has it, 47 degrees up
export function makeSky(scene, renderer, map, dayMap) {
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
  q = mix(q, vec3(.72, .78, .84), smoothstep(.14, -.02, h).mul(.8)).mul(env.storm.mul(.5).oneMinus()); m.colorNode = mix(c, q, env.day);
  const s = new THREE.Mesh(new THREE.SphereGeometry(230, 48, 32), m); s.frustumCulled = false; s.renderOrder = 6; // last of the solid things, so hidden sky is never shaded
  const cap = new THREE.Scene(); cap.add(s); const gen = new THREE.PMREMGenerator(renderer); const night = gen.fromScene(cap, 0, .1, 400).texture; env.day.value = 1; const day = gen.fromScene(cap, 0, .1, 400).texture; env.day.value = 0; scene.environment = night; scene.environmentIntensity = 2.5; scene.add(s); s.userData = { night, day }; return s;
}
