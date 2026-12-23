import { useEffect, useRef, useState } from 'react';
import { saved } from './game/save.js';
// Who sends the spirits, told over the film. Each line begins at this second of it.
export const VILLAIN = 'Jakari';
const LINES = [[0, 'Night falls on the old square of Basantapur.'], [4.8, `${VILLAIN} beats his drum, and the spirits of the dark wake.`], [9.4, 'He sends them to tear the houses down, one by one.'], [14.9, 'Only Lakhey, the fire dancer, stands in their way. Protect the square.']];
// The film plays behind the loading screen, silent and looping. Opened from the menu it plays once, with its sound.
export function Film({ sound = false, onEnd, children }) {
  const v = useRef(), [n, line] = useState(0), [on, show] = useState(false);
  useEffect(() => { const e = v.current; e.src = "/story/story.mp4"; e.muted = !sound || saved().set.muted; e.play()?.catch(() => { e.muted = true; e.play()?.catch(() => {}); }); return () => { e.pause(); e.removeAttribute('src'); e.load(); }; }, []); // letting go of the source frees the decoder and its memory
  const tick = () => { const t = v.current?.currentTime || 0; let k = 0; LINES.forEach(([at], i) => { if (t >= at) k = i; }); line(k); };
  return <div className={`film ${on ? 'on' : ''}`}><video ref={v} poster="/story/poster.jpg" muted={!sound} loop={!onEnd} playsInline preload="auto" onPlaying={() => show(true)} onTimeUpdate={tick} onEnded={onEnd} aria-hidden="true" />
    <div className="tale"><p key={n}>{LINES[n][1]}</p>{children}</div></div>;
}
