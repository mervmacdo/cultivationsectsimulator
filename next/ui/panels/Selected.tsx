// The selected disciple: who they are, what they're doing right now, and the order buttons.
// An order is a standing order: they repeat it every day until you change it.
import { useState } from 'react';
import { POSTS, dismiss, power, realmIndex, setPost, type Disciple, type PostId } from '../../sim';
import { DiscipleHead, Kit, Mood, QiBar, Thought, activityText, type PanelProps } from '../common';

const ORDERS = Object.keys(POSTS) as PostId[];

export function SelectedPanel({ state, run, id, onSelect }: PanelProps & { id: string | null; onSelect: (id: string) => void }) {
  const d = state.disciples.find((x) => x.id === id);
  if (!d) {
    return (
      <div>
        <p className="muted">Click a disciple in the sect to see them and give orders.</p>
        <p className="small legend">
          <strong>Reading the sect:</strong> robe colour and item show the specialty (🗡️ sword on the back, gourd for alchemy, disc for formations, fox for beast taming, red headband for body refining, yellow talisman).
          The sash shows rank: white outer, blue inner, red core, gold elder. The badge shows realm and level; Foundation disciples glow gold and Core disciples orange. ✦ marks a heavenly root.
        </p>
        <div className="pickList">
          {state.disciples.map((x) => (
            <button key={x.id} onClick={() => onSelect(x.id)}>{POSTS[x.post].icon} {x.name}</button>
          ))}
        </div>
      </div>
    );
  }
  return <Detail d={d} state={state} run={run} />;
}

function Detail({ d, state, run }: PanelProps & { d: Disciple }) {
  const [confirm, setConfirm] = useState(false);
  const away = !!d.partyId;
  return (
    <div>
      <DiscipleHead d={d} size={72} />
      <QiBar d={d} />
      <div className="row small">
        <span>{activityText(d)}</span>
        <span title="Power">⚔️ {Math.round(power(state, d))}</span>
        <span title="Contribution points">🏅 {Math.floor(d.contribution)}</span>
        <span title="Own stones">👛 {d.purse}</span>
        <Mood d={d} />
      </div>
      <Thought d={d} />
      {d.fx && d.fx.length > 0 && <div className="small good">Today: {d.fx.join(', ')}</div>}
      <Kit d={d} />
      <h3>Standing order</h3>
      <p className="muted small">
        {away ? 'Away from the sect. Orders can change once they return.' : 'They repeat this every day until you change it, and cultivate morning and night. ★ suits their talent (+50%).'}
      </p>
      <div className="orders">
        {ORDERS.map((p) => {
          const info = POSTS[p];
          const low = info.minRealm && realmIndex(d.realm) < realmIndex(info.minRealm);
          const nob = info.needs && state.buildings[info.needs] < 1;
          return (
            <button
              key={p}
              className={`order ${d.post === p ? 'on' : ''}`}
              disabled={away || !!low}
              title={info.text}
              onClick={() => run((s) => setPost(s, d.id, p))}
            >
              <span className="oicon">{info.icon}</span>
              <span>{info.label}{info.suits.includes(d.talent) ? ' ★' : ''}</span>
              {nob && <span className="why">needs building</span>}
              {low && <span className="why">Foundation+</span>}
            </button>
          );
        })}
      </div>
      <p className="small orderText">{POSTS[d.post].icon} {POSTS[d.post].text}</p>
      <button className="danger small" onClick={() => (confirm ? run((s) => dismiss(s, d.id)) : setConfirm(true))} onBlur={() => setConfirm(false)}>
        {confirm ? 'Click again to dismiss' : 'Dismiss from the sect'}
      </button>
    </div>
  );
}
