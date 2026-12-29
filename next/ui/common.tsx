import type { ActionResult, Disciple, GameState } from '../sim';
import { BACKGROUNDS, ELEMENTS, ITEMS, POSTS, RANK_LABEL, REALMS, TALENTS, TRAITS, ageYears, ambitionText, qiFor, rankOf, realmLabel, recoveryDays, rootName } from '../sim';
import { Portrait } from './art/Portrait';
import { ItemLink } from './ItemSheet';

export interface PanelProps {
  state: GameState;
  run: (fn: (s: GameState) => ActionResult, quiet?: boolean) => boolean;
}

export function Bar({ value, max, className = '' }: { value: number; max: number; className?: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className={`bar ${className}`}>
      <div style={{ width: `${pct}%` }} />
    </div>
  );
}

export function activityText(d: Disciple, s: GameState): string {
  switch (d.activity) {
    case 'away': return '🗺️ Away';
    case 'resting': return `🤕 ${s.buildings.infirmary > 0 ? 'In the infirmary' : 'Recovering'} (${recoveryDays(s, d)}d)`;
    case 'idle': return '💤 Idle';
    case 'working': return `${POSTS[d.post].icon} ${POSTS[d.post].label}`;
    default: return '🧘 Cultivating';
  }
}

export function Mood({ d }: { d: Disciple }) {
  const m = d.mood;
  const face = m >= 75 ? '😊' : m >= 50 ? '🙂' : m >= 30 ? '😐' : '😠';
  return <span title={`Mood ${Math.round(m)}, loyalty ${Math.round(d.loyalty)}`}>{face} {Math.round(d.loyalty)}</span>;
}

export function DiscipleHead({ d, size = 64 }: { d: Disciple; size?: number }) {
  return (
    <div className="dsum">
      <div className="portrait"><Portrait d={d} size={size} /></div>
      <div className="dinfo">
        <div className="dname">
          <strong>{d.name}</strong> <span className={`root root-${d.root}`} title={rootName(d)}>{d.elements.map((e) => ELEMENTS[e].icon).join('')} {rootName(d).replace(/ root$/, '')}</span>
        </div>
        <div className="pathline">
          <span className="path" style={{ background: TALENTS[d.talent].color }}>{TALENTS[d.talent].label}</span>
          <span className="muted small">{RANK_LABEL[rankOf(d)]} · age {ageYears(d)}</span>
        </div>
        <div className="small bgline">{BACKGROUNDS[d.background]?.label}</div>
        <div className="muted small">
          {realmLabel(d)} · 🧠{d.comprehension} 💪{d.constitution} 🍀{d.luck}
        </div>
        <div className="traits">
          {d.traits.map((t) => (
            <span key={t} className="trait" title={TRAITS[t]}>{t}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

export function QiBar({ d }: { d: Disciple }) {
  return (
    <div className="qi">
      <Bar value={d.qi} max={qiFor(d)} className="qibar" />
      <span className="small muted">{REALMS[d.realm].label} {d.layer}/9</span>
    </div>
  );
}

export function Thought({ d }: { d: Disciple }) {
  return <div className="thought">“{d.thought}”</div>;
}

export function Kit({ d }: { d: Disciple }) {
  return (
    <div className="small kit">
      <span className="gear"><b>Weapon</b> {d.weapon ? <><ItemLink id={d.weapon} /> (+{ITEMS[d.weapon].power})</> : 'none yet'}</span>
      <span className="gear"><b>Manual</b> <ItemLink id={d.method} /></span>
      <span className="gear"><b>Arts learnt</b> {d.skills.length ? d.skills.map((k) => <ItemLink key={k} id={k} />) : 'none yet'}</span>
      {d.signature && <span className="sig">✴️ {d.signature.name}</span>}
      {(d.boosts?.wolfBlood ?? 0) > 0 && <span>🔴 Wolf blood {d.boosts!.wolfBlood}d</span>}
      {(d.boosts?.mushroom ?? 0) > 0 && <span>🟢 Mushroom pill {d.boosts!.mushroom}d</span>}
      {d.bottleneck && <span className="bad">🧱 {d.bottleneck.kind === 'major' ? 'Great bottleneck' : 'Bottleneck'}: cultivation stalled. {d.bottleneck.kind === 'major' ? 'Meridian Opening Pill or Dao Fruit' : 'Heart Clarity Pill'}, a won battle or expedition, your guidance (boon) or a flash of insight can break it.</span>}
      {['alchemist', 'smith', 'talisman', 'scripture'].includes(d.post) && <span>⚒️ Craft mastery {Math.floor(d.craftSkill ?? 0)}/50</span>}
      {d.partyId === 'captive' && <span className="bad">⛓️ held captive</span>}
      {d.learning && <span>📖 learning {ITEMS[d.learning.item].label} ({Math.ceil(d.learning.days)}d)</span>}
      {d.ambition && <span>🎯 wants to {ambitionText(d)}</span>}
    </div>
  );
}

export const fmt = (n: number) => Math.round(n).toLocaleString();
