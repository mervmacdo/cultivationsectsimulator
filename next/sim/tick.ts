// The clock. advanceDays(state, n) returns a new state n days later.
import { discipleDay } from './ai';
import { tickEvents } from './events';
import { partiesDay } from './parties';
import { departures } from './realms';
import { lifespanDays } from './rules';
import { log } from './state';
import { mourn } from './memory';
import { meetPlaces } from './newthings';
import { pillDay, theftDay } from './pillclaim';
import { worldDay } from './world';
import { trialDay } from './ranks';
import { fallSect } from './fall';
import { patriarchDay } from './patriarch';
import { warDay } from './war';
import { PERMADEATH } from './data';
import type { GameState } from './types';

export interface TickOptions {
  /** Catching up time away: no deaths, desertions or poaching; events take their cautious option. */
  offline?: boolean;
  /** A player is watching: parties that call home wait for an answer, and attacks are fought live. */
  interactive?: boolean;
}

export function advanceDays(state: GameState, days: number, opts: TickOptions = {}): GameState {
  const s = structuredClone(state);
  for (let i = 0; i < days; i++) {
    if (opts.interactive && (s.reveals?.length || s.reckonings?.length || s.haul)) break; // something waits to be faced
    if (s.tribulation?.live || s.patriarch.trib || s.battle) break; // the world waits while the heavens strike or the walls are stormed
    step(s, !!opts.offline, !!opts.interactive);
  }
  return s;
}

function step(s: GameState, offline: boolean, interactive: boolean): void {
  s.day++;
  const live = interactive && !offline;
  patriarchDay(s, offline);
  worldDay(s, offline, live);
  warDay(s, offline, live);
  for (const d of [...s.disciples]) {
    discipleDay(s, d, offline);
    if (PERMADEATH && !offline && !d.partyId && d.ageDays > lifespanDays(d)) {
      s.disciples = s.disciples.filter((x) => x !== d);
      log(s, `${d.name} passes away of old age, having reached the end of their lifespan.`, 'bad');
      mourn(s, d, 'of old age');
    }
  }
  partiesDay(s, offline, live);
  departures(s);
  pillDay(s, offline);
  theftDay(s, offline);
  // Preparations end if the disciple is gone. The tribulation itself starts only on the patriarch's word.
  if (s.tribulation && !s.disciples.some((d) => d.id === s.tribulation!.discipleId)) s.tribulation = null;
  trialDay(s);
  tickEvents(s, offline, live);
  meetPlaces(s);
  if (!s.disciples.length && !s.parties.length) fallSect(s, 'empty');
}
