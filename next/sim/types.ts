// The whole game state is plain data, so it saves as JSON and replays from its seed.
import type { ExploreSite } from './data';

export type RealmId = 'qi' | 'foundation' | 'core' | 'nascent' | 'soul';
export type Root = 'mortal' | 'common' | 'good' | 'heavenly';
export type Trait = 'diligent' | 'lazy' | 'greedy' | 'brave' | 'timid' | 'loyal' | 'ambitious' | 'kind' | 'calm' | 'curious' | 'proud';
export type Element = 'metal' | 'wood' | 'water' | 'fire' | 'earth' | 'lightning' | 'ice';
export type BackgroundId = 'swordClan' | 'herbalist' | 'forge' | 'hunters' | 'temple' | 'noble' | 'fisher' | 'orphan' | 'scholar' | 'beastValley' | 'miner';
export type SignatureKind =
  | 'attack' | 'realmBane' | 'huntBounty' | 'craft' | 'doubleCraft' | 'herbWhisper' | 'insight' | 'sectAura'
  | 'guard' | 'bulwark' | 'fortune' | 'mentor' | 'charisma' | 'evasion' | 'thunderBody' | 'beastBond';
export interface Signature {
  kind: SignatureKind;
  name: string;
  element: Element;
  day: number;
  /** Strength, set when formed. Skills from before unique paths have none and may be chosen again once. */
  value?: number;
}
export type Talent = 'sword' | 'alchemy' | 'formation' | 'beast' | 'body' | 'talisman';
export type Rank = 'outer' | 'inner' | 'core' | 'elder';
export type PostId =
  | 'none'
  | 'gate'
  | 'guardian'
  | 'gardener'
  | 'alchemist'
  | 'smith'
  | 'formation'
  | 'talisman'
  | 'scripture'
  | 'hunter'
  | 'scout'
  | 'steward'
  | 'instructor'
  | 'mission'
  | 'healer';
export type BuildingId =
  | 'hall'
  | 'dorms'
  | 'array'
  | 'garden'
  | 'alchemy'
  | 'forge'
  | 'library'
  | 'talismanRoom'
  | 'infirmary'
  | 'wall';
export type Grade = 'low' | 'mid' | 'high';
export type ItemKind = 'pill' | 'artifact' | 'method' | 'skill' | 'recipe' | 'plan' | 'material' | 'treasure' | 'talisman' | 'pattern';
export type Activity = 'cultivating' | 'working' | 'resting' | 'away' | 'idle';

export interface Stones {
  low: number;
  mid: number;
  high: number;
}

export interface Ambition {
  kind: 'item' | 'realm' | 'glory' | 'method';
  /** Item id for 'item' and 'method'. */
  target?: string;
  progress: number;
  goal: number;
}

export interface Disciple {
  id: string;
  name: string;
  /** Waiting at the gate: the day they give up and go elsewhere. */
  leaves?: number;
  ageDays: number;
  root: Root;
  comprehension: number; // 1-10: learning and breakthrough
  constitution: number; // 1-10: health and tribulation endurance
  luck: number; // 1-10
  traits: Trait[];
  talent: Talent;
  /** Spiritual root elements; fewer means purer and faster. */
  elements: Element[];
  background: BackgroundId;
  /** Their own skill, formed at Foundation or above. */
  signature: Signature | null;
  realm: RealmId;
  layer: number; // 1-9
  qi: number;
  post: PostId;
  /** The order they left to stand on the walls, and return to when the attack is over. */
  wasPost?: PostId;
  activity: Activity;
  /** What they are thinking about today, shown in the sect view. */
  thought: string;
  method: string; // cultivation method item id
  skills: string[]; // up to 3 skill item ids
  weapon: string | null; // artifact item id
  /** Day they may next buy a scroll. */
  readAgain?: number;
  learning: { item: string; days: number } | null;
  purse: number; // own low-grade stones
  contribution: number;
  loyalty: number; // 0-100
  mood: number; // 0-100
  injuryDays: number;
  /** Part of a day's healing carried over to the next. */
  healing?: number;
  pillDays: number;
  /** Pill effects still running: wolfBlood (power), mushroom (strong cultivation), in days. */
  boosts?: Record<string, number>;
  mastery: number; // 0-50 from practice
  /** 0-50: skill at their craft (alchemy, forging, talismans, scrolls), from brewing and forging. */
  craftSkill?: number;
  /** The hall this disciple runs as a hall elder (Regional Power and up). They stay home. */
  hallElder?: BuildingId;
  /** Day their current order was given, and what it has produced since (item id or 'stones' -> count). */
  postDay?: number;
  made?: Record<string, number>;
  /** Cultivation has stalled at a layer (minor) or a realm's peak (major) until something breaks it. */
  bottleneck?: { kind: 'minor' | 'major'; since: number } | null;
  /** The last layer checked for a bottleneck, so each layer is checked once. */
  btChecked?: string;
  craft: number; // post progress
  /** The recipe, plan or pattern they are working on. */
  making?: string;
  /** Fair turns between everything they are asked to make (see craft.ts). */
  turns?: { now: number; next: Record<string, number> };
  ambition: Ambition | null;
  partyId: string | null;
  /** What they achieved today, shown floating over them in the sect view. */
  fx?: string[];
  /** They fought a demon today (hunters). */
  fought?: boolean;
  /** Spiritual qi in their dantian, spent to cast techniques. Refills daily. */
  spirit: number;
  /** Techniques they know ('sig' for their signature, else a skill id): level, casts, days still active. */
  tech: Record<string, TechState>;
  /** Treasures they kept from their 40% share and haven't used yet. */
  bag: string[];
  /** Their share of finds owed to them, in treasures; at 1 or more they pick the next one. */
  share: number;
  /** What they will not forget, oldest first. */
  memories?: Memory[];
  /** Feelings for others, by id: -100 to 100. */
  bonds?: Record<string, number>;
  masterId?: string;
  /** Days of fierce training left (after a loss or an oath). */
  driveDays?: number;
}
/** Something a disciple will not forget. */
export interface Memory {
  day: number;
  icon: string;
  text: string;
  /** How much more or less they think of the patriarch because of it. */
  regard: number;
}
export interface TechState {
  lvl: number;
  uses: number;
  left: number;
}

export type PartyOrder = 'safe' | 'together' | 'treasure';

export interface Party {
  id: string;
  /** A secret realm id or a job id. */
  target: string;
  kind: 'realm' | 'job' | 'errand' | 'tournament' | 'explore';
  /** Exploring a place bought as a rumour: the place itself. */
  site?: ExploreSite;
  memberIds: string[];
  daysLeft: number;
  totalDays: number;
  /** Steward errands: what to buy. */
  shopping?: { item: string; qty: number }[];
  /** Jobs: copied when the party leaves, since the board changes. */
  title?: string;
  danger?: number;
  reward?: number;
  extra?: { item: string; qty: number };
  /** What to do when they can't ask. Parties from older saves have none. */
  order?: PartyOrder;
  /** Days left on which they will call home. */
  calls?: number[];
  /** Scenes they already had. */
  scenes?: string[];
  /** What happened on the way, line by line. */
  story?: string[];
  /** What their choices did to the danger, and what they picked up. */
  dangerMult?: number;
  finds?: string[];
  turnedBack?: boolean;
  /** They took this job themselves: they decide without asking. */
  quiet?: boolean;
}

/** The story of a finished expedition. */
export interface Tale {
  id: string;
  day: number;
  title: string;
  outcome: string;
  good: boolean;
  members: string[];
  lines: string[];
  /** Already told on the spoils screen. */
  told?: boolean;
}

export interface Job {
  id: string;
  title: string;
  danger: number;
  days: number;
  reward: Stones;
  extra?: { item: string; qty: number };
  expires: number;
}

export interface Rival {
  id: string;
  name: string;
  color: string;
  strength: number;
  growth: number;
  relation: number; // -100..100
  /** What relations drift back to. */
  nature?: number;
  /** Their patriarch and how they behave. */
  patriarch?: string;
  temper?: 'ruthless' | 'proud' | 'gentle';
  /** 0-100: wrongs they remember. Makes them raid more and like you less. Fades slowly. */
  grudge?: number;
  /** Sworn allies send help when you are attacked, and call on you in turn. */
  ally?: boolean;
  /** Day of your last gift to them. */
  giftDay?: number;
}

export interface CalendarEntry {
  id: string;
  kind: 'realm' | 'auction' | 'tournament' | 'tide';
  /** Definition id (realm id etc.). */
  ref: string;
  announce: number; // day it appears
  opens: number; // day the party must leave / the auction runs
  closes: number;
  /** 0-2: how much the scouts have learned. */
  intel: number;
  /** A beast tide's strength, once the scouts have counted it. */
  force?: number;
  /** Realms: who the patriarch chose. They leave by themselves on the opening day, unless picked while it is
      already open (hold), when they wait for the button until the last day. */
  plan?: { ids: string[]; order: PartyOrder; hold?: boolean };
  /** Realms: a party has gone in this time. */
  went?: boolean;
}

export interface AuctionLot {
  item: string;
  reserve: number; // low stones
  bid: number; // your max bid, 0 = none
}

export interface Tribulation {
  discipleId: string;
  usePill: boolean;
  protectorId: string | null;
  talismans: number;
  /** Set while you watch it happen and can step in between strikes. */
  live?: TribulationLive;
}

export interface TribulationLive {
  struck: number; // strikes so far
  waves: number;
  hp: number;
  maxHp: number;
  shield: number; // from preparations, for every strike
  boost: number; // extra shield for the next strike only (stones poured into the array)
  block: number; // share of the next strike stopped (talismans, the patriarch)
  patriarchUsed: boolean;
  /** Healing pills and talismans thrown in so far: only so many can reach them through the lightning. */
  heals?: number;
  tals?: number;
  last: { dmg: number; blocked: boolean } | null;
  done: 'ascended' | 'fallen' | 'died' | null;
}

/** What the enemy is about to do. */
export type BattleMove = 'rush' | 'spread' | 'champion';
export type BattleTactic = 'hold' | 'charge' | 'duel';
export type BattleAid = 'thunder' | 'talisman' | 'formation' | 'heal' | 'ally' | 'allHands' | 'patriarch';

export interface Battle {
  kind: 'raid' | 'tide';
  /** The attacking sect, in a raid. */
  rival?: string;
  /** Which assault of a war this is (1-3). */
  war?: number;
  round: number;
  foes: number; // their strength left
  foesMax: number;
  line: number; // the strength of your defence left
  lineMax: number;
  /** Strength of their champion. */
  champion: number;
  next: BattleMove;
  /** Share of their next assault stopped. */
  ward: number;
  used: BattleAid[];
  thunder: number;
  heals: number;
  /** Allies who have joined the line. */
  allies: string[];
  report: string[];
  /** The stores before the battle, to show what it won. */
  had?: { stones: number; renown: number; items: Record<string, number> };
  last: { tactic: BattleTactic; move: BattleMove; hit: number; hurt: number; duel?: 'won' | 'lost'; duelist?: string } | null;
  /** 'fallen': the sect is lost and waits for you to choose who escapes. */
  done: 'won' | 'lost' | 'fallen' | null;
}

export interface PendingEvent {
  id: string;
  kind: string;
  day: number;
  expires: number;
  a?: string;
  b?: string;
  ref?: string;
  /** Pill claimants. */
  ids?: string[];
  /** Calls home: which scene, and the rival sect in it. */
  scene?: string;
  rival?: string;
}

export type LogTone = 'good' | 'bad' | 'info' | 'big';
export interface LogEntry {
  day: number;
  text: string;
  tone: LogTone;
}

export interface Policies {
  /** Monthly stipend in low stones by rank (elders in mid stones). */
  stipend: Record<Rank, number>;
  /** Contribution Hall: price in points for each item id on offer. */
  hall: Record<string, number>;
  /** Keep this many of each pill in stock; alchemists brew toward it. */
  pillTargets: Record<string, number>;
  /** Forge toward this many of each artifact. */
  forgeTargets: Record<string, number>;
  /** Library: contribution to learn a manual. */
  libraryFee: number;
  /** Where demon hunters go. */
  huntGround?: string;
  /** Never leave that ground to fetch ingredients the stores are short of. */
  huntStay?: boolean;
}

export interface Skirmish {
  title: string;
  place: string;
  members: string[];
  foe: 'beast' | 'pack' | 'rival';
  rival?: string;
  won: boolean;
  /** The one who was cut down. */
  hurt?: string;
  text: string;
}

/** What an event brought home, laid out for the patriarch to share. The clock waits for it. */
export interface Haul {
  title: string;
  outcome: string;
  good: boolean;
  lines: string[];
  /** Those who went, and their names in case some did not return. */
  memberIds: string[];
  names: string[];
  items: Record<string, number>;
  stones: number;
  renown: number;
  given: string[];
  /** New things among them (reveal keys), shown here instead of one by one. */
  fresh?: string[];
}

/** What the patriarch gives their days to. */
export type Stance = 'govern' | 'lecture' | 'seclusion';
export type DaoId = 'sword' | 'pill' | 'mountain' | 'heaven';
export interface Patriarch {
  realm: RealmId;
  layer: number;
  qi: number;
  stance: Stance;
  /** The Dao they lead the sect along, once chosen. */
  dao: DaoId | null;
  /** Days of wounds left: they can neither fight, teach nor sit in seclusion. */
  hurt: number;
  /** Coming out of seclusion, they are back among the living on this day. */
  back?: number;
  /** Next day stones may be refined into qi. */
  refineAfter?: number;
  /** Their own tribulation, while it is being fought. */
  trib?: TribulationLive & { elder?: string };
}

/** A headstone on the Ancestral Hill. */
export interface Grave {
  id: string;
  day: number;
  how: string;
  /** The sect that killed them, if one did. */
  killer?: string;
  /** Who they were, as they were at the end. */
  d: Disciple;
  deeds: string[];
  heir?: boolean;
  rite?: 'grand' | 'quiet' | 'vow';
}
/** A failure the sect will not forget, cut into the stele on the hill. */
export interface Scar {
  id: string;
  day: number;
  icon: string;
  title: string;
  text: string;
  /** What the patriarch made of it. */
  lesson?: 'walls' | 'drill' | 'insight';
}
/** Something that stops the clock until the patriarch has faced it. */
export type Reckoning = { kind: 'death'; ids: string[]; day: number } | { kind: 'scar'; id: string; day: number };

export interface War {
  rival: string;
  since: number;
  /** Day of the next assault. */
  next: number;
  /** Assaults fought, won and lost. */
  fought: number;
  won: number;
  lost: number;
  /** Their army, counted when war was declared. */
  army: number;
  /** A greater power stands behind them. */
  backed: boolean;
  /** Assault before which their camp has already been raided. */
  raided?: number;
}

export interface Rumour { id: string; kind: 'plant' | 'recipe' | 'treasure'; teller: string; price: number; place: ExploreSite }

export interface GameState {
  patriarch: Patriarch;
  graves?: Grave[];
  scars?: Scar[];
  reckonings?: Reckoning[];
  war?: War;
  /** No new war before this day. */
  warAfter?: number;
  /** Raiders leave the sect alone until this day. */
  raidAfter?: number;
  /** Day incense was last burned on the hill. */
  incense?: number;
  /** Times the bandits were bought off: each makes the next band bigger. */
  banditsPaid?: number;
  /** Money owed to the Jade Lake lenders: this much each month. */
  loan?: { months: number; amount: number };
  version: number;
  day: number;
  rng: number;
  nextId: number;
  sectName: string;
  stones: Stones;
  /** Sect inventory: item id -> count. Manuals, recipes and plans count once owned. */
  items: Record<string, number>;
  renown: number;
  buildings: Record<BuildingId, number>;
  /** Buildings that stood and were destroyed, until they are rebuilt. */
  lost?: BuildingId[];
  /** The herb garden's special beds and how far each has grown. */
  beds?: { plant: string; grown: number }[];
  /** Rumours for sale this month, and the places already bought. */
  rumours?: Rumour[];
  sites?: Record<string, ExploreSite>;
  /** Recipes and plans being worked out, in days of study so far. */
  study?: Record<string, number>;
  /** A call to arms: workers may be chosen for events until the next one is over. */
  arms?: boolean;
  construction: { building: BuildingId; daysLeft: number; total: number } | null;
  disciples: Disciple[];
  candidates: Disciple[];
  parties: Party[];
  jobs: Job[];
  calendar: CalendarEntry[];
  auction: AuctionLot[];
  market: { item: string; price: number }[];
  rivals: Rival[];
  tribulation: Tribulation | null;
  /** An attack on the sect being fought right now. The clock waits for it. */
  battle?: Battle;
  haul?: Haul;
  /** The player has seen the offer to begin again (new sects never need it). */
  begun?: boolean;
  /** The big event the sect has already drilled for. */
  drilled?: string;
  /** How the sect stood after the last big event, to show what has grown since. */
  mark?: { day: number; strength: number; disciples: number };
  /** The layer of the Bottomless Rift that opens next, from 1. */
  riftLayer?: number;
  /** A fight a travelling party just had, waiting to be shown. Already decided. */
  skirmish?: Skirmish;
  events: PendingEvent[];
  policies: Policies;
  /** Secret realms already done once (one-off realms don't come back). */
  doneRealms: string[];
  log: LogEntry[];
  /** Months in a row the treasury could not pay upkeep. */
  debt?: number;
  /** Tribute you agreed to pay a stronger sect: stones each month. */
  tribute?: { rival: string; months: number; amount: number };
  /** Pills, artifacts and talismans the sect's craftsmen have made, ever. */
  craftedTotal?: number;
  /** Places explored at least once: their danger is known. */
  explored?: string[];
  /** Sect rank, 0 = Fledgling Sect. Rises by passing promotion trials. */
  sectRank?: number;
  /** The chosen heir to the patriarch (Great Sect). */
  heir?: string;
  /** Day the current rank was reached. */
  rankSince?: number;
  /** A promotion trial under way, judged on this day. */
  trial?: { ends: number };
  /** After a failed trial, the next may start on this day. */
  trialAfter?: number;
  /** Results worth a pop-up: a building finished, a party home. Newest last, kept short. */
  /** What was made and who got it, newest last, kept short: the Stores show it. */
  ledger?: { day: number; item: string; text: string }[];
  /** Everything met so far, and what still waits to be shown (keys: see newthings.ts). */
  seen?: string[];
  reveals?: string[];
  /** New recipes wait for the patriarch: 'hold' makes none, 'once' makes one. Not listed = made automatically up to its target. */
  craftMode?: Record<string, 'hold' | 'once'>;
  news?: { id: string; day: number; icon: string; text: string }[];
  /** After a fall, raiders leave the ruins alone until this day. */
  truceUntil?: number;
  /** Times the sect has fallen and been rebuilt. */
  falls?: number;
  /** Stories of past expeditions, newest last. */
  tales?: Tale[];
  /** Day the valley's next yearly Foundation Pill arrives. */
  allotment?: number;
  /** Day the last Foundation Pill was brewed. */
  foundationBrewed?: number;
  /** Nobody asks for the Foundation Pill before this day. */
  pillAskAfter?: number;
  /** A jealous disciple planning to steal the pill. */
  theft?: { thief: string; victim: string; day: number };
  /** Day a qi drought ends. */
  drought?: number;
}
