// What could hurt the sect soon, always on screen under the header. Tap one to go and do something about it.
import { useState } from 'react';
import { threats, type BigEvent, type GameState, type Threat } from '../sim';

export function DangerStrip({ state, skip, onGo }: { state: GameState; /** The event the "next" strip already shows. */ skip?: BigEvent; onGo: (to: Threat['to']) => void }) {
  const [open, setOpen] = useState(false);
  const shown = skip?.kind === 'attack' ? [skip.eventId, skip.key.split('-')[0], skip.icon === '👹' ? 'tide' : undefined] : [];
  const list = threats(state).filter((t) => !shown.includes(t.id));
  if (!list.length && skip) return null;
  return (
    <div className={`dangers ${open ? 'open' : ''}`} aria-label="Dangers">
      {/* On a phone the warnings fold into their signs, or they would cover the sect. */}
      {list.length > 0 && <button className={`fold danger${Math.max(...list.map((t) => t.level))}`} aria-expanded={open} aria-label={`${list.length} warnings`} onClick={() => setOpen(!open)}>{list.slice(0, 4).map((t) => t.icon).join(' ')} {open ? '▴' : '▾'}</button>}
      {list.length === 0 && <span className="danger0">🌿 No enemy in sight. It never lasts.</span>}
      {list.slice(0, 4).map((t) => <button key={t.id} className={`danger${t.level}`} onClick={() => { setOpen(false); onGo(t.to); }}>{t.icon} {t.text}</button>)}
    </div>
  );
}
