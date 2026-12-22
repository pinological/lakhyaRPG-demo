import { useEffect, useRef, useState } from 'react';
import { Engine, CD, TIERS } from './game/engine.js';
import { initAudio, mute } from './game/audio.js';
import { useGame, set } from './store.js';
import { useSave, saved } from './game/save.js';
import { POWERS } from './game/powers.js';
import { Icon } from './icons.jsx';
import { Title, Pause } from './Menu.jsx';


function Skill({ id, k, name, eng }) {
  const cd = useGame((s) => s.cd[id]), energy = useGame((s) => s.energy), ult = id === 'ult', off = cd > 0.01 && id !== 'fire', ready = !off && (!ult || energy >= 100);
  return (
    <button className={`sk ${id} ${ready ? 'ready' : ''}`} aria-label={`${name}, key ${k}`} onPointerDown={(e) => { e.stopPropagation(); initAudio(); if (id === 'fire') { eng.current.fireHeld = 1; eng.current.buf = .3; } else eng.current.skill(id); }} onPointerUp={() => { eng.current.fireHeld = 0; }} onPointerLeave={() => { if (eng.current) eng.current.fireHeld = 0; }}>
      {ult && <i className="charge" style={{ '--p': energy / 100 }} />}
      <Icon id={id} />
      {off && <><i className="cool" style={{ '--p': cd / CD[id] }} /><b>{cd.toFixed(cd < 1 ? 1 : 0)}</b></>}
      <kbd>{k}</kbd><span>{name}</span>
    </button>
  );
}
const PAW = { jump: ['Space', 'Jump', 'M12 20V6m0 0-5 5m5-5 5 5M5 21h14'], swat: ['F', 'Swat', 'M12 20c-4 0-6-2-6-4.500S9 11 12 11s6 2 6 4.500S16 20 12 20ZM5 10V7m4.500 1V4.500m5 3.500V4.500M19 10V7'], meow: ['E', 'Meow', 'M4 10v4h4l5 4V6L8 10H4Zm12-1c1.500 1.500 1.500 4.500 0 6m2.500-8.500c3 3 3 8 0 11'], rest: ['Q', 'Rest', 'M20 14A8 8 0 1 1 10 4a6.500 6.500 0 0 0 10 10Z'] };
function Paw({ id, eng, name }) { const [k, n, d] = PAW[id]; return <button className={`sk paw ${id} ready`} aria-label={`${name || n}, key ${k}`} onPointerDown={(e) => { e.stopPropagation(); initAudio(); eng.current.cat.act(id); if (id === 'jump') eng.current.cat.holdJump = 1; }} onPointerUp={() => { eng.current.cat.holdJump = 0; }} onPointerLeave={() => { if (eng.current?.cat) eng.current.cat.holdJump = 0; }}><svg viewBox="0 0 24 24"><path d={d} /></svg><kbd>{k}</kbd><span>{name || n}</span></button>; }
// The stick appears under the thumb, wherever on the left it lands, and comes along when the thumb slides too far
function Stick({ eng }) {
  const zone = useRef(), ring = useRef(), knob = useRef(), o = useRef(null), RAD = 52;
  const place = (x, y) => { ring.current.style.left = `${x}px`; ring.current.style.top = `${y}px`; ring.current.style.bottom = 'auto'; };
  const mv = (e) => { const c = o.current; if (!c || c.id !== e.pointerId) return; let x = e.clientX - c.x, y = e.clientY - c.y; const l = Math.hypot(x, y); if (l > RAD * 1.35) { const k = (l - RAD * 1.35) / l; c.x += x * k; c.y += y * k; place(c.x - c.l, c.y - c.t); x = e.clientX - c.x; y = e.clientY - c.y; } const d = Math.hypot(x, y) || 1, m = Math.min(1, d / RAD), g = m < .14 ? 0 : (m - .14) / .86; eng.current.stick = { x: x / d * g, y: y / d * g }; const q = Math.min(d, RAD); knob.current.style.transform = `translate(${x / d * q}px,${y / d * q}px)`; ring.current.classList.toggle('full', g > .95); };
  const end = (e) => { if (o.current && e.pointerId !== o.current.id) return; o.current = null; if (eng.current) eng.current.stick = { x: 0, y: 0 }; knob.current.style.transform = ''; ring.current.classList.remove('live', 'full'); ring.current.style.left = ring.current.style.top = ring.current.style.bottom = ''; };
  return <div className="zone" ref={zone} onPointerDown={(e) => { if (o.current) return; e.currentTarget.setPointerCapture(e.pointerId); initAudio(); eng.current.touch = true; const r = e.currentTarget.getBoundingClientRect(); o.current = { id: e.pointerId, x: e.clientX, y: e.clientY, l: r.left, t: r.top }; place(e.clientX - r.left, e.clientY - r.top); ring.current.classList.add('live'); }} onPointerMove={mv} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}><div className="stick" ref={ring}><i ref={knob} /></div></div>;
}
function Map({ eng }) {
  const ref = useRef();
  useEffect(() => { const t = setInterval(() => { const g = eng.current, c = ref.current?.getContext('2d'); if (!g?.run?.on || !c) return; const S = 168, k = S / 62, X = (v) => (v + 31) * k; c.clearRect(0, 0, S, S);
    for (const p of g.run.houses) { p.alarm = Math.max(0, (p.alarm || 0) - .12); const side = Math.abs(p.n) > .5, w = (side ? p.hz : p.hx) * 2 * k - 1.5, h = (side ? p.hx : p.hz) * 2 * k - 1.5; c.fillStyle = p.state ? '#5a2a20' : p.alarm > 0 ? (Math.floor(performance.now() / 160) % 2 ? '#ff4a3a' : '#f6e7cf') : '#e9b44c'; c.globalAlpha = p.state ? .45 : .4 + .6 * p.hp / p.max; c.fillRect(X(p.x) - w / 2, X(p.z) - h / 2, w, h); } c.globalAlpha = 1;
    for (const s of g.spirits.list) { if (s.st === 'dead') continue; c.fillStyle = '#c9a2ff'; c.beginPath(); c.arc(X(s.x), X(s.z), s.boss ? 6 : 3, 0, 7); c.fill(); }
    if (g.kali) { c.fillStyle = '#fff'; c.strokeStyle = '#a678ff'; c.lineWidth = 2.5; c.beginPath(); c.arc(X(g.kali.pos.x), X(g.kali.pos.z), 3.5, 0, 7); c.fill(); c.stroke(); }
    const p = g.player.pos, a = g.cam.yaw; c.save(); c.translate(X(p.x), X(p.z)); c.rotate(-a); c.fillStyle = '#ff6a21'; c.beginPath(); c.moveTo(0, -8); c.lineTo(5.5, 6); c.lineTo(-5.5, 6); c.fill(); c.restore(); }, 100); return () => clearInterval(t); }, []);
  return <canvas ref={ref} className="map" width="168" height="168" aria-label="Map of the square" />;
}
export default function App() {
  const host = useRef(), eng = useRef(null), s = useGame(), hud = useSave((v) => v.set.hud), showFps = useSave((v) => v.set.fps);
  useEffect(() => { const e = eng.current = new Engine(host.current); window.__game = e; e.init().catch((x) => { console.error(x); set({ error: String(x.message || x) }); }); return () => e.dispose(); }, []);
  const start = (m) => { initAudio(); mute(saved().set.muted); eng.current.begin(m); };
  const r = s.run, cat = s.cat;
  return (
    <main>
      <div ref={host} className="view" />
      {s.started && <div style={{ '--hud': hud }} className={`hud ${cat ? 'day' : ''} ${cat?.rest ? 'calm' : ''}`}>
        {r && <><Map eng={eng} /><div className="hp" role="meter" aria-label="Health" aria-valuenow={Math.round(s.hp)}><i style={{ transform: `scaleX(${s.hp / s.maxHp})` }} /><span>{Math.ceil(s.hp)}</span></div>
          <div className={`stand ${r.houses - r.min < 4 ? 'low' : ''}`}><strong>{r.houses}</strong> of {r.total} houses standing<small>Lose below {r.min}</small></div>
          <div className="lvl" aria-label={`Level ${r.lv}`}><i style={{ transform: `scaleX(${Math.min(1, r.xp)})` }} /><b>Level {r.lv}</b></div>
          <div className="pow">{Object.entries(r.pow).map(([k, l]) => <span key={k} title={POWERS[k][0]}><Icon id={'p' + k} /><b>{l}</b></span>)}</div>
          {r.boss && <div className="boss"><span>{r.boss.name}</span><i><b style={{ transform: `scaleX(${Math.max(0, r.boss.k)})` }} /></i></div>}
          {s.hurt > 0 && <div className="ouch" key={s.hurt} />}</>}
        {cat ? <div className="top"><strong>{cat.got}</strong><em>of {cat.all} marigold garlands</em></div> : <div className="top"><strong>{r ? r.left : s.broken}</strong><em>{r ? `spirits left, wave ${r.wave} of ${r.waves}` : 'broken'}</em></div>}
        {cat?.run && <div className={`run ${cat.run.t > cat.run.par ? 'late' : ''}`}><span>{cat.run.name}</span><b>{cat.run.t.toFixed(1)}</b><em>hoop {cat.run.n} of {cat.run.all}, aim for {cat.run.par} s</em></div>}
        {!cat && s.combo > 2 && <div className={`streak t${s.tier}`}><b key={s.combo}>{s.combo}</b><span>{s.tier ? TIERS[s.tier][1] : 'hits'}</span></div>}
        <button className="pause" aria-label="Pause and menu" onClick={() => eng.current.pause(true)}><svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14" /></svg></button>
        {showFps && <small className="fps">{s.fps} fps</small>}
        {s.banner && (s.banner === 'ultimate' ? <div className="ultname"><h2>Agni Tandava</h2><p>Dance of the burning sky</p></div> : <div className="note">{s.banner}</div>)}
        {s.help && cat && <dl className="help"><dt>W A S D</dt><dd>Walk and trot</dd><dt>Shift</dt><dd>Run</dd><dt>Space</dt><dd>Jump. Hold it at a wall to climb</dd><dt>Click</dt><dd>Swat</dd><dt>Q</dt><dd>Sit, then lie down</dd><dt>E</dt><dd>Meow</dd><dt>H</dt><dd>Hide this</dd></dl>}
        {s.help && !r && !cat && <dl className="help"><dt>W A S D</dt><dd>Move</dd><dt>Shift</dt><dd>Sprint</dd><dt>Space</dt><dd>Jump. Again in the air for the bubble, hold to float</dd><dt>Click</dt><dd>Punch, hold for the combo. In the air: dive</dd><dt>C</dt><dd>Dodge, or right click</dd><dt>H</dt><dd>Hide this</dd></dl>}
        <Stick eng={eng} />
        {cat ? <div className="skills"><Paw id="rest" eng={eng} name={cat.rest ? 'Rest more' : 'Rest'} /><Paw id="meow" eng={eng} /><Paw id="swat" eng={eng} /><Paw id="jump" eng={eng} /></div> : <div className="skills"><button className="sk hop ready" aria-label="Jump" onPointerDown={(e) => { e.stopPropagation(); initAudio(); eng.current.jumpHeld = 1; eng.current.jump(); }} onPointerUp={() => { eng.current.jumpHeld = 0; }} onPointerCancel={() => { eng.current.jumpHeld = 0; }} onPointerLeave={() => { if (eng.current) eng.current.jumpHeld = 0; }}><Icon id="hop" /><kbd>Space</kbd><span>Jump, again for bubble</span></button><Skill id="dodge" k="C" name="Dodge" eng={eng} /><Skill id="slam" k="Q" name="Earth Splitter" eng={eng} /><Skill id="dash" k="E" name="Comet Fist" eng={eng} /><Skill id="ult" k="R" name="Agni Tandava" eng={eng} /><Skill id="fire" k="F" name="Fire Fists" eng={eng} /></div>}
      </div>}
      {s.picks && <section className="sheet"><h2>{s.pickOf}</h2><p>{/^Level/.test(s.pickOf) ? 'Choose a power.' : 'Take one gift. You also heal 25.'}</p><div className="picks">{s.picks.map((b, i) => <button key={b.id} className={b.pow !== undefined ? 'magic' : ''} autoFocus={i === 0} onClick={() => eng.current.run.choose(i)}><kbd>{i + 1}</kbd><Icon id={b.id} /><strong>{b.name}</strong><span>{b.text}</span>{b.pow !== undefined && <em>{b.pow ? `Level ${b.pow + 1}` : 'New power'}</em>}</button>)}</div>{s.swaps > 0 && <button className="go alt" onClick={() => eng.current.run.swap()}>Show other gifts ({s.swaps} left)</button>}</section>}
      {s.end && <section className="sheet"><h2>{s.end.won ? 'Dawn' : 'The night is lost'}</h2><p>{s.end.why}. You reached wave {s.end.wave}, burned {s.end.kills} spirits and kept {s.end.houses} of {s.end.total} houses. Your best is {s.end.best} spirits.</p><p className="purse"><Icon id="ember" /><b>+{s.end.earn}</b> embers for the shrine</p><div className="row"><button className="go" autoFocus onClick={() => start('night')}>Defend another night</button><button className="go alt" onClick={() => eng.current.toMenu()}>Main menu</button></div></section>}
      {!s.started && <Title eng={eng} start={start} />}
      {s.started && s.menu && <Pause eng={eng} />}
    </main>
  );
}
