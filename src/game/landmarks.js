// The stupa and the Basantapur monuments, modelled in Blender (tools/build_landmarks.py). Each becomes a kind of prop, so drawing in
// batches, leaving out what is hidden, light, shadows and climbing all work on it like on any other building.
import * as THREE from 'three/webgpu';
export async function loadLandmarks(gl) { // gzipped to a third; browsers that cannot unpack it take the plain file
  const man = await (await fetch('/models/landmarks.json')).json(); let buf; if (typeof DecompressionStream !== 'undefined') { buf = await (await fetch('/models/landmarks.bin')).arrayBuffer(); if (new Uint8Array(buf)[0] === 0x1f) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); } else buf = await (await fetch('/models/landmarks.glb')).arrayBuffer();
  return { man, scene: (await gl.parseAsync(buf, '')).scene };
}
// every wall material reads the baked contact shading, so anything without it gets plain white
export const shaded = (g) => { if (!g.attributes._shade) g.setAttribute('_shade', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(1), 1)); return g; };
export function landmarks(W, { man, scene }) {
  const by = {}; scene.traverse((o) => { if (o.isMesh) (by[man[o.name] ? o.name : o.parent.name] ||= []).push(o); });
  for (const n in by) { W.proto[n] = by[n]; W.A.man[n] = { ...W.A.man[n], ...man[n] }; } for (const n in W.proto) if (!/_shards$/.test(n)) for (const o of W.proto[n]) shaded(o.geometry);
  // market goods have no recorded collapse of their own: a mat of vegetables bursts like a crate, a bead stall comes down like any stall
  for (const [n, as] of [['veg', 'crate'], ['pote', 'stall']]) { const { row, takes, shards } = W.A.man[as]; Object.assign(W.A.man[n], { row, takes, shards }); W.proto[n + '_shards'] = W.proto[as + '_shards']; }
}
