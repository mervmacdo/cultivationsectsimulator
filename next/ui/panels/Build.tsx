import { BUILDINGS, build, buildCost, buildDays, canBuild, stonesValue, type BuildingId } from '../../sim';
import { RankCard } from './Rank';
import { type PanelProps } from '../common';

export function BuildPanel({ state, run }: PanelProps) {
  const c = state.construction;
  return (
    <div>
      <RankCard state={state} run={run} />
      {c && <p className="small">🏗️ Building {BUILDINGS[c.building].label}: {c.daysLeft} days left.</p>}
      <div className="cards">
        {(Object.keys(BUILDINGS) as BuildingId[]).map((b) => {
          const info = BUILDINGS[b];
          const lvl = state.buildings[b];
          const cost = buildCost(state, b);
          const maxed = lvl >= info.max;
          const locked = !maxed ? canBuild(state, b) : null;
          const gated = b !== 'hall' && lvl >= state.buildings.hall + 1;
          return (
            <div key={b} className="card">
              <h4>{info.icon} {info.label} <span className="muted">Lv {lvl}</span></h4>
              <div className="small">{info.text}</div>
              <button disabled={!!c || maxed || !!locked || gated || stonesValue(state) < cost} onClick={() => run((s) => build(s, b))}>
                {maxed ? 'Highest level' : locked ? `🔒 ${locked}` : gated ? 'Upgrade the Main Hall first' : `${lvl ? 'Upgrade' : 'Build'} · ${cost} 💠 · ${buildDays(state, b)} days`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
