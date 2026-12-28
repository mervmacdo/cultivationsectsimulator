// The Foundation breakthrough roll, shared by the player's action and the disciple's own request.
import { BREAKTHROUGH } from './config';
import { rand } from './rng';
import { breakthroughChance } from './rules';
import { advanceAmbition, injure, log } from './state';
import type { Disciple, GameState } from './types';

/** Mutates s. Assumes the disciple is ready and the pill, if used, is in stock. */
export function rollBreakthrough(s: GameState, d: Disciple, usePill: boolean): boolean {
  if (usePill) s.pills.foundation--;
  const p = breakthroughChance(d, usePill);
  const roll = rand(s);
  if (roll < p) {
    d.realm = 'foundation';
    d.layer = 1;
    d.qi = 0;
    d.loyalty = Math.min(100, d.loyalty + 5);
    s.renown += BREAKTHROUGH.renown;
    advanceAmbition(s, d, 'breakthrough');
    log(s, `${d.name} breaks through to Foundation Establishment! The valley trembles.`, 'good');
    return true;
  }
  d.qi = Math.floor(d.qi / 2);
  if (roll >= BREAKTHROUGH.deviationRoll) {
    injure(d, BREAKTHROUGH.deviationDays, 'qi deviation');
    log(s, `${d.name} suffers a qi deviation and is crippled for a year.`, 'bad');
  } else {
    injure(d, BREAKTHROUGH.injuryDays, 'failed breakthrough');
    log(s, `${d.name} fails the breakthrough, losing half their qi.`, 'bad');
  }
  return false;
}
