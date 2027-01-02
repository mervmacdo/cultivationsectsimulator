// Tap any item to see what it is, how many the sect has, how it is made, and where its ingredients
// come from, with buttons that act on it: raise its target, send hunters, open the market or calendar.
import { createContext, useContext, useState } from 'react';
import {
  HUNT_GROUNDS, ITEMS, POSTS, canUse, givePill, GIVE_PILLS, pillBar, recoveryDays, crafterPost, craftStatus, giveItem, power, techLevel, TRIBULATION_PILL, setPost, heldByDisciples, ingredientsOf, recipeFor, setHuntGround, sourcesOf,
  type Disciple, type GameState, type SourceAction,
} from '../sim';
import type { PanelProps } from './common';
import { CraftControl } from './CraftControl';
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
  const ingr = ingredientsOf(state, cur);
  const sources = sourcesOf(state, cur).filter((x) => x.action?.kind !== 'craft');
  const bags = heldByDisciples(state, cur);
  const hunters = state.disciples.filter((d) => d.post === 'hunter').length;
  const forTrib = Object.values(TRIBULATION_PILL).includes(cur);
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

        <Give state={state} run={run} id={cur} />

        {recipe && (
          <div className="sheetBox">
            <b>{known ? 'The sect knows how to make it.' : `Not known yet: the sect needs the ${ITEMS[recipe].label}.`}</b>
            {known && (
              <div className="small targetRow">
                <CraftControl state={state} run={run} recipe={recipe} />
              </div>
            )}
            {known && !state.disciples.some((d) => d.post === crafterPost(recipe)) && !craftStatus(state, recipe).ok && bestFor(state, crafterPost(recipe)) && (
              <button className="primary small" onClick={() => { const d = bestFor(state, crafterPost(recipe)); if (d) run((s) => setPost(s, d.id, crafterPost(recipe))); }}>
                {POSTS[crafterPost(recipe)].icon} Put {bestFor(state, crafterPost(recipe))!.name} on the {POSTS[crafterPost(recipe)].label} order
              </button>
            )}
            {known && <p className={`small ${craftStatus(state, recipe).ok ? '' : 'bad'}`}>{craftStatus(state, recipe).text}</p>}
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

/** What a healing pill does for this wound, in days. */
const healText = (state: GameState, d: Disciple, id: string) => {
  const after = id === 'healPill' ? recoveryDays(state, { ...d, injuryDays: Math.ceil(d.injuryDays / 2) }) : 0;
  return `wounded ${recoveryDays(state, d)} → ${after} days`;
};

/** On a wounded disciple's page: treat them now. */
export function Treat({ d, state, run }: PanelProps & { d: Disciple }) {
  if (d.injuryDays <= 0 || d.partyId) return null;
  return (
    <div className="sheetBox">
      <b>🤕 Wounded for {recoveryDays(state, d)} more days</b>
      {['healPill', 'serpentElixir'].filter((id) => id === 'healPill' || (state.items[id] ?? 0) > 0).map((id) => {
        const none = (state.items[id] ?? 0) < 1;
        return (
          <button key={id} disabled={none || !!pillBar(d, id)} onClick={() => run((s) => givePill(s, d.id, id))}>
            {ITEMS[id].icon} Give a {ITEMS[id].label} · {none ? 'none in the stores' : pillBar(d, id) ? 'nearly healed, no need' : `${healText(state, d, id)} · ${state.items[id]} in store`}
          </button>
        );
      })}
      <span className="small muted">With 4 days or more to heal, they also buy one themselves if they have the points or stones.</span>
    </div>
  );
}

/** Hand it to someone who can use it, and see what it would do for them. */
export function Give({ state, run, id, max = 6 }: PanelProps & { id: string; max?: number }) {
  const it = ITEMS[id];
  const pill = GIVE_PILLS.includes(id);
  const heals = id === 'healPill' || id === 'serpentElixir';
  const giveable = pill || ['artifact', 'skill', 'method'].includes(it.kind) || id === 'practiceScroll' || id === 'insightScroll';
  if (!giveable) return null;
  const carriers = state.disciples.filter((d) => d.weapon === id);
  const n = state.items[id] ?? 0;
  const who = state.disciples.filter((d) => (pill ? !pillBar(d, id) : canUse(d, id))).sort((a, b) => (heals ? b.injuryDays - a.injuryDays : power(state, b) - power(state, a)));
  const now = (d: Disciple) => heals ? healText(state, d, id) : pill ? `level ${d.layer}, ${d.pillDays > 0 && id === 'qiPill' ? `${d.pillDays} pill days left` : 'at home'}` : it.kind === 'artifact' ? `weapon +${d.weapon ? ITEMS[d.weapon].power : 0} → +${it.power}` : it.kind === 'talisman' ? `best art level ${Math.max(1, ...d.skills.map((k) => techLevel(d, k)))}` : `${d.skills.length} arts learnt`;
  return (
    <>
      {carriers.length > 0 && <p className="small good">Carried by {carriers.map((d) => d.name).join(', ')}.</p>}
      {n > 0 && (
        <div className="sheetBox">
          <b>Give it to a disciple</b>
          {who.length === 0 && <span className="small muted">{heals ? 'Nobody at home is wounded now.' : 'Nobody at home would gain from it now.'}</span>}
          {who.slice(0, max).map((d) => (
            <button key={d.id} className="small" onClick={() => run((s) => (pill ? givePill(s, d.id, id) : giveItem(s, d.id, id)))}>🎁 {d.name} ({now(d)})</button>
          ))}
        </div>
      )}
    </>
  );
}
