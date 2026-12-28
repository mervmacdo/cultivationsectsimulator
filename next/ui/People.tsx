// The people in a disciple's life, and what they will not forget.
import { MASTER, bondKind, bondOf, dateLabel, regard, type BondKind, type Disciple, type GameState } from '../sim';

const KIND: Record<BondKind, { icon: string; label: string }> = {
  master: { icon: '🍵', label: 'Master' }, student: { icon: '🌱', label: 'Student' }, friend: { icon: '🤝', label: 'Friend' }, rival: { icon: '💢', label: 'Rival' },
};
const ORDER: BondKind[] = ['master', 'student', 'friend', 'rival'];

export function People({ d, state, onSelect }: { d: Disciple; state: GameState; onSelect: (id: string) => void }) {
  const close = state.disciples
    .map((o) => ({ o, kind: o === d ? null : bondKind(d, o) }))
    .filter((x): x is { o: Disciple; kind: BondKind } => !!x.kind)
    .sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || Math.abs(bondOf(d, b.o)) - Math.abs(bondOf(d, a.o)));
  const r = Math.round(regard(d));
  const memories = [...(d.memories ?? [])].reverse();
  return (
    <div className="people">
      <h3>People and memories</h3>
      {close.length ? (
        <div className="bonds">
          {close.map(({ o, kind }) => (
            <button key={o.id} className={`bond bond-${kind}`} onClick={() => onSelect(o.id)}>{KIND[kind].icon} {o.name}<span className="fc">{KIND[kind].label}</span></button>
          ))}
        </div>
      ) : <p className="small muted">No close friends or rivals yet. Shared expeditions bring people together.</p>}
      {close.length > 0 && <p className="small muted">Friends fight 8% stronger side by side and may save each other's lives; rivals weaken a party. A student learns {Math.round(MASTER.qi * 100)}% faster while their master is home.</p>}
      {(d.driveDays ?? 0) > 0 && <p className="small good">🔥 Training fiercely: cultivates 25% faster for {d.driveDays} more days.</p>}
      <p className="small">
        What they think of you: <b className={r > 0 ? 'good' : r < 0 ? 'bad' : ''}>{r >= 15 ? 'devoted' : r > 0 ? 'grateful' : r === 0 ? 'no strong feelings' : r > -15 ? 'some resentment' : 'a deep grudge'}</b>
        {r !== 0 && <span className="muted"> ({r > 0 ? '+' : ''}{r} lasting loyalty)</span>}
      </p>
      {memories.length > 0 && (
        <ul className="memories small">
          {memories.map((m, i) => (
            <li key={i}><span>{m.icon}</span><span>{m.text} <span className="muted">{dateLabel(m.day)}</span>{m.regard !== 0 && <span className={m.regard > 0 ? 'good' : 'bad'}> {m.regard > 0 ? '+' : ''}{m.regard}</span>}</span></li>
          ))}
        </ul>
      )}
    </div>
  );
}
