import { createRoot } from 'react-dom/client';
import './style.css';
// The film comes first. The game is big, so it is not even asked for until the film is running with enough of it in hand to keep going,
// or until it is clear that it will not run here (no autoplay, no file, a very slow line).
// Everything drawn over the game is sized to the screen it is on: a short or narrow one gets smaller buttons and menus, never cut off ones
const fit = () => { const a = innerWidth, b = innerHeight, turned = document.documentElement.classList.contains('turned'), w = turned ? b : a, h = turned ? a : b; document.documentElement.style.setProperty('--s', (matchMedia('(pointer:coarse)').matches && h >= 480 ? Math.max(1, Math.min(1.4, h / 390, w / 750)) : Math.max(.55, Math.min(1, h / 440, w / 860))).toFixed(3)); };
addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 300)); visualViewport?.addEventListener('resize', fit); fit();
const film = document.getElementById('first');
document.body.classList.add('filming');
await new Promise((go) => { if (!film) return go(); const look = () => { if (!film.paused && film.currentTime > .15 && film.readyState > 3) go(); }; for (const e of ['timeupdate', 'canplaythrough', 'playing']) film.addEventListener(e, look); film.addEventListener('error', go); film.play()?.catch(go); setTimeout(go, 5000); });
const { default: App } = await import('./App.jsx');
createRoot(document.getElementById('root')).render(<App />);
