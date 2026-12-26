// Each court asks something of its own, once a night, and pays for it: burn them in the square, stand your ground at the temple,
// fell the guardian at the Durbar, clear the forecourt under the eyes of Swayambhu, feed at Ason, stand before Akash Bhairav.
import { AREAS, areaAt } from './areas.js';
import { COURT } from './parkour.js';
import { INDRA } from './env.js';
import { sfx } from './audio.js';
const SPOT = { x: COURT.x, z: COURT.z + 2, r: 3.6 }, SKY = { x: INDRA.x - 2, z: INDRA.z - 1, r: 3.6 }, BURN = 25, HOLD = 20;
export class Goals {
  constructor(run) { this.run = run; this.e = run.e; this.reset(); }
  reset(done) { this.done = [0, 1, 2, 3, 4, 5].map((i) => done?.[i] || 0); this.burnt = [0, 0, 0, 0, 0, 0]; this.held = this.stood = 0; this.foe = null; }
  get court() { const p = this.e.player.pos; return areaAt(p.x, p.z); }
  kill(s) { const a = areaAt(s.x, s.z); this.burnt[a]++; if (s === this.foe) this.foe = 'down'; }
  // the ground to be held, while it still has to be
  get spot() { const a = this.court; return this.done[a] ? null : a === 1 ? SPOT : a === 5 ? SKY : null; }
  get text() {
    const a = this.court; if (this.done[a]) return null;
    const as = this.run.as; if (a === 0) return as ? `Fell ${Math.min(BURN, this.burnt[0])}/${BURN} dancers: the forest heals you` : `Burn ${Math.min(BURN, this.burnt[0])}/${BURN} spirits: four houses rise again`;
    if (a === 1) return `Hold the golden light ${Math.floor(this.held)}/${HOLD}s: ${as ? 'sharper leaves' : 'stronger fire'}`;
    if (a === 4) return `${as ? 'Fell' : 'Burn'} ${Math.min(BURN, this.burnt[4])}/${BURN} ${as ? 'dancers' : 'spirits'} in the market: each one after heals you`;
    if (a === 5) return `Hold the golden light ${Math.floor(this.stood)}/${HOLD}s: faster skills`;
    if (a === 3) return `${as ? 'Fell' : 'Burn'} ${Math.min(BURN, this.burnt[3])}/${BURN} ${as ? 'dancers' : 'spirits'} below the stupa: 30 more health`;
    return as ? `Fell ${Math.min(BURN, this.burnt[2])}/${BURN} dancers: an extra life` : 'Fell the guardian of the court: an extra life and a new power';
  }
  update(dt) {
    const a = this.court, e = this.e, run = this.run; if (this.done[a] || e.hp <= 0) return;
    if (a === 0) { if (this.burnt[0] >= BURN) { if (!run.as) run.mend(4); e.hp = Math.min(e.maxHp, e.hp + 30); this.win(a, run.as ? 'The forest heals you' : 'The square thanks you: four houses rise again'); } return; }
    if (a === 1) { const p = e.player.pos; if (Math.hypot(p.x - SPOT.x, p.z - SPOT.z) < SPOT.r) this.held += dt; if (this.held >= HOLD) { e.mods.dmg *= 1.25; e.hp = e.maxHp; this.win(a, run.as ? 'The temple’s blessing: you strike a quarter harder' : 'The temple’s blessing: your fire burns a quarter hotter'); } return; }
    if (a === 4) { if (this.burnt[4] >= BURN) { e.mods.leech += 3; e.hp = e.maxHp; this.win(a, 'Annapurna feeds you: every one you fell heals you'); } return; }
    if (a === 5) { const p = e.player.pos; if (Math.hypot(p.x - SKY.x, p.z - SKY.z) < SKY.r) this.stood += dt; if (this.stood >= HOLD) { e.mods.cd *= 1.25; e.hp = e.maxHp; this.win(a, 'Akash Bhairav watches over you: your skills return a quarter faster'); } return; }
    if (a === 3) { if (this.burnt[3] >= BURN) { e.maxHp += 30; e.hp = e.maxHp; this.win(a, 'Swayambhu’s blessing: 30 more health, and every wound closed'); } return; }
    if (!run.as && !this.foe) { this.foe = e.spirits.spawn('khyah', true); if (this.foe) run.say('The guardian of the Durbar Court wakes', 3); return; }
    if (run.as ? this.burnt[2] >= BURN : this.foe === 'down' || this.foe?.st === 'dead') { e.lives++; this.win(a, 'The Durbar is yours: an extra life'); if (!run.as) { run.lvPick = true; run.pick(); } }
  }
  win(a, words) { this.done[a] = 1; sfx.bell(); this.e.shake(.4); this.run.say(words, 3.5); }
}
