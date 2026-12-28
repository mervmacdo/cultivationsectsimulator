import { useState } from 'react';
import {
  ITEMS, OUTCOMES, defence, tideStrength, POSTS, REALMS, SECRET_REALMS, dateLabel, isAvailable, partyPower, power, realmIndex, sendToJob,
  sendToRealm, setBid, type Disciple, type GameState, type PartyOrder,
} from '../../sim';
import { type PanelProps } from '../common';
import { OnTheRoad, OrderPicker } from '../Tales';
import { BondNote } from './Explore';

function likely(ratio: number) {
  return OUTCOMES.find((o) => ratio >= o.min)!.label;
}

function PartyPicker({ state, max, allow, onSend, label }: {
  state: GameState; max: number; allow: (d: Disciple) => string | null; onSend: (ids: string[], order: PartyOrder) => void; label: string;
}) {
  const [picked, setPicked] = useState<string[]>([]);
  const [order, setOrder] = useState<PartyOrder>('together');
  const pool = state.disciples.filter((d) => isAvailable(d) && !POSTS[d.post].staysHome);
  const party = state.disciples.filter((d) => picked.includes(d.id));
  return (
    <div className="picker">
      <div className="pickList">
        {pool.map((d) => {
          const why = allow(d);
          const on = picked.includes(d.id);
          return (
            <label key={d.id} className={`pick ${on ? 'on' : ''} ${why ? 'off' : ''}`} title={why ?? ''}>
              <input type="checkbox" checked={on} disabled={!!why || (!on && picked.length >= max)}
                onChange={() => setPicked((p) => (on ? p.filter((x) => x !== d.id) : [...p, d.id]))} />
              <span><strong>{d.name}</strong> <span className="muted small">{REALMS[d.realm].label} {d.layer}{d.traits.includes('brave') ? ' · brave' : ''}</span></span>
              <span className="muted small">⚔️ {Math.round(power(state, d))}</span>
            </label>
          );
        })}
        {!pool.length && <p className="empty small">No one free. Guards, guardians and instructors stay home.</p>}
      </div>
      <BondNote members={party} />
      <OrderPicker value={order} onChange={setOrder} />
      <button className="primary" disabled={!party.length} onClick={() => { onSend(picked, order); setPicked([]); }}>
        {label} {party.length ? `· power ${Math.round(partyPower(state, party))}` : ''}
      </button>
    </div>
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
          const going = state.parties.find((p) => p.target === c.ref);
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
                    <div className="small good">Party on its way: {going.memberIds.map((id) => state.disciples.find((d) => d.id === id)?.name).join(', ')}</div>
                  ) : days > 0 ? (
                    open === c.id ? (
                      <PartyPicker
                        state={state}
                        max={r.party}
                        label="Send party"
                        allow={(d) => (realmIndex(d.realm) > realmIndex(r.maxRealm) ? 'Too strong for the barrier' : null)}
                        onSend={(ids, order) => run((s) => sendToRealm(s, c.id, ids, order)) && setOpen(null)}
                      />
                    ) : (
                      <button className="primary" onClick={() => setOpen(c.id)}>Choose a party</button>
                    )
                  ) : null}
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
              <PartyPicker state={state} max={4} label="Take the job" allow={() => null} onSend={(ids, order) => run((s) => sendToJob(s, j.id, ids, order)) && setOpen(null)} />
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
  const horde = tideStrength(state, c.opens);
  return (
    <>
      <h3>Demon beast tide</h3>
      <div className={`card ${known && horde > def ? 'danger' : ''}`}>
        <p className="small">
          {known
            ? `A horde about ${Math.round(horde)} strong arrives in ${c.opens - state.day} days. Your defence at home: ${Math.round(def)}. You lead the defence when it comes. Call parties home, make talismans, win allies (World tab), set guardians and gate guards, and build walls. Losing ruins buildings and can kill disciples; winning brings demon cores and sometimes a sect treasure.`
            : `Beasts gather in the wilds. Scouts expect the next tide around ${dateLabel(c.opens)}. Each one is stronger than the last.`}
        </p>
      </div>
    </>
  );
}
