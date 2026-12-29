// What could hurt the sect soon, always on screen under the header. Tap one to go and do something about it.
import { threats, type GameState, type Threat } from '../sim';

export function DangerStrip({ state, onGo }: { state: GameState; onGo: (to: Threat['to']) => void }) {
  const list = threats(state);
  return (
    <div className="dangers" aria-label="Dangers">
      {list.length === 0 && <span className="danger0">🌿 No enemy in sight. It never lasts.</span>}
      {list.slice(0, 4).map((t) => <button key={t.id} className={`danger${t.level}`} onClick={() => onGo(t.to)}>{t.icon} {t.text}</button>)}
    </div>
  );
}
