// The Himalaya behind the town: the real range from 30 m height data (Copernicus DEM) with its real snow and rock (Sentinel-2 satellite pictures), its peaks in their real order from west to east (north is -z), worked out once by tools/build_himal.py. The picture
// holds slopes, snow, rock grain and distance instead of colours, so the noon sun, a pink evening and the moon each light it in their own way. It is part of
// the sky's own shader: no extra draw, and it is in the reflections too.
import { Fn, If, texture, vec2, vec3, float, mix, smoothstep, clamp, atan, asin, sin, sqrt, dot, time, max } from 'three/tsl';
import { env } from './env.js';
import { noiseTex } from './lite.js';
const K = .6, LO = -1, HI = 17, H = 512, haze = (h) => mix(mix(vec3(.07, .08, .13), vec3(.5, .66, .86), env.day), vec3(.86, .5, .46), env.dusk.mul(.55)).mul(smoothstep(.0, .3, h).mul(-.18).add(1));
// above the highest summit nothing of this is worked out
export const himal = (map, d, sky) => Fn(() => { const c = sky.toVar(); If(d.y.lessThan(.29), () => { c.assign(snows(map, d, sky)); }); return c; })();
function snows(map, d, sky) {
  const e = asin(clamp(d.y, -.1, .5)).mul(57.2958), a = atan(d.x, d.z.negate()), u = a.add(sin(a).mul(K)).div(Math.PI * 2).add(.5), t = float(HI).sub(e).div(HI - LO).clamp(.6 / H, 1 - .6 / H);
  const A = texture(map, vec2(u, t.mul(-.5).add(1))).level(0).rgb, B = texture(map, vec2(u, t.mul(-.5).add(.5))).level(0).rgb, x = A.r.mul(2).sub(1), z = A.g.mul(2).sub(1), n = vec3(x, sqrt(max(x.mul(x).add(z.mul(z)).oneMinus(), .02)), z);
  const L = env.key, lit = mix(smoothstep(-.05, .85, dot(n, L)), smoothstep(.3, .98, dot(n, L)).mul(.95).add(.12), env.day.mul(env.dusk.oneMinus())), far = B.r, snow = A.b, seen = smoothstep(.3, .7, B.g).mul(smoothstep(16.8, 15.5, e));
  // the ground runs from forest through bare rock (.5) to snow (1)
  const wood = mix(vec3(.026, .055, .028), vec3(.1, .135, .08), B.b), stone = mix(vec3(.05, .05, .062), vec3(.34, .3, .27), B.b), white = smoothstep(.5, .95, snow), rock = mix(mix(wood, stone, smoothstep(.06, .5, snow)), mix(vec3(.6, .7, .9), vec3(1, 1, 1), B.b), white);
  // the last sun stays on the high snow after the valley has gone dark
  const high = smoothstep(4, 10, e).mul(white), warm = mix(vec3(1.12, 1.06, .96), vec3(1.7, .6, .34), env.dusk), sun = mix(vec3(.3, .4, .72).mul(.62), warm, env.day).add(vec3(1, .42, .3).mul(high).mul(env.dusk).mul(.22)), fill = mix(vec3(.05, .065, .12), vec3(.15, .25, .47), env.day).mul(mix(float(1), float(.62), env.dusk)).mul(B.b.mul(.75).add(.35));
  let c = rock.mul(sun.mul(lit).mul(mix(float(1.1), float(.74), env.day.mul(env.dusk.oneMinus()))).add(fill));
  // air between: every ridge behind another is a little paler and bluer, the feet of the range most of all
  const air = clamp(smoothstep(.3, .85, far).mul(.3).add(.03).add(smoothstep(7, 0, e).mul(.42)), 0, .85); c = mix(c, haze(d.y), air);
  // thin flat cloud lying in the valleys below the snows, drifting
  const m = noiseTex(), w = texture(m, vec2(u.mul(4).add(time.mul(.0009)), e.mul(.06))).level(0).g, w2 = texture(m, vec2(u.mul(11).sub(time.mul(.0013)), e.mul(.17).add(.3))).level(0).g, bank = smoothstep(.5, .74, w.mul(.62).add(w2.mul(.38))).mul(smoothstep(1.5, 3.5, e)).mul(smoothstep(7.5, 4.5, e)); c = mix(c, haze(d.y).mul(1.08).add(vec3(.13, .12, .11).mul(env.day)), bank.mul(.42));
  return mix(sky, c.mul(env.storm.mul(.45).oneMinus()), seen.mul(env.storm.mul(.8).oneMinus())); // rain hides them, as it does in the monsoon
}
