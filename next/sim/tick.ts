// The clock. advanceDays(state, n) returns a new state n days later.
import { discipleDay } from './ai';
import { tickEvents } from './events';
import { partiesDay } from './parties';
import { lifespanDays } from './rules';
import { log } from './state';
import { mourn } from './memory';
import { pillDay, theftDay } from './pillclaim';
import { resolveTribulation, startTribulation } from './tribulation';
import { worldDay } from './world';
import { trialDay } from './ranks';
import { fallSect } from './fall';
import { PERMADEATH } from './data';
import type { GameState } from './types';

export interface TickOptions {
  /** Catching up time away: no deaths, desertions or poaching; events take their cautious option. */
  offline?: boolean;
  /** A player is watching: tribulations play out live instead of resolving at once. */
  interactive?: boolean;
}

export function advanceDays(state: GameState, days: number, opts: TickOptions = {}): GameState {
  const s = structuredClone(state);
  for (let i = 0; i < days; i++) {
    if (s.tribulation?.live) break; // the world waits while the heavens strike
    step(s, !!opts.offline, !!opts.interactive);
  }
  return s;
}

function step(s: GameState, offline: boolean, interactive: boolean): void {
  s.day++;
  worldDay(s, offline);
  for (const d of [...s.disciples]) {
    discipleDay(s, d, offline);
    if (PERMADEATH && !offline && !d.partyId && d.ageDays > lifespanDays(d)) {
      s.disciples = s.disciples.filter((x) => x !== d);
      log(s, `${d.name} passes away of old age, having reached the end of their lifespan.`, 'bad');
      mourn(s, d, 'of old age');
    }
  }
  partiesDay(s, offline, interactive && !offline);
  pillDay(s, offline);
  theftDay(s, offline);
  if (s.tribulation && s.day >= s.tribulation.day) {
    if (interactive && !offline) startTribulation(s);
    else resolveTribulation(s, offline);
  }
  trialDay(s);
  tickEvents(s, offline);
  if (!s.disciples.length && !s.parties.length) fallSect(s, 'empty');
}
