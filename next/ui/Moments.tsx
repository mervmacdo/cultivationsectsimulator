// Things that need you, shown above every tab: pending events and a tribulation being prepared.
import { ItemLink } from './ItemSheet';
import { useState } from 'react';
import {
  NEXT_REALM, REALMS, TRIBULATION, TRIBULATION_PILL, chooseEvent, endurance, eventView, isAvailable, realmIndex,
  beginBreakthrough, breakthroughNeeds, cancelBreakthrough, setTribulation, survivalOdds, tribulationShield,
} from '../sim';
import { type PanelProps } from './common';
import { Portrait } from './art/Portrait';

/** What can't wait comes first: people on the road, raids, the pill. */
const FIRST = ['war', 'call', 'bandits', 'raid', 'creditors', 'theft', 'pillClaim'];
const urgency = (kind: string) => (FIRST.includes(kind) ? FIRST.indexOf(kind) : FIRST.length);

/** `hide`: kinds already answered elsewhere on the screen (the Next event screen shows attacks itself). */
export function Events({ state, run, hide = [] }: PanelProps & { hide?: string[] }) {
  const [idx, setIdx] = useState(0);
  const events = state.events.filter((e) => !hide.includes(e.kind));
  if (!events.length) return null;
  const i = Math.min(idx, events.length - 1);
  const e = [...events].sort((a, b) => urgency(a.kind) - urgency(b.kind))[i];
  const v = eventView(state, e);
  const left = e.expires - state.day;
  // Faces of those it is about, for the choices between people.
  const faces = ['call', 'pillClaim', 'theft', 'apprentice', 'quarrel'].includes(e.kind)
    ? (e.ids ?? [e.a, e.b]).map((id) => state.disciples.find((d) => d.id === id)).filter((d) => !!d)
    : [];
  return (
    <div className="event">
      <div className="eventHead">
        <h4>{v.title}</h4>
        <span className="muted small">
          {left} day{left === 1 ? '' : 's'} to decide
          {events.length > 1 && <button className="link" onClick={() => setIdx((i + 1) % events.length)}> · {i + 1} of {events.length} ›</button>}
        </span>
      </div>
      {faces.length > 0 && (
        <div className="faces">
          {faces.map((d) => <figure key={d.id}><Portrait d={d} size={44} /><figcaption>{d.name}</figcaption></figure>)}
        </div>
      )}
      <p className="small eventText">{v.text}</p>
      <div className="eventOpts">
        {v.options.map((o, k) => (
          <button key={k} disabled={!!o.disabled} onClick={() => run((s) => chooseEvent(s, e.id, k))}>
            {o.label}{o.hint && <span className="hintLine">{o.hint}</span>}{o.disabled && <span className="why"> · {o.disabled}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

export function TribulationCard({ state, run }: PanelProps) {
  const t = state.tribulation;
  if (!t || t.live) return null;
  const d = state.disciples.find((x) => x.id === t.discipleId);
  if (!d) return null;
  const next = NEXT_REALM[d.realm]!;
  const pill = TRIBULATION_PILL[d.realm];
  const protectors = state.disciples.filter((x) => x.id !== d.id && isAvailable(x) && realmIndex(x.realm) >= 1);
  const carries = !!d.bag?.includes(pill);
  const odds = survivalOdds(state, t);
  const shield = tribulationShield(state, t);
  const missing = breakthroughNeeds(state, d).filter((n) => !n.done);
  return (
    <div className="event trib">
      <div className="eventHead">
        <h4>⚡ {d.name}'s tribulation: {REALMS[next].label}</h4>
        <span className="small muted">Waits for your word</span>
      </div>
      <p className="small">
        {TRIBULATION.waves[next]} waves of about {TRIBULATION.waveDamage[next]} damage each. {d.name} can endure {endurance(d)}. Your support absorbs {Math.round(shield * 100)}% of every wave.
        Estimated survival: <strong className={odds >= 0.7 ? 'good' : odds < 0.4 ? 'bad' : ''}>{Math.round(odds * 100)}%</strong>.
      </p>
      <div className="tribOpts small">
        <label>
          <input type="checkbox" checked={t.usePill || carries} disabled={carries || (!t.usePill && (state.items[pill] ?? 0) < 1)}
            onChange={(e) => run((s) => setTribulation(s, { usePill: e.target.checked }))} />{' '}
          <ItemLink id={pill} /> (−30%) · {carries ? 'they carry their own' : `have ${state.items[pill] ?? 0}`}{!carries && (state.items[pill] ?? 0) < 1 ? ' · tap the name to see how to get one' : ''}
        </label>
        <label>
          🛡️ Protector (−25%):{' '}
          <select value={t.protectorId ?? ''} onChange={(e) => run((s) => setTribulation(s, { protectorId: e.target.value || null }))}>
            <option value="">None</option>
            {protectors.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          {!protectors.length && <span className="muted"> needs a Foundation disciple at home</span>}
        </label>
        <span>🔆 Gathering array Lv {state.buildings.array} (−{Math.min(30, state.buildings.array * 6)}%) · 🌀 formation master {state.disciples.some((x) => x.post === 'formation' && isAvailable(x)) ? 'on duty (−10%)' : 'none'}</span>
        <span>
          📜 Talismans (−5% each, up to 4): have {state.items.talismanCharge ?? 0}{' '}
          {[0, 1, 2, 3, 4].map((n) => (
            <button key={n} className={t.talismans === n ? 'on' : ''} disabled={n > (state.items.talismanCharge ?? 0)} onClick={() => run((s) => setTribulation(s, { talismans: n }))}>{n}</button>
          ))}
        </span>
      </div>
      {missing.length > 0 && <p className="small bad">Not ready any more: {missing.map((n) => n.text.toLowerCase()).join(', ')}.</p>}
      <div className="eventOpts">
        <button className="primary" disabled={missing.length > 0} onClick={() => run(beginBreakthrough)}>⚡ Begin now ({Math.round(odds * 100)}% to survive)</button>
        <button onClick={() => run(cancelBreakthrough)}>Not yet</button>
      </div>
    </div>
  );
}
