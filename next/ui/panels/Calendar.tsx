import { useState } from 'react';
import {
  ITEMS, OUTCOMES, defence, tideForce, POSTS, REALMS, SECRET_REALMS, dateLabel, isAvailable, partyPower, power, sendToJob,
  chosenFor, eventBar, workBar, planRealm, realmBar, realmDelay, sendToRealm, setBid, type CalendarEntry, type Disciple, type GameState, type PartyOrder,
} from '../../sim';
import { type PanelProps } from '../common';
import { ArmsButton, OnTheRoad, OrderPicker } from '../Tales';
import { BondNote } from './Explore';

function likely(ratio: number) {
  return OUTCOMES.find((o) => ratio >= o.min)!.label;
}

interface Pick { ids: string[]; order: PartyOrder }

/** The list of disciples to tick. Whoever uses it keeps the choice. */
function PartyPicker({ state, max, bar, pick, onChange }: {
  state: GameState; max: number; bar: (d: Disciple) => string | null; pick: Pick; onChange: (p: Pick) => void;
}) {
  const party = state.disciples.filter((d) => pick.ids.includes(d.id));
  const pool = [...state.disciples].sort((a, b) => Number(!!bar(a)) - Number(!!bar(b)) || power(state, b) - power(state, a));
  return (
    <div className="picker">
      <div className="pickList">
        {pool.map((d) => {
          const why = bar(d);
          const on = pick.ids.includes(d.id);
          const note = why ?? realmDelay(d);
          return (
            <label key={d.id} className={`pick ${on ? 'on' : ''} ${why ? 'off' : ''}`}>
              <input type="checkbox" checked={on} disabled={!on && (!!why || party.length >= max)}
                onChange={() => onChange({ ...pick, ids: on ? party.filter((x) => x !== d).map((x) => x.id) : [...party.map((x) => x.id), d.id] })} />
              <span><strong>{d.name}</strong> <span className="muted small">{REALMS[d.realm].label} {d.layer}{d.traits.includes('brave') ? ' · brave' : ''}{note ? ` · ${note}` : ''}</span></span>
              <span className="muted small">⚔️ {Math.round(power(state, d))}</span>
            </label>
          );
        })}
      </div>
      <BondNote members={party} />
      <OrderPicker value={pick.order} onChange={(order) => onChange({ ...pick, order })} />
    </div>
  );
}

/** Choosing who enters a realm. Every tick is kept at once, so leaving the screen loses nothing. */
function RealmParty({ state, run, c }: { state: GameState; run: PanelProps['run']; c: CalendarEntry }) {
  const [open, setOpen] = useState(false);
  const [order, setOrder] = useState<PartyOrder>('together');
  const r = SECRET_REALMS[c.ref];
  const chosen = chosenFor(state, c);
  const isOpen = state.day >= c.opens;
  const pick: Pick = { ids: chosen.map((d) => d.id), order: c.plan?.order ?? order };
  const names = chosen.map((d) => d.name).join(', ');
  // Those who can't leave today stay behind; the rest can still be sent.
  const ready = chosen.filter((d) => !realmBar(d, c.ref) && !realmDelay(d));
  const late = chosen.filter((d) => !ready.includes(d));
  return (
    <div className="realmParty">
      {chosen.length > 0 && (
        <div className="saved small">
          <b>✓ Party saved: {names}</b> · power {Math.round(partyPower(state, chosen, r.element))}
          <div>{isOpen ? (c.plan?.hold ? 'Send them now. If you forget, they leave by themselves on the last day.' : 'They leave as soon as one of them is able.') : `They leave by themselves on ${dateLabel(c.opens)}, the day it opens. Nothing more to do.`}</div>
          {late.length > 0 && <div className="bad">{late.map((d) => `${d.name}: ${realmBar(d, c.ref) ?? realmDelay(d)}`).join('. ')}. Anyone not able to leave {isOpen ? 'today' : 'that day'} stays behind.</div>}
        </div>
      )}
      {open && <ArmsButton state={state} run={run} />}
      {open && (
        <PartyPicker state={state} max={r.party} bar={(d) => realmBar(d, c.ref) ?? (chosen.includes(d) ? null : eventBar(state, d))} pick={pick}
          onChange={(p) => { setOrder(p.order); run((s) => planRealm(s, c.id, p.ids, p.order), true); }} />
      )}
      <div className="row">
        {isOpen && chosen.length > 0 && (
          <button className="primary" disabled={!ready.length} onClick={() => run((s) => sendToRealm(s, c.id, ready.map((d) => d.id), pick.order))}>
            🌀 Send {ready.length || 'them'} in now
          </button>
        )}
        <button className={chosen.length || open ? '' : 'primary'} onClick={() => setOpen(!open)}>{open ? 'Done' : chosen.length ? 'Change party' : 'Choose a party'}</button>
      </div>
    </div>
  );
}

function JobParty({ state, run, id, onSent }: { state: GameState; run: PanelProps['run']; id: string; onSent: () => void }) {
  const [pick, setPick] = useState<Pick>({ ids: [], order: 'together' });
  const party = state.disciples.filter((d) => pick.ids.includes(d.id));
  const bar = (d: Disciple) => realmDelay(d) ?? (POSTS[d.post].staysHome ? `stays home as ${POSTS[d.post].label.toLowerCase()}` : d.hallElder ? 'stays home as an elder' : workBar(state, d));
  return (
    <>
      <PartyPicker state={state} max={4} bar={bar} pick={pick} onChange={setPick} />
      <button className="primary" disabled={!party.length} onClick={() => run((s) => sendToJob(s, id, pick.ids, pick.order)) && onSent()}>
        Take the job {party.length ? `· power ${Math.round(partyPower(state, party))}` : ''}
      </button>
    </>
  );
}

export function CalendarPanel({ state, run }: PanelProps) {
  const [open, setOpen] = useState<string | null>(null);
  const realms = state.calendar.filter((c) => c.kind === 'realm');
  const auction = state.calendar.find((c) => c.kind === 'auction');
  const tourney = state.calendar.find((c) => c.kind === 'tournament');
  const steward = state.disciples.some((d) => d.post === 'steward' && isAvailable(d));

  return (
    <div>
      <OnTheRoad state={state} />
      <h3>Secret realms</h3>
      <div className="cards">
        {realms.map((c) => {
          const r = SECRET_REALMS[c.ref];
          const known = state.day >= c.announce;
          const going = state.parties.find((p) => p.kind === 'realm' && p.target === c.ref);
          const days = c.opens - state.day;
          return (
            <div key={c.id} className={`card realm ${known ? 'known' : ''}`}>
              <h4>🌀 {known ? r.label : 'An unknown realm stirs'}</h4>
              <div className="small">
                {known ? (days > 0 ? `Opens in ${days} days` : `Open now, seals in ${c.closes - state.day} days`) : `Rumours expected around ${dateLabel(c.announce)}`}
                {r.every ? ` · returns every ${r.every / 360} year${r.every > 360 ? 's' : ''}` : ' · once only'}
              </div>
              {known && (
                <>
                  <p className="small">{r.text}</p>
                  <ul className="small intel">
                    <li>Entry: {r.maxRealm === 'qi' ? 'Qi Condensation only' : 'Foundation and below'} · party of up to {r.party} · {r.days} days inside</li>
                    <li>Element: {r.element}</li>
                    <li>Danger: {c.intel >= 1 ? `${r.danger[0]}–${r.danger[1]}` : 'unknown (a scout can find out)'}</li>
                    <li>Rumoured treasure: {c.intel >= 2 ? r.loot.items.map((i) => ITEMS[i].label).join(', ') : c.intel >= 1 ? `${r.loot.grade}-grade spirit stones and more` : 'unknown'}</li>
                  </ul>
                  {going ? (
                    <div className="small good">Your party is inside, back in {going.daysLeft} days: {going.memberIds.map((id) => state.disciples.find((d) => d.id === id)?.name).join(', ')}</div>
                  ) : c.went ? (
                    <div className="small muted">Your party has already been inside this time.</div>
                  ) : (
                    <RealmParty state={state} run={run} c={c} />
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>

      <h3>Jobs board</h3>
      <p className="muted small">Requests from villages and towns. New ones each month.</p>
      <div className="cards">
        {state.jobs.map((j) => (
          <div key={j.id} className="card">
            <h4>{j.title}</h4>
            <div className="small">Danger {j.danger} · {j.days} days · reward {j.reward.low} 💠{j.extra ? ` + ${j.extra.qty} ${ITEMS[j.extra.item].label}` : ''}</div>
            {open === j.id ? (
              <JobParty state={state} run={run} id={j.id} onSent={() => setOpen(null)} />
            ) : (
              <button onClick={() => setOpen(j.id)}>Choose a party</button>
            )}
          </div>
        ))}
      </div>
      <details className="small muted">
        <summary>How missions go</summary>
        <p>Party power against danger, ±20%: {OUTCOMES.map((o) => `${o.label} at ${o.min}x`).join(', ')}. Talismans cut injuries; Cloud Step saves a life.</p>
        <p>Likely outcome for a power-100 party on a danger-80 job: {likely(100 / 80)}.</p>
      </details>

      <TideCard state={state} />
      <h3>Auction</h3>
      {auction && state.day >= auction.announce && state.auction.length ? (
        <div>
          <p className="small">Jade Lake Auction in {auction.opens - state.day} days. {steward ? 'Your steward will bid up to your limit.' : <span className="bad">Appoint a steward or you can't bid.</span>}</p>
          <div className="cards">
            {state.auction.map((l, i) => (
              <div key={l.item} className="card">
                <h4>{ITEMS[l.item].icon} {ITEMS[l.item].label}</h4>
                <div className="small">{ITEMS[l.item].text} Reserve {l.reserve}.</div>
                <div className="seg">
                  {[0, 1, 1.5, 2, 3].map((m) => {
                    const v = Math.round(l.reserve * m);
                    return <button key={m} className={l.bid === v ? 'on' : ''} onClick={() => run((s) => setBid(s, i, v))}>{v ? `≤ ${v}` : 'No bid'}</button>;
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="muted small">Next auction: {auction ? dateLabel(auction.opens) : 'unknown'}. Lots are announced 30 days ahead.</p>
      )}

      <h3>Tournament</h3>
      <p className="muted small">{tourney ? `The Heavenly Sword Sect tournament: ${dateLabel(tourney.opens)}. Your three strongest at home compete.` : ''}</p>
    </div>
  );
}

function TideCard({ state }: { state: PanelProps['state'] }) {
  const c = state.calendar.find((x) => x.kind === 'tide');
  if (!c) return null;
  const known = state.day >= c.announce;
  const def = defence(state);
  const horde = tideForce(state, c);
  return (
    <>
      <h3>Demon beast tide</h3>
      <div className={`card ${known && horde > def ? 'danger' : ''}`}>
        <p className="small">
          {known
            ? `A horde about ${Math.round(horde)} strong arrives in ${c.opens - state.day} days. Your defence at home: ${Math.round(def)}. You lead the defence when it comes. Call parties home, make talismans, win allies (Map, then Rivals), set guardians and gate guards, and build walls. Losing ruins buildings and can kill disciples; winning brings demon cores and sometimes a sect treasure.`
            : `Beasts gather in the wilds. Scouts expect the next tide around ${dateLabel(c.opens)}. Each one is stronger than the last.`}
        </p>
      </div>
    </>
  );
}
