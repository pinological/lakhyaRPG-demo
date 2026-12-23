import { useEffect, useRef, useState } from 'react';
import { saved } from './game/save.js';
import { hush } from './game/audio.js';
// Who sends the spirits, told over the film. Each line begins at this second of it.
export const VILLAIN = 'Jakari';
const LINES = [[0, 'Night falls on the old square of Basantapur.'], [4.8, `${VILLAIN} beats his drum, and the spirits of the dark wake.`], [9.4, 'He sends them to tear the houses down, one by one.'], [14.9, 'Only Lakhey, the fire dancer, stands in their way. Protect the square.']];
// What is told when the last enemy falls, over the same film. Shown the first time only
const WON = { jakari: ['Jakari’s drum falls silent.', 'The spirits he woke sink back into the dark.', 'Lakhey dances until the sun comes up.', 'The square of Basantapur is safe.'], lakhey: ['Lakhey’s fire goes out.', 'His dancers scatter into the night.', 'Jakari beats his drum once more, softly.', 'The forest breathes again.'] };
// The film plays behind the loading screen, silent and looping. Opened from the menu it plays once, with its sound.
export function Film({ sound = false, onEnd, won, children }) {
  const first = useRef(!sound && document.getElementById('first')).current; // already running since the page opened
  const v = useRef(), [n, line] = useState(0), [on, show] = useState(false), [loud, hear] = useState(false);
  // a browser only lets a film start by itself if it is silent, so the sound waits for a tap
  const music = () => { first.muted = loud; if (!loud) first.play()?.catch(() => {}); hear(!loud); };
  useEffect(() => { if (first) { v.current = first; const t = () => tick(); first.addEventListener('timeupdate', t); show(true); tick(); return () => { first.pause(); first.removeAttribute('src'); first.load(); first.remove(); document.body.classList.remove('filming'); }; } const e = v.current; e.src = "/story/story.mp4"; e.muted = !sound || saved().set.muted; e.play()?.catch(() => { e.muted = true; e.play()?.catch(() => {}); }); return () => { e.pause(); e.removeAttribute('src'); e.load(); }; }, []); // letting go of the source frees the decoder and its memory
  useEffect(() => { if (!sound && !loud) return; hush(true); return () => hush(false); }, [sound, loud]);
  const tick = () => { const t = v.current?.currentTime || 0; let k = 0; LINES.forEach(([at], i) => { if (t >= at) k = i; }); line(k); };
  return <div className={`film ${on ? 'on' : ''}`}>{!first && <video ref={v} poster="/story/poster.jpg" muted={!sound} loop={!onEnd} playsInline preload="auto" onPlaying={() => show(true)} onTimeUpdate={tick} onEnded={onEnd} aria-hidden="true" />}
    {first && <button className="music" aria-pressed={loud} aria-label={loud ? 'Turn the sound off' : 'Turn the sound on'} onClick={music}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l11-2v12M9 18a3 2.500 0 1 1-6 0 3 2.500 0 0 1 6 0Zm11-2a3 2.500 0 1 1-6 0 3 2.500 0 0 1 6 0Z" />{!loud && <path d="M3 3l18 18" />}</svg><span>{loud ? 'Sound on' : 'Tap for sound'}</span></button>}
    <div className="tale"><p key={n}>{won ? WON[won][n] : LINES[n][1]}</p>{children}</div></div>;
}
