import { BUILDINGS, buildCost, buildDays, startBuilding, type BuildingId } from '../../sim';
import { Bar, type PanelProps } from '../common';

export function BuildingsPanel({ state, run }: PanelProps) {
  const c = state.construction;
  return (
    <div>
      {c && (
        <div className="construction">
          🔨 Building {BUILDINGS[c.building].label} level {state.buildings[c.building] + 1}: {c.daysLeft} day
          {c.daysLeft === 1 ? '' : 's'} left
          <Bar value={buildDays(state, c.building) - c.daysLeft} max={buildDays(state, c.building)} />
        </div>
      )}
      <div className="cards">
        {(Object.keys(BUILDINGS) as BuildingId[]).map((id) => {
          const b = BUILDINGS[id];
          const lvl = state.buildings[id];
          const cost = buildCost(state, id);
          return (
            <div key={id} className="card">
              <h4>
                {b.icon} {b.label} <span className="muted">Lv {lvl}</span>
              </h4>
              <div className="small">{b.effect} per level</div>
              <button
                disabled={!!c || state.resources.stones < cost}
                onClick={() => run((s) => startBuilding(s, id))}
              >
                {lvl === 0 ? 'Build' : 'Upgrade'} · {cost} 💠 · {buildDays(state, id)} days
              </button>
            </div>
          );
        })}
      </div>
      <p className="muted small">One construction at a time. Each level costs double the last and adds renown.</p>
    </div>
  );
}
