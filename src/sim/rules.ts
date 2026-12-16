// Derived values: pure functions of state, no mutation, no randomness.
import {
  ARRAY_QI_PER_LEVEL, BASE_CAPACITY, BASE_DAILY_QI, BREAKTHROUGH, BUILDINGS, BUILD_DAYS_PER_LEVEL,
  CAPACITY_PER_HALL_LEVEL, DAYS_PER_YEAR, DILIGENT_QI, FOUNDATION_LAYER_NAMES, FOUNDATION_PILL_BONUS,
  KIND_PARTY, QI_PILL_BONUS, REALMS, RECKLESS_POWER, ROOT_MULT,
} from './config';
import type { BuildingId, Disciple, GameState, Status } from './types';

export function status(d: Disciple): Status {
  if (d.expeditionId) return 'expedition';
  if (d.injuryDays > 0) return 'recovering';
  return 'cultivating';
}

export function capacity(s: GameState): number {
  return BASE_CAPACITY + CAPACITY_PER_HALL_LEVEL * (s.buildings.mainHall - 1);
}

export function qiNeeded(d: Disciple): number {
  return REALMS[d.realm].qiPerLayer(d.layer);
}

export function dailyQi(s: GameState, d: Disciple): number {
  let qi = BASE_DAILY_QI * ROOT_MULT[d.root];
  qi *= 1 + ARRAY_QI_PER_LEVEL * s.buildings.gatheringArray;
  if (d.qiPillDays > 0) qi *= 1 + QI_PILL_BONUS;
  if (d.traits.includes('diligent')) qi *= DILIGENT_QI;
  return qi;
}

/** At the top layer of their realm with full qi. */
export function atRealmPeak(d: Disciple): boolean {
  return d.layer === REALMS[d.realm].layers && d.qi >= qiNeeded(d);
}

/** Can attempt the Qi Condensation -> Foundation breakthrough. Foundation's peak is the slice cap. */
export function canBreakthrough(d: Disciple): boolean {
  return d.realm === 'qi' && atRealmPeak(d) && status(d) === 'cultivating';
}

export function breakthroughChance(d: Disciple, usePill: boolean): number {
  const raw =
    BREAKTHROUGH.base + BREAKTHROUGH.perComprehension * (d.comprehension - 5) + (usePill ? FOUNDATION_PILL_BONUS : 0);
  return Math.min(BREAKTHROUGH.cap, Math.max(BREAKTHROUGH.floor, raw));
}

export function realmPower(d: Disciple): number {
  return REALMS[d.realm].power(d.layer);
}

export function disciplePower(s: GameState, d: Disciple): number {
  let p = realmPower(d) * (0.8 + d.constitution / 25);
  if (d.traits.includes('reckless')) p *= RECKLESS_POWER;
  const t = d.treasureId ? s.treasures.find((x) => x.id === d.treasureId) : undefined;
  return p + (t?.power ?? 0);
}

export function partyPower(s: GameState, members: Disciple[]): number {
  const sum = members.reduce((acc, d) => acc + disciplePower(s, d), 0);
  return members.some((d) => d.traits.includes('kind')) ? sum * KIND_PARTY : sum;
}

export function buildCost(s: GameState, b: BuildingId): number {
  return BUILDINGS[b].baseCost * 2 ** s.buildings[b];
}

export function buildDays(s: GameState, b: BuildingId): number {
  return BUILD_DAYS_PER_LEVEL * (s.buildings[b] + 1);
}

export function realmLabel(d: Pick<Disciple, 'realm' | 'layer'>): string {
  if (d.realm === 'foundation') return `Foundation ${FOUNDATION_LAYER_NAMES[d.layer - 1]}`;
  return `Qi Condensation ${d.layer}`;
}

export function ageYears(d: Disciple): number {
  return Math.floor(d.ageDays / DAYS_PER_YEAR);
}

export function lifespanDays(d: Disciple): number {
  return REALMS[d.realm].lifespanYears * DAYS_PER_YEAR;
}

export function dateLabel(day: number): string {
  const year = Math.floor(day / DAYS_PER_YEAR) + 1;
  const dayOfYear = (day % DAYS_PER_YEAR) + 1;
  return `Year ${year}, Day ${dayOfYear}`;
}
