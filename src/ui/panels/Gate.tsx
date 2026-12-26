import { CANDIDATE_INTERVAL, RECRUIT_COST, capacity, recruit } from '../../sim';
import { DiscipleSummary, type PanelProps } from '../common';

export function GatePanel({ state, run }: PanelProps) {
  const full = state.disciples.length >= capacity(state);
  const nextIn = CANDIDATE_INTERVAL - (state.day % CANDIDATE_INTERVAL);
  return (
    <div>
      <p className="muted">
        New candidates in {nextIn} day{nextIn === 1 ? '' : 's'}; anyone not recruited leaves then. Higher renown brings
        more and better candidates.
        {full && ' The sect is full: upgrade the Main Hall for more room.'}
      </p>
      {state.candidates.length === 0 && <p className="empty">No one waits at the gate.</p>}
      <div className="cards">
        {state.candidates.map((c) => (
          <div key={c.id} className="card">
            <DiscipleSummary d={c} />
            <button
              className="primary"
              disabled={full || state.resources.stones < RECRUIT_COST}
              onClick={() => run((s) => recruit(s, c.id))}
            >
              Recruit · {RECRUIT_COST} 💠
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
