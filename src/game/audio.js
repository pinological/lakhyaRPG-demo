// Everything is synthesised, so there are no sound files to license.
let ac, out, nb, amb;
export function initAudio() {
  if (ac) { ac.resume(); return; }
  ac = new AudioContext(); out = ac.createGain(); out.gain.value = .55; const cp = ac.createDynamicsCompressor(); out.connect(cp).connect(ac.destination);
  nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  amb = noise(.035, 1e6, 320, 'lowpass', 320); beat();
}
export const mute = (m) => { if (out) out.gain.value = m ? 0 : .55; };
function noise(vol, dur, f0, type = 'lowpass', f1 = f0, q = .7, at = 0) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime + at; s.buffer = nb; s.loop = true; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); if (dur < 1e5) { f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.02, dur * .1)); g.gain.exponentialRampToValueAtTime(.0008, t + dur); } else g.gain.value = vol;
  s.connect(f).connect(g).connect(out); s.start(t, Math.random()); if (dur < 1e5) s.stop(t + dur); return g;
}
function tone(vol, dur, f0, f1, type = 'sine', at = 0) { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur); }
let bi = 0; // a slow dhime drum pattern under the scene
function beat() { const p = [1, 0, 0, .5, 0, .6, 0, 0, .9, 0, .5, .5, 0, .6, 0, .3], v = p[bi++ % 16]; if (v && ac.state === 'running') { tone(.16 * v, .28, 105, 52); if (v < .6) tone(.05 * v, .09, 420, 300, 'triangle'); } setTimeout(beat, 290); }
let rn; export const rainVol = (v) => { if (!ac) return; rn ||= noise(.0001, 1e6, 5200, 'bandpass', 5200, .35); rn.gain.setTargetAtTime(v * .11 + .0001, ac.currentTime, .4); };
const A = (f) => (...a) => { if (ac && ac.state === 'running') try { f(...a); } catch (e) { console.warn('sound skipped', e); } }; // sound must never stop the game
export const sfx = {
  cast: A(() => { noise(.35, .5, 500, 'bandpass', 2400, .8); tone(.12, .3, 220, 90, 'sawtooth'); }),
  boom: A((k = 1) => { noise(.75 * k, .9, 2600, 'lowpass', 90); tone(.7 * k, .6, 120, 32); }),
  crash: A((k = 1) => { for (let i = 0; i < 7; i++) noise(.22 * k, .09 + Math.random() * .12, 900 + Math.random() * 2600, 'bandpass', 500, 2.5, i * .06 + Math.random() * .08); noise(.35 * k, 1.1, 700, 'lowpass', 120); }),
  dash: A(() => { noise(.5, .65, 300, 'bandpass', 3200, .6); }),
  roar: A(() => { for (const f of [82, 87, 123]) tone(.16, 1.7, f * 1.7, f * .7, 'sawtooth'); noise(.4, 1.6, 700, 'bandpass', 240, 1.4); }),
  thunder: A((far = 1) => { noise(.5 / (.6 + far * .4), 3.4, 420, 'lowpass', 45, .7, far); noise(.3 / (.6 + far), .5, 1500, 'lowpass', 200, .7, far); tone(.3, 2.2, 62, 26, 'sine', far + .1); }),
  bells: A(() => { for (let i = 0; i < 3; i++) tone(.013, .14, 3600 + Math.random() * 1600, 3300, 'sine', i * .02); }),
  bell: A(() => { for (const [f, v] of [[196, .3], [392, .14], [531, .1], [784, .05]]) tone(v, 3.2, f, f * .995); }),
};
