import { create } from 'zustand';
import { mobile } from './game/env.js';
export const useGame = create(() => ({
  progress: 0, stage: 'Waking the drums', ready: false, started: false, error: null,
  cd: { fire: 0, slam: 0, dash: 0, ult: 0, dodge: 0 }, tier: 0, cat: null, energy: 40, broken: 0, combo: 0, fps: 0, quality: mobile ? 'lite' : 'ultra', res: mobile ? .85 : 1, weather: 'Clear', locked: false, gpu: true, help: true, muted: false, banner: null, run: null, picks: null, pickOf: '', swaps: 0, menu: null, end: null, film: null, chg: 0, raid: null, hp: 100, maxHp: 100, hurt: 0, bind: null,
}));
export const set = useGame.setState, get = useGame.getState;
