import {
  DAYS_PER_YEAR, DEFAULT_SECT_NAME, RIVALS, AMBITIONS, GIVEN_NAMES, LOG_LIMIT, START_AGE_YEARS, SURNAMES,
} from './config';
import { chance, pick, rand, randInt, weighted } from './rng';
import type { AmbitionKind, Disciple, GameState, LogTone, Orders, Path, Rival, RivalId, Root, Trait } from './types';

export function newId(s: GameState, prefix: string): string {
  return `${prefix}${s.nextId++}`;
}

export function log(s: GameState, text: string, tone: LogTone = 'info'): void {
  s.log.push({ day: s.day, text, tone });
  if (s.log.length > LOG_LIMIT) s.log.splice(0, s.log.length - LOG_LIMIT);
}

/** 1-10, bell-shaped around 5-6. */
function rollStat(s: GameState): number {
  return 1 + Math.floor((rand(s) + rand(s)) * 5);
}

const ALL_TRAITS: Trait[] = ['diligent', 'reckless', 'greedy', 'kind'];
export const ALL_PATHS: Path[] = ['sword', 'alchemy', 'formation', 'beast', 'body', 'talisman'];

/** Root odds improve with renown. */
export function rootWeights(renown: number): Record<Root, number> {
  return { mortal: 30, common: 55, good: 13 + renown / 20, heavenly: 2 + renown / 100 };
}

export function makeDisciple(s: GameState, root?: Root): Disciple {
  const traits: Trait[] = [pick(s, ALL_TRAITS)];
  if (chance(s, 0.25)) {
    const second = pick(s, ALL_TRAITS);
    if (second !== traits[0]) traits.push(second);
  }
  return {
    id: newId(s, 'd'),
    name: `${pick(s, SURNAMES)} ${pick(s, GIVEN_NAMES)}`,
    ageDays: randInt(s, START_AGE_YEARS[0], START_AGE_YEARS[1]) * DAYS_PER_YEAR + randInt(s, 0, DAYS_PER_YEAR - 1),
    root: root ?? weighted(s, rootWeights(s.renown)),
    comprehension: rollStat(s),
    constitution: rollStat(s),
    luck: rollStat(s),
    loyalty: randInt(s, 55, 75),
    traits,
    path: pick(s, ALL_PATHS),
    duty: 'cultivate',
    mastery: 0,
    craft: 0,
    purse: 0,
    ambition: null,
    realm: 'qi',
    layer: 1,
    qi: 0,
    injuryDays: 0,
    injuryLabel: null,
    qiPillDays: 0,
    contribution: 0,
    treasureId: null,
    expeditionId: null,
  };
}

export function newGame(seed: number = Date.now() >>> 0, sectName = DEFAULT_SECT_NAME): GameState {
  const s: GameState = {
    day: 0,
    rng: seed >>> 0,
    nextId: 1,
    sectName,
    resources: { stones: 200, herbs: 10, beastCores: 0, talismans: 0 },
    pills: { qiGathering: 0, healing: 0, foundation: 0 },
    renown: 0,
    buildings: { mainHall: 1, gatheringArray: 0, herbGarden: 1, alchemyRoom: 0 },
    construction: null,
    disciples: [],
    candidates: [],
    expeditions: [],
    treasures: [],
    tier: 'local',
    discovered: ['mistyWoods', 'abandonedMine', 'beastRidge'],
    rivals: initialRivals(),
    orders: defaultOrders(),
    events: [],
    log: [],
  };
  const starters: [Root, number][] = [['good', 3], ['common', 2], ['common', 1]];
  for (const [root, layer] of starters) {
    const d = makeDisciple(s, root);
    d.layer = layer;
    s.disciples.push(d);
  }
  s.candidates = rollCandidates(s);
  log(s, `${sectName} is founded in a quiet mountain valley. Three disciples kneel before you.`, 'good');
  return s;
}

export function initialRivals(): Rival[] {
  return (Object.keys(RIVALS) as RivalId[]).map((id) => ({
    id,
    name: RIVALS[id].name,
    color: RIVALS[id].color,
    strength: RIVALS[id].strength,
    relation: RIVALS[id].relation,
  }));
}

export function defaultOrders(): Orders {
  return { qiPillStock: 0, healingPillStock: 0, autoHeal: false, idleSite: null, recruitMinRoot: null,
    stipend: { outer: 0, inner: 0, core: 0 },
    hall: { qiGathering: true, healing: true, foundation: false, treasures: true },
  };
}

export function rollCandidates(s: GameState): Disciple[] {
  const guards = s.disciples.some((d) => d.duty === 'guard' && d.injuryDays === 0 && !d.expeditionId) ? 1 : 0;
  const count = randInt(s, 1, 3) + (s.renown >= 50 ? 1 : 0) + (s.renown >= 150 ? 1 : 0) + guards;
  return Array.from({ length: count }, () => makeDisciple(s));
}

export function injure(d: Disciple, days: number, label: string): void {
  if (days >= d.injuryDays) {
    d.injuryDays = days;
    d.injuryLabel = label;
  }
}

/** Moves a disciple's ambition along; fulfilling it lifts loyalty. Mutates s. */
export function advanceAmbition(s: GameState, d: Disciple, kind: AmbitionKind, n = 1): void {
  const a = d.ambition;
  if (!a || a.kind !== kind) return;
  a.progress += n;
  if (a.progress >= a.goal) {
    log(s, `${d.name} fulfils their ambition to ${AMBITIONS[kind].text(a.goal)}. Their loyalty deepens.`, 'good');
    d.ambition = null;
    d.loyalty = Math.min(100, d.loyalty + 15);
    d.contribution += 10;
  }
}
