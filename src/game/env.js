// Shared weather uniforms: one wind moves the grass, trees, rain, smoke and sparks.
import * as THREE from 'three/webgpu';
import { uniform, uniformArray, vec2, vec3, sin, fract, dot, time, float, smoothstep } from 'three/tsl';
export const BURNS = 10;
export const env = { wind: uniform(new THREE.Vector2(.4, .2)), gust: uniform(.4), rain: uniform(0), wet: uniform(0), storm: uniform(0), bolt: uniform(0), day: uniform(0), dusk: uniform(0), key: uniform(new THREE.Vector3(-.5, .6, -.6)), fogD: uniform(.011), hero: uniform(new THREE.Vector3()), clock: uniform(0), lamps: uniformArray(Array.from({ length: 6 }, () => new THREE.Vector4()), 'vec4'), blow: uniform(0), burns: uniformArray(Array.from({ length: BURNS }, () => new THREE.Vector4(0, 0, 0, -999)), 'vec4') };
export const h2 = (p) => fract(sin(dot(p, vec2(12.9898, 78.233))).mul(43758.5453));
export const h1 = (x) => fract(sin(x.mul(127.1)).mul(43758.5453));
// travelling gusts: `blow` is wind strength integrated over time, so a change of wind never makes the field jump
export const gustAt = (xz) => { const a = xz.x.mul(.21).add(xz.y.mul(.13)).sub(env.blow), b = xz.x.mul(-.09).add(xz.y.mul(.34)).sub(env.blow.mul(1.37)); return sin(a).mul(.5).add(sin(b).mul(.3)).add(sin(a.mul(2.7).add(b)).mul(.2)).mul(.5).add(.6); };
// ?min, ?low, ?lite and ?full force a level
const Q = typeof location === 'undefined' ? '' : location.search, touch = typeof matchMedia !== 'undefined' && (matchMedia('(pointer:coarse)').matches || /Android|iPad|iPhone|Mobile|Tablet|Silk/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));
// Too weak for Medium, as far as a browser will say: little memory or few cores, a phone without WebGPU, and iPhones, which close a page that uses much memory
const weak = (() => { if (typeof navigator === 'undefined') return true; const n = navigator, mem = n.deviceMemory || 8, cores = n.hardwareConcurrency || 8; return touch ? /iPhone|iPod/.test(n.userAgent) || !n.gpu || mem < 8 || cores < (/Android/.test(n.userAgent) ? 8 : 4) : mem < 4 || cores < 3; })();
// The levels, weakest first. min to lite share the light build of the scene; Medium, High and Ultra share the full one ("full" when saved)
export const LEVELS = ['min', 'low', 'lite', 'full'];
// What the speed test (src/bench.js) says this device can carry, from fights of 45 spirits timed on processors slowed 2, 4 and 8 times: its result times these is about the ms one picture takes, [processor, graphics card]
export const COST = { full: [30, 28], lite: [15, 10], low: [9, 7] };
const tested = () => { try { const b = JSON.parse(localStorage.getItem('lakhya.bench')); if (!b) return 3; if (b.soft) return 0; for (let i = 3; i > 0; i--) { const [c, g] = COST[LEVELS[i]]; if (b.cpu * c < CPU_ROOM && b.gpu * g < GPU_ROOM) return i; } return 0; } catch { return 3; } };
const CPU_ROOM = 27, GPU_ROOM = 65; // 27 ms is 37 pictures a second at the worst moment. The graphics card gets more room: a softer picture can still save it two thirds
// Auto takes the best level the test allows, no more than Light on a weak device, and lower still if a level proved too slow in play (engine.js: tune_ and adapt) or did not finish loading last time. The player may pick a level himself
const pick = (() => { try {
  const k = 'lakhya.save', d = JSON.parse(localStorage.getItem(k)) || {}, s = d.set || {}, cap = LEVELS.indexOf(s.auto?.lv), auto = LEVELS[Math.min(weak || s.sharp ? 2 : 3, tested(), cap < 0 ? 3 : cap)], g = LEVELS.includes(s.gfx) ? s.gfx : auto; if (g !== 'full' || !touch || /[?&](min|low|lite|full)\b/.test(Q)) return g;
  if (localStorage.getItem('lakhya.try')) { d.set = s.gfx ? { ...s, gfx: 'lite', q: null } : { ...s, auto: { lv: 'lite' } }; localStorage.setItem(k, JSON.stringify(d)); localStorage.removeItem('lakhya.try'); return 'lite'; }
  localStorage.setItem('lakhya.try', '1'); return g;
} catch { return 'lite'; } })();
export const handheld = touch;
export const level = Q.match(/[?&](min|low|lite|full)\b/)?.[1] || pick, mobile = level !== 'full';
// low: every building is one draw from one sheet of pictures, no bumps, fewer things. least: also no shadows but the round ones, no glow
export const low = level === 'low' || level === 'min', least = level === 'min';
// WebGPU everywhere it exists. If it failed twice in a row (while loading, or lost the graphics card in play), this device gets WebGL from now on (Settings can change it back)
export const wantGPU = (() => { if (/[?&]webgl/.test(Q)) return false; if (/[?&]webgpu/.test(Q)) return true; if (typeof navigator === 'undefined' || !navigator.gpu) return false; try { const k = 'lakhya.save', d = JSON.parse(localStorage.getItem(k)) || {}, a = d.set?.api; if (a === 'webgl') return false; if (/iPhone/.test(navigator.userAgent) && a !== 'webgpu') return false; /* iPhones get WebGL, which is gentler on their memory, unless WebGPU is chosen in Settings */ const bad = +localStorage.getItem('lakhya.gpu') || 0; if (bad > 1) { d.set = { ...d.set, api: 'webgl' }; localStorage.setItem(k, JSON.stringify(d)); localStorage.removeItem('lakhya.gpu'); return false; } if (touch) localStorage.setItem('lakhya.gpu', bad + 1); } catch {} return true; })();
// lantern glow for the light build: worked out with plain distance, not as six real lamps
export const lampAt = (p) => { let s = float(0); for (let i = 0; i < 6; i++) { const l = env.lamps.element(i), d = p.sub(vec3(l.x, 1.85, l.y)), q = dot(d, d); s = s.add(l.z.mul(smoothstep(150, 20, q)).div(q.mul(.55).add(1))); } return vec3(1, .34, .075).mul(s).mul(.42).mul(env.day.oneMinus()); };
// where the jacarandas stand: x, z, size
export const TREES = [[-10.5, 19, 1], [11.6, 19.4, .95], [-20.6, 16.5, .9], [21, 2.6, .92], [-20.8, -6.6, .95], [21, -6.2, .88], [-14.5, -86, 1.05], [18.6, -52.5, .95], [-15.8, -51.6, .9], [76.2, -89.2, .9], [46.6, -19.6, .95], [77.4, -20.4, 1]];
// the Basantapur court, east of the temple court, reached through a passage
export const DURBAR = { x: 57, z: -70 };
// Swayambhu hill, south of the Durbar court: a forecourt on the level, stairs, a terrace half way (LOW) and the top where the great stupa stands (TOP)
// the old trade road west of the square: Ason, the market where six streets meet, and Indra Chowk. gate: where the road between them runs; west: where the square opens on to it
export const ASON = { x: -53.2, z: -70 }, INDRA = { x: -58.5, z: -8 }, OLD = { gate: -56, mid: -39, west: 2.27 };
export const HILL = { x: 62, z: -28, gate: 52, stupa: 17, low: 2.4, top: 5.1 };
