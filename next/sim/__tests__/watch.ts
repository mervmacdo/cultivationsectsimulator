import { advanceDays, faceDeath, faceScar, finishHaul, seenIt, type GameState } from '..';
import { battleRound, escapeWith, escapees } from '../battle';

/** Days with a player watching who looks at each new thing, faces each loss and plays on. A battle holds the clock unless they fight. */
export function watchDays(s: GameState, days: number, fight = false): GameState {
  const end = s.day + days;
  while (s.day < end) {
    while (s.reveals?.length) s = (seenIt(s) as { state: GameState }).state;
    if (s.haul) s = (finishHaul(s, false) as { state: GameState }).state;
    while (s.reckonings?.length) s = ((s.reckonings[0].kind === 'death' ? faceDeath(s, 'quiet') : faceScar(s, 'walls')) as { state: GameState }).state;
    if (s.battle && fight) {
      s = structuredClone(s);
      while (!s.battle!.done) battleRound(s, s.battle!.next === 'spread' ? 'charge' : 'hold');
      if (s.battle!.done === 'fallen') escapeWith(s, escapees(s).slice(0, 5).map((d) => d.id));
      s.battle = undefined;
      continue;
    }
    const next = advanceDays(s, 1, { interactive: true });
    if (next.day === s.day) return s; // a tribulation or battle holds the clock
    s = next;
  }
  return s;
}
