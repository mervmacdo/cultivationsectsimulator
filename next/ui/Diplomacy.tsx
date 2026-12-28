// What you can do about a neighbouring sect: gifts and an alliance. Used in the World tab and on the map.
import { ALLIANCE, GIFT, allianceNeeds, allyHelp, giftWait, proposeAlliance, sendGift, stonesValue, type Rival } from '../sim';
import type { PanelProps } from './common';

export function Diplomacy({ state, run, r }: PanelProps & { r: Rival }) {
  const wait = giftWait(state, r);
  const needs = allianceNeeds(state, r);
  const ready = needs.every((n) => n.done);
  return (
    <div className="diplomacy">
      <div className="row">
        {!r.ally && <button className="primary" disabled={!ready} onClick={() => run((s) => proposeAlliance(s, r.id))}>🤝 Propose an alliance</button>}
        <button disabled={wait > 0 || stonesValue(state) < GIFT.cost} onClick={() => run((s) => sendGift(s, r.id))}>
          🎁 {wait ? `Next gift in ${wait} days` : `Send gifts (${GIFT.cost} stones, +${GIFT.relation} relation)`}
        </button>
      </div>
      {r.ally
        ? <p className="small good">Your ally: sends about {Math.round(allyHelp(r))} strength when you call them in a battle at your walls. They will call on you too. The oath breaks if relations fall below 20.</p>
        : (
          <>
            <ul className="small needs">{needs.map((n) => <li key={n.text} className={n.done ? 'good' : ''}>{n.done ? '✓' : '○'} {n.text}</li>)}</ul>
            <p className="small muted">As an ally they would send about {Math.round(r.strength * ALLIANCE.help)} strength to your battles.</p>
          </>
        )}
    </div>
  );
}
