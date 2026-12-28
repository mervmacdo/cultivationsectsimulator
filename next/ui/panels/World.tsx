import { HOSTILE, defence, power, type GameState } from '../../sim';

export function WorldPanel({ state }: { state: GameState }) {
  const top3 = state.disciples.map((d) => power(state, d)).sort((a, b) => b - a).slice(0, 3).reduce((a, b) => a + b, 0);
  return (
    <div>
      <p className="small">Your three strongest: ⚔️ <strong>{Math.round(top3)}</strong> · defence at home: 🛡️ <strong>{Math.round(defence(state))}</strong> · renown 📜 {state.renown}</p>
      <div className="cards">
        {state.rivals.map((r) => (
          <div key={r.id} className="card rival" style={{ borderLeftColor: r.color }}>
            <h4>{r.name}</h4>
            <div className="small">⚔️ {Math.round(r.strength)} · relation {Math.round(r.relation)}{' '}
              <span className={r.relation <= HOSTILE ? 'bad' : r.relation >= 30 ? 'good' : ''}>
                ({r.relation <= HOSTILE ? 'hostile: raids, poaching' : r.relation >= 30 ? 'friendly' : 'neutral'})
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
