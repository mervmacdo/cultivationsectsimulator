// Building and raising: the button every building carries.
import { useState } from 'react';
import { BUILDINGS, build, buildCost, buildDays, buildRefund, cancelBuild, type BuildingId } from '../../sim';
import { upgradeBar } from '../places';
import { type PanelProps } from '../common';

export function Raise({ state, run, b }: PanelProps & { b: BuildingId }) {
  const [sure, setSure] = useState(false);
  const lvl = state.buildings[b];
  const c = state.construction;
  if (c?.building === b) {
    return (
      <div className="raising small">
        🏗️ {lvl ? `Rising to level ${lvl + 1}` : 'Being built'}: {c.daysLeft} days left
        <div className="bar"><div style={{ width: `${(1 - c.daysLeft / c.total) * 100}%` }} /></div>
        <button className="danger" onClick={() => (sure ? (run((s) => cancelBuild(s)), setSure(false)) : setSure(true))} onBlur={() => setSure(false)}>
          {sure ? 'Tap again to stop' : '✕ Stop building'} · {buildRefund(state)} 💠 back
        </button>
      </div>
    );
  }
  const why = upgradeBar(state, b);
  const maxed = lvl >= BUILDINGS[b].max;
  return (
    <button className="raise" disabled={!!why} onClick={() => run((s) => build(s, b))}>
      <b>{maxed ? '✓ Highest level' : `${lvl ? `⬆️ Raise to level ${lvl + 1}` : state.lost?.includes(b) ? '🔨 Rebuild' : '🔨 Build'}`}</b>
      {!maxed && <span>{buildCost(state, b)} 💠 · {buildDays(state, b)} days</span>}
      {why && !maxed && <span className="why">{why}</span>}
    </button>
  );
}
