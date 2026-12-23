// The duty roster: give each disciple a standing job. They do it every day on their own.
import {
  ALLOWANCE_OPTIONS, ALLOWANCE_QI, ARTIFACT_CRAFT, DUTIES, PILL_CRAFT, SCROLL_RENOWN_CRAFT, TALISMAN_CRAFT, PATHS,
  dutySpeed, setDuty, setOrders, status, type Disciple, type Duty, type GameState,
} from '../../sim';
import { type PanelProps } from '../common';

const ALL = Object.keys(DUTIES) as Duty[];
const CRAFT_GOAL: Partial<Record<Duty, number>> = {
  alchemy: PILL_CRAFT, artifacts: ARTIFACT_CRAFT, talismans: TALISMAN_CRAFT, scrolls: SCROLL_RENOWN_CRAFT,
};

export function DutySelect({ state, d, run }: PanelProps & { d: Disciple }) {
  return (
    <select
      className="dutySelect"
      value={d.duty}
      aria-label={`Duty for ${d.name}`}
      onChange={(e) => run((s) => setDuty(s, d.id, e.target.value as Duty))}
    >
      {ALL.map((k) => (
        <option key={k} value={k} disabled={k === 'alchemy' && state.buildings.alchemyRoom < 1}>
          {DUTIES[k].icon} {DUTIES[k].label}
          {DUTIES[k].affinity.includes(d.path) ? ' ★' : ''}
          {k === 'alchemy' && state.buildings.alchemyRoom < 1 ? ' (needs Alchemy Room)' : ''}
        </option>
      ))}
    </select>
  );
}

export function dutyProgress(d: Disciple): string | null {
  if (d.duty === 'training') return `Mastery ${Math.floor(d.mastery)}/50`;
  const goal = CRAFT_GOAL[d.duty];
  return goal ? `${Math.floor((d.craft / goal) * 100)}% to next` : null;
}

export function AllowanceControl({ state, run }: PanelProps) {
  const home = state.disciples.filter((d) => status(d) === 'cultivating').length;
  return (
    <div className="allowance">
      <div>
        <strong>💠 Daily allowance</strong>{' '}
        <span className="muted small">
          stones per disciple per day, +{Math.round(ALLOWANCE_QI * 100)}% qi each. Costs{' '}
          {state.orders.allowance * home} 💠/day now.
        </span>
      </div>
      <div className="seg">
        {ALLOWANCE_OPTIONS.map((n) => (
          <button key={n} className={state.orders.allowance === n ? 'on' : ''} onClick={() => run((s) => setOrders(s, { allowance: n }))}>
            {n === 0 ? 'None' : `${n} 💠`}
          </button>
        ))}
      </div>
    </div>
  );
}

export function DutyRoster({ state, run }: PanelProps) {
  if (!state.disciples.length) return null;
  const counts = ALL.map((k) => [k, state.disciples.filter((d) => d.duty === k).length] as const).filter(([, n]) => n);
  return (
    <div className="roster">
      <h3>Duties</h3>
      <p className="muted small">
        Assign each disciple a job. They do it every day by themselves, and still cultivate a little. ★ marks a duty that
        suits their path (50% faster).
      </p>
      <AllowanceControl state={state} run={run} />
      <div className="rosterCounts small">
        {counts.map(([k, n]) => (
          <span key={k} title={DUTIES[k].description}>
            {DUTIES[k].icon} {DUTIES[k].label} × {n}
          </span>
        ))}
        {state.resources.talismans > 0 && <span>📜 {state.resources.talismans} talismans ready</span>}
      </div>
      <ul className="rosterList">
        {state.disciples.map((d) => (
          <RosterRow key={d.id} state={state} d={d} run={run} />
        ))}
      </ul>
      <details className="small muted">
        <summary>What each duty does</summary>
        <ul>
          {ALL.map((k) => (
            <li key={k}>
              {DUTIES[k].icon} <strong>{DUTIES[k].label}</strong>: {DUTIES[k].description}
              {DUTIES[k].affinity.length > 0 && ` Suits ${DUTIES[k].affinity.map((p) => PATHS[p].label).join(', ')}.`}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

function RosterRow({ state, d, run }: { state: GameState; d: Disciple; run: PanelProps['run'] }) {
  const away = status(d) !== 'cultivating';
  const prog = dutyProgress(d);
  return (
    <li>
      <span className="rosterName">
        <span className="dot" style={{ background: PATHS[d.path].color }} />
        <strong>{d.name}</strong>
        <span className="muted small">
          {' '}
          {PATHS[d.path].label}
          {dutySpeed(d) > 1 ? ' ★' : ''}
          {away ? ' · away' : prog ? ` · ${prog}` : ''}
        </span>
      </span>
      <DutySelect state={state} d={d} run={run} />
    </li>
  );
}
