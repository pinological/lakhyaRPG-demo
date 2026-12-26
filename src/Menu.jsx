import { areaAt } from './game/areas.js';
import { useState } from 'react';
import { useGame, set } from './store.js';
import { useSave, tune, save, SHRINE, price, buy } from './game/save.js';
import { mute, muteMusic, initAudio } from './game/audio.js';
import { Icon, Mini } from './icons.jsx';
import { PLACES } from './game/places.js';
import { Atlas } from './MiniMap.jsx';
import { Film, VILLAIN } from './Story.jsx';

// Kali's book: every place on the left page, the one being read on the right. Pictures are taken in the game (public/places)
function Book({ shut }) {
  const f = useSave((s) => s.places), [id, read] = useState(f[f.length - 1] || PLACES[0].id), p = PLACES.find((q) => q.id === id), has = f.includes(id);
  return <section className="sheet"><div className="book" role="dialog" aria-label="Book of places">
    <div className="page"><h2>Book of places</h2><p>{f.length === PLACES.length ? 'Kali has found them all' : `Kali has found ${f.length} of ${PLACES.length}`}</p><div className="thumbs">{PLACES.map((q) => { const ok = f.includes(q.id); return <button key={q.id} className={ok ? '' : 'no'} aria-pressed={q.id === id} aria-label={ok ? q.name : 'Not found yet'} onClick={() => read(q.id)}>{ok ? <img src={`/places/${q.id}.webp`} alt="" /> : '?'}</button>; })}</div></div>
    <div className="page" key={id}>{has ? <><img className="photo" src={`/places/${id}.webp`} alt="" /><h3>{p.name}</h3><i lang="ne">{p.np}</i><p>{p.text}</p></> : <><div className="photo no">?</div><h3>Not found yet</h3><p>Look for a golden marker {['in the first square', 'in the Temple Court', 'in the Durbar Court', 'on Swayambhu Hill, south of the Durbar Court', 'in Ason Market', 'in Indra Chowk'][areaAt(...p.at)]}, then walk up to it.</p></>}</div>
    <button className="shut" autoFocus aria-label="Close the book" onClick={shut}><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" /></svg></button></div></section>;
}

const Back = ({ to, go }) => <button className="back" onClick={() => go(to)} aria-label="Back"><Mini id="back" />Back</button>;
const LV = [['min', 'Lowest'], ['low', 'Low'], ['lite', 'Light'], ['fast', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']], nameOf = (q) => LV.find(([k]) => k === q)?.[1], heavy = (q) => ['fast', 'high', 'ultra'].includes(q);
// picking how it looks, on the start screen: one tap, and the page starts again if the town has to be built anew
function Looks({ eng }) {
  const c = useSave((s) => s.set), q = useGame((s) => s.quality), gpu = useGame((s) => s.gpu), auto = !c.q && !c.gfx && !c.sharp, TEXT = { min: 'For the weakest phones', low: 'For older phones', lite: 'For most phones', fast: 'For good phones and most PCs', high: 'For a strong graphics card', ultra: 'For the strongest' };
  return <><p>Lower is smoother. Changing it loads the game again.</p><div className="looks"><button aria-pressed={auto} className={auto ? 'on' : ''} onClick={() => eng.current.graphics('auto')}><b>Auto</b><span>{auto ? `Tested: ${nameOf(q)}` : 'Test this device'}</span></button>{LV.map(([k, n]) => <button key={k} aria-pressed={!auto && q === k} className={!auto && q === k ? 'on' : ''} disabled={!gpu && (k === 'high' || k === 'ultra')} onClick={() => eng.current.graphics(k)}><b>{n}</b><span>{TEXT[k]}</span></button>)}</div></>;
}
export function Settings({ eng }) {
  const c = useSave((s) => s.set), auto = !c.q && !c.gfx && !c.sharp, res = useGame((s) => s.res), q = useGame((s) => s.quality), w = useGame((s) => s.weather), run = useGame((s) => s.run), gpu = useGame((s) => s.gpu), [sure, ask] = useState(false), [next, go2] = useState(null);
  const Slide = ({ name, k, a, b, show }) => <label className="opt"><span>{name}</span><input type="range" min={a} max={b} step=".05" value={c[k]} onChange={(e) => tune({ [k]: +e.target.value })} /><b>{show(c[k])}</b></label>;
  const Flip = ({ name, k, on, note }) => <button className="opt" role="switch" aria-checked={c[k]} onClick={() => { tune({ [k]: !c[k] }); on?.(!c[k]); }}><span>{name}{note && <small>{note}</small>}</span><i className={c[k] ? 'tog on' : 'tog'} /></button>;
  return <div className="opts2">
    {Slide({ name: <><Mini id="eye" />Camera speed</>, k: 'sens', a: .4, b: 2.2, show: (v) => `${Math.round(v * 100)}%` })}
    {Slide({ name: 'Button visibility', k: 'hud', a: .25, b: 1, show: (v) => `${Math.round(v * 100)}%` })}
    {Flip({ name: 'Camera follows by itself', k: 'follow', note: 'You can always drag to look around' })}
    {Flip({ name: <><img className="mini" src={c.music ? '/ui/ui-sound.webp' : '/ui/ui-mute.webp'} alt="" />Music</>, k: 'music', on: (v) => muteMusic(!v) })}
    {Flip({ name: <><img className="mini" src={c.sfx ? '/ui/ui-sound.webp' : '/ui/ui-mute.webp'} alt="" />Sound effects</>, k: 'sfx', on: (v) => mute(!v) })}
    {Flip({ name: 'Show frame rate', k: 'showFps' })}
    <div className="opt wide gfx"><span><Mini id="brush" />Graphics{auto && !next && <small>Chosen by testing: {nameOf(q)}, {Math.round(res * 100)}% sharp</small>}{next && <small>This restarts the page. {run ? 'Your night continues from the start of this wave.' : 'Your progress is kept.'}</small>}</span><div className="seg"><button aria-pressed={auto} className={auto ? 'on' : next === 'auto' ? 'next' : ''} onClick={() => { if (auto) return go2(null); if (next !== 'auto') return go2('auto'); eng.current.graphics('auto'); }}>Auto</button>{LV.map(([k, n]) => <button key={k} aria-pressed={!auto && q === k} disabled={!gpu && (k === 'high' || k === 'ultra')} className={!auto && q === k ? 'on' : next === k ? 'next' : ''} onClick={() => { if (k === q && !auto) return go2(null); if (k !== q && !(heavy(k) && heavy(q)) && next !== k) return go2(k); go2(null); eng.current.graphics(k); }}>{next === k ? 'Restart' : n}</button>)}</div></div>
    {'gpu' in navigator && <div className="opt wide"><span>Graphics engine<small>{run ? 'Changing it restarts the page. Your night continues from the start of this wave.' : 'Changing it restarts the page.'}</small></span><div className="seg">{[[true, 'WebGPU'], [false, 'WebGL']].map(([v, n]) => <button key={n} aria-pressed={eng.current.webgpu === v} className={eng.current.webgpu === v ? 'on' : ''} onClick={() => { if (eng.current.webgpu !== v) eng.current.engine(v ? 'webgpu' : 'webgl'); }}>{n}</button>)}</div></div>}
    <div className="opt wide"><span>Sharpness</span><div className="seg">{[[0, 'Auto'], [.7, 'Low'], [1, 'Normal'], [1.5, 'Sharp'], [2, 'Finest']].filter(([v]) => v <= Math.max(1, devicePixelRatio + .3)).map(([v, n]) => <button key={n} aria-pressed={c.sharp === v} className={c.sharp === v ? 'on' : ''} onClick={() => eng.current.sharp(v)}>{n}</button>)}</div></div>
    {!run && <button className="opt" onClick={() => eng.current.weather.cycle()}><span>Weather</span><b>{w}</b></button>}
    {!run && <button className="opt warn" onClick={() => { if (!sure) return ask(true); save({ embers: 0, perm: {}, best: 0, nights: 0, won: 0, friend: false, night: null, garl: null, places: [] }); ask(false); }}><span>{sure ? 'Tap again to erase everything' : 'Erase saved progress'}</span></button>}
  </div>;
}
export function Shrine() {
  const s = useSave(); return <><p className="purse"><Icon id="ember" /><b>{s.embers}</b> embers. Burn spirits at night to earn more.</p><div className="shrine">{Object.entries(SHRINE).map(([k, [name, text, most]]) => { const l = s.perm[k] || 0, full = l >= most, c = price(k); return <button key={k} disabled={full || s.embers < c} onClick={() => { initAudio(); buy(k); }}><Icon id={'s' + k} /><strong>{name}</strong><span>{text}</span><em>{Array.from({ length: most }, (_, i) => <i key={i} className={i < l ? 'on' : ''} />)}</em><b>{full ? 'Complete' : `${c} embers`}</b></button>; })}</div></>;
}
const How = () => { const touch = matchMedia('(pointer:coarse)').matches; return <div className="how">
  <section><h3>Lakhey</h3><p>{touch ? 'Left thumb anywhere on the left side walks. Push all the way to run. Drag on the right to look.' : 'W A S D to walk, Shift to run, mouse to look, Esc for the menu.'}</p><p>Tap the fist to punch, again and again for the combo. Hold it and let go for a great blow. Jump twice for the bubble, and keep jump held to float in it. Punch in the air to come down like a meteor.</p><p>Roll away just before a blow lands and time slows down.</p></section>
  <p className="credit">Music: “Dhime Baja” by Prajwal Shrestha. Pigeon: “Low-poly pigeon” by TenderMeatPopsicle on Sketchfab (CC BY 4.0, adapted). Damaru and murchunga by pbimal, bells by soundandmelodies and pashupati_007 (CC0). The mountains contain Copernicus DEM © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA; all rights reserved; and modified Copernicus Sentinel data 2020-2026.</p>
  <section><h3>The night</h3><p>{VILLAIN} sends his spirits to tear the square down. Twenty waves come, by night, at dawn, in sunshine and in rain, and then Jakari himself. The north gate is old wood: beat it down with heavy blows to carry the fight into the Temple Court, and break the palace gate for the Durbar Court. The spirits follow you, and the houses you leave behind are safe from them. Each court has a goal of its own, shown at the top: meet it once a night for its reward. His vines can hold you: tap fast to burn them. Break his green shield to stun him. Every fifth wave brings a boss. Masons rebuild a few houses each morning. Keep at least half of the houses standing. Fallen spirits leave gems: walk near to gather them, and enough of them gain you a level and a power. A gift comes after every third wave and every boss. The game saves at the start of each wave.</p><p>Kali fights beside you. Choose Kali’s claws, or sharpen them at the shrine, to make her stronger.</p></section>
  <section><h3>Jakari</h3><p>The other side of the story. You are the drummer, and Lakhey comes to burn the forest. Throw leaves, raise a road of thorns, bind your enemies with vines, and beat the war drum behind your green shield. Eight waves, and Lakhey himself on the fourth and the last.</p></section>
  <section><h3>Kali the Cat</h3><p>Jump at a wall and hold to climb. Go through a violet hoop to start a run. Walk up to a golden marker to learn about the place, and open the book to read about it again. The town is a ring: the lane north leads to the Temple Court, and the west gate to Indra Chowk and Ason Market. Sit still near Lakhey and see what he does.</p></section></div>; };
export function Title({ eng, start }) {
  const s = useGame(), v = useSave(), [page, go] = useState('home'), n = v.night;
  if (page !== 'home' && page !== 'story' && s.ready) return <section className="sheet menu"><Back to="home" go={go} /><h2>{{ shrine: 'The shrine', set: 'Settings', how: 'How to play', gfx: 'Graphics' }[page]}</h2>{page === 'gfx' ? <Looks eng={eng} /> : page === 'shrine' ? <Shrine /> : page === 'set' ? <Settings eng={eng} /> : <How />}</section>;
  if (page === 'story') return <section className="loading"><Film sound onEnd={() => go('home')}><button className="go alt" autoFocus onClick={() => go('home')}>Back to the menu</button></Film></section>;
  if (!s.ready && !s.error) return <section className="loading"><h1 className="fill" style={{ '--p': s.progress }}><img src="/ui/title.webp" alt="Lakhey" /><img className="lit" src="/ui/title.webp" alt="" aria-hidden="true" /></h1><Film><div className="load" role="progressbar" aria-valuenow={Math.round(s.progress * 100)} aria-label="Loading"><i style={{ transform: `scaleX(${s.progress})` }} /></div><div className="stage"><span><Mini id="lamp" />{s.stage}</span><b>{Math.round(s.progress * 100)}%</b></div></Film></section>;
  return <section className="title"><div><h1><img src="/ui/title.webp" alt="Lakhey" /></h1>
    {s.error ? <p className="err">The game could not start: {s.error}. Try the latest Chrome or Edge.</p> : <nav className="main">
      {n && <button className="go" onClick={() => start('continue')}>Continue the night<small>Wave {n.wave + 1}, level {n.lv + 1}</small></button>}
      <button className={n ? 'go alt' : 'go'} onClick={() => start('night')}>{n ? 'Start a new night' : 'Defend the night'}</button>
      <button className="go cat" onClick={() => start('cat')}><span className="mini"><Icon id="moon" /></span>Play as Kali the Cat</button>
      <button className="go jak" onClick={() => start('jakari')}><Mini id="face" />Play as Jakari</button>
      <div className="small"><button onClick={() => go('shrine')}><Mini id="shrine" />Shrine<b>{v.embers}</b></button><button onClick={() => go('story')}><Mini id="scroll" />Story</button><button onClick={() => start('free')}><Mini id="sun" />Roam</button><button onClick={() => go('how')}><Mini id="book" />How to play</button><button onClick={() => go('gfx')}><Mini id="brush" />Graphics</button><button onClick={() => go('set')}><Mini id="wheel" />Settings</button></div><p className="soon">Full Android game coming soon 🙏</p></nav>}
  </div></section>;
}
export function Pause({ eng }) {
  const s = useGame(), book = s.menu === 'places', [page, go] = useState(book ? 'places' : 'home'), g = eng.current; // the book on screen opens straight at the places, and closes back into the game
  if (s.menu === 'map') return <Atlas eng={eng} shut={() => g.pause(false)} />;
  if (page === 'places') return <Book shut={() => (book ? g.pause(false) : go('home'))} />;
  if (page !== 'home') return <section className="sheet menu"><Back to="home" go={go} /><h2>{{ set: 'Settings', how: 'How to play' }[page]}</h2>{page === 'set' ? <Settings eng={eng} /> : <How />}</section>;
  return <section className="sheet menu"><h2>Paused</h2><nav className="col"><button className="go" autoFocus onClick={() => g.pause(false)}>Carry on</button><button className="go alt" onClick={() => go('set')}>Settings</button><button className="go alt" onClick={() => go('how')}>How to play</button>{s.cat && <button className="go alt" onClick={() => go('places')}><Mini id="book" />Book of places</button>}
    {!s.run && <button className="go alt" onClick={() => { set({ menu: null }); g.begin(s.cat ? 'free' : 'cat'); }}>{s.cat ? 'Switch to Lakhey' : 'Switch to Kali'}</button>}
    <button className="go alt" onClick={() => g.toMenu()}>Main menu</button></nav>{s.run && !s.run.as && <p>Leaving is safe. The night continues from the start of this wave.</p>}</section>;
}
