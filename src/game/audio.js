import { late } from './download.js';
// Real recordings (all CC0, see public/sfx/CREDITS.txt), several takes of each so nothing repeats, layered and placed in the square.
// Weather and birds are synthesised, because they never stop and never repeat.
const TAKES = { punch: 5, heavy: 3, whoosh: 4, boom: 3, blast: 3, rumble: 1, fire: 4, wood: 3, rubble: 4, pot: 3, stone: 2, thud: 3, hurt: 2, gong: 1, bell: 2, jingle: 1, khyah: 4, roar: 3, kich: 2, moan: 3, meow: 4, step: 3, purr: 1, crackle: 1, damaru: 1, twang: 1, woodbell: 1, tbell: 1 };
let ac, out, wet, nb, amb, quiet = false, day = 0, ear = { x: 0, z: 0, yaw: 0 }, spot = null;
let voices = 0; const live = {}; // how many recordings are sounding, in all and of each
const buf = {}, last = {}, when = {}, R = (a, b) => a + Math.random() * (b - a);
let filming = false; // a film is talking: the square keeps quiet until it is done
export const hush = (v) => { filming = v; if (ac) (v ? ac.suspend() : ac.resume())?.catch?.(() => {}); tune_(); };
export function initAudio() {
  if (ac) { if (ac.state !== 'running' && !filming) ac.resume(); tune_(); return; }
  ac = new AudioContext(); out = ac.createGain(); out.gain.value = quiet ? 0 : .8; songs = ac.createGain(); songs.gain.value = still ? 0 : .8; const cp = ac.createDynamicsCompressor(); cp.threshold.value = -14; cp.ratio.value = 5; cp.attack.value = .004; cp.release.value = .16; out.connect(cp).connect(ac.destination); songs.connect(ac.destination); /* past the compressor, so a loud blow does not make the music dip */
  // brick courtyard: a short dense echo that everything feeds a little
  const L = Math.floor(ac.sampleRate * 1.5), ir = ac.createBuffer(2, L, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < L; i++) { const t = i / L; lp += ((Math.random() * 2 - 1) - lp) * (.55 - t * .42); d[i] = lp * (1 - t) ** 3.2 * (i < 700 ? i / 700 : 1); } }
  const cv = ac.createConvolver(); cv.buffer = ir; wet = ac.createGain(); wet.gain.value = 1; wet.connect(cv).connect(out);
  nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  amb = noise(.02, 1e6, 300, 'lowpass', 300); ambience(); beat(); birds(); music();
  for (const n in TAKES) for (let i = 1; i <= TAKES[n]; i++) fetch(`/sfx/${n}${i}.mp3`).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => ac.decodeAudioData(b)).then((b) => { (buf[n] ||= []).push(b); }).catch((e) => console.warn('sound missing', n + i, e.message));
}
// The square's own music, over and over and low. It is played as a stream: six minutes unpacked in memory would be over 100 MB
let song_ = false, still = false, songs, reel, asked = false;
const LOW = .2, SONG = '/audio/dhime.mp3';
// iPhones let a player sound only if it was started by a tap. The music is still on its way then, so a blink of silence goes first and opens the door
const HUSH = () => { const n = 800, b = new Uint8Array(44 + n).fill(128), v = new DataView(b.buffer), w = (o, t) => [...t].forEach((c, i) => { b[o + i] = c.charCodeAt(0); }); w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true); return URL.createObjectURL(new Blob([b], { type: 'audio/wav' })); };
function tune_() { if (!reel) return; if (!still && !asked) { asked = true; reel.src = HUSH(); reel.play()?.catch?.(() => {}); late(SONG).then(() => { const h = reel.src; reel.src = SONG; URL.revokeObjectURL(h); tune_(); }); } if (!reel.src) return; if (still || filming || document.hidden) reel.pause(); else if (reel.paused) reel.play()?.catch?.(() => {}); }
function music() {
  reel = new Audio(); reel.loop = true; reel.preload = 'auto'; const g = ac.createGain(); g.gain.value = LOW; ac.createMediaElementSource(reel).connect(g).connect(songs);
  reel.addEventListener('playing', () => { song_ = reel.src.endsWith(SONG); }); reel.addEventListener('error', () => { song_ = false; }); document.addEventListener('visibilitychange', tune_); tune_();
}
// the two switches in the settings: blows, spirits and the square's own sounds; and the music
export const mute = (m) => { quiet = m; if (out) out.gain.value = m ? 0 : .8; };
export const muteMusic = (m) => { still = m; if (songs) songs.gain.value = m ? 0 : .8; tune_(); };
export const setDay = (v) => { day = v; if (amb) amb.gain.setTargetAtTime(v ? .008 : .02, ac.currentTime, .6); };
// where the listener stands, and where the next sounds come from
export const listen = (x, z, yaw) => { ear.x = x; ear.z = z; ear.yaw = yaw; };
export const from = (x, z) => { const a = x - ear.x, b = z - ear.z, d = Math.hypot(a, b); spot = { g: 1 / (1 + Math.max(0, d - 3) * .11), pan: d < .5 ? 0 : (a * Math.cos(ear.yaw) - b * Math.sin(ear.yaw)) / d * Math.min(.75, d * .12) }; queueMicrotask(() => { spot = null; }); return sfx; };
// one recording: random take, a little random pitch, optional delay, echo amount and tone
function play(n, vol = 1, { rate = 1, vary = .07, at = 0, echo = .22, lp = 0, gap = .03, max = 0 } = {}) {
  const b = buf[n]; if (!b?.length || voices >= 14 || (live[n] || 0) >= 3) return null; const t = ac.currentTime + at; if (t - (when[n] ?? -9) < gap) return null; when[n] = t; let i = Math.floor(Math.random() * b.length); if (b.length > 1 && i === last[n]) i = (i + 1) % b.length; last[n] = i;
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b[i]; s.playbackRate.value = rate * R(1 - vary, 1 + vary); let e = s; if (lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; e = e.connect(f); } g.gain.value = vol * (spot?.g ?? 1); e.connect(g); let o = g; if (spot?.pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = spot.pan; o = g.connect(p); }
  o.connect(out); if (echo) { const w = ac.createGain(); w.gain.value = echo; o.connect(w).connect(wet); } voices++; live[n] = (live[n] || 0) + 1; s.onended = () => { voices--; live[n]--; }; s.start(t); if (max) { g.gain.setValueAtTime(g.gain.value, t + max * .6); g.gain.linearRampToValueAtTime(0, t + max); s.stop(t + max + .02); } return { s, g };
}
function noise(vol, dur, f0, type = 'lowpass', f1 = f0, q = .7, at = 0) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime + at; s.buffer = nb; s.loop = true; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); if (dur < 1e5) { f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.02, dur * .1)); g.gain.exponentialRampToValueAtTime(.0008, t + dur); } else g.gain.value = vol;
  s.connect(f).connect(g).connect(out); s.start(t, Math.random()); if (dur < 1e5) s.stop(t + dur); return g;
}
function tone(vol, dur, f0, f1, type = 'sine', at = 0, echo = 0, soft = 0) { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); if (soft) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + soft); } else g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g).connect(out); if (echo) { const w = ac.createGain(); w.gain.value = echo; g.connect(w).connect(wet); } o.start(t); o.stop(t + dur); }
// dhime drum at night: a deep left hand, a dry right hand. It gets busier in a fight. By day, a few slow plucked notes.
let bi = 0, heat = 0; export const setHeat = (v) => { heat = v; };
const PENTA = [262, 294, 330, 392, 440, 523, 587];
function beat() {
  if (ac.state === 'running' && !quiet && !song_) { if (day) { if (bi % 5 === 0 && Math.random() < .62) { const f = PENTA[Math.floor(Math.random() * 7)]; tone(.045, 1.9, f, f * .999, 'triangle', 0, .9, .004); tone(.016, .9, f * 2.003, f * 2, 'sine', 0, .6); if (Math.random() < .35) tone(.03, 1.6, f * 1.5, f * 1.498, 'triangle', .29, .9, .004); } }
    else { const p = [1, 0, 0, .5, 0, .6, 0, 0, .9, 0, .5, .5, 0, .6, 0, .3], q = [0, 0, .4, 0, .5, 0, .4, .3, 0, .4, 0, 0, .5, 0, .4, .4], i = bi % 16, v = p[i], w = q[i] * heat; if (v) { tone(.2 * v, .34, 98, 50, 'sine', 0, .25); noise(.05 * v, .03, 900, 'lowpass', 300); } if (w > .05) { tone(.055 * w, .08, 390, 310, 'triangle', 0, .3); noise(.07 * w, .05, 2300, 'bandpass', 1500, 1.4); } } bi++; }
  setTimeout(beat, day ? 330 : 265 - heat * 25);
}
function birds() { // sparrows on the eaves, pigeons underneath
  if (day && ac.state === 'running' && !quiet) { const f = R(2700, 4300), n = 2 + Math.floor(R(0, 5)), v = R(.006, .018); if (Math.random() < .72) for (let i = 0; i < n; i++) tone(v, R(.05, .1), f * R(.92, 1.1), f * R(.75, 1.25), 'sine', i * R(.1, .15), .8, .012); else for (let i = 0; i < 1; i++) { spot = { g: .5, pan: R(-.6, .6) }; sfx.coo(); spot = null; } }
  setTimeout(birds, R(500, 2600));
}
// the square itself: wind that swells and drops, leaves moving with it, crickets and frogs after dark, water in the pond, far-off bells
const POND = { x: 1.9, z: -66.5 }; export const layers = {}; let gust = .4, rainy = 0;
const layer = (n, src, pan = 0) => { const g = ac.createGain(); g.gain.value = 0; let o = src.connect(g); if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; o = o.connect(p); } o.connect(out); return (layers[n] = g); };
const hiss = (type, f, q) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(); s.buffer = nb; s.loop = true; s.playbackRate.value = R(.85, 1.1); b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b); s.start(0, Math.random()); return b; };
// a few seconds of cricket song, looped; two of them at different speeds never line up
function song(f, len, gap, n) { const L = Math.floor(ac.sampleRate * len), b = ac.createBuffer(1, L, ac.sampleRate), d = b.getChannelData(0); for (let t = R(.05, gap); t < len - .3; t += gap * R(.8, 1.25)) for (let k = 0; k < n; k++) { const a = Math.floor((t + k * .034) * ac.sampleRate), m = Math.floor(.021 * ac.sampleRate); for (let i = 0; i < m && a + i < L; i++) d[a + i] += Math.sin(i / ac.sampleRate * 6.2832 * f) * Math.sin(i / m * Math.PI) ** 2; } const s = ac.createBufferSource(); s.buffer = b; s.loop = true; s.start(); return s; }
function ambience() {
  const low = hiss('bandpass', 260, .5); layer('wind', low); layer('leaves', hiss('highpass', 3400, .4), .25); layer('water', hiss('bandpass', 620, .8)); layer('crickets', song(4300, 6.1, .62, 3), -.45); layer('crickets2', song(4750, 7.3, .9, 4), .5);
  const near = (p) => Math.hypot(p.x - ear.x, p.z - ear.z), to = (n, v, k = 1.2) => layers[n].gain.setTargetAtTime(v, ac.currentTime, k);
  const mix = () => { if (ac.state === 'running') { gust += (R(.1, 1) - gust) * .45; const calm = 1 - Math.min(1, heat) * .7, dry = 1 - Math.min(1, rainy); low.frequency.setTargetAtTime(190 + gust * 210, ac.currentTime, 1.4); to('wind', (day ? .05 : .075) * (.35 + gust), 1.4); to('leaves', (day ? .014 : .009) * gust * gust * 1.6, 1); to('water', .05 / (1 + Math.max(0, near(POND) - 9) ** 2 * .02)); to('crickets', day ? 0 : .02 * calm * dry); to('crickets2', day ? 0 : .014 * calm * dry); } setTimeout(mix, R(1400, 3200)); }; mix(); far();
}
// now and then, something further away
function far() {
  if (ac.state === 'running' && !quiet) { const k = Math.random(), pond = Math.hypot(POND.x - ear.x, POND.z - ear.z), calm = heat < .3;
    if (gust > .65 && Math.random() < .5) { const n = 2 + Math.floor(R(0, 4)); for (let i = 0; i < n; i++) { const f = PENTA[Math.floor(Math.random() * 7)] * 4; tone(.011, 1.6, f, f * .999, 'sine', i * R(.12, .3), .9, .003); tone(.004, .7, f * 2.76, f * 2.75, 'sine', i * .2, .6, .003); } } // wind chimes under the eaves
    else if (k < .16) play('gong', .1, { rate: R(1.9, 2.1), echo: 1, lp: 1500 }); // a temple bell some streets away
    else if (day && k > .72) for (let i = 0; i < 1 + Math.floor(R(0, 3)); i++) play('tbell', .06, { rate: R(.92, 1.02), at: i * R(.5, .8), gap: 0, echo: 1, lp: 2400 }); // someone rings the shrine's bell on the way past
    else if (day) { if (k < .45) for (let i = 0; i < 5; i++) noise(.02, .07, 1100, 'bandpass', 600, .8, i * R(.08, .13)); } // prayer flags flapping
    else if (calm && k < .4) for (const [d, l] of [[0, .22], [.42, .16], [.62, .5]]) tone(.022, l, 395, 360, 'sine', d, 1, .05); // an owl
    if (pond < 30) { const v = 1 / (1 + pond * .06); if (!day && !rainy && Math.random() < .8) { const f = R(150, 210), n = 2 + Math.floor(R(0, 3)); for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) tone(.05 * v, .035, f * 2, f * 1.7, 'triangle', i * .42 + j * .036, .3, .008); } else for (let i = 0; i < 2; i++) tone(.028 * v, .09, R(500, 700), R(1000, 1300), 'sine', i * R(.2, .6), .6, .006); } // frogs, or a drip
  }
  setTimeout(far, R(3500, 9000));
}
let rn; export const rainVol = (v) => { rainy = v; if (!ac) return; if (!rn && v < .01) return; rn ||= [noise(.0001, 1e6, 6200, 'highpass', 6200, .3), noise(.0001, 1e6, 900, 'bandpass', 900, .35)]; rn[0].gain.setTargetAtTime(v * .05 + .00001, ac.currentTime, .4); rn[1].gain.setTargetAtTime(v * .06 + .00001, ac.currentTime, .4); };
// long sounds that fade in and out
const held = {}; function loop(n, vol) { if (!ac) return; let h = held[n]; if (!h) { if (vol < .005 || !buf[n]) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf[n][0]; s.loop = true; g.gain.value = 0; s.connect(g).connect(out); s.start(); h = held[n] = g; } h.gain.setTargetAtTime(vol, ac.currentTime, .25); }
export const purr = (v) => loop('purr', v), crackle = (v) => loop('crackle', v);
const A = (f) => (...a) => { if (ac && ac.state === 'running') try { f(...a); } catch (e) { console.warn('sound skipped', e); } }; // sound must never stop the game
export const sfx = {
  // the charged blow: a hum that climbs as the ball grows, a ripping throw, and a burst with weight under it
  charge: A((leaf) => { play('twang', .6, { rate: .6, echo: .5 }); const f = leaf ? 196 : 110; tone(.11, 1.15, f, f * 3, 'sawtooth', 0, .4, .8); tone(.14, 1.15, f / 2, f * 1.5, 'sine', 0, .2, .7); play(leaf ? 'wood' : 'fire', .55, { rate: leaf ? .7 : .8, max: 1.1, echo: .2 }); for (let i = 0; i < 9; i++) noise(.04 + i * .006, .05, 1200 + i * 420, 'bandpass', 900 + i * 380, 2.5, i * .1); }),
  hurl: A((leaf) => { play('twang', .9, { rate: leaf ? 1.2 : .8, echo: .4 }); play('whoosh', 1, { rate: .55, echo: .4 }); play('whoosh', .6, { rate: 1.3, at: .03 }); noise(.22, .32, 5200, 'bandpass', 600, .8); tone(.3, .28, leaf ? 420 : 260, 60, 'triangle', 0, .3); if (!leaf) play('fire', .8, { rate: 1.2 }); }),
  burst: A((k = 1, leaf) => { play('boom', .8 + k * .3, { rate: 1 - k * .2, echo: .45 }); play('blast', .5 + k * .3, { rate: leaf ? 1.25 : .8, echo: .5 }); tone(.7 * (spot?.g ?? 1), .55, 90, 28, 'sine', 0, .3); noise(.4, .09, 7000, 'highpass', 2400, .5); if (leaf) { play('wood', .7, { rate: 1.3, echo: .4 }); for (const [f, d] of [[587, .02], [784, .07], [988, .12]]) tone(.06, .7, f, f, 'triangle', d, .8, .01); } else { play('fire', .9, { rate: .7, at: .05, max: 1.2 }); play('rumble', .5, { rate: 1.1, max: 1.8 }); } }),
  herb: A(() => { play('tbell', .4, { rate: 1.5, echo: .7 }); for (const [f, d] of [[659, 0], [880, .14], [1319, .28]]) tone(.07, .9, f, f, 'sine', d, .9, .01); }),
  heal: A(() => { for (const [f, d] of [[392, 0], [523, .07], [659, .14], [784, .21], [1047, .3]]) tone(.09, .6, f, f * 1.005, 'triangle', d, .7, .01); play('jingle', .5, { rate: 1.5, echo: .5 }); }),
  warn: A(() => { if (ac.currentTime - (when.alert ?? -9) < 6) return; when.alert = ac.currentTime; play('woodbell', .45); }), // one quiet knock, and not again for a while
  cast: A(() => { play('fire', .8); play('whoosh', .4); }),
  swing: A((k = 1) => { play('whoosh', .5, { rate: k, echo: .1 }); play('fire', .2, { rate: 1.25 * k, max: .35, echo: .05 }); }),
  punch: A((k = 1) => { if (k > 1.25) { play('heavy', 1.05, { rate: .95 }); play('punch', .6, { rate: .8 }); } else play('punch', .95, { rate: 1.12 - (k - 1) * .6 }); tone(.4 * k, .13, 120, 44); }),
  pop: A((k = 1) => { play('jingle', .5 * k, { rate: 1.7 }); play('whoosh', .5 * k, { rate: 1.6 }); play('bell', .2, { rate: 1.9, echo: .5 }); }), zap: A((k = 1) => { const g = k * (spot?.g ?? 1); // a dry tear, a body blow, a hiss of sparks, then the sky rolling away
    noise(.62 * g, .07, 9000, 'highpass', 2600, .4); for (let i = 0; i < 8; i++) noise(.34 * g * (1 - i / 9), R(.018, .045), R(3500, 7500), 'bandpass', R(900, 2000), 1.1, i * R(.014, .024)); play('blast', .75 * k, { rate: 1.55, echo: .5 }); play('heavy', .5 * k, { rate: .8, at: .015, echo: .3 }); tone(.5 * g, .5, 130, 32, 'sine', .01, .3);
    for (let i = 0; i < 9; i++) noise(.09 * g * (1 - i / 11), R(.01, .035), R(5000, 9000), 'bandpass', 4200, 3, .12 + i * R(.03, .06)); play('rumble', .7 * k, { rate: 1.25, at: .09, max: 2.4, echo: .55 }); noise(.2 * g, 1.7, 320, 'lowpass', 55, .6, .1); }),
  boom: A((k = 1) => { const v = Math.min(1.1, .3 + k * .65); play('boom', v, { rate: 1.1 - k * .14, echo: .4 }); play('fire', v * .5, { rate: .8, at: .03 }); if (k > .6) play('blast', v * .5, { rate: .85, echo: .4 }); if (k > 1) play('rumble', .5, { rate: 1.2, max: 2.2, echo: .2 }); }),
  crash: A((k = 1) => { if (k > 1) { play('blast', .5, { rate: .7 }); play('wood', .8, { rate: .75 }); for (let i = 0; i < 4; i++) play(i % 2 ? 'wood' : 'rubble', .75 - i * .1, { rate: R(.7, 1), at: .1 + i * .24, gap: 0, echo: .35 }); play('rumble', .35, { rate: 1.6, max: 1.6 }); } else { play('pot', .75 * k + .2); play('stone', .3, { at: .08 }); } }),
  dash: A(() => { play('twang', .45, { rate: 1.3 }); play('whoosh', .9, { rate: .6, echo: .3 }); play('fire', .75, { rate: .9 }); }),
  dodge: A(() => { play('whoosh', .7, { rate: .85 }); play('jingle', .3, { rate: 1.2 }); }), perfect: A(() => { play('bell', .55, { rate: 1.5, echo: .8 }); play('whoosh', .5, { rate: .45, echo: .6 }); }),
  roar: A(() => { play('roar', 1.05, { rate: .85, vary: .04, echo: .5 }); play('khyah', .5, { rate: .55, echo: .5 }); }),
  meow: A((k = 1) => { play('meow', .7 * k, { vary: .05, echo: .25, gap: .3 }); }),
  spook: A(() => { play('moan', .36, { rate: R(1.1, 1.5), echo: .7, gap: .4, max: 1.8 }); }),
  // Jakari: wood that creaks and tears, a deep skin drum, a glassy green shield
  vine: A((k = 1) => { play('wood', .55 * k, { rate: .62, echo: .3 }); play('whoosh', .6 * k, { rate: .55 }); play('rubble', .35 * k, { rate: 1.2, at: .05 }); for (let i = 0; i < 5; i++) noise(.09 * k, .05, R(500, 1400), 'bandpass', 260, 3, i * R(.03, .06)); }),
  drum: A((k = 1) => { const g = k * (spot?.g ?? 1); tone(.75 * g, .75, 105, 41, 'sine', 0, .5); tone(.2 * g, .16, 260, 120, 'triangle', 0, .3); play('heavy', .5 * k, { rate: .6, echo: .5 }); play('jingle', .4 * k, { rate: .8, echo: .4 }); }),
  leaf: A(() => { play('whoosh', .7, { rate: 1.35 }); for (let i = 0; i < 6; i++) noise(.05, .05, R(4000, 8000), 'highpass', 2500, .6, i * .022); }), kindle: A((k = 1) => { play('fire', .6 * k, { rate: 1.1 + k * .4, max: .3, gap: .04 }); tone(.12 * k, .1, 150 + k * 120, 70, 'sine'); }),
  shield: A(() => { for (const [f, d] of [[196, 0], [294, .09], [392, .18], [587, .27]]) tone(.09, 1.6, f, f * 1.01, 'triangle', d, .9, .05); play('whoosh', .8, { rate: .4, echo: .6 }); }), ping: A(() => { const f = R(620, 900); tone(.09, .32, f, f * .96, 'triangle', 0, .6); play('punch', .3, { rate: 1.5 }); }),
  shatter: A(() => { play('pot', .9, { rate: 1.5, echo: .5 }); play('stone', .6, { rate: 1.6 }); play('bell', .5, { rate: 1.9, echo: .8 }); play('blast', .5, { rate: 1.3 }); for (let i = 0; i < 9; i++) tone(.05, .3, R(1400, 3600), R(1200, 3000), 'sine', i * R(.02, .05), .7); }),
  wail: A((k = 1, who = 'khyah') => { if (who === 'lakhey') { play('hurt', .7, { rate: 1.1 / k, echo: .4 }); play('fire', .4, { rate: 1.2 }); } else if (who === 'jakari') { play('hurt', 1, { rate: .7, echo: .7 }); play('roar', .9, { rate: .7, echo: .8 }); } else if (who === 'banjhankrini') { play('hurt', .8, { rate: .85 / k, echo: .6 }); play('wood', .3, { rate: .8 }); } else if (who === 'masan') { play('moan', .7, { rate: 1.25 / k, echo: .5 }); play('rubble', .35, { rate: .7 }); } else if (who === 'kichkandi') play('kich', .55, { rate: 1.05 / k, echo: .6 }); else play('khyah', .75, { rate: .9 / k, echo: .4 }); if (k > 1.3) play('moan', .8, { rate: .8, echo: .8 }); }),
  grunt: A((who) => { who === 'jakari' || who === 'lakhey' ? play('hurt', .3, { rate: .82, max: .35, gap: .3 }) : who === 'banjhankrini' ? play('hurt', .25, { rate: .92, max: .35, gap: .3 }) : who === 'masan' ? play('moan', .22, { rate: 1.6, max: .35, gap: .35 }) : who === 'kichkandi' ? play('kich', .2, { rate: 1.45, max: .3, gap: .25 }) : play('khyah', .34, { rate: 1.25, max: .4, gap: .2 }); }),
  growl: A((k = 1) => { k > 1.3 ? play('moan', .75, { rate: 1.2, echo: .6 }) : play('roar', .7, { rate: k, echo: .4 }); }),
  spit: A(() => { play('whoosh', .4, { rate: 1.3 }); play('moan', .22, { rate: 2, max: .5, gap: .1 }); }), thud: A(() => { play('thud', .75, { rate: .8 }); play('wood', .22, { rate: 1.2, max: .3 }); }), hurt: A(() => { play('hurt', .75); play('punch', .6, { rate: .8 }); }),
  horn: A(() => { play('tbell', .55, { vary: .01, echo: .5 }); play('damaru', .35, { gap: 1 }); play('gong', .5, { vary: .01, echo: .6 }); for (const [f, d] of [[147, .25], [220, .27], [196, .95], [294, .97]]) tone(.05, .85, f, f * .99, 'sawtooth', d, .5, .06); }),
  thunder: A((far = 1) => { const near = Math.max(0, 1 - far), v = 1 / (.7 + far * .5); if (near) { noise(.5 * near, .09, 7000, 'highpass', 1800, .4, far); for (let i = 0; i < 7; i++) noise(.3 * near, R(.03, .07), R(2000, 5000), 'bandpass', R(500, 1200), 1, far + i * .03); play('blast', .6 * near, { rate: .55, at: far, echo: .6 }); }
    play('rumble', 1.05 * v, { rate: .82, at: far, echo: .4 }); play('rumble', .7 * v, { rate: .6, at: far + R(.5, .9), echo: .5, lp: 700 }); for (let i = 0, t = far; i < 5; i++) { noise(.3 * v * R(.5, 1), R(.9, 1.7), R(150, 330), 'lowpass', 45, .7, t); t += R(.25, .75); } }), // it rolls: several low swells, never the same twice
  // Lakhey's bare feet. Walking: heel, then sole, the ankle bells barely stirring. Running: a hard slap, weight behind it, the bells shaken
  bells: A((fast = 0) => { if (fast) { play('step', .4, { rate: 1.04, vary: .1, echo: .1 }); play('thud', .13, { rate: 1.45, vary: .1, echo: .05 }); tone(.13, .1, 104, 52); play('jingle', .2, { rate: R(1.25, 1.55), echo: .12 }); } else { play('step', .2, { rate: .8, vary: .1, lp: 1900, echo: .07 }); play('step', .09, { rate: 1.15, at: .07, gap: 0, lp: 2600, echo: .05 }); tone(.07, .12, 82, 48); play('jingle', .07, { rate: R(1.05, 1.25), echo: .1 }); } }),
  // Kali's paws: soft pads, no heel. At a run the claws tick on the stone
  paw: A((v = 1, fast = 0) => { noise(.05 * v, .05, R(620, 820), 'lowpass', 170, .5); tone(.04 * v, .05, R(150, 185), 88); if (fast) { noise(.022 * v, .014, R(3000, 3900), 'bandpass', 2300, 2.2, .004); noise(.03 * v, .035, 1100, 'bandpass', 420, .8); } }),
  coo: A(() => { const g = .05 * (spot?.g ?? 1), f = R(300, 350); for (const [d, l, a, b] of [[0, .13, 1, 1.12], [.2, .5, 1.2, .94], [.78, .34, 1.06, .9]]) { tone(g, l, f * a, f * b, 'sine', d, .5, l * .3); for (let i = 0; i < l * 22; i++) tone(g * .3, .035, f * a * 1.02, f * b, 'triangle', d + i * .045, .3, .012); } }), // the purring roll in a pigeon's throat
  // the menus: a small wooden bead, a lighter one for passing over, a pair for a switch
  click: A(() => { tone(.075, .07, 640, 410, 'triangle', 0, .12); noise(.05, .014, 2600, 'bandpass', 1700, 1.2); }), hover: A(() => { tone(.016, .035, 930, 860, 'triangle'); }), flip: A((on) => { const [a, b] = on ? [520, 780] : [700, 460]; tone(.06, .06, a, a * .96, 'triangle', 0, .1); tone(.06, .09, b, b * .97, 'triangle', .07, .15); }), page: A(() => { noise(.05, .16, 2400, 'bandpass', 5200, .7); tone(.03, .06, 420, 330, 'triangle', .09); }),
  bell: A(() => { play('gong', .75, { rate: 1.5, vary: .02, echo: .8 }); play('bell', .4, { rate: .5, echo: .8 }); }), chime: A((k = 0) => { play('bell', .5, { rate: .8 * 1.122 ** k, vary: 0, echo: .8, gap: 0 }); }), orb: A((k = 0) => { tone(.05, .16, 620 * 1.06 ** k, 900 * 1.06 ** k, 'sine', 0, .3, .01); }),
  step: A((k = 1) => { play('step', .5 * k + .1, { rate: .85, gap: .05 }); play('jingle', .12, { rate: 1.3 }); }), stomp: A((k = 1) => { play('step', .7 * k, { rate: .7 }); play('jingle', .4 * k, { rate: R(.95, 1.1), echo: .3 }); tone(.22 * k * (spot?.g ?? 1), .36, 96, 48, 'sine', 0, .35); }), wings: A((n = 1) => { const birds = Math.min(4, 1 + (n >> 1)); for (let b = 0; b < birds; b++) for (let i = 0; i < 9; i++) { const t = b * R(.03, .09) + i * R(.058, .07) * (1 + i * .03); noise(.06 / (1 + b * .4) * (1 - i / 11), .045, R(1300, 1900), 'bandpass', 520, .9, t); if (i < 3) noise(.03, .02, 4200, 'bandpass', 2500, 1.4, t); } }), scratch: A(() => { noise(.07, .05, 2600, 'bandpass', 1500, 2); }), land: A((k = 1) => { play('thud', .3 * k, { rate: 1.3, echo: .1 }); }),
};
export const heard = () => ({ state: ac?.state, loaded: Object.fromEntries(Object.entries(buf).map(([k, v]) => [k, v.length])) });
