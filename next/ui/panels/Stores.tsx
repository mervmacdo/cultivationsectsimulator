import { useState } from 'react';
import { ITEMS, SELL_RATE, isAvailable, sell, sendErrand, setPolicies, type ItemKind } from '../../sim';
import { type PanelProps } from '../common';

const GROUPS: { kind: ItemKind; label: string }[] = [
  { kind: 'pill', label: 'Pills' },
  { kind: 'artifact', label: 'Artifacts' },
  { kind: 'material', label: 'Materials' },
  { kind: 'method', label: 'Cultivation methods (library)' },
  { kind: 'skill', label: 'Skills (library)' },
  { kind: 'recipe', label: 'Alchemy recipes' },
  { kind: 'plan', label: 'Refining plans' },
  { kind: 'talisman', label: 'Talismans and scrolls' },
  { kind: 'pattern', label: 'Talisman patterns and scroll texts' },
  { kind: 'treasure', label: 'Sect treasures' },
];

export function StoresPanel({ state, run }: PanelProps) {
  const [list, setList] = useState<Record<string, number>>({});
  const steward = state.disciples.find((d) => d.post === 'steward' && isAvailable(d));
  const hall = state.policies.hall;
  const toggleHall = (id: string, on: boolean) => {
    const next = { ...hall };
    if (on) next[id] = Math.max(1, Math.round(ITEMS[id].value * 0.8));
    else delete next[id];
    run((s) => setPolicies(s, { hall: next }));
  };
  const target = (key: 'pillTargets' | 'forgeTargets', id: string, n: number) =>
    run((s) => setPolicies(s, { [key]: { ...s.policies[key], [id]: Math.max(0, n) } }));

  return (
    <div>
      <h3>Storehouse</h3>
      {GROUPS.map((g) => {
        const ids = Object.keys(state.items).filter((id) => ITEMS[id]?.kind === g.kind && state.items[id] > 0);
        if (!ids.length) return null;
        return (
          <div key={g.kind} className="store">
            <h4 className="small">{g.label}</h4>
            <ul className="list">
              {ids.map((id) => {
                const it = ITEMS[id];
                const consumable = g.kind === 'pill' || g.kind === 'artifact' || g.kind === 'material' || g.kind === 'talisman';
                return (
                  <li key={id} className="storeRow">
                    <span>{it.icon} <strong>{it.label}</strong> {consumable && <>× {state.items[id]}</>} <span className="muted small">{it.text}</span></span>
                    <span className="storeActions">
                      {consumable && (
                        <label className="small" title="Disciples may buy this with contribution points">
                          <input type="checkbox" checked={hall[id] !== undefined} onChange={(e) => toggleHall(id, e.target.checked)} /> Hall{hall[id] !== undefined ? ` ${hall[id]} pts` : ''}
                        </label>
                      )}
                      {consumable && it.value > 0 && (
                        <button className="small" onClick={() => run((s) => sell(s, id, 1))}>Sell {Math.floor(it.value * SELL_RATE)}</button>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}

      <h3>Production targets</h3>
      <p className="muted small">Alchemists, blacksmiths, talisman masters and scripture keepers work toward these on their own, using known recipes, plans and patterns.</p>
      <div className="targets">
        {Object.keys(ITEMS).filter((id) => ITEMS[id].kind === 'recipe' || ITEMS[id].kind === 'plan' || ITEMS[id].kind === 'pattern').filter((id) => (state.items[id] ?? 0) > 0).map((id) => {
          const r = ITEMS[id];
          const key = r.kind === 'recipe' ? 'pillTargets' : 'forgeTargets';
          const cur = state.policies[key][r.makes!] ?? 0;
          return (
            <div key={id} className="targetRow small">
              <span>{ITEMS[r.makes!].icon} {ITEMS[r.makes!].label} <span className="muted">({Object.entries(r.inputs ?? {}).map(([m, q]) => `${q} ${ITEMS[m].label}`).join(', ')})</span></span>
              <span>
                <button onClick={() => target(key, r.makes!, cur - 1)}>−</button> <strong>{cur}</strong> <button onClick={() => target(key, r.makes!, cur + 1)}>+</button>
              </span>
            </div>
          );
        })}
      </div>

      <h3>Library fee</h3>
      <p className="small">
        Disciples pay <strong>{state.policies.libraryFee}</strong> contribution to study a manual.{' '}
        {[10, 30, 60, 120].map((n) => (
          <button key={n} className={state.policies.libraryFee === n ? 'on' : ''} onClick={() => run((s) => setPolicies(s, { libraryFee: n }))}>{n}</button>
        ))}
        {state.buildings.library < 1 && <span className="muted"> Needs a Library.</span>}
      </p>

      <h3>Jade Lake market</h3>
      <p className="muted small">Stock changes monthly. {steward ? `${steward.name} will go with your list (6 days).` : 'Appoint a steward to send errands.'}</p>
      <ul className="list">
        {state.market.map((m) => (
          <li key={m.item} className="storeRow">
            <span>{ITEMS[m.item].icon} {ITEMS[m.item].label} <span className="muted small">{m.price} each</span></span>
            <span>
              <button onClick={() => setList({ ...list, [m.item]: Math.max(0, (list[m.item] ?? 0) - 1) })}>−</button>{' '}
              <strong>{list[m.item] ?? 0}</strong>{' '}
              <button onClick={() => setList({ ...list, [m.item]: (list[m.item] ?? 0) + 1 })}>+</button>
            </span>
          </li>
        ))}
      </ul>
      <button className="primary" disabled={!steward || !Object.values(list).some((n) => n > 0)}
        onClick={() => run((s) => sendErrand(s, Object.entries(list).map(([item, qty]) => ({ item, qty })))) && setList({})}>
        Send steward · about {Object.entries(list).reduce((n, [id, q]) => n + (state.market.find((m) => m.item === id)?.price ?? 0) * q, 0)} 💠
      </button>
    </div>
  );
}
