import { MiniMap } from './MiniMap.jsx';
import { useEffect, useRef, useState } from 'react';
import { Engine, CD, TIERS } from './game/engine.js';
import { initAudio, mute, muteMusic, sfx } from './game/audio.js';
// every menu button answers with a small sound; the attack buttons already have their own
const menuBtn = (e) => { const b = e.target.closest?.('button'); return b && !b.disabled && !b.matches('.sk,.bind') ? b : null; }; let over = null;
document.addEventListener('click', (e) => { const b = menuBtn(e); if (!b) return; const sw = b.getAttribute('role') === 'switch'; setTimeout(() => sw ? sfx.flip(b.getAttribute('aria-checked') === 'true') : b.matches('.tome,.shut') ? sfx.page() : sfx.click(), 30); }, true);
document.addEventListener('pointerover', (e) => { if (e.pointerType !== 'mouse') return; const b = menuBtn(e); if (b && b !== over) sfx.hover(); over = b; });
import { useGame, set } from './store.js';
import { useSave, saved } from './game/save.js';
import { PLACES } from './game/places.js';
import { POWERS } from './game/powers.js';
import { Icon, CatIcon, Mini } from './icons.jsx';
import { Title, Pause } from './Menu.jsx';
import { Film } from './Story.jsx';
import { useShallow } from 'zustand/react/shallow';


function Skill({ id, k, name, eng, icon }) {
  const cd = useGame((s) => s.cd[id]), chg = useGame((s) => (id === 'fire' ? s.chg : 0)), energy = useGame((s) => s.energy), ult = id === 'ult', off = cd > 0.01 && id !== 'fire', ready = !off && (!ult || energy >= 100);
  return (
    <button className={`sk ${id} ${ready ? 'ready' : ''}`} aria-label={`${name}, key ${k}`} onPointerDown={(e) => { e.stopPropagation(); initAudio(); if (id === 'fire') { eng.current.fireHeld = 1; eng.current.buf = .3; } else eng.current.skill(id); }} onPointerUp={() => { eng.current.fireHeld = 0; }} onPointerLeave={() => { if (eng.current) eng.current.fireHeld = 0; }}>
      {ult && <i className="charge" style={{ '--p': energy / 100 }} />}
      {chg > 0 && <i className={`charge hold ${chg >= 1 ? 'full' : ''}`} style={{ '--p': chg }} />}
      <Icon id={icon || id} />
      {off && <><i className="cool" style={{ '--p': cd / CD[id] }} /><b>{cd.toFixed(cd < 1 ? 1 : 0)}</b></>}
      <kbd>{k}</kbd><span>{name}</span>
    </button>
  );
}
const PAW = { jump: ['Space', 'Jump', 'M12 20V6m0 0-5 5m5-5 5 5M5 21h14'], swat: ['F', 'Swat', 'M12 20c-4 0-6-2-6-4.500S9 11 12 11s6 2 6 4.500S16 20 12 20ZM5 10V7m4.500 1V4.500m5 3.500V4.500M19 10V7'], meow: ['E', 'Meow', 'M4 10v4h4l5 4V6L8 10H4Zm12-1c1.500 1.500 1.500 4.500 0 6m2.500-8.500c3 3 3 8 0 11'], rest: ['Q', 'Rest', 'M20 14A8 8 0 1 1 10 4a6.500 6.500 0 0 0 10 10Z'] };
function Paw({ id, eng, name }) { const [k, n, d] = PAW[id]; return <button className={`sk paw ${id} ready`} aria-label={`${name || n}, key ${k}`} onPointerDown={(e) => { e.stopPropagation(); initAudio(); eng.current.cat.act(id); if (id === 'jump') eng.current.cat.holdJump = 1; }} onPointerUp={() => { eng.current.cat.holdJump = 0; }} onPointerLeave={() => { if (eng.current?.cat) eng.current.cat.holdJump = 0; }}><CatIcon id={id} d={d} /><kbd>{k}</kbd><span>{name || n}</span></button>; }
// The stick appears under the thumb, wherever on the left it lands, and comes along when the thumb slides too far
function Stick({ eng }) {
  const zone = useRef(), ring = useRef(), knob = useRef(), o = useRef(null), RAD = 52;
  const place = (x, y) => { ring.current.style.left = `${x}px`; ring.current.style.top = `${y}px`; ring.current.style.bottom = 'auto'; };
  const mv = (e) => { const c = o.current; if (!c || c.id !== e.pointerId) return; let x = e.clientX - c.x, y = e.clientY - c.y; const l = Math.hypot(x, y); if (l > RAD * 1.35) { const k = (l - RAD * 1.35) / l; c.x += x * k; c.y += y * k; place(c.x - c.l, c.y - c.t); x = e.clientX - c.x; y = e.clientY - c.y; } const d = Math.hypot(x, y) || 1, m = Math.min(1, d / RAD), g = m < .14 ? 0 : (m - .14) / .86; eng.current.stick = { x: x / d * g, y: y / d * g }; const q = Math.min(d, RAD); knob.current.style.transform = `translate(${x / d * q}px,${y / d * q}px)`; ring.current.classList.toggle('full', g > .95); };
  const end = (e) => { if (o.current && e.pointerId !== o.current.id) return; o.current = null; if (eng.current) eng.current.stick = { x: 0, y: 0 }; knob.current.style.transform = ''; ring.current.classList.remove('live', 'full'); ring.current.style.left = ring.current.style.top = ring.current.style.bottom = ''; };
  return <div className="zone" ref={zone} onPointerDown={(e) => { if (o.current) return; e.currentTarget.setPointerCapture(e.pointerId); initAudio(); eng.current.touch = true; const r = e.currentTarget.getBoundingClientRect(); o.current = { id: e.pointerId, x: e.clientX, y: e.clientY, l: r.left, t: r.top }; place(e.clientX - r.left, e.clientY - r.top); ring.current.classList.add('live'); }} onPointerMove={mv} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}><div className="stick" ref={ring}><i ref={knob} /></div></div>;
}
// tell a friend how the night went: the phone's own share sheet, or the words on the clipboard where there is none
function Share({ end }) {
  const [done, say] = useState(''), url = 'https://lakheyrpg.peterkarki.com.np/', text = end.as ? `I played as Jakari in Lakhey: wave ${end.wave}, ${end.kills} fire dancers down. Can you beat me?` : end.won ? `I kept the square safe until dawn in Lakhey: ${end.kills} spirits burned, ${end.houses} of ${end.total} houses standing. Can you?` : `I reached wave ${end.wave} in Lakhey and burned ${end.kills} spirits. Can you beat me?`;
  const go = async () => { try { if (navigator.share) return await navigator.share({ title: 'Lakhey', text, url }); await navigator.clipboard.writeText(`${text} ${url}`); say('Copied, now paste it anywhere'); } catch (e) { if (e.name !== 'AbortError') say('Could not share here'); } };
  return <button className="go alt" onClick={go}><span aria-live="polite">{done || 'Share your night'}</span></button>;
}
// the clocks on the buttons change all the time and are read by the buttons alone; everything else here only when it changes
const HUD = ({ cd, energy, chg, res, ...rest }) => rest;
// The gifts open in the middle of a fight, while keys and thumbs are still going. They can be read at once, but taken only when the hands have been still for a moment
function Picks({ s, eng }) {
  const [ripe, ripen] = useState(false), box = useRef();
  useEffect(() => {
    let t; const t0 = performance.now(), age = () => performance.now() - t0, arm = () => { clearTimeout(t); t = setTimeout(() => { ripen(true); useGame.setState({ ripe: true }); }, Math.max(450, 900 - age())); }, busy = () => { if (age() < 4000) arm(); }, K = ['keydown', 'pointerdown'];
    useGame.setState({ ripe: false }); arm(); box.current?.focus(); for (const k of K) window.addEventListener(k, busy, true); return () => { clearTimeout(t); for (const k of K) window.removeEventListener(k, busy, true); };
  }, []);
  return <section className="sheet" ref={box} tabIndex={-1}><h2>{s.pickOf}</h2><p>{/^Level/.test(s.pickOf) ? 'Choose a power.' : 'Take one gift. You also heal a little.'}</p><div className={ripe ? 'picks' : 'picks green'}>{s.picks.map((b, i) => <button key={b.id} className={b.pow !== undefined ? 'magic' : ''} disabled={!ripe} onClick={() => eng.current.run.choose(i)}><kbd>{i + 1}</kbd><Icon id={b.id} /><strong>{b.name}</strong><span>{b.text}</span>{b.pow !== undefined && <em>{b.pow ? `Level ${b.pow + 1}` : 'New power'}</em>}</button>)}</div>{s.swaps > 0 && <button className="go alt" disabled={!ripe} onClick={() => eng.current.run.swap()}>Show other gifts ({s.swaps} left)</button>}</section>;
}
export default function App() {
  const host = useRef(), eng = useRef(null), s = useGame(useShallow(HUD)), hud = useSave((v) => v.set.hud), showFps = useSave((v) => v.set.showFps);
  useEffect(() => { const e = eng.current = new Engine(host.current); window.__game = e; e.init().catch((x) => { console.error(x); set({ error: String(x.message || x) }); }); return () => e.dispose(); }, []);
  const start = (m) => { initAudio(); mute(!saved().set.sfx); muteMusic(!saved().set.music); eng.current.begin(m); };
  const r = s.run, cat = s.cat;
  return (
    <main>
      <div ref={host} className="view" />
      {s.started && <div style={{ '--hud': hud }} className={`hud ${r?.as ? 'forest' : ''} ${cat ? 'day' : ''} ${cat?.rest ? 'calm' : ''}`}>
        {(r || cat) && <MiniMap eng={eng} />}
        {r && <>
          {!r.as && <div className={`stand ${r.houses - r.min < 4 ? 'low' : ''}`}><Mini id="houses" /><strong>{r.houses}</strong> of {r.total} houses<i className="meter" role="meter" aria-label="Houses standing" aria-valuenow={r.houses}><b style={{ width: `${r.houses / r.total * 100}%` }} /><u style={{ left: `${r.min / r.total * 100}%` }} /></i>{r.houses - r.min < 6 && <small>{r.houses - r.min < 1 ? 'One more and the night is lost' : `${r.houses - r.min} more may fall`}</small>}</div>}
          <div className="lvl" aria-label={`Level ${r.lv}`}><i style={{ transform: `scaleX(${Math.min(1, r.xp)})` }} /><b>Level {r.lv}</b></div>
          <div className="pow">{Object.entries(r.pow).map(([k, l]) => <span key={k} title={POWERS[k][0]}><Icon id={'p' + k} /><b>{l}</b></span>)}</div>
          {s.bind !== null && <button className="bind" style={{ '--p': s.bind }} aria-label="Tap fast to burn the vines" onPointerDown={(e) => { e.stopPropagation(); eng.current.mash(); }}><i><Icon id="burn" /></i><b>Tap, tap, tap</b><span>Burn the vines</span></button>}
          {s.hurt > 0 && <div className="ouch" key={s.hurt} />}</>}
        <button className="pause" aria-label="Pause and menu" onClick={() => eng.current.pause(true)}><Icon id="sticks" /></button>
        {cat && <button className="tome" aria-label={`Book of places, ${cat.found} of ${PLACES.length} found`} onClick={() => eng.current.pause(true, 'places')}><Icon id="book" /><b key={cat.found}>{cat.found}</b><kbd>B</kbd></button>}
        {showFps && <small className="fps">{s.fps} fps</small>}
        {s.banner === 'ultimate' && <div className="ultname"><h2>Agni Tandava</h2><p>Dance of the burning sky</p></div>}
        {s.help && cat && <dl className="help"><dt>W A S D</dt><dd>Walk and trot</dd><dt>Shift</dt><dd>Run</dd><dt>Space</dt><dd>Jump. Hold it at a wall to climb</dd><dt>Click</dt><dd>Swat</dd><dt>Q</dt><dd>Sit, then lie down</dd><dt>E</dt><dd>Meow</dd><dt>B</dt><dd>Book of places</dd><dt>H</dt><dd>Hide this</dd></dl>}
        {s.help && !r && !cat && <dl className="help"><dt>W A S D</dt><dd>Move</dd><dt>Shift</dt><dd>Sprint</dd><dt>Space</dt><dd>Jump. Again in the air for the bubble, hold to float</dd><dt>Click</dt><dd>Punch, again for the combo. Hold and let go for a great blow. In the air: dive</dd><dt>C</dt><dd>Dodge, or right click</dd><dt>H</dt><dd>Hide this</dd></dl>}
        <Stick eng={eng} />
        <div className="head"><div className="mid">
          {cat ? <div className="top"><img className="mini" src="/ui/momo.webp" alt="" /><strong>{cat.got}</strong><em>of {cat.all} momo plates</em></div> : <div className="top">{r && <Mini id={r.sky} />}<strong>{r ? r.left : s.broken}</strong><em>{r ? `${r.as ? 'dancers' : 'spirits'} left, wave ${r.wave} of ${r.waves}` : 'broken'}</em></div>}
          {r?.boss && <div className={`boss ${{ Lakhey: 'fire', Jakari: 'leaf' }[r.boss.name] || ''}`}><span>{r.boss.pic && <Mini id={r.boss.sh > 0 ? 'guard' : r.boss.pic} />}{r.boss.name}</span><i><b style={{ '--k': r.boss.k }} />{r.boss.sh > 0 && <u style={{ '--k': r.boss.sh }} />}</i></div>}
          {r?.goal && <div className="goal" key={r.goal.replace(/\d+/g, '')}>{r.goal}</div>}
          {cat?.run && <div className={`run ${cat.run.t > cat.run.par ? 'late' : ''}`}><span>{cat.run.name}</span><b>{cat.run.t.toFixed(1)}</b><em>hoop {cat.run.n} of {cat.run.all}, aim for {cat.run.par} s</em></div>}
          {cat?.place && !cat.run && <aside className="place" key={cat.place.id}><button className="shut" aria-label="Close" onClick={() => eng.current.cat.shut()}><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" /></svg><kbd>X</kbd></button><img src={`/places/${cat.place.id}.webp`} alt="" /><b>{cat.place.name}</b><i lang="ne">{cat.place.np}</i><p>{cat.place.text}</p><small>{cat.found} of {PLACES.length} found, kept in the book</small></aside>}
        </div>{!cat && s.combo > 2 && <div className={`streak t${s.tier}`}><b key={s.combo}>{s.combo}</b><span>{s.tier ? TIERS[s.tier][1] : 'hits'}</span></div>}</div>
        <div className="foot"><div className="mid">{s.banner && s.banner !== 'ultimate' && <div className="note">{s.banner}</div>}{r && <div className="hp" role="meter" aria-label="Health" aria-valuenow={Math.round(s.hp)}><i style={{ '--k': s.hp / s.maxHp }} /><span>{Math.ceil(s.hp)}</span></div>}</div>
          {cat ? <div className="skills"><Paw id="rest" eng={eng} name={cat.rest ? 'Rest more' : 'Rest'} /><Paw id="meow" eng={eng} /><Paw id="swat" eng={eng} /><Paw id="jump" eng={eng} /></div> : <div className="skills"><button className="sk hop ready" aria-label="Jump" onPointerDown={(e) => { e.stopPropagation(); initAudio(); eng.current.jumpHeld = 1; eng.current.jump(); }} onPointerUp={() => { eng.current.jumpHeld = 0; }} onPointerCancel={() => { eng.current.jumpHeld = 0; }} onPointerLeave={() => { if (eng.current) eng.current.jumpHeld = 0; }}><Icon id="hop" /><kbd>Space</kbd><span>Jump, again for bubble</span></button><Skill id="dodge" k="C" name="Dodge" eng={eng} /><Skill id="slam" k="Q" icon={r?.as && 'thorn'} name={r?.as ? 'Thorn Road' : 'Earth Splitter'} eng={eng} /><Skill id="dash" k="E" icon={r?.as && 'binds'} name={r?.as ? 'Binding Vines' : 'Comet Fist'} eng={eng} /><Skill id="ult" k="R" icon={r?.as && 'wardrum'} name={r?.as ? 'War Drum' : 'Agni Tandava'} eng={eng} /><Skill id="fire" k="F" icon={r?.as && 'leaves'} name={r?.as ? 'Leaf Blades' : 'Fire Fists'} eng={eng} /></div>}</div>
      </div>}
      {s.film && <section className="loading won"><Film sound won={s.film} onEnd={() => eng.current.run.shown()}><button className="go alt" autoFocus onClick={() => eng.current.run.shown()}>Skip</button></Film></section>}
      {s.picks && <Picks key={s.picks.map((b) => b.id).join()} s={s} eng={eng} />}
      {s.end && <section className="sheet"><Mini c="big" id={s.end.won ? (s.end.as ? 'face' : 'dawn') : 'lost'} /><h2>{s.end.won ? (s.end.as ? 'The forest stands' : 'Dawn') : s.end.as ? 'The forest burns' : 'The night is lost'}</h2><p>{s.end.why}. {s.end.as ? `You reached wave ${s.end.wave} and felled ${s.end.kills} fire dancers.` : `You reached wave ${s.end.wave}, burned ${s.end.kills} spirits and kept ${s.end.houses} of ${s.end.total} houses. Your best is ${s.end.best} spirits.`}</p><p className="purse"><Icon id="ember" /><b>+{s.end.earn}</b> embers for the shrine</p><div className="row"><button className="go" autoFocus onClick={() => start(s.end.as ? 'jakari' : 'night')}>{s.end.as ? 'Play as Jakari again' : 'Defend another night'}</button><Share end={s.end} /><button className="go alt" onClick={() => eng.current.toMenu()}>Main menu</button></div></section>}
      {!s.started && <Title eng={eng} start={start} />}
      {s.started && s.menu && <Pause eng={eng} />}
    </main>
  );
}
