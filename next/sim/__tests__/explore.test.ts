import { describe, expect, it } from 'vitest';
import { advanceDays, newGame, sendExplore, stonesValue, type GameState } from '..';

function ok(r: { ok: boolean; state?: GameState; error?: string }): GameState {
  if (!r.ok) throw new Error(r.error);
  return r.state!;
}

// Why: Merv wants to send chosen cultivators into unknown places and have them come back with treasure, or badly hurt.
describe('exploring', () => {
  it('a strong party comes back from an easy place with treasure and marks it explored', () => {
    let s = newGame(90);
    s.disciples[0].post = 'none'; // craftsmen don't go exploring
    s.disciples[0].realm = 'foundation';
    s.disciples[0].layer = 3;
    const before = stonesValue(s);
    const items = Object.values(s.items).reduce((a, b) => a + b, 0);
    s = ok(sendExplore(s, 'bambooValley', [s.disciples[0].id]));
    expect(s.disciples[0].partyId).not.toBeNull();
    s = advanceDays(s, 5);
    expect(s.explored).toContain('bambooValley');
    expect(s.disciples[0].partyId).toBeNull();
    const after = Object.values(s.items).reduce((a, b) => a + b, 0) + s.disciples[0].bag.length;
    expect(stonesValue(s) > before || after > items).toBe(true);
  });

  it('a weak party sent somewhere far too dangerous gets hurt or killed', () => {
    let hurt = 0;
    for (const seed of [91, 92, 93, 94, 95]) {
      let s = newGame(seed);
      s.renown = 500;
      s.buildings.alchemy = 0; // no healing pills waiting at home
      s.items.healPill = 0;
      for (const d of s.disciples) d.post = 'none';
      const ids = s.disciples.slice(0, 2).map((d) => d.id);
      s = ok(sendExplore(s, 'emberPeak', ids, 'treasure'));
      s = advanceDays(s, 20);
      hurt += ids.filter((id) => { const d = s.disciples.find((x) => x.id === id); return !d || d.injuryDays > 0; }).length;
    }
    expect(hurt).toBeGreaterThan(3);
  });

  it('far places need renown first', () => {
    const s = newGame(96);
    expect(sendExplore(s, 'immortalCave', [s.disciples[0].id]).ok).toBe(false);
  });
});
