// Rumours for sale at the market, and the special beds of the herb garden.
import { useContext, useState } from 'react';
import { ITEMS, PLANTS, RUMOUR, TELLERS, bedCount, buyRumour, plantBed, stonesValue, unplanted } from '../sim';
import { type PanelProps } from './common';
import { ItemLink } from './ItemSheet';
import { OpenPlace } from './Sheet';

const KIND = { plant: '🌱 New plants', recipe: '📜 A lost recipe', treasure: '💎 Treasure' };

export function Rumours({ state, run }: PanelProps) {
  const open = useContext(OpenPlace);
  const held = Object.values(state.sites ?? {});
  const list = state.rumours;
  return (
    <>
      <h3>🗣️ Rumours for sale</h3>
      <p className="small muted">Buy one and the place is marked on your map, ready to explore. New talk every month. The cheaper the teller, the more often it is nonsense.</p>
      <ul className="list">
        {list?.map((r) => {
          const t = TELLERS[r.teller];
          const why = held.length >= RUMOUR.max ? 'Explore one you hold first' : stonesValue(state) < r.price ? 'Not enough stones' : null;
          return (
            <li key={r.id} className="exploreRow">
              <div className="small">
                <b>{r.place.icon} {r.place.label}</b> · {KIND[r.kind]} · {r.place.days} days · danger {r.place.danger[0]}–{r.place.danger[1]}
                <div className="muted">{r.place.text}</div>
                {!!r.place.sure?.length && <div>Said to be there: {r.place.sure.map((i) => <ItemLink key={i} id={i} />)}</div>}
                <div>{t.icon} {t.label}: {t.true === 1 ? <span className="good">always true</span> : <span className={t.true < 0.7 ? 'bad' : ''}>true about {Math.round(t.true * 10)} times in 10</span>}</div>
              </div>
              <button className="primary" disabled={!!why} onClick={() => run((s) => buyRumour(s, r.id))}>{why ?? 'Buy'} · {r.price} 💠</button>
            </li>
          );
        })}
      </ul>
      {!list && <p className="small">The first tellers reach the market tomorrow.</p>}
      {list && !list.length && <p className="small">You have heard it all. New talk comes next month.</p>}
      {held.length > 0 && <button onClick={() => open('woods')}>🧭 {held.length} {held.length > 1 ? 'places' : 'place'} to explore: choose a party</button>}
    </>
  );
}

/** What grows in each special bed, how ripe it is, and what else could go in. */
export function Beds({ state, run }: PanelProps) {
  const [pick, setPick] = useState<number | null>(null);
  const beds = Array.from({ length: bedCount(state) }, (_, i) => state.beds?.[i]);
  const ready = unplanted(state);
  const tended = state.disciples.some((d) => d.post === 'gardener');
  return (
    <>
      <h3>🌱 Special beds <span className="muted small">{beds.filter(Boolean).length} of {beds.length}</span></h3>
      <p className="small muted">Hunters and parties bring living plants home from every kind of trip, and your gardeners grow more of them here. They fill an empty bed on their own.{state.buildings.garden < 2 ? ' Level 2 has a bed for every kind.' : state.buildings.garden < 5 ? ' Each garden level ripens them faster.' : ''}</p>
      {!tended && <p className="small bad">Nobody tends the garden, so nothing ripens.</p>}
      <div className="beds">
        {beds.map((b, i) => (
          <div key={i} className={`bed ${b ? '' : 'empty'}`}>
            <span className="bedIcon">{b ? ITEMS[b.plant].icon : '🟫'}</span>
            <b className="small">{b ? ITEMS[b.plant].label : 'Empty bed'}</b>
            {b && <div className="bar"><div style={{ width: `${Math.min(100, (b.grown / PLANTS[b.plant].days) * 100)}%` }} /></div>}
            <span className="small muted">{b ? `${state.items[b.plant] ?? 0} in store · +${PLANTS[b.plant].yield} a harvest` : ready.length ? 'Ready to plant' : 'No new plant in store'}</span>
            <button className="small" disabled={!ready.length} onClick={() => setPick(pick === i ? null : i)}>{pick === i ? 'Cancel' : b ? 'Change' : 'Plant'}</button>
          </div>
        ))}
      </div>
      {pick !== null && ready.length > 0 && (
        <div className="sheetBox">
          <b>{beds[pick] ? `Dig up the ${ITEMS[beds[pick]!.plant].label} and plant` : 'Plant'}</b>
          {ready.map((id) => <button key={id} onClick={() => { if (run((s) => plantBed(s, pick, id))) setPick(null); }}>{ITEMS[id].icon} {ITEMS[id].label} · uses 1 of {state.items[id]}</button>)}
        </div>
      )}
      <p className="small">Plants that can grow here: {Object.keys(PLANTS).map((id) => <ItemLink key={id} id={id}>{ITEMS[id].icon}</ItemLink>)} Tap one to see where it is found.</p>
    </>
  );
}
