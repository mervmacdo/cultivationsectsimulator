import { useEffect, useRef, useState } from 'react';
import { GAME_TITLE, buildDays, dateLabel, renameSect, type Speed } from '../sim';
import { boot, useGame, type Boot } from './useGame';
import { DisciplesPanel } from './panels/Disciples';
import { ExpeditionsPanel } from './panels/Expeditions';
import { BuildingsPanel } from './panels/Buildings';
import { TopDownSect } from './art/TopDownSect';
import { AlchemyPanel } from './panels/Alchemy';
import { GatePanel } from './panels/Gate';
import { TreasuryPanel } from './panels/Treasury';
import { Chronicle } from './panels/Chronicle';
import { OfflineModal } from './OfflineModal';
import { Events } from './Events';
import { OrdersPanel } from './panels/Orders';
import { DutyRoster } from './panels/Duties';

const TABS = [
  { id: 'sect', label: '🏯 Sect' },
  { id: 'disciples', label: '🧘 Disciples' },
  { id: 'expeditions', label: '🗺️ Map' },
  { id: 'alchemy', label: '⚗️ Alchemy' },
  { id: 'orders', label: '📜 Orders' },
  { id: 'gate', label: '⛩️ Gate' },
  { id: 'treasury', label: '💎 Treasury' },
] as const;
type TabId = (typeof TABS)[number]['id'];

const SPEEDS: { value: Speed; label: string }[] = [
  { value: 0, label: 'Pause' },
  { value: 1, label: '1x' },
  { value: 2, label: '2x' },
  { value: 4, label: '4x' },
];

export function App() {
  const [initial, setInitial] = useState<Boot | null>(null);
  useEffect(() => {
    boot().then(setInitial);
  }, []);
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
  const r = state.resources;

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
          <span title="Spirit stones">💠 {r.stones}</span>
          <span title="Herbs">🌿 {r.herbs}</span>
          {r.beastCores > 0 && <span title="Beast cores">🦴 {r.beastCores}</span>}
          {r.talismans > 0 && <span title="Talismans">📜 {r.talismans}</span>}
          <span title="Renown">📜 {state.renown}</span>
          <span title="Disciples">🧘 {state.disciples.length}</span>
        </div>
        <div className="controls">
          <div className="speeds">
            {SPEEDS.map((s) => (
              <button key={s.value} className={speed === s.value ? 'on' : ''} onClick={() => setSpeed(s.value)}>
                {s.label}
              </button>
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
                <form
                  className="rename"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (run((s) => renameSect(s, renaming))) setRenaming(null);
                  }}
                >
                  <input id="sect-name" value={renaming} maxLength={40} autoFocus onChange={(e) => setRenaming(e.target.value)} />
                  <button className="primary">Save</button>
                </form>
              )}
              <button
                className="danger"
                onClick={() => {
                  if (!confirmNew) return setConfirmNew(true);
                  setConfirmNew(false);
                  game.restart();
                }}
                onBlur={() => setConfirmNew(false)}
              >
                {confirmNew ? 'Tap again: erase this playthrough' : 'New game'}
              </button>
              <p className="hint">Autosaves to {game.storeLabel} every 30 seconds and when you leave. Export first to keep a copy before a new game.</p>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) game.importSave(f);
                e.target.value = '';
              }}
            />
          </details>
        </div>
      </header>

      {game.notice && (
        <div className="notice" onClick={game.dismissNotice}>
          {game.notice} <span className="x">✕</span>
        </div>
      )}

      <div className="body">
        <main>
          <nav className="tabs">
            {TABS.map((t) => (
              <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
                {t.label}
              </button>
            ))}
          </nav>
          <Events state={state} run={run} />
          <section className="panel">
            {tab === 'disciples' && <DisciplesPanel state={state} run={run} />}
            {tab === 'expeditions' && <ExpeditionsPanel state={state} run={run} />}
            {tab === 'sect' && (
              <>
                <TopDownSect state={state} buildDaysTotal={state.construction ? buildDays(state, state.construction.building) : 1} />
                <DutyRoster state={state} run={run} />
                <BuildingsPanel state={state} run={run} />
              </>
            )}
            {tab === 'alchemy' && <AlchemyPanel state={state} run={run} />}
            {tab === 'orders' && <OrdersPanel state={state} run={run} />}
            {tab === 'gate' && <GatePanel state={state} run={run} />}
            {tab === 'treasury' && <TreasuryPanel state={state} run={run} />}
          </section>
        </main>
        <Chronicle log={state.log} />
      </div>

      {game.report && <OfflineModal report={game.report} onClose={game.dismissReport} />}
    </div>
  );
}
