import { useEffect, useRef } from 'react';
import { Engine, CD } from './game/engine.js';
import { initAudio, mute } from './game/audio.js';
import { useGame, set } from './store.js';

const ICON = {
  fire: 'M12 2c1 4 5 5.5 5 11a5 5 0 0 1-10 0c0-2.4 1.2-3.6 2-5 .4 1.5 1 2.2 1.8 2.6C10.4 7.6 10.8 4.6 12 2Z',
  slam: 'M12 2v9m0 0-3.4-3.4M12 11l3.4-3.4M3 15l4 1 2-2 3 4 3-4 2 2 4-1M6 21h12',
  dash: 'M3 8h9M2 12h7M4 16h8m1-10 7 6-7 6 2-6-2-6Z',
  ult: 'M12 2l2.2 5.2L19 4.6l-1.2 5 4.2 2.4-4.2 2.4 1.2 5-4.8-2.6L12 22l-2.2-5.2L5 19.4l1.2-5L2 12l4.2-2.4L5 4.6l4.8 2.6L12 2Z',
};
function Skill({ id, k, name, eng }) {
  const cd = useGame((s) => s.cd[id]), energy = useGame((s) => s.energy), ult = id === 'ult', off = cd > 0.01 && id !== 'fire', ready = !off && (!ult || energy >= 100);
  return (
    <button className={`sk ${id} ${ready ? 'ready' : ''}`} aria-label={`${name}, key ${k}`} onPointerDown={(e) => { e.stopPropagation(); initAudio(); if (id === 'fire') eng.current.fireHeld = 1; else eng.current.skill(id); }} onPointerUp={() => { eng.current.fireHeld = 0; }} onPointerLeave={() => { if (eng.current) eng.current.fireHeld = 0; }}>
      {ult && <i className="charge" style={{ '--p': energy / 100 }} />}
      <svg viewBox="0 0 24 24"><path d={ICON[id]} /></svg>
      {off && <><i className="cool" style={{ '--p': cd / CD[id] }} /><b>{cd.toFixed(cd < 1 ? 1 : 0)}</b></>}
      <kbd>{k}</kbd><span>{name}</span>
    </button>
  );
}
function Stick({ eng }) {
  const knob = useRef(), o = useRef(null);
  const mv = (e) => { if (!o.current) return; let x = (e.clientX - o.current.x) / 46, y = (e.clientY - o.current.y) / 46; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } eng.current.stick = { x, y }; knob.current.style.transform = `translate(${x * 46}px,${y * 46}px)`; };
  const end = () => { o.current = null; eng.current.stick = { x: 0, y: 0 }; knob.current.style.transform = ''; };
  return <div className="stick" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); const r = e.currentTarget.getBoundingClientRect(); o.current = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; mv(e); }} onPointerMove={mv} onPointerUp={end} onPointerCancel={end}><i ref={knob} /></div>;
}
export default function App() {
  const host = useRef(), eng = useRef(null), s = useGame();
  useEffect(() => { const e = eng.current = new Engine(host.current); window.__game = e; e.init().catch((x) => { console.error(x); set({ error: String(x.message || x) }); }); return () => e.dispose(); }, []);
  const start = () => { initAudio(); set({ started: true }); };
  return (
    <main>
      <div ref={host} className="view" />
      {s.started && <div className="hud">
        <div className="dot" />
        <div className="top"><strong>{s.broken}</strong><em>broken</em>{s.combo > 1 && <u key={s.combo}>{s.combo} hit</u>}</div>
        <div className="opts">
          <button onClick={() => eng.current.cycle()}>{{ ultra: 'Ultra: GI + reflections', high: 'High: GI', fast: 'Fast' }[s.quality]}<small>{s.fps} fps</small></button>
          <button onClick={() => eng.current.reset()}>Rebuild square <kbd>T</kbd></button>
          <button onClick={() => eng.current.weather.cycle()}>Weather: {s.weather} <kbd>V</kbd></button>
          <button onClick={() => { mute(!s.muted); set({ muted: !s.muted }); }}>{s.muted ? 'Unmute' : 'Mute'}</button>
        </div>
        {s.banner && (s.banner === 'ultimate' ? <div className="ultname"><h2>Agni Tandava</h2><p>Dance of the burning sky</p></div> : <div className="note">{s.banner}</div>)}
        {s.help && <dl className="help"><dt>W A S D</dt><dd>Move</dd><dt>Shift</dt><dd>Sprint</dd><dt>Space</dt><dd>Jump</dd><dt>Click</dt><dd>Fireball</dd><dt>H</dt><dd>Hide this</dd></dl>}
        <Stick eng={eng} />
        <div className="skills"><Skill id="slam" k="Q" name="Earth Splitter" eng={eng} /><Skill id="dash" k="E" name="Ember Rush" eng={eng} /><Skill id="ult" k="R" name="Agni Tandava" eng={eng} /><Skill id="fire" k="F" name="Fireball" eng={eng} /></div>
      </div>}
      {!s.started && <section className="title">
        <div><h1>Lakhya</h1><p>The masked fire dancer is loose in the old square. Everything inside it can break.</p>
          {s.error ? <p className="err">The game could not start: {s.error}. Try the latest Chrome or Edge.</p> : s.ready ? <button className="go" onClick={start}>Enter the square</button> : <div className="load"><i style={{ transform: `scaleX(${s.progress})` }} /><span>{s.stage}</span></div>}</div>
      </section>}
    </main>
  );
}
