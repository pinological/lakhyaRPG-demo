import { create } from 'zustand';
import { mobile, level } from './game/env.js';
export const useGame = create(() => ({
  progress: 0, stage: 'Waking the drums', ready: false, started: false, error: null,
  cd: { fire: 0, slam: 0, dash: 0, ult: 0, dodge: 0 }, tier: 0, cat: null, energy: 40, broken: 0, combo: 0, fps: 0, quality: mobile ? level : 'ultra', res: mobile ? .85 : 1, weather: 'Clear', locked: false, ripe: false, gpu: true, help: true, muted: false, banner: null, run: null, picks: null, pickOf: '', swaps: 0, menu: null, end: null, film: null, chg: 0, hp: 100, maxHp: 100, hurt: 0, bind: null,
}));
export const set = useGame.setState, get = useGame.getState;
// for what is told many times a second: only what has really changed is passed on, so the screen is not laid out again for nothing
const same = (a, b) => a === b || (!!a && !!b && typeof a === 'object' && typeof b === 'object' && JSON.stringify(a) === JSON.stringify(b));
export const put = (o) => { const s = get(), n = {}; let any = false; for (const k in o) if (!same(s[k], o[k])) { n[k] = o[k]; any = true; } if (any) set(n); };
