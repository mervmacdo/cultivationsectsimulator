// Expeditions as stories: the standing order they leave with, how a trip is going, and the tale when they return.
import { PARTY_ORDERS, callToArms, dateLabel, partyLabel, workBar, type GameState, type Party, type PartyOrder, type Tale } from '../sim';
import type { PanelProps } from './common';

/** Craftsmen stay at their work unless the patriarch calls everyone to arms for a war or special event. */
export function ArmsButton({ state, run }: PanelProps) {
  const busy = state.disciples.filter((d) => workBar(state, d) && !d.partyId).length;
  if (!busy && !state.arms) return null;
  return (
    <div className="arms small">
      <button className={state.arms ? 'on' : ''} aria-pressed={!!state.arms} onClick={() => run(callToArms)}>{state.arms ? '🔕 Back to work' : '🔔 Call to arms'}</button>
      <span className="muted">{state.arms ? 'Everyone may be chosen until the next event is over.' : `${busy} at their work and greyed out. Call to arms to choose them too.`}</span>
    </div>
  );
}

export function OrderPicker({ value, onChange }: { value: PartyOrder; onChange: (o: PartyOrder) => void }) {
  return (
    <div className="orderPick" role="radiogroup" aria-label="Standing order for the party">
      <div className="small"><b>Your order, if they can't reach you:</b></div>
      <div className="seg">
        {(Object.keys(PARTY_ORDERS) as PartyOrder[]).map((o) => (
          <button key={o} role="radio" aria-checked={value === o} className={value === o ? 'on' : ''} onClick={() => onChange(o)}>{PARTY_ORDERS[o].icon} {PARTY_ORDERS[o].label}</button>
        ))}
      </div>
      <div className="small muted">{PARTY_ORDERS[value].text}</div>
    </div>
  );
}

/** Parties on the road: how far along, what has happened, and whether they wait for you. */
export function OnTheRoad({ state }: { state: GameState }) {
  if (!state.parties.length) return null;
  return (
    <>
      <h3>🚶 On the road</h3>
      {state.parties.map((p) => <PartyStatus key={p.id} state={state} p={p} />)}
    </>
  );
}

export function PartyStatus({ state, p }: { state: GameState; p: Party }) {
  const waits = state.events.some((e) => e.kind === 'call' && e.ref === p.id);
  const names = p.memberIds.map((id) => state.disciples.find((d) => d.id === id)?.name).filter(Boolean).join(', ');
  return (
    <div className={`partyStatus small ${waits ? 'waits' : ''}`}>
      <b>{p.kind === 'errand' ? 'Market errand' : partyLabel(p)}</b>: {names}. {waits ? '📨 Waiting for your answer.' : `Back in ${p.daysLeft} day${p.daysLeft === 1 ? '' : 's'}.`}
      {p.order && !p.quiet && <div className="muted">{PARTY_ORDERS[p.order].icon} {PARTY_ORDERS[p.order].label}</div>}
      {p.story?.map((l, i) => <div key={i}>• {l}</div>)}
    </div>
  );
}

export function TaleBody({ tale }: { tale: Tale }) {
  return (
    <>
      <p className="small muted">{dateLabel(tale.day)} · {tale.members.join(', ')}</p>
      <ol className="taleLines">{tale.lines.map((l, i) => <li key={i}>{l}</li>)}</ol>
    </>
  );
}

export function TaleModal({ tale, onClose }: { tale: Tale; onClose: () => void }) {
  return (
    <div className="modalBack" onClick={onClose}>
      <div className="modal" role="dialog" aria-label="The story of the expedition" onClick={(e) => e.stopPropagation()}>
        <h3>{tale.good ? '🎉' : '🩸'} {tale.title}: {tale.outcome}</h3>
        <TaleBody tale={tale} />
        <button className="primary" onClick={onClose}>Welcome them home</button>
      </div>
    </div>
  );
}

export function PastTales({ state }: { state: GameState }) {
  const tales = [...(state.tales ?? [])].reverse();
  if (!tales.length) return null;
  return (
    <>
      <h3>📖 Tales of past expeditions</h3>
      {tales.map((t) => (
        <details key={t.id} className="small tale">
          <summary>{t.good ? '🎉' : '🩸'} {t.title}: {t.outcome}</summary>
          <TaleBody tale={t} />
        </details>
      ))}
    </>
  );
}
