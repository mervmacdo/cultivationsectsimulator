// Pending events, shown above every tab so a choice is never missed.
import { useState } from 'react';
import { chooseEvent, eventView, type GameState, type ActionResult } from '../sim';

export function Events({ state, run }: { state: GameState; run: (fn: (s: GameState) => ActionResult) => boolean }) {
  const [idx, setIdx] = useState(0);
  if (!state.events.length) return null;
  // One at a time, so a pile of events doesn't push the sect off a phone screen.
  const i = Math.min(idx, state.events.length - 1);
  const n = state.events.length;
  return (
    <div className="events">
      {[state.events[i]].map((e) => {
        const v = eventView(state, e);
        const left = e.expires - state.day;
        return (
          <div key={e.id} className="event">
            <div className="eventHead">
              <h4>{v.title}</h4>
              <span className="muted small">
                {left} day{left === 1 ? '' : 's'} to decide
                {n > 1 && (
                  <button className="link" onClick={() => setIdx((i + 1) % n)}>
                    {' '}· {i + 1} of {n} ›
                  </button>
                )}
              </span>
            </div>
            <p className="small">{v.text}</p>
            <div className="eventOpts">
              {v.options.map((o, i) => (
                <button key={i} disabled={!!o.disabled} title={o.disabled} onClick={() => run((s) => chooseEvent(s, e.id, i))}>
                  {o.label}
                  {o.disabled && <span className="why"> · {o.disabled}</span>}
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
