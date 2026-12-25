export type Realm = 'qi' | 'foundation';
export type Root = 'mortal' | 'common' | 'good' | 'heavenly';
export type Trait = 'diligent' | 'reckless' | 'greedy' | 'kind';
export type Path = 'sword' | 'alchemy' | 'formation' | 'beast' | 'body' | 'talisman';
export type Duty =
  | 'cultivate'
  | 'guard'
  | 'guardian'
  | 'hunt'
  | 'herbs'
  | 'alchemy'
  | 'artifacts'
  | 'talismans'
  | 'scrolls'
  | 'training';
export type Rank = 'outer' | 'inner' | 'core';
export type AmbitionKind = 'treasure' | 'breakthrough' | 'pills' | 'glory';
export interface Ambition {
  kind: AmbitionKind;
  progress: number;
  goal: number;
}
export type BuildingId = 'mainHall' | 'gatheringArray' | 'herbGarden' | 'alchemyRoom';
export type PillId = 'qiGathering' | 'healing' | 'foundation';
export type SiteId =
  | 'mistyWoods'
  | 'ghostBamboo'
  | 'abandonedMine'
  | 'sunkenTomb'
  | 'beastRidge'
  | 'crimsonMarsh'
  | 'thunderPeak';
export type Tier = 'local' | 'region';
export type RivalId = 'bloodMoon' | 'azureSword' | 'hundredHerb';
export type Status = 'cultivating' | 'expedition' | 'recovering';

export interface Disciple {
  id: string;
  name: string;
  ageDays: number;
  root: Root;
  comprehension: number; // 1-10
  constitution: number; // 1-10
  luck: number; // 1-10
  loyalty: number; // 0-100
  traits: Trait[];
  path: Path;
  /** The standing job you gave them. They do it every day at home. */
  duty: Duty;
  /** Martial mastery from training, 0-50: +1% power per point. */
  mastery: number;
  /** Progress toward the next thing their duty makes. */
  craft: number;
  /** Their own spirit stones, from the stipend. They burn 1 a day to cultivate faster. */
  purse: number;
  ambition: Ambition | null;
  /** Last day they asked to attempt a breakthrough. */
  askedDay?: number;
  realm: Realm;
  layer: number;
  qi: number;
  injuryDays: number;
  injuryLabel: string | null;
  qiPillDays: number;
  contribution: number;
  treasureId: string | null;
  expeditionId: string | null;
}

export interface Expedition {
  id: string;
  siteId: SiteId;
  memberIds: string[];
  daysLeft: number;
  /** Fled after an ambush: comes home with nothing. */
  fled?: boolean;
  /** Sent by the standing gathering order. */
  auto?: boolean;
  /** A road event already happened on this trip. */
  hadEvent?: boolean;
}

export interface Rival {
  id: RivalId;
  name: string;
  color: string;
  strength: number;
  /** -100 (sworn enemies) to 100 (allies). */
  relation: number;
}

export interface Orders {
  /** Brew Qi Gathering Pills until this many are in stock (0 = off). */
  qiPillStock: number;
  healingPillStock: number;
  /** Give a Healing Pill to anyone badly injured. */
  autoHeal: boolean;
  /** Idle outer disciples gather here when strong enough. */
  idleSite: SiteId | null;
  /** Recruit candidates with at least this root. */
  recruitMinRoot: Root | null;
  /** Spirit stones paid to each disciple on the first of every month, by rank. */
  stipend: Record<Rank, number>;
  /** What disciples may buy for themselves with contribution points. */
  hall: { qiGathering: boolean; healing: boolean; foundation: boolean; treasures: boolean };
}

export type EventKind =
  | 'wanderer'
  | 'blight'
  | 'ambition'
  | 'quarrel'
  | 'merchant'
  | 'duel'
  | 'envoy'
  | 'beast'
  | 'ambush'
  | 'cave'
  | 'breakthrough'
  | 'raid';

export interface PendingEvent {
  id: string;
  kind: EventKind;
  day: number;
  expires: number;
  /** Disciples involved, a rival, an expedition: whatever the event needs. */
  a?: string;
  b?: string;
  rival?: RivalId;
  expedition?: string;
}

export interface Treasure {
  id: string;
  name: string;
  power: number;
  value: number;
}

export interface Construction {
  building: BuildingId;
  daysLeft: number;
}

export type LogTone = 'good' | 'bad' | 'info';

export interface LogEntry {
  day: number;
  text: string;
  tone: LogTone;
}

export interface Resources {
  stones: number;
  herbs: number;
  beastCores: number;
  talismans: number;
}

export interface GameState {
  day: number;
  rng: number;
  nextId: number;
  sectName: string;
  resources: Resources;
  pills: Record<PillId, number>;
  renown: number;
  buildings: Record<BuildingId, number>;
  construction: Construction | null;
  disciples: Disciple[];
  candidates: Disciple[];
  expeditions: Expedition[];
  treasures: Treasure[];
  tier: Tier;
  /** Sites scouts have found, in the order found. */
  discovered: SiteId[];
  rivals: Rival[];
  orders: Orders;
  events: PendingEvent[];
  /** Newest last. Trimmed to LOG_LIMIT. */
  log: LogEntry[];
}
