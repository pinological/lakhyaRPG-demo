import { createRoot } from 'react-dom/client';
import './style.css';
// The film comes first. The game is big, so it is not even asked for until the film is running with enough of it in hand to keep going,
// or until it is clear that it will not run here (no autoplay, no file, a very slow line).
const film = document.getElementById('first');
document.body.classList.add('filming');
await new Promise((go) => { if (!film) return go(); const look = () => { if (!film.paused && film.currentTime > .15 && film.readyState > 3) go(); }; for (const e of ['timeupdate', 'canplaythrough', 'playing']) film.addEventListener(e, look); film.addEventListener('error', go); film.play()?.catch(go); setTimeout(go, 5000); });
const { default: App } = await import('./App.jsx');
createRoot(document.getElementById('root')).render(<App />);
