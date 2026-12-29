import { describe, expect, it } from 'vitest';
import { advanceDays, chooseEvent, eldersCommand, newGame, orderOne, power, setHuntGround, setPost, type GameState } from '..';
import { receive, takePill } from '../spoils';

function ok(r: { ok: boolean; state?: GameState; error?: string }): GameState {
  if (!r.ok) throw new Error(r.error);
  return r.state!;
}

// Why: Merv wants crafting fed by what disciples bring home: new ingredients mean new pills and artifacts.
describe('crafting fed from outside', () => {
  it('hunters bring home the ingredient of their hunting ground', () => {
    let s = newGame(40);
    s.renown = 100;
    s.sectRank = 1;
    s = ok(setPost(s, s.disciples[0].id, 'hunter'));
    s = ok(setPost(s, s.disciples[1].id, 'hunter'));
    s = ok(setHuntGround(s, 'wolfRidge'));
    s = advanceDays(s, 90);
    expect(s.items.wolfFang ?? 0).toBeGreaterThan(0);
  });

  it("a disciple sells ingredients from their own share to the sect's institute", () => {
    const s = newGame(41);
    const d = s.disciples[0];
    d.purse = 0;
    const low = s.stones.low;
    receive(s, d, 'wolfFang');
    expect(s.items.wolfFang).toBe(1);
    expect(d.purse).toBe(12);
    expect(s.stones.low).toBe(low - 12);
  });

  it('an alchemist works out a new recipe once its ingredients are in the stores', () => {
    let s = newGame(42);
    s.buildings.alchemy = 1;
    s.items.spiritMushroom = 40;
    s.items.herb = 200;
    s.stones.low = 100000;
    s.truceUntil = 999; // no bandits carrying the stores off meanwhile
    s = ok(setPost(s, s.disciples[0].id, 'alchemist'));
    s = advanceDays(s, 300);
    expect(s.items.mushroomRecipe).toBe(1);
  });

  it('a marrow pill makes the body stronger for good; wolf blood makes them hit harder for a while', () => {
    const s = newGame(43);
    const d = s.disciples[0];
    d.constitution = 5;
    takePill(d, 'marrowPill');
    expect(d.constitution).toBe(6);
    const p = power(s, d);
    d.boosts = { wolfBlood: 15 };
    expect(power(s, d)).toBeCloseTo(p * 1.25, 5);
  });
});

// Why: Merv wants scrolls and talismans to work like pills: ingredients from outside, new kinds as they arrive.
describe('talismans and scrolls', () => {
  it('a talisman master inks talismans from herbs and works out thunder talismans from fangs and cores', () => {
    // Working out a pattern is luck (about 9 in 10 within 300 days), so look at several masters.
    let found = 0;
    for (let seed = 440; seed < 450; seed++) {
      let s = newGame(seed);
      s.buildings.talismanRoom = 1;
      s.items.herb = 100;
      s.items.wolfFang = 30;
      s.items.demonCore = 30;
      s.stones.low = 100000;
      s.truceUntil = 9999; // no raids or tides, to watch the craft alone
      s = ok(setPost(s, s.disciples[0].id, 'talisman'));
      s = advanceDays(s, 220);
      expect(s.disciples.some((d) => d.made?.talismanCharge)).toBe(true);
      if (s.items.thunderPattern) s = advanceDays(ok(orderOne(s, 'thunderPattern')), 40); // a new pattern waits for the order
      if (s.disciples.some((d) => d.made?.thunderTalisman)) found++;
    }
    expect(found).toBeGreaterThanOrEqual(6);
  });

  it('thunder talismans are thrown in a raid and used up', () => {
    let s = newGame(45);
    s.items.thunderTalisman = 6;
    s.events.push({ id: 'v1', kind: 'raid', day: s.day, expires: s.day + 5, ref: s.rivals[0].id });
    s = ok(eldersCommand(ok(chooseEvent(s, 'v1', 0))));
    expect(s.items.thunderTalisman).toBe(2);
  });
});
