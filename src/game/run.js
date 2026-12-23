// One night: six waves, an upgrade between each, a boss on the third and the sixth.
import { sfx } from './audio.js';
import { set, get } from '../store.js';
import { save, saved, lvl } from './save.js';
import { POWERS } from './powers.js';
import { mobile } from './env.js';
const WAVES = [
  { k: 8, s: 0, w: 'Clear', say: 'Khyahs are at the doors' }, { k: 9, s: 7, m: [8, 8], w: 'Mist', say: 'Kichkandis walk tonight' }, { k: 9, s: 4, m: [10, 10], w: 'Storm', boss: 'khyah', say: 'Kalo Khyah, the house breaker' },
  { k: 15, s: 11, m: [14, 14, 16], w: 'Rain', say: 'They come through the rain' }, { k: 13, s: 18, m: [16, 18, 18, 20], w: 'Mist', say: 'Kichkandis curse from the mist' }, { k: 12, s: 13, m: [18, 20, 22, 24], w: 'Storm', boss: 'kichkandi', say: 'Kichkandi, whose feet point backwards' }];
export const BOONS = {
  heart: ['Ember heart', 'Your fists and fire hurt spirits 35% more', (e) => { e.mods.dmg *= 1.35; }], twin: ['Flying fists', 'Every uppercut also throws a burning fist', (e) => { e.mods.shots++; }], anklets: ['Swift anklets', 'Move 14% faster', (e) => { e.mods.speed *= 1.14; }], leech: ['Vermilion oath', 'Each spirit you burn heals 4', (e) => { e.mods.leech += 4; }],
  beat: ['Dhime rhythm', 'Skills recharge 25% faster', (e) => { e.mods.cd *= 1.25; }], mask: ['Thicker mask', '30 more health, and heals 30', (e) => { e.maxHp += 30; e.hp += 30; }], mason: ['Night masons', 'Rebuild four fallen houses', (e) => { e.run.mend(4); }], blaze: ['Wide blaze', 'Your blasts reach 30% further', (e) => { e.mods.area *= 1.3; }], fervour: ['Dancer’s fervour', 'The ultimate charges 50% faster', (e) => { e.mods.gain *= 1.5; }] };
export const freshMods = () => ({ dmg: 1, area: 1, cd: 1, speed: 1, leech: 0, gain: 1, shots: 1 });
const need = (l) => 5 + l * 3; // spirits to burn for the next level
export class Run {
  constructor(eng) { this.e = eng; this.on = false; this.state = 'off'; this.houses = eng.world.props.filter((p) => p.house); this.min = Math.ceil(this.houses.length / 2); }
  // how many are still to come, the little ones counted one by one
  get left() { let n = this.e.spirits.alive; for (const k of this.q) n += k[0] === '*' ? +k.slice(1) : 1; return n; }
  get standing() { return this.houses.reduce((n, p) => n + !p.state, 0); }
  start(ck) { const e = this.e; this.on = true; this.lv = 0; this.xp = 0; this.wave = 0; this.kills = this.small = 0; this.swaps = lvl('again'); this.lvPick = false; this.fell = 0; this.clear = 0; e.world.hold = true; e.freshHero(); e.spirits.clear(); e.world.reset(true); e.nature.reset(); this.houses.forEach((p) => { p.hp = p.max = 10 * (1 + lvl('doors') * .2); }); if (ck) this.load(ck); else if (lvl('gift')) { const k = e.powers.can(); e.powers.add(k[Math.floor(Math.random() * k.length)]); } this.next(); }
  // a checkpoint is written at the start of every wave
  store() { const e = this.e; save({ night: { wave: this.wave - 1, kills: this.kills, small: this.small, lv: this.lv, xp: this.xp, swaps: this.swaps, mods: { ...e.mods }, hp: e.hp, max: e.maxHp, energy: e.energy, life: e.lives, pow: { ...e.powers.lv }, down: this.houses.map((p) => (p.state ? 1 : 0)) } }); }
  load(c) { const e = this.e; Object.assign(this, { wave: c.wave, kills: c.kills, small: c.small || 0, lv: c.lv, xp: c.xp, swaps: c.swaps }); Object.assign(e.mods, c.mods); e.maxHp = c.max; e.hp = c.hp; e.energy = c.energy; e.lives = c.life; for (const k in c.pow) for (let i = 0; i < c.pow[k]; i++) e.powers.add(k); this.houses.forEach((p, i) => { if (c.down[i]) e.world.ruin(p); }); }
  gain(n) { this.xp += n; }
  stop() { this.on = false; this.state = 'off'; this.e.world.hold = false; this.e.spirits.clear(); this.houses.forEach((p) => { p.max = 5; p.hp = Math.min(p.hp, 5); }); this.e.freshHero(); set({ run: null, picks: null, end: null }); }
  next() { const W = WAVES[this.wave++], S = this.e.spirits, q = []; this.state = 'wave'; this.t = 0; this.gap = 2.2; S.hard = 1 + (this.wave - 1) * .34; S.throwers = this.wave > 4 ? .5 : this.wave > 3 ? .3 : 0; for (let i = 0; i < W.k; i++) q.push('khyah'); for (let i = 0; i < W.s; i++) q.splice(Math.floor(Math.random() * (q.length + 1)), 0, 'kichkandi'); if (W.boss) q.unshift('!' + W.boss); (W.m || []).forEach((n, i, a) => q.splice(Math.floor((i + .6) / a.length * q.length), 0, '*' + Math.round(n * (mobile ? .7 : 1)))); this.q = q; const w = this.e.weather; w.go(W.w); w.next = 1e9; this.store(); this.say(`${W.boss ? 'Boss' : 'Wave ' + this.wave}: ${W.say}`, 3); sfx.horn(); this.push(); }
  say(t, s = 2) { set({ banner: t }); clearTimeout(this.bt); this.bt = setTimeout(() => { if (get().banner === t) set({ banner: null }); }, s * 1000); }
  mend(n) { const d = this.houses.filter((p) => p.state).sort(() => Math.random() - .5).slice(0, n); d.forEach((p) => this.e.world.restore(p)); return d.length; }
  update(dt) {
    if (!this.on || this.state !== 'wave') return; const S = this.e.spirits; this.t += dt;
    if (this.q.length && (this.gap -= dt) < 0 && S.alive - S.minis < 10 + this.wave * 1.6 && !(this.q[0][0] === '*' && S.minis > (mobile ? 24 : 40))) { const n = this.q.shift(); if (n[0] === '*') { S.pack(+n.slice(1)); this.gap = 2; return; } const b = n[0] === '!'; S.spawn(b ? n.slice(1) : n, b); this.gap = b ? 4 : Math.max(.55, 1.5 - this.wave * .13); }
    if (this.xp >= need(this.lv) && this.e.hp > 0 && !this.e.ulting && !this.clear) { this.xp -= need(this.lv); this.lv++; sfx.cast(); this.lvPick = true; return this.pick(); }
    if (this.standing < this.min && this.e.hp > 0) return this.finish(false, 'Too many houses fell'); if (this.e.hp <= 0) { if ((this.fell += dt) > 2.6) this.finish(false, 'The spirits put out your fire'); return; }
    if (!this.q.length && !S.alive && !this.clear) this.clear = 1.7; if (this.clear) { this.clear -= dt; if (this.clear <= 0) { this.clear = 0; this.wave >= WAVES.length ? this.finish(true, 'The square made it to morning') : this.pick(); } }
  }
  pick() { this.state = 'pick'; this.e.hold(true); const P = this.e.powers, pw = P.can().sort(() => Math.random() - .5).slice(0, this.lvPick ? 2 : 1); let ks = Object.keys(BOONS); if (this.standing === this.houses.length) ks = ks.filter((k) => k !== 'mason'); if (this.e.mods.shots > 3) ks = ks.filter((k) => k !== 'twin'); this.picks = [...pw, ...ks.sort(() => Math.random() - .5)].slice(0, 3); set({ picks: this.picks.map((k) => (pw.includes(k) ? { k, id: 'p' + k, pow: P.lv[k] || 0, name: POWERS[k][0], text: P.text(k) } : { k, id: 'g' + k, name: BOONS[k][0], text: BOONS[k][1] })), pickOf: this.lvPick ? `Level ${this.lv + 1}` : `Wave ${this.wave} cleared`, swaps: this.swaps, banner: null }); this.pw = pw; }
  swap() { if (this.state !== 'pick' || this.swaps < 1) return; this.swaps--; this.pick(); }
  choose(i) { if (this.state !== 'pick' || !this.picks[i]) return; const k = this.picks[i]; if (this.pw.includes(k)) this.e.powers.add(k); else BOONS[k][2](this.e); set({ picks: null }); this.e.hold(false); sfx.bell(); if (this.lvPick) { this.lvPick = false; this.state = 'wave'; return; } this.e.hp = Math.min(this.e.maxHp, this.e.hp + 25); this.next(); }
  finish(won, why) { const s = saved(), earn = Math.round(this.kills - this.small * .8) + (this.wave - (won ? 0 : 1)) * 12 + (won ? 100 : 0); save({ embers: s.embers + earn, nights: s.nights + 1, won: s.won + (won ? 1 : 0), best: Math.max(s.best, this.kills), night: null }); this.state = 'over'; this.clear = 0; this.e.hold(true); let best = 0; try { best = +localStorage.getItem('lakhya.best') || 0; if (this.kills > best) localStorage.setItem('lakhya.best', this.kills); } catch {} set({ end: { won, why, wave: this.wave, kills: this.kills, houses: this.standing, total: this.houses.length, best: Math.max(best, this.kills), earn }, banner: null }); this.push(); won ? sfx.bell() : sfx.wail(2); }
  push() { const e = this.e, b = e.spirits.boss; set({ run: this.on ? { wave: this.wave, waves: WAVES.length, left: this.left, lv: this.lv + 1, xp: this.xp / need(this.lv), pow: { ...e.powers.lv }, houses: this.standing, total: this.houses.length, min: this.min, boss: b ? { name: b.kind === 'khyah' ? 'Kalo Khyah' : 'Kichkandi', k: b.hp / b.max } : null } : null, hp: e.hp, maxHp: e.maxHp }); }
}
