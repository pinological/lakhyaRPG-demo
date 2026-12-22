// Moonlit sky dome. The same dome is captured into the environment map, so reflections and ambient light match it.
import * as THREE from 'three/webgpu';
import { positionWorldDirection, positionLocal, vec3, float, mix, smoothstep, mx_fractal_noise_float, mx_noise_float, normalize, time, pow, clamp, fract, sin, dot, floor, length } from 'three/tsl';
export const MOON = new THREE.Vector3(-24, 30, -34).normalize();
export function makeSky(scene, renderer) {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false }); m.fog = false;
  const d = normalize(positionLocal), h = d.y, md = clamp(dot(d, vec3(MOON.x, MOON.y, MOON.z)), 0, 1);
  let c = mix(vec3(.07, .11, .215), vec3(.012, .024, .068), smoothstep(-.02, .6, h));
  c = c.add(vec3(.16, .09, .05).mul(smoothstep(.22, -.05, h)));
  const g = d.mul(190), id = floor(g), rnd = fract(sin(dot(id, vec3(12.99, 78.23, 37.72))).mul(43758.5)), star = smoothstep(.42, .05, length(fract(g).sub(.5))).mul(smoothstep(.988, 1, rnd)).mul(sin(time.mul(2).add(rnd.mul(900))).mul(.3).add(.8));
  const p = vec3(d.x, h.mul(2.6), d.z).div(h.add(.32)).mul(1.35), cl = smoothstep(.02, .55, mx_fractal_noise_float(p.add(vec3(time.mul(.006), 0, 0)), 5)).mul(smoothstep(.0, .16, h));
  const lit = pow(md, 7).mul(.62).add(.06); c = c.add(vec3(1, 1.05, 1.25).mul(star).mul(1.5).mul(cl.oneMinus()));
  const disc = smoothstep(.99925, .9995, md).mul(mx_noise_float(d.mul(70)).mul(.13).add(.95)); c = c.add(vec3(.85, .93, 1.15).mul(disc).mul(4.5).mul(cl.mul(.7).oneMinus())).add(vec3(.3, .42, .75).mul(pow(md, 60)).mul(.6));
  c = mix(c, vec3(.32, .42, .68).mul(lit).add(vec3(.02, .03, .06)), cl.mul(.8)); m.colorNode = c;
  const s = new THREE.Mesh(new THREE.SphereGeometry(230, 48, 32), m); s.frustumCulled = false; s.renderOrder = -10;
  const cap = new THREE.Scene(); cap.add(s); const gen = new THREE.PMREMGenerator(renderer); scene.environment = gen.fromScene(cap, 0, .1, 400).texture; scene.environmentIntensity = 2.5; scene.add(s); return s;
}
