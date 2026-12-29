// The event is over: what it brought, who gets it, and what the sect has become. The clock waits.
import { ITEMS, bigEvents, canUse, crafterPost, daysTo, finishHaul, giveFromHaul, orderOne, power, sectStrength, shareOf, wanters, type GameState } from '../sim';
import type { PanelProps } from './common';
import { bestFor } from './panels/Explore';
import { LoopSteps } from './panels/NextEvent';

export function HaulScene({ state, run, onNext }: PanelProps & { onNext: () => void }) {
  const h = state.haul;
  if (!h) return null;
  const items = Object.entries(h.items).sort(([a], [b]) => ITEMS[b].value - ITEMS[a].value);
  const lost = h.names.filter((n) => !state.disciples.some((d) => d.name === n));
  const hurt = state.disciples.filter((d) => h.memberIds.includes(d.id) && d.injuryDays > 0);
  const share = shareOf(h);
  const next = bigEvents(state).find((e) => e.kind !== 'auction');
  const done = (s: boolean) => { if (run((x) => finishHaul(x, s), true)) onNext(); };
  return (
    <div className="modalBack haul">
      <div className="modal" role="dialog" aria-label="Share the spoils">
        <LoopSteps at={3} />
        <h2>{h.good ? '🎉' : '🩸'} {h.outcome}: {h.title}</h2>
        {h.lines.map((l, i) => <p key={i} className="small">{l}</p>)}
        {lost.length > 0 && <p className="bad"><b>🕯️ {lost.join(', ')} did not come home.</b></p>}
        {hurt.length > 0 && <p className="small bad">🤕 Wounded: {hurt.map((d) => `${d.name} (${d.injuryDays} days)`).join(', ')}.</p>}

        <h3>What the sect gains</h3>
        <p>{h.stones > 0 ? `💠 +${h.stones} stones ` : h.stones < 0 ? `💠 ${h.stones} stones ` : ''}{h.renown ? `📜 ${h.renown > 0 ? '+' : ''}${h.renown} renown` : ''}{!h.stones && !h.renown && !items.length && !h.given.length ? 'Nothing but the lesson.' : ''}</p>
        {items.map(([id, n]) => <HaulItem key={id} state={state} run={run} id={id} n={n} fresh={!!h.fresh?.includes(`item:${id}`)} />)}
        {h.given.map((g, i) => <p key={i} className="small good">✓ {g}</p>)}

        <Growth state={state} />
        {next && <p className="small neNext">{next.icon} <b>Next: {next.label}</b>, in {daysTo(state, next)} days.</p>}
        <div className="haulEnd">
          {share > 0 && h.good && <button className="primary big" onClick={() => done(true)}>🤝 Share {share} stones with those who went<span className="hintLine">Mood +12, loyalty +6 for each</span></button>}
          <button className={share > 0 && h.good ? 'big' : 'primary big'} onClick={() => done(false)}>{share > 0 && h.good ? '🏯 Keep it all for the sect' : 'On to the next'}</button>
        </div>
      </div>
    </div>
  );
}

function HaulItem({ state, run, id, n, fresh }: PanelProps & { id: string; n: number; fresh: boolean }) {
  const it = ITEMS[id];
  const want = wanters(state, id);
  // Those who won it first, then anyone else at home it would help.
  const who = [...want, ...state.disciples.filter((d) => !want.includes(d) && canUse(d, id)).sort((a, b) => power(state, b) - power(state, a))].filter((d) => canUse(d, id)).slice(0, 4);
  const maker = it.makes && !state.disciples.some((d) => d.post === crafterPost(id)) ? bestFor(state, crafterPost(id)) : undefined;
  return (
    <div className="haulItem">
      <div><b>{it.icon} {it.label}{n > 1 ? ` ×${n}` : ''}</b> {fresh && <span className="newTag">NEW</span>}<div className="small muted">{it.text}</div></div>
      {who.length > 0 && (
        <div className="haulWho">
          {who.map((d) => (
            <button key={d.id} onClick={() => run((s) => giveFromHaul(s, d.id, id), true)}>
              🎁 {d.name}
              <span className="hintLine">{it.kind === 'artifact' ? `power ${Math.round(power(state, d))} → ${Math.round(power(state, { ...d, weapon: id }))}` : 'will study it'}{want.includes(d) ? ' · helped win it' : ''}</span>
            </button>
          ))}
        </div>
      )}
      {want.length > 1 && <div className="small muted">{want.slice(0, 3).map((d) => d.name).join(' and ')} both want it. Whoever is passed over will remember.</div>}
      {it.makes && state.craftMode?.[id] === 'hold' && <button onClick={() => run((s) => orderOne(s, id, maker?.id), true)}>{ITEMS[it.makes].icon} Have the first {ITEMS[it.makes].label} made{maker ? ` (by ${maker.name})` : ''}</button>}
      {it.makes && state.craftMode?.[id] === 'once' && <div className="small good">✓ The first {ITEMS[it.makes].label} is ordered.</div>}
    </div>
  );
}

function Growth({ state }: { state: GameState }) {
  const now = sectStrength(state);
  const was = state.mark;
  if (!was) return null;
  const up = now - was.strength;
  const people = state.disciples.length - was.disciples;
  return (
    <div className="growth">
      <b>Since the last event, {state.day - was.day} days ago</b>
      <div className="gRow"><span>Your four strongest together</span><b>{was.strength} → {now} <span className={up >= 0 ? 'good' : 'bad'}>({up >= 0 ? '+' : ''}{up})</span></b></div>
      {people !== 0 && <div className="gRow"><span>Disciples</span><b>{was.disciples} → {state.disciples.length}</b></div>}
    </div>
  );
}
