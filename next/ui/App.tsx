import { useEffect, useRef, useState } from 'react';
import { GAME_TITLE, dateLabel, renameSect, type Speed } from '../sim';
import { boot, useGame, type Boot } from './useGame';
import { SectView } from './art/SectView';
import { DisciplesPanel } from './panels/Disciples';
import { CalendarPanel } from './panels/Calendar';
import { StoresPanel } from './panels/Stores';
import { BuildPanel } from './panels/Build';
import { WorldPanel } from './panels/World';
import { Events, TribulationCard } from './Moments';
import { Chronicle } from './Chronicle';
import { OfflineModal } from './OfflineModal';

const TABS = [
  { id: 'sect', label: '🏯 Sect' },
  { id: 'disciples', label: '🧘 Disciples' },
  { id: 'calendar', label: '📅 Calendar' },
  { id: 'stores', label: '📦 Stores' },
  { id: 'build', label: '🔨 Build' },
  { id: 'world', label: '🗺️ World' },
] as const;
type TabId = (typeof TABS)[number]['id'];
const SPEEDS: { value: Speed; label: string }[] = [
  { value: 0, label: 'Pause' }, { value: 1, label: '1x' }, { value: 3, label: '3x' }, { value: 10, label: '10x' },
];

export function App() {
  const [initial, setInitial] = useState<Boot | null>(null);
  useEffect(() => { boot().then(setInitial); }, []);
  if (!initial) return <div className="loading">Opening the sect gates…</div>;
  return <Game initial={initial} />;
}

function Game({ initial }: { initial: Boot }) {
  const game = useGame(initial);
  const { state, speed, setSpeed, run } = game;
  const [tab, setTab] = useState<TabId>('sect');
  const [renaming, setRenaming] = useState<string | null>(null);
  const [confirmNew, setConfirmNew] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const st = state.stones;
  const upcoming = state.calendar.filter((c) => c.kind === 'realm' && state.day >= c.announce && state.day < c.opens).length;

  return (
    <div className="app">
      <header className="top">
        <div className="title">
          <span className="seal">宗</span>
          <div>
            <h1>{state.sectName}</h1>
            <div className="sub">{GAME_TITLE} · {dateLabel(state.day)}</div>
            <div className="dayBar"><div style={{ width: `${game.dayProgress * 100}%` }} /></div>
          </div>
        </div>
        <div className="resources">
          <span title="Low-grade spirit stones">💠 {st.low}</span>
          {st.mid > 0 && <span title="Mid-grade spirit stones">🔷 {st.mid}</span>}
          {st.high > 0 && <span title="High-grade spirit stones">💎 {st.high}</span>}
          <span title="Renown">📜 {state.renown}</span>
          <span title="Disciples">🧘 {state.disciples.length}</span>
        </div>
        <div className="controls">
          <div className="speeds">
            {SPEEDS.map((s) => (
              <button key={s.value} className={speed === s.value ? 'on' : ''} onClick={() => setSpeed(s.value)}>{s.label}</button>
            ))}
          </div>
          <details className="menu">
            <summary>☰ Save</summary>
            <div className="menuBody">
              <button onClick={game.exportSave}>Export save file</button>
              <button onClick={() => fileRef.current?.click()}>Import save file</button>
              {renaming === null ? (
                <button onClick={() => setRenaming(state.sectName)}>Rename sect</button>
              ) : (
                <form className="rename" onSubmit={(e) => { e.preventDefault(); if (run((s) => renameSect(s, renaming))) setRenaming(null); }}>
                  <input value={renaming} maxLength={40} autoFocus onChange={(e) => setRenaming(e.target.value)} />
                  <button className="primary">Save</button>
                </form>
              )}
              <button className="danger" onClick={() => { if (!confirmNew) return setConfirmNew(true); setConfirmNew(false); game.restart(); }} onBlur={() => setConfirmNew(false)}>
                {confirmNew ? 'Tap again: erase this playthrough' : 'New game'}
              </button>
              <p className="hint">Autosaves to {game.storeLabel} every 30 seconds and when you leave.</p>
            </div>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) game.importSave(f); e.target.value = ''; }} />
          </details>
        </div>
      </header>

      {game.notice && <div className="notice" onClick={game.dismissNotice}>{game.notice} <span className="x">✕</span></div>}

      <div className="body">
        <main>
          <div className="moments">
            <TribulationCard state={state} run={run} />
            <Events state={state} run={run} />
          </div>
          <nav className="tabs">
            {TABS.map((t) => (
              <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
                {t.label}{t.id === 'calendar' && upcoming ? ` (${upcoming})` : ''}
              </button>
            ))}
          </nav>
          <section className="panel">
            {tab === 'sect' && <SectView state={state} />}
            {tab === 'disciples' && <DisciplesPanel state={state} run={run} />}
            {tab === 'calendar' && <CalendarPanel state={state} run={run} />}
            {tab === 'stores' && <StoresPanel state={state} run={run} />}
            {tab === 'build' && <BuildPanel state={state} run={run} />}
            {tab === 'world' && <WorldPanel state={state} />}
          </section>
        </main>
        <Chronicle log={state.log} />
      </div>
      {game.report && <OfflineModal report={game.report} onClose={game.dismissReport} />}
    </div>
  );
}
