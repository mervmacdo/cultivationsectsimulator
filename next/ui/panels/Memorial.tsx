// The Ancestral Hill: who died and how, and the defeats cut into the stele beside them.
import { LESSONS, REALMS, ageYears, burnIncense, dateLabel, incenseWait } from '../../sim';
import { Portrait } from '../art/Portrait';
import type { PanelProps } from '../common';

const RITE = { grand: '🏮 Buried with lanterns and the whole sect walking behind', vow: '🩸 Vengeance was sworn over this grave', quiet: 'Buried quietly at dusk' };

export function MemorialPanel({ state, run }: PanelProps) {
  const graves = [...(state.graves ?? [])].reverse();
  const scars = [...(state.scars ?? [])].reverse();
  const wait = incenseWait(state);
  return (
    <div className="memorial">
      <h3>🪦 The Ancestral Hill</h3>
      {graves.length === 0 ? <p className="small muted">The hill above the river is bare grass. No disciple has died here yet.</p> : (
        <button disabled={wait > 0} onClick={() => run(burnIncense)}>🕯️ {wait ? `Burn incense again in ${wait} days` : 'Burn incense for the dead (everyone\'s mood +4)'}</button>
      )}
      {graves.map((g) => (
        <div key={g.id} className="graveCard">
          <div className="shade"><Portrait d={g.d} size={56} /></div>
          <div className="small">
            <strong>{g.d.name}</strong>{g.heir && ' 👑'} <span className="muted">{REALMS[g.d.realm].label} {g.d.layer} · {ageYears(g.d)} years</span>
            <div>Died {g.how}, {dateLabel(g.day)}.</div>
            {g.deeds.map((t, i) => <div key={i} className="muted deed">{t}</div>)}
            {g.rite && <div className="muted">{RITE[g.rite]}</div>}
          </div>
        </div>
      ))}
      <h3>🗿 The Stele of Defeats</h3>
      {scars.length === 0 ? <p className="small muted">Blank stone, for now.</p> : scars.map((x) => (
        <div key={x.id} className="scarCard small">
          <strong>{x.icon} {x.title}</strong> <span className="muted">{dateLabel(x.day)}</span>
          <div>{x.text}</div>
          {x.lesson && <div className="lesson">"{LESSONS[x.lesson].label}."</div>}
        </div>
      ))}
    </div>
  );
}
