// The herb garden's special beds: plants found outside are put in the ground and give more of themselves for good.
import { ITEMS, PLANTS, SPROUT } from './data';
import { chance, pick } from './rng';
import { addItem, log, note, pushNews, takeItem } from './state';
import type { Element, GameState } from './types';

/** Beds beside the spirit herb rows: four in a level 1 garden, one for every kind of plant from level 2. */
export const bedCount = (s: GameState): number => (s.buildings.garden > 0 ? Math.min(Object.keys(PLANTS).length, 2 + 2 * s.buildings.garden) : 0);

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

/** Mutates s. Perhaps a living plant comes home to the gardeners, whole to the sect. Kinds not yet grown come first.
 *  `how` is the sentence around it, with % for the plant. Returns what came. */
export function sprout(s: GameState, odds: number, how: string, element?: Element): string | undefined {
  if (!chance(s, odds)) return;
  const max = SPROUT.common + s.renown * SPROUT.perRenown;
  const all = Object.keys(PLANTS).filter((id) => ITEMS[id].value <= max);
  const near = all.filter((id) => PLANTS[id].element === element);
  const from = near.length ? near : all;
  const fresh = from.filter((id) => !(s.beds ?? []).some((b) => b?.plant === id));
  const id = pick(s, fresh.length ? fresh : from);
  addItem(s, id);
  log(s, how.replace('%', ITEMS[id].label), 'good');
  // Into the ground at once, before anyone brews it away.
  const gardener = s.disciples.find((d) => d.post === 'gardener' && !d.partyId && d.injuryDays <= 0);
  const empty = Array.from({ length: bedCount(s) }, (_, i) => i).find((i) => !s.beds?.[i]);
  if (gardener && empty !== undefined && fresh.includes(id)) plant(s, empty, id, gardener.name);
  return id;
}

/** Mutates s. A gardener fills one empty bed from the stores, then tends them all. Returns what ripened. */
export function tendBeds(s: GameState, by: string, work: number): string[] {
  const n = bedCount(s);
  const empty = Array.from({ length: n }, (_, i) => i).find((i) => !s.beds?.[i]);
  const seed = unplanted(s)[0];
  if (empty !== undefined && seed) plant(s, empty, seed, by);
  const ripe: string[] = [];
  for (const b of (s.beds ?? []).slice(0, n)) {
    if (!b) continue;
    b.grown += work * (1 + 0.5 * (s.buildings.garden - 1));
    if (b.grown < PLANTS[b.plant].days) continue;
    b.grown -= PLANTS[b.plant].days;
    for (let k = 0; k < PLANTS[b.plant].yield; k++) ripe.push(b.plant);
  }
  return ripe;
}
