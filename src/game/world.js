import * as THREE from 'three/webgpu';
import { attribute, uniform, texture, textureLoad, ivec2, vec2, vec3, vec4, float, int, mix, smoothstep, positionLocal, normalLocal, positionWorld, transformNormalToView, normalMap, cross, floor, min, clamp, uv, mx_noise_float, mx_fractal_noise_float, sin, time, normalize, normalView, interleavedGradientNoise, screenCoordinate, bool, positionView, fract, length, abs, cameraViewMatrix, cameraPosition, varying } from 'three/tsl';
import { sfx, from } from './audio.js';
import { T } from './fx.js';
import { env, h2, mobile, lampAt } from './env.js';
import { noiseTex } from './lite.js';
import { TREES, DURBAR, HILL, ASON, INDRA, OLD } from './env.js';
import { areaAt, LAMPS } from './areas.js';
import { Field, skyAt, bounceAt, squareMirror, goldMirror, probeK, paintAt } from './light.js';
import { Cull } from './cull.js';
import { landmarks } from './landmarks.js';
import { Parkour, LANE, COURT } from './parkour.js';

const HP = { veg: 1, pote: 1, pot: 1, urn: 1, crate: 1, lantern: 2, wall: 2, stall: 1, chaitya: 3, bell: 3, shrine: 4, pagoda: 8 }, LIM = 32;
// how much of its box a thing really fills at the height of a body: [across, deep]
const BODY = [[.92, .92], [.98, .98]], SLIM = { stall: [.88, .64], bell: [.8, .9], lantern: [.74, .74], column: [.76, .76] };
const ZONES = [[-30.5, 30.5, -30.5, 30.5], [LANE - 2.45, LANE + 2.45, -47, -30], [COURT.x - 24, COURT.x + 24, COURT.z - 24, -46.5], [COURT.x + 22, DURBAR.x - 22, DURBAR.z - 2.45, DURBAR.z + 2.45], [DURBAR.x - 24, DURBAR.x + 24, DURBAR.z - 24, DURBAR.z + 24], [HILL.gate - 2.4, HILL.gate + 2.4, -49, -40], [43.2, 80.8, -42.4, -14.2], [44, 80, -15, 33],
  [ASON.x - 24, ASON.x + 24, ASON.z - 24, ASON.z + 24], [ASON.x + 22, COURT.x - 22, COURT.z - 2.45, COURT.z + 2.45], [OLD.gate - 2.45, OLD.gate + 2.45, -47, -30], [INDRA.x - 24, INDRA.x + 24, INDRA.z - 24, INDRA.z + 24], [INDRA.x + 22, -26, OLD.west - 2.3, OLD.west + 2.3]];
const rnd = (s) => () => ((s = Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5 | 0), ((s ^ (s >>> 14)) >>> 0) / 4294967296);

const NONE = [];
export class World {
  constructor(scene, fx, A) { this.scene = scene; this.fx = fx; this.props = []; this.broken = 0; this.dirty = 1; this.A = A; this.onBreak = () => {}; this.onArea = () => {}; this.onGate = () => {}; this.breached = false; this.barred = false; this.trees = []; this.solids = []; this.street = []; this._mats(); this._ground(); this._prototypes(); landmarks(this, A.marks); this._layout(); this.park = new Parkour(this, scene); this.blocks = [...this.props, ...this.solids]; this.park.finish(); this.field = new Field(this); this.cull = new Cull(this.field); this._batch(); }
  // scenery outside the square: drawn with the rest, solid, climbable. What has a recorded collapse (HP) can be broken there too; houses and the great monuments stand
  fix(name, x, z, ry = 0, sc = 1, y0 = 0) { if (HP[name]) return this.last = this.add(name, x, z, ry, sc, y0); const d = this.A.man[name], o = new THREE.Object3D(); o.position.set(x, y0, z); o.rotation.y = ry; o.scale.setScalar(sc); o.updateMatrix(); (this.far[name] ||= []).push(o.matrix.clone()); this.solids.push({ name, x, z, y0, ry, sc, c: Math.cos(ry), n: Math.sin(ry), hx: d.half[0] * sc, hz: d.half[1] * sc, h: d.height * sc + y0, state: 0, solid: 1, core: name === 'shrine' || name === 'pagoda' ? 1 : 0, s: {} }); return this.last = this.solids.at(-1); }
  // how far a cat may roam by day: the nearest spot inside the square, the lane, the temple court, the passage or the Basantapur court
  fence(x, z) { const c = THREE.MathUtils.clamp; let b = null, m = 1e9; for (const [x0, x1, z0, z1] of ZONES) { const u = c(x, x0, x1), v = c(z, z0, z1), d = (u - x) ** 2 + (v - z) ** 2; if (d < m) { m = d; b = [u, v]; if (!d) break; } } return b; }
  _mats() {
    const { tex, shatter, man } = this.A, S = { brick: ['brick', .5], plaster: ['plaster', .45, 0xd8c6ae], lime: ['stone', .5, 0xffffff], roof: ['roof', .6, 0xb87a5e], wood: ['wood', .9, 0xb08058], stone: ['stone', .5, 0xb0a89c] };
    this.maxFrame = man.pot.frames - 1; const W = 1 + man.pot.frames * 2, H = shatter.length / 4 / W; // man[k].row: where its first recording starts (tools/record_collapses.py)
    const st = new THREE.DataTexture(shatter, W, H, THREE.RGBAFormat, THREE.HalfFloatType); st.needsUpdate = true;
    const u = (k) => uniform(0).onObjectUpdate(({ object }) => object.userData.s?.[k] ?? 0);
    // Recorded collapse, four different ones for every prop: a 15 FPS table of shard poses. The GPU blends neighbouring frames, so there is no CPU physics.
    const f = u('frame'), r = int(u('row')).add(int(attribute('_shard', 'float').add(.5))), f0 = floor(f), k = f.sub(f0), at = (x) => textureLoad(st, ivec2(int(x), r));
    const f1 = min(f0.add(1), this.maxFrame), pv = at(float(0)).xyz, p = mix(at(f0.mul(2).add(1)).xyz, at(f1.mul(2).add(1)).xyz, k), q = normalize(mix(at(f0.mul(2).add(2)), at(f1.mul(2).add(2)), k));
    const rot = (v) => v.add(cross(q.xyz, cross(q.xyz, v).add(v.mul(q.w))).mul(2)), push = vec3(u('dx'), 0, u('dz')).mul(clamp(f.div(14), 0, 1).oneMinus().pow(2).oneMinus()), sink = u('sink');
    const pos = rot(positionLocal.sub(pv)).add(p).add(push.mul(smoothstep(0, .6, p.y.add(.4)).mul(.6).add(.4))).sub(vec3(0, sink, 0)), nrm = rot(normalLocal);
    this.mat = {}; this.smat = {}; this.fmat = {};
    const limewash = mix(vec3(.72, .62, .5), vec3(1, .97, .9), smoothstep(.02, .55, positionWorld.y)); // whitewashed stupas, splashed with dust near the ground
    // age, for paint and gold: grain from the stone texture that is loaded anyway, dust where the baked shading says a crease is, bare edges where it is open
    const crease = () => varying(attribute('_shade', 'float')).smoothstep(.85, .3), grain = (k = 1.7) => smoothstep(.04, .5, texture(tex.stone_diff, uv().mul(k)).g), blotch = () => texture(noiseTex(), uv().mul(.21).add(positionWorld.xz.mul(.05))).r, relief = (n) => normalMap(texture(tex.stone_nor, uv().mul(1.7)), vec2(n));
    const jolt = u('jolt'), make = (name, sh, see) => {
      const m = mobile && name !== 'gold' ? new THREE.MeshLambertNodeMaterial() : new THREE.MeshStandardNodeMaterial(), s = S[name]; m.name = name;
      if (s && mobile) { const c = uv().mul(s[1]), base0 = texture(tex[s[0] + '_diff'], c).rgb.mul(vec3(...new THREE.Color(s[2] ?? 0xffffff).toArray())).mul(texture(noiseTex(), positionWorld.xz.add(positionWorld.y).mul(.03)).r.mul(.35).add(.78)), base = name === 'lime' ? limewash.mul(smoothstep(0, .5, base0.g).mul(.16).add(.5)).mul(sh ? 1 : mix(vec3(1), vec3(.5, .43, .35), clamp(crease().mul(.75).add(blotch().sub(.55).mul(.7)), 0, .8))) : base0; m.colorNode = base; m.emissiveNode = sh ? base.mul(varying(lampAt(positionWorld))) : base.mul(varying(lampAt(positionWorld)).add(bounceAt())); if (!sh) m.aoNode = skyAt(); if (!sh && name !== 'plaster') m.normalNode = normalMap(texture(tex[s[0] + '_nor'], c), vec2(1.1)); }
      else if (s) {
        const c = uv().mul(s[1]); m.colorNode = texture(tex[s[0] + '_diff'], c).mul(vec4(new THREE.Color(s[2] ?? 0xffffff), 1)).mul(mx_noise_float(positionWorld.mul(.45)).mul(.22).add(.95));
        if (name === 'lime') m.colorNode = vec4(limewash.mul(smoothstep(.0, .5, m.colorNode.g).mul(.16).add(.54)).mul(sh ? 1 : mix(vec3(1), vec3(.5, .43, .35), clamp(crease().mul(.75).add(blotch().sub(.55).mul(.7)), 0, .8))), 1); const arm = texture(tex[s[0] + '_arm'], c); m.roughnessNode = arm.g.mul(name === 'roof' ? .72 : .9); m.metalnessNode = float(0); m.aoNode = sh ? arm.r : arm.r.mul(skyAt()); if (!sh) m.emissiveNode = m.colorNode.rgb.mul(bounceAt()); if (!sh) m.normalNode = normalMap(texture(tex[s[0] + '_nor'], c), vec2(1.1));
      } else if (name === 'gold') { m.color.set(0xe0a040); m.metalness = 1; m.roughnessNode = float(.3); if (!sh) { const c = crease(), t = grain(2.3), w = clamp(c.mul(.95).add(blotch().sub(.52).mul(1.1)).add(t.oneMinus().mul(.18)), 0, 1); m.colorNode = mix(vec3(.75, .39, .08).mul(t.mul(.3).add(.78)), vec3(.13, .075, .035), w); m.roughnessNode = mix(float(.24), float(.62), w).add(t.oneMinus().mul(.1)); m.aoNode = float(.12); m.normalNode = relief(.35); m.emissiveNode = vec3(.62, .3, .055).mul(goldMirror(float(mobile ? 2.4 : 3.6))).mul(mix(1, .16, w)); } }
      else if (name === 'clay') { m.color.set(0x8c4526); m.roughness = .42; }
      else if (name === 'water') { const h = positionWorld.xz, a = texture(noiseTex(), h.mul(.23).add(vec2(time.mul(.021), time.mul(-.05)))).r, b = texture(noiseTex(), h.mul(.31).add(vec2(time.mul(-.043), time.mul(.03)))).g, pool = mix(vec3(.03, .085, .085), vec3(.3, .46, .5), smoothstep(.5, .74, a.add(b).mul(.5))), fall = mix(vec3(.3, .45, .5), vec3(.85, .93, .96), texture(noiseTex(), vec2(positionWorld.x.add(positionWorld.z).mul(1.6), positionWorld.y.mul(.35).add(time.mul(.9)))).r.smoothstep(.35, .7)); m.colorNode = mix(fall, pool, smoothstep(.6, .9, normalLocal.y)); m.roughness = .15; }
      else if (name === 'saffron' || name === 'red' || name === 'black' || name === 'sky' || name === 'brass' || name === 'leaf') { const P = { brass: [[.5, .36, .13], [.17, .17, .12]], leaf: [[.12, .3, .035], [.16, .2, .06]], saffron: [[.72, .36, .015], [.46, .27, .12]], red: [[.36, .018, .012], [.3, .13, .075]], black: [[.02, .019, .022], [.11, .095, .085]], sky: [[.09, .33, .58], [.3, .36, .38]] }[name], t = grain(), b = blotch(), c = sh ? float(0) : crease(), chip = smoothstep(.62, .86, t.mul(.55).add(b.mul(.75))).mul(c.oneMinus()).mul(.75); m.colorNode = mix(mix(vec3(...P[0]).mul(t.mul(.45).add(.72)).mul(b.mul(.5).add(.75)), vec3(...P[1]), chip), vec3(.17, .115, .075), c.mul(name === 'black' ? .3 : .42)).mul(smoothstep(.0, .3, positionWorld.y).mul(.25).add(.75)); m.roughness = name === 'black' ? .42 : .66; if (!sh) m.normalNode = relief(name === 'black' ? .5 : .75); if (mobile) m.emissiveNode = m.colorNode.mul(varying(lampAt(positionWorld))); }
      else if (name === 'cloth') { m.colorNode = mix(vec3(.42, .02, .015), vec3(.75, .42, .08), smoothstep(.0, .05, sin(uv().x.mul(9)).sub(.8))); m.roughness = .85; }
      else if (name === 'lamp') { m.color.set(0x331a08); m.emissiveNode = vec3(1, .42, .1).mul(sin(time.mul(9).add(positionWorld.x.mul(3))).mul(.12).add(1)).mul(sh ? 1.2 : 6).mul(env.day.mul(.97).oneMinus()); }
      else if (name === 'window') { m.color.set(0x1a0f08); m.roughness = .3; m.emissiveNode = vec3(1, .47, .14).mul((mobile ? smoothstep(.3, .65, texture(noiseTex(), positionWorld.xz.add(positionWorld.y.mul(1.7)).mul(.044)).r) : smoothstep(-.35, .3, mx_noise_float(positionWorld.mul(.7))))).mul(sh ? .5 : 1.7).mul(env.day.mul(.985).oneMinus()); }
      if (sh) { m.positionNode = pos; m.normalNode = transformNormalToView(nrm); m.side = THREE.DoubleSide; m.maskNode = interleavedGradientNoise(screenCoordinate.xy).greaterThan(smoothstep(5.2, 3, positionView.z.negate()).mul(.92)); m.maskShadowNode = bool(true); } // rubble right at the lens dissolves
      else m.positionNode = positionLocal.add(vec3(sin(time.mul(70)), 0, sin(time.mul(83))).mul(jolt).mul(positionLocal.y));
      if (!sh) { const k = varying(attribute('_shade', 'float')); m.colorNode = vec4((m.colorNode ? m.colorNode.rgb : vec3(...m.color.toArray())).mul(mix(vec3(.3, .23, .18), vec3(1), k)), 1); }
      if (see) { m.maskNode = interleavedGradientNoise(screenCoordinate.xy).greaterThan(u('fade')); m.maskShadowNode = bool(true); } // see-through copy, used only while a prop stands between the camera and Lakhey
      return m;
    };
    for (const n of ['brick', 'wood', 'roof', 'stone', 'gold', 'clay', 'lamp', 'cloth', 'plaster', 'lime', 'saffron', 'red', 'black', 'sky', 'brass', 'leaf', 'water', 'window']) { this.mat[n] = make(n, false); this.smat[n] = make(n, true); this.fmat[n] = make(n, false, true); }
  }
  _ground() {
    const ripple = (p, o) => { const c = floor(p), f = fract(p).sub(.5), t = fract(env.clock.mul(1.25).add(h2(c.add(o)))), d = f.sub(vec2(h2(c.add(3.1)), h2(c.add(8.7))).sub(.5).mul(.4)), l = length(d).add(.001), w = l.sub(t.mul(.45)), a = sin(w.mul(46)).mul(smoothstep(.09, 0, abs(w))).mul(t.oneMinus()).mul(.5), g = d.div(l).mul(a); return vec3(g.x, 0, g.y); }; // raindrop rings
    const { tex } = this.A, m = new THREE.MeshStandardNodeMaterial(), c0 = positionWorld.xz.mul(.3), look = cameraPosition.sub(positionWorld), c = c0.sub(look.xz.div(look.y.max(.2)).mul(texture(tex.ground_arm, c0).r.oneMinus()).mul(.018).mul(smoothstep(16, 5, look.length()))), arm = texture(tex.ground_arm, c);
    const n = mobile ? texture(noiseTex(), positionWorld.xz.mul(.01)).g.sub(.5).mul(1.7) : mx_fractal_noise_float(vec3(positionWorld.xz.mul(.16), 1.7), 3), wet = smoothstep(float(.12).sub(env.wet.mul(.5)), float(.42).sub(env.wet.mul(.42)), n.add(arm.r.oneMinus().mul(.25))).mul(env.day.mul(smoothstep(.3, .05, env.wet)).oneMinus()); // rain pooled in the low bricks
    // flagstones of three widths in staggered rows, worn pale in the middle, with dark joints; lawns are earth under the grass
    const P2 = positionWorld.xz, mk = paintAt(P2), road = smoothstep(.45, .6, mk.r), lawn = smoothstep(.25, .75, mk.g.add((mobile ? texture(noiseTex(), P2.mul(.09)).g.sub(.5) : mx_noise_float(P2.mul(1.3)).mul(.4)))), rowN = floor(P2.y.div(.62)), sx = P2.x.div(.98).add(h2(vec2(rowN, 7.7)).mul(3)), cell = vec2(floor(sx), rowN), tone = h2(cell), fx = fract(sx), fy = fract(P2.y.div(.62)), joint = smoothstep(.0, .035, min(min(fx, fx.oneMinus()).mul(.98), min(fy, fy.oneMinus()).mul(.62))), rim = smoothstep(.3, .5, mk.r).mul(smoothstep(.8, .62, mk.r));
    const slab = texture(tex.stone_diff, P2.mul(.42).add(tone.mul(3))).rgb.mul(vec3(1.18, 1.06, .9)).mul(tone.mul(.34).add(.86)).mul(joint.mul(.62).add(.38)), turf = mix(vec3(.075, .058, .03), vec3(.07, .092, .014), mk.g).mul(texture(tex.ground_diff, P2.mul(.11)).g.mul(2.2).add(.45)), under = mix(mix(texture(tex.ground_diff, c).rgb, turf, lawn), slab, road).mul(rim.mul(-.38).add(1));
    m.colorNode = vec4(under, 1).mul(mix(float(.82), float(.34), wet)).mul(mobile ? texture(noiseTex(), positionWorld.xz.mul(.037)).r.mul(.3).add(.8) : mx_noise_float(positionWorld.xz.mul(.6)).mul(.15).add(.95)); if (mobile) m.emissiveNode = m.colorNode.rgb.mul(lampAt(positionWorld)); m.roughnessNode = mix(arm.g.mul(.85), float(.07), wet); m.metalnessNode = float(0); m.aoNode = arm.r.mul(skyAt()).mul(wet.mul(probeK).mul(-.7).add(1)); const mirror = squareMirror(arm.g.mul(mobile ? 1.5 : 2.5)).mul(wet); m.emissiveNode = mobile ? m.emissiveNode.add(mirror) : mirror;
    if (mobile) m.normalNode = mix(normalMap(texture(tex.ground_nor, c), vec2(1.2)), normalView, wet.mul(.92)).normalize(); else m.normalNode = mix(normalMap(texture(tex.ground_nor, c), vec2(1.2)), normalView, wet.mul(.92)).add(cameraViewMatrix.mul(vec4(ripple(positionWorld.xz.mul(1.7), 0).add(ripple(positionWorld.xz.mul(2.3).add(5.3), .5)).mul(env.rain).mul(wet.mul(.8).add(.2)).mul(smoothstep(18, 6, positionView.z.negate())), 0)).xyz).normalize();
    const g = new THREE.Mesh(new THREE.PlaneGeometry(250, 190).rotateX(-Math.PI / 2).translate(3, 0, -30), m); g.receiveShadow = true; this.scene.add(g);
  }
  // Props at rest are drawn as instances, one draw per part of each kind. A prop steps out to its own meshes only while it shakes, fades, breaks or grows back.
  _batch() {
    const near = {}, by = {}; for (const p of this.props) { p.g.updateMatrix(); (near[p.name] ||= []).push(p.g.matrix.clone()); p.ix = near[p.name].length - 1; p.mx = p.g.matrix.clone(); p.still = true; p.g.visible = false; }
    for (const n of new Set([...Object.keys(near), ...Object.keys(this.far)])) by[n] = [...(near[n] || []), ...(this.far[n] || [])]; this.gr = {};
    this.im = {}; for (const n in by) { this.im[n] = this.proto[n].map((q) => { const m = new THREE.InstancedMesh(q.geometry, this.mat[q.material.name], by[n].length); by[n].forEach((x, i) => m.setMatrixAt(i, x)); m.castShadow = q.material.name !== 'lamp' && q.material.name !== 'window'; m.receiveShadow = true; m.frustumCulled = false; this.scene.add(m); return m; }); const d = this.A.man[n], big = /^house|pagoda|shrine/.test(n); this.gr[n] = this.cull.add(this.im[n], by[n], by[n].map((m) => { const e = m.elements, k = Math.hypot(e[0], e[1], e[2]); return { x: e[12], z: e[14], r: (Math.hypot(...d.half) + (big ? .9 : .2)) * k, h: d.height * k + e[13] }; })); if (n === 'swayambhu') this.gr[n].grand = 1; /* its eyes and golden spire are seen from all over the valley */ }
  }
  rest(p, on) { if (p.still === on) return; p.still = on; p.g.visible = !on && !p.state; this.gr[p.name].here[p.ix] = on ? 1 : 0; }
  _prototypes() { this.proto = {}; this.A.props.traverse((o) => { if (o.isMesh) { if (/^chaitya/.test(o.name + '|' + o.parent.name) || /^chaitya/.test(o.parent.name)) if (o.material.name === 'stone') { o.material = o.material.clone(); o.material.name = 'lime'; } const root = this.A.man[o.name] || o.name.endsWith('_shards') ? o.name : o.parent.name; (this.proto[root] ||= []).push(o); } }); }
  _spawn(name, sh) { const g = new THREE.Group(); for (const o of this.proto[name + (sh ? '_shards' : '')]) { const m = new THREE.Mesh(o.geometry, (sh ? this.smat : this.mat)[o.material.name]); m.castShadow = o.material.name !== 'lamp' && o.material.name !== 'window'; m.receiveShadow = true; if (sh) { const d = this.A.man[name]; o.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, d.height * .4, 0), Math.max(...d.half, d.height) * 1.3 + 5); } g.add(m); } return g; }
  add(name, x, z, ry = 0, sc = 1, y0 = 0) {
    const d = this.A.man[name], g = this._spawn(name), s = { frame: 0, row: d.row, dx: 0, dz: 0, sink: 0, jolt: 0, fade: 0 }, sh = this._spawn(name, true);
    for (const q of [g, sh]) { q.position.set(x, y0, z); q.scale.setScalar(sc); q.rotation.y = ry; q.children.forEach((m) => { m.userData.s = s; }); q.updateMatrixWorld = function (f) { if (this.visible) THREE.Group.prototype.updateMatrixWorld.call(this, f || this.was !== true); this.was = this.visible; }; this.scene.add(q); } sh.visible = false; // hidden props cost nothing
    const pr = { name, x, z, y0, ry, sc, c: Math.cos(ry), n: Math.sin(ry), hx: d.half[0] * sc, hz: d.half[1] * sc, h: d.height * sc + y0, hp: HP[name] || 5, max: HP[name] || 5, g, sh, s, state: 0, t: 0 };
    if (name === 'shrine' || name === 'pagoda') pr.core = 1; if (d.w) pr.house = 1; pr.solid = pr.core || pr.house; this.props.push(pr); return pr;
  }
  _layout() {
    const r = rnd(20261), P = Math.PI;
    this.add('pagoda', -12.5, -13.5); this.add('pagoda', 13.5, -12.5, .02); this.add('shrine', -14, 9.5, P / 2); this.add('shrine', 14.5, 8, -P / 2);
    this.add('bell', 0, -15); this.add('chaitya', -5.5, -9); this.add('chaitya', 5.5, -9); this.add('chaitya', 0, 14.5);
    this.lanterns = []; for (const [x, z] of [[-6, -3], [6, -3], [-6, 5], [6, 5], [-3.2, -17], [3.2, -17]]) this.lanterns.push(this.add('lantern', x, z));
    this.add('wall', -10, 2.6, P / 2); this.add('wall', 10, 2, P / 2); this.add('wall', -8.5, 13.5); this.add('wall', 8.7, 14); this.add('wall', -19, -2, P / 2); this.add('wall', 19.5, -1, P / 2);
    this.add('stall', -18.5, 3.8, P / 2); this.add('stall', 18.5, 15, -P / 2); this.add('stall', -4.5, 19.5, P); this.add('stall', 5.5, 19.8, P);
    for (const [x, z, n] of [[-8.6, -4.6, 'crate'], [-9.6, -4.3, 'crate'], [9.2, -4.4, 'crate'], [16.9, 13, 'crate'], [16.6, 17, 'crate'], [-2.2, 19.4, 'crate'], [3.2, 19.6, 'crate'], [-17.6, 6, 'crate'], [8, 9.8, 'crate'], [-7.3, 9.6, 'crate']]) this.add(n, x, z, r() * 1.5);
    const ok = (x, z) => this.props.every((p) => Math.hypot(p.x - x, p.z - z) > Math.max(p.hx, p.hz) + .75) && TREES.every((t) => Math.hypot(t[0] - x, t[1] - z) > 2.2) && Math.hypot(x, z - 6) > 3.4;
    for (let i = 0, k = 0; i < 400 && k < 30; i++) { const a = this.props[Math.floor(r() * 24)], t = r() * 6.28, d = Math.max(a.hx, a.hz) + .8 + r() * 1.2, x = a.x + Math.cos(t) * d, z = a.z + Math.sin(t) * d; if (Math.abs(x) < 21 && Math.abs(z) < 21 && ok(x, z)) { this.add(r() < .68 ? 'pot' : 'urn', x, z, r() * 6); k++; } }
    const row = (sx, sz, ry) => { let u = -27; for (let i = 0; u < 27; i++) { const n = 'house' + Math.floor(r() * 4), w = this.A.man[n].w + .06, t = u + w / 2; if ((sz === -1 && Math.abs(t - LANE) < 1) || (sx === -1 && Math.abs(t - OLD.west) < 1)) { u += w; continue; } this.add(n, sx * 26.6 + (sz ? t : 0), sz * 26.6 + (sx ? t : 0), ry); u += w; } };
    row(0, -1, 0); row(0, 1, P); row(-1, 0, P / 2); row(1, 0, -P / 2); this._street(r);
    this.lanterns.forEach((l, i) => { if (mobile) { const v = env.lamps.array[i].set(l.x, l.z, 11, 0); l.light = { set intensity(k) { v.z = k; }, at: (x, z) => { v.x = x; v.y = z; } }; return; } l.light = new THREE.PointLight(0xff9442, 11, 12, 1.7); l.light.position.set(l.x, 1.85, l.z); l.light.at = ((q) => (x, z) => q.position.set(x, 1.85, z))(l.light); this.scene.add(l.light); });
  }
  _street(r) { // the next street, seen once a house comes down; instanced, so it costs a few dozen draws
    const P = Math.PI, at = {}, o = new THREE.Object3D();
    for (const [sx, sz, ry] of [[0, -1, 0], [0, 1, P], [-1, 0, P / 2], [1, 0, -P / 2]]) for (let u = -36; u < 36;) { const n = 'house' + Math.floor(r() * 4), w = this.A.man[n].w + .06, t = u + w / 2; if ((sz === -1 && Math.abs(t - LANE) < w / 2 + 5.4) || (sx === -1 && Math.abs(t - INDRA.z) < w / 2 + 22.5) /* Indra Chowk's own houses stand there */) { u += w; continue; } o.position.set(sx * 35.5 + (sz ? t : 0), 0, sz * 35.5 + (sx ? t : 0)); o.rotation.y = ry; o.updateMatrix(); (at[n] ||= []).push(o.matrix.clone()); const d = this.A.man[n]; this.street.push({ name: n, x: o.position.x, z: o.position.z, c: Math.cos(ry), n: Math.sin(ry), hx: d.half[0], hz: d.half[1], h: d.height, state: 0 }); u += w; }
    this.far = at;
  }
  // props between the camera and Lakhey dissolve instead of hiding him
  clearView(a, b, dt) {
    const L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), N = Math.ceil(L / .22);
    for (const p of this.props) { if (p.solid) continue; let hit = 0; if (!p.state && Math.hypot(p.x - b.x, p.z - b.z) < L + 3) for (let i = 0; i < N - 1 && !hit; i++) { const k = i / N; hit = this.inside(p, a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k, .28); }
      const s = p.s, was = s.fade > .01; s.fade += ((hit ? .97 : 0) - s.fade) * (1 - Math.exp(-(hit ? 14 : 6) * dt)); const now = s.fade > .01; if (now !== was) for (const m of p.g.children) m.material = (now ? this.fmat : this.mat)[m.material.name]; }
  }
  inside(p, x, y, z, m = 0) { if (p.state || y > p.h + m) return false; const a = x - p.x, b = z - p.z; return Math.abs(a * p.c - b * p.n) < p.hx + m && Math.abs(a * p.n + b * p.c) < p.hz + m; }
  // first thing a moving point touches
  // what stands near a spot, looked up in squares of four metres: asking every building in town was the dearest thing in a crowd
  near(x, z, m) {
    const B = this.blocks; if (m > 1.8) return B; if (this.nearOf !== B || this.nearN !== B.length) { this.nearOf = B; this.nearN = B.length; const G = this.nearG = new Map(); for (const p of B) { const r = Math.hypot(p.hx, p.hz) + 3; for (let i = Math.floor((p.x - r) / 4); i <= Math.floor((p.x + r) / 4); i++) for (let j = Math.floor((p.z - r) / 4); j <= Math.floor((p.z + r) / 4); j++) { const k = i * 1000 + j; let L = G.get(k); if (!L) G.set(k, L = []); L.push(p); } } }
    return this.nearG.get(Math.floor(x / 4) * 1000 + Math.floor(z / 4)) || NONE;
  }
  hit(x, y, z, m = .25) { if (y < .12) return 'ground'; for (const t of this.trees) { const d = Math.hypot(x - t.x, z - t.z); if (d < (y < .5 ? 1.44 : y < 3.4 ? .42 : 0) + m) return t; } if (z > -30 && x < 38.5 && x > -31 ? x > 33.5 || z > 33.5 : ((q) => Math.abs(q[0] - x) > 3 || Math.abs(q[1] - z) > 3)(this.fence(x, z))) return 'house'; for (const p of this.near(x, z, m)) if (this.inside(p, x, y, z, m)) { if (p.core && y > .5) { const f = Math.max(.35, 1 - y / p.h * .75), a = Math.abs((x - p.x) * p.c - (z - p.z) * p.n), b = Math.abs((x - p.x) * p.n + (z - p.z) * p.c); if (a > p.hx * f || b > p.hz * f) continue; } return p; } return null; }
  collide(o, rad, housesOnly, skip) {
    for (const p of this.near(o.x, o.z, rad)) { if (p.state || p === skip || o.y > p.h || (housesOnly && !p.house)) continue; const a = o.x - p.x, b = o.z - p.z; let u = a * p.c - b * p.n, v = a * p.n + b * p.c; const [sx, sz] = SLIM[p.name] || BODY[p.solid ? 1 : 0], hx = p.hx * sx, hz = p.hz * sz, du = Math.abs(u) - hx, dv = Math.abs(v) - hz; if (du >= rad || dv >= rad) continue; /* round at the corners, so he slides past a corner instead of catching on empty air */
      if (du > 0 && dv > 0) { const d = Math.hypot(du, dv); if (d >= rad) continue; const k = rad / (d || 1); u = Math.sign(u) * (hx + du * k); v = Math.sign(v) * (hz + dv * k); } else if (du > dv) u = Math.sign(u || 1) * (hx + rad); else v = Math.sign(v || 1) * (hz + rad); o.x = p.x + u * p.c + v * p.n; o.z = p.z - u * p.n + v * p.c; }
    const far = (this.open || this.breached) && (o.z < -26 || o.x > 38.5 || o.x < -26); if (!housesOnly) for (const t of this.trees) { const a = o.x - t.x, b = o.z - t.z, d = Math.hypot(a, b) || 1, e = (o.y > .4 ? .38 : 1.42) + rad; /* up on the bed round a tree only the trunk is in the way */ if (d < e) { o.x = t.x + a / d * e; o.z = t.z + b / d * e; } }
    if (far) { [o.x, o.z] = this.fence(o.x, o.z, o.z); return; } o.x = THREE.MathUtils.clamp(o.x, -LIM, LIM); o.z = THREE.MathUtils.clamp(o.z, -LIM, LIM);
  }
  harm(p, dmg, x, z, push = 1) { if (p.state) return false; p.hp -= dmg; if (p.hp <= 0) { this.shatter(p, x, z, push); return true; } p.s.jolt = p.house ? .01 : .035; if (p.name === 'bell') from(p.x, p.z).bell(); this.fx.dust({ x: p.x, y: p.h * .3, z: p.z }, Math.min(p.hx, 2), 4); return false; }
  damage(x, y, z, r, dmg, push = 1, foe = false) {
    this.foe = foe; if (!foe) { this.onArea(x, y, z, r, dmg); if (this.barred) this.park.strike(x, y, z, r, dmg); } let n = 0; for (const p of this.props) { if (p.state) continue; const a = x - p.x, b = z - p.z, u = Math.max(0, Math.abs(a * p.c - b * p.n) - p.hx), v = Math.max(0, Math.abs(a * p.n + b * p.c) - p.hz), w = Math.max(0, y - p.h); if (Math.hypot(u, v, w) > r || (this.spare && p.house)) continue; if (this.harm(p, !foe && this.hold && p.house ? dmg * .5 : dmg, x, z, push)) n++; } this.foe = false; return n;
  }
  shatter(p, x, z, push = 1) {
    this.rest(p, false); this.dirty = 5; p.state = 1; p.t = 0; if (p.h > 1) this.field.touch(p); p.g.visible = false; p.sh.visible = true; this.take(p, push); Object.assign(p.s, { frame: 0, sink: 0, jolt: 0 }); let a = p.x - x, b = p.z - z; const l = Math.hypot(a, b) || 1, k = push * (p.core ? .5 : 1.3) / l; a *= k; b *= k; p.s.dx = a * p.c - b * p.n; p.s.dz = a * p.n + b * p.c;
    const big = p.h > 3, q = { x: p.x, y: p.y0 + .2, z: p.z }; this.fx.dust(q, Math.max(p.hx, p.hz) * .8, big ? 26 : 5); if (big) for (let i = 1; i < 5; i++) this.fx.after(i * .28, () => this.fx.dust(q, p.hx, 9)); this.fx.sparks({ x: p.x, y: p.h * .4, z: p.z }, big ? 40 : 10, 5); from(p.x, p.z).crash(big ? 1.3 : .6); if (p.name === 'bell') sfx.bell(); if (p.light) p.light.intensity = 5; this.broken++; this.onBreak(p, big);
  }
  // which recording to play. 0: falls forward, 1: straight down, 2: leans over sideways, 3: blown out. A hard blow blows it out more often, and never the same one twice running
  take(p, push = 1) { const d = this.A.man[p.name]; if (!d?.takes) return; let i = push > 1.9 && Math.random() < .5 ? 3 : Math.floor(Math.random() * d.takes); if (i === this.lastTake) i = (i + 1) % d.takes; this.lastTake = i; p.s.row = d.row + i * d.shards; }
  ruin(p) { this.take(p); this.rest(p, false); this.dirty = 5; p.state = 1; p.t = 9; p.g.visible = false; p.sh.visible = true; Object.assign(p.s, { frame: this.maxFrame, sink: .7, jolt: 0, dx: 0, dz: 0 }); this.field?.touch(p); }
  restore(p) { this.dirty = Math.max(this.dirty, 1); p.state = 0; if (p.h > 1) this.field.touch(p); p.hp = p.max; p.sh.visible = false; p.g.visible = true; p.g.scale.setScalar(.01 * p.sc); this.fx.tween(.5, (k) => { const e = 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2; p.g.scale.setScalar(k < 1 ? Math.max(.01, e) * p.sc : p.sc); }); this.fx.sparks({ x: p.x, y: .3, z: p.z }, 14, 3, { up: 3, g: 1 }); if (p.light) p.light.intensity = 11; }
  // height of the top surface of every kind of prop, on a fine grid, so a cat can walk on it
  heights() {
    if (this.hg) return this.hg; const C = .11, out = this.hg = {}; for (const n of new Set(this.blocks.filter((p) => p.name).map((p) => p.name))) { const L = this.proto[n], x0 = Math.min(...L.map((o) => { o.geometry.computeBoundingBox(); return o.geometry.boundingBox.min.x; })) - C, z0 = Math.min(...L.map((o) => o.geometry.boundingBox.min.z)) - C, x1 = Math.max(...L.map((o) => o.geometry.boundingBox.max.x)) + C, z1 = Math.max(...L.map((o) => o.geometry.boundingBox.max.z)) + C, W = Math.ceil((x1 - x0) / C) + 1, D = Math.ceil((z1 - z0) / C) + 1, h = new Float32Array(W * D);
      for (const o of L) { const g = o.geometry, P = g.attributes.position, I = g.index, N = I ? I.count : P.count, at = (i) => (I ? I.getX(i) : i); for (let i = 0; i < N; i += 3) { const a = at(i), b = at(i + 1), c = at(i + 2), ax = (P.getX(a) - x0) / C, az = (P.getZ(a) - z0) / C, ay = P.getY(a), bx = (P.getX(b) - x0) / C, bz = (P.getZ(b) - z0) / C, by = P.getY(b), cx = (P.getX(c) - x0) / C, cz = (P.getZ(c) - z0) / C, cy = P.getY(c), d = (bx - ax) * (cz - az) - (bz - az) * (cx - ax); if (Math.abs(d) < 1e-6) continue;
        for (let z = Math.max(0, Math.floor(Math.min(az, bz, cz))); z <= Math.min(D - 1, Math.ceil(Math.max(az, bz, cz))); z++) for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx))); x <= Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx))); x++) { const u = ((x - ax) * (cz - az) - (z - az) * (cx - ax)) / d, v = ((bx - ax) * (z - az) - (bz - az) * (x - ax)) / d; if (u < -.05 || v < -.05 || u + v > 1.05) continue; const y = ay + (by - ay) * u + (cy - ay) * v; if (y > h[z * W + x]) h[z * W + x] = y; } } }
      out[n] = { h, W, D, x0, z0, C, r: Math.hypot(Math.max(-x0, x1), Math.max(-z0, z1)) }; } return out;
  }
  // tops over a point: [height, prop, is the point inside its walls (or only under its eaves)]
  over(x, z, each) {
    for (const t of this.trees) { const d = Math.hypot(x - t.x, z - t.z); if (d < .36) each(4.6, t, true); else if (d < 1.42) each(.48, t, true); } const H = this.heights();
    this.park?.over(x, z, each);
    for (const p of this.blocks) { if (p.state) continue; const a = x - p.x, b = z - p.z; if (p.box) { if (Math.abs(a) < p.hx && Math.abs(b) < p.hz) each(p.h, p, true); continue; } const g = H[p.name], k = p.sc || 1; if (Math.abs(a) > g.r * k || Math.abs(b) > g.r * k) continue; const u = a * p.c - b * p.n, v = a * p.n + b * p.c, i = Math.round((u / k - g.x0) / g.C), j = Math.round((v / k - g.z0) / g.C); if (i < 0 || j < 0 || i >= g.W || j >= g.D) continue; const h = g.h[j * g.W + i] * k; if (h > .02) each(h + (p.y0 || 0), p, Math.abs(u) < p.hx && Math.abs(v) < p.hz); }
  }
  reset(all) { this.props.forEach((p) => p.state && (all || !this.hold || !p.house) && this.restore(p)); }
  // the lantern lights go with him into the other courts, so they are lit as warmly as the square and cost nothing extra
  relight(pl) {
    const a = areaAt(pl.x, pl.z); if (a !== (this.litAt || 0)) { this.litAt = a; this.lanterns.forEach((l, i) => { const [x, z] = a ? LAMPS[a][i] : [l.x, l.z]; l.light.at(x, z); }); }
    if (a) for (const l of this.lanterns) l.light.intensity = env.day.value ? 0 : 13 + Math.sin(this.fx.time * 11 + l.x);
  }
  update(dt, pl) {
    this.relight(pl);
    this.dirty = Math.max(0, this.dirty - dt); for (const p of this.props) { this.rest(p, !p.state && !(p.s.jolt > 0) && p.s.fade <= .01 && p.g.scale.x === p.sc); if (p.s.jolt > 0) p.s.jolt = Math.max(0, p.s.jolt - dt * .09); if (!p.state) { if (p.light && !this.litAt) p.light.intensity = env.day.value ? 0 : 11 + Math.sin(this.fx.time * 11 + p.x) * 1.5 + Math.sin(this.fx.time * 23 + p.z); continue; } p.t += dt; p.s.frame = Math.min(this.maxFrame, p.t * 15); p.s.sink = (p.house ? THREE.MathUtils.smoothstep(p.t, 2, 4) * .7 : 0) + (this.hold && p.house ? 0 : Math.max(0, p.t - 22) * .45); if (p.t > 26 && !(this.hold && p.house) && Math.hypot(pl.x - p.x, pl.z - p.z) > Math.max(p.hx, p.hz) + 2) this.restore(p); }
  }
}
