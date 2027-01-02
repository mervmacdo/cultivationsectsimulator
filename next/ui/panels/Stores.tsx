import { useState } from 'react';
import { ITEMS, SELL_RATE, boughtUp, craftStatus, crafterPost, everyday, heldByDisciples, isAvailable, recipeFor, sell, sendErrand, setPolicies, type GameState, type PostId } from '../../sim';
import { ItemLink } from '../ItemSheet';
import { CraftControl } from '../CraftControl';
import { IdleWorkshops } from '../Workshops';
import { type PanelProps } from '../common';

export type StoreKind = 'pill' | 'artifact' | 'manual' | 'talisman' | 'material' | 'text' | 'treasure';
type Group = { of: StoreKind; label: string; ids: (s: GameState) => string[]; hint?: string };
const all = (pred: (id: string) => boolean) => Object.keys(ITEMS).filter(pred);
const have = (s: GameState, id: string) => (s.items[id] ?? 0) > 0;
const short = (d: { name: string }) => d.name;
const learnt = (s: GameState, id: string) => s.disciples.filter((d) => d.method === id || d.skills.includes(id)).map(short);
const carried = (s: GameState, id: string) => s.disciples.filter((d) => d.weapon === id).map(short);
const knowsHow = (s: GameState, id: string) => { const r = recipeFor(id); return !!r && have(s, r); };
// Pills and ingredients are always listed, at 0 too, so the player sees what is missing and can tap to find out how to get it.
const MANUALS: Group = { of: 'manual', label: 'Martial arts books and manuals (library)', ids: (s) => all((id) => ITEMS[id].kind === 'method' || ITEMS[id].kind === 'skill').sort((a, b) => Number(have(s, b)) - Number(have(s, a))), hint: 'One copy teaches everyone, so the book stays here. Greyed: not in the library yet. Tap one to see where to find it.' };
const GROUPS: Group[] = [
  { of: 'pill', label: 'Pills', ids: (s) => all((id) => ITEMS[id].kind === 'pill').sort((a, b) => Number(have(s, b)) - Number(have(s, a)) || Number(knowsHow(s, b)) - Number(knowsHow(s, a))), hint: 'Greyed pills: recipe not known yet. Tap any pill to see its ingredients and where to find them.' },
  { of: 'artifact', label: 'Swords and artifacts', ids: () => all((id) => ITEMS[id].kind === 'artifact'), hint: 'Forged by blacksmiths, or found and bought. Tap one to give it to a disciple. Greyed: the sect has none and can\'t forge it yet.' },
  MANUALS,
  { of: 'talisman', label: 'Talismans and scrolls', ids: (s) => all((id) => ITEMS[id].kind === 'talisman' || id === 'talismanCharge').sort((a, b) => Number(have(s, b)) - Number(have(s, a)) || Number(knowsHow(s, b)) - Number(knowsHow(s, a))), hint: 'Greyed: the sect lacks the pattern or text to write it. Tap to see how to get it.' },
  { of: 'material', label: 'Ingredients', ids: () => all((id) => ITEMS[id].kind === 'material' && id !== 'talismanCharge'), hint: 'Tap an ingredient to see where it comes from and send hunters there.' },
  { of: 'text', label: 'Known recipes, plans and texts', ids: (s) => all((id) => ['recipe', 'plan', 'pattern'].includes(ITEMS[id].kind) && have(s, id)) },
  { of: 'treasure', label: 'Sect treasures', ids: (s) => all((id) => ITEMS[id].kind === 'treasure' && have(s, id)) },
];

export function StoresPanel({ state, run }: PanelProps) {
  return (
    <div>
      <IdleWorkshops state={state} run={run} />
      <Ledger state={state} />
      <h3>Storehouse</h3>
      <Shelves state={state} run={run} />
      <h3>Production targets</h3>
      <Targets state={state} run={run} />
      <LibraryFee state={state} run={run} />
    </div>
  );
}

/** What lies in the storehouse; `only` shows one kind, for the hall that makes it. */
export function Shelves({ state, run, only }: PanelProps & { only?: StoreKind }) {
  const hall = state.policies.hall;
  const toggleHall = (id: string, on: boolean) => {
    const next = { ...hall };
    if (on) next[id] = Math.max(1, Math.round(ITEMS[id].value * 0.8));
    else delete next[id];
    run((s) => setPolicies(s, { hall: next }));
  };

  return (
    <>
      {GROUPS.filter((g) => !only || g.of === only).map((g) => {
        const ids = g.ids(state);
        if (!ids.length) return null;
        return (
          <div key={g.label} className="store">
            <h4 className="small">{g.label}</h4>
            {g.hint && <p className="muted small">{g.hint}</p>}
            <ul className="list">
              {ids.map((id) => {
                const it = ITEMS[id];
                const n = state.items[id] ?? 0;
                const consumable = ['pill', 'artifact', 'material', 'talisman'].includes(it.kind);
                const manual = it.kind === 'method' || it.kind === 'skill';
                const recipe = recipeFor(id);
                const known = recipe ? have(state, recipe) : true;
                const key = recipe && ITEMS[recipe].kind === 'recipe' ? 'pillTargets' : 'forgeTargets';
                const tgt = recipe ? state.policies[key][id] ?? 0 : 0;
                return (
                  <li key={id} className={`storeRow ${(!n && (!known || (it.kind === 'artifact' && !recipe)) && !carried(state, id).length) || (manual && !n) ? 'unknown' : ''}`}>
                    <span>
                      <ItemLink id={id}>{it.icon} <strong>{it.label}</strong></ItemLink> {consumable && <b>× {n}</b>}
                      {manual && <span className="small muted"> · {n ? 'in the library' : 'not in the library'}{learnt(state, id).length ? ` · learnt by ${learnt(state, id).length === state.disciples.length ? 'everyone' : learnt(state, id).join(', ')}` : ''}</span>}
                      {recipe && (known ? <span className="small muted"> · {state.craftMode?.[recipe] ? 'made on your order' : `keep ${tgt}`}</span> : <span className="small muted"> · {ITEMS[recipe].kind === 'recipe' ? 'recipe' : ITEMS[recipe].kind === 'plan' ? 'refining plan' : ITEMS[recipe].by === 'scripture' ? 'scroll text' : 'talisman pattern'} not known</span>)}
                      {carried(state, id).length > 0 && <span className="small good"> · carried by {carried(state, id).join(', ')}</span>}
                      {heldByDisciples(state, id) > 0 && <span className="small muted"> · {heldByDisciples(state, id)} in disciples' bags</span>}
                    </span>
                    {/* What disciples buy up stays at 0, so the switch must show then too. */}
                    {(n > 0 || (consumable && hall[id] !== undefined && known)) && (
                      <span className="storeActions">
                        {consumable && (
                          <label className="small" title="Disciples may buy this with contribution points">
                            <input type="checkbox" checked={hall[id] !== undefined} onChange={(e) => toggleHall(id, e.target.checked)} /> Hall{hall[id] !== undefined ? ` ${hall[id]} pts` : ''}
                          </label>
                        )}
                        {consumable && n > 0 && it.value > 0 && (
                          <button className="small" onClick={() => run((s) => sell(s, id, 1))}>Sell {Math.floor(it.value * SELL_RATE)}</button>
                        )}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </>
  );
}

function Ledger({ state }: { state: GameState }) {
  return (
    <>
      <h3>Made and used lately</h3>
      {!state.ledger?.length && <p className="muted small">Everything the workshops make, and who buys, studies or is given it, is listed here as the days pass.</p>}
      {[{ label: 'Swords, books and scrolls', daily: false }, { label: 'Pills and talismans', daily: true }].map(({ label, daily }) => {
        const lines = (state.ledger ?? []).filter((l) => everyday(l.item) === daily).slice(-5).reverse();
        return lines.length > 0 && (
          <div key={label}>
            <h4 className="small">{label}</h4>
            <ul className="list ledger">
              {lines.map((l, i) => (
                <li key={i} className="small"><span className="muted">{state.day - l.day ? `${state.day - l.day}d ago` : 'today'}</span> <ItemLink id={l.item}>{ITEMS[l.item].icon}</ItemLink> {l.text}</li>
              ))}
            </ul>
          </div>
        );
      })}
    </>
  );
}

/** What each workshop should keep in stock; `posts` keeps to those who make it. */
export function Targets({ state, run, posts }: PanelProps & { posts?: PostId[] }) {
  return (
    <>
      <p className="muted small">Alchemists, blacksmiths, talisman masters and scripture keepers work through everything below its target in turn, on their own. A new recipe waits for you: order the first one, then you can make it automatic. Each line says whether it is being made, and if not, why.</p>
      <div className="targets">
        {Object.keys(ITEMS).filter((id) => ITEMS[id].kind === 'recipe' || ITEMS[id].kind === 'plan' || ITEMS[id].kind === 'pattern').filter((id) => (state.items[id] ?? 0) > 0 && (!posts || posts.includes(crafterPost(id)))).map((id) => {
          const r = ITEMS[id];
          const key = r.kind === 'recipe' ? 'pillTargets' : 'forgeTargets';
          const cur = state.policies[key][r.makes!] ?? 0;
          const st = craftStatus(state, id);
          const gone = boughtUp(state, r.makes!);
          return (
            <div key={id} className="targetRow small">
              <span><ItemLink id={r.makes!} /> <span className="muted">({Object.entries(r.inputs ?? {}).map(([m, q]) => `${q} ${ITEMS[m].label}`).join(', ')})</span>
                <span className={`craftWhy ${st.ok ? 'muted' : 'bad'}`}>{st.text}{cur > 0 && gone > 0 ? ` ${gone} made so far, but disciples buy them from the Hall (untick Hall above to keep them).` : ''}</span></span>
              <span>
                <CraftControl state={state} run={run} recipe={id} />
              </span>
            </div>
          );
        })}
      </div>

    </>
  );
}

export function LibraryFee({ state, run }: PanelProps) {
  return (
    <>
      <h3>Library fee</h3>
      <p className="small">
        Disciples pay <strong>{state.policies.libraryFee}</strong> contribution to study a manual.{' '}
        {[10, 30, 60, 120].map((n) => (
          <button key={n} className={state.policies.libraryFee === n ? 'on' : ''} onClick={() => run((s) => setPolicies(s, { libraryFee: n }))}>{n}</button>
        ))}
        {state.buildings.library < 1 && <span className="muted"> Needs a Library.</span>}
      </p>

    </>
  );
}

export function MarketPanel({ state, run }: PanelProps) {
  const [list, setList] = useState<Record<string, number>>({});
  const steward = state.disciples.find((d) => d.post === 'steward' && isAvailable(d));
  return (
    <div>
      <p className="muted small">Stock changes monthly. {steward ? `${steward.name} will go with your list (6 days).` : 'Appoint a steward to send errands.'}</p>
      <ul className="list marketList">
        {state.market.map((m) => (
          <li key={m.item} className="storeRow">
            <span><ItemLink id={m.item} /> <span className="muted small">{m.price} each</span></span>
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
