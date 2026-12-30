// What could hurt the sect soon, always on screen under the header. Tap one to go and do something about it.
import { threats, type BigEvent, type GameState, type Threat } from '../sim';

export function DangerStrip({ state, skip, onGo }: { state: GameState; /** The event the "next" strip already shows. */ skip?: BigEvent; onGo: (to: Threat['to']) => void }) {
  const shown = skip?.kind === 'attack' ? [skip.eventId, skip.key.split('-')[0], skip.icon === '👹' ? 'tide' : undefined] : [];
  const list = threats(state).filter((t) => !shown.includes(t.id));
  if (!list.length && skip) return null;
  return (
    <div className="dangers" aria-label="Dangers">
      {list.length === 0 && <span className="danger0">🌿 No enemy in sight. It never lasts.</span>}
      {list.slice(0, 4).map((t) => <button key={t.id} className={`danger${t.level}`} onClick={() => onGo(t.to)}>{t.icon} {t.text}</button>)}
    </div>
  );
}
