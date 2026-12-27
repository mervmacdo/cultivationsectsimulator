// The answer to "did that do anything?": a card at the bottom of the screen after every order or choice,
// with before → after numbers, and a Watch button that takes the player to the disciple in the sect view.
import { useEffect } from 'react';
import type { Result } from './feedback';

const LIFE_MS = 9000;

export function ResultCard({ result, onWatch, onClose }: { result: Result | null; onWatch: (id: string) => void; onClose: () => void }) {
  useEffect(() => {
    if (!result) return;
    const t = setTimeout(onClose, result.ok ? LIFE_MS : LIFE_MS / 2);
    return () => clearTimeout(t);
  }, [result, onClose]);
  if (!result) return null;
  return (
    <div className={`resultCard ${result.ok ? '' : 'bad'}`} key={result.id} role="status" aria-live="polite">
      <div className="rcHead">
        <b>{result.ok ? '✓' : '✕'} {result.title}</b>
        <button className="link" aria-label="Close" onClick={onClose}>✕</button>
      </div>
      {result.lines.length > 0 && (
        <ul>
          {result.lines.map((l, i) => <li key={i}>{l}</li>)}
        </ul>
      )}
      {result.who && <button className="primary small" onClick={() => { onWatch(result.who!); onClose(); }}>👁 Watch in the sect</button>}
      <div className="rcTimer" />
    </div>
  );
}
