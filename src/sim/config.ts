// Every tunable number lives here. Values come from the design doc's first
// slice; they are first guesses to tune in playtesting.
import type { AmbitionKind, BuildingId, Duty, Path, Rank, PillId, Realm, RivalId, Root, SiteId, Tier, Trait } from './types';

// ---- Open decisions (Claude's recommendations, pending Merv) ----
export const GAME_TITLE = 'Sect Patriarch';
export const DEFAULT_SECT_NAME = 'Azure Cloud Sect';
export const MS_PER_DAY = 5000; // 1 game day = 5 s at 1x
export const OFFLINE_CAP_HOURS = 8;
/** Offline time runs at this fraction of 1x: 8 h away = 576 days (~48 min of play). */
export const OFFLINE_SPEED = 0.1;
/** Upkeep is waived while away, so a returning player doesn't find an empty, mutinous sect. */
export const OFFLINE_UPKEEP = false;
export const OFFLINE_DEATHS = false; // offline: injuries yes, deaths and desertions no
export const PERMADEATH = true;

export const DAYS_PER_YEAR = 360;
export const LOG_LIMIT = 300;

// ---- Cultivation ----
export const BASE_DAILY_QI = 5;
export const ROOT_MULT: Record<Root, number> = { mortal: 0.5, common: 1, good: 1.5, heavenly: 2.5 };
export const ROOT_LABEL: Record<Root, string> = {
  mortal: 'Mortal',
  common: 'Common',
  good: 'Good',
  heavenly: 'Heavenly',
};

export interface RealmInfo {
  label: string;
  layers: number;
  qiPerLayer: (layer: number) => number;
  /** Power at layer 1..layers. */
  power: (layer: number) => number;
  lifespanYears: number;
}

export const REALMS: Record<Realm, RealmInfo> = {
  qi: {
    label: 'Qi Condensation',
    layers: 9,
    qiPerLayer: (layer) => 100 * layer,
    power: (layer) => 10 * layer,
    lifespanYears: 120,
  },
  foundation: {
    label: 'Foundation Establishment',
    layers: 3,
    qiPerLayer: () => 3000,
    power: (layer) => 90 + 100 * layer,
    lifespanYears: 200,
  },
};
export const FOUNDATION_LAYER_NAMES = ['Early', 'Mid', 'Late'];

export const BREAKTHROUGH = {
  base: 0.4,
  perComprehension: 0.03, // per point above (or below) 5
  cap: 0.95,
  floor: 0.05,
  /** Rolls at or above this are a qi deviation (worst 5%). */
  deviationRoll: 0.95,
  injuryDays: 15,
  deviationDays: DAYS_PER_YEAR,
  renown: 20,
};

// ---- Traits (4 in the slice) ----
export const TRAITS: Record<Trait, { label: string; description: string }> = {
  diligent: { label: 'Diligent', description: '+20% qi' },
  reckless: { label: 'Reckless', description: '+25% power, 1.5x injury chance' },
  greedy: { label: 'Greedy', description: 'Keeps 20% of their stone share' },
  kind: { label: 'Kind', description: '+10% party power' },
};
// ---- Paths: what a disciple is training to be. First-pass effects, tune in playtesting. ----
export const PATHS: Record<Path, { label: string; color: string; description: string }> = {
  sword: { label: 'Sword', color: '#3b5f8a', description: '+20% expedition power' },
  alchemy: { label: 'Alchemy', color: '#8a5a1f', description: 'Each alchemist at home saves 1 herb per brew (max 2)' },
  formation: { label: 'Formation', color: '#2f6f62', description: 'Each array master at home adds +5% qi sect-wide (max 3)' },
  beast: { label: 'Beast taming', color: '#6f7d4c', description: '+15% power from a beast companion, +2 luck on finds' },
  body: { label: 'Body refining', color: '#9b3b2c', description: 'Roots matter less (min 1x qi); 30% fewer injuries' },
  talisman: { label: 'Talisman', color: '#7d6418', description: 'Party takes 20% fewer injuries' },
};
// ---- Duties ----
export interface DutyInfo {
  label: string;
  icon: string;
  /** Share of normal cultivation they still manage while working. */
  qiShare: number;
  /** Paths that do this duty faster. */
  affinity: Path[];
  description: string;
}
export const DUTIES: Record<Duty, DutyInfo> = {
  cultivate: { label: 'Secluded cultivation', icon: '🧘', qiShare: 1.25, affinity: [], description: 'No post: +25% cultivation. Also the pool for gathering trips.' },
  guard: { label: 'Gate guard', icon: '🛡️', qiShare: 0.85, affinity: ['body', 'sword'], description: 'Watches the gate: one more candidate each arrival, half as much poaching, and helps repel raids.' },
  guardian: { label: 'Sect guardian', icon: '🏯', qiShare: 0.85, affinity: ['sword', 'body'], description: 'Stays home to defend the sect. Fights raids at 1.5x power. Never sent away.' },
  hunt: { label: 'Demon hunter', icon: '🗡️', qiShare: 0.85, affinity: ['sword', 'beast'], description: 'Patrols nearby wilds for demons: spirit stones and beast cores, with some risk of injury.' },
  herbs: { label: 'Tend herbs', icon: '🌿', qiShare: 0.85, affinity: ['alchemy', 'beast'], description: '+1 herb a day (+50% with affinity, +50% with a Herb Garden).' },
  alchemy: { label: 'Make pills', icon: '⚗️', qiShare: 0.85, affinity: ['alchemy'], description: 'Brews a pill every 3 days from herbs. Needs an Alchemy Room.' },
  artifacts: { label: 'Forge artifacts', icon: '🔨', qiShare: 0.85, affinity: ['sword', 'body'], description: 'Forges a treasure every 20 days for 40 stones.' },
  talismans: { label: 'Write talismans', icon: '📜', qiShare: 0.85, affinity: ['talisman'], description: 'A talisman every 4 days. Parties carry them: 40% fewer injuries.' },
  scrolls: { label: 'Copy scrolls', icon: '📚', qiShare: 0.85, affinity: ['formation'], description: '+4% qi for the whole sect each (max 3), +1 renown every 10 days.' },
  training: { label: 'Martial training', icon: '⚔️', qiShare: 0.85, affinity: ['sword', 'body', 'beast'], description: 'Sword, fist and spell practice. Builds mastery: +1% power a point, up to 50.' },
};
export const AFFINITY_MULT = 1.5;
export const PILL_CRAFT = 3;
export const ARTIFACT_CRAFT = 20;
export const ARTIFACT_COST = 40;
export const TALISMAN_CRAFT = 4;
export const TALISMAN_INJURY = 0.6;
export const SCROLL_QI = 0.04;
export const SCROLL_CAP = 3;
export const SCROLL_RENOWN_CRAFT = 10;
export const MASTERY_PER_DAY = 0.5;
export const MASTERY_CAP = 50;
// ---- Stipend, purse and contribution ----
export const STIPEND_OPTIONS = [0, 5, 10, 20, 40];
export const RANK_LABEL: Record<Rank, string> = { outer: 'Outer', inner: 'Inner', core: 'Core' };
/** A disciple burns this many stones a day from their purse... */
export const PURSE_DAILY = 1;
/** ...for this much extra qi. */
export const PURSE_QI = 0.3;
/** Contribution points earned per day working a post. */
export const POST_CONTRIBUTION = 1;
export const HALL_PRICES = { qiGathering: 12, healing: 8, foundation: 90 };
export const TREASURE_CONTRIBUTION_PER_POWER = 1.5;
// ---- Hunting ----
export const HUNT_FIND_CHANCE = 0.3;
export const HUNT_STONES: [number, number] = [4, 12];
export const HUNT_CORE_CHANCE = 0.12;
export const HUNT_INJURY_CHANCE = 0.03;
// ---- Raids ----
export const RAID_CHANCE = 1 / 150; // per hostile rival per day
export const GUARDIAN_DEFENCE = 1.5;
export const OTHER_DEFENCE = 0.3;
export const ARRAY_DEFENCE = 25;
// ---- Ambitions ----
export const AMBITION_CHANCE = 1 / 45;
export const AMBITIONS: Record<AmbitionKind, { goal: number; text: (n: number) => string }> = {
  treasure: { goal: 1, text: () => 'own a treasure' },
  breakthrough: { goal: 1, text: () => 'reach Foundation Establishment' },
  pills: { goal: 3, text: (n) => `take ${n} Qi Gathering Pills` },
  glory: { goal: 2, text: (n) => `return from ${n} successful expeditions` },
};

export const SWORD_POWER = 1.2;
export const BEAST_POWER = 1.15;
export const BEAST_LUCK = 2;
export const BODY_INJURY = 0.7;
export const TALISMAN_PARTY_INJURY = 0.8;
export const FORMATION_QI = 0.05;
export const PATH_BONUS_CAP = { alchemy: 2, formation: 3 };

export const DILIGENT_QI = 1.2;
export const RECKLESS_POWER = 1.25;
export const RECKLESS_INJURY = 1.5;
export const GREEDY_CUT = 0.2;
export const KIND_PARTY = 1.1;

// ---- Economy ----
export const UPKEEP_PER_DISCIPLE = 1;
export const RECRUIT_COST = 30;
export const CANDIDATE_INTERVAL = 10;
export const REWARD_COST = 20;
export const REWARD_LOYALTY = 15;
export const DESERT_LOYALTY = 30;
export const DESERT_CHANCE = 0.03;
export const BEAST_CORE_VALUE = 15;

export interface BuildingInfo {
  label: string;
  icon: string;
  baseCost: number;
  effect: string;
  renown: number;
}

export const BUILDINGS: Record<BuildingId, BuildingInfo> = {
  mainHall: { label: 'Main Hall', icon: '🏯', baseCost: 100, effect: '+3 disciple capacity', renown: 5 },
  gatheringArray: { label: 'Spirit Gathering Array', icon: '🌀', baseCost: 150, effect: '+20% qi for everyone', renown: 2 },
  herbGarden: { label: 'Herb Garden', icon: '🌿', baseCost: 60, effect: '+2 herbs per day', renown: 2 },
  alchemyRoom: { label: 'Alchemy Room', icon: '⚗️', baseCost: 120, effect: 'Unlocks pill brewing', renown: 2 },
};
export const BASE_CAPACITY = 5; // at Main Hall level 1
export const CAPACITY_PER_HALL_LEVEL = 3;
export const ARRAY_QI_PER_LEVEL = 0.2;
export const HERBS_PER_GARDEN_LEVEL = 2;
export const BUILD_DAYS_PER_LEVEL = 3;

export interface PillInfo {
  label: string;
  icon: string;
  herbs: number;
  alchemyLevel: number;
  effect: string;
}

export const PILLS: Record<PillId, PillInfo> = {
  qiGathering: { label: 'Qi Gathering Pill', icon: '💊', herbs: 5, alchemyLevel: 1, effect: '+50% qi for 10 days' },
  healing: { label: 'Healing Pill', icon: '🩹', herbs: 3, alchemyLevel: 1, effect: 'Halves recovery time' },
  foundation: { label: 'Foundation Pill', icon: '🔮', herbs: 20, alchemyLevel: 1, effect: '+15% breakthrough chance' },
};
export const QI_PILL_BONUS = 0.5;
export const QI_PILL_DAYS = 10;
export const FOUNDATION_PILL_BONUS = 0.15;

// ---- Expeditions ----
export interface SiteInfo {
  label: string;
  tier: Tier;
  /** Renown needed before scouts find it. */
  unlockRenown: number;
  icon: string;
  danger: number;
  days: number;
  stones: [number, number];
  herbs: [number, number];
  beastCores: [number, number];
  treasureChance: number;
  treasurePower: [number, number];
}

export const SITES: Record<SiteId, SiteInfo> = {
  mistyWoods: {
    label: 'Misty Woods', icon: '🌫️', tier: 'local', unlockRenown: 0, danger: 25, days: 3,
    stones: [20, 40], herbs: [3, 6], beastCores: [0, 0], treasureChance: 0, treasurePower: [0, 0],
  },
  ghostBamboo: {
    label: 'Ghost Bamboo Grove', icon: '🎋', tier: 'local', unlockRenown: 30, danger: 70, days: 4,
    stones: [30, 60], herbs: [8, 15], beastCores: [0, 0], treasureChance: 0.03, treasurePower: [10, 25],
  },
  abandonedMine: {
    label: 'Abandoned Mine', icon: '⛏️', tier: 'local', unlockRenown: 0, danger: 120, days: 5,
    stones: [60, 120], herbs: [0, 0], beastCores: [0, 0], treasureChance: 0.05, treasurePower: [15, 40],
  },
  sunkenTomb: {
    label: 'Sunken Tomb', icon: '⚱️', tier: 'local', unlockRenown: 80, danger: 200, days: 6,
    stones: [120, 260], herbs: [0, 0], beastCores: [0, 0], treasureChance: 0.25, treasurePower: [25, 60],
  },
  beastRidge: {
    label: 'Beast Ridge', icon: '🐺', tier: 'local', unlockRenown: 0, danger: 300, days: 8,
    stones: [200, 400], herbs: [0, 0], beastCores: [1, 3], treasureChance: 0.15, treasurePower: [40, 90],
  },
  crimsonMarsh: {
    label: 'Crimson Lotus Marsh', icon: '🪷', tier: 'region', unlockRenown: 1000, danger: 500, days: 7,
    stones: [300, 500], herbs: [20, 40], beastCores: [1, 2], treasureChance: 0.15, treasurePower: [60, 120],
  },
  thunderPeak: {
    label: 'Thunder Peak', icon: '⚡', tier: 'region', unlockRenown: 1000, danger: 900, days: 10,
    stones: [600, 1200], herbs: [0, 0], beastCores: [2, 4], treasureChance: 0.3, treasurePower: [100, 200],
  },
};
/** Region tier opens at this renown once a disciple reaches Foundation Establishment. */
export const REGION_RENOWN = 1000;

// ---- Rival sects ----
export const RIVALS: Record<RivalId, { name: string; color: string; strength: number; relation: number; growth: number }> = {
  bloodMoon: { name: 'Blood Moon Sect', color: '#8f1d22', strength: 140, relation: -30, growth: 0.35 },
  azureSword: { name: 'Azure Sword Pavilion', color: '#3b5f8a', strength: 110, relation: 0, growth: 0.3 },
  hundredHerb: { name: 'Hundred Herb Valley', color: '#4d7a3e', strength: 60, relation: 20, growth: 0.2 },
};
export const HOSTILE_RELATION = -20;
export const FRIENDLY_RELATION = 30;
export const POACH_CHANCE = 0.3;
/** A rival's champion is this share of its strength. */
export const CHAMPION_SHARE = 0.4;
export const TOURNAMENT_DAY = 180; // day of each year
export const TOURNAMENT_PRIZES = [
  { renown: 50, stones: 200 },
  { renown: 25, stones: 80 },
  { renown: 10, stones: 0 },
  { renown: -10, stones: 0 },
];

// ---- Events ----
export const HOME_EVENT_CHANCE = 0.05; // per day
export const ROAD_EVENT_CHANCE = 0.35; // once per expedition, at the halfway point
export const EVENT_EXPIRY_DAYS = 20;
export const MAX_PENDING_EVENTS = 3;

// ---- Standing orders ----
/** Orders need an elder: a disciple at this Qi Condensation layer or in Foundation. */
export const ELDER_LAYER = 7;
export const AUTO_HEAL_MIN_DAYS = 4;
export const RECRUIT_RESERVE = 50;
export const MARKET_RENOWN = 50;
export const MARKET_HERBS = { herbs: 10, stones: 25 };
export const SELL_AT_MARKET = 0.75;

export const MAX_PARTY = 4;
export const RATIO_SWING = 0.2;
export const TREASURE_VALUE_PER_POWER = 3;
export const SELL_WITHOUT_VAULT = 0.5;
export const LIGHT_INJURY_DAYS = 5;
export const INJURY_DAYS = 15;
export const OFFLINE_NEAR_DEATH_DAYS = 30;

export interface Outcome {
  label: 'Triumph' | 'Success' | 'Partial' | 'Failure';
  minRatio: number;
  lootMult: [number, number];
  injuryChance: number;
  injuryDays: number;
  deathChance: number;
  renown: number;
  loyalty: number;
}

// Ordered best first.
export const OUTCOMES: Outcome[] = [
  { label: 'Triumph', minRatio: 1.5, lootMult: [1.5, 1.5], injuryChance: 0, injuryDays: 0, deathChance: 0, renown: 2, loyalty: 5 },
  { label: 'Success', minRatio: 1.0, lootMult: [1, 1], injuryChance: 0.1, injuryDays: LIGHT_INJURY_DAYS, deathChance: 0, renown: 1, loyalty: 3 },
  { label: 'Partial', minRatio: 0.7, lootMult: [0.5, 0.5], injuryChance: 0.3, injuryDays: INJURY_DAYS, deathChance: 0, renown: 0, loyalty: 0 },
  { label: 'Failure', minRatio: 0, lootMult: [0, 0.2], injuryChance: 0.5, injuryDays: INJURY_DAYS, deathChance: 0.1, renown: -3, loyalty: -5 },
];
export const DEATH_RENOWN = -2;
export const DESERTION_RENOWN = -5;
export const CONTRIBUTION_PER_STONES = 10; // 1 contribution per 10 stones of loot

// ---- Recruits ----
export const START_AGE_YEARS: [number, number] = [14, 24];
export const SURNAMES = ['Lin', 'Zhao', 'Wang', 'Chen', 'Li', 'Su', 'Mo', 'Bai', 'Han', 'Xiao', 'Ye', 'Qin', 'Lu', 'Feng', 'Gu', 'Shen'];
export const GIVEN_NAMES = [
  'Yun', 'Feng', 'Xue', 'Hao', 'Lan', 'Jian', 'Mei', 'Tian', 'Rui', 'Ling', 'Chen', 'Yu', 'Shan', 'Qing',
  'Wei', 'Yan', 'Zhi', 'Ning', 'Hua', 'Bo', 'Xin', 'Long', 'Ming', 'Yi',
];
export const TREASURE_NAMES = [
  'Jade Talisman', 'Iron Spirit Sword', 'Cloudstep Boots', 'Bronze Mirror', 'Serpent Whip',
  'Thunder Seal', 'Crimson Fan', 'Turtle Shell Shield', 'Moonlight Hairpin', 'Black Iron Saber',
];
