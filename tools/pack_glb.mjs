// Rounds the numbers in a GLB to what the eye can tell apart (1 mm for places) and gzips it. node tools/pack_glb.mjs in.glb out.glb out.bin
import fs from 'node:fs'; import zlib from 'node:zlib';
const b = fs.readFileSync(process.argv[2]), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), o = 28 + n, K = { POSITION: 1024, TEXCOORD_0: 256, NORMAL: 64, _SHADE: 32 };
for (const m of j.meshes) for (const p of m.primitives) for (const k in p.attributes) { const a = j.accessors[p.attributes[k]], v = j.bufferViews[a.bufferView], c = a.count * { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type], s = o + (v.byteOffset || 0) + (a.byteOffset || 0); if (a.componentType !== 5126 || !K[k]) continue; for (let i = 0; i < c; i++) b.writeFloatLE(Math.round(b.readFloatLE(s + i * 4) * K[k]) / K[k], s + i * 4); }
fs.writeFileSync(process.argv[3], b); fs.writeFileSync(process.argv[4], zlib.gzipSync(b, { level: 9 })); console.log('raw', b.length, 'packed', fs.statSync(process.argv[4]).size);
