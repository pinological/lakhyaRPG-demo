// Shared weather uniforms: one wind moves the grass, trees, rain, smoke and sparks.
import * as THREE from 'three/webgpu';
import { uniform, uniformArray, vec2, vec3, sin, fract, dot, time } from 'three/tsl';
export const BURNS = 10;
export const env = { wind: uniform(new THREE.Vector2(.4, .2)), gust: uniform(.4), rain: uniform(0), wet: uniform(0), storm: uniform(0), bolt: uniform(0), fogD: uniform(.011), hero: uniform(new THREE.Vector3()), clock: uniform(0), blow: uniform(0), burns: uniformArray(Array.from({ length: BURNS }, () => new THREE.Vector4(0, 0, 0, -999)), 'vec4') };
export const h2 = (p) => fract(sin(dot(p, vec2(12.9898, 78.233))).mul(43758.5453));
export const h1 = (x) => fract(sin(x.mul(127.1)).mul(43758.5453));
// travelling gusts: `blow` is wind strength integrated over time, so a change of wind never makes the field jump
export const gustAt = (xz) => { const a = xz.x.mul(.21).add(xz.y.mul(.13)).sub(env.blow), b = xz.x.mul(-.09).add(xz.y.mul(.34)).sub(env.blow.mul(1.37)); return sin(a).mul(.5).add(sin(b).mul(.3)).add(sin(a.mul(2.7).add(b)).mul(.2)).mul(.5).add(.6); };
export const mobile = typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches;
