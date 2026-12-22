import * as THREE from 'three/webgpu';
import { fog, rangeFogFactor, color, densityFogFactor, positionWorld, smoothstep, vec3, mix } from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makeSky, MOON } from './sky.js';
import { buildPipeline, grade } from './pipeline.js';
import { Fx, T, fireballMaterial } from './fx.js';
import { World } from './world.js';
import { Player } from './player.js';
import { Nature } from './nature.js';
import { Weather } from './weather.js';
import { env, mobile } from './env.js';
import { initAudio, sfx } from './audio.js';
import { set, get } from '../store.js';
export const CD = { fire: .34, slam: 6, dash: 4, ult: 18 }, COST = 100;
const V = () => new THREE.Vector3(), cl = THREE.MathUtils.clamp, R = (a, b) => a + Math.random() * (b - a);

export class Engine {
  constructor(host) { this.host = host; this.keys = {}; this.cd = { fire: 0, slam: 0, dash: 0, ult: 0 }; this.energy = 40; this.balls = []; this.cam = { yaw: 0, pitch: .07, dist: 6.2, shake: 0, cine: 0 }; this.stick = { x: 0, y: 0 }; this.lock = 0; this.power = 0; this.hits = 0; this.slow = 1; this.dead = false; }
  async init() {
    const r = this.renderer = new THREE.WebGPURenderer({ antialias: false, powerPreference: 'high-performance', forceWebGL: location.search.includes('webgl') }); await r.init(); if (this.dead) return; this.webgpu = !!r.backend.isWebGPUBackend; if (!this.webgpu) set({ quality: 'fast' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.25; this.host.appendChild(r.domElement);
    const scene = this.scene = new THREE.Scene(), cam = this.camera = new THREE.PerspectiveCamera(52, 1, .1, 320); this.resize();
    const tl = new THREE.TextureLoader(), names = []; for (const n of ['ground', 'brick', 'roof', 'wood', 'stone', 'plaster']) for (const k of ['diff', 'nor', 'arm']) names.push(`${n}_${k}`); for (const k of ['albedo', 'orm', 'normal', 'emissive', 'sss']) names.push('lakhya_' + k); for (const k of ['diff', 'nor', 'arm']) names.push('bark_' + k); names.push('night_sky');
    let done = 0; const total = names.length + 7, tick = (p) => p.then((x) => { set({ progress: ++done / total * .8 }); return x; }), tex = {};
    const gl = new GLTFLoader(), [lakhya, props, man, bin, atlas, tree, leaves] = await Promise.all([tick(gl.loadAsync('/models/lakhya.glb')), tick(gl.loadAsync('/models/props.glb')), tick(fetch('/models/shatter.json').then((x) => x.json())), tick(fetch('/models/shatter.bin').then((x) => x.arrayBuffer())), tick(tl.loadAsync('/tex/fire_atlas.png')), tick(gl.loadAsync('/models/tree.glb')), tick(tl.loadAsync('/tex/leaves.webp')),
      ...names.map((n) => tick(tl.loadAsync(`/tex/${n}.jpg`)).then((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (/diff|albedo|emissive/.test(n)) t.colorSpace = THREE.SRGBColorSpace; if (n.startsWith('lakhya')) t.flipY = false; tex[n] = t; }))]);
    if (this.dead) return; set({ stage: 'Lighting the lanterns', progress: .84 });
    tex.leaves = leaves; this.sky = makeSky(scene, r, tex.night_sky);
    scene.fogNode = fog(mix(vec3(.04, .055, .1), vec3(.085, .078, .1), smoothstep(14, 0, positionWorld.y)).mul(env.storm.mul(.35).oneMinus()).add(vec3(.3, .36, .55).mul(env.bolt).mul(.5)), densityFogFactor(env.fogD));
    scene.add(new THREE.HemisphereLight(0x7f9ce0, 0x5a3826, .8)); const moon = this.moon = new THREE.DirectionalLight(0xa9c2ff, 3.1); moon.castShadow = true; moon.shadow.mapSize.setScalar(mobile ? 1024 : 2048); Object.assign(moon.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 90 }); moon.shadow.bias = -.0004; moon.shadow.normalBias = .04; moon.position.copy(MOON).multiplyScalar(48); scene.add(moon, moon.target);
    const fx = this.fx = new Fx(scene, atlas); this.world = new World(scene, fx, { tex, props: props.scene, man, shatter: new Float32Array(bin) }); this.player = new Player(scene, fx, { tex, lakhya }); this.nature = new Nature(scene, fx, this.world, { tex, tree: tree.scene }); this.weather = new Weather(scene, moon);
    this.world.onBreak = (p, big) => { this.energy = Math.min(100, this.energy + (p.house ? 14 : big ? 25 : 8)); this.hits++; this.hitT = 2.5; this.shake(big ? .5 : .12); };
    this.ballGeo = new THREE.IcosahedronGeometry(.26, 4); this.ballMat = fireballMaterial(); this.pool = Array.from({ length: 26 }, () => { const m = new THREE.Mesh(this.ballGeo, this.ballMat); m.visible = false; m.frustumCulled = false; scene.add(m); return m; });
    this.rebuild(); await this.warm(); if (this.dead) return; this.bind(); this.last = performance.now(); r.setAnimationLoop((t) => this.frame(t)); set({ progress: 1, ready: true });
  }
  rebuild() { this.pipe?.dispose?.(); this.pipe = buildPipeline(this.renderer, this.scene, this.camera, get().quality); this.fx.dn.value = this.pipe.depthNode.value; this.fx.softOn.value = this.webgpu ? 1 : 0; }
  async warm() { // compile every shader behind the loading screen, so the first explosion never hitches
    const w = this.world, f = this.fx, o = V().set(0, 1, 2); this.player.update(.016, { power: 0 }); this.updateCam(.016); const cull = (v) => w.props.forEach((p) => [...p.g.children, ...p.sh.children].forEach((m) => { m.frustumCulled = v; })); cull(false); w.props.forEach((p) => { p.sh.visible = true; if (!p.solid) p.g.children.forEach((m) => { m.material = w.fmat[m.material.name]; }); }); f.rings.forEach((r) => { r.visible = true; }); f.columns.forEach((r) => { r.visible = true; }); this.pool[0].visible = true; f.explode(o, 1); f.decal(0, 4, 3); this.weather.rain.visible = this.weather.splash.visible = true;
    for (let i = 0; i < 4; i++) { f.update(.02); this.pipe.render(); set({ progress: .86 + i * .03 }); await new Promise((r) => setTimeout(r, 30)); }
    cull(true); w.props.forEach((p) => { p.sh.visible = false; p.g.children.forEach((m) => { m.material = w.mat[m.material.name]; }); }); f.rings.forEach((r) => { r.visible = false; }); f.columns.forEach((r) => { r.visible = false; }); this.pool[0].visible = false; f.clear(); for (const b of env.burns.array) b.w = -999; f.lights.forEach((l) => { l.l.intensity = 0; }); for (let i = 0; i < 28; i++) f.da.iPos.setXYZW(i, 0, -50, 0, .01); f.da.iPos.needsUpdate = true;
  }
  bind() {
    const el = this.renderer.domElement, on = (t, e, f, o) => { t.addEventListener(e, f, o); (this.off ||= []).push(() => t.removeEventListener(e, f, o)); };
    on(window, 'keydown', (e) => { if (e.repeat || !get().started) return; const k = e.code; this.keys[k] = 1; if (k === 'Space') { e.preventDefault(); this.jump(); } if (k === 'KeyQ') this.skill('slam'); if (k === 'KeyE') this.skill('dash'); if (k === 'KeyR') this.skill('ult'); if (k === 'KeyF') this.skill('fire'); if (k === 'KeyT') this.reset(); if (k === 'KeyV') this.weather.cycle(); if (k === 'KeyH') set({ help: !get().help }); if (k === 'KeyG') this.cycle(); });
    on(window, 'keyup', (e) => { this.keys[e.code] = 0; }); on(window, 'blur', () => { this.keys = {}; this.fireHeld = 0; }); on(window, 'resize', () => this.resize());
    on(el, 'pointerdown', (e) => { if (!get().started) return; initAudio(); if (e.pointerType === 'mouse') { if (!document.pointerLockElement) { this.drag = e.pointerId; try { el.requestPointerLock()?.catch?.(() => {}); } catch {} } if (e.button === 0) this.fireHeld = 1; } else this.drag = e.pointerId; });
    on(window, 'pointerup', (e) => { if (e.button === 0 && e.pointerType === 'mouse') this.fireHeld = 0; if (this.drag === e.pointerId) this.drag = null; });
    on(window, 'pointermove', (e) => { if (document.pointerLockElement === el || this.drag === e.pointerId) { const s = e.pointerType === 'mouse' ? .0024 : .006; this.cam.yaw -= e.movementX * s; this.cam.pitch = cl(this.cam.pitch + e.movementY * s, -.3, 1.15); } });
    on(document, 'pointerlockchange', () => set({ locked: document.pointerLockElement === el })); on(el, 'wheel', (e) => { this.cam.dist = cl(this.cam.dist + e.deltaY * .004, 3.6, 11); }, { passive: true }); on(el, 'contextmenu', (e) => e.preventDefault());
  }
  reset() { this.world.reset(); this.nature.reset(); }
  cycle() { const o = this.webgpu ? ['ultra', 'high', 'fast'] : ['fast'], q = o[(o.indexOf(get().quality) + 1) % o.length]; set({ quality: q }); this.rebuild(); }
  resize() { const w = this.host.clientWidth || innerWidth, h = this.host.clientHeight || innerHeight; this.renderer.setPixelRatio(Math.min(devicePixelRatio, Math.min(1, 1920 / w))); this.renderer.setSize(w, h); if (this.camera) { this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); } }
  shake(k) { this.cam.shake = Math.min(1.1, this.cam.shake + k); }
  aim(from) { // where the crosshair points, marched through the arena
    const o = this.camera.position, d = this.camera.getWorldDirection(V()), p = V(); let t = this.cam.dist * .9; for (; t < 46; t += .3) { p.copy(o).addScaledVector(d, t); if (this.world.hit(p.x, p.y, p.z, 0)) break; } p.copy(o).addScaledVector(d, t); return p.sub(from).normalize();
  }
  jump() { const p = this.player; if (p.ground && !this.lock) { p.vel.y = 8.2; p.ground = false; p.play('JumpStart', { speed: 2.2, out: .15 }); this.fx.dust(p.pos, .4, 3); } }
  skill(n) { if (!get().started || this.cd[n] > 0 || this.lock > 0 || this.ulting) return; if (n === 'ult' && this.energy < COST) { set({ banner: 'Break things to charge the ultimate' }); clearTimeout(this.bt); this.bt = setTimeout(() => set({ banner: null }), 1400); return; } if (n !== 'fire' && n !== 'dash' && !this.player.ground) return; this.cd[n] = CD[n]; this[n](); }
  face() { this.player.yaw = this.cam.yaw + Math.PI; }
  ball(from, dir, o = {}) { const m = this.pool.find((x) => !x.visible); if (!m) return; m.visible = true; m.position.copy(from); m.scale.setScalar(o.size || 1); m.lookAt(V().copy(from).add(dir)); this.balls.push({ m, v: dir.clone().multiplyScalar(o.speed || 24), t: 0, k: o.size || 1, dmg: o.dmg || 1, r: o.r || 1, g: o.g || 0, em: 0, l: this.fx.take() }); }
  fire() {
    const p = this.player, c = this.combo = ((this.combo || 0) + 1) % 3, side = c === 1 ? 'Right' : 'Left'; this.face(); this.faceT = .5; p.play(['Cast', 'PunchR', 'PunchL'][c], { up: true, speed: c ? 1.9 : 1.1, fade: .05 }); this.power = Math.max(this.power, .5);
    this.fx.after(.13, () => { const h = p.palm(c === 0 ? 'Right' : side); h.addScaledVector(V().set(Math.sin(p.yaw), 0, Math.cos(p.yaw)), .45); this.ball(h, this.aim(h), c === 0 ? { size: 1.7, dmg: 2, r: 1.6, speed: 21 } : {}); this.fx.sprite(T.GLOW, h.x, h.y, h.z, { s0: 2.2, s1: .6, life: .15, c: [3, 1.2, .3] }); this.fx.flash(h, 30, .2); sfx.cast(); });
  }
  slam() { // Q: leap, then crack the square open
    const p = this.player, f = this.fx; this.face(); p.play('Slam', { speed: 1.25, out: .3 }); this.lock = 1.25; this.power = 1; const fw = V().set(Math.sin(p.yaw), 0, Math.cos(p.yaw)); this.push = { v: fw.clone().multiplyScalar(4.2), t: .72 }; sfx.dash();
    f.after(.71, () => { const c = p.pos.clone().addScaledVector(fw, .9); c.y = .1; f.explode(c, 1.5); f.ring(c, 8.5, .7, 1.7); f.ring(c, 5, .5, 2.4); f.decal(c.x, c.z, 11, 5); f.dust(c, 3.6, 8); sfx.boom(1.25); this.shake(.85); this.stop(.07); this.world.damage(c.x, .3, c.z, 3.2, 4, 2);
      for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; f.after(.08 + (i % 2) * .1, () => { const x = c.x + Math.cos(a) * 4.6, z = c.z + Math.sin(a) * 4.6; for (let j = 0; j < 4; j++) f.sprite(T.FLAME, x, .9 + j * .45, z, { vy: 2.4, s0: 2.6 - j * .3, s1: 1, life: R(.5, .9), c: [1.7, 1.5, 1.4] }); f.sparks({ x, y: .2, z }, 6, 5, { up: 4 }); }); } f.after(.16, () => this.world.damage(c.x, .3, c.z, 6, 2, 2.4)); });
  }
  dash() { // E: turn to fire and rip through whatever is in the way
    const p = this.player, f = this.fx, d = this.wish().lengthSq() > .1 ? this.wish().normalize() : V().set(-Math.sin(this.cam.yaw), 0, -Math.cos(this.cam.yaw)); p.yaw = Math.atan2(d.x, d.z); p.play('Roll', { speed: 2.1, out: .18 }); this.lock = .46; this.push = { v: d.clone().multiplyScalar(24), t: .42, ghost: 1 }; this.power = 1; sfx.dash(); f.ring(p.pos, 2.4, .35, 1.6); let n = 0;
    f.tween(.42, () => { this.world.damage(p.pos.x, .8, p.pos.z, .9, 3, 2.2); for (let i = 0; i < 3; i++) f.sprite(T.FLAME, p.pos.x + R(-.4, .4), p.pos.y + R(.5, 1.7), p.pos.z + R(-.4, .4), { vy: 1.2, s0: 2.1, s1: .7, life: R(.3, .6), c: [1.6, 1.4, 1.3] }); f.sparks({ x: p.pos.x, y: .8, z: p.pos.z }, 3, 4); if (n++ % 5 === 0) { const x = p.pos.x, z = p.pos.z; f.decal(x, z, 2.6, 2.6); for (let k = 0; k < 9; k++) f.after(k * .24, () => f.sprite(T.FLAME, x + R(-.5, .5), .65, z + R(-.5, .5), { vy: .3, s0: 1.6, s1: .9, life: .5, c: [1.5, 1.4, 1.3] })); } }, () => { const c = p.pos.clone(); c.y = .8; f.explode(c, .9); sfx.boom(.7); this.shake(.35); this.world.damage(c.x, .8, c.z, 2.2, 2, 2); this.world.collide(p.pos, .45); });
  }
  ult() { // R: Lakhya calls the sky down
    const p = this.player, f = this.fx; this.energy = 0; this.ulting = 1; this.lock = 3.3; this.face(); p.play('Ultimate', { speed: 1, out: .4 }); this.cam.cine = 1; this.power = 1; set({ banner: 'ultimate' }); const c = p.pos.clone(); sfx.dash();
    f.tween(1, (k) => { grade.heat.value = k * .5; p.heat.value = k; if (Math.random() < .75) { const a = R(0, 6.28), r = R(2.5, 5); f.spark(c.x + Math.cos(a) * r, R(.1, 2.5), c.z + Math.sin(a) * r, -Math.cos(a) * r * 1.5, .6, -Math.sin(a) * r * 1.5, { g: -1, life: .65, drag: 0 }); } });
    f.after(1.02, () => { sfx.roar(); sfx.boom(1.3); this.shake(1); this.stop(.09); grade.flash.value = .5; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; f.explode(c.clone().add(V().set(Math.cos(a) * 3.4, .5, Math.sin(a) * 3.4)), .75); }; f.ring(c, 11, .9, 2.6); f.decal(c.x, c.z, 12, 7); this.world.damage(c.x, .5, c.z, 4.5, 4, 2);
      f.columns.forEach((o, i) => { o.visible = true; o.position.copy(c); f.tween(4.3, (k) => { const e = Math.min(1, k * 7) * Math.min(1, (1 - k) * 5); o.userData.k = e; o.scale.set(.5 + e, (i ? 7 : 9.5) * (.35 + e * .65), .5 + e); o.rotation.y = -k * (i ? 26 : 17); }, () => { o.visible = false; }); }); });
    f.after(1.75, () => { this.cam.cine = 0; const l = f.lights[2].l; f.lights[2].id = -1; f.tween(3.6, (k) => { l.position.set(c.x, 3, c.z); l.intensity = 70 * Math.sin(k * Math.PI) * R(.85, 1.1); }, () => { l.intensity = 0; });
      const live = this.world.props.filter((q) => !q.state).sort(() => Math.random() - .5); for (let i = 0; i < 22; i++) f.after(i * .15 + R(0, .06), () => { const a = R(0, 6.28), r = R(4.5, 15), q = i % 2 && live.length ? live.pop() : null, x = q ? q.x : cl(c.x + Math.cos(a) * r, -22, 22), z = q ? q.z : cl(c.z + Math.sin(a) * r, -22, 22), s = V().set(x + R(-7, 7), 21, z - R(4, 9)); this.ball(s, V().set(x, .2, z).sub(s).normalize(), { size: R(2, 3), dmg: 5, r: 2.7, speed: 27 }); }); });
    f.after(3.3, () => { this.ulting = 0; set({ banner: null }); }); f.after(5.4, () => f.tween(1, (k) => { grade.heat.value = .5 * (1 - k); p.heat.value = 1 - k; }));
  }
  stop(t) { this.freeze = t; }
  wish() { const k = this.keys, x = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + this.stick.x, y = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) - this.stick.y, s = Math.sin(this.cam.yaw), c = Math.cos(this.cam.yaw), w = V().set(x * c - y * s, 0, -x * s - y * c); return w.lengthSq() > 1 ? w.normalize() : w; }
  move(dt) {
    const p = this.player, w = this.wish(), run = this.keys.ShiftLeft || this.keys.ShiftRight || Math.hypot(this.stick.x, this.stick.y) > .95, sp = this.lock > 0 ? 0 : run ? 9.2 : 5.2, a = p.ground ? 13 : 4; this.lock = Math.max(0, this.lock - dt); this.faceT = Math.max(0, (this.faceT || 0) - dt); let vx = w.x * sp, vz = w.z * sp;
    if (this.push) { this.push.t -= dt; p.vel.x = this.push.v.x; p.vel.z = this.push.v.z; if (this.push.t <= 0) { p.vel.multiplyScalar(.25); this.push = null; } } else { const k = 1 - Math.exp(-a * dt); p.vel.x += (vx - p.vel.x) * k; p.vel.z += (vz - p.vel.z) * k; } if (w.lengthSq() > .02 && !this.lock && !this.faceT) p.yaw = Math.atan2(w.x, w.z); if (this.faceT) this.face();
    p.vel.y -= 21 * dt; p.pos.addScaledVector(p.vel, dt); if (p.pos.y <= 0) { if (!p.ground && p.vel.y < -5) { if (!p.one) p.play('JumpLand', { speed: 2.4, out: .2 }); this.fx.dust(p.pos, .5, 4); } p.pos.y = 0; p.vel.y = 0; p.ground = true; } if (!this.push?.ghost) this.world.collide(p.pos, .45); else this.world.collide(p.pos, .45, true);
  }
  updateBalls(dt) {
    const f = this.fx; for (let i = this.balls.length - 1; i >= 0; i--) { const b = this.balls[i], m = b.m.position; b.t += dt; const st = Math.ceil(b.v.length() * dt / .3); let h = null; for (let s = 0; s < st && !h; s++) { m.addScaledVector(b.v, dt / st); h = this.world.hit(m.x, m.y, m.z, .12 + b.k * .1); if (m.y > 12) h = null; } if (b.l) { b.l.position.copy(m); b.l.color.setHex(0xff7326); b.l.intensity = 22 * b.k; }
      b.em += dt * 60; while (b.em > 1) { b.em--; f.sprite(T.FLAME, m.x + R(-.08, .08), m.y + R(-.05, .1), m.z + R(-.08, .08), { vx: b.v.x * .12, vy: b.v.y * .12 + .4, vz: b.v.z * .12, s0: 1.35 * b.k, s1: .35 * b.k, life: R(.22, .42), c: [1.7, 1.5, 1.4], rot: R(-.8, .8) }); if (Math.random() < .5) f.spark(m.x, m.y, m.z, b.v.x * .2 + R(-1, 1), b.v.y * .2 + R(-.5, 1.5), b.v.z * .2 + R(-1, 1), { g: 4 }); }
      if (h || b.t > 3) { const k = .62 + b.k * .32; f.explode(m, k); if (m.y < 1.2) { f.decal(m.x, m.z, 2.6 * k + .8, 3); f.ring(V().set(m.x, .05, m.z), 2.2 * k, .4, .7); } this.world.damage(m.x, m.y, m.z, b.r, b.dmg, 1.3); sfx.boom(.5 * k); const d = m.distanceTo(this.player.pos); this.shake(.3 * k / (1 + d * .09)); b.m.visible = false; if (b.l) f.give(b.l); this.balls.splice(i, 1); } }
  }
  updateCam(dt) {
    if (!get().started) { // title: drift in front of him, framed to the right of the name
      const p = this.player.pos, a = Math.PI + .25 + Math.sin(this.fx.time * .22) * .3, wide = this.camera.aspect > 1, d = wide ? 3.3 : 4.6, o = wide ? .95 : 0; this.camera.position.set(p.x + Math.sin(a) * d, 1.25, p.z + Math.cos(a) * d);
      this.camera.lookAt(p.x - Math.cos(a) * o, wide ? 1.35 : .9, p.z + Math.sin(a) * o); return;
    }
    const c = this.cam, p = this.player.pos; this.ct ||= p.clone(); this.ct.lerp(p, 1 - Math.exp(-14 * dt)); c.k = (c.k || 0) + (c.cine - (c.k || 0)) * (1 - Math.exp(-5 * dt)); const e = c.k, yaw = c.yaw + e * Math.PI * .86, pit = c.pitch * (1 - e) - .06 * e, dist = c.dist * (1 - e) + 3.9 * e, t = V().set(this.ct.x, this.ct.y + 1.75 - e * .15, this.ct.z), s = .62 * (1 - e) * Math.min(1, this.camera.aspect); t.x += Math.cos(yaw) * s; t.z -= Math.sin(yaw) * s;
    const cp = Math.cos(pit), o = V().set(Math.sin(yaw) * cp, Math.sin(pit), Math.cos(yaw) * cp); let d = .8; for (; d < dist; d += .2) { const x = t.x + o.x * d, y = t.y + o.y * d, z = t.z + o.z * d; const h = this.world.hit(x, Math.max(y, .2), z, .15); if (y < .3 || h === 'house' || h?.solid) break; } this.cd_ = this.cd_ === undefined ? d : d < this.cd_ ? d : this.cd_ + (d - this.cd_) * (1 - Math.exp(-6 * dt)); this.camera.position.copy(t).addScaledVector(o, this.cd_); this.camera.lookAt(t); this.world.clearView(this.camera.position, V().set(p.x, p.y + 1.3, p.z), dt);
    c.shake = Math.max(0, c.shake - dt * 1.9); const q = c.shake ** 2 * .22, n = this.fx.time * 34; this.camera.position.x += Math.sin(n * 1.1) * q; this.camera.position.y += Math.sin(n * 1.37 + 1) * q; this.camera.rotation.z += Math.sin(n * .9 + 2) * q * .12; const fv = (this.camera.aspect < 1 ? 68 : 52) + Math.min(9, Math.max(0, Math.hypot(this.player.vel.x, this.player.vel.z) - 6) * .8); if (Math.abs(this.camera.fov - fv) > .02) { this.camera.fov += (fv - this.camera.fov) * (1 - Math.exp(-6 * dt)); this.camera.updateProjectionMatrix(); }
  }
  frame(now) {
    const gap = now - this.last; let raw = Math.min(.05, gap / 1000); this.last = now; if (gap > 250) this.low = this.ft = this.fn = 0; // the browser paused us, that is not a slow machine
    this.tick(raw); const sh = this.moon.shadow; sh.autoUpdate = get().quality === 'ultra'; if (!sh.autoUpdate) sh.needsUpdate = !(this.odd = !this.odd); this.pipe.render();
    this.ft = (this.ft || 0) + raw; this.fn = (this.fn || 0) + 1; if (this.ft > .5) { const fps = this.fn / this.ft; set({ fps: Math.round(fps) }); this.ft = this.fn = 0; if (get().started && !document.hidden) { this.low = fps < 28 ? (this.low || 0) + 1 : 0; if (this.low > 8 && get().quality !== 'fast') { this.low = 0; this.cycle(); } } }
  }
  tick(raw) {
    let dt = raw; if (this.freeze > 0) { this.freeze -= raw; dt = raw * .06; } for (const k in this.cd) this.cd[k] = Math.max(0, this.cd[k] - dt); this.power = Math.max(0, this.power - dt * (this.ulting ? 0 : .9)); grade.flash.value = Math.max(0, grade.flash.value - raw * 2.2); this.energy = Math.min(100, this.energy + dt * 1.6); if ((this.hitT = (this.hitT || 0) - dt) < 0) this.hits = 0;
    if (this.fireHeld) this.skill('fire'); this.move(dt); this.player.update(dt, { power: this.power }); this.world.update(dt, this.player.pos); this.updateBalls(dt); this.updateCam(dt); this.weather.update(dt, this.player.pos); this.nature.update(dt); this.fx.update(dt);
    for (let i = 0; i < 2; i++) if (Math.random() < dt * 14) { const a = R(0, 6.28), r = R(2, 16); this.fx.spark(this.player.pos.x + Math.cos(a) * r, R(.1, 3), this.player.pos.z + Math.sin(a) * r, R(-.3, .5), R(.2, .8), R(-.3, .3), { g: -.15, life: R(2, 4), size: .016, k: 5, drag: .1 }); }
    if ((this.ui = (this.ui || 0) + raw) > .07) { this.ui = 0; set({ cd: { ...this.cd }, energy: this.energy, broken: this.world.broken, combo: this.hits }); }
  }
  dispose() { this.dead = true; this.off?.forEach((f) => f()); this.renderer?.setAnimationLoop(null); this.renderer?.domElement.remove(); this.renderer?.dispose(); }
}
