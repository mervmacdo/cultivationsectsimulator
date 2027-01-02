// Where things come from and how they are made: the answer to "how do I get this pill?".
import { ALLOTMENT, AUCTION_POOL, CRAFT_TIER, FOUNDATION_BREW_GAP, HUNT_GROUNDS, ITEMS, JOB_TEMPLATES, MARKET_POOL, PLANTS, RUMOUR, RUMOUR_PLACES, SECRET_REALMS, SPROUT, STUDY } from './data';
import { canHunt } from './ranks';
import { bedCount } from './garden';
import type { GameState } from './types';

const RUMOURED = new Set([...Object.values(RUMOUR_PLACES).flatMap((p) => [...p.items, ...p.deep]), ...Object.keys(PLANTS)]);

export type SourceAction = { kind: 'hunt'; ground: string } | { kind: 'market' } | { kind: 'calendar' } | { kind: 'jobs' } | { kind: 'garden' } | { kind: 'craft'; recipe: string };
export interface Source { text: string; action?: SourceAction; ready?: boolean }

/** The recipe, plan or pattern that makes this item, if any. */
export function recipeFor(id: string): string | undefined {
  return Object.keys(ITEMS).find((k) => ITEMS[k].makes === id);
}

/** Every way the sect can get an item, best first, with whether it is open to the sect now. */
export function sourcesOf(s: GameState, id: string): Source[] {
  const out: Source[] = [];
  const recipe = recipeFor(id);
  if (recipe) {
    const known = (s.items[recipe] ?? 0) > 0;
    const r = ITEMS[recipe];
    const by = r.kind === 'recipe' ? 'alchemists' : r.kind === 'plan' ? 'smiths' : r.by === 'scripture' ? 'scripture keepers' : 'talisman masters';
    const tier = CRAFT_TIER[r.tier ?? 1];
    out.push({ text: known ? `Made by ${by}${tier ? ` with craft mastery ${tier}+` : ''}.` : `Made by ${by} once the sect has the ${r.label}.`, action: { kind: 'craft', recipe }, ready: known });
  }
  if (id === 'herb' || id === 'rareHerb') out.push({ text: id === 'herb' ? 'Grown by herb gardeners every day.' : 'Now and then found by herb gardeners (more with a bigger garden).', action: { kind: 'garden' }, ready: true });
  if (PLANTS[id]) {
    const bed = s.beds?.slice(0, bedCount(s)).some((b) => b?.plant === id);
    out.push({ text: bed ? 'Growing in your herb garden now.' : 'Can be grown in the herb garden once you have one to plant.', action: { kind: 'garden' }, ready: !!bed });
  }
  if (PLANTS[id]) {
    for (const [g, h] of Object.entries(HUNT_GROUNDS)) {
      if (h.element !== PLANTS[id].element) continue;
      const locked = canHunt(s, g) ?? (s.renown < h.renown ? `Needs ${h.renown} renown.` : null);
      out.push({ text: `Sometimes dug up alive by hunters in the ${h.label}.${locked ? ` ${locked}` : ''}`, action: { kind: 'hunt', ground: g }, ready: !locked });
    }
    out.push({ text: `Sometimes brought home alive from jobs, explorations, secret realms, beast tides and the tournament${ITEMS[id].value > SPROUT.common ? `, once the sect has ${Math.max(0, Math.ceil((ITEMS[id].value - SPROUT.common) / SPROUT.perRenown))} renown` : ''}.`, ready: ITEMS[id].value <= SPROUT.common + s.renown * SPROUT.perRenown });
  }
  if (RUMOURED.has(id) || (ITEMS[id].makes && ITEMS[id].value < RUMOUR.secret)) out.push({ text: 'In hidden places that rumours tell of. Rumours are sold at the Jade Lake market.', action: { kind: 'market' }, ready: true });
  if (ITEMS[id].makes && ITEMS[id].value <= STUDY.max) out.push({ text: 'Worked out by your own craftsmen when all its ingredients are in store.', ready: false });
  if (id === 'foundationPill') {
    const days = Math.max(0, (s.allotment ?? ALLOTMENT.first) - s.day);
    out.push({ text: `The valley gives each sect one a year. Yours arrives in ${days} day${days === 1 ? '' : 's'}.`, ready: true });
    const wait = FOUNDATION_BREW_GAP - (s.day - (s.foundationBrewed ?? -FOUNDATION_BREW_GAP));
    if (wait > 0) out.push({ text: `The moonflowers for the next brewing ripen in ${wait} days.`, ready: false });
  }
  if (id === 'demonCore') out.push({ text: 'Brought home by demon hunters, from any hunting ground.', action: { kind: 'hunt', ground: s.policies.huntGround ?? 'demonWoods' }, ready: true });
  for (const [g, h] of Object.entries(HUNT_GROUNDS)) {
    if (h.drop !== id) continue;
    const locked = canHunt(s, g) ?? (s.renown < h.renown ? `Needs ${h.renown} renown.` : null);
    out.push({ text: `Dropped by demons in the ${h.label}.${locked ? ` ${locked}` : ''}`, action: { kind: 'hunt', ground: g }, ready: !locked });
  }
  if (s.market.some((m) => m.item === id)) out.push({ text: 'On sale at the Jade Lake market right now.', action: { kind: 'market' }, ready: true });
  else if (MARKET_POOL.includes(id)) out.push({ text: 'Sometimes sold at the Jade Lake market (stock changes monthly).', action: { kind: 'market' }, ready: false });
  const realms = Object.values(SECRET_REALMS).filter((r) => r.loot.items.includes(id)).map((r) => r.label);
  if (realms.length) out.push({ text: `Found in secret realms: ${realms.join(', ')}.`, action: { kind: 'calendar' } });
  if (AUCTION_POOL.includes(id)) out.push({ text: 'Sometimes offered at the Jade Lake auction.', action: { kind: 'calendar' } });
  if (JOB_TEMPLATES.some((j) => j.extra === id)) out.push({ text: 'A reward from some jobs on the board.', action: { kind: 'jobs' } });
  return out;
}

/** What an item needs to be made, with how much the sect has of each. */
export function ingredientsOf(s: GameState, id: string): { id: string; need: number; have: number }[] {
  const recipe = recipeFor(id);
  if (!recipe) return [];
  return Object.entries(ITEMS[recipe].inputs ?? {}).map(([m, need]) => ({ id: m, need, have: s.items[m] ?? 0 }));
}

/** Copies held by disciples in their own bags (theirs, not the sect's). */
export function heldByDisciples(s: GameState, id: string): number {
  return s.disciples.reduce((t, d) => t + d.bag.filter((x) => x === id).length, 0);
}
