import { BEAST_CORE_VALUE, PILLS, brew, sellBeastCores, type PillId } from '../../sim';
import { type PanelProps } from '../common';

export function AlchemyPanel({ state, run }: PanelProps) {
  const room = state.buildings.alchemyRoom;
  return (
    <div>
      {room === 0 && <p className="empty">Build an Alchemy Room to brew pills.</p>}
      <div className="cards">
        {(Object.keys(PILLS) as PillId[]).map((id) => {
          const p = PILLS[id];
          return (
            <div key={id} className="card">
              <h4>
                {p.icon} {p.label} <span className="muted">× {state.pills[id]}</span>
              </h4>
              <div className="small">{p.effect}</div>
              <button
                disabled={room < p.alchemyLevel || state.resources.herbs < p.herbs}
                onClick={() => run((s) => brew(s, id))}
              >
                Brew · {p.herbs} 🌿
              </button>
            </div>
          );
        })}
      </div>
      <p className="muted small">Give pills to disciples from the Disciples tab. Foundation Pills are used at a breakthrough.</p>
      {state.resources.beastCores > 0 && (
        <p>
          🦴 {state.resources.beastCores} beast cores{' '}
          <button onClick={() => run(sellBeastCores)}>Sell all ({BEAST_CORE_VALUE} 💠 each)</button>
        </p>
      )}
    </div>
  );
}
