export type Realm = 'qi' | 'foundation';
export type Root = 'mortal' | 'common' | 'good' | 'heavenly';
export type Trait = 'diligent' | 'reckless' | 'greedy' | 'kind';
export type Path = 'sword' | 'alchemy' | 'formation' | 'beast' | 'body' | 'talisman';
export type BuildingId = 'mainHall' | 'gatheringArray' | 'herbGarden' | 'alchemyRoom';
export type PillId = 'qiGathering' | 'healing' | 'foundation';
export type SiteId = 'mistyWoods' | 'abandonedMine' | 'beastRidge';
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
  /** Newest last. Trimmed to LOG_LIMIT. */
  log: LogEntry[];
}
