// What makes a figure belong to the place it stands in: warm light from the lanterns on the side that faces them, a bright edge where the moon or
// the low sun catches it from behind, and feet a little darker than the head. Added on top of the ordinary lighting, for everyone alike.
import { dot, mix, normalView, normalWorld, positionViewDirection, positionWorld, smoothstep, varying, vec3, vec4 } from 'three/tsl';
import { env, mobile } from './env.js';
// all six lanterns are added up at the corners of the mesh into one direction and one amount, so a pixel pays for a single lamp
const lamps = () => { let s = vec4(0); for (let i = 0; i < 6; i++) { const l = env.lamps.element(i), d = vec3(l.x, 1.7, l.y).sub(positionWorld), q = dot(d, d), w = l.z.mul(smoothstep(110, 12, q)).div(q.mul(.4).add(1)); s = s.add(vec4(d.div(q.sqrt().max(.1)).mul(w), w)); } const v = varying(s); return vec3(1, .42, .12).mul(dot(normalWorld, v.xyz).mul(.6).add(v.w.mul(.4)).max(0)).mul(env.day.oneMinus()); };
export const stand = (h = 1.1) => smoothstep(-.1, h, positionWorld.y).mul(.42).add(.58); // multiplies the colour
export function lit(alb, k = 1) {
  const edge = normalView.dot(positionViewDirection).abs().oneMinus(), side = smoothstep(-.15, .75, dot(normalWorld, env.key)), key = mix(vec3(.5, .68, 1.35), mix(vec3(.95, .85, .66), vec3(1.7, .72, .3), env.dusk), env.day).mul(env.storm.mul(.6).oneMinus());
  const back = key.mul(edge.pow(3)).mul(side).mul(alb.mul(1.4).add(.05)).mul(k); return mobile ? back.add(alb.mul(lamps()).mul(.55)) : back; // the full picture has real lamps
}
