// Going out: where the hunters hunt, how the herb garden grows, and sending a chosen party to explore.
import { useContext, useState } from 'react';
import {
  EXPLORE_PARTY, EXPLORE_SITES, HUNT_GROUNDS, ITEMS, OUTCOMES, POSTS, aptitude, canHunt, isAvailable, workBar, partyPower, postForecast,
  dropSite, groundFor, sendExplore, setFetch, setHuntGround, setPost, type Disciple, type GameState, type PartyOrder, type PostId,
  partyBond,
} from '../../sim';
import { ItemLink } from '../ItemSheet';
import { OpenPlace } from '../Sheet';
import { type PanelProps } from '../common';
import { OnTheRoad, OrderPicker, PastTales } from '../Tales';

/** The best person to put on an order: someone free in seclusion first, then whoever is best suited. */
export function bestFor(s: GameState, post: PostId): Disciple | undefined {
  // Not the only one on their order, if anyone else will do.
  const only = (d: Disciple) => Number(s.disciples.filter((o) => o.post === d.post).length === 1);
  return s.disciples
    .filter((d) => isAvailable(d) && !d.hallElder && d.post !== post && !POSTS[d.post].staysHome && (!POSTS[post].minRealm || d.realm !== 'qi') && !(['hunter', 'mission'].includes(post) && workBar(s, d)))
    .sort((a, b) => Number(b.post === 'none') - Number(a.post === 'none') || only(a) - only(b) || aptitude(b, post) - aptitude(a, post))[0];
}

export function ExplorePanel({ state, run }: PanelProps) {
  const open = useContext(OpenPlace);
  const [site, setSite] = useState<string | null>(null);
  const [party, setParty] = useState<string[]>([]);
  const [order, setOrder] = useState<PartyOrder>('together');
  const ground = state.policies.huntGround ?? 'demonWoods';
  const hunters = state.disciples.filter((d) => d.post === 'hunter');
  const went = (g: string) => hunters.filter((d) => isAvailable(d) && groundFor(state, d) === g).length;
  const gardeners = state.disciples.filter((d) => d.post === 'gardener');
  const herbs = gardeners.reduce((t, d) => t + Number(postForecast(state, d, 'gardener').short.replace(/[^\d.]/g, '') || 0), 0);
  const assign = (post: PostId) => {
    const d = bestFor(state, post);
    if (d) run((s) => setPost(s, d.id, post));
  };
  const free = state.disciples.filter((d) => isAvailable(d) && !d.hallElder && !POSTS[d.post].staysHome).sort((a, b) => Number(!!workBar(state, a)) - Number(!!workBar(state, b)));
  const chosen = party.map((id) => state.disciples.find((d) => d.id === id)).filter((d): d is Disciple => !!d && isAvailable(d));

  return (
    <div>
      <OnTheRoad state={state} />
      <h3>🌿 Herb garden</h3>
      {state.buildings.garden < 1 ? (
        <p className="small bad">The Herb Garden is gone (ruined or never built). Tap its ruins to rebuild it, or nobody can grow herbs.</p>
      ) : (
        <p className="small">
          Level {state.buildings.garden}. {gardeners.length ? `${gardeners.map((d) => d.name).join(', ')} grow about ${Math.round(herbs)} spirit herbs a month.` : 'Nobody is growing herbs: give someone the Herb gardener order.'}
          {' '}In store: <ItemLink id="herb">{state.items.herb ?? 0} 🌿</ItemLink>.{' '}
          <button className="small" disabled={!bestFor(state, 'gardener')} onClick={() => assign('gardener')}>➕ Add a gardener{bestFor(state, 'gardener') ? ` (${bestFor(state, 'gardener')!.name})` : ''}</button>
        </p>
      )}

      <h3>🗡️ Hunting grounds</h3>
      <p className="small muted">Demon hunters go out every day to the ground you choose and bring home stones, demon cores and that ground's ingredient. {hunters.length ? `Hunters: ${hunters.map((d) => d.name).join(', ')}.` : 'Nobody hunts yet.'}{' '}
        <button className="small" disabled={!bestFor(state, 'hunter')} onClick={() => assign('hunter')}>➕ Add a hunter{bestFor(state, 'hunter') ? ` (${bestFor(state, 'hunter')!.name})` : ''}</button>
      </p>
      <label className="small"><input type="checkbox" checked={!state.policies.huntStay} onChange={(e) => run((s) => setFetch(s, e.target.checked))} /> When an ingredient runs low, one hunter goes to its ground to fetch more</label>
      <ul className="list">
        {Object.entries(HUNT_GROUNDS).map(([id, g]) => {
          const lock = canHunt(state, id) ?? (state.renown < g.renown ? `Needs ${g.renown} renown.` : null);
          return (
            <li key={id} className={`storeRow ${lock ? 'unknown' : ''}`}>
              <span className="small">
                <b>👹 {g.label}</b> · rewards ×{g.reward}, danger ×{g.danger} · drops <ItemLink id={g.drop} />
                {lock && <span className="muted"> · 🔒 {lock}</span>}
              </span>
              {hunters.length > 0 && ground !== id && went(id) > 0 && <span className="small good">{went(id)} fetching</span>}
              {ground === id ? <span className="small good">Hunting here</span> : <button className="small" disabled={!!lock} onClick={() => run((s) => setHuntGround(s, id))}>Hunt here</button>}
            </li>
          );
        })}
      </ul>

      <h3>🧭 Explore the unknown</h3>
      <p className="small muted">Choose up to {EXPLORE_PARTY} disciples and send them out. Stronger parties bring back more; weak ones come home badly hurt, or not at all. The first party to explore a place finds something extra. On the way they may send a message talisman and wait for your decision.</p>
      <button onClick={() => open('market')}>🗣️ Buy rumours of new places</button>
      <ul className="list">
        {[...Object.entries(state.sites ?? {}), ...Object.entries(EXPLORE_SITES)].map(([id, x]) => {
          const lock = state.renown < x.renown ? `Needs ${x.renown} renown` : null;
          const away = state.parties.find((p) => p.kind === 'explore' && p.target === id);
          const known = (state.explored ?? []).includes(id);
          const bought = !!state.sites?.[id];
          return (
            <li key={id} className={`exploreRow ${lock ? 'unknown' : ''} ${site === id ? 'on' : ''}`}>
              <div className="small">
                <b>{x.icon} {x.label}</b> · {x.days} days · danger {x.danger[0]}–{x.danger[1]}{bought ? ' · 🗣️ a rumour you bought' : known ? '' : ' (never explored)'}
                <div className="muted">{x.text}</div>
                {!!x.sure?.length && <div>Said to be there: {x.sure.map((i) => <ItemLink key={i} id={i} />)}</div>}
                <div>May hold: {[...new Set(x.loot.items)].map((i) => <ItemLink key={i} id={i}>{ITEMS[i].icon}</ItemLink>)}</div>
              </div>
              {away ? <span className="small">🚶 Party out: back in {away.daysLeft} days</span>
                : lock ? <span className="small muted">🔒 {lock}</span>
                  : <button className="small" onClick={() => { setSite(site === id ? null : id); setParty([]); }}>{site === id ? 'Cancel' : 'Choose a party'}</button>}
              {bought && !away && site !== id && <button className="small" onClick={() => run((s) => dropSite(s, id))}>Forget it</button>}
              {site === id && !away && !lock && (
                <div className="partyPick">
                  {free.map((d) => (
                    <label key={d.id} className={`small ${workBar(state, d) ? 'off' : ''}`}>
                      <input type="checkbox" checked={party.includes(d.id)} disabled={!!workBar(state, d) || (!party.includes(d.id) && party.length >= EXPLORE_PARTY)}
                        onChange={(e) => setParty(e.target.checked ? [...party, d.id] : party.filter((p) => p !== d.id))} /> {d.name} ⚔️{Math.round(partyPower(state, [d], x.element))}{workBar(state, d) && <span className="muted"> · {workBar(state, d)}</span>}
                    </label>
                  ))}
                  {chosen.length > 0 && <Odds power={partyPower(state, chosen, x.element)} danger={x.danger} />}
                  <BondNote members={chosen} />
                  <OrderPicker value={order} onChange={setOrder} />
                  <button className="primary" disabled={!chosen.length} onClick={() => { if (run((s) => sendExplore(s, id, party, order))) { setSite(null); setParty([]); } }}>
                    🧭 Send {chosen.length || ''} to explore
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <PastTales state={state} />
    </div>
  );
}

/** Friends or rivals in the party, when it matters. */
export function BondNote({ members }: { members: Disciple[] }) {
  const k = Math.round((partyBond(members) - 1) * 100);
  if (!k) return null;
  return <p className={`small ${k > 0 ? 'good' : 'bad'}`}>{k > 0 ? `🤝 Friends in this party: +${k}% power.` : `💢 Rivals in this party: ${k}% power.`}</p>;
}

/** What to expect: the outcome at the low, middle and high end of the place's danger. */
function Odds({ power, danger }: { power: number; danger: [number, number] }) {
  const at = (dg: number) => OUTCOMES.find((o) => power / dg >= o.min)!.label;
  const mid = (danger[0] + danger[1]) / 2;
  return <p className="small">Party power {Math.round(power)}. Likely: <b>{at(mid)}</b> (easy day: {at(danger[0])}, bad day: {at(danger[1])}).</p>;
}
