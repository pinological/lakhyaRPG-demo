// Everything that survives closing the game: embers, shrine upgrades, settings, the last night's checkpoint and Kali's progress.
import { create } from 'zustand';
const KEY = 'lakhya.save', first = { v: 1, embers: 0, perm: {}, best: 0, nights: 0, won: 0, friend: false, places: [], night: null, set: { sens: 1, follow: true, hud: .7, music: true, sfx: true, showFps: true, gfx: null, q: null, sharp: 0, auto: null } };
const read = () => { try { const d = JSON.parse(localStorage.getItem(KEY)) || {}; if (d.set?.muted) d.set.music = d.set.sfx = false; delete d.set?.muted; /* there used to be one switch for all sound */ return { ...first, ...d, perm: { ...d.perm }, set: { ...first.set, ...d.set } }; } catch { return structuredClone(first); } };
export const useSave = create(() => read());
useSave.subscribe((s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} });
export const save = useSave.setState, saved = useSave.getState, tune = (o) => save({ set: { ...saved().set, ...o } });
// the shrine: bought with embers, kept for good. [name, what one level does, levels, first price]
export const SHRINE = {
  fist: ['Stronger fists', '8% more damage', 5, 40], mask: ['Older mask', '10 more health', 5, 35], feet: ['Lighter feet', '4% faster', 3, 45], hands: ['Quicker hands', 'Skills recharge 7% faster', 3, 50],
  leap: ['Higher leap', 'Jump and bubble carry you higher', 3, 40], pop: ['Bursting bubble', 'The bubble hits harder and wider when it pops', 3, 50], doors: ['Barred doors', 'Houses take 20% more damage', 3, 60], paws: ['Sharper claws', 'Kali hits harder', 3, 45], gift: ['First gift', 'Begin each night with a power', 1, 120], again: ['Look again', 'Swap the gifts on offer once more each night', 3, 55], life: ['Second flame', 'Rise once when you fall', 1, 200] };
export const lvl = (k) => saved().perm[k] || 0, price = (k) => SHRINE[k][3] * (lvl(k) + 1);
export const buy = (k) => { const s = saved(), c = price(k); if (lvl(k) >= SHRINE[k][2] || s.embers < c) return false; save({ embers: s.embers - c, perm: { ...s.perm, [k]: lvl(k) + 1 } }); return true; };
