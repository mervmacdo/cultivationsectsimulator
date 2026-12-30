import { useCallback, useEffect, useRef, useState } from 'react';
import { bigEvents, realmTaken, GAME_TITLE, SECT_RANKS, dateLabel, rankGoals, keepSect, nextBig, renameSect, setPost, type GameState, type PostId, type Speed } from '../sim';
import { boot, useGame, type Boot } from './useGame';
import { WorldView } from './art/World';
import { SelectedPanel } from './panels/Selected';
import { Dashboard } from './panels/Dashboard';
import { MapView } from './art/RegionMap';
import { Toasts, useAlerts, type Alert } from './Alerts';
import { ResultCard } from './ResultCard';
import { ItemSheet, ItemSheetContext } from './ItemSheet';
import { DisciplesPanel } from './panels/Disciples';
import { CalendarPanel } from './panels/Calendar';
import { StoresPanel } from './panels/Stores';
import { BuildPanel } from './panels/Build';
import { ExplorePanel } from './panels/Explore';
import { WorldPanel } from './panels/World';
import { WarCard } from './panels/War';
import { Events, TribulationCard } from './Moments';
import { TribulationScene } from './TribulationScene';
import { BattleScene } from './BattleScene';
import { SkirmishScene } from './SkirmishScene';
import { Chronicle } from './Chronicle';
import { OfflineModal } from './OfflineModal';
import { TaleModal } from './Tales';
import { NewThing } from './NewThing';
import { NextEventPanel, NextStrip } from './panels/NextEvent';
import { HaulScene } from './HaulScene';
import { EarlierSects, NewSect } from './NewSect';
import { DangerStrip } from './DangerStrip';
import { Reckoning } from './Reckoning';
import { AscensionScene } from './AscensionScene';
import { PatriarchPanel } from './panels/Patriarch';
import { MemorialPanel } from './panels/Memorial';

const TABS = [
  { id: 'disciples', label: '🧘 Orders' },
  { id: 'disciple', label: '👤 Disciple' },
  { id: 'patriarch', label: '🧙 Patriarch' },
  { id: 'explore', label: '🧭 Hunt & explore' },
  { id: 'calendar', label: '📅 Calendar' },
  { id: 'stores', label: '📦 Stores' },
  { id: 'build', label: '🔨 Build & rank' },
  { id: 'world', label: '🗺️ World' },
  { id: 'memorial', label: '🪦 Memorial' },
] as const;
type TabId = (typeof TABS)[number]['id'];
const SPEEDS: { value: Speed; label: string }[] = [
  { value: 0, label: 'Pause' }, { value: 1, label: '1x' }, { value: 2, label: '2x' }, { value: 5, label: '5x' },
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
  const [tab, setTab] = useState<TabId>('disciple');
  const [selected, setSelected] = useState<string | null>(null);
  const [view, setView] = useState<'next' | 'sect' | 'map' | 'dash'>(initial.state.day < 2 ? 'next' : 'sect');
  const [fit, setFit] = useState(false);
  const [autoPause, setAutoPause] = useState(() => localStorage.getItem('sect-next-autopause') !== 'off');
  const [focus, setFocus] = useState<string | null>(null);
  const [runTo, setRunTo] = useState<{ day: number; known: string[] } | null>(null);
  const [asking, setAsking] = useState(false);
  const [flash, setFlash] = useState(0);
  const [tale, setTale] = useState<string | null>(null);
  const toTop = () => setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 50);
  const openNext = (key: string | null = null) => { setFocus(key); setView('next'); toTop(); };
  /** Let the days run fast until the event, and stop for anything that needs the player. */
  const runDays = (day: number) => { setRunTo({ day, known: state.events.map((e) => e.id) }); setSpeed(5); };
  const needsYou = !!state.haul || !!state.battle || !!state.reveals?.length || !!state.reckonings?.length
    || state.events.some((e) => !runTo?.known.includes(e.id) && ['call', 'war', 'bandits', 'raid', 'creditors', 'theft', 'pillClaim', 'fallen'].includes(e.kind));
  useEffect(() => {
    if (runTo === null) return;
    if (speed !== 5) setRunTo(null); // paused, or slowed by hand
    else if (needsYou || state.day >= runTo.day) { setRunTo(null); setSpeed(1); }
  }, [runTo, speed, needsYou, state.day, setSpeed]);
  const openTale = state.tales?.find((t) => t.id === tale);
  const autoRef = useRef(autoPause);
  autoRef.current = autoPause;
  const onUrgent = useCallback(() => { if (autoRef.current) setSpeed(0); }, [setSpeed]);
  const { alerts, dismiss } = useAlerts(state, onUrgent);
  const giveOrder = (ref: string) => { const [post, id] = ref.split(':'); run((s) => setPost(s, id, post as PostId)); };
  const openAlert = (a: Alert) => (a.target === 'post' ? giveOrder(a.ref!) : a.target === 'build' ? openBuild(a.ref!) : a.target === 'tale' ? setTale(a.ref ?? null) : a.target === 'gate' ? openGate() : a.target === 'rank' ? setTab('build') : a.target === 'world' ? setTab('world') : a.target === 'calendar' ? (a.ref ? openNext(a.ref) : openCalendar()) : a.target === 'disciple' ? select(a.ref ?? null) : setFlash((n) => n + 1));
  /** On a phone the calendar sits below the view: bring it up, or tapping an alert seems to do nothing. */
  const openCalendar = () => {
    setTab('calendar');
    if (window.matchMedia('(max-width: 820px)').matches) setTimeout(() => document.querySelector('.side')?.scrollIntoView({ behavior: 'smooth' }), 50);
  };
  const openGate = () => { setTab('disciples'); setTimeout(() => document.getElementById('gate')?.scrollIntoView({ behavior: 'smooth' }), 60); };
  const openBuild = (b: string) => {
    setTab('build');
    setTimeout(() => {
      const card = document.getElementById(`bld-${b}`);
      card?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      card?.animate([{ boxShadow: '0 0 0 4px #b23a2e' }, { boxShadow: '0 0 0 4px transparent' }], 1800);
    }, 60);
  };
  const select = (id: string | null) => {
    setSelected(id);
    if (!id) return;
    setTab('disciple');
    // On a phone the side panel sits below the view: bring it up so the orders are in reach.
    if (window.matchMedia('(max-width: 820px)').matches) setTimeout(() => document.querySelector('.side')?.scrollIntoView({ behavior: 'smooth' }), 50);
  };
  // While following, keep the swipeable sect view centred on the disciple as they walk, until the player
  // touches the view themselves.
  const [follow, setFollow] = useState<string | null>(null);
  useEffect(() => {
    if (!follow) return;
    let raf = 0;
    const tick = () => {
      const wrap = document.querySelector('.viewWrap');
      const ring = document.querySelector('.world .selRing');
      if (wrap && ring) {
        const w = wrap.getBoundingClientRect();
        const r = ring.getBoundingClientRect();
        const dx = r.left + r.width / 2 - w.left - w.width / 2;
        const dy = r.top + r.height / 2 - w.top - w.height / 2;
        // Ease toward the target so the camera glides instead of jumping.
        if (Math.abs(dx) > 1 || Math.abs(dy) > 1) wrap.scrollTo({ left: wrap.scrollLeft + dx * 0.2, top: wrap.scrollTop + dy * 0.2 });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const wrap = document.querySelector('.viewWrap');
    const stop = () => setFollow(null);
    wrap?.addEventListener('touchstart', stop, { passive: true });
    wrap?.addEventListener('wheel', stop, { passive: true });
    wrap?.addEventListener('mousedown', stop);
    return () => {
      cancelAnimationFrame(raf);
      wrap?.removeEventListener('touchstart', stop);
      wrap?.removeEventListener('wheel', stop);
      wrap?.removeEventListener('mousedown', stop);
    };
  }, [follow]);
  useEffect(() => { if (follow && (selected !== follow || view !== 'sect' || !state.disciples.some((d) => d.id === follow && !d.partyId))) setFollow(null); }, [follow, selected, view, state]);
  /** "Watch": bring the sect view up and centre it on the disciple, so the order can be seen happening. */
  const watch = (id: string) => {
    setView('sect');
    setFit(false);
    setSelected(id);
    setTab('disciple');
    setTimeout(() => {
      document.querySelector('.stage')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setFollow(id);
    }, 60);
  };
  const [sheet, setSheet] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  // A tribulation or battle fills the screen: only refusals may show over it.
  const inScene = !!state.tribulation?.live || !!state.battle || !!state.skirmish || !!state.patriarch.trib || (!!state.haul && !state.reckonings?.length);
  /** What the Next event screen already shows needs no message on top of it. */
  const onScreen = new Set(bigEvents(state).flatMap((e) => [e.key, e.eventId]));
  const facing = !inScene && !!state.reckonings?.length;
  /** Open a tab and, on a phone, bring it into view. */
  const go = (t: TabId) => { setTab(t); if (window.matchMedia('(max-width: 820px)').matches) setTimeout(() => document.querySelector('.side')?.scrollIntoView({ behavior: 'smooth' }), 50); };
  const st = state.stones;
  const upcoming = state.calendar.filter((c) => c.kind === 'realm' && state.day >= c.announce && state.day < c.closes && !realmTaken(state, c)).length;

  return (
    <ItemSheetContext.Provider value={setSheet}>
    <div className={`app desktop ${state.war ? 'atWar' : ''} ${game.result ? 'hasResult' : ''}`}>
      <header className="top">
        <div className="title">
          <span className="seal">宗</span>
          <div>
            <h1>{state.sectName}</h1>
            <div className="sub">
              {dateLabel(state.day)}
              <button className="rankBadge" title={`${GAME_TITLE}: your sect's rank. Tap to see how to rise.`} onClick={() => { setTab('build'); if (window.matchMedia('(max-width: 820px)').matches) setTimeout(() => document.querySelector('.side')?.scrollIntoView({ behavior: 'smooth' }), 50); }}>
                {'🎌'.repeat((state.sectRank ?? 0) + 1)} {SECT_RANKS[state.sectRank ?? 0].label}{state.trial ? ' ⚔️' : rankGoals(state).length && rankGoals(state).every((g) => g.done) ? ' ❗' : ''}
              </button>
            </div>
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
          <label className="small autoPause" title="Pause the game when a raid or realm needs you">
            <input type="checkbox" checked={autoPause} onChange={(e) => { setAutoPause(e.target.checked); localStorage.setItem('sect-next-autopause', e.target.checked ? 'on' : 'off'); }} /> Pause on alerts
          </label>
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
              <button className="primary" onClick={() => setAsking(true)}>🌱 Start a new sect</button>
              <details><summary>Earlier sects</summary><EarlierSects key={state.sectName + asking} list={game.earlier} onLoad={game.goBack} /></details>
              <p className="hint">Autosaves to {game.storeLabel} every 30 seconds and when you leave.</p>
            </div>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) game.importSave(f); e.target.value = ''; }} />
          </details>
        </div>
      </header>

      <DangerStrip state={state} skip={nextBig(state)} onGo={(to) => { if (to === 'event') { setFlash((n) => n + 1); setTimeout(() => { const card = document.querySelector('.event'); if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' }); else openNext(state.events.find((e) => ['bandits', 'raid'].includes(e.kind))?.id ?? null); }, 50); } else if (to === 'dash') { setView('dash'); document.querySelector('.stage')?.scrollIntoView({ behavior: 'smooth' }); } else go(to); }} />
      {game.notice && <div className="notice" onClick={game.dismissNotice}>{game.notice} <span className="x">✕</span></div>}

      <div className="desk">
        <div className="stage">
          <div className={`moments overlay ${flash ? 'flash' : ''}`} key={flash}>
            <TribulationCard state={state} run={run} />
            <Events state={state} run={run} hide={view === 'next' ? ['bandits', 'raid'] : []} />
          </div>
          {view !== 'next' && <NextStrip state={state} onOpen={() => openNext()} />}
          <div className="viewTabs">
            <button className={view === 'next' ? 'on' : ''} onClick={() => openNext()}>🎯 Next</button>
            <button className={view === 'sect' ? 'on' : ''} onClick={() => setView('sect')}>🏯 Sect</button>
            <button className={view === 'map' ? 'on' : ''} onClick={() => setView('map')}>🗺️ Map</button>
            <button className={view === 'dash' ? 'on' : ''} onClick={() => setView('dash')}>📊 Totals</button>
          </div>
          <div className={`viewWrap ${fit ? 'fit' : ''}`}>
            {view === 'next' ? (
              <div className="dashScroll"><NextEventPanel state={state} run={run} focus={focus} onFocus={setFocus} onRun={runDays} /></div>
            ) : view === 'sect' ? (
              <WorldView state={state} progress={game.dayProgress} selected={selected} onSelect={(id) => { select(id); }} onBuild={openBuild} onPatriarch={() => go('patriarch')} onGraves={() => go('memorial')} />
            ) : view === 'map' ? (
              <div className="dashScroll"><MapView state={state} run={run} onCalendar={openCalendar} /></div>
            ) : (
              <div className="dashScroll"><Dashboard state={state} /></div>
            )}
            {view === 'sect' && <button className="zoomBtn mobileOnly" onClick={() => setFit(!fit)}>{fit ? '🔍 Zoom in' : '🗺️ Whole map'}</button>}
            {(speed === 0 || !!state.reveals?.length || facing) && <div className="pausedTag">⏸ Paused</div>}
            {follow && <button className="followTag" onClick={() => setFollow(null)}>👁 Following {state.disciples.find((d) => d.id === follow)?.name} · ✕</button>}
          </div>
          <Feed state={state} />
        </div>
        <aside className="side">
          <nav className="tabs">
            {TABS.map((t) => (
              <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
                {t.label}{t.id === 'calendar' && upcoming ? ` (${upcoming})` : ''}
              </button>
            ))}
          </nav>
          <section className="panel">
            {tab === 'patriarch' && <PatriarchPanel state={state} run={run} />}
            {tab === 'memorial' && <MemorialPanel state={state} run={run} />}
            {tab === 'disciple' && <SelectedPanel state={state} run={run} id={selected} onSelect={select} />}
            {tab === 'disciples' && <DisciplesPanel state={state} run={run} onSelect={select} />}
            {tab === 'explore' && <ExplorePanel state={state} run={run} />}
            {tab === 'calendar' && <CalendarPanel state={state} run={run} />}
            {tab === 'stores' && <StoresPanel state={state} run={run} />}
            {tab === 'build' && <BuildPanel state={state} run={run} />}
            {tab === 'world' && <><WarCard state={state} run={run} /><WorldPanel state={state} run={run} /><Chronicle log={state.log} /></>}
          </section>
        </aside>
      </div>
      <TribulationScene state={state} run={run} />
      <BattleScene state={state} run={run} />
      {!state.battle && !state.tribulation?.live && <AscensionScene state={state} run={run} />}
      {facing && !game.report && <Reckoning state={state} run={run} />}
      {!state.battle && !state.tribulation?.live && state.skirmish && <SkirmishScene state={state} run={run} />}
      <ItemSheet state={state} run={run} id={sheet} onClose={() => setSheet(null)} onGo={(w) => { setTab(w); if (window.matchMedia('(max-width: 820px)').matches) setTimeout(() => document.querySelector('.side')?.scrollIntoView({ behavior: 'smooth' }), 50); }} />
      {state.haul && !state.reckonings?.length && !state.battle && !state.skirmish && !state.tribulation?.live && <HaulScene state={state} run={run} onNext={() => openNext()} />}
      {(asking || (!state.begun && !game.report && !inScene)) && <NewSect state={state} first={!state.begun} onKeep={() => { setAsking(false); if (!state.begun) run(keepSect, true); }}
        onStart={async (name) => { const ok = await game.startNew(name); if (ok) { setAsking(false); setSelected(null); openNext(); } return ok; }} />}
      {(!inScene || game.result?.ok === false) && <ResultCard result={game.result} onWatch={watch} onClose={game.dismissResult} />}
      {!inScene && <Toasts alerts={view === 'next' ? alerts.filter((x) => !onScreen.has(x.key.replace(/^(ev|cal-[aos])-|-last$/g, ''))) : alerts} onOpen={openAlert} onDismiss={dismiss} />}
      {openTale && <TaleModal tale={openTale} onClose={() => setTale(null)} />}
      {!inScene && !facing && !game.report && !sheet && !openTale && (
        <NewThing state={state} run={run} onSheet={setSheet} onGo={(w) => { if (w === 'calendar') return openNext(); setTab(w); setTimeout(() => document.querySelector('.side')?.scrollIntoView({ behavior: 'smooth' }), 50); }} />
      )}
      {game.report && <OfflineModal report={game.report} onClose={game.dismissReport} />}
    </div>
    </ItemSheetContext.Provider>
  );
}

function Feed({ state }: { state: GameState }) {
  const lines = state.log.slice(-5).reverse();
  return (
    <ul className="feed">
      {lines.map((e, i) => (
        <li key={`${e.day}-${state.log.length - i}`} className={`log-${e.tone}`}>
          <span className="muted small">{dateLabel(e.day)}</span> {e.text}
        </li>
      ))}
    </ul>
  );
}
