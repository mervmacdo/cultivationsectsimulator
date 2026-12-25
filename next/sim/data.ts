// Every tunable and every definition lives here. Numbers are first guesses for playtesting.
import type { BuildingId, Grade, ItemKind, PostId, Rank, RealmId, Root, Talent, Trait } from './types';

export const GAME_TITLE = 'Sect Patriarch';
export const SAVE_VERSION = 1;
export const STORAGE_KEY = 'sect-patriarch-next';
export const DAYS_PER_MONTH = 30;
export const DAYS_PER_YEAR = 360;
export const MS_PER_DAY = 10000; // at 1x: a month is 5 minutes, a year an hour
export const LOG_LIMIT = 300;
export const PERMADEATH = true;

// ---- Cultivation ----
export const REALMS: Record<RealmId, { label: string; qiMult: number; power: (layer: number) => number; qiFor: (layer: number) => number; lifespan: number }> = {
  qi: { label: 'Qi Condensation', qiMult: 1, power: (l) => 10 * l, qiFor: (l) => Math.round(60 * l ** 1.5), lifespan: 100 },
  foundation: { label: 'Foundation Establishment', qiMult: 3, power: (l) => 120 + 40 * l, qiFor: (l) => Math.round(900 * l ** 1.5), lifespan: 200 },
  core: { label: 'Core Formation', qiMult: 9, power: (l) => 600 + 150 * l, qiFor: (l) => Math.round(12000 * l ** 1.5), lifespan: 500 },
};
export const NEXT_REALM: Record<RealmId, RealmId | null> = { qi: 'foundation', foundation: 'core', core: null };
export const BASE_QI = 10;
export const ROOT_MULT: Record<Root, number> = { mortal: 0.5, common: 1, good: 1.6, heavenly: 2.8 };
export const ROOT_LABEL: Record<Root, string> = { mortal: 'Mortal', common: 'Common', good: 'Good', heavenly: 'Heavenly' };
export const SECLUSION_QI = 1.25; // no post
export const POST_QI = 0.85; // working a post
export const PURSE_QI = 0.4; // burning stones from their purse
export const PILL_QI = 0.5;
export const ARRAY_QI = 0.15; // per array level
export const FORMATION_QI = 0.05; // per formation master, max 3
export const INSTRUCTOR_QI = 0.25; // outer and inner disciples, with any instructor home
/** Stones a disciple burns per day from their purse, by realm (in low stones). */
export const PURSE_BURN: Record<RealmId, number> = { qi: 1, foundation: 5, core: 25 };

// ---- Tribulations ----
export const TRIBULATION = {
  prepDays: 10,
  waves: { foundation: 3, core: 6 } as Record<RealmId, number>,
  waveDamage: { foundation: 45, core: 60 } as Record<RealmId, number>,
  pill: 0.3, // share of damage the realm's pill absorbs
  protector: 0.25,
  arrayPerLevel: 0.06, // per array level, max 0.3
  formationMaster: 0.1,
  talisman: 0.05, // each, max 4
  renown: { foundation: 40, core: 150 } as Record<RealmId, number>,
};
export const TRIBULATION_PILL: Record<RealmId, string> = { qi: 'foundationPill', foundation: 'corePill', core: 'corePill' };

// ---- Ranks and stipends ----
export const RANK_LABEL: Record<Rank, string> = { outer: 'Outer disciple', inner: 'Inner disciple', core: 'Core disciple', elder: 'Elder' };
export const STIPEND_OPTIONS = [0, 10, 20, 40, 80, 150];
/** What a disciple of each rank feels they deserve each month. Less hurts mood. */
export const STIPEND_EXPECTED: Record<Rank, number> = { outer: 10, inner: 20, core: 80, elder: 150 };

// ---- Disciples ----
export const TRAITS: Record<Trait, string> = {
  diligent: '+20% cultivation',
  lazy: 'Skips work one day in five',
  greedy: 'Pockets some loot',
  brave: 'Volunteers for danger, +10% power',
  timid: '-10% power, rarely injured',
  loyal: 'Loyalty stays high',
  ambitious: 'Wants more, works harder for it',
  kind: 'Lifts the mood of those around them',
};
export const TALENTS: Record<Talent, { label: string; color: string }> = {
  sword: { label: 'Sword', color: '#3b5f8a' },
  alchemy: { label: 'Alchemy', color: '#8a5a1f' },
  formation: { label: 'Formation', color: '#2f6f62' },
  beast: { label: 'Beast taming', color: '#6f7d4c' },
  body: { label: 'Body refining', color: '#9b3b2c' },
  talisman: { label: 'Talisman', color: '#7d6418' },
};
export const SURNAMES = ['Lin', 'Wang', 'Zhao', 'Chen', 'Liu', 'Yang', 'Huang', 'Zhou', 'Wu', 'Xu', 'Sun', 'Ma', 'Hu', 'Guo', 'He', 'Gao', 'Luo', 'Zheng', 'Liang', 'Xie', 'Song', 'Tang', 'Han', 'Feng', 'Deng', 'Cao', 'Peng', 'Zeng', 'Xiao', 'Tian'];
export const GIVEN = ['Yue', 'Feng', 'Xue', 'Hao', 'Lan', 'Ming', 'Rui', 'Shan', 'Tian', 'Wei', 'Xin', 'Yan', 'Yun', 'Zhi', 'Bai', 'Chen', 'Hua', 'Jian', 'Ling', 'Mei', 'Qing', 'Shu', 'Ting', 'Xiao', 'Yi', 'Zhen', 'Long', 'Bo', 'Ning', 'Ke'];

// ---- Posts ----
export interface PostInfo {
  label: string;
  icon: string;
  suits: Talent[];
  needs?: BuildingId;
  /** Never sent away from the sect. */
  staysHome?: boolean;
  minRealm?: RealmId;
  text: string;
}
export const POSTS: Record<PostId, PostInfo> = {
  none: { label: 'Secluded cultivation', icon: '🧘', suits: [], text: 'No post. Cultivates 25% faster.' },
  gate: { label: 'Gate guard', icon: '🛡️', suits: ['body', 'sword'], staysHome: true, text: 'Screens candidates (one more each month), halves poaching, fights raids.' },
  guardian: { label: 'Sect guardian', icon: '🏯', suits: ['sword', 'body'], staysHome: true, text: 'Defends the sect at 1.5x power and can protect a tribulation. Never sent away.' },
  gardener: { label: 'Herb gardener', icon: '🌿', suits: ['alchemy', 'beast'], needs: 'garden', text: 'Grows herbs, and now and then a rare spirit herb.' },
  alchemist: { label: 'Alchemist', icon: '⚗️', suits: ['alchemy'], needs: 'alchemy', text: 'Brews pills from known recipes toward your stock targets.' },
  smith: { label: 'Blacksmith', icon: '🔨', suits: ['sword', 'body'], needs: 'forge', text: 'Forges artifacts from known plans and ore toward your targets.' },
  formation: { label: 'Formation master', icon: '🌀', suits: ['formation'], text: '+5% cultivation for the whole sect, stronger defence, and tribulation support.' },
  talisman: { label: 'Talisman master', icon: '📜', suits: ['talisman'], needs: 'talismanRoom', text: 'Writes talismans for parties, defence and tribulations.' },
  scripture: { label: 'Scripture keeper', icon: '📚', suits: ['formation', 'talisman'], needs: 'library', text: 'Disciples learn manuals twice as fast. Copies scrolls to sell.' },
  hunter: { label: 'Demon hunter', icon: '🗡️', suits: ['sword', 'beast'], text: 'Hunts demons nearby for demon cores and spirit stones. Some risk.' },
  scout: { label: 'Scout', icon: '🦅', suits: ['beast'], text: 'Learns more about secret realms before they open, and warns of raids.' },
  steward: { label: 'Steward', icon: '💰', suits: [], text: 'Runs your shopping errands to the market town and bids at auctions.' },
  mission: { label: 'Run missions', icon: '🗺️', suits: ['sword', 'beast', 'body'], text: 'Keeps taking jobs from the board with the others on this order, when the party is strong enough.' },
  instructor: { label: 'Instructor', icon: '🎓', suits: [], minRealm: 'foundation', staysHome: true, text: 'Outer and inner disciples cultivate 25% faster.' },
};
export const SUITED_SPEED = 1.5;
export const POST_CONTRIBUTION = 1; // per day worked

// ---- Buildings ----
export const BUILDINGS: Record<BuildingId, { label: string; icon: string; cost: number; text: string; max: number }> = {
  hall: { label: 'Main Hall', icon: '🏯', cost: 200, max: 6, text: 'Sect level. Each level allows more buildings levels and renown.' },
  dorms: { label: 'Dormitories', icon: '🏠', cost: 120, max: 6, text: '+4 disciples per level.' },
  array: { label: 'Spirit Gathering Array', icon: '🔆', cost: 150, max: 5, text: '+15% cultivation per level, tribulation support, defence.' },
  garden: { label: 'Herb Garden', icon: '🌱', cost: 100, max: 5, text: 'Lets gardeners work. Each level grows more.' },
  alchemy: { label: 'Alchemy Room', icon: '⚗️', cost: 150, max: 5, text: 'Lets alchemists work. Each level brews faster.' },
  forge: { label: 'Forge', icon: '🔨', cost: 180, max: 5, text: 'Lets blacksmiths work. Each level forges faster.' },
  library: { label: 'Library', icon: '📚', cost: 160, max: 5, text: 'Holds manuals so disciples can learn them.' },
  talismanRoom: { label: 'Talisman Room', icon: '📜', cost: 120, max: 5, text: 'Lets talisman masters work.' },
  wall: { label: 'Protective Wall', icon: '🧱', cost: 140, max: 5, text: '+30 defence per level against raids.' },
};
export const BUILD_DAYS = 8; // x level
export const DORM_CAPACITY = 4;
export const BASE_CAPACITY = 7;
export const WALL_DEFENCE = 30;
export const ARRAY_DEFENCE = 20;

// ---- Items ----
export interface ItemInfo {
  label: string;
  kind: ItemKind;
  icon: string;
  /** Market value in low stones. */
  value: number;
  text: string;
  power?: number; // artifacts and skills (flat for artifacts, % for attack skills)
  qiMult?: number; // methods
  /** Recipes and plans: what they make, from what. */
  makes?: string;
  inputs?: Record<string, number>;
  days?: number; // craft days
  /** Methods: highest realm it can carry you to. */
  maxRealm?: RealmId;
}
export const ITEMS: Record<string, ItemInfo> = {
  // Pills
  qiPill: { label: 'Qi Gathering Pill', kind: 'pill', icon: '💊', value: 15, text: '+50% cultivation for 10 days.' },
  healPill: { label: 'Healing Pill', kind: 'pill', icon: '🩹', value: 12, text: 'Halves recovery time.' },
  foundationPill: { label: 'Foundation Pill', kind: 'pill', icon: '🌕', value: 400, text: 'Absorbs 30% of Foundation tribulation lightning.' },
  corePill: { label: 'Golden Core Pill', kind: 'pill', icon: '🌟', value: 6000, text: 'Absorbs 30% of Core tribulation lightning.' },
  // Materials
  herb: { label: 'Spirit herb', kind: 'material', icon: '🌿', value: 2, text: 'Common alchemy ingredient.' },
  rareHerb: { label: 'Rare spirit grass', kind: 'material', icon: '🍀', value: 40, text: 'Needed for higher pills.' },
  ore: { label: 'Spirit ore', kind: 'material', icon: '🪨', value: 6, text: 'For forging artifacts.' },
  demonCore: { label: 'Demon core', kind: 'material', icon: '🔮', value: 20, text: 'From slain demons. Sells well, used in strong artifacts.' },
  talismanCharge: { label: 'Talisman', kind: 'material', icon: '📜', value: 10, text: 'Carried by parties (fewer injuries) and used in tribulations.' },
  // Artifacts
  ironSword: { label: 'Iron Spirit Sword', kind: 'artifact', icon: '🗡️', value: 60, power: 12, text: '+12 power.' },
  jadeSword: { label: 'Jade Flying Sword', kind: 'artifact', icon: '⚔️', value: 300, power: 40, text: '+40 power.' },
  demonBlade: { label: 'Demon-bone Blade', kind: 'artifact', icon: '🦴', value: 900, power: 90, text: '+90 power.' },
  // Methods
  basicBreath: { label: 'Basic Breathing Method', kind: 'method', icon: '📘', value: 0, qiMult: 1, maxRealm: 'foundation', text: 'Everyone starts with it. Carries you to Foundation.' },
  azureCloud: { label: 'Azure Cloud Scripture', kind: 'method', icon: '📗', value: 500, qiMult: 1.3, maxRealm: 'core', text: '1.3x cultivation. Reaches Core Formation.' },
  nineSuns: { label: 'Nine Suns Art', kind: 'method', icon: '📕', value: 2500, qiMult: 1.7, maxRealm: 'core', text: '1.7x cultivation. Reaches Core Formation.' },
  // Skills
  flyingSword: { label: 'Flying Sword Art', kind: 'skill', icon: '🗡️', value: 250, power: 20, text: 'Attack skill: +20% power.' },
  goldenBell: { label: 'Golden Bell Shield', kind: 'skill', icon: '🔔', value: 250, text: 'Defence skill: half as many injuries, more tribulation endurance.' },
  cloudStep: { label: 'Cloud Step', kind: 'skill', icon: '☁️', value: 250, text: 'Movement skill: escapes death once per trip.' },
  // Recipes and plans
  qiPillRecipe: { label: 'Recipe: Qi Gathering Pill', kind: 'recipe', icon: '📜', value: 60, makes: 'qiPill', inputs: { herb: 3 }, days: 2, text: 'Teaches alchemists the Qi Gathering Pill.' },
  healPillRecipe: { label: 'Recipe: Healing Pill', kind: 'recipe', icon: '📜', value: 60, makes: 'healPill', inputs: { herb: 2 }, days: 2, text: 'Teaches alchemists the Healing Pill.' },
  foundationRecipe: { label: 'Recipe: Foundation Pill', kind: 'recipe', icon: '📜', value: 1500, makes: 'foundationPill', inputs: { herb: 10, rareHerb: 3 }, days: 12, text: 'Teaches alchemists the Foundation Pill.' },
  coreRecipe: { label: 'Recipe: Golden Core Pill', kind: 'recipe', icon: '📜', value: 20000, makes: 'corePill', inputs: { rareHerb: 12, demonCore: 6 }, days: 30, text: 'Teaches alchemists the Golden Core Pill.' },
  ironSwordPlan: { label: 'Plan: Iron Spirit Sword', kind: 'plan', icon: '📐', value: 80, makes: 'ironSword', inputs: { ore: 5 }, days: 6, text: 'Teaches blacksmiths the Iron Spirit Sword.' },
  jadeSwordPlan: { label: 'Plan: Jade Flying Sword', kind: 'plan', icon: '📐', value: 900, makes: 'jadeSword', inputs: { ore: 12, demonCore: 2 }, days: 15, text: 'Teaches blacksmiths the Jade Flying Sword.' },
};
export const STARTING_ITEMS: Record<string, number> = {
  basicBreath: 1, qiPillRecipe: 1, healPillRecipe: 1, ironSwordPlan: 1, herb: 20, ore: 10, qiPill: 3, healPill: 2,
};
export const LEARN_DAYS = 20; // to learn a manual, halved with a scripture keeper

// ---- Stones ----
export const GRADE_VALUE: Record<Grade, number> = { low: 1, mid: 100, high: 10000 };
export const GRADE_LABEL: Record<Grade, string> = { low: 'low-grade', mid: 'mid-grade', high: 'high-grade' };

// ---- Hunting ----
export const HUNT = { chance: 0.3, stones: [4, 12] as [number, number], core: 0.15, injury: 0.03 };

// ---- Secret realms ----
export interface RealmDef {
  label: string;
  /** Cycle in days, or null for a one-off. */
  every: number | null;
  firstDay: number;
  maxRealm: RealmId; // entry limit: this realm or below
  party: number;
  days: number;
  danger: [number, number];
  element: string;
  text: string;
  loot: { stones: [number, number]; grade: Grade; items: string[]; picks: number };
}
export const SECRET_REALMS: Record<string, RealmDef> = {
  mistyRemnant: {
    label: 'Misty Valley Remnant', every: 360, firstDay: 60, maxRealm: 'qi', party: 5, days: 10, danger: [40, 90], element: 'Water',
    text: 'A small pocket world that surfaces in the valley mist each spring. Only Qi Condensation cultivators can pass its barrier.',
    loot: { stones: [80, 200], grade: 'low', items: ['qiPill', 'healPill', 'rareHerb', 'ironSword', 'ore', 'flyingSword'], picks: 3 },
  },
  swordTomb: {
    label: 'Fallen Sword Tomb', every: null, firstDay: 300, maxRealm: 'qi', party: 4, days: 14, danger: [120, 220], element: 'Metal',
    text: 'The tomb of a sword immortal, opened once by an earthquake. It will seal itself forever after.',
    loot: { stones: [200, 500], grade: 'low', items: ['jadeSword', 'flyingSword', 'azureCloud', 'jadeSwordPlan', 'foundationRecipe'], picks: 2 },
  },
  crimsonPalace: {
    label: 'Crimson Flame Palace', every: 1080, firstDay: 720, maxRealm: 'foundation', party: 3, days: 20, danger: [400, 800], element: 'Fire',
    text: 'A palace of a fire sect wiped out ten thousand years ago. Opens every three years. Foundation cultivators and below.',
    loot: { stones: [5, 15], grade: 'mid', items: ['nineSuns', 'corePill', 'coreRecipe', 'demonBlade', 'goldenBell', 'cloudStep'], picks: 2 },
  },
  lotusRealm: {
    label: 'Sunken Lotus Realm', every: null, firstDay: 540, maxRealm: 'foundation', party: 5, days: 16, danger: [250, 500], element: 'Wood',
    text: 'A drowned garden realm rich in herbs, found once in a generation.',
    loot: { stones: [300, 800], grade: 'low', items: ['rareHerb', 'rareHerb', 'foundationPill', 'foundationRecipe', 'goldenBell'], picks: 3 },
  },
};
export const ANNOUNCE_DAYS = 25; // notice before a realm opens

// ---- Jobs board ----
export const JOB_TEMPLATES: { title: string; danger: [number, number]; days: number; reward: [number, number]; extra?: string }[] = [
  { title: 'Escort a salt caravan to Jade Lake', danger: [15, 40], days: 6, reward: [40, 80] },
  { title: 'Clear a wolf demon den above Stone Village', danger: [30, 70], days: 5, reward: [50, 100], extra: 'demonCore' },
  { title: 'Gather spirit herbs in the Ghost Bamboo Grove', danger: [20, 50], days: 4, reward: [20, 40], extra: 'herb' },
  { title: 'Reopen the collapsed spirit ore mine', danger: [40, 90], days: 8, reward: [60, 120], extra: 'ore' },
  { title: 'Slay the river serpent troubling the ferry', danger: [80, 160], days: 7, reward: [150, 260], extra: 'demonCore' },
  { title: 'Find the magistrate\u2019s missing son in the marsh', danger: [25, 60], days: 5, reward: [60, 90] },
  { title: 'Hunt the three-eyed demon ape on Thunder Ridge', danger: [200, 400], days: 10, reward: [400, 700], extra: 'demonCore' },
];
export const JOBS_ON_BOARD = 4;

// ---- Auctions and the market ----
export const AUCTION_EVERY = 180;
export const AUCTION_FIRST = 150;
export const AUCTION_POOL = ['azureCloud', 'flyingSword', 'goldenBell', 'cloudStep', 'jadeSword', 'foundationRecipe', 'foundationPill', 'jadeSwordPlan', 'nineSuns'];
export const MARKET_POOL = ['herb', 'ore', 'rareHerb', 'qiPill', 'healPill', 'ironSword', 'talismanCharge', 'flyingSword', 'azureCloud', 'demonCore'];
export const MARKET_SIZE = 6;
export const ERRAND_DAYS = 6;
export const SELL_RATE = 0.6;

// ---- Rivals, raids, tournaments ----
export const RIVALS = [
  { id: 'bloodMoon', name: 'Blood Moon Sect', color: '#8f1d22', strength: 120, growth: 0.3, relation: -30 },
  { id: 'azureSword', name: 'Azure Sword Pavilion', color: '#3b5f8a', strength: 100, growth: 0.28, relation: 0 },
  { id: 'hundredHerb', name: 'Hundred Herb Valley', color: '#4d7a3e', strength: 60, growth: 0.2, relation: 25 },
];
export const HOSTILE = -20;
export const RAID_CHANCE = 1 / 160;
export const TOURNAMENT_DAY = 240; // of each year
export const TOURNAMENT_PRIZES = [{ renown: 60, low: 300 }, { renown: 30, low: 120 }, { renown: 10, low: 40 }, { renown: 0, low: 0 }];

// ---- Recruiting ----
export const RECRUIT_COST = 30;
export const ROOT_WEIGHTS: Record<Root, number> = { mortal: 30, common: 50, good: 17, heavenly: 3 };

// ---- Events ----
export const EVENT_DAYS = 15;
export const HOME_EVENT_CHANCE = 0.04;

export const OUTCOMES = [
  { min: 1.5, label: 'Triumph', loot: 1.4, injury: 0, death: 0 },
  { min: 1.0, label: 'Success', loot: 1, injury: 0.1, death: 0 },
  { min: 0.7, label: 'Partial', loot: 0.5, injury: 0.35, death: 0.03 },
  { min: 0, label: 'Disaster', loot: 0.1, injury: 0.6, death: 0.12 },
];

export const OFFLINE_CAP_HOURS = 8;
export const OFFLINE_SPEED = 0.25;
