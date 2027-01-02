// Rumours: three are for sale at the Jade Lake market each month. Each one bought puts a place on the map that
// nobody has explored. Cheap talk is sometimes only talk.
import { EXPLORE_PARTY, EXPLORE_SITES, ITEMS, MAP_POS, PLANTS, POSTS, RUMOUR, RUMOUR_NAMES, RUMOUR_PLACES, TELLERS, type ExploreSite } from './data';
import { workBar } from './realms';
import { partyPower } from './rules';
import { chance, pick, rand, randInt } from './rng';
import { newId } from './state';
import type { GameState, Rumour } from './types';

/** A place by its id, whether everyone knows of it or it was bought as a rumour. */
export const siteOf = (s: GameState, id: string): ExploreSite | undefined => EXPLORE_SITES[id] ?? s.sites?.[id];

/** Recipes, plans and patterns the sect lacks and could still find, easiest first. */
export const unknownCrafts = (s: GameState): string[] => Object.keys(ITEMS)
  .filter((id) => ITEMS[id].makes && ITEMS[id].value < RUMOUR.secret && !(s.items[id] ?? 0))
  .sort((a, b) => ITEMS[a].value - ITEMS[b].value);

/** Mutates s. New talk at the market: one of each kind, as far as there is anything left to hear of. */
export function newRumours(s: GameState): void {
  const told = Object.values(s.sites ?? {}).flatMap((x) => x.sure ?? []);
  const crafts = unknownCrafts(s).filter((id) => !told.includes(id));
  // Pills first: the alchemists' recipes matter most, then what the smiths and scribes lack.
  const pills = crafts.filter((id) => ITEMS[id].kind === 'recipe');
  const others = crafts.filter((id) => ITEMS[id].kind !== 'recipe');
  const plants = Object.keys(PLANTS).filter((id) => !told.includes(id)).sort((a, b) => Number(!!s.beds?.some((x) => x?.plant === a)) - Number(!!s.beds?.some((x) => x?.plant === b)) || (s.items[a] ?? 0) - (s.items[b] ?? 0));
  // Sized to the four strongest who could really be sent.
  const free = s.disciples.filter((d) => !workBar(s, d) && !POSTS[d.post].staysHome && !d.hallElder);
  const best = (free.length ? free : s.disciples).map((d) => partyPower(s, [d])).sort((a, b) => b - a).slice(0, EXPLORE_PARTY).reduce((t, p) => t + p, 0);
  s.rumours = [
    offer(s, 'plant', plants.length ? [pick(s, plants.slice(0, 3))] : [], best),
    offer(s, pills.length ? 'recipe' : 'plant', pills.length ? [pick(s, pills.slice(0, 2))] : [], best),
    offer(s, 'treasure', others.length ? [pick(s, others.slice(0, 3))] : [], best),
  ];
}

function offer(s: GameState, kind: Rumour['kind'], sure: string[], best: number): Rumour {
  const [noun, icon, element] = pick(s, RUMOUR_PLACES[kind].at);
  const teller = pick(s, Object.keys(TELLERS));
  const mid = Math.max(30, best * (0.45 + rand(s) * 0.55));
  const danger: [number, number] = [Math.round(mid * 0.7), Math.round(mid * 1.3)];
  const items = [...RUMOUR_PLACES[kind].items, ...(mid >= RUMOUR.deep ? RUMOUR_PLACES[kind].deep : [])];
  const spots = MAP_POS.rumours.filter((p) => !Object.values(s.sites ?? {}).some((x) => x.pos?.x === p.x && x.pos.y === p.y));
  return {
    id: newId(s, 'r'), kind, teller,
    price: Math.round((RUMOUR.base + mid) * RUMOUR_PLACES[kind].price * TELLERS[teller].price / 10) * 10,
    place: {
      label: `${pick(s, RUMOUR_NAMES)} ${noun}`, icon, element, danger, renown: 0, days: randInt(s, 5, 10), text: RUMOUR_PLACES[kind].text,
      loot: { stones: [Math.round(mid * 0.6), Math.round(mid * 1.6)], grade: 'low', items, picks: 2 },
      sure, pos: pick(s, spots.length ? spots : MAP_POS.rumours), hollow: !chance(s, TELLERS[teller].true),
    },
  };
}
