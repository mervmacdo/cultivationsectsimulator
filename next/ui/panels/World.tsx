import { HOSTILE, TEMPER_TEXT, defence, power } from '../../sim';
import type { PanelProps } from '../common';
import { Diplomacy } from '../Diplomacy';

export function WorldPanel({ state, run }: PanelProps) {
  const top3 = state.disciples.map((d) => power(state, d)).sort((a, b) => b - a).slice(0, 3).reduce((a, b) => a + b, 0);
  return (
    <div>
      <p className="small">Your three strongest: ⚔️ <strong>{Math.round(top3)}</strong> · defence at home: 🛡️ <strong>{Math.round(defence(state))}</strong> · renown 📜 {state.renown}</p>
      <div className="cards">
        {state.rivals.map((r) => (
          <div key={r.id} className="card rival" style={{ borderLeftColor: r.color }}>
            <h4>{r.name}{r.ally ? ' 🤝' : ''}</h4>
            <div className="small">⚔️ {Math.round(r.strength)} · relation {Math.round(r.relation)}{' '}
              <span className={r.relation <= HOSTILE ? 'bad' : r.relation >= 30 ? 'good' : ''}>
                ({r.ally ? 'sworn ally' : r.relation <= HOSTILE ? 'hostile: raids, poaching' : r.relation >= 30 ? 'friendly' : 'neutral'})
              </span>
            </div>
            {r.temper && <p className="small muted">{r.patriarch}. {TEMPER_TEXT[r.temper]}</p>}
            <Diplomacy state={state} run={run} r={r} />
          </div>
        ))}
      </div>
    </div>
  );
}
