import { BUILDINGS, build, buildCost, buildDays, healRate, canBuild, stonesValue, type BuildingId } from '../../sim';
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
            <div key={b} id={`bld-${b}`} className="card">
              <h4>{info.icon} {info.label} <span className="muted">Lv {lvl}</span></h4>
              <div className="small">{info.text}</div>
              {state.lost?.includes(b) && <div className="small bad">🏚️ Destroyed. Rebuild it to use it again.</div>}
              {b === 'infirmary' && lvl > 0 && <div className="small good">The injured heal {Math.round(healRate(state) * 100) / 100}× as fast. Patients: {state.disciples.filter((d) => d.injuryDays > 0 && !d.partyId).length}. Physicians: {state.disciples.filter((d) => d.post === 'healer').length}.</div>}
              <button disabled={!!c || maxed || !!locked || gated || stonesValue(state) < cost} onClick={() => run((s) => build(s, b))}>
                {maxed ? 'Highest level' : locked ? `🔒 ${locked}` : gated ? 'Upgrade the Main Hall first' : `${lvl ? 'Upgrade' : state.lost?.includes(b) ? 'Rebuild' : 'Build'} · ${cost} 💠 · ${buildDays(state, b)} days`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
