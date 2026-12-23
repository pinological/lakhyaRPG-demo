import { useEffect, useState } from 'react';
// All painted icons live on one sheet, public/ui/icons.webp or .png: 6 across, 4 down, in this order. Until it is there, the drawn ones show.
const SHEET = ['fire', 'slam', 'dash', 'dodge', 'ult', 'hop', 'plamps', 'pbolt', 'pcymbals', 'pdrum', 'pwake', 'pshield', 'gheart', 'gtwin', 'ganklets', 'gleech', 'gbeat', 'gmask', 'gmason', 'gblaze', 'gfervour', 'slife', 'ember', 'sagain'];
// the second sheet, public/ui/icons2.webp, 4 across and 3 down, comes first where both have a picture
const NEW = ['dodge', 'hop', 'gfervour', 'ult', 'gmask', 'pclaws', 'spaws', 'moon', 'pbolt', 'gmason', 'map', 'garland'];
const SAME = { sfist: 'gheart', smask: 'gmask', sfeet: 'ganklets', shands: 'gbeat', sleap: 'hop', spop: 'hop', sdoors: 'gmason', sgift: 'plamps' };
export const DRAW = {
  fire: 'M5 11V8.6a1.6 1.6 0 0 1 3.2 0V7.4a1.6 1.6 0 0 1 3.2 0v-.6a1.6 1.6 0 0 1 3.2 0v1a1.6 1.6 0 0 1 3.2 0v5.4c0 2-1 3.3-2 4.300V21H8.500v-3.300C6.500 16.500 5 14.800 5 12.500h5.500a1.500 1.500 0 0 0 0-3H8', slam: 'M12 2v9m0 0-3.4-3.4M12 11l3.4-3.4M3 15l4 1 2-2 3 4 3-4 2 2 4-1M6 21h12', dash: 'M3 8h9M2 12h7M4 16h8m1-10 7 6-7 6 2-6-2-6Z', dodge: 'M5 16a7.500 7.500 0 1 1 13.500-4M19 6v6h-6',
  ult: 'M12 2l2.2 5.2L19 4.6l-1.2 5 4.2 2.4-4.2 2.4 1.2 5-4.800-2.600L12 22l-2.200-5.200L5 19.400l1.200-5L2 12l4.200-2.400L5 4.600l4.800 2.600L12 2Z', hop: 'M12 14V4m0 0L8 8m4-4 4 4M5 17a7 4 0 0 0 14 0 7 4 0 0 0-14 0Z',
  plamps: 'M5 14h14c0 4-3 6-7 6s-7-2-7-6Zm7-11c3 4 3 6 0 8-3-2-3-4 0-8Z', pbolt: 'M13 2 5 14h6l-1 8 9-13h-6l0-7Z', pcymbals: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm0 5.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5Z', pdrum: 'M4 8c0-4 16-4 16 0v8c0 4-16 4-16 0V8Zm0 0c0 4 16 4 16 0M8 11l3 8m5-8-3 8', pwake: 'M7 20c-4-3-1-6 0-9 3 3 4 6 0 9Zm9 0c-5-4-2-8 1-13 3 5 5 9-1 13Z', pshield: 'M12 3c4 5 7 8 7 12a7 7 0 0 1-14 0c0-4 3-7 7-12Z',
  gheart: 'M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11Z', gtwin: 'M4 9h7v7H4zm9-2h7v7h-7zM2 19h6m4-1h7', ganklets: 'M5 9a7 3 0 0 0 14 0M5 9a7 3 0 0 1 14 0v5a7 3 0 0 1-14 0V9Zm3 9v2m4-1v2m4-3v2', gleech: 'M12 3c3 5 5 7 5 11a5 5 0 0 1-10 0c0-4 2-6 5-11Zm-2 11h4m-2-2v4', gbeat: 'M4 8c0-4 16-4 16 0v8c0 4-16 4-16 0V8Zm0 0c0 4 16 4 16 0', gmask: 'M4 5c5-2 11-2 16 0 0 8-2 13-8 16C6 18 4 13 4 5Zm4 5h2m4 0h2m-7 5c2 1 4 1 6 0', gmason: 'M3 20V11l9-7 9 7v9H3Zm6 0v-6h6v6', gblaze: 'M12 3c5 6 7 8 7 12a7 7 0 0 1-14 0c0-2 1-4 3-5 0 2 1 3 2 3 1-3 0-6 2-10Z', gfervour: 'M12 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm0 5v5l-4 6m4-6 5 3M5 8l7 2 6-4', slife: 'M12 21c-5-2-7-6-7-10 3 1 5 3 7 6 2-3 4-5 7-6 0 4-2 8-7 10Zm0-9c-3-3-2-6 0-9 2 3 3 6 0 9Z', ember: 'M12 3c4 5 6 7 6 11a6 6 0 0 1-12 0c0-4 2-6 6-11Z', sagain: 'M5 12a7 7 0 0 1 12-5l2 2m0-5v5h-5m5 3a7 7 0 0 1-12 5l-2-2m0 5v-5h5' };
// Kali's four buttons, two by two: public/ui/cat.webp or .png
const CAT = ['rest', 'meow', 'swat', 'jump']; let cats = null; const cwait = new Set(); for (const n of ['webp', 'png']) { const i = new Image(); i.onload = () => { cats = i.src; cwait.forEach((f) => f(cats)); }; i.src = `/ui/cat.${n}`; }
export function CatIcon({ id, d }) { const [src, on] = useState(cats), n = CAT.indexOf(id); useEffect(() => { cwait.add(on); return () => cwait.delete(on); }, []); return src ? <i className="ic" style={{ backgroundImage: `url(${src})`, backgroundSize: '200% 200%', backgroundPosition: `${(n % 2) * 100}% ${Math.floor(n / 2) * 100}%` }} /> : <svg viewBox="0 0 24 24"><path d={d} /></svg>; }
let sheet = null; const wait = new Set(); for (const n of ['webp', 'png']) { const i = new Image(); i.onload = () => { sheet = i.src; wait.forEach((f) => f(sheet)); }; i.src = `/ui/icons.${n}`; }
let two = false; const twait = new Set(); { const i = new Image(); i.onload = () => { two = true; twait.forEach((f) => f(true)); }; i.src = '/ui/icons2.webp'; }
// the third sheet, public/ui/icons3.webp, 6 across and 4 down: Jakari's own, then the loading screen, the menus and the sky
const THIRD = ['face', 'leaves', 'thorn', 'binds', 'wardrum', 'guard', 'duel', 'burn', 'lamp', 'shrine', 'houses', 'lost', 'book', 'scroll', 'wheel', 'bell', 'eye', 'brush', 'sun', 'night', 'rain', 'dawn', 'sticks', 'back'];
// the two finishing moves, in their own carved frames: public/ui/finishers.webp, side by side (tools/icons/finishers.py)
const FINISH = ['ult', 'wardrum'];
const EARLY = ['life', 'lifej', 'boss', 'fill_fire', 'fill_leaf', 'fill_water', 'finishers', 'icons3'].map((n) => Object.assign(new Image(), { src: `/ui/${n}.webp` })); // held on to, for when the line drops mid-game
export function Icon({ id }) {
  const f = FINISH.indexOf(id); if (f >= 0) return <i className="ic finish" style={{ backgroundImage: 'url(/ui/finishers.webp)', backgroundSize: '200% 100%', backgroundPosition: `${f * 100}% 0` }} />;
  const t = THIRD.indexOf(id); return t < 0 ? <Older id={id} /> : <i className="ic" style={{ backgroundImage: 'url(/ui/icons3.webp)', backgroundPosition: `${(t % 6) * 20}% ${Math.floor(t / 6) * 100 / 3}%` }} />;
}
export const Mini = ({ id, c = '' }) => <span className={`mini ${c}`}><Icon id={id} /></span>;
function Older({ id }) {
  const [ok, on] = useState(two), n = NEW.indexOf(NEW.includes(id) ? id : SAME[id]); useEffect(() => { on(two); twait.add(on); return () => twait.delete(on); }, []);
  if (ok && n >= 0) return <i className="ic" style={{ backgroundImage: 'url(/ui/icons2.webp)', backgroundSize: '400% 300%', backgroundPosition: `${(n % 4) * 100 / 3}% ${Math.floor(n / 4) * 50}%` }} />;
  return id === 'pclaws' || id === 'spaws' ? <CatIcon id="swat" d={DRAW.ember} /> : <Painted id={id} />;
}
function Painted({ id }) {
  const [src, on] = useState(sheet), k = SHEET.includes(id) ? id : SAME[id] || id, n = SHEET.indexOf(k); useEffect(() => { wait.add(on); return () => wait.delete(on); }, []);
  return src && n >= 0 ? <i className="ic" style={{ backgroundImage: `url(${src})`, backgroundPosition: `${(n % 6) * 20}% ${Math.floor(n / 6) * 100 / 3}%` }} /> : <svg viewBox="0 0 24 24"><path d={DRAW[k] || DRAW.ember} /></svg>;
}
