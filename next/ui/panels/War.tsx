// The war in one card: how it stands, when they come again, and what can be done before then.
import { useState } from 'react';
import { WAR, campOdds, eventBar, homeDefence, isAvailable, monthlyCosts, patriarchReady, peacePrice, power, raidCamp, stonesValue, sueForPeace } from '../../sim';
import { ArmsButton } from '../Tales';
import type { PanelProps } from '../common';

export function WarCard({ state, run }: PanelProps) {
  const [ids, setIds] = useState<string[]>([]);
  const [yielding, setYielding] = useState(false);
  const w = state.war;
  if (!w) return null;
  const r = state.rivals.find((x) => x.id === w.rival);
  const force = Math.round(w.army * WAR.assaults[Math.min(w.fought, 2)]);
  const def = Math.round(homeDefence(state));
  const able = state.disciples.filter(isAvailable).sort((a, b) => Number(!!eventBar(state, a)) - Number(!!eventBar(state, b)) || power(state, b) - power(state, a));
  const team = ids.filter((id) => able.some((d) => d.id === id && !eventBar(state, d)));
  const toggle = (id: string) => setIds(team.includes(id) ? team.filter((x) => x !== id) : team.length < WAR.camp.party ? [...team, id] : team);
  return (
    <div className="event warCard">
      <div className="eventHead"><h4>⚔️ War with the {r?.name}</h4><span className="small">{w.won} won · {w.lost} lost · first to 2</span></div>
      <p className="small">Assault {w.fought + 1} comes in <b>{Math.max(0, w.next - state.day)} days</b>: about <b>{force}</b> against your <b className={def < force ? 'bad' : 'good'}>{def}</b>.{w.backed && ' The Black Sun Cult stands behind them.'} Every ten days the war eats about {Math.round(monthlyCosts(state) * WAR.supplies)} stones.{!patriarchReady(state) && <span className="bad"> You are in no state to fight beside them.</span>}</p>
      {w.raided === w.fought ? <p className="small muted">Their camp is on guard until the next assault.</p> : (
        <>
          <p className="small"><b>Raid their camp by night</b> with up to {WAR.camp.party}. Success cuts their army by {WAR.camp.cut * 100}%. Failure means wounds, or graves.</p>
          <ArmsButton state={state} run={run} />
          <div className="chips">{able.slice(0, 10).map((d) => <button key={d.id} className={team.includes(d.id) ? 'on' : ''} disabled={!!eventBar(state, d)} title={eventBar(state, d) ?? undefined} onClick={() => toggle(d.id)}>{d.name} ⚔️{Math.round(power(state, d))}{eventBar(state, d) && ` · ${eventBar(state, d)}`}</button>)}</div>
          <button className="primary" disabled={!team.length} onClick={() => { if (run((s) => raidCamp(s, team))) setIds([]); }}>🔥 Strike tonight{team.length ? ` (${Math.round(campOdds(state, team) * 100)}%)` : ''}</button>
        </>
      )}
      <button className="danger" disabled={stonesValue(state) < peacePrice(state)} onBlur={() => setYielding(false)} onClick={() => { if (!yielding) return setYielding(true); run(sueForPeace); }}>🏳️ {yielding ? 'Tap again to kneel' : `Sue for peace (${peacePrice(state)} stones, a fifth of your renown)`}</button>
    </div>
  );
}
