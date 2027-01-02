// The herb garden's special beds: plants found outside are put in the ground and give more of themselves for good.
import { ITEMS, PLANTS } from './data';
import { log, note, pushNews, takeItem } from './state';
import type { GameState } from './types';

/** Beds beside the spirit herb rows: three in a level 1 garden, one more per level. */
export const bedCount = (s: GameState): number => (s.buildings.garden > 0 ? s.buildings.garden + 2 : 0);

/** Mutates s. Puts one plant from the stores in the ground. Whatever grew there is dug up. */
export function plant(s: GameState, i: number, id: string, by?: string): void {
  takeItem(s, id);
  s.beds = [...(s.beds ?? [])];
  s.beds[i] = { plant: id, grown: 0 };
  const text = `${by ? `${by} plants` : 'You have the gardeners plant'} a ${ITEMS[id].label} in the herb garden. It gives ${PLANTS[id].yield > 1 ? `${PLANTS[id].yield} at a time` : 'one'} each time it ripens.`;
  log(s, text, 'good');
  note(s, id, text);
  if (by) pushNews(s, ITEMS[id].icon, text);
}

/** Plants in store that grow in no bed yet, rarest first. */
export const unplanted = (s: GameState): string[] => Object.keys(PLANTS)
  .filter((id) => (s.items[id] ?? 0) > 0 && !(s.beds ?? []).some((b) => b?.plant === id))
  .sort((a, b) => ITEMS[b].value - ITEMS[a].value);

/** Mutates s. A gardener fills one empty bed from the stores, then tends them all. Returns what ripened. */
export function tendBeds(s: GameState, by: string, work: number): string[] {
  const n = bedCount(s);
  const empty = Array.from({ length: n }, (_, i) => i).find((i) => !s.beds?.[i]);
  const seed = unplanted(s)[0];
  if (empty !== undefined && seed) plant(s, empty, seed, by);
  const ripe: string[] = [];
  for (const b of (s.beds ?? []).slice(0, n)) {
    if (!b) continue;
    b.grown += work;
    if (b.grown < PLANTS[b.plant].days) continue;
    b.grown -= PLANTS[b.plant].days;
    for (let k = 0; k < PLANTS[b.plant].yield; k++) ripe.push(b.plant);
  }
  return ripe;
}
