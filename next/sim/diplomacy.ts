// What the patriarch can do about a neighbouring sect: send gifts, and propose an alliance.
import { ALLIANCE, GIFT } from './data';
import { defence } from './rules';
import { stonesValue } from './stones';
import type { GameState, Rival } from './types';

/** What it takes for this sect to accept an alliance if you propose it. */
export function allianceNeeds(s: GameState, r: Rival): { text: string; done: boolean }[] {
  const respect = ALLIANCE.respect[r.temper ?? 'gentle'] * r.strength;
  const def = defence(s);
  return [
    { text: `Relation ${ALLIANCE.propose} or better (now ${Math.round(r.relation)})`, done: r.relation >= ALLIANCE.propose },
    ...((r.grudge ?? 0) > 0 ? [{ text: `Old grudges below ${ALLIANCE.maxGrudge} (now ${Math.round(r.grudge!)})`, done: r.grudge! < ALLIANCE.maxGrudge }] : []),
    ...(respect ? [{ text: `They respect only strength: defence ${Math.round(respect)} (now ${Math.round(def)})`, done: def >= respect }] : []),
    { text: `${ALLIANCE.cost} stones for the oath feast`, done: stonesValue(s) >= ALLIANCE.cost },
  ];
}

/** Days until this sect accepts another gift. */
export function giftWait(s: GameState, r: Rival): number {
  return Math.max(0, (r.giftDay ?? -GIFT.every) + GIFT.every - s.day);
}
