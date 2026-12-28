// The duty roster: give each disciple a standing job. They do it every day on their own.
import {
  STIPEND_OPTIONS, PURSE_QI, PURSE_DAILY, RANK_LABEL, HALL_PRICES, ARTIFACT_CRAFT, DUTIES, PILL_CRAFT, SCROLL_RENOWN_CRAFT, TALISMAN_CRAFT, PATHS,
  dutySpeed, rankOf, setDuty, setOrders, status, type Disciple, type Duty, type GameState, type Rank,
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

const RANKS: Rank[] = ['outer', 'inner', 'core'];

export function StipendControl({ state, run }: PanelProps) {
  const st = state.orders.stipend;
  const monthly = state.disciples.reduce((n, d) => n + st[rankOf(d)], 0);
  return (
    <div className="allowance">
      <div>
        <strong>💠 Monthly stipend</strong>{' '}
        <span className="muted small">
          paid on the 1st into each disciple's purse. They burn {PURSE_DAILY} a day for +{Math.round(PURSE_QI * 100)}% cultivation.
          Costs {monthly} 💠 a month now.
        </span>
      </div>
      {RANKS.map((r) => (
        <div key={r} className="stipendRow">
          <span className="small">{RANK_LABEL[r]}</span>
          <div className="seg">
            {STIPEND_OPTIONS.map((n) => (
              <button key={n} className={st[r] === n ? 'on' : ''} onClick={() => run((s) => setOrders(s, { stipend: { ...s.orders.stipend, [r]: n } }))}>
                {n === 0 ? 'None' : n}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

const HALL_ITEMS = [
  { key: 'qiGathering', label: `💊 Qi Gathering Pills (${HALL_PRICES.qiGathering} pts)` },
  { key: 'healing', label: `🩹 Healing Pills (${HALL_PRICES.healing} pts)` },
  { key: 'foundation', label: `🌕 Foundation Pills (${HALL_PRICES.foundation} pts)` },
  { key: 'treasures', label: '💎 Treasures in the vault (1.5 pts per power)' },
] as const;

export function HallControl({ state, run }: PanelProps) {
  return (
    <div className="allowance">
      <div>
        <strong>🏅 Contribution Hall</strong>{' '}
        <span className="muted small">
          Disciples earn points from posts and expeditions and buy what you allow here for themselves, from the sect's stock.
        </span>
      </div>
      <div className="hallList">
        {HALL_ITEMS.map((it) => (
          <label key={it.key} className="small">
            <input
              type="checkbox"
              checked={state.orders.hall[it.key]}
              onChange={(e) => run((s) => setOrders(s, { hall: { ...s.orders.hall, [it.key]: e.target.checked } }))}
            />{' '}
            {it.label}
          </label>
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
      <h3>Posts</h3>
      <p className="muted small">
        Give each disciple a post. Everyone cultivates every day on their own; a post costs 15% of that, seclusion adds
        25%. ★ marks a post that suits their path (50% faster).
      </p>
      <StipendControl state={state} run={run} />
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
        <summary>What each post does</summary>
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
