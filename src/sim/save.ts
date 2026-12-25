// Versioned save files. Bump SAVE_VERSION whenever GameState changes shape, and
// add a migration from the previous version so old playthroughs keep working.
import { MS_PER_DAY, OFFLINE_CAP_HOURS, OFFLINE_SPEED } from './config';
import { advanceDays } from './advance';
import { defaultOrders, initialRivals } from './state';
import type { Disciple, GameState, LogEntry, Resources } from './types';

export const SAVE_VERSION = 5;
export const STORAGE_KEY = 'sect-patriarch-save';

export type Speed = 0 | 1 | 2 | 4;

export interface SaveFile {
  version: number;
  savedAt: number; // ms since epoch
  speed: Speed;
  state: GameState;
}

type Migration = (old: any) => any;

/** MIGRATIONS[n] upgrades a version-n save to version n+1. */
export const MIGRATIONS: Record<number, Migration> = {
  // v2 adds disciple paths. Old disciples get one picked from their id so it is stable.
  1: (save) => {
    const paths = ['sword', 'alchemy', 'formation', 'beast', 'body', 'talisman'];
    const withPath = (d: any) => ({ ...d, path: d.path ?? paths[hashId(d.id) % paths.length] });
    return {
      ...save,
      version: 2,
      state: { ...save.state, disciples: save.state.disciples.map(withPath), candidates: save.state.candidates.map(withPath) },
    };
  },
  // v3 adds tiers, rival sects, standing orders and events.
  2: (save) => ({
    ...save,
    version: 3,
    state: { ...save.state, tier: 'local', discovered: ['mistyWoods', 'abandonedMine', 'beastRidge'], rivals: initialRivals(), orders: defaultOrders(), events: [] },
  }),
  // v4 adds duties, martial mastery, talismans and the daily allowance.
  3: (save) => {
    const withDuty = (d: Disciple) => ({ ...d, duty: d.duty ?? 'cultivate', mastery: d.mastery ?? 0, craft: d.craft ?? 0 });
    return {
      ...save,
      version: 4,
      state: {
        ...save.state,
        disciples: save.state.disciples.map(withDuty),
        candidates: save.state.candidates.map(withDuty),
        resources: { ...save.state.resources, talismans: 0 },
        orders: { ...save.state.orders, allowance: 0 } as GameState['orders'],
      },
    };
  },
  // v5: the daily allowance becomes a monthly stipend; disciples get purses and ambitions.
  4: (save) => {
    const a = (save.state.orders as { allowance?: number }).allowance ?? 0;
    const monthly = a >= 4 ? 40 : a >= 2 ? 20 : a >= 1 ? 10 : 0;
    const { allowance: _drop, ...orders } = save.state.orders as typeof save.state.orders & { allowance?: number };
    const withPurse = (d: Disciple) => ({ ...d, purse: d.purse ?? 0, ambition: d.ambition ?? null });
    return {
      ...save,
      version: 5,
      state: {
        ...save.state,
        disciples: save.state.disciples.map(withPurse),
        candidates: save.state.candidates.map(withPurse),
        orders: {
          ...orders,
          stipend: { outer: monthly, inner: monthly, core: monthly },
          hall: { qiGathering: true, healing: true, foundation: false, treasures: true },
        },
      },
    };
  },
};

function hashId(id: string): number {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

export function migrate(raw: unknown, migrations: Record<number, Migration> = MIGRATIONS, target = SAVE_VERSION): SaveFile {
  if (!raw || typeof raw !== 'object') throw new Error('Not a save file.');
  let save = raw as any;
  if (typeof save.version !== 'number') throw new Error('Save file has no version.');
  if (save.version > target) throw new Error(`Save is from a newer version of the game (v${save.version}).`);
  if (!save.state || typeof save.state.day !== 'number' || !Array.isArray(save.state.disciples)) {
    throw new Error('Save file is damaged.');
  }
  while (save.version < target) {
    const m = migrations[save.version];
    if (!m) throw new Error(`No migration from save v${save.version}.`);
    save = m(save);
  }
  if (!save.state || typeof save.state.day !== 'number' || !Array.isArray(save.state.disciples)) {
    throw new Error('Save file is damaged.');
  }
  return save as SaveFile;
}

export function serialize(state: GameState, speed: Speed, now = Date.now()): string {
  const save: SaveFile = { version: SAVE_VERSION, savedAt: now, speed, state };
  return JSON.stringify(save);
}

export function parseSave(text: string): SaveFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('That file is not valid JSON.');
  }
  return migrate(raw);
}

// ---- Offline progress ----

export interface OfflineReport {
  days: number;
  capped: boolean;
  resources: Resources;
  renown: number;
  layersGained: number;
  events: LogEntry[];
}

export function offlineDays(elapsedMs: number): { days: number; capped: boolean } {
  const cap = OFFLINE_CAP_HOURS * 3600 * 1000;
  const capped = elapsedMs > cap;
  return { days: Math.floor((Math.min(elapsedMs, cap) * OFFLINE_SPEED) / MS_PER_DAY), capped };
}

function totalLayers(s: GameState): number {
  return s.disciples.reduce((sum, d) => sum + (d.realm === 'foundation' ? 9 : 0) + d.layer, 0);
}

/** Time passes (at OFFLINE_SPEED) while away, up to the cap. No deaths or desertions offline. */
export function applyOffline(state: GameState, elapsedMs: number): { state: GameState; report: OfflineReport | null } {
  const { days, capped } = offlineDays(elapsedMs);
  if (days < 1) return { state, report: null };
  const next = advanceDays(state, days, { offline: true });
  // Every entry logged while away is dated after the day we left.
  const events = next.log.filter((e) => e.day > state.day);
  return {
    state: next,
    report: {
      days,
      capped,
      resources: {
        stones: next.resources.stones - state.resources.stones,
        herbs: next.resources.herbs - state.resources.herbs,
        beastCores: next.resources.beastCores - state.resources.beastCores,
        talismans: next.resources.talismans - state.resources.talismans,
      },
      renown: next.renown - state.renown,
      layersGained: totalLayers(next) - totalLayers(state),
      events,
    },
  };
}
