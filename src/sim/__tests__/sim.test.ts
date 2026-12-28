import { describe, expect, it } from 'vitest';
import {
  advanceDay, advanceDays, applyOffline, attemptBreakthrough, breakthroughChance, migrate, newGame, offlineDays,
  chooseEvent, parseSave, recruit, sendExpedition, setDuty, setOrders, serialize, startBuilding, MS_PER_DAY, OFFLINE_CAP_HOURS, OFFLINE_SPEED, SAVE_VERSION,
  type GameState,
} from '..';
import { botDaysToFirstAttempt } from './bot';

function ok(r: { ok: boolean; state?: GameState; error?: string }): GameState {
  if (!r.ok) throw new Error(r.error);
  return r.state!;
}

describe('determinism and saves', () => {
  it('same seed gives the same playthrough', () => {
    expect(advanceDays(newGame(42), 200)).toEqual(advanceDays(newGame(42), 200));
  });

  // Why: the RNG lives in the save, so save-scumming a bad breakthrough by reloading must not reroll it.
  it('a reloaded save replays the exact same future', () => {
    const s = advanceDays(newGame(7), 50);
    const reloaded = parseSave(serialize(s, 1)).state;
    expect(advanceDays(reloaded, 100)).toEqual(advanceDays(s, 100));
  });

  it('advanceDay never mutates its input', () => {
    const s = newGame(1);
    const snapshot = structuredClone(s);
    advanceDay(s);
    expect(s).toEqual(snapshot);
  });

  // Why: long playthroughs must survive game updates; each version bump ships a migration.
  it('runs migrations in order up to the current version', () => {
    const migrations = {
      1: (save: any) => ({ ...save, version: 2, state: { ...save.state, a: 1 } }),
      2: (save: any) => ({ ...save, version: 3, state: { ...save.state, b: save.state.a + 1 } }),
    };
    const v1 = { ...JSON.parse(serialize(newGame(3), 1)), version: 1 };
    const out = migrate(v1, migrations, 3) as any;
    expect(out.version).toBe(3);
    expect(out.state.b).toBe(2);
  });

  // Why: playthroughs saved before paths existed must still load, and keep the same path on every load.
  it('upgrades a v1 save (no paths) to v2 with stable paths', () => {
    const v2 = JSON.parse(serialize(newGame(8), 1));
    const v1 = { ...v2, version: 1, state: { ...v2.state, disciples: v2.state.disciples.map(({ path, ...d }: any) => d) } };
    const a = migrate(structuredClone(v1));
    const b = migrate(structuredClone(v1));
    expect(a.version).toBe(SAVE_VERSION);
    expect(a.state.disciples.every((d) => typeof d.path === 'string')).toBe(true);
    expect(a.state.disciples.map((d) => d.path)).toEqual(b.state.disciples.map((d) => d.path));
  });

  it('rejects saves from a newer version and junk files', () => {
    expect(() => migrate({ version: SAVE_VERSION + 1, state: {} })).toThrow(/newer/);
    expect(() => parseSave('not json')).toThrow();
    expect(() => parseSave('{"version":1}')).toThrow(/damaged/);
  });
});

describe('cultivation', () => {
  it('layers advance on their own and stop at the realm gate', () => {
    let s = newGame(5);
    s.resources.stones = 100000; // keep upkeep paid so nobody deserts
    s = advanceDays(s, 2000);
    const peaked = s.disciples.filter((d) => d.realm === 'qi' && d.layer === 9);
    expect(peaked.length).toBeGreaterThan(0);
    for (const d of peaked) expect(d.qi).toBeLessThanOrEqual(900);
  });

  it('breakthrough chance follows the doc formula and caps at 95%', () => {
    const d = newGame(1).disciples[0];
    expect(breakthroughChance({ ...d, comprehension: 5 }, false)).toBeCloseTo(0.4);
    expect(breakthroughChance({ ...d, comprehension: 8 }, true)).toBeCloseTo(0.64);
    expect(breakthroughChance({ ...d, comprehension: 10 }, true)).toBeLessThanOrEqual(0.95);
  });

  it('a breakthrough either promotes the disciple or injures them', () => {
    let s = newGame(9);
    const d = s.disciples[0];
    d.layer = 9;
    d.qi = 900;
    s = ok(attemptBreakthrough(s, d.id, false));
    const after = s.disciples[0];
    expect(after.realm === 'foundation' || after.injuryDays > 0).toBe(true);
  });
});

describe('expeditions', () => {
  it('a strong party triumphs at Misty Woods and brings back loot', () => {
    let s = newGame(11);
    for (const d of s.disciples) d.layer = 9;
    const before = s.resources.stones;
    s = ok(sendExpedition(s, 'mistyWoods', s.disciples.map((d) => d.id)));
    s = advanceDays(s, 3);
    expect(s.log.some((e) => e.text.startsWith('Triumph'))).toBe(true);
    expect(s.resources.stones).toBeGreaterThan(before - 10);
  });

  // Why: the agreed offline rule is that being away can hurt disciples but never kill them.
  it('offline catch-up never kills anyone, even on hopeless expeditions', () => {
    for (let seed = 1; seed <= 30; seed++) {
      let s = newGame(seed);
      s = ok(sendExpedition(s, 'beastRidge', s.disciples.map((d) => d.id)));
      s = advanceDays(s, 10, { offline: true });
      expect(s.disciples).toHaveLength(3);
    }
  });

  it('hopeless expeditions can kill when playing live (permadeath)', () => {
    let deaths = 0;
    for (let seed = 1; seed <= 30; seed++) {
      let s = newGame(seed);
      s = ok(sendExpedition(s, 'beastRidge', s.disciples.map((d) => d.id)));
      s = advanceDays(s, 8);
      deaths += 3 - s.disciples.length;
    }
    expect(deaths).toBeGreaterThan(0);
  });

  it('a disciple cannot join two expeditions', () => {
    let s = newGame(2);
    const id = s.disciples[0].id;
    s = ok(sendExpedition(s, 'mistyWoods', [id]));
    expect(sendExpedition(s, 'mistyWoods', [id]).ok).toBe(false);
  });
});

describe('economy actions', () => {
  it('recruiting costs stones and respects capacity', () => {
    let s = newGame(4);
    s.candidates = [...s.candidates, ...s.candidates.map((c) => ({ ...c, id: c.id + 'x' })), ...s.candidates.map((c) => ({ ...c, id: c.id + 'y' }))];
    const start = s.resources.stones;
    s = ok(recruit(s, s.candidates[0].id));
    expect(s.resources.stones).toBe(start - 30);
    s = ok(recruit(s, s.candidates[0].id));
    expect(s.disciples).toHaveLength(5);
    if (s.candidates.length) expect(recruit(s, s.candidates[0].id).ok).toBe(false);
  });

  it('buildings take days and doubling costs', () => {
    let s = newGame(1);
    s = ok(startBuilding(s, 'herbGarden')); // level 1 -> 2 costs 60 * 2
    expect(s.resources.stones).toBe(200 - 120);
    expect(startBuilding(s, 'alchemyRoom').ok).toBe(false); // one at a time
    s = advanceDays(s, 6);
    expect(s.buildings.herbGarden).toBe(2);
  });
});

describe('offline progress', () => {
  it('caps at the configured hours', () => {
    const cap = (OFFLINE_CAP_HOURS * 3600 * 1000 * OFFLINE_SPEED) / MS_PER_DAY;
    expect(offlineDays((MS_PER_DAY * 10) / OFFLINE_SPEED)).toEqual({ days: 10, capped: false });
    expect(offlineDays(1e12)).toEqual({ days: cap, capped: true });
  });

  it('reports what happened while away', () => {
    const { state, report } = applyOffline(newGame(3), (MS_PER_DAY * 30) / OFFLINE_SPEED);
    expect(state.day).toBe(30);
    expect(report!.days).toBe(30);
    expect(report!.events.length).toBeGreaterThan(0);
    expect(report!.resources.herbs).toBe(60);
    expect(report!.resources.stones).toBe(0); // upkeep waived while away
  });
});

// Why: the slice's "done when" says a new player should reach their first Foundation attempt
// in 30-45 minutes (360-540 days). A greedy bot is faster than a new player, so it should
// land somewhat under that window; this guards against accidental pacing regressions.
describe('pacing', () => {
  it('a greedy bot reaches the first Foundation attempt in roughly 15-35 minutes', () => {
    for (const seed of [1, 2, 3]) {
      const { days } = botDaysToFirstAttempt(seed);
      const minutes = (days * MS_PER_DAY) / 60000;
      expect(minutes).toBeGreaterThan(15);
      expect(minutes).toBeLessThan(35);
    }
  });
});

describe('events, orders and rivals', () => {
  // Why: older players' saves must keep working when the world grows.
  it('upgrades a v2 save to v3 with rivals, orders and starting sites', () => {
    const v3 = JSON.parse(serialize(newGame(5), 1));
    const { tier, rivals, orders, events, discovered, ...rest } = v3.state;
    const out = migrate({ ...v3, version: 2, state: rest });
    expect(out.version).toBe(SAVE_VERSION);
    expect(out.state.rivals).toHaveLength(3);
    expect(out.state.orders.qiPillStock).toBe(0);
    expect(out.state.discovered).toEqual(['mistyWoods', 'abandonedMine', 'beastRidge']);
  });

  // Why: nobody is there to choose while offline, so events must resolve cautiously, never pile up.
  it('offline play never leaves events waiting', () => {
    const before = { ...advanceDays(newGame(11), 30), events: [] };
    const s = applyOffline(before, offlineDays(OFFLINE_CAP_HOURS * 3600_000).days).state;
    expect(s.events).toEqual([]);
  });

  it('live events wait for a choice, then expire into their fallback', () => {
    let s = newGame(3);
    let found = false;
    for (let i = 0; i < 400 && !found; i++) {
      s = advanceDay(s);
      found = s.events.length > 0;
    }
    expect(found).toBe(true);
    const e = s.events[0];
    const later = advanceDays(s, 25);
    expect(later.events.find((x) => x.id === e.id)).toBeUndefined();
  });

  it('a choice resolves the event and refuses what you cannot afford', () => {
    let s = newGame(3);
    s.events = [{ id: 'v1', kind: 'merchant', day: 0, expires: 20 }];
    s.resources.stones = 10;
    expect(chooseEvent(s, 'v1', 0).ok).toBe(false);
    s.resources.stones = 200;
    s = ok(chooseEvent(s, 'v1', 0));
    expect(s.pills.foundation).toBe(1);
    expect(s.events).toEqual([]);
  });

  // Why: the point of standing orders is that the sect runs itself while you're away.
  it('pill orders keep the stock topped up from herbs', () => {
    let s = newGame(4);
    s.buildings.alchemyRoom = 1;
    s.resources.herbs = 100;
    s = ok(setOrders(s, { qiPillStock: 3 }));
    s = advanceDay(s);
    expect(s.pills.qiGathering).toBeGreaterThanOrEqual(3);
  });

  it('new sites appear as renown grows; undiscovered ones cannot be visited', () => {
    let s = newGame(4);
    const id = s.disciples[0].id;
    expect(sendExpedition(s, 'ghostBamboo', [id]).ok).toBe(false);
    s.renown = 35;
    s = advanceDay(s);
    expect(s.discovered).toContain('ghostBamboo');
    expect(sendExpedition(s, 'ghostBamboo', [id]).ok).toBe(true);
  });

  it('rivals grow stronger over time', () => {
    const s = newGame(2);
    const later = advanceDays(s, 100);
    for (const r of later.rivals) expect(r.strength).toBeGreaterThan(s.rivals.find((x) => x.id === r.id)!.strength);
  });
});

describe('duties and allowance', () => {
  // Why: Merv's current save must keep working; everyone starts on plain cultivation.
  it('upgrades a v3 save with everyone cultivating and no stipend', () => {
    const cur = JSON.parse(serialize(newGame(6), 1));
    const strip = ({ duty, mastery, craft, purse, ambition, ...d }: any) => d;
    const { talismans, ...res } = cur.state.resources;
    const { stipend, hall, ...orders } = cur.state.orders;
    const v3 = { ...cur, version: 3, state: { ...cur.state, disciples: cur.state.disciples.map(strip), resources: res, orders } };
    const out = migrate(v3);
    expect(out.state.disciples.every((d) => d.duty === 'cultivate' && d.mastery === 0)).toBe(true);
    expect(out.state.resources.talismans).toBe(0);
    expect(out.state.orders.stipend).toEqual({ outer: 0, inner: 0, core: 0 });
    expect(out.state.disciples.every((d) => d.purse === 0 && d.ambition === null)).toBe(true);
  });

  // Why: the patriarch assigns jobs once; disciples must keep doing them without more taps.
  it('disciples produce from their duty every day on their own', () => {
    let s = newGame(9);
    const [a, b, c] = s.disciples;
    s = ok(setDuty(s, a.id, 'herbs'));
    s = ok(setDuty(s, b.id, 'talismans'));
    s = ok(setDuty(s, c.id, 'training'));
    s.events = [];
    const herbs0 = s.resources.herbs;
    const later = advanceDays(s, 12);
    const find = (id: string) => later.disciples.find((d) => d.id === id);
    if (find(a.id)?.injuryDays === 0) expect(later.resources.herbs).toBeGreaterThan(herbs0);
    expect(later.resources.talismans).toBeGreaterThanOrEqual(2);
    expect(find(c.id)!.mastery).toBeGreaterThan(0);
  });

  it('pill making needs an Alchemy Room', () => {
    const s = newGame(9);
    expect(setDuty(s, s.disciples[0].id, 'alchemy').ok).toBe(false);
  });

  it('a pill maker brews from herbs every few days', () => {
    let s = newGame(9);
    s.buildings.alchemyRoom = 1;
    s.resources.herbs = 50;
    s.disciples[0].injuryDays = 0;
    s = ok(setDuty(s, s.disciples[0].id, 'alchemy'));
    s.events = [];
    const later = advanceDays(s, 9);
    expect(later.pills.qiGathering).toBeGreaterThanOrEqual(2);
  });

  // Why: Merv's model is base cultivation for everyone, sped up by a monthly stipend the disciples spend themselves.
  it('a monthly stipend fills purses and speeds cultivation', () => {
    const base = newGame(10);
    const paid = ok(setOrders(base, { stipend: { outer: 20, inner: 20, core: 20 } }));
    const a = advanceDays(base, 5), b = advanceDays(paid, 5);
    const qi = (x: GameState) => x.disciples.reduce((n, d) => n + d.qi + d.layer * 1000, 0);
    expect(qi(b)).toBeGreaterThan(qi(a));
    expect(b.disciples.every((d) => d.purse > 0)).toBe(true);
    expect(b.resources.stones).toBeLessThan(a.resources.stones);
  });

  it('a v4 save with a daily allowance becomes a matching monthly stipend', () => {
    const cur = JSON.parse(serialize(newGame(6), 1));
    const { stipend, hall, ...orders } = cur.state.orders;
    const v4 = { ...cur, version: 4, state: { ...cur.state, orders: { ...orders, allowance: 2 } } };
    expect(migrate(v4).state.orders.stipend.outer).toBe(20);
  });

  // Why: disciples should look after themselves instead of being hand-fed.
  it('disciples buy pills and claim treasures with their own contribution', () => {
    let s = newGame(12);
    s.pills.qiGathering = 5;
    s.treasures = [{ id: 't1', name: 'Jade Sword', power: 10, value: 30 }];
    for (const d of s.disciples) { d.contribution = 50; d.injuryDays = 0; }
    s = advanceDay(s);
    expect(s.pills.qiGathering).toBeLessThan(5);
    expect(s.disciples.some((d) => d.treasureId === 't1')).toBe(true);
  });

  it('a disciple at the peak asks to break through instead of waiting silently', () => {
    let s = newGame(13);
    const d = s.disciples[0];
    d.layer = 9; d.qi = 1e6; d.injuryDays = 0;
    s.events = [];
    s = advanceDay(s);
    expect(s.events.some((e) => e.kind === 'breakthrough' && e.a === d.id)).toBe(true);
  });

  it('guardians refuse to leave the sect', () => {
    let s = newGame(14);
    s = ok(setDuty(s, s.disciples[0].id, 'guardian'));
    expect(sendExpedition(s, 'mistyWoods', [s.disciples[0].id]).ok).toBe(false);
  });
});
