// Every tunable and every definition lives here. Numbers are first guesses for playtesting.
import type { DaoId, Stance, BackgroundId, BattleMove, BattleTactic, BuildingId, Element, SignatureKind, Grade, ItemKind, PartyOrder, PostId, Rank, RealmId, Root, Talent, Trait } from './types';

export const GAME_TITLE = 'Sect Patriarch';
export const SAVE_VERSION = 14;
export const STORAGE_KEY = 'sect-patriarch-next';
export const DAYS_PER_MONTH = 30;
export const DAYS_PER_YEAR = 360;
export const MS_PER_DAY = 10000; // at 1x: a month is 5 minutes, a year an hour
export const LOG_LIMIT = 300;
export const PERMADEATH = true;

// ---- Cultivation ----
export const REALMS: Record<RealmId, { label: string; qiMult: number; power: (layer: number) => number; qiFor: (layer: number) => number; lifespan: number }> = {
  qi: { label: 'Qi Condensation', qiMult: 1, power: (l) => 10 * l, qiFor: (l) => Math.round(90 * l ** 1.5), lifespan: 100 },
  foundation: { label: 'Foundation Establishment', qiMult: 3, power: (l) => 120 + 40 * l, qiFor: (l) => Math.round(1800 * l ** 1.5), lifespan: 200 },
  core: { label: 'Core Formation', qiMult: 9, power: (l) => 600 + 150 * l, qiFor: (l) => Math.round(12000 * l ** 1.5), lifespan: 500 },
  // Past Core no manual shows the way: disciples can only follow where the patriarch has walked (see walkedAhead).
  nascent: { label: 'Nascent Soul', qiMult: 27, power: (l) => 3000 + 700 * l, qiFor: (l) => Math.round(60000 * l ** 1.5), lifespan: 1000 },
  soul: { label: 'Soul Formation', qiMult: 81, power: (l) => 14000 + 3000 * l, qiFor: (l) => Math.round(280000 * l ** 1.5), lifespan: 2000 },
};
export const NEXT_REALM: Record<RealmId, RealmId | null> = { qi: 'foundation', foundation: 'core', core: 'nascent', nascent: 'soul', soul: null };
export const BASE_QI = 10;
export const ROOT_MULT: Record<Root, number> = { mortal: 0.5, common: 1, good: 1.4, heavenly: 2.2 };
export const ROOT_LABEL: Record<Root, string> = { mortal: 'Mortal', common: 'Common', good: 'Good', heavenly: 'Heavenly' };
export const SECLUSION_QI = 1.25; // no post
export const POST_QI = 0.85; // working a post
export const PURSE_QI = 0.4; // burning stones from their purse
export const PILL_QI = 0.5;
export const ARRAY_QI = 0.15; // per array level
export const FORMATION_QI = 0.05; // per formation master, max 3
export const INSTRUCTOR_QI = 0.25; // outer and inner disciples, with any instructor home
/** Stones a disciple burns per day from their purse, by realm (in low stones). */
export const PURSE_BURN: Record<RealmId, number> = { qi: 1, foundation: 5, core: 25, nascent: 100, soul: 400 };

// ---- Tribulations ----
export const TRIBULATION = {
  waves: { foundation: 3, core: 6, nascent: 7, soul: 8 } as Record<RealmId, number>,
  waveDamage: { foundation: 50, core: 85, nascent: 105, soul: 125 } as Record<RealmId, number>,
  pill: 0.3, // share of damage the realm's pill absorbs
  protector: 0.25,
  arrayPerLevel: 0.06, // per array level, max 0.3
  formationMaster: 0.1,
  talisman: 0.05, // each, max 4
  renown: { foundation: 40, core: 150, nascent: 500, soul: 1500 } as Record<RealmId, number>,
  /** How much more lightning a body of each realm can take. */
  body: { qi: 0, foundation: 0, core: 35, nascent: 75, soul: 120 } as Record<RealmId, number>,
  /** Only this many healing pills and talismans can reach someone through the lightning. */
  maxHeals: 3,
  maxTalismans: 4,
  // Stepping in during a live tribulation
  healPill: 25, // hp restored
  talismanBlock: 0.4, // of the next strike, per talisman, up to 0.8
  stonesBoost: 0.15, // extra shield for the next strike
  stonesCost: { foundation: 60, core: 600, nascent: 3000, soul: 12000 } as Record<RealmId, number>,
  patriarchRenown: 10, // the heavens resent interference
};
export const TRIBULATION_PILL: Record<RealmId, string> = { qi: 'foundationPill', foundation: 'corePill', core: 'nascentPill', nascent: 'nascentPill', soul: 'nascentPill' };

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
  calm: 'Steady heart: mood never sinks low, +15 tribulation endurance',
  curious: 'Learns manuals 40% faster',
  proud: '+10% power, sulks more when underpaid',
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
  /** Makes or tends something every day: not sent out, and joins events only on a call to arms. */
  works?: boolean;
  minRealm?: RealmId;
  text: string;
}
export const POSTS: Record<PostId, PostInfo> = {
  none: { label: 'Secluded cultivation', icon: '🧘', suits: [], text: 'No post. Cultivates 25% faster.' },
  gate: { label: 'Gate guard', icon: '🛡️', suits: ['body', 'sword'], staysHome: true, text: 'Brings one more hopeful to the gate each month, halves poaching, fights raids.' },
  guardian: { label: 'Sect guardian', icon: '🏯', suits: ['sword', 'body'], staysHome: true, text: 'Defends the sect at 1.5x power and can protect a tribulation. Never sent away.' },
  gardener: { label: 'Herb gardener', icon: '🌿', suits: ['alchemy', 'beast'], works: true, needs: 'garden', text: 'Grows herbs, and now and then a rare spirit herb.' },
  alchemist: { label: 'Alchemist', icon: '⚗️', suits: ['alchemy'], works: true, needs: 'alchemy', text: 'Brews pills from known recipes toward your stock targets.' },
  smith: { label: 'Blacksmith', icon: '🔨', suits: ['sword', 'body'], works: true, needs: 'forge', text: 'Forges artifacts from known plans and ore toward your targets.' },
  formation: { label: 'Formation master', icon: '🌀', suits: ['formation'], text: '+5% cultivation for the whole sect, stronger defence, and tribulation support.' },
  talisman: { label: 'Talisman master', icon: '📜', suits: ['talisman'], works: true, needs: 'talismanRoom', text: 'Writes talismans from known patterns and ingredients: warding, thunder and escape talismans.' },
  scripture: { label: 'Scripture keeper', icon: '📚', suits: ['formation', 'talisman'], works: true, needs: 'library', text: 'Disciples learn manuals twice as fast. Writes Scrolls of Insight from known texts, or copies scrolls to sell.' },
  hunter: { label: 'Demon hunter', icon: '🗡️', suits: ['sword', 'beast'], text: 'Hunts demons nearby for demon cores and spirit stones. Some risk.' },
  scout: { label: 'Scout', icon: '🦅', suits: ['beast'], text: 'Learns more about secret realms before they open, and warns of raids.' },
  steward: { label: 'Steward', icon: '💰', suits: [], text: 'Runs your shopping errands to the market town and bids at auctions.' },
  mission: { label: 'Run missions', icon: '🗺️', suits: ['sword', 'beast', 'body'], text: 'Keeps taking jobs from the board with the others on this order, when the party is strong enough.' },
  healer: { label: 'Physician', icon: '🩺', suits: ['alchemy'], works: true, text: 'Treats the injured so they recover faster, twice as well in an Infirmary, and gives the badly hurt a pill from the stores when they can\'t pay. When nobody is hurt, gathers medicinal herbs.' },
  instructor: { label: 'Instructor', icon: '🎓', suits: [], minRealm: 'foundation', staysHome: true, text: 'Outer and inner disciples cultivate 25% faster.' },
};
export const SUITED_SPEED = 1.5;
export const POST_CONTRIBUTION = 1; // per day worked

// ---- Buildings ----
export const BUILDINGS: Record<BuildingId, { label: string; icon: string; cost: number; text: string; max: number }> = {
  hall: { label: 'Main Hall', icon: '🏯', cost: 200, max: 6, text: 'Sect level. Each level allows more buildings levels and renown.' },
  dorms: { label: 'Dormitories', icon: '🏠', cost: 120, max: 6, text: '+4 disciples per level.' },
  array: { label: 'Spirit Gathering Array', icon: '🔆', cost: 150, max: 5, text: '+15% cultivation per level, tribulation support, defence.' },
  garden: { label: 'Herb Garden', icon: '🌱', cost: 100, max: 5, text: 'Lets gardeners work. Each level grows more, and faster.' },
  alchemy: { label: 'Alchemy Room', icon: '⚗️', cost: 150, max: 5, text: 'Lets alchemists work. Each level brews faster.' },
  forge: { label: 'Forge', icon: '🔨', cost: 180, max: 5, text: 'Lets blacksmiths work. Each level forges faster.' },
  library: { label: 'Library', icon: '📚', cost: 160, max: 5, text: 'Holds manuals so disciples can learn them.' },
  talismanRoom: { label: 'Talisman Room', icon: '📜', cost: 120, max: 5, text: 'Lets talisman masters work.' },
  infirmary: { label: 'Infirmary', icon: '🏥', cost: 120, max: 5, text: 'The injured rest here and heal 25% faster per level. Physicians work twice as well here.' },
  wall: { label: 'Protective Wall', icon: '🧱', cost: 140, max: 5, text: '+30 defence per level against raids.' },
};
export const BUILD_DAYS = 8; // x level
export const DORM_CAPACITY = 4;
export const BASE_CAPACITY = 7;
export const WALL_DEFENCE = 30;
/** Healing speed: 1 day per day, plus this per infirmary level and per physician. Physicians without patients gather herbs a day. */
/** `bedside`: what a physician is worth with no infirmary to work in. */
export const INFIRMARY = { bedside: 0.5, perLevel: 0.25, perHealer: 0.75, herbs: 0.3 };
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
  /** Pills and methods: works best on a matching root. */
  element?: Element;
  /** Recipes, plans and patterns: 1-4, how skilled the crafter must be (see CRAFT_TIER). */
  tier?: number;
  /** Patterns: which post writes it. */
  by?: PostId;
  /** Methods: highest realm it can carry you to. */
  maxRealm?: RealmId;
}
export const ITEMS: Record<string, ItemInfo> = {
  // Pills
  qiPill: { label: 'Qi Gathering Pill', kind: 'pill', icon: '💊', value: 15, element: 'wood', text: '+50% cultivation for 10 days.' },
  healPill: { label: 'Healing Pill', kind: 'pill', icon: '🩹', value: 12, element: 'water', text: 'Halves recovery time.' },
  mushroomPill: { label: 'Spirit Mushroom Pill', kind: 'pill', icon: '🟢', value: 40, element: 'wood', text: '+100% cultivation for 10 days.' },
  wolfBloodPill: { label: 'Wolf Blood Pill', kind: 'pill', icon: '🔴', value: 45, element: 'metal', text: '+25% power for 15 days.' },
  serpentElixir: { label: 'Serpent Bile Elixir', kind: 'pill', icon: '🟣', value: 70, element: 'water', text: 'Heals any injury at once.' },
  marrowPill: { label: 'Marrow Cleansing Pill', kind: 'pill', icon: '⚪', value: 300, element: 'earth', text: 'Permanently +1 constitution (to 10).' },
  lotusPill: { label: 'Fire Lotus Insight Pill', kind: 'pill', icon: '🟠', value: 900, element: 'fire', text: 'Permanently +1 comprehension (to 10).' },
  clarityPill: { label: 'Heart Clarity Pill', kind: 'pill', icon: '💠', value: 120, element: 'water', text: 'Clears the mind: breaks a minor bottleneck.' },
  meridianPill: { label: 'Meridian Opening Pill', kind: 'pill', icon: '🔵', value: 800, element: 'water', text: 'Forces the meridians open: breaks any bottleneck.' },
  thunderWardPill: { label: 'Thunder-Warding Pill', kind: 'pill', icon: '🟡', value: 500, element: 'metal', text: 'Kept for their own tribulation: absorbs another 15% of the lightning.' },
  longevityPill: { label: 'Longevity Pill', kind: 'pill', icon: '🍑', value: 3000, element: 'wood', text: 'Adds ten years to their lifespan.' },
  calmPill: { label: 'Calm Heart Pill', kind: 'pill', icon: '🤍', value: 60, element: 'water', text: 'Settles a troubled heart: +30 mood and +3 loyalty.' },
  bambooPill: { label: 'Thunder Marrow Pill', kind: 'pill', icon: '🟤', value: 260, element: 'metal', text: 'Tempers body and blade: +2 martial skill for good (to 50).' },
  ginsengPill: { label: 'Golden Ginseng Pill', kind: 'pill', icon: '🏵️', value: 700, element: 'earth', text: '+50% cultivation for 60 days, on top of other pills.' },
  daoFruit: { label: 'Dao Enlightenment Fruit', kind: 'pill', icon: '🍐', value: 2000, element: 'wood', text: 'A heaven-grown fruit found in secret realms: breaks any bottleneck at once.' },
  foundationPill: { label: 'Foundation Pill', kind: 'pill', icon: '🌕', value: 400, element: 'earth', text: 'Absorbs 30% of Foundation tribulation lightning. Rare: its moonflowers ripen only twice a year, so the sect can brew one every half year. The valley also gives each sect one a year.' },
  corePill: { label: 'Golden Core Pill', kind: 'pill', icon: '🌟', value: 6000, element: 'fire', text: 'Absorbs 30% of Core tribulation lightning.' },
  nascentPill: { label: 'Soul Nurturing Pill', kind: 'pill', icon: '👶', value: 20000, element: 'wood', text: 'Absorbs 30% of the lightning on the way to Nascent Soul and Soul Formation.' },
  // Materials
  herb: { label: 'Spirit herb', kind: 'material', icon: '🌿', value: 2, text: 'Common alchemy ingredient.' },
  rareHerb: { label: 'Rare spirit grass', kind: 'material', icon: '🍀', value: 40, text: 'Needed for higher pills.' },
  ore: { label: 'Spirit ore', kind: 'material', icon: '🪨', value: 6, text: 'For forging artifacts.' },
  demonCore: { label: 'Demon core', kind: 'material', icon: '🔮', value: 20, text: 'From slain demons. Sells well, used in strong artifacts.' },
  spiritMushroom: { label: 'Spirit mushroom', kind: 'material', icon: '🍄', value: 8, element: 'wood', text: 'Grows on demon-haunted logs in the Demon Woods.' },
  wolfFang: { label: 'Iron wolf fang', kind: 'material', icon: '🦷', value: 15, element: 'metal', text: 'From the wolf demons of Grey Wolf Ridge.' },
  serpentBile: { label: 'Black serpent bile', kind: 'material', icon: '🧪', value: 30, element: 'water', text: 'From the serpents of the Black Serpent Marsh.' },
  boneMarrow: { label: 'Ancient bone marrow', kind: 'material', icon: '🦴', value: 60, element: 'earth', text: 'From the old bones of White Bone Canyon.' },
  starIron: { label: 'Star iron', kind: 'material', icon: '🌠', value: 120, element: 'metal', text: 'Meteoric iron found in sword tombs and deep canyons.' },
  fireLotus: { label: 'Fire lotus seed', kind: 'material', icon: '🪷', value: 250, element: 'fire', text: 'Grows only in the Crimson Flame Palace.' },
  moonOrchid: { label: 'Moon orchid', kind: 'material', icon: '🌸', value: 60, element: 'water', text: 'Opens only at night. Found in hidden valleys, and grows in a tended garden bed.' },
  thunderBamboo: { label: 'Thunder bamboo', kind: 'material', icon: '🎍', value: 90, element: 'metal', text: 'Struck by lightning and still green. Found in hidden valleys, and grows in a tended garden bed.' },
  goldGinseng: { label: 'Golden ginseng', kind: 'material', icon: '🥕', value: 180, element: 'earth', text: 'A root that takes a mortal lifetime to form in the wild. Gardeners with spirit soil are quicker.' },
  talismanCharge: { label: 'Talisman', kind: 'material', icon: '📜', value: 10, text: 'Carried by parties (fewer injuries) and used in tribulations.' },
  // Talismans and scrolls, written by talisman masters and scripture keepers
  thunderTalisman: { label: 'Thunder Talisman', kind: 'talisman', icon: '⚡', value: 90, element: 'metal', text: 'Hurled from the walls: +20 defence in a raid or beast tide (up to 4 used per battle).' },
  escapeTalisman: { label: 'Escape Talisman', kind: 'talisman', icon: '🌀', value: 140, element: 'water', text: 'Carried by a party: whisks away a disciple who would have died.' },
  practiceScroll: { label: 'Scroll of Practice', kind: 'talisman', icon: '📃', value: 40, text: 'Notes on one art, copied out by a scripture keeper. Reading it is worth three uses of a disciple\'s least practised technique.' },
  insightScroll: { label: 'Scroll of Insight', kind: 'talisman', icon: '📃', value: 600, element: 'earth', text: 'A master\'s notes: reading it raises one of their techniques a level.' },
  // Artifacts
  ironSword: { label: 'Iron Spirit Sword', kind: 'artifact', icon: '🗡️', value: 60, power: 12, element: 'metal', text: '+12 power.' },
  jadeSword: { label: 'Jade Flying Sword', kind: 'artifact', icon: '⚔️', value: 300, power: 40, element: 'water', text: '+40 power.' },
  fangSword: { label: 'Wolf-fang Sword', kind: 'artifact', icon: '🗡️', value: 150, power: 25, element: 'metal', text: '+25 power.' },
  starSword: { label: 'Star Iron Sword', kind: 'artifact', icon: '✴️', value: 700, power: 65, element: 'metal', text: '+65 power.' },
  boneSaber: { label: 'Bone King Saber', kind: 'artifact', icon: '🪓', value: 2200, power: 140, element: 'earth', text: '+140 power.' },
  demonBlade: { label: 'Demon-bone Blade', kind: 'artifact', icon: '🦴', value: 900, power: 90, element: 'fire', text: '+90 power.' },
  // Methods
  basicBreath: { label: 'Basic Breathing Method', kind: 'method', icon: '📘', value: 0, qiMult: 1, maxRealm: 'foundation', text: 'Everyone starts with it. Carries you to Foundation.' },
  azureCloud: { label: 'Azure Cloud Scripture', kind: 'method', icon: '📗', value: 500, element: 'water', qiMult: 1.3, maxRealm: 'core', text: '1.3x cultivation. Reaches Core Formation.' },
  nineSuns: { label: 'Nine Suns Art', kind: 'method', icon: '📕', value: 2500, element: 'fire', qiMult: 1.7, maxRealm: 'core', text: '1.7x cultivation. Reaches Core Formation.' },
  // Skills
  flyingSword: { label: 'Flying Sword Art', kind: 'skill', icon: '🗡️', value: 250, power: 20, element: 'metal', text: 'Attack technique: +20% power while it lasts.' },
  goldenBell: { label: 'Golden Bell Shield', kind: 'skill', icon: '🔔', value: 250, element: 'earth', text: 'Defence technique: half as many injuries and +25 tribulation endurance while it lasts.' },
  cloudStep: { label: 'Cloud Step', kind: 'skill', icon: '☁️', value: 250, element: 'water', text: 'Movement technique: cannot be killed on an expedition while it lasts.' },
  // Sect treasures: always go to the sect vault, and make the whole sect stronger while kept
  spiritVein: { label: 'Spirit Vein Fragment', kind: 'treasure', icon: '💎', value: 3000, text: 'Buried under the sect: +10% cultivation for everyone (up to 3).' },
  formationDisk: { label: 'Ancient Formation Disk', kind: 'treasure', icon: '🧿', value: 2500, text: 'Raises a guardian formation: +60 defence (up to 3).' },
  beastEgg: { label: 'Guardian Beast Egg', kind: 'treasure', icon: '🥚', value: 5000, text: 'Hatches into a sect guardian beast: +120 defence (one only).' },
  // Recipes and plans
  qiPillRecipe: { label: 'Recipe: Qi Gathering Pill', kind: 'recipe', icon: '📜', value: 60, makes: 'qiPill', inputs: { herb: 3 }, days: 2, text: 'Teaches alchemists the Qi Gathering Pill.' },
  healPillRecipe: { label: 'Recipe: Healing Pill', kind: 'recipe', icon: '📜', value: 60, makes: 'healPill', inputs: { herb: 2 }, days: 2, text: 'Teaches alchemists the Healing Pill.' },
  foundationRecipe: { label: 'Recipe: Foundation Pill', kind: 'recipe', icon: '📜', value: 1500, tier: 2, makes: 'foundationPill', inputs: { herb: 10, rareHerb: 3 }, days: 12, text: 'Teaches alchemists the Foundation Pill.' },
  coreRecipe: { label: 'Recipe: Golden Core Pill', kind: 'recipe', icon: '📜', value: 20000, tier: 4, makes: 'corePill', inputs: { rareHerb: 12, demonCore: 6 }, days: 30, text: 'Teaches alchemists the Golden Core Pill.' },
  nascentRecipe: { label: 'Recipe: Soul Nurturing Pill', kind: 'recipe', icon: '📜', value: 30000, tier: 4, makes: 'nascentPill', inputs: { demonCore: 20, rareHerb: 10, boneMarrow: 6 }, days: 40, text: 'Written down by a patriarch who has met the lightning beyond Core.' },
  mushroomRecipe: { label: 'Recipe: Spirit Mushroom Pill', kind: 'recipe', icon: '📜', value: 200, makes: 'mushroomPill', inputs: { spiritMushroom: 2, herb: 2 }, days: 3, text: 'Teaches alchemists the Spirit Mushroom Pill.' },
  wolfBloodRecipe: { label: 'Recipe: Wolf Blood Pill', kind: 'recipe', icon: '📜', value: 250, makes: 'wolfBloodPill', inputs: { wolfFang: 2, herb: 2 }, days: 3, text: 'Teaches alchemists the Wolf Blood Pill.' },
  serpentRecipe: { label: 'Recipe: Serpent Bile Elixir', kind: 'recipe', icon: '📜', value: 400, tier: 2, makes: 'serpentElixir', inputs: { serpentBile: 1, herb: 3 }, days: 4, text: 'Teaches alchemists the Serpent Bile Elixir.' },
  marrowRecipe: { label: 'Recipe: Marrow Cleansing Pill', kind: 'recipe', icon: '📜', value: 1500, tier: 2, makes: 'marrowPill', inputs: { boneMarrow: 3, rareHerb: 1 }, days: 8, text: 'Teaches alchemists the Marrow Cleansing Pill.' },
  lotusRecipe: { label: 'Recipe: Fire Lotus Insight Pill', kind: 'recipe', icon: '📜', value: 4000, tier: 3, makes: 'lotusPill', inputs: { fireLotus: 1, rareHerb: 2 }, days: 12, text: 'Teaches alchemists the Fire Lotus Insight Pill.' },
  clarityRecipe: { label: 'Recipe: Heart Clarity Pill', kind: 'recipe', icon: '📜', value: 500, tier: 2, makes: 'clarityPill', inputs: { spiritMushroom: 3, rareHerb: 1 }, days: 5, text: 'Teaches alchemists the Heart Clarity Pill.' },
  meridianRecipe: { label: 'Recipe: Meridian Opening Pill', kind: 'recipe', icon: '📜', value: 2500, tier: 3, makes: 'meridianPill', inputs: { serpentBile: 2, boneMarrow: 1, rareHerb: 2 }, days: 10, text: 'Teaches alchemists the Meridian Opening Pill.' },
  thunderWardRecipe: { label: 'Recipe: Thunder-Warding Pill', kind: 'recipe', icon: '📜', value: 1800, tier: 3, makes: 'thunderWardPill', inputs: { wolfFang: 2, starIron: 1, herb: 4 }, days: 8, text: 'Teaches alchemists the Thunder-Warding Pill.' },
  calmRecipe: { label: 'Recipe: Calm Heart Pill', kind: 'recipe', icon: '📜', value: 300, makes: 'calmPill', inputs: { moonOrchid: 1, herb: 4 }, days: 3, text: 'Teaches alchemists the Calm Heart Pill.' },
  bambooRecipe: { label: 'Recipe: Thunder Marrow Pill', kind: 'recipe', icon: '📜', value: 1200, tier: 2, makes: 'bambooPill', inputs: { thunderBamboo: 1, serpentBile: 3, demonCore: 2 }, days: 7, text: 'Teaches alchemists the Thunder Marrow Pill.' },
  ginsengRecipe: { label: 'Recipe: Golden Ginseng Pill', kind: 'recipe', icon: '📜', value: 2800, tier: 3, makes: 'ginsengPill', inputs: { goldGinseng: 1, rareHerb: 1, herb: 10 }, days: 10, text: 'Teaches alchemists the Golden Ginseng Pill.' },
  longevityRecipe: { label: 'Recipe: Longevity Pill', kind: 'recipe', icon: '📜', value: 8000, tier: 4, makes: 'longevityPill', inputs: { fireLotus: 1, boneMarrow: 2, rareHerb: 3 }, days: 20, text: 'Teaches alchemists the Longevity Pill.' },
  fangSwordPlan: { label: 'Plan: Wolf-fang Sword', kind: 'plan', icon: '📐', value: 300, makes: 'fangSword', inputs: { ore: 5, wolfFang: 3 }, days: 8, text: 'Teaches blacksmiths the Wolf-fang Sword.' },
  starSwordPlan: { label: 'Plan: Star Iron Sword', kind: 'plan', icon: '📐', value: 1500, tier: 2, makes: 'starSword', inputs: { ore: 6, starIron: 3 }, days: 14, text: 'Teaches blacksmiths the Star Iron Sword.' },
  boneSaberPlan: { label: 'Plan: Bone King Saber', kind: 'plan', icon: '📐', value: 5000, tier: 3, makes: 'boneSaber', inputs: { boneMarrow: 4, starIron: 2, demonCore: 3 }, days: 24, text: 'Teaches blacksmiths the Bone King Saber.' },
  talismanPattern: { label: 'Pattern: Talisman', kind: 'pattern', icon: '🖌️', value: 40, makes: 'talismanCharge', inputs: { herb: 1 }, days: 3, by: 'talisman', text: 'The basic warding talisman, inked with spirit herb.' },
  thunderPattern: { label: 'Pattern: Thunder Talisman', kind: 'pattern', icon: '🖌️', value: 400, makes: 'thunderTalisman', inputs: { wolfFang: 1, demonCore: 1 }, days: 5, by: 'talisman', text: 'Teaches talisman masters the Thunder Talisman.' },
  escapePattern: { label: 'Pattern: Escape Talisman', kind: 'pattern', icon: '🖌️', value: 600, tier: 2, makes: 'escapeTalisman', inputs: { serpentBile: 1, spiritMushroom: 2 }, days: 6, by: 'talisman', text: 'Teaches talisman masters the Escape Talisman.' },
  practiceText: { label: 'Text: Scroll of Practice', kind: 'pattern', icon: '🖌️', value: 40, makes: 'practiceScroll', inputs: { herb: 2 }, days: 8, by: 'scripture', text: 'The sect\'s own notes. Scripture keepers copy them with spirit herb ink.' },
  insightText: { label: 'Text: Scroll of Insight', kind: 'pattern', icon: '🖌️', value: 1200, tier: 2, makes: 'insightScroll', inputs: { boneMarrow: 1, demonCore: 1 }, days: 10, by: 'scripture', text: 'Teaches scripture keepers to write the Scroll of Insight.' },
  ironSwordPlan: { label: 'Plan: Iron Spirit Sword', kind: 'plan', icon: '📐', value: 80, makes: 'ironSword', inputs: { ore: 5 }, days: 6, text: 'Teaches blacksmiths the Iron Spirit Sword.' },
  jadeSwordPlan: { label: 'Plan: Jade Flying Sword', kind: 'plan', icon: '📐', value: 900, tier: 2, makes: 'jadeSword', inputs: { ore: 12, demonCore: 2 }, days: 15, text: 'Teaches blacksmiths the Jade Flying Sword.' },
};
export const STARTING_ITEMS: Record<string, number> = {
  basicBreath: 1, talismanPattern: 1, qiPillRecipe: 1, healPillRecipe: 1, ironSwordPlan: 1, practiceText: 1, herb: 20, ore: 10, qiPill: 3, healPill: 2,
};
/** What grows in the garden's beds: days of one gardener's work for each harvest, and how many it gives. */
export const PLANTS: Record<string, { days: number; yield: number; element: Element }> = {
  spiritMushroom: { days: 15, yield: 2, element: 'wood' }, rareHerb: { days: 45, yield: 1, element: 'wood' }, moonOrchid: { days: 35, yield: 1, element: 'water' },
  thunderBamboo: { days: 45, yield: 1, element: 'metal' }, goldGinseng: { days: 75, yield: 1, element: 'earth' }, fireLotus: { days: 100, yield: 1, element: 'fire' },
};
/** Chance that a living plant comes home: per kill on a hunt, and per trip, tide or tournament that went well.
 *  An unknown sect is offered only common ones: worth up to `common`, and more with renown. */
export const SPROUT = { hunt: 0.08, job: 0.3, explore: 0.6, realm: 0.6, event: 0.75, common: 60, perRenown: 0.5 };
export const LEARN_DAYS = 20; // to learn a manual, halved with a scripture keeper

// ---- Stones ----
export const GRADE_VALUE: Record<Grade, number> = { low: 1, mid: 100, high: 10000 };
export const GRADE_LABEL: Record<Grade, string> = { low: 'low-grade', mid: 'mid-grade', high: 'high-grade' };

// ---- Hunting ----
export const HUNT = { chance: 0.3, stones: [4, 12] as [number, number], core: 0.15, injury: 0.03 };

// ---- Secret realms ----
export interface RealmDef {
  label: string;
  icon?: string;
  /** A layer of the Bottomless Rift: opens when nothing else is coming, one layer deeper after each success. */
  layer?: number;
  /** Cycle in days, or null for a one-off. */
  every: number | null;
  firstDay: number;
  maxRealm: RealmId; // entry limit: this realm or below
  party: number;
  days: number;
  danger: [number, number];
  element: Element;
  text: string;
  loot: { stones: [number, number]; grade: Grade; items: string[]; picks: number };
}
export const SECRET_REALMS: Record<string, RealmDef> = {
  mistyRemnant: {
    label: 'Misty Valley Remnant', every: 360, firstDay: 34, maxRealm: 'qi', party: 4, days: 8, danger: [120, 215], element: 'water',
    text: 'A small pocket world that surfaces in the valley mist each spring. Only Qi Condensation cultivators can pass its barrier.',
    loot: { stones: [80, 200], grade: 'low', items: ['qiPill', 'healPill', 'rareHerb', 'ironSword', 'ore', 'flyingSword', 'spiritVein', 'spiritMushroom', 'mushroomRecipe', 'clarityRecipe', 'daoFruit'], picks: 3 },
  },
  swordTomb: {
    label: 'Fallen Sword Tomb', every: null, firstDay: 120, maxRealm: 'qi', party: 4, days: 12, danger: [230, 390], element: 'metal',
    text: 'The tomb of a sword immortal, opened once by an earthquake. It will seal itself forever after.',
    loot: { stones: [200, 500], grade: 'low', items: ['jadeSword', 'flyingSword', 'azureCloud', 'jadeSwordPlan', 'foundationRecipe', 'formationDisk', 'starIron', 'starIron', 'starSwordPlan', 'thunderWardRecipe', 'daoFruit'], picks: 2 },
  },
  crimsonPalace: {
    label: 'Crimson Flame Palace', every: 1080, firstDay: 720, maxRealm: 'foundation', party: 3, days: 20, danger: [400, 800], element: 'fire',
    text: 'A palace of a fire sect wiped out ten thousand years ago. Opens every three years. Foundation cultivators and below.',
    loot: { stones: [5, 15], grade: 'mid', items: ['nineSuns', 'corePill', 'coreRecipe', 'demonBlade', 'goldenBell', 'cloudStep', 'beastEgg', 'spiritVein', 'fireLotus', 'fireLotus', 'lotusRecipe', 'longevityRecipe', 'daoFruit', 'meridianRecipe'], picks: 2 },
  },
  lotusRealm: {
    label: 'Sunken Lotus Realm', every: null, firstDay: 540, maxRealm: 'foundation', party: 5, days: 16, danger: [250, 500], element: 'wood',
    text: 'A drowned garden realm rich in herbs, found once in a generation.',
    loot: { stones: [300, 800], grade: 'low', items: ['rareHerb', 'rareHerb', 'foundationPill', 'foundationRecipe', 'goldenBell', 'spiritVein', 'serpentBile', 'serpentRecipe', 'escapePattern', 'meridianRecipe', 'daoFruit'], picks: 3 },
  },
};
// The Bottomless Rift: a ladder of ever deeper layers, so there is always a next, bigger challenge.
const RIFT: [string, number, [number, number], [number, number], Grade, number, string[]][] = [
  // [place, days inside, danger, stones, grade, treasures brought back, what may lie there]
  ['a cave of cold light', 3, [80, 135], [50, 90], 'low', 2, ['ironSword', 'ironSword', 'qiPill', 'spiritMushroom', 'mushroomRecipe']],
  ['the hanging stairs', 5, [150, 250], [90, 170], 'low', 2, ['mushroomRecipe', 'spiritMushroom', 'fangSwordPlan', 'wolfFang', 'flyingSword', 'rareHerb']],
  ['the drowned gate', 6, [210, 340], [150, 280], 'low', 3, ['clarityRecipe', 'wolfBloodRecipe', 'goldenBell', 'serpentBile', 'jadeSword', 'rareHerb', 'thunderPattern']],
  ['the hall of broken swords', 7, [360, 580], [260, 480], 'low', 3, ['jadeSword', 'starIron', 'foundationRecipe', 'azureCloud', 'cloudStep', 'marrowRecipe', 'formationDisk']],
  ['the bone garden', 8, [600, 950], [5, 10], 'mid', 3, ['boneMarrow', 'starSwordPlan', 'foundationPill', 'meridianRecipe', 'daoFruit', 'insightText', 'spiritVein']],
  ['the sunless sea', 9, [1000, 1600], [10, 20], 'mid', 3, ['daoFruit', 'meridianRecipe', 'boneSaberPlan', 'fireLotus', 'lotusRecipe', 'formationDisk', 'spiritVein']],
  ['the sleeping dragon', 10, [1800, 3000], [20, 45], 'mid', 3, ['nineSuns', 'demonBlade', 'coreRecipe', 'longevityRecipe', 'fireLotus', 'beastEgg', 'daoFruit']],
  ['the root of the world', 12, [3500, 6000], [50, 100], 'mid', 4, ['corePill', 'boneSaber', 'beastEgg', 'daoFruit', 'longevityPill', 'spiritVein']],
];
export const riftId = (layer: number) => `rift${Math.max(1, Math.min(RIFT.length, layer))}`;
RIFT.forEach(([place, days, danger, stones, grade, picks, items], i) => {
  SECRET_REALMS[riftId(i + 1)] = {
    label: `Bottomless Rift, layer ${i + 1}`, icon: '🕳️', layer: i + 1, every: null, firstDay: 0, maxRealm: 'core', party: 4, days, danger, element: (['earth', 'wood', 'water', 'metal', 'earth', 'water', 'fire', 'wood'] as Element[])[i],
    text: `The crack in the mountain behind the sect opens as far as ${place}. ${i ? 'Each layer is deadlier than the last, and richer.' : 'Nobody knows how deep it goes. Win here, and next time it opens deeper.'}`,
    loot: { stones, grade, items, picks },
  };
});
/** The first rift opens on this day; after that one opens whenever the sect would have nothing to get ready for. */
export const RIFT_FIRST = 8;
export const RIFT_GAP = { quiet: 30, notice: 14 };
/** Drilling the party for an event: stones each, and the martial skill each gains. */
export const DRILL = { cost: 10, mastery: 6 };
/** Sharing the stones of a haul with those who won them. */
export const SHARE = { part: 0.25, mood: 12, loyalty: 6 };
export const ANNOUNCE_DAYS = 22; // notice before a realm opens
export const REALM_WAIT_DAYS = 10; // days a missed realm is still open when the player returns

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
export const AUCTION_POOL = ['azureCloud', 'flyingSword', 'goldenBell', 'cloudStep', 'jadeSword', 'foundationRecipe', 'foundationPill', 'jadeSwordPlan', 'nineSuns', 'spiritVein', 'formationDisk', 'marrowRecipe', 'boneSaberPlan', 'starSwordPlan', 'insightText', 'escapePattern', 'daoFruit', 'meridianRecipe', 'thunderWardRecipe'];
export const MARKET_POOL = ['herb', 'ore', 'rareHerb', 'qiPill', 'healPill', 'ironSword', 'talismanCharge', 'flyingSword', 'azureCloud', 'demonCore', 'wolfFang', 'spiritMushroom', 'wolfBloodRecipe', 'fangSwordPlan', 'mushroomRecipe', 'thunderPattern', 'clarityRecipe', 'foundationRecipe', 'boneMarrow', 'starIron', 'moonOrchid'];
export const MARKET_SIZE = 6;
export const ERRAND_DAYS = 6;
export const SELL_RATE = 0.6;

// ---- Rivals, raids, tournaments ----
export const RIVALS = [
  { id: 'bloodMoon', name: 'Blood Moon Sect', color: '#8f1d22', strength: 110, growth: 0.3, relation: -30, nature: -30, patriarch: 'Patriarch Xue Wuya', temper: 'ruthless' as const },
  { id: 'azureSword', name: 'Azure Sword Pavilion', color: '#3b5f8a', strength: 120, growth: 0.25, relation: 0, nature: 0, patriarch: 'Sword Master Ling Xiao', temper: 'proud' as const },
  { id: 'hundredHerb', name: 'Hundred Herb Valley', color: '#4d7a3e', strength: 70, growth: 0.15, relation: 25, nature: 25, patriarch: 'Valley Mistress Bai Lian', temper: 'gentle' as const },
];
export const HOSTILE = -20;
export const RAID_CHANCE = 1 / 140;
/** A raid's strength is the rival's strength times this (times 0.8-1.2). */
export const RAID_FORCE = 0.75;
/** Rivals much stronger than your defence start to covet your sect: relations fall each month. */
export const COVET = { ratio: 1.5, drop: 4 };
export const TOURNAMENT_DAY = 96; // of each year
/** A rival's three fighters together, against its strength as a sect. */
export const TOURNAMENT_FORCE = 1.6;
export const TOURNAMENT_PRIZES = [{ renown: 60, low: 300 }, { renown: 30, low: 120 }, { renown: 10, low: 40 }, { renown: 0, low: 0 }];

// ---- Recruiting ----
export const RECRUIT_COST = 30;
/** Hopefuls at the gate: a group arrives every so many days, and each waits this long before trying another sect. */
export const GATE = { every: 10, stays: 20, extra: 1 / 3 };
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

// ---- Who each disciple is: elemental roots and backgrounds ----
export const ELEMENTS: Record<Element, { label: string; icon: string; color: string; adj: string[] }> = {
  metal: { label: 'Metal', icon: '⚔️', color: '#9aa4ad', adj: ['Gleaming', 'Iron-Willed', 'Sharp Gold'] },
  wood: { label: 'Wood', icon: '🌳', color: '#4f8a3c', adj: ['Verdant', 'Thousand-Leaf', 'Evergreen'] },
  water: { label: 'Water', icon: '💧', color: '#3d7fb5', adj: ['Flowing', 'Azure Tide', 'Still Lake'] },
  fire: { label: 'Fire', icon: '🔥', color: '#d0502a', adj: ['Blazing', 'Crimson', 'Vermilion'] },
  earth: { label: 'Earth', icon: '⛰️', color: '#a07a3c', adj: ['Mountain', 'Heavy Earth', 'Yellow Loess'] },
  lightning: { label: 'Lightning', icon: '⚡', color: '#7b5fd0', adj: ['Thunder', 'Purple Lightning', 'Storm'] },
  ice: { label: 'Ice', icon: '❄️', color: '#7ec3d8', adj: ['Frost', 'Glacial', 'Winter Moon'] },
};
export const BASE_ELEMENTS: Element[] = ['metal', 'wood', 'water', 'fire', 'earth'];
/** Mutant roots behave like their parent element for the cycles, but are purer. */
export const VARIANT_OF: Partial<Record<Element, Element>> = { lightning: 'fire', ice: 'water' };
/** Generating cycle: wood feeds fire, fire makes earth, earth bears metal, metal gathers water, water nourishes wood. */
export const GENERATES: Record<string, Element> = { wood: 'fire', fire: 'earth', earth: 'metal', metal: 'water', water: 'wood' };
/** Overcoming cycle: wood parts earth, earth dams water, water quenches fire, fire melts metal, metal cuts wood. */
export const OVERCOMES: Record<string, Element> = { wood: 'earth', earth: 'water', water: 'fire', fire: 'metal', metal: 'wood' };
export const AFFINITY = { pure: 1.6, match: 1.35, fed: 1.15, clash: 0.7 };
/** Purer roots cultivate faster: one element, two, three, four. */
export const ROOT_PURITY = [1, 1.2, 1.05, 1, 0.92];
export const ELEMENT_COUNT: Record<Root, [number, number]> = { heavenly: [1, 1], good: [1, 2], common: [2, 3], mortal: [3, 4] };
export const VARIANT_CHANCE: Record<Root, number> = { heavenly: 0.35, good: 0.1, common: 0.02, mortal: 0 };
/** The element each post draws on. A disciple whose root matches works faster. */
export const POST_ELEMENT: Partial<Record<PostId, Element>> = {
  gardener: 'wood', alchemist: 'fire', smith: 'metal', formation: 'earth', talisman: 'water', healer: 'water', guardian: 'earth', hunter: 'metal',
};

export interface BackgroundInfo {
  label: string;
  /** Short story; {n} is the disciple's given name. */
  story: string;
  elements: Element[];
  talents: Talent[];
  /** Work speed on these posts. */
  posts: Partial<Record<PostId, number>>;
  stats?: { comprehension?: number; constitution?: number; luck?: number };
  traits?: Trait[];
  qi?: number;
  power?: number;
  learn?: number;
  loyalty?: number;
  perk: string;
}
export const BACKGROUNDS: Record<BackgroundId, BackgroundInfo> = {
  swordClan: { label: 'Heir of a fallen sword clan', story: "{n}'s clan was wiped out by a rival sect. Only {n} and an old family sword survived the night.", elements: ['metal'], talents: ['sword'], posts: { hunter: 1.2, guardian: 1.2 }, power: 1.12, traits: ['proud', 'brave'], perk: '+12% power; hunts and guards better' },
  herbalist: { label: "Mountain herbalist's child", story: '{n} grew up picking herbs on cliffs with a grandmother who could name every leaf.', elements: ['wood'], talents: ['alchemy'], posts: { gardener: 1.4, alchemist: 1.2 }, traits: ['kind', 'calm'], perk: 'Gardens 40% and brews 20% faster' },
  forge: { label: 'Village forge apprentice', story: '{n} worked the bellows of a village forge from the age of six and still hums to the ring of hammers.', elements: ['fire', 'metal'], talents: ['body', 'sword'], posts: { smith: 1.4 }, stats: { constitution: 2 }, traits: ['diligent'], perk: 'Forges 40% faster; sturdier body' },
  hunters: { label: 'Born to demon hunters', story: "{n}'s parents tracked demons in the northern woods. {n} can read spoor before reading characters.", elements: ['metal', 'wood'], talents: ['beast', 'sword'], posts: { hunter: 1.4, scout: 1.2 }, traits: ['brave'], perk: 'Hunts 40% better, scouts 20% better' },
  temple: { label: 'Raised in a mountain temple', story: "Left as a baby at a temple's gate, {n} learned to sit still before learning to walk.", elements: ['earth'], talents: ['formation', 'talisman'], posts: { formation: 1.2, scripture: 1.2 }, qi: 1.1, traits: ['calm'], perk: '+10% cultivation; steady through tribulations' },
  noble: { label: 'Disgraced noble scion', story: "{n}'s family fell from court favour. {n} came with fine manners, a few stones, and something to prove.", elements: ['fire', 'water'], talents: ['talisman', 'formation'], posts: { steward: 1.4 }, stats: { comprehension: 2 }, learn: 1.25, traits: ['proud', 'ambitious'], perk: 'Learns manuals 25% faster; a natural steward' },
  fisher: { label: 'River delta fisherfolk', story: '{n} fished the delta in typhoon season and swears the river spirits owe a favour.', elements: ['water'], talents: ['beast', 'body'], posts: { gardener: 1.1, scout: 1.2 }, stats: { luck: 3 }, perk: 'Lucky; does well in water realms' },
  orphan: { label: 'Street orphan of Jade Lake', story: '{n} survived the Jade Lake alleys by wit alone. The sect is the first roof {n} has trusted.', elements: ['water', 'wood'], talents: ['talisman', 'beast'], posts: { steward: 1.2, scout: 1.3, gate: 1.2 }, loyalty: 20, traits: ['loyal'], perk: 'Very loyal; good scout and gate guard' },
  scholar: { label: 'Failed imperial scholar', story: '{n} failed the imperial exams three times, then read a cultivation manual by accident and never looked back.', elements: ['wood', 'water'], talents: ['talisman', 'formation'], posts: { scripture: 1.4, talisman: 1.3 }, stats: { comprehension: 2 }, learn: 1.3, traits: ['curious'], perk: 'Copies scriptures 40% faster; learns 30% faster' },
  beastValley: { label: 'Grew up in a spirit-beast valley', story: '{n} was raised half-wild among spirit foxes, and animals still follow {n} around.', elements: ['wood', 'earth'], talents: ['beast'], posts: { hunter: 1.2, scout: 1.3 }, traits: ['kind'], perk: 'Beasts trust them: hunts and scouts better' },
  miner: { label: 'Spirit-ore miner', story: '{n} dug spirit ore in the deep shafts and came up with lungs full of dust and bones like iron.', elements: ['earth', 'metal'], talents: ['body', 'formation'], posts: { smith: 1.2, guardian: 1.2, formation: 1.1 }, stats: { constitution: 3 }, perk: 'Tough as stone; guards and forges better' },
};
/** Strength of skills formed before unique paths existed. */
export const LEGACY_SIGNATURE: Partial<Record<SignatureKind, number>> = { attack: 30, craft: 50, insight: 25, guard: 40 };

export interface SigEffectInfo {
  label: string;
  /** Typical strength; the disciple's comprehension and root scale it. */
  base: number;
  text: (v: number, el: string) => string;
  nouns: string[];
}
/** Every kind of signature skill. Which ones a disciple can form depends on who they are (persona.ts). */
export const SIG_EFFECTS: Record<SignatureKind, SigEffectInfo> = {
  attack: { label: 'Killing art', base: 30, text: (v) => `+${v}% power in every fight`, nouns: ['Sword Intent', 'Annihilation Palm', 'Heaven-Splitting Strike', 'Dragon Fang Thrust'] },
  realmBane: { label: 'Elemental mastery', base: 60, text: (v, el) => `+${v}% power in ${el} secret realms and hunting grounds`, nouns: ['Domain', 'Sovereign Art', 'Mandate'] },
  huntBounty: { label: "Hunter's instinct", base: 50, text: (v) => `+${v}% demon stones and cores when hunting`, nouns: ['Blood Scent', 'Demon-Tracking Eye', 'Stalking Shadow'] },
  craft: { label: 'Artisan heart', base: 50, text: (v) => `+${v}% work on posts that suit their talent`, nouns: ['Cauldron Heart', 'Artisan Soul', 'Thousand Hands'] },
  doubleCraft: { label: 'Twin creation', base: 30, text: (v) => `${v}% chance to make two of whatever they craft`, nouns: ['Twin Lotus Method', 'Mirror Furnace', 'Paired Fate Brush'] },
  herbWhisper: { label: 'Herb whisperer', base: 60, text: (v) => `+${v}% herbs and twice the rare herbs as a gardener`, nouns: ['Spring Rain Touch', 'Root-Speaking Art', 'Hundred Flower Song'] },
  insight: { label: 'Enlightened heart', base: 25, text: (v) => `+${v}% cultivation`, nouns: ['Heart Sutra', 'Dao Insight', 'Mirror Mind'] },
  sectAura: { label: 'Sect-wide aura', base: 8, text: (v) => `everyone at home cultivates +${v}% faster while they are home`, nouns: ['Mountain Aura', 'Gathering Presence', 'Sect-Blessing Mantra'] },
  guard: { label: 'Indestructible body', base: 40, text: (v) => `+${v} tribulation endurance, injuries heal twice as fast`, nouns: ['Iron Skin', 'Vajra Body', 'Undying Flesh'] },
  bulwark: { label: 'Living wall', base: 60, text: (v) => `+${v}% defence when guarding the sect`, nouns: ['Mountain Gate Stance', 'Thousand-Year Wall', 'Immovable King'] },
  fortune: { label: 'Heaven-blessed luck', base: 35, text: (v) => `${v}% chance of an extra treasure from every expedition`, nouns: ['Lucky Star', 'Fortune Thread', 'Treasure-Sensing Eye'] },
  mentor: { label: 'Born teacher', base: 40, text: (v) => `others learn manuals ${v}% faster while they are home`, nouns: ['Lecture of the Way', 'Lamp-Passing Art', 'Guiding Voice'] },
  charisma: { label: 'Silver tongue', base: 2, text: (v) => `every neighbouring sect warms by ${v} each month`, nouns: ['Spring Breeze Manner', 'Jade Tongue', 'Harmony Sutra'] },
  evasion: { label: 'Untouchable', base: 50, text: (v) => `never dies on expeditions; injuries there are ${v}% shorter`, nouns: ['Drifting Cloud Step', 'Shadow Escape', 'Ripple Body'] },
  thunderBody: { label: 'Lightning-born', base: 15, text: (v) => `absorbs ${v}% of their own tribulation lightning`, nouns: ['Thunder Body', 'Lightning-Drinking Art', 'Storm Heart'] },
  beastBond: { label: 'Spirit beast companion', base: 40, text: (v) => `a spirit beast fights at their side: +${v} power`, nouns: ['Bond of the Fox King', 'Twin Soul Pact', 'Beast Lord Seal'] },
};


// ---- The map: hunting grounds and places, on a 0-100 grid of the local region ----
export interface HuntGround {
  label: string;
  x: number;
  y: number;
  /** Multiplies demon stones and cores, and injury risk. */
  reward: number;
  danger: number;
  element: Element;
  /** Renown needed before your hunters dare go. */
  renown: number;
  /** Ingredient its demons drop. */
  drop: string;
  /** Neighbouring sects that hunt here too. */
  rivals: string[];
  text: string;
}
export const HUNT_GROUNDS: Record<string, HuntGround> = {
  demonWoods: { label: 'Demon Woods', x: 71, y: 48, reward: 1, danger: 1, element: 'wood', renown: 0, drop: 'spiritMushroom', rivals: ['hundredHerb'], text: 'Weak forest demons on your doorstep. Safe, steady stones.' },
  wolfRidge: { label: 'Grey Wolf Ridge', x: 31, y: 19, reward: 1.7, danger: 1.8, element: 'metal', renown: 40, drop: 'wolfFang', rivals: ['azureSword'], text: 'Iron-furred wolf demons hunt in packs along the ridge.' },
  serpentMarsh: { label: 'Black Serpent Marsh', x: 81, y: 80, reward: 2.6, danger: 3, element: 'water', renown: 120, drop: 'serpentBile', rivals: ['bloodMoon', 'hundredHerb'], text: 'Venomous serpents and richer cores. The Blood Moon Sect hunts here.' },
  boneCanyon: { label: 'White Bone Canyon', x: 17, y: 80, reward: 4, danger: 5, element: 'earth', renown: 300, drop: 'boneMarrow', rivals: ['bloodMoon', 'azureSword'], text: 'Ancient demon bones and the things that feed on them. Mid-grade stones for the strong.' },
};
export const DEFAULT_HUNT = 'demonWoods';
/** Hunters go and fetch an ingredient when fewer than `below` are left, if the ground is not far beyond them (`risk`). */
export const FETCH = { below: 4, risk: 2.5 };
/** Chance per hunt of meeting a neighbouring sect's hunters at a shared ground. */
export const HUNT_CLASH = 0.04;
/** Places on the painted region map (next/public/sect/region.jpg), in percent. */
export const MAP_POS = {
  sect: { x: 48, y: 47 },
  market: { x: 60, y: 80 },
  rivals: { bloodMoon: { x: 90, y: 30 }, azureSword: { x: 12.5, y: 36 }, hundredHerb: { x: 68, y: 19 } } as Record<string, { x: number; y: number }>,
  rumours: [{ x: 30, y: 62 }, { x: 58, y: 31 }, { x: 26, y: 46 }, { x: 74, y: 66 }, { x: 36, y: 76 }, { x: 88, y: 52 }, { x: 55, y: 66 }, { x: 33, y: 34 }],
  realms: { mistyRemnant: { x: 8, y: 58 }, swordTomb: { x: 43, y: 17 }, crimsonPalace: { x: 82, y: 13 }, lotusRealm: { x: 46, y: 86 } } as Record<string, { x: number; y: number }>,
};
/** The map widens as the sect grows: local region, the continent, other continents, the whole planet. */
export const MAP_TIERS = [
  { id: 'region', label: 'Azure Valley region', hall: 1, renown: 0, core: false },
  { id: 'continent', label: 'Eastern Continent', hall: 3, renown: 400, core: false },
  { id: 'continents', label: 'The Five Continents', hall: 5, renown: 2000, core: true },
  { id: 'planet', label: 'The whole world', hall: 6, renown: 8000, core: true },
] as const;

// ---- Techniques: skills are cast with the disciple's own spiritual qi and last a while ----
/** When a technique is worth casting: in a fight, while working a post, at home, in a tribulation, while injured, or when loot is shared. */
export type TechUse = 'fight' | 'raid' | 'loot' | 'work' | 'home' | 'trib' | 'heal';
export interface TechInfo {
  use: TechUse[];
  /** Qi per cast at base strength. Stronger versions cost more. */
  cost: number;
  /** Days it lasts at Foundation, level 1. */
  days: number;
  /** Work techniques: the posts where they help. Empty means any post. */
  posts?: PostId[];
}
export const SIG_TECH: Record<SignatureKind, TechInfo> = {
  attack: { use: ['fight', 'raid'], cost: 80, days: 1 },
  realmBane: { use: ['fight'], cost: 70, days: 1 },
  huntBounty: { use: ['work'], cost: 50, days: 3, posts: ['hunter'] },
  craft: { use: ['work'], cost: 50, days: 3 },
  doubleCraft: { use: ['work'], cost: 70, days: 3, posts: ['alchemist', 'smith', 'talisman'] },
  herbWhisper: { use: ['work'], cost: 50, days: 3, posts: ['gardener'] },
  insight: { use: ['home'], cost: 120, days: 4 },
  sectAura: { use: ['home'], cost: 100, days: 4 },
  guard: { use: ['trib', 'heal'], cost: 100, days: 2 },
  bulwark: { use: ['raid'], cost: 90, days: 1 },
  fortune: { use: ['loot'], cost: 120, days: 1 },
  mentor: { use: ['home'], cost: 80, days: 4 },
  charisma: { use: ['home'], cost: 150, days: 10 },
  evasion: { use: ['fight'], cost: 90, days: 1 },
  thunderBody: { use: ['trib'], cost: 150, days: 1 },
  beastBond: { use: ['fight', 'raid'], cost: 60, days: 2 },
};
export const SKILL_TECH: Record<string, TechInfo> = {
  flyingSword: { use: ['fight', 'raid'], cost: 30, days: 1 },
  goldenBell: { use: ['fight', 'raid', 'trib'], cost: 40, days: 1 },
  cloudStep: { use: ['fight'], cost: 40, days: 1 },
};
export const SPIRIT = {
  /** Qi pool at layer 1 of each realm; +10% per layer. */
  max: { qi: 100, foundation: 400, core: 1600, nascent: 6400, soul: 25600 } as Record<RealmId, number>,
  perLayer: 0.1,
  /** Share of the pool refilled each day; more in seclusion. */
  regen: 0.25,
  seclusion: 1.5,
  /** Kept back for fights when casting everyday techniques. */
  reserve: 0.4,
};
export const TECH_LEVEL = {
  usesPer: 6, // casts per level
  max: 9,
  durPerLevel: 0.15,
  costPerLevel: 0.04,
  /** A weapon of the technique's element. */
  weaponMatch: 1.25,
  realmDays: { qi: 0.8, foundation: 1, core: 1.6, nascent: 2.2, soul: 3 } as Record<RealmId, number>,
};

// ---- Disciples' own share and boons ----
/** Share of what a disciple finds that goes to the sect. They keep the rest and choose which treasures. */
export const TITHE = 0.6;
export const GREEDY_TITHE = 0.5;
/** Low stones per contribution point when a disciple pays from their own purse. */
export const STONES_PER_POINT = 1;
export const BOON = { cost: 200, chance: 1 / 40, guidance: 0.3 };

// ---- Survival: upkeep, beast tides, disasters, sect treasures ----
/** Monthly cost of keeping the sect running, paid before stipends. */
/** Strong cultivators drink spirit stones, and great halls cost far more than small ones (level squared). */
export const UPKEEP = { perRealm: { qi: 4, foundation: 45, core: 260, nascent: 1200, soul: 5000 } as Record<RealmId, number>, perBuildingLevel: 5 };
/** Lenders of Jade Lake: three months of costs now, paid back over six with interest. */
export const LOAN = { months: 3, over: 6, interest: 1.4 };
/** Months the treasury can't pay before buildings start to fall into ruin. */
export const RUIN_AFTER = 2;
/** Months unpaid before the sect is bankrupt and falls. */
export const BANKRUPT_AFTER = 4;
/** A battle at the walls, round by round. */
export const BATTLE = {
  /** Share of its strength each side deals per round. */
  rate: 0.22,
  /** [damage dealt, damage taken] for each answer to the enemy's move. */
  table: {
    rush: { hold: [1, 0.6], charge: [1, 1.3] },
    spread: { hold: [0.7, 1], charge: [1.4, 0.9] },
    champion: { hold: [1, 1.1], charge: [1, 1.15], duel: [0.6, 0.6] },
  } as Record<BattleMove, Partial<Record<BattleTactic, [number, number]>>>,
  /** A side breaks at this share of its full strength. */
  breakAt: 0.1,
  /** Lost with this much of the enemy still standing: the sect falls. */
  fallAt: 0.85,
  champion: 0.3,
  duelWin: 0.15,
  duelLoss: 0.08,
  duelDeath: 0.12,
  talismans: 2,
  talismanWard: 0.4,
  formationCost: 80,
  formationWard: 0.5,
  formationPerLevel: 0.05,
  heal: 0.06,
  healMax: 3,
  allHands: 0.12,
  /** A won battle that cost more than this much of the line may cost a guard their life. */
  costly: 0.55,
  costlyDeath: 0.35,
  /** The patriarch's blow: a share of the enemy, more the stronger they are against this army. */
  patriarch: { base: 0.08, scale: 0.3, max: 0.35 },
  /** Chance they are wounded for it, and for how long. */
  patriarchHurt: 0.3,
  patriarchHurtDays: [15, 40] as [number, number],
};
/** How many can slip away when the sect is lost. */
export const ESCAPE_MAX = 5;
/** No raids in the sect's first months, and for a while after a fall. */
export const RAID_GRACE = 240;
export const TRUCE_DAYS = 180;
/** The sect can't be sacked in its first year. */
export const SACK_GRACE = 360;
/** What survives a fall. */
export const FALL = { keepBuildings: 0.5, keepStores: 0.3, keepRenown: 0.5, stones: 100, leaveBelow: 30, freshDisciples: 3, candidates: 4 };
/** Demon beast tides: a horde comes down from the wilds every so often, stronger each year. */
/** A tide is also drawn by the sect's own qi: this share of its defence on the day it is counted. */
export const TIDE_DRAWN: [number, number] = [0.75, 1.15];
/** Hostile sects gather strength against a rising power: each month they close part of the gap to this share of your defence. */
export const RIVALRY = { share: 0.95, close: 0.12, raidRest: 50 };
/** Bandits try a young sect before the great sects bother with it: [day they arrive, share of your defence, at least]. */
export const BANDITS = { raids: [[18, 1, 40], [75, 1.4, 60], [148, 2.1, 120]] as [number, number, number][], warn: 6, paid: 0.25 };
/** War: up to three assaults, first side to win two. The army is counted when war is declared, so what you build after that helps. */
export const WAR = {
  first: 400, grudge: 40, chance: 0.35, calm: 0.12, sureAfter: 480, rest: 300,
  decide: 6, gap: 20, assaults: [0.75, 0.95, 1.1], army: 1.05, supplies: 0.3, every: 10,
  peace: 0.25, reparations: 5, lossStones: 0.25,
  /** Night raid on their camp by up to this many. */
  camp: { party: 3, guards: 0.3, cut: 0.15, death: 0.18 },
};
export const TIDE = { first: 330, every: [300, 420] as [number, number], warn: 20, base: 100, perDay: 0.25 };
/** Chance per day of a disaster (earthquake, fire, qi drought), from day 120. */
export const DISASTER_CHANCE = 1 / 220;
export const DROUGHT = { days: 60, qi: 0.6, ritual: 200 };
export const TREASURE_EFFECT = {
  spiritVein: { qi: 0.1, max: 3 },
  formationDisk: { defence: 60, max: 3 },
  beastEgg: { defence: 120, max: 1 },
};

// ---- Crafting fed from outside ----
/** Share of market value the sect's institute pays a disciple for ingredients from their own 40%. */
export const INSTITUTE_RATE = 0.8;
/** Days of study to work out a recipe or plan nobody taught them, with its ingredients in stock: longer the more it is worth.
 *  Anything worth more than `max` is beyond guessing. */
export const STUDY = { base: 20, perValue: 1 / 50, max: 15000 };
/** Everyday pills the Hall sells only down to half their target, so the stores visibly fill. */
export const EVERYDAY_PILLS = ['qiPill', 'mushroomPill', 'wolfBloodPill'];
/** Days a disciple takes over a scroll before buying another. */
export const SCROLL_REST = 30;
/** A smith with nothing to forge digs ore for the next piece, and learns the metal, so the forge never stands dead. */
export const SMITH_DIG = { perDay: 2, upTo: 30, skill: 0.1 };
/** Uses of a technique one Scroll of Practice is worth. */
export const PRACTICE_USES = 3;
/** Chance a hunted demon drops its ground's ingredient. */
export const DROP_CHANCE = 0.35;
/** Days a power or strong-qi pill lasts. */
export const BOOST_DAYS = { wolfBlood: 15, mushroom: 10, ginseng: 60 };
/** Hall prices and stock targets for the crafted goods, for new games and upgraded saves. */
export const NEW_HALL: Record<string, number> = { clarityPill: 90, meridianPill: 600, thunderWardPill: 380, longevityPill: 2200, daoFruit: 1500, practiceScroll: 25, insightScroll: 450, mushroomPill: 30, wolfBloodPill: 35, serpentElixir: 50, marrowPill: 220, lotusPill: 700, fangSword: 110, jadeSword: 350, starSword: 500, boneSaber: 1600 };
export const NEW_PILL_TARGETS: Record<string, number> = { clarityPill: 2, meridianPill: 1, thunderWardPill: 1, longevityPill: 1, mushroomPill: 4, wolfBloodPill: 3, serpentElixir: 2, marrowPill: 1, lotusPill: 1 };
export const NEW_FORGE_TARGETS: Record<string, number> = { fangSword: 2, starSword: 1, boneSaber: 1, talismanCharge: 8, thunderTalisman: 4, escapeTalisman: 2, practiceScroll: 3, insightScroll: 1 };
export const THUNDER = { defence: 20, max: 4 };

// ---- Rival personalities and hard choices ----
export const TEMPER_TEXT = {
  ruthless: 'Ruthless: raids often, lures away unhappy disciples, never forgets.',
  proud: 'Proud: respects strength, takes every slight personally, competes for every treasure.',
  gentle: 'Gentle: prefers trade and friendship, slow to anger.',
};
/** Grudge gained when you beat them, and its monthly fade. */
export const GRUDGE = { raidRepelled: 15, huntClash: 5, realm: 10, refuge: 20, refused: 30, fade: 2 };
export const ALLIANCE = {
  /** They propose it themselves from this relation. */
  relation: 60,
  help: 0.25,
  /** What you need to propose it yourself. */
  propose: 40,
  maxGrudge: 20,
  cost: 150,
  /** Proud and ruthless sects only ally with a sect at least this strong (your defence against their strength). */
  respect: { gentle: 0, proud: 0.6, ruthless: 0.9 },
  /** Relations with an ally settle here instead of at their nature. */
  settles: 50,
  foughtTogether: 5,
};
export const GIFT = { cost: 80, relation: 15, grudge: 10, every: 30 };
/** Chance each month (on the 10th) of a hard choice. */
export const DILEMMA_CHANCE = 0.3;
/** Chance another sect's party is in the same secret realm. */
export const REALM_RIVALRY = 0.5;

// ---- Craft mastery and bottlenecks ----
/** Craft skill a crafter needs for each recipe tier. */
export const CRAFT_TIER: Record<number, number> = { 1: 0, 2: 10, 3: 25, 4: 40 };
/** Skill gained per item made, times its tier. */
export const CRAFT_GAIN = 0.6;
/** Bottlenecks: chance at layers 3 and 6 (minor) and at a realm's peak (major), less with high comprehension. */
export const BOTTLENECK = {
  minorAt: [3, 6],
  minor: 0.3,
  major: 0.6,
  /** Daily chance of a sudden epiphany that breaks it. */
  epiphany: { minor: 1 / 150, major: 1 / 500 },
  /** Chance a successful expedition breaks it. */
  expedition: { minor: 1, major: 0.5 },
  battle: { minor: 0.5, major: 0.15 },
  /** Daily chance a stuck disciple asks to wander in search of enlightenment. */
  wander: 1 / 90,
};

// ---- Hall elders and the heir (top sect ranks) ----
/** What a hall gains when an elder runs it. Work halls: output x(1 + work). */
export const HALL_ELDER: Partial<Record<BuildingId, { work?: number; text: string }>> = {
  hall: { work: 0.1, text: 'Each Main Hall elder: construction 10% faster and +2 renown a month.' },
  garden: { work: 0.25, text: 'Gardeners grow 25% more.' },
  alchemy: { work: 0.25, text: 'Alchemists brew 25% faster.' },
  forge: { work: 0.25, text: 'Smiths forge 25% faster.' },
  talismanRoom: { work: 0.25, text: 'Talisman masters write 25% faster.' },
  library: { work: 0.5, text: 'Everyone learns manuals 50% faster.' },
  infirmary: { work: 0.25, text: 'The injured heal 25% faster.' },
  array: { work: 0.1, text: 'Everyone cultivates 10% faster.' },
  wall: { work: 40, text: '+40 defence, and the elder fights at full strength.' },
};
/** Elder seats for the other halls, by sect rank index. */
export const ELDER_SEATS = [0, 0, 0, 2, 4];
/** Main Hall elder council: exactly 4 seats, from Regional Power. */
export const MAIN_HALL_SEATS = { seats: 4, fromRank: 3 };
export const MAIN_HALL_RENOWN = 2;
export const HEIR = { qi: 0.2, renown: 3, lossMood: 15 };

// ---- Exploring: send a chosen party into the unknown ----
export interface ExploreSite {
  label: string; icon: string; days: number; danger: [number, number]; element: Element; renown: number; text: string;
  loot: { stones: [number, number]; grade: Grade; items: string[]; picks: number };
  /** Places heard of in a rumour: what is certainly there, where it is on the map, and whether the tale was empty. */
  sure?: string[]; pos?: { x: number; y: number }; hollow?: boolean;
}
export const EXPLORE_SITES: Record<string, ExploreSite> = {
  bambooValley: { label: 'Whispering Bamboo Valley', icon: '🎋', days: 4, danger: [25, 60], element: 'wood', renown: 0, text: 'A misty valley a day east. Herbs grow wild; so do snakes.', loot: { stones: [30, 90], grade: 'low', items: ['herb', 'herb', 'rareHerb', 'spiritMushroom', 'spiritMushroom', 'healPill'], picks: 3 } },
  redSands: { label: 'Old Battlefield of Red Sands', icon: '⚔️', days: 6, danger: [50, 110], element: 'metal', renown: 0, text: 'Where two sects destroyed each other a century ago. Rusted swords, restless spirits.', loot: { stones: [60, 160], grade: 'low', items: ['ore', 'ore', 'wolfFang', 'ironSword', 'demonCore', 'jadeSword', 'fangSwordPlan'], picks: 2 } },
  drownedShrine: { label: 'Drowned Shrine', icon: '⛩️', days: 7, danger: [80, 170], element: 'water', renown: 60, text: 'A shrine half under a black lake. Something guards its offerings.', loot: { stones: [80, 220], grade: 'low', items: ['serpentBile', 'rareHerb', 'rareHerb', 'clarityRecipe', 'escapePattern', 'demonCore', 'cloudStep'], picks: 2 } },
  immortalCave: { label: 'Collapsed Immortal Cave', icon: '🕳️', days: 9, danger: [140, 300], element: 'earth', renown: 150, text: 'The sealed cave of a cultivator who never came out. Traps, and treasure.', loot: { stones: [150, 400], grade: 'low', items: ['boneMarrow', 'starIron', 'azureCloud', 'marrowRecipe', 'formationDisk', 'foundationRecipe', 'meridianRecipe'], picks: 2 } },
  emberPeak: { label: 'Ember Peak Caldera', icon: '🌋', days: 10, danger: [250, 520], element: 'fire', renown: 400, text: 'A living volcano. Fire lotus seeds bloom at the rim; fire beasts below.', loot: { stones: [300, 700], grade: 'low', items: ['fireLotus', 'fireLotus', 'starIron', 'lotusRecipe', 'nineSuns', 'spiritVein', 'coreRecipe'], picks: 2 } },
};
export const EXPLORE_PARTY = 4;

// ---- Rumours: places to explore, sold at the market ----
/** `deep`: party danger from which the best treasures turn up. `secret`: recipes worth more than this are in no rumour. */
export const RUMOUR = { base: 40, max: 4, deep: 350, secret: 15000 };
/** Who sells it: how often it is true, and what they ask. */
export const TELLERS: Record<string, { label: string; icon: string; true: number; price: number }> = {
  drunk: { label: 'A drunk hunter', icon: '🍶', true: 0.6, price: 0.5 },
  caravan: { label: 'A caravan master', icon: '🐫', true: 0.8, price: 1 },
  broker: { label: 'The Jade Lake broker', icon: '🎭', true: 1, price: 1.8 },
};
export const RUMOUR_NAMES = ['Forgotten', 'Weeping', 'Nine-Bend', 'White Crane', 'Broken Moon', 'Iron Pine', 'Sleeping Dragon', 'Black Tortoise', 'Fallen Star', 'Red Maple', 'Silent Bell', 'Jade Mist', 'Lone Crow', 'Thousand Step'];
export const RUMOUR_PLACES: Record<'plant' | 'recipe' | 'treasure', { price: number; text: string; at: [string, string, Element][]; items: string[]; deep: string[] }> = {
  plant: {
    price: 1, text: 'Something rare grows there. Bring it home and the gardeners can plant it.',
    at: [['Hollow', '🌳', 'wood'], ['Terrace', '🏞️', 'earth'], ['Hot Spring', '♨️', 'fire'], ['Marsh Isle', '🏝️', 'water'], ['Ridge', '⛰️', 'metal']],
    items: ['rareHerb', 'rareHerb', 'spiritMushroom', 'moonOrchid', 'thunderBamboo'], deep: ['goldGinseng', 'fireLotus'],
  },
  recipe: {
    price: 1.6, text: 'An alchemist lived and died there. The notes were never found.',
    at: [['Hermitage', '🛖', 'wood'], ['Furnace Cave', '🔥', 'fire'], ['Ruined Library', '🏚️', 'earth'], ['Well House', '⛲', 'water']],
    items: ['rareHerb', 'clarityPill', 'boneMarrow', 'serpentElixir', 'starIron'], deep: ['meridianPill', 'thunderWardPill'],
  },
  treasure: {
    price: 1.4, text: 'Old graves, old guardians, and whatever they still guard.',
    at: [['Tomb', '⚰️', 'earth'], ['Beast Lair', '🐾', 'fire'], ['Sunken Palace', '🏯', 'water'], ['Crater', '☄️', 'metal'], ['Battlefield', '⚔️', 'metal']],
    items: ['starIron', 'starIron', 'jadeSword', 'boneMarrow', 'demonCore'], deep: ['starSword', 'demonBlade', 'nineSuns', 'spiritVein'],
  },
};

// ---- Memories and bonds ----
export const MEMORY = { max: 10, regardCap: 40 };
export const BOND = { friend: 40, rival: -40, monthly: 12, trip: 5, party: 0.08, partyCap: 0.2 };
export const MASTER = { layersAbove: 3, maxStudents: 2, qi: 0.2, heartDemon: 0.4, driveDays: 60 };

// ---- Expeditions that call home ----
export const PARTY_ORDERS: Record<PartyOrder, { label: string; icon: string; text: string; loot: number; injury: number; death: number }> = {
  safe: { label: 'Come home safe', icon: '🏠', text: 'Fewer finds, far fewer wounds. They avoid every risk.', loot: 0.8, injury: 0.6, death: 0.4 },
  together: { label: 'Leave nobody behind', icon: '🤝', text: 'They look after each other. Deaths are rare and bonds grow.', loot: 1, injury: 1, death: 0.5 },
  treasure: { label: 'Bring back the treasure', icon: '💰', text: 'More finds, more wounds, more graves.', loot: 1.25, injury: 1.25, death: 1.3 },
};
export const CALLS = { waitDays: 3, twoFrom: 7, disobey: 0.12, rivalParty: 0.4 };
/** Chance a companion steps in when someone would have died. */
export const RESCUE = { base: 0.15, together: 0.25, close: 0.35, savedDays: 25, saverDays: 8 };

// ---- One pill, several disciples ----
/** The valley's sects share out Foundation Pills once a year: one for each. */
export const ALLOTMENT = { first: 180, every: 360 };
/** Moonflowers ripen twice a year: at most one brewing of Foundation Pills per this many days. */
export const FOUNDATION_BREW_GAP = 180;
export const PILL_CLAIM = { fromLayer: 6, askAgain: 45, surprise: 0.2, drive: 0.25, driveDays: 60 };

// ---- The patriarch ----
export const STANCES: Record<Stance, { label: string; icon: string; qi: number; text: string }> = {
  govern: { label: 'Govern the sect', icon: '🏯', qi: 0.6, text: 'You are seen in the halls. Disciples below your level cultivate 10% faster, and you can step into battles and tribulations.' },
  lecture: { label: 'Teach the Dao', icon: '📿', qi: 0.35, text: 'You lecture before the hall every day. Disciples below your level cultivate 30% faster. You can still fight.' },
  seclusion: { label: 'Closed-door seclusion', icon: '🚪', qi: 2, text: 'You cultivate over three times as fast, burning stones every day. You cannot fight or teach, it takes 5 days to come out, and enemies grow bold.' },
};
export const PATRIARCH = {
  base: 42,
  /** What disciples below the patriarch's level gain from being led. */
  lead: { govern: 0.1, lecture: 0.3, seclusion: 0 } as Record<Stance, number>,
  emerge: 5,
  /** Stones burned per day in seclusion. */
  burn: { qi: 1, foundation: 4, core: 40, nascent: 200, soul: 800 } as Record<RealmId, number>,
  /** Refining stones straight into qi: cost, share of the layer gained, days of rest between. */
  refine: { cost: { qi: 60, foundation: 150, core: 2000, nascent: 9000, soul: 40000 } as Record<RealmId, number>, gain: 0.2, rest: 30 },
  /** Share of a layer gained from what they live through. */
  insight: { battle: 0.05, war: 0.4, shame: 0.25, disciple: 0.05 },
  endurance: 160,
  failHurt: 60,
  /** Raids come this much more often while the patriarch is wounded or shut away. */
  bold: 2,
};
export const DAOS: Record<DaoId, { label: string; icon: string; per: number; text: (pct: number) => string }> = {
  sword: { label: 'Dao of the Sword', icon: '⚔️', per: 0.025, text: (p) => `Every disciple fights with +${p}% power.` },
  pill: { label: 'Dao of the Cauldron', icon: '⚗️', per: 0.05, text: (p) => `Workshops make everything ${p}% faster.` },
  mountain: { label: 'Dao of the Mountain', icon: '⛰️', per: 0.035, text: (p) => `The sect's defence is ${p}% stronger.` },
  heaven: { label: 'Dao of Heaven', icon: '☯️', per: 0.03, text: (p) => `Every disciple cultivates ${p}% faster.` },
};

// ---- The dead, and what failure teaches ----
export const RITES = { grand: { cost: 60, mood: 12, regard: 6 }, vow: { drive: 40, grudge: 25 } };
export const LESSONS = {
  walls: { label: 'Never through this gate again', icon: '🧱', text: 'Defence +4% for good.', defence: 0.04, max: 5 },
  drill: { label: 'Drill until nobody can fall like that', icon: '🥋', text: 'Everyone trains fiercely for 40 days and gains 3 mastery.', days: 40, mastery: 3 },
  insight: { label: 'Bear the shame alone', icon: '🧙', text: 'The patriarch turns it into insight: a quarter of a layer of qi.' },
};
