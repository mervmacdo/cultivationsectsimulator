import { SELL_WITHOUT_VAULT, equipTreasure, sellTreasure } from '../../sim';
import { type PanelProps } from '../common';

export function TreasuryPanel({ state, run }: PanelProps) {
  if (state.treasures.length === 0) {
    return <p className="empty">The treasury holds no treasures yet. The Abandoned Mine and Beast Ridge may yield some.</p>;
  }
  return (
    <div className="cards">
      {state.treasures.map((t) => {
        const holder = state.disciples.find((d) => d.treasureId === t.id);
        return (
          <div key={t.id} className="card">
            <h4>💎 {t.name}</h4>
            <div className="small">+{t.power} expedition power</div>
            <label className="small">
              Held by{' '}
              <select
                value={holder?.id ?? ''}
                disabled={!!holder?.expeditionId}
                onChange={(e) => run((s) => equipTreasure(s, t.id, e.target.value || null))}
              >
                <option value="">— the treasury —</option>
                {state.disciples.map((d) => (
                  <option key={d.id} value={d.id} disabled={!!d.expeditionId}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
            <button disabled={!!holder?.expeditionId} onClick={() => run((s) => sellTreasure(s, t.id))}>
              Sell · {Math.floor(t.value * SELL_WITHOUT_VAULT)} 💠
            </button>
          </div>
        );
      })}
    </div>
  );
}
