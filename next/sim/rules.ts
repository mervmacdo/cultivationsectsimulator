// Derived values. Pure functions of state; nothing here changes anything.
import {
  DAOS, LESSONS, PATRIARCH, ALLIANCE, DROUGHT, TREASURE_EFFECT,
  ARRAY_DEFENCE, ARRAY_QI, BASE_CAPACITY, BASE_QI, BUILD_DAYS, BUILDINGS, DORM_CAPACITY, FORMATION_QI, GRADE_VALUE,
  INSTRUCTOR_QI, ITEMS, NEXT_REALM, PILL_QI, POST_QI, PURSE_BURN, PURSE_QI, REALMS, ROOT_MULT, SECLUSION_QI,
  INFIRMARY, WALL_DEFENCE, BACKGROUNDS, MAP_TIERS, HALL_ELDER, HEIR, MAIN_HALL_SEATS, MASTER, PILL_CLAIM,
} from './data';
import { affinity, postSpeed, rootPurity, sig } from './persona';
import { masterOf, partyBond } from './memory';
import type { Element } from './types';

export { postSpeed };
import type { BuildingId, Disciple, GameState, Rank, RealmId, Rival, Stones } from './types';

export const REALM_ORDER: RealmId[] = ['qi', 'foundation', 'core', 'nascent', 'soul'];
export const realmIndex = (r: RealmId) => REALM_ORDER.indexOf(r);

export function rankOf(d: Pick<Disciple, 'realm' | 'layer'>): Rank {
  if (realmIndex(d.realm) >= 2) return 'elder';
  if (d.realm === 'foundation') return 'core';
  return d.layer >= 6 ? 'inner' : 'outer';
}

export function realmLabel(d: Pick<Disciple, 'realm' | 'layer'>): string {
  return `${REALMS[d.realm].label} ${d.layer}`;
}

export function qiFor(d: Pick<Disciple, 'realm' | 'layer'>): number {
  return REALMS[d.realm].qiFor(d.layer);
}

export function atPeak(d: Disciple): boolean {
  return d.layer === 9 && d.qi >= qiFor(d);
}

/** The next realm, if their cultivation method can carry them there. */
/** Past Core Formation no manual shows the way: a disciple can only follow where the patriarch has already walked. */
export function walkedAhead(s: GameState, next: RealmId): boolean {
  return realmIndex(next) < 3 || realmIndex(s.patriarch.realm) >= realmIndex(next);
}

/** The patriarch is out of seclusion, unhurt and ready to act. */
export function patriarchReady(s: GameState): boolean {
  const p = s.patriarch;
  return p.stance !== 'seclusion' && p.hurt <= 0 && s.day >= (p.back ?? 0) && !p.trib;
}

/** How deep the patriarch's Dao runs: rises with their realm. */
export const daoDepth = (s: GameState) => realmIndex(s.patriarch.realm) * 2 + (s.patriarch.layer >= 5 ? 1 : 0);
/** Bonus the whole sect draws from the Dao, if it is this one (0.1 = +10%). */
export const daoBonus = (s: GameState, dao: keyof typeof DAOS) => (s.patriarch.dao === dao ? DAOS[dao].per * daoDepth(s) : 0);
/** What this disciple gains from a patriarch walking ahead of them. */
export function leadBonus(s: GameState, d: Pick<Disciple, 'realm' | 'layer'>): number {
  const p = s.patriarch;
  const ahead = realmIndex(p.realm) - realmIndex(d.realm) || p.layer - d.layer;
  if (ahead <= 0 || !patriarchReady(s)) return 0;
  return PATRIARCH.lead[s.patriarch.stance];
}
export const patriarchPower = (s: GameState) => REALMS[s.patriarch.realm].power(s.patriarch.layer) * 1.4;

export function nextRealmAllowed(s: GameState, d: Disciple): RealmId | null {
  const next = NEXT_REALM[d.realm];
  if (!next) return null;
  if (realmIndex(next) >= 3) return walkedAhead(s, next) ? next : null;
  const max = ITEMS[d.method]?.maxRealm ?? 'qi';
  return realmIndex(next) <= realmIndex(max) ? next : null;
}

export function isHome(d: Disciple): boolean {
  return !d.partyId;
}
export function isAvailable(d: Disciple): boolean {
  return !d.partyId && d.injuryDays === 0;
}

/** The elder running a hall, if they are at home and able. */
export function elderOf(s: GameState, b: BuildingId): Disciple | undefined {
  return s.disciples.find((d) => d.hallElder === b && isAvailable(d));
}

/** Output multiplier a hall gets from its elder (1 when it has none). */
export function elderBoost(s: GameState, b: BuildingId): number {
  return elderOf(s, b) ? 1 + (HALL_ELDER[b]?.work ?? 0) : 1;
}

/** How many days of recovery the injured make each day. */
export function healRate(s: GameState): number {
  const lvl = s.buildings.infirmary;
  const care = onPost(s, 'healer').reduce((t, d) => t + postSpeed(d) * INFIRMARY.perHealer * (lvl ? 1 : INFIRMARY.bedside), 0);
  return (1 + INFIRMARY.perLevel * lvl + care) * elderBoost(s, 'infirmary');
}

/** Days until an injured disciple is well, at the sect's present care. */
export function recoveryDays(s: GameState, d: Disciple): number {
  return Math.ceil(d.injuryDays / (healRate(s) + (d.signature?.kind === 'guard' ? 1 : 0)));
}

/** Seats on the Main Hall elder council (0 below Regional Power). */
export function mainHallSeats(s: GameState): number {
  if ((s.sectRank ?? 0) < MAIN_HALL_SEATS.fromRank) return 0;
  return MAIN_HALL_SEATS.seats;
}

export function mainHallElders(s: GameState): Disciple[] {
  return s.disciples.filter((d) => d.hallElder === 'hall');
}

export function capacity(s: GameState): number {
  return BASE_CAPACITY + DORM_CAPACITY * s.buildings.dorms;
}

export function onPost(s: GameState, post: Disciple['post']): Disciple[] {
  return s.disciples.filter((d) => d.post === post && isAvailable(d));
}


export function dailyQi(s: GameState, d: Disciple): number {
  const m = ITEMS[d.method];
  // A manual of their own element works far better for them; a clashing one drags.
  const methodMult = 1 + ((m?.qiMult ?? 1) - 1 + 0.15) * affinity(d, m?.element) - 0.15;
  let qi = BASE_QI * ROOT_MULT[d.root] * rootPurity(d) * REALMS[d.realm].qiMult * Math.max(0.7, methodMult);
  qi *= BACKGROUNDS[d.background]?.qi ?? 1;
  qi *= 1 + sig(d, 'insight') / 100;
  // A sect-wide aura from anyone else at home (the strongest one counts).
  if (isAvailable(d)) {
    const aura = Math.max(0, ...s.disciples.filter((o) => o !== d && isAvailable(o)).map((o) => sig(o, 'sectAura')));
    qi *= 1 + aura / 100;
  }
  qi *= 1 + ARRAY_QI * s.buildings.array;
  qi *= elderBoost(s, 'array');
  if (s.heir === d.id) qi *= 1 + HEIR.qi;
  qi *= (1 + leadBonus(s, d)) * (1 + daoBonus(s, 'heaven'));
  const master = masterOf(s, d);
  if (master && isAvailable(master)) qi *= 1 + MASTER.qi;
  if ((d.driveDays ?? 0) > 0) qi *= 1 + PILL_CLAIM.drive;
  qi *= 1 + TREASURE_EFFECT.spiritVein.qi * Math.min(TREASURE_EFFECT.spiritVein.max, s.items.spiritVein ?? 0);
  if ((s.drought ?? 0) > s.day) qi *= DROUGHT.qi;
  qi *= 1 + FORMATION_QI * Math.min(3, onPost(s, 'formation').length);
  qi *= d.post === 'none' ? SECLUSION_QI : POST_QI;
  if (d.purse >= PURSE_BURN[d.realm]) qi *= 1 + PURSE_QI;
  if (d.pillDays > 0) qi *= 1 + PILL_QI;
  if ((d.boosts?.mushroom ?? 0) > 0) qi *= 2;
  if ((d.boosts?.ginseng ?? 0) > 0) qi *= 1.5;
  if (d.traits.includes('diligent')) qi *= 1.2;
  const r = rankOf(d);
  if ((r === 'outer' || r === 'inner') && onPost(s, 'instructor').length) qi *= 1 + INSTRUCTOR_QI;
  qi *= 0.8 + (0.4 * d.mood) / 100;
  return qi;
}

export function power(s: GameState, d: Disciple): number {
  let p = REALMS[d.realm].power(d.layer) * (0.8 + d.constitution / 25);
  p *= 1 + d.mastery / 100;
  if ((d.tech?.flyingSword?.left ?? 0) > 0) p *= 1 + (ITEMS.flyingSword.power ?? 0) / 100;
  if (d.traits.includes('brave')) p *= 1.1;
  if (d.traits.includes('timid')) p *= 0.9;
  if (d.traits.includes('proud')) p *= 1.1;
  p *= BACKGROUNDS[d.background]?.power ?? 1;
  p *= 1 + sig(d, 'attack') / 100;
  p *= 1 + daoBonus(s, 'sword');
  if ((d.boosts?.wolfBlood ?? 0) > 0) p *= 1.25;
  p += sig(d, 'beastBond');
  if (d.weapon) p += ITEMS[d.weapon]?.power ?? 0;
  return p;
}

/** A party's strength; in an elemental realm each member gains or loses by their root. */
export function partyPower(s: GameState, members: Disciple[], element?: Element): number {
  const sum = members.reduce((n, d) => {
    const bane = element && d.signature?.element === element ? sig(d, 'realmBane') / 100 : 0;
    return n + power(s, d) * (1 + (affinity(d, element) - 1) * 0.5) * (1 + bane);
  }, 0) * partyBond(members);
  return members.some((d) => d.traits.includes('kind')) ? sum * 1.1 : sum;
}

/** Strength an ally sends when you are attacked. */
export function allyHelp(r: Rival): number {
  return r.ally ? r.strength * ALLIANCE.help : 0;
}

export function defence(s: GameState): number {
  return homeDefence(s) + s.rivals.reduce((n, r) => n + allyHelp(r), 0);
}

/** What the sect can hold with alone, before any ally comes. */
export function homeDefence(s: GameState): number {
  let total = s.buildings.wall * WALL_DEFENCE + s.buildings.array * ARRAY_DEFENCE;
  const wallElder = elderOf(s, 'wall');
  if (wallElder) total += (HALL_ELDER.wall?.work ?? 0) + power(s, wallElder) * 0.7;
  total += TREASURE_EFFECT.formationDisk.defence * Math.min(TREASURE_EFFECT.formationDisk.max, s.items.formationDisk ?? 0);
  total += TREASURE_EFFECT.beastEgg.defence * Math.min(TREASURE_EFFECT.beastEgg.max, s.items.beastEgg ?? 0);
  for (const d of s.disciples) {
    if (!isAvailable(d) || d === wallElder) continue;
    const p = power(s, d) * (1 + sig(d, 'bulwark') / 100);
    total += d.post === 'guardian' ? p * 1.5 : d.post === 'gate' ? p : d.post === 'formation' ? p * 0.8 : p * 0.3;
  }
  const walls = Math.min(LESSONS.walls.max, (s.scars ?? []).filter((x) => x.lesson === 'walls').length);
  return total * (1 + daoBonus(s, 'mountain')) * (1 + LESSONS.walls.defence * walls);
}

export function buildCost(s: GameState, b: BuildingId): number {
  return BUILDINGS[b].cost * 2 ** s.buildings[b];
}
export function buildDays(s: GameState, b: BuildingId): number {
  const council = s.disciples.filter((d) => d.hallElder === 'hall' && isAvailable(d)).length;
  return Math.max(1, Math.round(BUILD_DAYS * (s.buildings[b] + 1) * Math.max(0.6, 1 - (HALL_ELDER.hall?.work ?? 0) * council)));
}

export function stoneValue(st: Stones): number {
  return st.low * GRADE_VALUE.low + st.mid * GRADE_VALUE.mid + st.high * GRADE_VALUE.high;
}

export function lifespanDays(d: Disciple): number {
  return REALMS[d.realm].lifespan * 360;
}

export function ageYears(d: Disciple): number {
  return Math.floor(d.ageDays / 360);
}

export function dateLabel(day: number): string {
  const year = Math.floor(day / 360) + 1;
  const month = Math.floor((day % 360) / 30) + 1;
  const dom = (day % 30) + 1;
  return `Year ${year}, Month ${month}, Day ${dom}`;
}

export function itemCount(s: GameState, id: string): number {
  return s.items[id] ?? 0;
}

/** How far the map reaches: 0 region, 1 continent, 2 other continents, 3 the whole planet. */
export function mapTier(s: GameState): number {
  let tier = 0;
  const hasCore = s.disciples.some((d) => realmIndex(d.realm) >= 2);
  MAP_TIERS.forEach((t, i) => {
    if (s.buildings.hall >= t.hall && s.renown >= t.renown && (!t.core || hasCore)) tier = i;
  });
  return tier;
}
