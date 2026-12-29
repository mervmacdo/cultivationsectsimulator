import { advanceDays, finishHaul, seenIt, type GameState } from '..';

/** Days with a player watching who looks at each new thing and plays on. */
export function watchDays(s: GameState, days: number): GameState {
  const end = s.day + days;
  while (s.day < end) {
    while (s.reveals?.length) s = (seenIt(s) as { state: GameState }).state;
    if (s.haul) s = (finishHaul(s, false) as { state: GameState }).state;
    const next = advanceDays(s, 1, { interactive: true });
    if (next.day === s.day) return s; // a tribulation or battle holds the clock
    s = next;
  }
  return s;
}
