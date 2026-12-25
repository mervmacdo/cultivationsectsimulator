// The clock. advanceDays(state, n) returns a new state n days later.
import { discipleDay } from './ai';
import { tickEvents } from './events';
import { partiesDay } from './parties';
import { lifespanDays } from './rules';
import { log } from './state';
import { resolveTribulation } from './tribulation';
import { worldDay } from './world';
import { PERMADEATH } from './data';
import type { GameState } from './types';

export interface TickOptions {
  /** Catching up time away: no deaths, desertions or poaching; events take their cautious option. */
  offline?: boolean;
}

export function advanceDays(state: GameState, days: number, opts: TickOptions = {}): GameState {
  const s = structuredClone(state);
  for (let i = 0; i < days; i++) step(s, !!opts.offline);
  return s;
}

function step(s: GameState, offline: boolean): void {
  s.day++;
  worldDay(s, offline);
  for (const d of [...s.disciples]) {
    discipleDay(s, d, offline);
    if (PERMADEATH && !offline && !d.partyId && d.ageDays > lifespanDays(d)) {
      s.disciples = s.disciples.filter((x) => x !== d);
      log(s, `${d.name} passes away of old age, having reached the end of their lifespan.`, 'bad');
    }
  }
  partiesDay(s, offline);
  if (s.tribulation && s.day >= s.tribulation.day) resolveTribulation(s, offline);
  tickEvents(s, offline);
}
