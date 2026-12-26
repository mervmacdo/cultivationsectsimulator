// The selected disciple: who they are, what they're doing right now, and the order buttons.
// An order is a standing order: they repeat it every day until you change it.
import { useState } from 'react';
import {
  BACKGROUNDS, ELEMENTS, POSTS, TALENTS, TRAITS, realmLabel, signatureText, affinityText, aptitude, dismiss, formSignature, power, realmIndex, setPost, signatureOptions,
  type Disciple, type PostId, type SignatureKind,
} from '../../sim';
import { ROBE } from '../art/World';
import { DiscipleHead, Kit, Mood, QiBar, Thought, activityText, type PanelProps } from '../common';

const ORDERS = Object.keys(POSTS) as PostId[];

export function SelectedPanel({ state, run, id, onSelect }: PanelProps & { id: string | null; onSelect: (id: string | null) => void }) {
  const d = state.disciples.find((x) => x.id === id);
  if (!d) {
    return (
      <div>
        <p className="muted">Click a disciple in the sect to see them and give orders.</p>
        <p className="small legend">
          <strong>Reading the sect:</strong> robe colour shows cultivation realm: white for Qi Condensation, blue for Foundation, gold for Core.
          The belt colour and carried item show the specialty (sword on the back, gourd for alchemy, disc for formations, fox for beast taming, red headband for body refining, yellow talisman). The badge shows realm and level; Foundation disciples glow gold and Core disciples orange. ✦ marks a heavenly root.
        </p>
        <div className="pickList">
          {state.disciples.map((x) => (
            <button key={x.id} className="pickRow" onClick={() => onSelect(x.id)}>
              <span className="robeDot" style={{ background: ROBE[x.realm], borderColor: TALENTS[x.talent].color }} />
              <strong>{x.name}</strong>
              <span className="muted small">{realmLabel(x)} · {POSTS[x.post].icon} {POSTS[x.post].label}{x.partyId ? ' · away' : ''}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div>
      <button className="backBtn" onClick={() => onSelect(null)}>← All disciples</button>
      <Detail d={d} state={state} run={run} />
    </div>
  );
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
      <Story d={d} />
      <SignatureBox d={d} state={state} run={run} />
      <h3>Standing order</h3>
      <p className="muted small">
        {away ? 'Away from the sect. Orders can change once they return.' : 'They repeat this every day until you change it, and cultivate morning and night. The % is how much better than average they work there, from talent, upbringing and root.'}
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
              <span>{info.label}</span>
              <Apt v={aptitude(d, p)} />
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

function Apt({ v }: { v: number }) {
  const pct = Math.round((v - 1) * 100);
  if (Math.abs(pct) < 5) return null;
  return <span className={`apt ${pct > 0 ? 'good' : 'bad'}`}>{pct > 0 ? '+' : ''}{pct}%</span>;
}

function Story({ d }: { d: Disciple }) {
  const bg = BACKGROUNDS[d.background];
  const given = d.name.split(' ')[1];
  const { thrives, struggles } = affinityText(d);
  return (
    <div className="story">
      <h3>{bg.label}</h3>
      <p className="small">{bg.story.replaceAll('{n}', given)}</p>
      <p className="small"><strong>Upbringing:</strong> {bg.perk}.</p>
      <p className="small">
        <strong>Root:</strong>{' '}
        {d.elements.map((e) => <span key={e} className="el" style={{ background: ELEMENTS[e].color }}>{ELEMENTS[e].icon} {ELEMENTS[e].label}</span>)}{' '}
        {d.elements.length === 1 ? 'A pure single root: cultivates fast, and things of its element work wonders.' : d.elements.length >= 3 ? 'A mixed root: slower, but few things clash with it.' : ''}
      </p>
      <p className="small">
        <strong>Thrives with</strong> {thrives.map((e) => ELEMENTS[e].icon + ' ' + ELEMENTS[e].label).join(', ') || 'nothing in particular'}
        {struggles.length > 0 && <> · <strong>struggles with</strong> {struggles.map((e) => ELEMENTS[e].icon + ' ' + ELEMENTS[e].label).join(', ')}</>}.{' '}
        <span className="muted">Pills, manuals, posts and secret realms carry elements: a match can give up to +60%, a clash −30%.</span>
      </p>
      <p className="small"><strong>Personality:</strong> {d.traits.map((t) => `${t} (${TRAITS[t]})`).join('; ')}</p>
    </div>
  );
}

function SignatureBox({ d, run }: PanelProps & { d: Disciple }) {
  const [names, setNames] = useState<Record<string, string>>({});
  const legacy = d.signature && d.signature.value === undefined;
  if (d.signature && !legacy) {
    return (
      <div className="sigBox">
        <h3>✴️ {d.signature.name}</h3>
        <p className="small">{ELEMENTS[d.signature.element].icon} {signatureText(d)}.</p>
      </div>
    );
  }
  if (realmIndex(d.realm) < 1) {
    return <p className="small muted">✴️ At Foundation Establishment {d.name.split(' ')[1]} can form a signature skill of their own, shaped by root, talent and upbringing.</p>;
  }
  return (
    <div className="sigBox ready">
      <h3>✴️ {legacy ? 'Choose their path again' : 'Form a signature skill'}</h3>
      <p className="small">
        {legacy
          ? `${d.name} formed the ${d.signature!.name} before every disciple had paths of their own. You can choose again once, from paths that fit them. Their current skill keeps working until you do.`
          : `These paths come from ${d.name.split(' ')[1]}'s root, talent, upbringing and personality; other disciples will see different ones. You can rename it. This cannot be changed later.`}
      </p>
      {signatureOptions(d).map((o) => (
        <div key={o.kind} className="sigOpt">
          <div className="small"><strong>{o.label}</strong></div>
          <input value={names[o.kind] ?? o.name} maxLength={40} aria-label="Skill name" onChange={(e) => setNames({ ...names, [o.kind]: e.target.value })} />
          <div className="small muted">{o.effect}</div>
          <button className="primary small" onClick={() => run((s) => formSignature(s, d.id, o.kind as SignatureKind, names[o.kind] ?? o.name))}>Choose this path</button>
        </div>
      ))}
    </div>
  );
}
