import { useState } from 'react';
import {
  MAX_PARTY, OUTCOMES, SITES, disciplePower, partyPower, realmLabel, sendExpedition, status, type SiteId,
} from '../../sim';
import { type PanelProps } from '../common';
import { RegionMap } from '../art/RegionMap';

function outcomeLabel(ratio: number): string {
  return OUTCOMES.find((o) => ratio >= o.minRatio)!.label;
}

export function ExpeditionsPanel({ state, run }: PanelProps) {
  const [picked, setPicked] = useState<string[]>([]);
  const [selected, setSelected] = useState<SiteId | null>(null);
  const available = state.disciples.filter((d) => status(d) === 'cultivating');
  const party = picked
    .map((id) => available.find((d) => d.id === id))
    .filter((d) => d !== undefined);
  const power = partyPower(state, party);

  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < MAX_PARTY ? [...p, id] : p));

  const send = (site: SiteId) => {
    if (run((s) => sendExpedition(s, site, party.map((d) => d.id)))) setPicked([]);
  };

  return (
    <div>
      <div className="mapWrap">
        <RegionMap
          state={state}
          selected={selected}
          onSelect={(id) => {
            setSelected(id);
            document.getElementById(`site-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }}
        />
      </div>
      {state.expeditions.length > 0 && (
        <>
          <h3>Away</h3>
          <ul className="list">
            {state.expeditions.map((e) => (
              <li key={e.id}>
                {SITES[e.siteId].icon} <strong>{SITES[e.siteId].label}</strong>:{' '}
                {e.memberIds.map((id) => state.disciples.find((d) => d.id === id)?.name).filter(Boolean).join(', ')}{' '}
                <span className="muted">· back in {e.daysLeft} day{e.daysLeft === 1 ? '' : 's'}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      <h3>Choose a party (up to {MAX_PARTY})</h3>
      {available.length === 0 ? (
        <p className="empty">No one is free. Disciples who are away or recovering can't go.</p>
      ) : (
        <div className="pickList">
          {available.map((d) => (
            <label key={d.id} className={`pick ${picked.includes(d.id) ? 'on' : ''}`}>
              <input type="checkbox" checked={picked.includes(d.id)} onChange={() => toggle(d.id)} />
              <span>
                <strong>{d.name}</strong> <span className="muted">{realmLabel(d)}</span>
              </span>
              <span className="muted">⚔️ {Math.round(disciplePower(state, d))}</span>
            </label>
          ))}
        </div>
      )}
      <p>
        Party power: <strong>⚔️ {Math.round(power)}</strong>{' '}
        <span className="muted small">Members gather no qi while away. Results swing ±20%.</span>
      </p>

      <div className="cards">
        {(Object.keys(SITES) as SiteId[]).map((id) => {
          const site = SITES[id];
          const ratio = party.length ? power / site.danger : 0;
          const expected = party.length ? outcomeLabel(ratio) : null;
          const loot = [
            `${site.stones[0]}–${site.stones[1]} 💠`,
            site.herbs[1] > 0 && `${site.herbs[0]}–${site.herbs[1]} 🌿`,
            site.beastCores[1] > 0 && 'beast cores 🦴',
            site.treasureChance > 0 && `${Math.round(site.treasureChance * 100)}% treasure 💎`,
          ].filter(Boolean);
          return (
            <div key={id} id={`site-${id}`} className={`card site ${selected === id ? 'on' : ''}`} onClick={() => setSelected(id)}>
              <h4>
                {site.icon} {site.label}
              </h4>
              <div className="muted small">
                Danger {site.danger} · {site.days} days
              </div>
              <div className="small">{loot.join(' · ')}</div>
              {expected && (
                <div className={`expect expect-${expected.toLowerCase()}`}>
                  Likely: {expected} (ratio {ratio.toFixed(2)})
                </div>
              )}
              <button className="primary" disabled={!party.length} onClick={() => send(id)}>
                Send party
              </button>
            </div>
          );
        })}
      </div>
      <details className="small muted">
        <summary>How outcomes work</summary>
        <ul>
          <li>Triumph (ratio ≥ 1.5): 150% loot, extra treasure roll, no risk.</li>
          <li>Success (1.0–1.5): full loot, 10% light injury each.</li>
          <li>Partial (0.7–1.0): half loot, 30% injury each.</li>
          <li>Failure (&lt; 0.7): 0–20% loot, 50% injury and ~10% death each.</li>
        </ul>
      </details>
    </div>
  );
}
