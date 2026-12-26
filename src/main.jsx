import { createRoot } from 'react-dom/client';
import './style.css';
import { bench } from './bench.js';
// The film comes first. The game is big, so it is not even asked for until the film is running with enough of it in hand to keep going,
// or until it is clear that it will not run here (no autoplay, no file, a very slow line).
// Everything drawn over the game is sized to the screen it is on: a short or narrow one gets smaller buttons and menus, never cut off ones
const fit = () => { const a = innerWidth, b = innerHeight, turned = document.documentElement.classList.contains('turned'), w = turned ? b : a, h = turned ? a : b; const touch = matchMedia('(pointer:coarse)').matches, s = touch && h >= 480 ? Math.max(1, Math.min(1.4, h / 390, w / 750)) : Math.max(.55, Math.min(1, h / 440, w / 860)), st = document.documentElement.style; st.setProperty('--W', w + 'px'); st.setProperty('--H', h + 'px'); /* the page's own width and height, also when an iPhone page is turned */ st.setProperty('--k', touch ? 1 : .76); /* with a mouse nothing has to be big enough for a thumb */ st.setProperty('--s', s.toFixed(3)); /* the attack buttons have a size of their own: a thumb is as wide on a phone as on a tablet, so they grow far less than the screen does */ st.setProperty('--b', (!touch ? .64 * Math.min(1, h / 640) : w < h ? .74 * s : /* on a phone the fist is a full thumb wide */ h < 480 ? Math.max(.74, .5 + h / 1100) : Math.max(.56, Math.min(1.05, .413 + h / 1500))).toFixed(3)); };
addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 300)); visualViewport?.addEventListener('resize', fit); fit();
const film = document.getElementById('first');
document.body.classList.add('filming');
await new Promise((go) => { if (!film) return go(); const look = () => { if (!film.paused && film.currentTime > .15 && film.readyState > 3) go(); }; for (const e of ['timeupdate', 'canplaythrough', 'playing']) film.addEventListener(e, look); film.addEventListener('error', go); film.play()?.catch(go); setTimeout(go, 5000); });
await bench(); // before the game is asked for: the level it is built at depends on this
const { default: App } = await import('./App.jsx');
createRoot(document.getElementById('root')).render(<App />);
