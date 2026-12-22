// Buildings and monuments drawn in code, in the same materials as the models. Each one becomes a kind of prop, so drawing in batches,
// leaving out what is hidden, light, shadows and climbing all work on it like on any other building.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const P = Math.PI;
class Kit {
  constructor() { this.g = {}; }
  add(mat, geo) { (this.g[mat] ||= []).push(geo.index ? geo.toNonIndexed() : geo); return this; }
  // a box whose texture is measured in metres. y is its foot
  box(mat, w, h, d, x = 0, y = 0, z = 0, ry = 0) { const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) Math.abs(n.getY(i)) > .5 ? u.setXY(i, p.getX(i), p.getZ(i)) : u.setXY(i, Math.abs(n.getX(i)) > .5 ? p.getZ(i) : p.getX(i), p.getY(i)); return this.add(mat, g.translate(x, y + h / 2, z).rotateY(ry)); }
  // a turned shape from [radius, height] points
  turn(mat, pts, seg = 28, x = 0, z = 0, ry = 0) { const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 6, u.getY(i) * 3); return this.add(mat, g.translate(x, 0, z).rotateY(ry)); }
  ball(mat, r, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, a = 10, b = 7) { return this.add(mat, new THREE.SphereGeometry(r, a, b).scale(sx, sy, sz).translate(x, y, z).rotateY(ry)); }
  done(W, name, hx, hz, height) { W.proto[name] = Object.entries(this.g).map(([m, l]) => ({ geometry: mergeGeometries(l), material: { name: m } })); W.A.man[name] = { ...W.A.man[name], half: [hx, hz], height }; }
}
// a whitewashed stupa: round base with a yellow lotus band, dome, four golden niches, thirteen rings and a crown
function stupa(W) {
  const k = new Kit(); k.turn('saffron', [[1.01, 0], [1.02, .05], [.98, .14], [.94, .15]], 32); for (let i = 0; i < 26; i++) k.ball('saffron', .1, 0, .085, .975, i / 26 * P * 2, 1.05, .72, .5, 6, 4);
  k.turn('lime', [[.95, .1], [.95, .33], [1, .36], [1, .42], [.9, .46], [.87, .6], [.8, .63], [.8, .72], [.79, .84], [.755, 1.02], [.68, 1.2], [.55, 1.36], [.38, 1.46], [.2, 1.5], [0, 1.5]], 36);
  k.turn('saffron', [[.8, .62], [.825, .63], [.825, .7], [.8, .71]], 32); k.box('lime', .42, .07, .42, 0, 1.46).box('lime', .32, .17, .32, 0, 1.52).box('lime', .42, .045, .42, 0, 1.69).box('lime', .34, .04, .34, 0, 1.735);
  const ring = []; for (let i = 0; i < 13; i++) { const r = .185 - i * .0085, y = 1.77 + i * .052; ring.push([r * .82, y], [r, y + .013], [r, y + .037], [r * .82, y + .052]); } k.turn('clay', ring, 18); k.turn('gold', [[.07, 2.44], [.075, 2.56], [.15, 2.6], [.165, 2.68], [.14, 2.74], [.155, 2.77], [.09, 2.83], [.045, 2.87], [.055, 2.91], [.02, 2.97], [0, 3.08]], 18);
  for (let i = 0; i < 4; i++) { const a = i * P / 2, z = .8; k.box('gold', .36, .06, .24, 0, .46, z, a).box('gold', .3, .34, .16, 0, .52, z - .02, a).box('gold', .055, .3, .07, -.115, .52, z + .07, a).box('gold', .055, .3, .07, .115, .52, z + .07, a).box('wood', .18, .25, .02, 0, .54, z + .062, a).box('gold', .38, .04, .26, 0, .84, z, a).box('gold', .28, .045, .2, 0, .88, z, a).box('gold', .18, .045, .14, 0, .925, z, a); k.ball('lime', .055, 0, 1, z, a, 1, 1, 1, 8, 6); k.add('gold', new THREE.ConeGeometry(.026, .1, 8).translate(0, 1.09, z).rotateY(a)); k.ball('gold', .055, 0, .585, z + .085, a, 1.15, .65, .5, 8, 5).ball('gold', .04, 0, .65, z + .085, a, .9, 1.1, .5, 8, 5).ball('gold', .026, 0, .713, z + .087, a, 1, 1.15, .7, 8, 5); } // each niche holds a small seated figure
  k.done(W, 'chaitya', 1, 1, 3);
}
export function landmarks(W) { stupa(W); }
