import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { bigEvents, GAME_TITLE, SECT_RANKS, dateLabel, rankGoals, keepSect, nextBig, renameSect, setPost, type PostId, type Speed } from '../sim';
import { boot, useGame, type Boot } from './useGame';
import { useFrame } from './frame';
import { WorldView, placeSpot } from './art/World';
import type { CameraHandle } from './art/Camera';
import { SelectedPanel } from './panels/Selected';
import { Dashboard } from './panels/Dashboard';
import { MapView } from './art/RegionMap';
import { Toasts, useAlerts, type Alert } from './Alerts';
import { ResultCard } from './ResultCard';
import { ItemSheet, ItemSheetContext } from './ItemSheet';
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
import { PLACES } from './places';
import { OpenPlace, PlaceSheet, PlacesList, sheetTitle, type Panel } from './Sheet';

const SPEEDS: { value: Speed; label: string; say: string }[] = [
  { value: 0, label: '⏸', say: 'Pause' }, { value: 1, label: '1x', say: 'Normal speed' }, { value: 2, label: '2x', say: 'Double speed' }, { value: 5, label: '5x', say: 'Fast' },
];
const MOVED = 'sect-next-moved';
const TURNED = 'sect-next-turned';
const told = (k: string) => { try { return !!localStorage.getItem(k); } catch { return false; } };
const tell = (k: string) => { try { localStorage.setItem(k, '1'); } catch { /* shown again next time */ } };

export function App() {
  const [initial, setInitial] = useState<Boot | null>(null);
  const frame = useFrame();
  const [asked, setAsked] = useState(() => told(TURNED));
  useEffect(() => { boot().then(setInitial); }, []);
  return (
    <>
      <div className={`frame ${frame.turned ? 'turned' : ''}`}>
        {initial ? <Game initial={initial} frame={frame} /> : <div className="loading">Opening the sect gates…</div>}
      </div>
      {frame.turned && !asked && (
        <div className="turnAsk" role="dialog" aria-label="Turn your phone">
          <div className="phone" aria-hidden="true"><i /></div>
          <h2>Turn your phone on its side</h2>
          <p>The top of the phone goes to the left. It works with rotation lock on too.</p>
          <button className="primary big" onClick={() => { tell(TURNED); setAsked(true); }}>Ready</button>
          <button className="big" onClick={() => { tell(TURNED); setAsked(true); frame.setUpright(true); }}>Play upright instead</button>
        </div>
      )}
    </>
  );
}

function Game({ initial, frame }: { initial: Boot; frame: ReturnType<typeof useFrame> }) {
  const game = useGame(initial);
  const { state, speed, setSpeed, run } = game;
  const cam = useRef<CameraHandle>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [back, setBack] = useState<Panel[]>([]);
  const [map, setMap] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [follow, setFollow] = useState<string | null>(null);
  const [autoPause, setAutoPause] = useState(() => localStorage.getItem('sect-next-autopause') !== 'off');
  const [focus, setFocus] = useState<string | null>(null);
  const [runTo, setRunTo] = useState<{ day: number; known: string[] } | null>(null);
  const [asking, setAsking] = useState(false);
  const [tale, setTale] = useState<string | null>(null);
  const [moved, setMoved] = useState(() => told(MOVED));
  const stateRef = useRef(state);
  stateRef.current = state;
  const panelRef = useRef(panel);
  panelRef.current = panel;

  /** Opens anything the game can show. A place is also looked at. */
  const open = useCallback((p: Panel) => {
    if (p === 'tower') { setMap(true); setPanel(null); setBack([]); return; }
    setMap(false);
    const was = panelRef.current;
    setBack((b) => (was && was !== p ? [...b.filter((x) => x !== p), was].slice(-5) : was ? b : []));
    setPanel(p);
    if (p in PLACES) { setFollow(null); setSelected(null); requestAnimationFrame(() => { const at = placeSpot(stateRef.current, p as keyof typeof PLACES); cam.current?.fly(at.x * 16, at.y * 16 - 14); }); }
  }, []);
  const close = useCallback(() => { setPanel(null); setBack([]); setSelected(null); setFollow(null); }, []);
  const goBack = () => { const p = back[back.length - 1]; setBack(back.slice(0, -1)); setPanel(p ?? null); if (p !== 'disciple') setFollow(null); };
  const select = useCallback((id: string | null) => {
    setSelected(id);
    setFollow(id);
    if (id) open('disciple'); else close();
  }, [open, close]);
  const openNext = (key: string | null = null) => { setFocus(key); open('rift'); };

  // The sheet covers part of the view: the camera centres on what is left.
  const sheetEl = useRef<HTMLElement>(null);
  const [inset, setInset] = useState({ x: 0, y: 0 });
  useLayoutEffect(() => {
    const el = sheetEl.current;
    const side = !!el && el.parentElement!.clientWidth > el.parentElement!.clientHeight;
    setInset(!el ? { x: 0, y: 0 } : side ? { x: el.offsetWidth, y: 0 } : { x: 0, y: el.offsetHeight });
  }, [panel, selected, frame.turned]);

  /** Let the days run fast until the event, and stop for anything that needs the player. */
  const runDays = (day: number) => { setRunTo({ day, known: state.events.map((e) => e.id) }); setSpeed(5); close(); };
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
  const openAlert = (a: Alert) => {
    switch (a.target) {
      case 'post': return giveOrder(a.ref!);
      case 'build': return open(a.ref as Panel);
      case 'tale': return setTale(a.ref ?? null);
      case 'gate': return open('gate');
      case 'rank': return open('hall');
      case 'world': return open('world');
      case 'calendar': return a.ref ? openNext(a.ref) : open('village');
      case 'disciple': return select(a.ref ?? null);
      default: return open('events');
    }
  };
  // A new decision comes to the player: its sheet opens unless they are busy with another.
  const waiting = state.events.filter((e) => !['bandits', 'raid'].includes(e.kind));
  const preparing = !!state.tribulation && !state.tribulation.live;
  const known = useRef(new Set(state.events.map((e) => e.id)));
  useEffect(() => {
    const fresh = waiting.filter((e) => !known.current.has(e.id));
    fresh.forEach((e) => known.current.add(e.id));
    if (fresh.length && !panelRef.current && !map) open('events');
    if (panelRef.current === 'events' && !waiting.length && !preparing) close();
  });
  useEffect(() => { if (follow && !state.disciples.some((d) => d.id === follow && !d.partyId)) setFollow(null); }, [follow, state]);
  /** "Watch": close everything and go to the disciple, so the order can be seen happening. */
  const watch = (id: string) => { setMap(false); setPanel(null); setBack([]); setSelected(id); setFollow(id); };
  const onTouch = useCallback(() => { setFollow(null); setMoved(true); tell(MOVED); }, []);
  const [sheet, setSheet] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  // A tribulation or battle fills the screen: only refusals may show over it.
  const inScene = !!state.tribulation?.live || !!state.battle || !!state.skirmish || !!state.patriarch.trib || (!!state.haul && !state.reckonings?.length);
  const tip = !moved && !inScene && state.begun && !asking;
  /** What the Next event screen already shows needs no message on top of it. */
  const onScreen = new Set(bigEvents(state).flatMap((e) => [e.key, e.eventId]));
  const facing = !inScene && !!state.reckonings?.length;
  const st = state.stones;
  const rank = state.sectRank ?? 0;
  const goals = rankGoals(state);
  const last = state.log[state.log.length - 1];
  const skip = useMemo(() => nextBig(state), [state]);
  const paused = speed === 0 || !!state.reveals?.length || facing;

  return (
    <ItemSheetContext.Provider value={setSheet}>
    <OpenPlace.Provider value={open}>
    <div className={`app ${alerts.length ? 'hasToast' : ''} ${state.war ? 'atWar' : ''} ${game.result ? 'hasResult' : ''} ${panel ? 'hasSheet' : ''} ${paused ? 'isPaused' : ''}`}>
      <WorldView state={state} progress={game.dayProgress} selected={selected} onSelect={select} onOpen={open} cam={cam} inset={inset} follow={follow} onTouch={onTouch} />

      <div className="hud topLeft">
        <button className="plate" onClick={() => open('hall')} title={`${GAME_TITLE}: tap to see how your sect can rise`}>
          <span className="seal">宗</span>
          <span className="plateText">
            <b>{state.sectName}</b>
            <span className="small">{dateLabel(state.day)} · {SECT_RANKS[rank].label}{state.trial ? ' ⚔️' : goals.length && goals.every((g) => g.done) ? ' ❗' : ''}</span>
            <span className="dayBar"><i style={{ width: `${game.dayProgress * 100}%` }} /></span>
          </span>
        </button>
        <NextStrip state={state} onOpen={() => openNext()} />
        <div className="calls">
        {(waiting.length > 0 || preparing) && panel !== 'events' && (
          <button className="decide" aria-label={preparing ? 'A tribulation waits' : `${waiting.length} decisions`} onClick={() => open('events')}>❗ {preparing ? 'A tribulation waits' : <>{waiting.length}<span className="word"> decision{waiting.length > 1 ? 's' : ''}</span></>}</button>
        )}
        <DangerStrip state={state} skip={skip} onGo={(to) => (to === 'event' ? openNext(state.events.find((e) => ['bandits', 'raid'].includes(e.kind))?.id ?? null) : to === 'calendar' ? openNext() : open(to))} />
        </div>
      </div>

      <div className="hud topRight">
        <button className="resources" aria-label="The sect in numbers" onClick={() => open('dash')}>
          <span title="Low-grade spirit stones">💠 {st.low}</span>
          {st.mid > 0 && <span title="Mid-grade spirit stones">🔷 {st.mid}</span>}
          {st.high > 0 && <span title="High-grade spirit stones">💎 {st.high}</span>}
          <span title="Renown">📜 {state.renown}</span>
        </button>
        <div className="speeds">
          {SPEEDS.map((x) => <button key={x.value} aria-label={x.say} aria-pressed={speed === x.value} className={speed === x.value ? 'on' : ''} onClick={() => setSpeed(x.value)}>{x.label}</button>)}
        </div>
        <details className="menu">
          <summary aria-label="Menu">☰</summary>
          <div className="menuBody">
            <label className="small"><input type="checkbox" checked={autoPause} onChange={(e) => { setAutoPause(e.target.checked); localStorage.setItem('sect-next-autopause', e.target.checked ? 'on' : 'off'); }} /> Pause on alerts</label>
            {frame.narrow && <button onClick={() => frame.setUpright(!frame.upright)}>{frame.upright ? '🔄 Play sideways' : '📱 Play upright'}</button>}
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

      <div className="hud bottomLeft">
        <button className="round" onClick={() => (panel === 'places' ? close() : open('places'))}><span>🏯</span>Places</button>
        <button className="round" onClick={() => { if (panel === 'disciple' && !selected) return close(); setSelected(null); setFollow(null); open('disciple'); }}><span>🧘</span>Disciples</button>
      </div>
      <div className="hud bottomRight">
        <button className="round" onClick={() => cam.current?.whole()}><span>🔍</span>Zoom</button>
        <button className="round" onClick={() => open('tower')}><span>🗺️</span>Map</button>
      </div>
      {last && !tip && <button className={`ticker log-${last.tone}`} onClick={() => open('world')} key={state.log.length + last.text}>{last.text}</button>}
      {follow && <button className="followTag" onClick={() => setFollow(null)}>👁 {state.disciples.find((d) => d.id === follow)?.name} · ✕</button>}
      {speed === 0 && !panel && !inScene && <button className="pausedTag" onClick={() => setSpeed(1)}>⏸ Paused<span className="word"> · tap to go on</span></button>}
      {tip && <div className="moveHint">👆 Drag to look around · pinch to zoom · tap any building or person</div>}
      {game.notice && <div className="notice" onClick={game.dismissNotice}>{game.notice} <span className="x">✕</span></div>}

      {panel && (
        <aside className="sheet" ref={sheetEl} aria-label={sheetTitle(state, panel, selected)}>
          <header>
            {(back.length > 0 || (panel === 'disciple' && selected)) && <button aria-label="Back" onClick={() => { if (panel === 'disciple' && selected && !back.length) { setSelected(null); setFollow(null); } else goBack(); }}>‹</button>}
            <h2>{sheetTitle(state, panel, selected)}</h2>
            <button aria-label="Close" onClick={close}>✕</button>
          </header>
          <div className="sheetBody" key={panel + (selected ?? '')}>
            {panel === 'events' ? <><TribulationCard state={state} run={run} /><Events state={state} run={run} /></>
              : panel === 'disciple' ? <SelectedPanel state={state} run={run} id={selected} onSelect={select} />
              : panel === 'dash' ? <Dashboard state={state} />
              : panel === 'world' ? <><WarCard state={state} run={run} /><WorldPanel state={state} run={run} /><Chronicle log={state.log} /></>
              : panel === 'places' ? <PlacesList state={state} run={run} />
              : panel === 'rift' ? <NextEventPanel state={state} run={run} focus={focus} onFocus={setFocus} onRun={runDays} />
              : <PlaceSheet key={panel} state={state} run={run} place={panel} onSelect={select} />}
          </div>
        </aside>
      )}
      {map && <MapView state={state} run={run} onCalendar={() => open('village')} onRivals={() => open('world')} onClose={() => setMap(false)} />}
      <TribulationScene state={state} run={run} />
      <BattleScene state={state} run={run} />
      {!state.battle && !state.tribulation?.live && <AscensionScene state={state} run={run} />}
      {facing && !game.report && <Reckoning state={state} run={run} />}
      {!state.battle && !state.tribulation?.live && state.skirmish && <SkirmishScene state={state} run={run} />}
      <ItemSheet state={state} run={run} id={sheet} onClose={() => setSheet(null)} onGo={(w) => open(w === 'stores' ? 'market' : 'village')} />
      {state.haul && !state.reckonings?.length && !state.battle && !state.skirmish && !state.tribulation?.live && <HaulScene state={state} run={run} onNext={() => openNext()} />}
      {(asking || (!state.begun && !game.report && !inScene)) && <NewSect state={state} first={!state.begun} onKeep={() => { setAsking(false); if (!state.begun) run(keepSect, true); }}
        onStart={async (name) => { const ok = await game.startNew(name); if (ok) { setAsking(false); close(); openNext(); } return ok; }} />}
      {(!inScene || game.result?.ok === false) && <ResultCard result={game.result} onWatch={watch} onClose={game.dismissResult} />}
      {!inScene && <Toasts alerts={panel === 'rift' ? alerts.filter((x) => !onScreen.has(x.key.replace(/^(ev|cal-[aos])-|-last$/g, ''))) : alerts} onOpen={openAlert} onDismiss={dismiss} />}
      {openTale && <TaleModal tale={openTale} onClose={() => setTale(null)} />}
      {!inScene && !facing && !game.report && !sheet && !openTale && (
        <NewThing state={state} run={run} onSheet={setSheet} onGo={(w) => (w === 'calendar' ? openNext() : open('woods'))} />
      )}
      {game.report && <OfflineModal report={game.report} onClose={game.dismissReport} />}
    </div>
    </OpenPlace.Provider>
    </ItemSheetContext.Provider>
  );
}

