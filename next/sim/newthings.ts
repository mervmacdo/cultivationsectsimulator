// New things: anything met for the first time stops the clock until the patriarch has looked at it.
// Keys: item:<id>, made:<id> (the first one the sect made itself), ground:<id>, site:<id>, realm:<id>.
import { EXPLORE_SITES, HUNT_GROUNDS, ITEMS } from './data';
import { canHunt } from './ranks';
import { meet } from './state';
import type { GameState } from './types';

/** Mutates s. Places that have just come within reach or been heard of. */
export function meetPlaces(s: GameState): void {
  for (const [id, g] of Object.entries(HUNT_GROUNDS)) if (!canHunt(s, id) && s.renown >= g.renown) meet(s, `ground:${id}`);
  for (const [id, x] of Object.entries(EXPLORE_SITES)) if (s.renown >= x.renown) meet(s, `site:${id}`);
  for (const c of s.calendar) if (c.kind === 'realm' && s.day >= c.announce) meet(s, `realm:${c.ref}`);
}

/** Mutates s. Everything the sect already has, uses or can make counts as known, so none of it is announced. */
export function knowAll(s: GameState): void {
  const has = Object.keys(s.items).filter((id) => ITEMS[id]);
  const ids = [
    ...has,
    ...has.flatMap((id) => (s.items[id] > 0 && ITEMS[id].makes ? [ITEMS[id].makes!] : [])),
    ...s.disciples.flatMap((d) => [d.method, ...d.skills, ...(d.bag ?? []), ...(d.weapon ? [d.weapon] : []), ...(d.learning ? [d.learning.item] : [])]),
  ];
  for (const id of ids) meet(s, `item:${id}`);
  for (const id of s.doneRealms) meet(s, `realm:${id}`);
  meetPlaces(s);
  s.reveals = [];
  s.craftMode = {};
}
