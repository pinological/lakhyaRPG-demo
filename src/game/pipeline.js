// Pre-pass -> SSGI + stochastic SSR -> lit beauty -> TRAA -> bloom -> grade
import * as THREE from 'three/webgpu';
import { pass, mrt, normalView, metalness, roughness, velocity, velocityViewZ, screenUV, sample, packNormalToOctahedral, unpackOctahedralToNormal, vec2, vec3, vec4, float, uniform, mix, smoothstep, rtt, luminance, renderOutput, builtinIndirectDiffuseContext, builtinIndirectSpecularContext, interleavedGradientNoise, screenCoordinate, Fn, If } from 'three/tsl';
import { ssgi } from 'three/addons/tsl/display/SSGINode.js';
import { ssr } from 'three/addons/tsl/display/SSRNode.js';
import { reprojectedBeauty } from 'three/addons/tsl/display/ReprojectedBeautyNode.js';
import { temporalReproject } from 'three/addons/tsl/display/TemporalReprojectNode.js';
import { recurrentDenoise } from 'three/addons/tsl/display/RecurrentDenoiseNode.js';
import { temporalDenoise } from 'three/addons/tsl/display/DenoiseNode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';

import { env, handheld } from './env.js';
import { softGlow } from './glow.js';
import { rays } from './rays.js';
export const grade = { heat: uniform(0), flash: uniform(0), rush: uniform(0) };
// a little speed blur, only in a dash or a leap and only towards the edges: he and what is in front of him stay sharp. Off on phones, and free while nobody dashes
const rush = (t) => handheld ? t : Fn(() => { const c = t.toVar(); If(grade.rush.greaterThan(.01), () => { const q = screenUV.sub(.5), step = q.mul(smoothstep(.16, .62, q.length())).mul(grade.rush).mul(-.0095); for (let i = 1; i < 6; i++) c.addAssign(t.sample(screenUV.add(step.mul(i)))); c.divAssign(6); }); return c; })();

export function buildPipeline(renderer, scene, camera, quality) {
  const pipe = new THREE.RenderPipeline(renderer), made = [], keep = (n) => { made.push(n); return n; };
  // three frees only the pipeline's own quad. Every pass and effect holds screen-sized pictures of its own, so each is let go by name,
  // or a change of level leaves the old one's few hundred megabytes on the graphics card until the browser gives up
  const free = pipe.dispose.bind(pipe); pipe.dispose = () => { for (const n of made) { n.dispose?.(); n.renderTarget?.dispose(); } made.length = 0; free(); };
  pipe.outputColorTransform = false;
  if (quality === 'low' || quality === 'min') { const flat = keep(pass(scene, camera)), col = flat.getTextureNode('output'); finish(pipe, quality === 'min' ? col.rgb : col.rgb.add(keep(softGlow(col, .24, .96)).rgb)); pipe.nodes = {}; return pipe; }
  if (quality === 'lite') { // one pass over the scene, a quarter-size glow, then the grade
    const flat = keep(pass(scene, camera, { samples: 4 })), col = flat.getTextureNode('output'), gl = keep(/[?&]oldglow/.test(location.search) ? bloom(col, .24, .6, .96).setResolutionScale(.25) : softGlow(col, .24, .96)); finish(pipe, rush(col).rgb.add(gl.rgb).add(keep(rays(col, camera)).rgb)); pipe.nodes = {}; return pipe;
  }
  const pre = keep(pass(scene, camera));
  pre.transparent = false;
  pre.setMRT(mrt({ output: packNormalToOctahedral(normalView), metalrough: vec2(metalness, roughness), velocity: vec3(velocity, velocityViewZ) }));
  const nTex = pre.getTexture('output'); nTex.format = THREE.RGFormat; nTex.minFilter = nTex.magFilter = THREE.NearestFilter;
  const depth = pre.getTextureNode('depth'), rawNormal = pre.getTextureNode(), vel = pre.getTextureNode('velocity'), mr = pre.getTextureNode('metalrough');
  const mrTex = pre.getTexture('metalrough'); mrTex.type = THREE.UnsignedByteType; mrTex.format = THREE.RGFormat;
  pre.getTexture('velocity').format = THREE.RGBAFormat;
  const decode = (v) => unpackOctahedralToNormal(v.rg), normal = sample((uv) => decode(rawNormal.sample(uv)));

  const beauty = keep(pass(scene, camera)), color = beauty.getTextureNode('output');
  const gi = quality !== 'fast', refl = quality === 'ultra';
  let ctx = null; const nodes = {};
  if (gi) {
    const history = keep(rtt(keep(reprojectedBeauty(beauty, pre))));
    if (refl) {
      const s = keep(ssr(history, depth, normal, { camera, stochastic: true, roughnessNode: mr.g }));
      s.maxDistance.value = 14; s.thickness.value = .35; s.quality.value = .3; s.resolutionScale = .5; s.maxLuminance.value = 6;
      const hit = s.getHitDistanceNode();
      const tr = keep(temporalReproject(s, depth, rawNormal, vel, camera, { mode: 'specular', accumulate: false, normalDecode: decode, hitDistance: hit }));
      const dn = keep(recurrentDenoise(tr, camera, { depth, normal, raw: s, hitDistance: hit, metalRoughness: mr, mode: 'specular', accumulate: true }));
      tr.setHistoryTexture(dn); nodes.ssr = s;
      ctx = builtinIndirectSpecularContext(dn.getTextureNode().sample(screenUV));
    }
    const g = keep(ssgi(history, depth, normal, camera));
    g.sliceCount.value = 1; g.stepCount.value = 10; g.radius.value = 9; g.giIntensity.value = 5; g.aoIntensity.value = 1.15; g.thickness.value = .8; g.resolutionScale = .5; nodes.gi = g;
    const d = keep(temporalDenoise(vec4(g.getGINode().rgb, g.getAONode().r), { depth, normal, camera, velocity: vel, alpha: true }));
    const c = d.getTextureNode ? d.getTextureNode().sample(screenUV) : d;
    ctx = builtinIndirectDiffuseContext(vec4(c.rgb.mul(Math.PI), c.a.oneMinus()), ctx);
    beauty.contextNode = ctx;
  }
  const aa = keep(traa(color, depth, vel, camera));
  const glow = keep(bloom(aa, .24, .6, .96));
  finish(pipe, rush(aa.getTextureNode()).rgb.add(glow.rgb).add(keep(rays(aa.getTextureNode(), camera)).rgb)); pipe.nodes = nodes; pipe.depthNode = depth;
  return pipe;
}
function finish(pipe, c) {
  const q = screenUV.sub(.5), v = smoothstep(.95, .25, q.length());
  c = c.mul(mix(mix(float(.5), float(.8), env.day), float(1), v));
  c = c.add(vec3(1, .28, .05).mul(grade.heat).mul(v.oneMinus()).mul(.5)).add(vec3(1, .6, .3).mul(grade.flash));
  // by day: shadows lifted to a soft violet, light gently spread, the way a painted film background looks
  const l0 = luminance(c), soft = env.day; c = c.add(vec3(.032, .03, .05).mul(smoothstep(.34, 0, l0)).mul(soft)).mul(mix(float(1), smoothstep(0, .5, l0).mul(-.1).add(1.17), soft)); c = mix(c, vec3(1, .94, .84), smoothstep(.55, 1.6, l0).mul(.1).mul(soft));
  const l = luminance(c); c = mix(vec3(l), c, mix(float(1.1), float(1.2), env.day));
  c = c.mul(mix(mix(vec3(.92, .97, 1.12), vec3(1.05, 1, .93), smoothstep(0, .5, l)), mix(vec3(.96, .98, 1.05), vec3(1.04, 1.005, .95), smoothstep(0, .6, l)), env.day));
  const out = renderOutput(vec4(c, 1));
  pipe.outputNode = vec4(out.rgb.add(interleavedGradientNoise(screenCoordinate.xy).sub(.5).div(200)), 1);
}
