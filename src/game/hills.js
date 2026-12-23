// Forested hills round the town, so a cat on a rooftop looks out on a valley and not on nothing. Nobody can walk there.
// The trees are flat cards that turn to face the camera, the old racing-game trick: one draw for each side of the valley.
import * as THREE from 'three/webgpu';
import { attribute, texture, uv, vec2, vec3, float, positionGeometry, cameraPosition, normalize, mix } from 'three/tsl';
import { env, mobile } from './env.js';
const X0 = -40, X1 = 84, Z0 = -100, Z1 = 40; // the town
const away = (x, z) => Math.hypot(Math.max(X0 - x, 0, x - X1), Math.max(Z0 - z, 0, z - Z1));
const step = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const height = (x, z) => { const d = away(x, z); return step(3, 46, d) * (15 + 6 * Math.sin(x * .061 + 1.7) * Math.cos(z * .047) + 3 * Math.sin((x + z) * .13)) - .3; };
// four trees painted once: two pines and two broad crowns
function atlas(rnd) {
  const W = 128, H = 192, c = document.createElement('canvas'); c.width = W * 4; c.height = H; const g = c.getContext('2d');
  const blob = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  for (let k = 0; k < 4; k++) { const mid = W * k + W / 2, pine = k < 2; g.fillStyle = '#3a2a1c'; g.fillRect(mid - 5, H - 44, 10, 44);
    for (let i = 0; i < 420; i++) { const t = i / 420, y = pine ? 10 + t * (H - 40) : 22 + rnd() * 112, half = pine ? 4 + t * 50 * (.75 + .25 * Math.sin(t * 34)) : Math.sqrt(Math.max(0, 1 - ((y - 78) / 64) ** 2)) * 56, x = mid + (rnd() * 2 - 1) * half;
      const lit = .5 + (mid - x) / 150 + (1 - y / H) * .45 + rnd() * .25; blob(x, y + (pine ? rnd() * 7 : 0), pine ? 6 + rnd() * 5 : 8 + rnd() * 7, `hsl(${(k % 2 ? 96 : 122) + rnd() * 16} ${34 + rnd() * 14}% ${9 + lit * 17}%)`); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function hills(scene) {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const light = mix(mix(vec3(.3, .42, .75), vec3(1.25, 1.22, 1.1), env.day), vec3(1.3, .75, .45), env.dusk.mul(.6)).mul(env.storm.mul(.4).oneMinus());
  { const C = 5, NX = 52, NZ = 56, g = new THREE.PlaneGeometry(NX * C, NZ * C, NX, NZ).rotateX(-Math.PI / 2).translate(22, 0, -30), p = g.attributes.position, idx = [];
    for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
    for (let i = 0; i < g.index.count; i += 3) { const a = g.index.getX(i), b = g.index.getX(i + 1), c = g.index.getX(i + 2); if ([a, b, c].some((v) => away(p.getX(v), p.getZ(v)) > 0)) idx.push(a, b, c); }
    g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.MeshBasicNodeMaterial(); m.colorNode = vec3(.028, .056, .026).mul(light).mul(attribute('normal', 'vec3').x.mul(.5).add(1)); const h = new THREE.Mesh(g, m); scene.add(h); }
  const map = atlas(rnd), sides = [[], [], [], []], N = mobile ? 1500 : 2600;
  for (let n = 0, tries = 0; n < N && tries < N * 6; tries++) { const x = -108 + rnd() * 260, z = -170 + rnd() * 280, d = away(x, z); if (d < 4 || d > 58 || rnd() < d / 90) continue; n++; sides[Math.abs(x - 22) / 62 > Math.abs(z + 30) / 70 ? (x > 22 ? 0 : 1) : z > -30 ? 2 : 3].push([x, height(x, z) - .4, z, 3 + rnd() * 2.6, (rnd() * 4) | 0]); }
  // groves on the empty ground inside the valley, where no street or court stands
  for (const [x0, x1, z0, z1, k, side] of [[41, 84, -42, 40, 260, 0], [-40, -26, -99, -45, 80, 1], [27, 40, -99, -97, 20, 3]]) for (let n = 0; n < k * (mobile ? .6 : 1); n++) sides[side].push([x0 + rnd() * (x1 - x0), 0, z0 + rnd() * (z1 - z0), 2.8 + rnd() * 2.4, (rnd() * 4) | 0]);
  for (const L of sides) { if (!L.length) continue; const quad = new THREE.PlaneGeometry(.7, 1).translate(0, .5, 0), g = new THREE.InstancedBufferGeometry(); g.index = quad.index; for (const k of ['position', 'uv', 'normal']) g.setAttribute(k, quad.attributes[k]);
    g.setAttribute('root', new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap((t) => t.slice(0, 3))), 3)); g.setAttribute('kind', new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap((t) => [t[3], t[4]])), 2)); g.instanceCount = L.length;
    g.boundingSphere = new THREE.Sphere(); new THREE.Box3().setFromPoints(L.map((t) => new THREE.Vector3(t[0], t[1], t[2]))).expandByScalar(7).getBoundingSphere(g.boundingSphere);
    const root = attribute('root', 'vec3'), kind = attribute('kind', 'vec2'), to = cameraPosition.sub(root), right = normalize(vec3(to.z, 0, to.x.negate()));
    const m = new THREE.MeshBasicNodeMaterial({ alphaTest: .45 }); m.positionNode = root.add(right.mul(positionGeometry.x.mul(kind.x))).add(vec3(0, positionGeometry.y.mul(kind.x), 0));
    const t = texture(map, vec2(uv().x.add(kind.y).div(4), uv().y)); m.colorNode = t.rgb.mul(light).mul(float(.65).add(uv().y.mul(.7))); m.opacityNode = t.a; scene.add(new THREE.Mesh(g, m)); }
}
