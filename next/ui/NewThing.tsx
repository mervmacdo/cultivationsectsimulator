// Something met for the first time: the clock stops and it is shown, with what can be done about it.
import { useState } from 'react';
import {
  EXPLORE_SITES, HUNT_GROUNDS, ITEMS, POSTS, SECRET_REALMS, automate, craftStatus, crafterPost, ingredientsOf, orderOne, seenIt, setHuntGround, setPolicies,
  type ActionResult, type GameState,
} from '../sim';
import { Give } from './ItemSheet';
import { bestFor } from './panels/Explore';

type Run = (fn: (s: GameState) => ActionResult, quiet?: boolean) => boolean;
const KIND: Record<string, string> = {
  pill: 'New pill', artifact: 'New weapon', skill: 'New martial arts book', method: 'New cultivation manual', talisman: 'New talisman or scroll', treasure: 'New sect treasure',
  material: 'New ingredient', recipe: 'New recipe', plan: 'New forging plan', pattern: 'New pattern',
};

export function NewThing({ state, run, onSheet, onGo }: { state: GameState; run: Run; onSheet: (id: string) => void; onGo: (tab: 'explore' | 'calendar') => void }) {
  const key = state.reveals?.[0];
  if (!key) return null;
  const [kind, id] = key.split(':');
  const done = () => run(seenIt, true);
  const more = state.reveals!.length - 1;
  const place = kind === 'ground' ? { ...HUNT_GROUNDS[id], icon: '👹' } : kind === 'site' ? EXPLORE_SITES[id] : kind === 'realm' ? { ...SECRET_REALMS[id], icon: '🌀' } : null;
  const it = ITEMS[id];
  return (
    <div className="modalBack newThing">
      <div className="modal" role="dialog" aria-label="Something new">
        <div className="small muted">
          ✨ {kind === 'made' ? 'The first one your sect has made' : kind === 'ground' ? 'New hunting ground' : kind === 'site' ? 'New place to explore' : kind === 'realm' ? 'New secret realm' : KIND[it.kind]}
          {more > 0 && ` · ${more} more after this`}
        </div>
        <div className="bigIcon">{(place ?? it).icon}</div>
        <h3>{(place ?? it).label}</h3>
        <p className="small">{(place ?? it).text}</p>
        {place ? (
          <div className="row">
            {kind === 'ground' && <button className="primary" onClick={() => { if (run((s) => setHuntGround(s, id))) done(); }}>🗡️ Send hunters here</button>}
            {kind === 'site' && <button className="primary" onClick={() => { done(); onGo('explore'); }}>🧭 Choose a party</button>}
            {kind === 'realm' && <button className="primary" onClick={() => { done(); onGo('calendar'); }}>🎯 Get ready for it</button>}
            <button onClick={done}>Later</button>
          </div>
        ) : kind === 'made' ? <FirstMade key={id} state={state} run={run} id={id} done={done} />
          : it.makes ? <NewRecipe state={state} run={run} id={id} done={done} />
            : (
              <>
                <Give state={state} run={run} id={id} max={3} />
                <div className="row">
                  <button className="primary" onClick={done}>Good</button>
                  <button onClick={() => { done(); onSheet(id); }}>Tell me more</button>
                </div>
              </>
            )}
      </div>
    </div>
  );
}

/** Known, but not made until the patriarch orders the first. */
function NewRecipe({ state, run, id, done }: { state: GameState; run: Run; id: string; done: () => void }) {
  const makes = ITEMS[ITEMS[id].makes!];
  const post = crafterPost(id);
  const crew = state.disciples.filter((d) => d.post === post);
  const who = crew.length ? undefined : bestFor(state, post);
  return (
    <>
      <p className="small">{makes.icon} <b>{makes.label}</b>: {makes.text}</p>
      <ul className="ingr">
        {ingredientsOf(state, ITEMS[id].makes!).map((g) => (
          <li key={g.id} className={g.have >= g.need ? 'good' : 'bad'}><span>{ITEMS[g.id].icon} {ITEMS[g.id].label}</span><span>{g.have}/{g.need}</span></li>
        ))}
      </ul>
      <p className="small muted">
        {crew.length ? `${crew.map((d) => d.name).join(', ')} will make it.` : who ? `Nobody is on the ${POSTS[post].label} order: ${who.name} (now ${POSTS[who.post].label}) would take it.` : `Nobody is free for the ${POSTS[post].label} order.`} Nothing is made until you order it.
      </p>
      <div className="row">
        <button className="primary" onClick={() => { if (run((s) => orderOne(s, id, who?.id))) done(); }}>Make the first one</button>
        <button onClick={done}>Later</button>
      </div>
    </>
  );
}

/** The first is finished: keep making them, and let disciples buy them? */
function FirstMade({ state, run, id, done }: { state: GameState; run: Run; id: string; done: () => void }) {
  const recipe = Object.keys(ITEMS).find((k) => ITEMS[k].makes === id)!;
  const key = ITEMS[recipe].kind === 'recipe' ? 'pillTargets' : 'forgeTargets';
  const [n, setN] = useState(Math.max(1, state.policies[key][id] ?? 1));
  const [hall, setHall] = useState(state.policies.hall[id] !== undefined);
  const price = state.policies.hall[id] ?? Math.max(1, Math.round(ITEMS[id].value * 0.8));
  const buyable = ITEMS[id].kind !== 'material';
  const policy = () => {
    if (!buyable || hall === (state.policies.hall[id] !== undefined)) return true;
    const { [id]: _, ...rest } = state.policies.hall;
    return run((s) => setPolicies(s, { hall: hall ? { ...rest, [id]: price } : rest }), true);
  };
  return (
    <>
      <Give state={state} run={run} id={id} max={3} />
      <div className="small targetRow">
        <span>Keep in stock</span>
        <span><button onClick={() => setN(Math.max(1, n - 1))}>−</button> <strong>{n}</strong> <button onClick={() => setN(n + 1)}>+</button></span>
      </div>
      {buyable && (
        <label className="small"><input type="checkbox" checked={hall} onChange={(e) => setHall(e.target.checked)} /> Disciples may buy it for {price} contribution points</label>
      )}
      <div className="row">
        <button className="primary" onClick={() => { if (policy() && run((s) => automate(s, recipe, n))) done(); }}>Make automatically</button>
        <button onClick={() => { if (policy()) done(); }}>Only when I order it</button>
      </div>
      <p className="small muted">{craftStatus(state, recipe).ok ? 'You can change this any time in the Storehouse.' : craftStatus(state, recipe).text}</p>
    </>
  );
}
