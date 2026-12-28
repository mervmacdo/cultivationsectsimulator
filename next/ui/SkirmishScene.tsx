// A fight on the road, shown when a travelling party draws swords. The rules have already decided it.
import { useState } from 'react';
import { closeSkirmish } from '../sim';
import { Arena } from './battle/Arena';
import { startSound } from './battle/sound';
import type { PanelProps } from './common';

export function SkirmishScene({ state, run }: PanelProps) {
  const k = state.skirmish;
  const [over, setOver] = useState(false);
  if (!k) return null;
  return (
    <div className="tribScene" role="dialog" aria-label="A fight on the road" onPointerDown={startSound}>
      <div className="tribCard battle road">
        <div className="tribHead"><strong>⚔️ {k.title}</strong><span>{k.place}</span></div>
        <Arena busy={!over} onReady={(d) => { if (!d) setOver(true); else void d.skirmish(state, k).then(() => setOver(true)); }} />
        {over && <><p>{k.text}</p><button className="primary wide" onClick={() => run(closeSkirmish)}>Continue the journey</button></>}
      </div>
    </div>
  );
}
