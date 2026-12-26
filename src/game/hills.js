// Forested hills round the town, so a cat on a rooftop looks out on a valley and not on nothing. Nobody can walk there.
// The trees are flat cards that turn to face the camera, the old racing-game trick: one draw for each side of the valley.
import * as THREE from 'three/webgpu';
import { attribute, texture, uv, vec2, vec3, float, positionGeometry, positionWorld, sin, cameraPosition, normalize, mix } from 'three/tsl';
import { env, mobile, low, least, HILL, OLD } from './env.js';
import { onRoad } from './light.js';
const X0 = -83, X1 = 84, Z0 = -100, Z1 = 40; // the town
const away = (x, z) => Math.hypot(Math.max(X0 - x, 0, x - X1), Math.max(Z0 - z, 0, z - Z1));
// where streets and courts stand, [x0, x1, z0, z1]; everything else inside the valley is grown over
const BUILT = [[-37, 37, -37, 37], [-5, 9, -48, -35], [-24, 28, -96, -35], [28, 33, -76, -64], [31, 83, -96, -44], [42, 82, -46, 35.5], [-79, -29, -95, -45], [-83, -34, -33, 17], [-61, -51, -47, -31], [-31, -21, -76, -64]];
const bare = (x, z) => !BUILT.some(([a, b, c, d]) => x > a && x < b && z > c && z < d);
// the alleys behind the square's own houses
const alley = (x, z) => { const m = Math.max(Math.abs(x), Math.abs(z)); return m > 29.4 && m < 32.8 && !(z < 0 && Math.abs(x - 1.9) < 8) && !(x < 0 && Math.abs(z - OLD.west) < 6.5); };
const step = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const height = (x, z) => { const d = away(x, z); return step(3, 46, d) * (15 + 6 * Math.sin(x * .061 + 1.7) * Math.cos(z * .047) + 3 * Math.sin((x + z) * .13)) - .3; };
// Four trees painted once from the photographs of real fronds the big trees are made of: two chir pines and two broad crowns.
// Dark sprays go on first and lit ones last, so a crown has depth and a ragged edge instead of the outline of a ball
const FRONDS = [[330, 55, 660, 430], [30, 330, 400, 385], [250, 600, 660, 420]]; // where they lie in the picture: x, y, w, h
function atlas(rnd, leaves) {
  const W = low ? 128 : 192, H = W * 1.5, c = document.createElement('canvas'); c.width = W * 4; c.height = H; const g = c.getContext('2d'), u = W / 128;
  // the fronds once in each depth of shade
  const S = 160, shades = [.2, .34, .52, .74, 1].map((k) => FRONDS.map(([x, y, w, h]) => { const o = document.createElement('canvas'); o.width = S; o.height = Math.round(S * h / w); const q = o.getContext('2d'); q.drawImage(leaves, x, y, w, h, 0, 0, S, o.height); q.globalCompositeOperation = 'source-atop'; q.fillStyle = `rgba(${10 + k * 8},${22 + k * 16},14,${1 - k * .8})`; q.fillRect(0, 0, S, o.height); return o; }));
  const spray = (x, y, len, an, k) => { const o = shades[k][(rnd() * 3) | 0]; g.save(); g.translate(x, y); g.rotate(an); g.drawImage(o, -len / 2, -len * .32, len, len * .64); g.restore(); };
  for (let t = 0; t < 4; t++) { g.save(); g.beginPath(); g.rect(W * t + 1, 0, W - 2, H); g.clip(); g.translate(W * t + W / 2, 0); g.scale(u, u); const h = 192;
    g.strokeStyle = '#2c2118'; g.lineCap = 'round'; const limb = (x0, y0, x1, y1, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2 + (rnd() - .5) * 6, (y0 + y1) / 2, x1, y1); g.stroke(); };
    if (t < 2) { limb(0, h, 0, 14, 5); // a pine: whorls of branches with tufts of long needles, sky between them
      for (let i = 0; i < 15; i++) { const y = 150 - i * 9.4, r = (55 - i * 3.75) * (.72 + rnd() * .34); for (const s of [-1, 1]) for (let b = 0; b < 2; b++) { const x = s * r * (b ? .55 + rnd() * .2 : 1), e = y - 4 - rnd() * 9 + (b ? 7 : 0); limb(0, y + 8, x, e, 1.6); for (let m = 0; m < 5; m++) { const v = .3 + m * .18, tx = x * v + (rnd() - .5) * 6, ty = y + 8 + (e - y - 8) * v; const lit = .3 + rnd() * .35 - s * .12 + (b ? 0 : .1); g.lineWidth = 1.1; for (let n = 0; n < 15; n++) { const a = -Math.PI / 2 + (rnd() - .5) * 3.6, l = (6 + rnd() * 6) * (1 - i * .035); g.strokeStyle = `hsl(${86 + rnd() * 22} ${30 + rnd() * 14}% ${8 + (lit + rnd() * .25) * 26}%)`; g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx + Math.cos(a) * l, ty + Math.sin(a) * l); g.stroke(); } } g.strokeStyle = '#2c2118'; } } }
    else { limb(0, h, (rnd() - .5) * 8, 96, 8); const lobes = []; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + rnd(), d = i ? .7 + rnd() * .35 : 0, x = Math.cos(a) * (t < 3 ? 38 : 33) * d, y = 72 + Math.sin(a) * (t < 3 ? 34 : 44) * d; lobes.push([x, y, 12 + rnd() * 8]); limb(0, 116, x, y, 2.6); }
      for (let k = 0; k < 5; k++) for (const [x, y, r] of lobes) for (let i = 0; i < 9 - k; i++) { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * r * (1.2 - k * .17), px = x + Math.cos(a) * d - k * 1.3, py = y + Math.sin(a) * d * .8 - k * 3 + 4; /* each clump is lit on top and stays dark below */ spray(px, py, 21 + rnd() * 11 - k * 1.5, Math.atan2(py - y, px - x) + (rnd() - .5) * 1.2, k); } }
    g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function hills(scene, leaves) {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const light = mix(mix(vec3(.3, .42, .75), vec3(1.25, 1.22, 1.1), env.day), vec3(1.3, .75, .45), env.dusk.mul(.6)).mul(env.storm.mul(.4).oneMinus());
  { const C = 5, NX = 62, NZ = 56, g = new THREE.PlaneGeometry(NX * C, NZ * C, NX, NZ).rotateX(-Math.PI / 2).translate(-3, 0, -30), p = g.attributes.position, idx = [];
    for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
    for (let i = 0; i < g.index.count; i += 3) { const a = g.index.getX(i), b = g.index.getX(i + 1), c = g.index.getX(i + 2); if ([a, b, c].some((v) => away(p.getX(v), p.getZ(v)) > 0)) idx.push(a, b, c); }
    g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.MeshBasicNodeMaterial(); m.colorNode = vec3(.028, .056, .026).mul(light).mul(attribute('normal', 'vec3').x.mul(.5).add(1)); const h = new THREE.Mesh(g, m); scene.add(h); }
  const map = atlas(rnd, leaves), sides = [[], [], [], []], N = least ? 700 : low ? 1100 : mobile ? 1750 : 3000;
  for (let n = 0, tries = 0; n < N && tries < N * 6; tries++) { const x = -152 + rnd() * 304, z = -170 + rnd() * 280, d = away(x, z); if (d < 4 || d > 58 || rnd() < d / 90) continue; n++; sides[Math.abs(x) / 84 > Math.abs(z + 30) / 70 ? (x > 0 ? 0 : 1) : z > -30 ? 2 : 3].push([x, height(x, z) - .4, z, 3 + rnd() * 2.6, (rnd() * 4) | 0]); }
  // woods over every bare patch in the valley, and saplings down the alleys, each on a little grass
  const side = (x, z) => (Math.abs(x) / 84 > Math.abs(z + 30) / 70 ? (x > 0 ? 0 : 1) : z > -30 ? 2 : 3), grass = [];
  for (let z = Z0 - 8; z < Z1 + 8; z += 2) for (let x = X0 - 8; x < X1 + 8; x += 2) if ((bare(x + 1, z + 1) || alley(x + 1, z + 1)) && ![[0, 0], [2, 0], [0, 2], [2, 2], [1, 1]].some(([a, b]) => onRoad(x + a, z + b))) grass.push(x, z);
  for (let z = Z0 - 6; z < Z1 + 6; z += 3.6) for (let x = X0 - 6; x < X1 + 6; x += 3.6) { const u = x + rnd() * 3, v = z + rnd() * 3; if (bare(u, v) && bare(u - 1, v - 1) && bare(u + 1, v + 1)) sides[side(u, v)].push([u, 0, v, 2.8 + rnd() * 2.6, (rnd() * 4) | 0]); }
  for (let t = -31; t < 31; t += 2.3) for (const [u, v] of [[t, 31.1], [t, -31.1], [31.1, t], [-31.1, t]]) if (alley(u, v)) sides[side(u, v)].push([u + rnd() - .5, 0, v + rnd() - .5, 2.2 + rnd() * 1.4, (rnd() * 4) | 0]);
  // a belt of trees round the shoulders of Swayambhu hill, as on the real one, open to the north where the mountains are
  for (let z = -1; z < 35; z += 2.3) for (const x of [42.6, 81.4]) sides[side(x, z)].push([x + rnd() * 1.6 - .8, HILL.top - .2, z + rnd(), 3 + rnd() * 2, (rnd() * 4) | 0]); for (let x = 44; x < 81; x += 2.1) sides[2].push([x + rnd(), HILL.top - .2, 34.6 + rnd(), 3.2 + rnd() * 2.2, (rnd() * 4) | 0]); for (let x = 57; x < 82; x += 1.7) sides[side(x, -43.7)].push([x + rnd(), 0, -43.75, 2.8 + rnd() * 2.6, (rnd() * 4) | 0]); for (const x of [44.6, 47.2, 77, 79.6]) sides[side(x, -7)].push([x, HILL.low - .1, -7.4 + rnd() * 2, 2.6 + rnd(), (rnd() * 4) | 0]);
  { const q = [], ix = []; for (let i = 0; i < grass.length; i += 2) { const x = grass[i], z = grass[i + 1], n = q.length / 3; q.push(x, .09, z, x, .09, z + 2, x + 2, .09, z + 2, x + 2, .09, z); ix.push(n, n + 1, n + 2, n, n + 2, n + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.setIndex(ix); g.computeVertexNormals(); g.computeBoundingSphere(); const m = new THREE.MeshBasicNodeMaterial({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), w = positionWorld.xz; m.colorNode = vec3(.034, .066, .028).mul(light).mul(sin(w.x.mul(1.7)).mul(sin(w.y.mul(2.3))).mul(.22).add(1)); scene.add(new THREE.Mesh(g, m)); }
  for (const L of sides) { if (!L.length) continue; const quad = new THREE.PlaneGeometry(.7, 1).translate(0, .5, 0), g = new THREE.InstancedBufferGeometry(); g.index = quad.index; for (const k of ['position', 'uv', 'normal']) g.setAttribute(k, quad.attributes[k]);
    g.setAttribute('root', new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap((t) => t.slice(0, 3))), 3)); g.setAttribute('kind', new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap((t) => [t[3], t[4]])), 2)); g.instanceCount = L.length;
    g.boundingSphere = new THREE.Sphere(); new THREE.Box3().setFromPoints(L.map((t) => new THREE.Vector3(t[0], t[1], t[2]))).expandByScalar(7).getBoundingSphere(g.boundingSphere);
    const root = attribute('root', 'vec3'), kind = attribute('kind', 'vec2'), to = cameraPosition.sub(root), right = normalize(vec3(to.z, 0, to.x.negate()));
    const m = new THREE.MeshBasicNodeMaterial({ alphaTest: .45 }); m.positionNode = root.add(right.mul(positionGeometry.x.mul(kind.x))).add(vec3(0, positionGeometry.y.mul(kind.x), 0));
    const t = texture(map, vec2(uv().x.add(kind.y).div(4), uv().y)); m.colorNode = t.rgb.mul(light).mul(float(.65).add(uv().y.mul(.7))); m.opacityNode = t.a; scene.add(new THREE.Mesh(g, m)); }
}
