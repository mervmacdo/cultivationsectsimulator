// A death or a great failure stops the clock until the patriarch has faced it and chosen what follows.
import { LESSONS, REALMS, ageYears, dateLabel, faceDeath, faceScar, ritePrice, stonesValue, type Scar } from '../sim';
import { Portrait } from './art/Portrait';
import type { PanelProps } from './common';

export function Reckoning({ state, run }: PanelProps) {
  const r = state.reckonings?.[0];
  if (!r) return null;
  if (r.kind === 'scar') {
    const x = state.scars?.find((y) => y.id === r.id);
    return (
      <div className="modalBack reckoning defeat">
        <div className="modal" role="dialog" aria-label="A defeat">
          <div className="bigIcon">{x?.icon ?? '🥀'}</div>
          <h3>{x?.title ?? 'A defeat'}</h3>
          <p className="small">{x?.text}</p>
          <p className="small muted">This will be cut into the Stele of Defeats. What words do you leave under it?</p>
          <div className="eventOpts">
            {(Object.keys(LESSONS) as NonNullable<Scar['lesson']>[]).map((k) => (
              <button key={k} onClick={() => run((s) => faceScar(s, k))}>{LESSONS[k].icon} "{LESSONS[k].label}."<span className="hintLine">{LESSONS[k].text}</span></button>
            ))}
          </div>
        </div>
      </div>
    );
  }
  const graves = (state.graves ?? []).filter((g) => r.ids.includes(g.id));
  const killer = state.rivals.find((x) => graves.some((g) => g.killer === x.id));
  const price = ritePrice(graves);
  return (
    <div className="modalBack reckoning">
      <div className="modal" role="dialog" aria-label="A death in the sect">
        <div className="small muted">🕯️ {dateLabel(r.day)}</div>
        {graves.slice(0, 4).map((g) => (
          <div key={g.id} className="fallen">
            <div className="shade"><Portrait d={g.d} size={graves.length > 1 ? 64 : 104} /></div>
            <h3>{g.d.name}{g.heir ? ', your heir,' : ''} is dead</h3>
            <p className="small">They died {g.how}, {ageYears(g.d)} years old, at {REALMS[g.d.realm].label} {g.d.layer}.</p>
            {graves.length === 1 && g.deeds.map((t, i) => <p key={i} className="small muted deed">{t}</p>)}
          </div>
        ))}
        {graves.length > 4 && <p className="small">And {graves.length - 4} more: {graves.slice(4).map((g) => g.d.name).join(', ')}.</p>}
        <div className="eventOpts">
          <button disabled={stonesValue(state) < price} onClick={() => run((s) => faceDeath(s, 'grand'))}>🏮 A grand funeral ({price} stones)<span className="hintLine">The sect sees that you honour the dead: mood +12, loyalty +6</span></button>
          {killer && <button onClick={() => run((s) => faceDeath(s, 'vow'))}>🩸 Swear vengeance on the {killer.name}<span className="hintLine">Everyone trains fiercely for 40 days. Their hatred grows, and war comes closer</span></button>}
          <button onClick={() => run((s) => faceDeath(s, 'quiet'))}>🪦 Bury them quietly<span className="hintLine">No cost. No words</span></button>
        </div>
      </div>
    </div>
  );
}
