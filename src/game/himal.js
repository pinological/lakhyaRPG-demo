// The Himalaya behind the town: the real peaks at their true compass bearing (north is -z), worked out once by tools/build_himal.py. The picture
// holds slopes, snow and distance instead of colours, so the noon sun, a pink evening and the moon each light it in their own way. It is part of
// the sky's own shader: no extra draw, and it is in the reflections too.
import { Fn, If, texture, vec2, vec3, float, mix, smoothstep, clamp, atan, asin, sin, sqrt, dot, time, max } from 'three/tsl';
import { env } from './env.js';
import { noiseTex } from './lite.js';
const K = .6, LO = -1.5, HI = 25, H = 448, haze = (h) => mix(mix(vec3(.07, .08, .13), vec3(.5, .66, .86), env.day), vec3(.86, .5, .46), env.dusk.mul(.55)).mul(smoothstep(.0, .3, h).mul(-.18).add(1));
// above the highest summit nothing of this is worked out
export const himal = (map, d, sky) => Fn(() => { const c = sky.toVar(); If(d.y.lessThan(.43), () => { c.assign(snows(map, d, sky)); }); return c; })();
function snows(map, d, sky) {
  const e = asin(clamp(d.y, -.1, .5)).mul(57.2958), a = atan(d.x, d.z.negate()), u = a.add(sin(a).mul(K)).div(Math.PI * 2).add(.5), t = float(HI).sub(e).div(HI - LO).clamp(.6 / H, 1 - .6 / H);
  const A = texture(map, vec2(u, t.mul(-.5).add(1))).level(0).rgb, B = texture(map, vec2(u, t.mul(-.5).add(.5))).level(0).rgb, x = A.r.mul(2).sub(1), z = A.g.mul(2).sub(1), n = vec3(x, sqrt(max(x.mul(x).add(z.mul(z)).oneMinus(), .02)), z);
  const L = env.key, lit = mix(smoothstep(-.05, .85, dot(n, L)), smoothstep(.3, .98, dot(n, L)).mul(.95).add(.12), env.day.mul(env.dusk.oneMinus())), far = B.r, snow = A.b, seen = smoothstep(.3, .7, B.g).mul(smoothstep(24.6, 22, e));
  const bare = mix(mix(vec3(.045, .1, .05), vec3(.07, .105, .085), far.mul(2).min(1)), mix(vec3(.085, .085, .11), vec3(.2, .175, .17), B.b), smoothstep(.42, .62, far)), rock = mix(bare, vec3(.95, .97, 1), smoothstep(.18, .7, snow));
  // the last sun stays on the high snow after the valley has gone dark
  const high = smoothstep(7, 15, e).mul(snow), warm = mix(vec3(1.12, 1.06, .96), vec3(1.7, .6, .34), env.dusk), sun = mix(vec3(.3, .4, .72).mul(.62), warm, env.day).add(vec3(1, .42, .3).mul(high).mul(env.dusk).mul(.22)), fill = mix(vec3(.05, .065, .12), vec3(.2, .32, .56), env.day).mul(mix(float(1), float(.62), env.dusk)).mul(B.b.mul(.75).add(.35));
  let c = rock.mul(sun.mul(lit).mul(mix(float(1.1), float(.74), env.day.mul(env.dusk.oneMinus()))).add(fill));
  // air between: thin at the summits, thick at the feet
  const air = clamp(far.mul(.8).mul(smoothstep(15, 2, e).mul(.68).add(.17)).add(smoothstep(.4, .1, far).mul(.34).mul(env.day.mul(.6).add(.4))), 0, .85); c = mix(c, haze(d.y), air);
  // a slow bank of cloud lying between the near hills and the snows
  const m = noiseTex(), w = texture(m, vec2(u.mul(5).add(time.mul(.0011)), e.mul(.021))).level(0).g, w2 = texture(m, vec2(u.mul(13).sub(time.mul(.0017)), e.mul(.05).add(.3))).level(0).g, bank = smoothstep(.42, .72, w.mul(.68).add(w2.mul(.32))).mul(smoothstep(2.5, 6, e)).mul(smoothstep(13.5, 8, e)).mul(smoothstep(.4, .56, far)); c = mix(c, haze(d.y).mul(1.12).add(vec3(.16, .15, .14).mul(env.day)), bank.mul(.55));
  return mix(sky, c.mul(env.storm.mul(.45).oneMinus()), seen.mul(env.storm.mul(.8).oneMinus())); // rain hides them, as it does in the monsoon
}
