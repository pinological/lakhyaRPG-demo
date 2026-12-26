// A plate of momos: three steamed dumplings on a sal-leaf plate, with a dab of red achar. Each is one closed skin gathered into a swirl of pleats at the top.
// The shading in the folds is painted into the points ('tint'), so it looks soft on a phone too.
import * as THREE from 'three/webgpu';
const { sin, cos, PI, max, min, sqrt, abs, exp, floor } = Math, T = PI * 2, clamp = (v) => max(0, min(1, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const DOUGH = [.93, .8, .6], FOLD = [.5, .3, .15], LEAF = [.055, .125, .025], RIB = [.16, .23, .06], ACHAR = [.62, .06, .012];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * clamp(t));
export function momos(low) {
  const P = [], N = [], C = [], I = [];
  // a skin over (u round, v up); points come from f, their light from the slope of the surface itself
  const skin = (nu, nv, f, col) => { const at = P.length / 3, e = 1e-3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = f(u, v), a = f(u + e, v), b = f(u - e, v), c = f(u, min(1, v + e)), d = f(u, max(0, v - e)), x = a.map((q, k) => q - b[k]), y = c.map((q, k) => q - d[k]), n = [y[1] * x[2] - y[2] * x[1], y[2] * x[0] - y[0] * x[2], y[0] * x[1] - y[1] * x[0]], l = Math.hypot(...n) || 1; P.push(...p); N.push(...(l > 1e-9 && v < .999 && v > .001 ? n.map((q) => q / l) : [0, v > .5 ? 1 : -1, 0])); C.push(...col(u, v, p)); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = at + j * (nu + 1) + i, b = a + nu + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } };
  const F = 13, dumpling = (ox, oz, r, turn, lean) => { // F folds, wound tighter towards the top, where they meet round a small dimple
    const prof = (v) => { const a = v * PI * .5; return v < .12 ? [.62 + .3 * smooth(0, .12, v), .0 + v * .5] : [(.92 + .08 * sin((v - .12) / .3 * PI) * (v < .42 ? 1 : 0)) * cos((max(0, v - .3) / .7) ** 1.25 * PI * .44), .06 + .8 * sin(clamp((v - .12) / .88) * PI * .5) ** .95 + .1 * smooth(.8, .97, v) - .13 * smooth(.95, 1, v)]; };
    const fold = (u, v) => { const k = sin((u * F + v * v * 2.1 + turn) * T); return 1 - abs(k) ** .65; }; // sharp valleys between plump pleats
    skin(low ? 39 : 65, low ? 10 : 18, (u, v) => { const [R, h] = prof(v), g = smooth(.22, .8, v), rr = r * (R * (1 - .13 * g * fold(u, v)) + .012 * sin(u * T * 2 + turn * 5)) * (v > .985 ? .35 : 1), a = u * T; return [ox + cos(a) * rr + lean * h * r * .16, .035 + h * r * .92, oz + sin(a) * rr]; },
      (u, v) => { const g = smooth(.15, .7, v), d = fold(u, v) * g; return mix(DOUGH, FOLD, d * .85 + smooth(.14, 0, v) * .75 + smooth(.93, 1, v) * .6).map((q) => q * (1 + .06 * sin(u * T * 3 + v * 9))); }); };
  dumpling(-.088, .05, .098, 0, 1); dumpling(.092, .042, .094, .31, -1); dumpling(.004, -.098, .1, .62, .4);
  // the leaf plate: a shallow dish, its rim folded by hand, ribs running out from the middle
  skin(low ? 22 : 36, 4, (u, v) => { const a = u * T, R = .02 + v * .235 * (1 + .035 * cos(a * 7)); return [cos(a) * R, .022 + v ** 4 * .05 + .006 * cos(a * 7) * v, sin(a) * R]; }, (u, v) => mix(mix(LEAF, RIB, abs(cos(u * T * 5.5)) ** 14 * .9), RIB, smooth(.9, 1, v) * .6).map((q) => q * (.5 + .6 * v)));
  skin(low ? 22 : 36, 1, (u, v) => { const a = -u * T, R = .02 + v * .235 * (1 + .035 * cos(a * 7)); return [cos(a) * R, .012 + v * .055, sin(a) * R]; }, () => LEAF.map((q) => q * .5));
  skin(low ? 10 : 16, 4, (u, v) => { const a = u * T, R = .052 * cos(v * PI * .5); return [.0 + cos(a) * R * 1.1, .03 + .03 * sin(v * PI * .5), .165 + sin(a) * R * .8]; }, (u, v) => mix(ACHAR, [1, .3, .06], v * .5));
  const g = new THREE.BufferGeometry(); g.setIndex(I); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(C, 3)); return g;
}
