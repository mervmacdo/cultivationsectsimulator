// Tap any item to see what it is, how many the sect has, how it is made, and where its ingredients
// come from, with buttons that act on it: raise its target, send hunters, open the market or calendar.
import { createContext, useContext, useState } from 'react';
import {
  HUNT_GROUNDS, ITEMS, POSTS, TRIBULATION_PILL, setPost, heldByDisciples, ingredientsOf, recipeFor, setHuntGround, setPolicies, sourcesOf,
  type SourceAction,
} from '../sim';
import type { PanelProps } from './common';
import { bestFor } from './panels/Explore';

export const ItemSheetContext = createContext<(id: string) => void>(() => {});
export const useItemSheet = () => useContext(ItemSheetContext);

/** A tappable item name that opens its sheet. */
export function ItemLink({ id, children }: { id: string; children?: React.ReactNode }) {
  const open = useItemSheet();
  return <button className="itemLink" onClick={(e) => { e.preventDefault(); e.stopPropagation(); open(id); }}>{children ?? <>{ITEMS[id]?.icon} {ITEMS[id]?.label}</>}</button>;
}

export function ItemSheet({ state, run, id, onClose, onGo }: PanelProps & { id: string | null; onClose: () => void; onGo: (where: 'calendar' | 'stores') => void }) {
  const [stack, setStack] = useState<string[]>([]);
  if (!id) return null;
  const cur = stack[stack.length - 1] ?? id;
  const it = ITEMS[cur];
  if (!it) return null;
  const open = (x: string) => setStack([...stack.length ? stack : [id], x]);
  const back = () => setStack(stack.slice(0, -1));
  const close = () => { setStack([]); onClose(); };
  const recipe = recipeFor(cur);
  const known = recipe ? (state.items[recipe] ?? 0) > 0 : false;
  const key = recipe && ITEMS[recipe].kind === 'recipe' ? 'pillTargets' : 'forgeTargets';
  const target = recipe ? state.policies[key][cur] ?? 0 : 0;
  const ingr = ingredientsOf(state, cur);
  const sources = sourcesOf(state, cur).filter((x) => x.action?.kind !== 'craft');
  const bags = heldByDisciples(state, cur);
  const hunters = state.disciples.filter((d) => d.post === 'hunter').length;
  const forTrib = Object.values(TRIBULATION_PILL).includes(cur);
  const crafters = recipe ? state.disciples.filter((d) => d.post === (ITEMS[recipe].kind === 'recipe' ? 'alchemist' : ITEMS[recipe].kind === 'plan' ? 'smith' : ITEMS[recipe].by ?? 'talisman')).length : 0;
  const act = (a: SourceAction) => {
    if (a.kind === 'hunt') run((s) => setHuntGround(s, a.ground));
    else if (a.kind === 'market') { close(); onGo('stores'); setTimeout(() => document.querySelector('.marketList')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80); }
    else if (a.kind === 'calendar' || a.kind === 'jobs') { close(); onGo('calendar'); }
  };
  const actLabel = (a: SourceAction) =>
    a.kind === 'hunt' ? ((state.policies.huntGround ?? 'demonWoods') === a.ground ? `Hunters already go to the ${HUNT_GROUNDS[a.ground].label}` : `🗡️ Send hunters to the ${HUNT_GROUNDS[a.ground].label}`)
      : a.kind === 'market' ? '🏪 Open the market' : a.kind === 'jobs' ? '📋 See the jobs board' : a.kind === 'calendar' ? '📅 Open the calendar' : '';
  return (
    <div className="modalBack" onClick={close}>
      <div className="modal itemSheet" onClick={(e) => e.stopPropagation()}>
        <div className="rcHead">
          {stack.length > 0 ? <button className="link" onClick={back}>← Back</button> : <span />}
          <button className="link" aria-label="Close" onClick={close}>✕</button>
        </div>
        <h3>{it.icon} {it.label}</h3>
        <p className="small">{it.text}{forTrib ? ' Used in tribulations: tick it on the tribulation card.' : ''}</p>
        {(it.kind === 'method' || it.kind === 'skill') ? (
          <p className="small"><b>{(state.items[cur] ?? 0) > 0 ? 'In the library: disciples can study it there.' : 'Not in the library yet.'}</b>{' '}
            {(() => { const who = state.disciples.filter((d) => d.method === cur || d.skills.includes(cur) || d.learning?.item === cur); return who.length ? `Learnt or studying: ${who.map((d) => d.name).join(', ')}.` : 'Nobody has learnt it.'; })()}
          </p>
        ) : <p className="small"><b>In the storehouse: {state.items[cur] ?? 0}</b>{bags ? ` · ${bags} more in disciples' own bags` : ''}{state.policies.hall[cur] !== undefined ? ` · in the Contribution Hall for ${state.policies.hall[cur]} pts` : ''}</p>}

        {recipe && (
          <div className="sheetBox">
            <b>{known ? 'The sect knows how to make it.' : `Not known yet: the sect needs the ${ITEMS[recipe].label}.`}</b>
            {known && (
              <div className="small targetRow">
                <span>Keep in stock</span>
                <span>
                  <button onClick={() => run((s) => setPolicies(s, { [key]: { ...s.policies[key], [cur]: Math.max(0, target - 1) } }))}>−</button>{' '}
                  <strong>{target}</strong>{' '}
                  <button onClick={() => run((s) => setPolicies(s, { [key]: { ...s.policies[key], [cur]: target + 1 } }))}>+</button>
                </span>
              </div>
            )}
            {known && !crafters && <p className="small bad">Nobody is on the {POSTS[ITEMS[recipe].kind === 'recipe' ? 'alchemist' : ITEMS[recipe].kind === 'plan' ? 'smith' : (ITEMS[recipe].by ?? 'talisman')].label} order, so none will be made.</p>}
            {!known && <p className="small">How to get the recipe: {sourcesOf(state, recipe).map((x) => x.text).join(' ') || 'not found anywhere yet.'} <ItemLink id={recipe}>More</ItemLink></p>}
            {ingr.length > 0 && (
              <>
                <div className="small"><b>Ingredients for one:</b></div>
                <ul className="ingr">
                  {ingr.map((g) => (
                    <li key={g.id} className={g.have >= g.need ? 'good' : 'bad'}>
                      <button className="itemLink" onClick={() => open(g.id)}>{ITEMS[g.id].icon} {ITEMS[g.id].label}</button>
                      <span>{g.have}/{g.need} {g.have >= g.need ? '✓' : '· tap to see where to find it'}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}

        {sources.length > 0 && (
          <div className="sheetBox">
            <b>Where to get it</b>
            <ul className="sources">
              {sources.map((x, i) => (
                <li key={i} className="small">
                  {x.text}
                  {x.action?.kind === 'garden' && (
                    <button className="primary small" disabled={!bestFor(state, 'gardener') || state.buildings.garden < 1} onClick={() => { const d = bestFor(state, 'gardener'); if (d) run((s) => setPost(s, d.id, 'gardener')); }}>
                      {state.buildings.garden < 1 ? '🔒 Rebuild the Herb Garden first' : `🌿 Add a herb gardener${bestFor(state, 'gardener') ? ` (${bestFor(state, 'gardener')!.name})` : ''}`}
                    </button>
                  )}
                  {x.action && x.action.kind !== 'garden' && (
                    <button className={x.action.kind === 'hunt' ? 'primary small' : 'small'} disabled={x.action.kind === 'hunt' && (x.ready === false || (state.policies.huntGround ?? 'demonWoods') === x.action.ground)} onClick={() => act(x.action!)}>
                      {x.action.kind === 'hunt' && x.ready === false ? `🔒 Hunters can't go there yet` : actLabel(x.action)}
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {sources.some((x) => x.action?.kind === 'hunt') && (
              <p className="small muted">
                {hunters ? `${hunters} disciple(s) on the demon hunter order.` : 'Nobody is on the demon hunter order yet.'}{' '}
                {bestFor(state, 'hunter') && <button className="small" onClick={() => { const d = bestFor(state, 'hunter'); if (d) run((s) => setPost(s, d.id, 'hunter')); }}>🗡️ Add a hunter ({bestFor(state, 'hunter')!.name})</button>}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
