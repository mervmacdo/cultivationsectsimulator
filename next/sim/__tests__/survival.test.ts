import { describe, expect, it } from 'vitest';
import { advanceDays, chooseEvent, eldersCommand, escapeSect, dailyQi, defence, newGame, type GameState } from '..';
import { shareTreasures } from '../spoils';
import { takeItem } from '../state';

function ok(r: { ok: boolean; state?: GameState; error?: string }): GameState {
  if (!r.ok) throw new Error(r.error);
  return r.state!;
}
const levels = (s: GameState) => Object.values(s.buildings).reduce((a, b) => a + b, 0);

// Why: Merv wants the sect to be able to go bankrupt or be destroyed, so managing it matters.
describe('the sect can fall', () => {
  it('two months of unpaid upkeep ruin a building', () => {
    let s = newGame(1);
    s.buildings.wall = 2;
    s.stones = { low: 0, mid: 0, high: 0 };
    s.policies.stipend = { outer: 0, inner: 0, core: 0, elder: 0 };
    for (const d of s.disciples) d.post = 'none';
    const before = levels(s);
    s = advanceDays(s, 62);
    expect(s.debt).toBeGreaterThanOrEqual(2);
    expect(levels(s)).toBeLessThan(before);
  });

  it('a lost raid wrecks a building and empties the treasury', () => {
    let s = newGame(2);
    s.buildings.wall = 2;
    s.stones.low = 1000;
    s.rivals[0].strength = 5000;
    s.events.push({ id: 'v1', kind: 'raid', day: s.day, expires: s.day + 5, ref: s.rivals[0].id });
    const before = levels(s);
    s = ok(eldersCommand(ok(chooseEvent(s, 'v1', 0))));
    expect(levels(s)).toBeLessThan(before);
    expect(s.stones.low).toBeLessThan(1000);
  });

  it('a demon beast tide comes, and overruns a weak sect', () => {
    let s = newGame(3);
    s = advanceDays(s, 1);
    const tide = s.calendar.find((c) => c.kind === 'tide');
    expect(tide).toBeTruthy();
    s.buildings.wall = 3;
    for (const d of s.disciples) d.injuryDays = 999; // nobody can fight
    s = advanceDays(s, tide!.opens - s.day);
    expect(s.log.some((l) => /overruns|sweeps over/.test(l.text))).toBe(true);
    expect(s.buildings.wall + s.buildings.garden + s.buildings.hall).toBeLessThan(5);
  });
});

// Why: Merv wants treasures and discoveries that clearly raise the sect's power.
describe('sect treasures', () => {
  it('a formation disk raises defence and a spirit vein speeds everyone up', () => {
    const s = newGame(4);
    const d = s.disciples[0];
    const def = defence(s);
    const qi = dailyQi(s, d);
    s.items.formationDisk = 1;
    s.items.spiritVein = 1;
    expect(defence(s)).toBeCloseTo(def + 60, 5);
    expect(dailyQi(s, d)).toBeCloseTo(qi * 1.1, 5);
  });

  it('a disciple never keeps a sect treasure as their share', () => {
    const s = newGame(5);
    const d = s.disciples[0];
    d.share = 5;
    shareTreasures(s, [d], ['beastEgg']);
    expect(s.items.beastEgg).toBe(1);
  });
});

it('taking a missing item never breaks the item count', () => {
  const s = newGame(6);
  delete s.items.talismanCharge;
  takeItem(s, 'talismanCharge', 0);
  expect(s.items.talismanCharge).toBe(0);
});

// Why: Merv reached Foundation without trying. Even a heavenly root needs months in seclusion.
it('even a heavenly root needs over four months to reach the peak of Qi Condensation', () => {
  let s = newGame(7);
  const d = s.disciples[0];
  Object.assign(d, { root: 'heavenly', elements: ['fire'], traits: [], layer: 1, qi: 0, post: 'none' });
  s.truceUntil = 999; // no bandits: this is about how fast they grow, not whether they live
  s = advanceDays(s, 120);
  expect(s.disciples.find((x) => x.id === d.id)!.layer).toBeLessThan(9);
});

// Why: Merv chose that a fallen sect rebuilds on the same save instead of ending the game.
describe('a fallen sect rebuilds', () => {
  it('a crushing raid sacks the sect, but survivors and knowledge remain and time goes on', () => {
    let s = newGame(20);
    s.day = 400; // past the first year's grace
    s.buildings.wall = 4;
    s.buildings.hall = 3;
    for (const d of s.disciples) d.loyalty = 90;
    s.rivals[0].strength = 1e6;
    s.events.push({ id: 'v1', kind: 'raid', day: s.day, expires: s.day + 5, ref: s.rivals[0].id });
    const n = s.disciples.length;
    s = ok(eldersCommand(ok(chooseEvent(s, 'v1', 0))));
    expect(s.battle?.done).toBe('fallen');
    s = ok(escapeSect(s, s.disciples.map((d) => d.id)));
    expect(s.falls).toBe(1);
    expect(s.buildings.wall).toBe(2);
    expect(s.buildings.hall).toBe(1);
    expect(s.disciples.length).toBe(n);
    expect(s.items.qiPillRecipe).toBe(1);
    expect(s.events.some((e) => e.kind === 'fallen')).toBe(true);
    expect(advanceDays(s, 30).day).toBe(s.day + 30);
  });

  it('four months of unpaid upkeep bankrupt the sect', () => {
    let s = newGame(21);
    s.stones = { low: 0, mid: 0, high: 0 };
    for (const d of s.disciples) { d.post = 'none'; d.loyalty = 100; }
    s = advanceDays(s, 125);
    expect(s.falls).toBeGreaterThanOrEqual(1);
    expect(s.log.some((l) => /bankrupt/.test(l.text))).toBe(true);
  });

  it('when every disciple is gone, new ones come to rebuild', () => {
    let s = newGame(22);
    s.disciples = [];
    s = advanceDays(s, 1);
    expect(s.falls).toBe(1);
    expect(s.disciples.length).toBeGreaterThan(0);
  });
});
