import type { ActionResult, Disciple, GameState } from '../sim';
import { PATHS, ROOT_LABEL, TRAITS, qiNeeded, realmLabel, status, ageYears } from '../sim';
import { Portrait, RANK_LABEL, rankOf } from './art/Portrait';

export interface PanelProps {
  state: GameState;
  run: (fn: (s: GameState) => ActionResult) => boolean;
}

export function Bar({ value, max, className = '' }: { value: number; max: number; className?: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className={`bar ${className}`}>
      <div style={{ width: `${pct}%` }} />
    </div>
  );
}

const STATUS_LABEL = { cultivating: '🧘 Cultivating', expedition: '🗺️ Away', recovering: '🤕 Recovering' };

export function statusText(d: Disciple): string {
  const st = status(d);
  if (st === 'recovering') return `${STATUS_LABEL[st]} (${d.injuryLabel}, ${d.injuryDays}d)`;
  return STATUS_LABEL[st];
}

export function DiscipleSummary({ d }: { d: Disciple }) {
  return (
    <div className="dsum">
      <div className="portrait">
        <Portrait d={d} size={76} />
      </div>
      <div className="dinfo">
      <div className="dname">
        <strong>{d.name}</strong> <span className={`root root-${d.root}`}>{ROOT_LABEL[d.root]} root</span>
      </div>
      <div className="pathline">
        <span className="path" style={{ background: PATHS[d.path].color }}>{PATHS[d.path].label}</span>
        <span className="muted small">{RANK_LABEL[rankOf(d)]} · {PATHS[d.path].description}</span>
      </div>
      <div className="muted">
        {realmLabel(d)} · age {ageYears(d)} · 🧠{d.comprehension} 💪{d.constitution} 🍀{d.luck}
      </div>
      <div className="traits">
        {d.traits.map((t) => (
          <span key={t} className="trait" title={TRAITS[t].description}>
            {TRAITS[t].label}
          </span>
        ))}
      </div>
      </div>
    </div>
  );
}

export function QiBar({ d }: { d: Disciple }) {
  const need = qiNeeded(d);
  return (
    <div className="qi">
      <Bar value={d.qi} max={need} className="qibar" />
      <span className="muted small">
        Qi {Math.floor(d.qi)} / {need}
      </span>
    </div>
  );
}
