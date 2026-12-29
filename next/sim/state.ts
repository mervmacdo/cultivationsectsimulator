// New games, new disciples, and small helpers every module shares.
import {
  BACKGROUNDS, BUILDINGS, GIVEN, ITEMS, LOG_LIMIT, NEW_FORGE_TARGETS, NEW_HALL, NEW_PILL_TARGETS, SPIRIT, RIVALS, ROOT_WEIGHTS, SAVE_VERSION, STARTING_ITEMS, SURNAMES, TALENTS, TRAITS,
} from './data';
import { chance, pick, randInt, weighted } from './rng';
import { rollPersona } from './persona';
import { seedBonds } from './memory';
import { knowAll } from './newthings';
import type { BuildingId, Disciple, GameState, LogTone, PostId, Talent, Trait } from './types';

export function log(s: GameState, text: string, tone: LogTone = 'info'): void {
  s.log.push({ day: s.day, text, tone });
  if (s.log.length > LOG_LIMIT) s.log.splice(0, s.log.length - LOG_LIMIT);
}

export function newId(s: GameState, prefix: string): string {
  return `${prefix}${s.nextId++}`;
}

const ALL_TRAITS = Object.keys(TRAITS) as Trait[];
const ALL_TALENTS = Object.keys(TALENTS) as Talent[];
const OPPOSITE: Partial<Record<Trait, Trait>> = { diligent: 'lazy', lazy: 'diligent', brave: 'timid', timid: 'brave' };

export function makeDisciple(s: GameState): Disciple {
  const traits: Trait[] = [];
  const n = chance(s, 0.4) ? 2 : 1;
  while (traits.length < n) {
    const t = pick(s, ALL_TRAITS);
    if (!traits.includes(t) && !traits.includes(OPPOSITE[t] as Trait)) traits.push(t);
  }
  const layer = randInt(s, 1, 3);
  const root = weighted(s, ROOT_WEIGHTS);
  const talent = pick(s, ALL_TALENTS);
  const { elements, background } = rollPersona(s, root, talent);
  const bg = BACKGROUNDS[background];
  // Upbringing shapes temperament: maybe one trait from their background.
  const bt = bg.traits?.length && chance(s, 0.6) ? pick(s, bg.traits) : null;
  if (bt && !traits.includes(bt) && !traits.includes(OPPOSITE[bt] as Trait)) traits.push(bt);
  const stat = (v: number, k: 'comprehension' | 'constitution' | 'luck') => Math.min(10, v + (bg.stats?.[k] ?? 0));
  return {
    id: newId(s, 'd'),
    name: `${pick(s, SURNAMES)} ${pick(s, GIVEN)}`,
    ageDays: randInt(s, 14, 22) * 360,
    root,
    comprehension: stat(randInt(s, 1, 10), 'comprehension'),
    constitution: stat(randInt(s, 1, 10), 'constitution'),
    luck: stat(randInt(s, 1, 10), 'luck'),
    traits,
    talent,
    elements,
    background,
    signature: null,
    realm: 'qi',
    layer,
    qi: 0,
    post: 'none',
    activity: 'cultivating',
    thought: 'Settling in.',
    method: 'basicBreath',
    skills: [],
    weapon: null,
    learning: null,
    purse: 0,
    contribution: 0,
    loyalty: Math.min(100, (traits.includes('loyal') ? 80 : 60) + (bg.loyalty ?? 0)),
    mood: 60,
    injuryDays: 0,
    pillDays: 0,
    mastery: 0,
    craft: 0,
    ambition: null,
    partyId: null,
    spirit: Math.round(SPIRIT.max.qi * (1 + SPIRIT.perLayer * (layer - 1))),
    tech: {},
    bag: [],
    share: 0,
  };
}

export function newGame(seed = Date.now() >>> 0): GameState {
  const s: GameState = {
    version: SAVE_VERSION,
    day: 0,
    rng: seed >>> 0,
    nextId: 1,
    sectName: 'Azure Cloud Sect',
    stones: { low: 300, mid: 0, high: 0 },
    items: { ...STARTING_ITEMS },
    renown: 0,
    buildings: { hall: 1, dorms: 0, array: 0, garden: 1, alchemy: 1, forge: 0, library: 0, talismanRoom: 0, infirmary: 0, wall: 0 },
    construction: null,
    disciples: [],
    candidates: [],
    parties: [],
    jobs: [],
    calendar: [],
    auction: [],
    market: [],
    rivals: RIVALS.map((r) => ({ ...r })),
    tribulation: null,
    events: [],
    policies: {
      stipend: { outer: 10, inner: 20, core: 80, elder: 150 },
      hall: { qiPill: 12, healPill: 8, ironSword: 50, ...NEW_HALL },
      pillTargets: { qiPill: 6, healPill: 4, foundationPill: 1, corePill: 1, ...NEW_PILL_TARGETS },
      forgeTargets: { ironSword: 2, jadeSword: 1, ...NEW_FORGE_TARGETS },
      libraryFee: 30,
    },
    doneRealms: [],
    log: [],
    sectRank: 0,
    begun: true,
    patriarch: { realm: 'qi', layer: 7, qi: 0, stance: 'govern', dao: null, hurt: 0 },
  };
  // A balanced start: a gardener, a hunter, an alchemist and one free to train, so every start has a party
  // worth sending and something for each to do. Who they are is still up to fate.
  for (const [post, talents, layer] of [['gardener', ['alchemy', 'beast', 'talisman'], 2], ['hunter', ['sword', 'beast', 'body'], 3], ['alchemist', ['alchemy', 'formation', 'talisman'], 1], ['none', ['sword', 'body'], 3]] as [PostId, Talent[], number][]) {
    let d = makeDisciple(s);
    for (let k = 0; k < 40 && !(talents.includes(d.talent) && d.root !== 'mortal'); k++) d = makeDisciple(s);
    d.layer = layer;
    d.spirit = Math.round(SPIRIT.max.qi * (1 + SPIRIT.perLayer * (layer - 1)));
    d.post = post;
    s.disciples.push(d);
  }
  for (let i = 0; i < 3; i++) s.candidates.push(makeDisciple(s));
  seedBonds(s);
  knowAll(s);
  s.seen = [...(s.seen ?? []), 'realm:rift1']; // the opening screen is already about it
  log(s, `${s.sectName} is founded in a quiet mountain valley. Four disciples kneel before you.`, 'big');
  return s;
}

export function injure(d: Disciple, days: number): void {
  d.injuryDays = Math.max(d.injuryDays, days);
}

/** A building falls a level: ruin from debt, a lost battle or a disaster. Returns its name, or null. */
export function ruinBuilding(s: GameState): string | null {
  const ids = (Object.keys(s.buildings) as BuildingId[]).filter((b) => s.buildings[b] > (b === 'hall' ? 1 : 0));
  if (!ids.length) return null;
  const b = pick(s, ids);
  s.buildings[b]--;
  if (s.buildings[b] < 1) s.lost = [...(s.lost ?? []).filter((x) => x !== b), b];
  if (s.construction?.building === b) s.construction = null;
  return `${BUILDINGS[b].label} (now level ${s.buildings[b]})`;
}

/** A result worth a pop-up wherever the player is looking. */
export function pushNews(s: GameState, icon: string, text: string): void {
  s.news = [...(s.news ?? []), { id: newId(s, 'n'), day: s.day, icon, text }].slice(-10);
}

/** Remembers that an item was made, bought, given or used, so the player can see where things go. */
export function note(s: GameState, item: string, text: string): void {
  // Pills and talismans come and go daily: they get their own share so a sword is not pushed out by them.
  const all = [...(s.ledger ?? []), { day: s.day, item, text }];
  const same = all.filter((l) => everyday(l.item) === everyday(item));
  s.ledger = same.length > 12 ? all.filter((l) => l !== same[0]) : all;
}

/** Things used up daily, as against swords, books and scrolls. */
export const everyday = (item: string) => ['pill', 'material'].includes(ITEMS[item].kind);

/** Mutates s. The first meeting with something waits to be shown; a new recipe is not used until the patriarch says so. */
export function meet(s: GameState, key: string): void {
  if (s.seen?.includes(key)) return;
  s.seen = [...(s.seen ?? []), key];
  s.reveals = [...(s.reveals ?? []), key];
  const id = key.replace('item:', '');
  if (ITEMS[id]?.makes) s.craftMode = { ...s.craftMode, [id]: 'hold' };
}

export function addItem(s: GameState, id: string, qty = 1): void {
  if (qty > 0) meet(s, `item:${id}`);
  s.items[id] = (s.items[id] ?? 0) + qty;
}

export function takeItem(s: GameState, id: string, qty = 1): boolean {
  if ((s.items[id] ?? 0) < qty) return false;
  s.items[id] = (s.items[id] ?? 0) - qty;
  return true;
}
