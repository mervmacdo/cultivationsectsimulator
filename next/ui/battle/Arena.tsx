// Holds the painted battlefield. The engine loads only when a fight starts; if a phone can't run it,
// `onReady(null)` lets the fight go on in words.
import { useEffect, useRef, useState } from 'react';
import type { Bars, Director } from './director';
import { isMuted, music, startSound, toggleMute } from './sound';
import './battle.css';

export function Arena({ onReady, onBars, busy }: { onReady: (d: Director | null) => void; onBars?: (b: Bars) => void; busy: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const director = useRef<Director | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'failed'>('loading');
  const [muted, setMuted] = useState(isMuted);
  const calls = useRef({ onReady, onBars });
  calls.current = { onReady, onBars };
  useEffect(() => {
    let gone = false;
    void (async () => {
      try {
        const { Director } = await import('./director');
        const d = await Director.open(host.current!, (b) => calls.current.onBars?.(b));
        if (gone) return d.close();
        director.current = d;
        setState('ok');
        music(true);
        calls.current.onReady(d);
      } catch (e) {
        console.warn('The painted battle could not start:', e);
        if (!gone) { setState('failed'); calls.current.onReady(null); }
      }
    })();
    return () => { gone = true; music(false); director.current?.close(); director.current = null; };
  }, []);
  useEffect(() => { if (!busy && director.current) director.current.st.hurry = 1; }, [busy]);
  if (state === 'failed') return <p className="small muted">The painted battlefield could not open on this device. The battle goes on in words below.</p>;
  return (
    <div className="bstage">
      <div ref={host} className="bhost" />
      {state === 'loading' && <div className="bload">The armies gather…</div>}
      <button className="bmute" aria-pressed={muted} onClick={() => { startSound(); setMuted(toggleMute()); }}>{muted ? '🔇 Sound off' : '🔊 Sound on'}</button>
      {busy && state === 'ok' && <button className="bskip" onClick={() => { if (director.current) director.current.st.hurry = 5; }}>⏩ Hurry</button>}
    </div>
  );
}
