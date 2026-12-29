// Saves: versioned JSON with migrations, plus offline catch-up.
import { rankForExisting } from './ranks';
import { BUILDINGS, MS_PER_DAY, NEW_FORGE_TARGETS, NEW_HALL, NEW_PILL_TARGETS, OFFLINE_CAP_HOURS, OFFLINE_SPEED, RIVALS, SAVE_VERSION } from './data';
import { advanceDays } from './tick';
import { backfillPersona } from './persona';
import { maxSpirit } from './techniques';
import { seedBonds } from './memory';
import { knowAll } from './newthings';
import { patriarchFor } from './patriarch';
import type { BuildingId, GameState, LogEntry } from './types';

export type Speed = 0 | 1 | 2 | 5;
export interface SaveFile {
  version: number;
  savedAt: number;
  speed: Speed;
  state: GameState;
}
type Migration = (save: SaveFile) => SaveFile;
/** MIGRATIONS[n] upgrades a version-n save to n+1. */
export const MIGRATIONS: Record<number, Migration> = {
  // v2: every disciple gains elemental roots, a background and a signature slot.
  1: (save) => {
    for (const d of [...save.state.disciples, ...save.state.candidates]) backfillPersona(d);
    return { ...save, version: 2 };
  },
  // v3: skills become techniques cast with the disciple's own qi; disciples keep a 40% share of finds.
  2: (save) => {
    for (const d of [...save.state.disciples, ...save.state.candidates]) {
      d.spirit = maxSpirit(d);
      d.tech = {};
      d.bag = [];
      d.share = 0;
    }
    return { ...save, version: 3 };
  },
  // v4: the sect must survive. Upkeep, beast tides and disasters; rivals remember their nature.
  3: (save) => {
    for (const r of save.state.rivals) {
      const base = RIVALS.find((x) => x.id === r.id);
      r.nature ??= base?.nature ?? 0;
      if (base) r.growth = base.growth;
    }
    save.state.debt ??= 0;
    // An old bug could turn a missing item count into NaN, which broke tribulations.
    for (const [k, v] of Object.entries(save.state.items)) if (typeof v !== 'number' || Number.isNaN(v)) save.state.items[k] = 0;
    return { ...save, version: 4 };
  },
  // v5: new ingredients, pills and artifacts; offer the new pills in the hall and stock targets.
  4: (save) => {
    const p = save.state.policies;
    p.hall = { ...NEW_HALL, ...p.hall };
    p.pillTargets = { ...NEW_PILL_TARGETS, ...p.pillTargets };
    p.forgeTargets = { ...NEW_FORGE_TARGETS, ...p.forgeTargets };
    for (const r of save.state.rivals) {
      const base = RIVALS.find((x) => x.id === r.id);
      r.patriarch ??= base?.patriarch;
      r.temper ??= base?.temper;
      r.grudge ??= 0;
    }
    return { ...save, version: 5 };
  },
  // v6: talismans and scrolls need ingredients and are written from patterns.
  5: (save) => {
    const st = save.state;
    st.items.talismanPattern = Math.max(1, st.items.talismanPattern ?? 0);
    st.policies.hall = { insightScroll: NEW_HALL.insightScroll, ...st.policies.hall };
    st.policies.forgeTargets = { ...NEW_FORGE_TARGETS, ...st.policies.forgeTargets };
    return { ...save, version: 6 };
  },
  // v7: crafting mastery and bottlenecks; new pills in the hall and stock targets.
  6: (save) => {
    const p = save.state.policies;
    p.hall = { ...NEW_HALL, ...p.hall };
    p.pillTargets = { ...NEW_PILL_TARGETS, ...p.pillTargets };
    for (const d of save.state.disciples) d.craftSkill ??= 0;
    return { ...save, version: 7 };
  },
  // v8: sect ranks. An existing sect keeps everything: it starts at the rank that already covers what it has.
  7: (save) => {
    save.state.sectRank = rankForExisting(save.state);
    save.state.rankSince = save.state.day;
    return { ...save, version: 8 };
  },
  // v9: memories, bonds and expeditions that call home. The people already here get their first friends and rivals.
  8: (save) => {
    seedBonds(save.state);
    save.state.allotment = save.state.day + 3;
    return { ...save, version: 9 };
  },
  // v10: breakthroughs start only when the patriarch presses the button. Old requests and countdowns are dropped;
  // a tribulation being prepared stays, and now waits.
  9: (save) => {
    const st = save.state;
    st.events = st.events.filter((e) => (e.kind as string) !== 'tribulation');
    for (const d of st.disciples) if ((d.activity as string) === 'tribulation') d.activity = 'cultivating';
    return { ...save, version: 10 };
  },
  // v11: every scripture keeper can write a basic scroll, and the Hall offers the sword most disciples dream of.
  10: (save) => {
    const st = save.state;
    st.items.practiceText = Math.max(1, st.items.practiceText ?? 0);
    st.policies.hall = { practiceScroll: NEW_HALL.practiceScroll, jadeSword: NEW_HALL.jadeSword, ...st.policies.hall };
    st.policies.forgeTargets = { practiceScroll: NEW_FORGE_TARGETS.practiceScroll, ...st.policies.forgeTargets };
    return { ...save, version: 11 };
  },
  // v12: new things stop the clock and are shown. What the sect already knows is not new.
  11: (save) => {
    knowAll(save.state);
    return { ...save, version: 12 };
  },
  // v13: the infirmary. Buildings already destroyed are remembered, so the player is told and can rebuild them.
  12: (save) => {
    const st = save.state;
    st.buildings.infirmary ??= 0;
    st.lost = (Object.keys(BUILDINGS) as BuildingId[]).filter((b) => st.buildings[b] < 1 && st.log.some((l) => l.text.includes(`${BUILDINGS[b].label} (now level 0)`)));
    return { ...save, version: 13 };
  },
  // v14: the patriarch cultivates, a little ahead of the strongest disciple; graves, wars, and realms past Core.
  13: (save) => {
    const st = save.state;
    st.patriarch = patriarchFor(st);
    return { ...save, version: 14 };
  },
};

export function serialize(state: GameState, speed: Speed): string {
  const save: SaveFile = { version: SAVE_VERSION, savedAt: Date.now(), speed, state };
  return JSON.stringify(save);
}

export function migrate(raw: unknown): SaveFile {
  const save = raw as SaveFile;
  if (!save || typeof save !== 'object' || typeof save.version !== 'number' || !save.state || !Array.isArray(save.state.disciples)) {
    throw new Error('This file is not a Sect Patriarch save.');
  }
  if (save.version > SAVE_VERSION) throw new Error('This save comes from a newer version of the game.');
  let out = save;
  while (out.version < SAVE_VERSION) {
    const m = MIGRATIONS[out.version];
    if (!m) throw new Error(`No upgrade path from save version ${out.version}.`);
    out = m(out);
  }
  out.state.version = SAVE_VERSION;
  return out;
}

export function parseSave(text: string): SaveFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('This file is not valid JSON.');
  }
  return migrate(raw);
}

export function offlineDays(ms: number): { days: number; capped: boolean } {
  const cap = OFFLINE_CAP_HOURS * 3600_000;
  const capped = ms > cap;
  return { days: Math.floor((Math.min(ms, cap) * OFFLINE_SPEED) / MS_PER_DAY), capped };
}

export interface OfflineReport {
  days: number;
  capped: boolean;
  entries: LogEntry[];
}

export function applyOffline(state: GameState, ms: number): { state: GameState; report: OfflineReport | null } {
  const { days, capped } = offlineDays(ms);
  if (days < 1 || state.tribulation?.live || state.patriarch.trib || state.battle || state.reckonings?.length) return { state, report: null };
  const next = advanceDays(state, days, { offline: true });
  return { state: next, report: { days, capped, entries: next.log.filter((e) => e.day > state.day) } };
}
