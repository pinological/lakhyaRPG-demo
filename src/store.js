import { create } from 'zustand';
export const useGame = create(() => ({
  progress: 0, stage: 'Waking the drums', ready: false, started: false, error: null,
  cd: { fire: 0, slam: 0, dash: 0, ult: 0 }, energy: 40, broken: 0, combo: 0, fps: 0, quality: 'ultra', locked: false, help: true, muted: false, banner: null,
}));
export const set = useGame.setState, get = useGame.getState;
