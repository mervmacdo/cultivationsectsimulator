// What opens when a place is touched: who works there, what it does, and how to raise it.
import { createContext, useContext, useState } from 'react';
import {
  BUILDINGS, INFIRMARY, ITEMS, POSTS, aptitude, breakthroughReady, capacity, healRate, homeDefence, isAvailable, postForecast, realmIndex, realmLabel, recoveryDays, setPost, treatAll, unknownCraft, workBar,
  type BuildingId, type Disciple, type GameState, type PostId,
} from '../sim';
import { Portrait } from './art/Portrait';
import { activityText, type PanelProps } from './common';
import { IdleWorkshops } from './Workshops';
import { PLACES, signals, type PlaceId } from './places';
import { Beds, Rumours } from './Rumours';
import { ItemLink } from './ItemSheet';
import { Raise } from './panels/Build';
import { CalendarPanel } from './panels/Calendar';
import { DisciplesPanel, Hopefuls } from './panels/Disciples';
import { ExplorePanel } from './panels/Explore';
import { MemorialPanel } from './panels/Memorial';
import { PatriarchPanel } from './panels/Patriarch';
import { RankCard } from './panels/Rank';
import { LibraryFee, MarketPanel, Shelves, StoresPanel, Targets } from './panels/Stores';

/** Everything the sheet can show: a place, or something that has no place of its own. */
export type Panel = PlaceId | 'disciple' | 'events' | 'dash' | 'world' | 'places';
export const OpenPlace = createContext<(p: Panel) => void>(() => {});
const isBuilding = (p: PlaceId): p is BuildingId => p in BUILDINGS;

export function PlaceSheet({ state, run, place, onSelect }: PanelProps & { place: PlaceId; onSelect: (id: string) => void }) {
  const built = !isBuilding(place) || state.buildings[place] > 0;
  return (
    <div className="place">
      <p className="small placeText">{PLACES[place].text}</p>
      {isBuilding(place) && <Raise state={state} run={run} b={place} />}
      {/* At the gate those who wait come before those who guard. */}
      {place === 'gate' && <Hopefuls state={state} run={run} />}
      {place === 'market' && <Rumours state={state} run={run} />}
      {built && PLACES[place].posts.map((post) => <Crew key={post} state={state} run={run} post={post} onSelect={onSelect} />)}
      {built && <Inside state={state} run={run} place={place} onSelect={onSelect} />}
    </div>
  );
}

function Inside({ state, run, place, onSelect }: PanelProps & { place: PlaceId; onSelect: (id: string) => void }) {
  const open = useContext(OpenPlace);
  switch (place) {
    case 'hall':
      return (
        <>
          <div className="doors">
            <button onClick={() => open('patriarch')}>🧙 You</button>
            <button onClick={() => open('dash')}>📊 The sect in numbers</button>
            <button onClick={() => open('world')}>⚔️ Rivals & chronicle</button>
          </div>
          <RankCard state={state} run={run} />
        </>
      );
    case 'alchemy': return <Workshop state={state} run={run} posts={['alchemist']} kind="pill" title="Pills" />;
    case 'forge': return <Workshop state={state} run={run} posts={['smith']} kind="artifact" title="Swords and artifacts" />;
    case 'talismanRoom': return <Workshop state={state} run={run} posts={['talisman']} kind="talisman" title="Talismans and scrolls" />;
    case 'library': return <><Workshop state={state} run={run} posts={['scripture']} kind="manual" title="Books and manuals" /><LibraryFee state={state} run={run} /></>;
    case 'garden': return <><p className="small">In store: {state.items.herb ?? 0} 🌿 spirit herbs. The Alchemy Room turns them into pills.</p><Beds state={state} run={run} /></>;
    case 'infirmary': {
      const hurt = state.disciples.filter((d) => d.injuryDays > 0 && !d.partyId);
      return (
        <>
          <p className="small good">The wounded heal {Math.round(healRate(state) * 100) / 100}× as fast. A physician adds {Math.round(INFIRMARY.perHealer * 100)}%.</p>
          <h3>In the beds</h3>
          {hurt.length ? <Wounded state={state} run={run} onSelect={onSelect} /> : <p className="small muted">Nobody is hurt.</p>}
        </>
      );
    }
    case 'dorms':
      return (
        <>
          {state.buildings.infirmary < 1 && (
            <>
              {state.disciples.some((d) => d.injuryDays > 0 && !d.partyId) && <><h3>🤕 Wounded</h3><Wounded state={state} run={run} onSelect={onSelect} /></>}
              <Crew state={state} run={run} post="healer" onSelect={onSelect} />
              <p className="small">There is no Infirmary, so the wounded lie here and a physician works at half strength. <button className="small" onClick={() => open('infirmary')}>🏥 Build the Infirmary</button></p>
            </>
          )}
          <h3>Who lives here <span className="muted small">{state.disciples.length} of {capacity(state)} places</span></h3>
          <Faces list={state.disciples} note={(d) => activityText(d, state)} onSelect={onSelect} />
        </>
      );
    case 'array': {
      const ready = state.disciples.filter((d) => !d.partyId && breakthroughReady(state, d));
      return (
        <>
          <h3>Ready to break through</h3>
          {ready.length ? <Faces list={ready} note={() => '⚡ ready'} onSelect={onSelect} /> : <p className="small muted">Nobody yet. Those at the peak of their realm come here to face the lightning.</p>}
        </>
      );
    }
    case 'wall': return <p className="small">Your sect would stand at about <b>🛡️ {Math.round(homeDefence(state))}</b> today.</p>;
    case 'gate': return <>{state.buildings.wall < 1 && <><h3>🧱 {BUILDINGS.wall.label}</h3><p className="small">{BUILDINGS.wall.text}</p></>}<Raise state={state} run={run} b="wall" /></>;
    case 'store': return <StoresPanel state={state} run={run} />;
    case 'yard': return <DisciplesPanel state={state} run={run} onSelect={onSelect} />;
    case 'woods': return <ExplorePanel state={state} run={run} />;
    case 'village': return <CalendarPanel state={state} run={run} />;
    case 'market': return <><h3>🏮 Goods</h3><MarketPanel state={state} run={run} /></>;
    case 'hill': return <MemorialPanel state={state} run={run} />;
    case 'patriarch': return <PatriarchPanel state={state} run={run} />;
    default: return null;
  }
}

function Workshop({ state, run, posts, kind, title }: PanelProps & { posts: PostId[]; kind: 'pill' | 'artifact' | 'talisman' | 'manual'; title: string }) {
  const makes = Object.keys(ITEMS).some((id) => ITEMS[id].makes && (state.items[id] ?? 0) > 0);
  return (
    <>
      {makes && <><h3>What to make</h3><Targets state={state} run={run} posts={posts} /></>}
      <Unknown state={state} posts={posts} />
      <h3>{title}</h3>
      <Shelves state={state} run={run} only={kind} />
    </>
  );
}

/** What they could learn to make, and what stands in the way. */
function Unknown({ state, posts }: { state: GameState; posts: PostId[] }) {
  const open = useContext(OpenPlace);
  const list = posts.flatMap((p) => unknownCraft(state, p));
  if (!list.length) return null;
  return (
    <>
      <h3>Not known yet</h3>
      <p className="small muted">Craftsmen work out a new recipe by themselves once all its ingredients are in store. Or find it: <button className="small" onClick={() => open('market')}>🗣️ buy a rumour</button></p>
      <div className="targets">
        {list.map((x) => (
          <div key={x.id} className="targetRow unknownRow small">
            <span><ItemLink id={ITEMS[x.id].makes!} /> <span className="muted">{ITEMS[ITEMS[x.id].makes!].text}</span><span className={`craftWhy ${x.busy ? 'good' : 'muted'}`}>{x.text}</span></span>
          </div>
        ))}
      </div>
    </>
  );
}

/** The wounded, and one tap to give each of them a pill. */
function Wounded({ state, run, onSelect }: PanelProps & { onSelect: (id: string) => void }) {
  const hurt = state.disciples.filter((d) => d.injuryDays > 0 && !d.partyId);
  const pills = (state.items.healPill ?? 0) + (state.items.serpentElixir ?? 0);
  const need = hurt.filter((d) => d.injuryDays >= 2).length;
  return (
    <>
      <Faces list={hurt} note={(d) => `${recoveryDays(state, d)} days`} onSelect={onSelect} />
      <button className="primary" disabled={!pills || !need} onClick={() => run((s) => treatAll(s))}>
        🩹 {!need ? 'Nearly healed, no pill needed' : !pills ? 'No healing pills in the stores' : `Give ${need > 1 ? 'each of them' : 'them'} a pill · ${pills} in store`}
      </button>
    </>
  );
}

function Faces({ list, note, onSelect }: { list: Disciple[]; note: (d: Disciple) => string; onSelect: (id: string) => void }) {
  return (
    <div className="people">
      {list.map((d) => (
        <button key={d.id} className="person" onClick={() => onSelect(d.id)}>
          <Portrait d={d} size={42} /><span className="pName">{d.name}</span><span className="small muted">{note(d)}</span>
        </button>
      ))}
    </div>
  );
}

/** Who works at an order, what they bring, and one tap to add or free someone. */
function Crew({ state, run, post, onSelect }: PanelProps & { post: PostId; onSelect: (id: string) => void }) {
  const [adding, setAdding] = useState(false);
  const info = POSTS[post];
  const crew = state.disciples.filter((d) => d.post === post);
  // Craftsmen and gardeners are not pulled off their work to hunt or take jobs.
  const busy = (d: Disciple) => (post === 'hunter' || post === 'mission' ? workBar(state, d) : null);
  const free = state.disciples
    .filter((d) => d.post !== post && isAvailable(d) && !d.hallElder && (!info.minRealm || realmIndex(d.realm) >= realmIndex(info.minRealm)))
    .sort((a, b) => Number(!!busy(a)) - Number(!!busy(b)) || aptitude(b, post) - aptitude(a, post));
  return (
    <div className="crew">
      <h3>{info.icon} {info.label} <span className="muted small">{crew.length || 'nobody'}</span></h3>
      <div className="crewRow">
        {crew.map((d) => (
          <div key={d.id} className="mate">
            <button className="person on" onClick={() => onSelect(d.id)}><Portrait d={d} size={42} /><span className="pName">{d.name}</span><span className="small muted">{d.partyId ? 'away' : d.injuryDays > 0 ? 'wounded' : postForecast(state, d, post).short}</span></button>
            {!d.partyId && <button className="free" aria-label={`Free ${d.name} from this order`} onClick={() => run((s) => setPost(s, d.id, 'none'))}>✕</button>}
          </div>
        ))}
        <button className={`person add ${crew.length ? '' : 'primary'}`} aria-expanded={adding} disabled={!free.length} onClick={() => setAdding(!adding)}><span className="plus">{adding ? '−' : '＋'}</span><span className="small">{free.length ? (adding ? 'Close' : 'Add') : 'Nobody free'}</span></button>
      </div>
      {adding && (
        <div className="preps">
          {free.map((d, i) => (
            <button key={d.id} className={`prep ${i || busy(d) ? '' : 'first'}`} disabled={!!busy(d)} onClick={() => { if (run((s) => setPost(s, d.id, post))) setAdding(false); }}>
              <Portrait d={d} size={32} />
              <span className="pText"><b>{d.name}{info.suits.includes(d.talent) ? ' ★' : ''}</b><span className="small muted">{busy(d) ?? `now ${POSTS[d.post].label.toLowerCase()}`} · {realmLabel(d)}</span></span>
              <span className="pGain">{postForecast(state, d, post).short}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const ORDER: PlaceId[] = ['rift', 'hall', 'yard', 'gate', 'alchemy', 'garden', 'forge', 'library', 'talismanRoom', 'infirmary', 'array', 'dorms', 'store', 'woods', 'village', 'market', 'tower', 'patriarch', 'hill'];

/** The whole sect as a list, for when you know where you are going. */
export function PlacesList({ state, run }: PanelProps) {
  const open = useContext(OpenPlace);
  const marks = signals(state);
  return (
    <>
      <IdleWorkshops state={state} run={run} />
      <div className="placeGrid">
        {ORDER.map((id) => {
          const m = marks.find((x) => x.place === id);
          const none = isBuilding(id) && state.buildings[id] < 1;
          return (
            <button key={id} className={none ? 'unbuilt' : ''} onClick={() => open(id)}>
              <span className="gIcon">{PLACES[id].icon}</span>
              <span><b>{PLACES[id].label}</b><span className="small muted">{isBuilding(id) ? (none ? 'not built' : `level ${state.buildings[id]}`) : ''}{m ? `${isBuilding(id) ? ' · ' : ''}${m.icon} ${m.say}` : ''}</span></span>
            </button>
          );
        })}
      </div>
    </>
  );
}

export function sheetTitle(state: GameState, p: Panel, who: string | null): string {
  if (p === 'disciple') { const d = state.disciples.find((x) => x.id === who); return d ? d.name : `🧘 Disciples · ${state.disciples.length}`; }
  if (p === 'events') return '❗ Your decision';
  if (p === 'dash') return '📊 The sect in numbers';
  if (p === 'world') return '⚔️ Rivals and chronicle';
  if (p === 'places') return '🏯 All places';
  const lvl = isBuilding(p) && state.buildings[p] ? ` · level ${state.buildings[p]}` : '';
  return `${PLACES[p].icon} ${PLACES[p].label}${lvl}`;
}
