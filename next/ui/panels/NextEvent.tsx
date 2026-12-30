// The heart of the game on one screen: the next big event, who goes, how likely it is to go well, and
// every way left to improve it, with what each is worth. Then one button to let the days run.
import { useMemo, useState } from 'react';
import {
  ITEMS, chooseEvent, eventView, SECRET_REALMS, SECT_RANKS, TOURNAMENT_PRIZES, bigEvents, callToWalls, chosenFor, dateLabel, daysTo, eventBar, eventOdds, partiesOut, partyFor, partyPower, planRealm, power,
  preps, rankGoals, realmBar, realmDelay, sendToRealm, stonesValue, tourneyTeam, type BigEvent, type Disciple, type GameState, type Odds, type PartyOrder,
} from '../../sim';
import type { PanelProps } from '../common';
import { Portrait } from '../art/Portrait';
import { ItemLink } from '../ItemSheet';
import { ArmsButton, OrderPicker, PartyStatus } from '../Tales';
import { BondNote } from './Explore';

const pct = (n: number) => `${Math.round(n * 100)}%`;
const tone = (n: number) => (n >= 0.75 ? 'good' : n >= 0.45 ? 'mid' : 'bad');
const when = (s: GameState, e: BigEvent) => (s.day >= e.opens && e.kind === 'realm' ? `open now, seals in ${e.closes - s.day} days` : daysTo(s, e) === 0 ? 'today' : `in ${daysTo(s, e)} day${daysTo(s, e) === 1 ? '' : 's'}`);

const STEPS = ['See it coming', 'Prepare', 'Risk it', 'Share the spoils', 'Grow'];
export function LoopSteps({ at }: { at: number }) {
  return <ol className="loopSteps" aria-label="Where you are">{STEPS.map((t, i) => <li key={t} className={i === at ? 'on' : i < at ? 'done' : ''}>{t}</li>)}</ol>;
}

/** One line under the header, whatever screen is open: what is coming, when, and how it looks. */
export function NextStrip({ state, onOpen }: { state: GameState; onOpen: () => void }) {
  const view = useMemo(() => {
    const e = bigEvents(state).find((x) => x.kind !== 'auction');
    return e ? { e, o: eventOdds(state, e) } : null;
  }, [state]);
  const out = partiesOut(state)[0];
  if (!view && !out) return null;
  if (!view) return <button className="nextStrip" onClick={onOpen}><span>🚶 Your party is out, back in {out.daysLeft} days</span><b>See ›</b></button>;
  const { e, o } = view;
  const empty = e.kind === 'realm' && !partyFor(state, e).length;
  const blind = e.kind === 'attack' && !e.force;
  return (
    <button className={`nextStrip ${empty || blind ? 'bad' : tone(o.win)}`} onClick={onOpen}>
      <span className="nsName">{e.icon} {e.label}</span>
      <span className="nsWhen">{when(state, e)}</span>
      <b>{empty ? 'Choose who goes' : blind ? 'Strength unknown' : `${pct(o.win)} to win`} ›</b>
    </button>
  );
}

export function NextEventPanel({ state, run, focus, onFocus, onRun }: PanelProps & { focus: string | null; onFocus: (key: string | null) => void; onRun: (day: number) => void }) {
  const events = bigEvents(state);
  const e = events.find((x) => x.key === focus && x.kind !== 'auction') ?? events.find((x) => x.kind !== 'auction');
  const later = events.filter((x) => x !== e);
  const out = partiesOut(state);
  const goals = rankGoals(state);
  const rank = SECT_RANKS[(state.sectRank ?? 0) + 1];
  return (
    <div className="nextEvent">
      <LoopSteps at={out.length ? 2 : e ? 1 : 0} />
      {out.length > 0 && <div className="neOut">{out.map((p) => <PartyStatus key={p.id} state={state} p={p} />)}</div>}
      {e ? <Event key={e.key} state={state} run={run} e={e} onRun={onRun} /> : (
        <div className="neCard"><h3>Nothing in sight yet</h3><p className="small">Word of the next event will reach you soon. Good days to build, recruit and brew.</p>
          <button className="primary big" onClick={() => onRun(state.day + 10)}>▶ Let the days run</button></div>
      )}
      {later.length > 0 && (
        <div className="neCard">
          <h3>Also coming</h3>
          {later.map((x) => (
            <button key={x.key} className="neLater" disabled={x.kind === 'auction'} onClick={() => { onFocus(x.key); document.querySelector('.nextEvent')?.scrollIntoView({ block: 'start' }); }}>
              <span>{x.icon} {x.label}</span><span className="muted small">{when(state, x)}{x.kind === 'auction' ? ' · bid in the Village' : ' ›'}</span>
            </button>
          ))}
        </div>
      )}
      {rank && goals.length > 0 && (
        <div className="neCard small">
          <h3>🎌 The longer climb: {rank.label}</h3>
          {goals.filter((g) => !g.done).slice(0, 3).map((g) => <div key={g.text} className="neGoal"><span>{g.text}</span><b>{Math.min(g.have, g.need)}/{g.need}</b></div>)}
          {goals.every((g) => g.done) && <p className="good">Every goal is met. Call the trial at the Main Hall.</p>}
        </div>
      )}
    </div>
  );
}

function Event({ state, run, e, onRun }: PanelProps & { e: BigEvent; onRun: (day: number) => void }) {
  const odds = useMemo(() => eventOdds(state, e), [state, e.key]);
  const todo = useMemo(() => preps(state, e, odds), [state, e.key, odds]);
  const [order, setOrder] = useState<PartyOrder>('together');
  const party = partyFor(state, e);
  const open = e.kind === 'realm' && state.day >= e.opens;
  const plan = e.entry?.plan;
  const days = daysTo(state, e);
  const blind = e.kind === 'attack' && !e.force;
  const asks = state.events.find((x) => x.id === e.eventId);
  const way = asks && eventView(state, asks);
  const ready = party.filter((d) => !realmDelay(d));
  return (
    <div className="neCard neMain">
      <div className="neHead">
        <span className="neIcon">{e.icon}</span>
        <div><h2>{e.label}</h2><div className="small muted">{open ? when(state, e) : `${dateLabel(e.opens)}`}</div></div>
        {!open && <div className="neDays"><b>{days}</b><span>day{days === 1 ? '' : 's'}</span></div>}
      </div>
      <p className="small">{e.text}</p>
      <OddsBox e={e} odds={odds} party={party} blind={blind} />
      <Prize state={state} e={e} />

      <h3>{e.kind === 'attack' ? 'Who stands on the walls' : 'Who goes'} <span className="muted small">{e.max ? `${party.length} of ${e.max}` : ''}</span></h3>
      <People state={state} run={run} e={e} party={party} order={plan?.order ?? order} />
      {e.kind === 'realm' && (
        <>
          <BondNote members={party} />
          <OrderPicker value={plan?.order ?? order} onChange={(o) => { setOrder(o); if (party.length) run((s) => planRealm(s, e.key, party.map((d) => d.id), o), true); }} />
        </>
      )}

      <h3>What would help <span className="muted small">you have {Math.floor(stonesValue(state))} 💠</span></h3>
      {todo.length === 0 && <p className="small muted">{party.length || e.kind === 'attack' ? 'Nothing in reach would change the odds much now. Time in seclusion, new weapons and fresh recruits still will.' : 'Choose who goes first.'}</p>}
      <div className="preps">
        {todo.map((p) => (
          <button key={p.id} className={`prep ${p.first ? 'first' : ''}`} onClick={() => run(p.act)}>
            <span className="pIcon">{p.icon}</span>
            <span className="pText"><b>{p.label}</b><span className="small muted">{p.why}</span></span>
            <span className="pGain">
              {p.win - odds.win >= 0.005 ? <><span className="muted">{pct(odds.win)} →</span> <b className="good">{pct(p.win)}</b></>
                : p.hurt <= -0.01 ? <b className="good">wounds −{Math.round(-p.hurt * 100)}%</b> : p.more >= 0.5 ? <b className="good">+{Math.round(p.more)} strength</b> : <span className="muted">helps later</span>}
            </span>
          </button>
        ))}
      </div>

      {way && <><h3>Or settle it now</h3><div className="preps">{way.options.map((o, k) => (
        <button key={o.label} className="prep" disabled={!!o.disabled} onClick={() => run((s) => chooseEvent(s, e.eventId!, k))}><span className="pText"><b>{o.label}</b><span className="small muted">{o.disabled ?? o.hint}</span></span></button>
      ))}</div></>}

      {open ? (
        <button className="primary big" disabled={!ready.length} onClick={() => run((s) => sendToRealm(s, e.key, ready.map((d) => d.id), plan?.order ?? order))}>{e.icon} {ready.length ? `Send ${ready.length} in now` : 'Choose who goes first'}</button>
      ) : (
        <>
          <button className={`${e.kind === 'realm' && !party.length ? '' : 'primary'} big`} onClick={() => onRun(e.opens)}>▶ Let the days run until {e.kind === 'attack' ? 'they come' : 'the day'}</button>
          <p className="small muted center">{e.kind === 'realm' ? (party.length ? 'They leave by themselves on the day. ' : 'Nobody is chosen yet. ') : ''}The game stops if anything needs you.</p>
        </>
      )}
    </div>
  );
}

function OddsBox({ e, odds, party, blind }: { e: BigEvent; odds: Odds; party: Disciple[]; blind: boolean }) {
  if (blind) return <div className="oddsBox bad"><div className="oBig">?</div><div className="small">Nobody has counted them yet. Your walls and guards will stand at about {Math.round(odds.mine)} on the day. A scout or gate guard learns more, sooner.</div></div>;
  if (e.kind === 'realm' && !party.length) return <div className="oddsBox"><div className="oBig">–</div><div className="small">Danger {odds.theirs[0]}–{odds.theirs[1]}. Choose who goes to see their chances.</div></div>;
  return (
    <div className={`oddsBox ${tone(odds.win)}`}>
      <div className="oBig">{pct(odds.win)}</div>
      <div className="oText">
        <b>{e.kind === 'attack' ? 'to hold the walls' : e.kind === 'tournament' ? 'to take first place' : 'to succeed'}</b> <span className="muted small">on the day</span>
        <div className="oBar"><div style={{ width: pct(odds.win) }} /></div>
        <div className="small">
          Your strength {Math.round(odds.mine)} against {odds.theirs[0] === odds.theirs[1] ? `about ${Math.round(odds.theirs[0])}` : `${Math.round(odds.theirs[0])}–${Math.round(odds.theirs[1])}`}.
          {e.kind === 'attack' && ' If you answer their moves well.'}
          {e.kind === 'tournament' && ` A prize of some kind: ${pct(odds.best)}.`}
          {e.kind === 'realm' && <> Someone comes home wounded: {pct(odds.hurt)}.{odds.death >= 0.005 && <b className="bad"> Someone dies: {pct(odds.death)}.</b>}</>}
        </div>
      </div>
    </div>
  );
}

function Prize({ state, e }: { state: GameState; e: BigEvent }) {
  if (e.kind === 'realm') {
    const r = SECRET_REALMS[e.entry!.ref];
    const known = r.layer || (e.entry!.intel >= 2);
    return (
      <div className="small nePrize"><b>To win:</b> {r.loot.stones[0]}–{r.loot.stones[1]} {r.loot.grade}-grade stones and {r.loot.picks} of {known ? [...new Set(r.loot.items)].map((i) => <ItemLink key={i} id={i}>{ITEMS[i].icon} {ITEMS[i].label.replace(/^(Recipe|Plan|Pattern): /, '$1 ')}</ItemLink>) : <span className="muted">treasures nobody has seen. A scout could find out.</span>}</div>
    );
  }
  if (e.kind === 'tournament') return <div className="small nePrize"><b>First prize:</b> {TOURNAMENT_PRIZES[0].low} stones and {TOURNAMENT_PRIZES[0].renown} renown. Every sect in the valley will be watching.</div>;
  void state;
  return <div className="small nePrize"><b>If the walls break:</b> stones and herbs are carried off, buildings fall, and people may die.</div>;
}

/** Everyone who could go, as faces to tap. The choice is kept at once. */
function People({ state, run, e, party, order }: PanelProps & { e: BigEvent; party: Disciple[]; order: PartyOrder }) {
  const attack = e.kind === 'attack';
  const team = e.kind === 'tournament' && !party.length ? tourneyTeam(state, e.entry) : [];
  const bar = (d: Disciple) => (attack ? null : e.kind === 'realm' ? realmBar(d, e.entry!.ref) : null) ?? (party.includes(d) ? null : eventBar(state, d));
  const strength = (d: Disciple) => (attack ? power(state, d) : partyPower(state, [d], e.element));
  const all = [...state.disciples].sort((a, b) => Number(!!bar(a)) - Number(!!bar(b)) || strength(b) - strength(a));
  const toggle = (d: Disciple) => {
    if (attack) return run((s) => callToWalls(s, d.id));
    const ids = party.map((x) => x.id);
    return run((s) => planRealm(s, e.key, ids.includes(d.id) ? ids.filter((x) => x !== d.id) : [...chosenFor(s, e.entry!).map((x) => x.id), d.id], order), true);
  };
  return (
    <>
      {team.length > 0 && <p className="small muted">Nobody chosen: the strongest who are free would fight ({team.map((d) => d.name).join(', ')}).</p>}
      <ArmsButton state={state} run={run} />
      <div className="people">
        {all.map((d) => {
          const on = party.includes(d);
          const why = bar(d);
          const fixed = attack && on && !d.wasPost;
          const full = !on && !!e.max && party.length >= e.max;
          return (
            <button key={d.id} className={`person ${on ? 'on' : ''}`} disabled={!!why || full || fixed || (attack && !on && !!realmDelay(d))} aria-pressed={on} onClick={() => toggle(d)}>
              <Portrait d={d} size={46} />
              <span className="pName">{d.name}</span>
              <span className="small">⚔️ {Math.round(strength(d))}</span>
              <span className="small muted">{why ?? realmDelay(d) ?? (fixed ? 'on guard' : on ? '✓ chosen' : ITEMS[d.weapon ?? '']?.icon ?? 'no weapon')}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}
