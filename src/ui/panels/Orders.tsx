// Standing orders: the sect runs itself, within limits, while you're busy or away.
import {
  ELDER_LAYER, ROOT_LABEL, SITES, brewCost, setOrders, type Root, type SiteId,
} from '../../sim';
import { type PanelProps } from '../common';
import { HallControl, StipendControl } from './Duties';

const STOCK = [0, 2, 5, 10];
const ROOTS: Root[] = ['common', 'good', 'heavenly'];

export function OrdersPanel({ state, run }: PanelProps) {
  const o = state.orders;
  const set = (patch: Parameters<typeof setOrders>[1]) => run((s) => setOrders(s, patch));
  const room = state.buildings.alchemyRoom > 0;

  return (
    <div>
      <p className="small">
        Standing orders run every day, and keep running while you're away. Give each disciple a duty on the Sect tab;
        these orders cover the rest.
      </p>
      <StipendControl state={state} run={run} />
      <HallControl state={state} run={run} />

      <div className="cards">
        <div className={`card ${room ? '' : 'locked'}`}>
          <h4>💊 Keep Qi Gathering Pills stocked</h4>
          <div className="muted small">Brews from herbs whenever stock falls below the target ({brewCost(state, 'qiGathering')} 🌿 each).</div>
          <Seg value={o.qiPillStock} options={STOCK} disabled={!room} onPick={(n) => set({ qiPillStock: n })} />
        </div>
        <div className={`card ${room ? '' : 'locked'}`}>
          <h4>🩹 Keep Healing Pills stocked</h4>
          <div className="muted small">Same, for Healing Pills ({brewCost(state, 'healing')} 🌿 each).</div>
          <Seg value={o.healingPillStock} options={STOCK} disabled={!room} onPick={(n) => set({ healingPillStock: n })} />
        </div>
        <div className="card">
          <h4>🛏️ Heal the badly hurt</h4>
          <div className="muted small">Give a Healing Pill to anyone at home with 4 or more days of injury.</div>
          <Seg value={o.autoHeal ? 1 : 0} options={[0, 1]} labels={['Off', 'On']} onPick={(n) => set({ autoHeal: n === 1 })} />
        </div>
        <div className="card">
          <h4>🧺 Send idle disciples gathering</h4>
          <div className="muted small">
            Keeps one party out at a time from disciples on cultivation duty, weakest first, only when they are strong
            enough for the danger. Elders (Qi Condensation {ELDER_LAYER}+) stay home.
          </div>
          <select
            value={o.idleSite ?? ''}
            onChange={(e) => set({ idleSite: (e.target.value || null) as SiteId | null })}
          >
            <option value="">Off</option>
            {state.discovered.map((id) => (
              <option key={id} value={id}>
                {SITES[id].label} (danger {SITES[id].danger})
              </option>
            ))}
          </select>
        </div>
        <div className="card">
          <h4>⛩️ Recruit at the gate</h4>
          <div className="muted small">Take any candidate with at least this root, keeping 50 stones in reserve.</div>
          <select
            value={o.recruitMinRoot ?? ''}
            onChange={(e) => set({ recruitMinRoot: (e.target.value || null) as Root | null })}
          >
            <option value="">Off</option>
            {ROOTS.map((r) => (
              <option key={r} value={r}>
                {ROOT_LABEL[r]} root or better
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}

function Seg({
  value, options, labels, disabled, onPick,
}: { value: number; options: number[]; labels?: string[]; disabled?: boolean; onPick: (n: number) => void }) {
  return (
    <div className="seg">
      {options.map((n, i) => (
        <button key={n} className={value === n ? 'on' : ''} disabled={disabled} onClick={() => onPick(n)}>
          {labels?.[i] ?? (n === 0 ? 'Off' : n)}
        </button>
      ))}
    </div>
  );
}
