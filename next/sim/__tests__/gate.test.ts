import { describe, expect, it } from 'vitest';
import { advanceDays, newGame, recruit } from '..';
import { watchDays } from './watch';

// Why: Merv saw the same faces at the gate and thought nobody new ever came.
describe('hopefuls at the gate', () => {
  it('someone new comes about every ten days, and nobody waits for ever', () => {
    let s = newGame(5);
    const first = s.candidates.map((c) => c.id);
    s = watchDays(s, 10, true);
    expect(s.candidates.some((c) => !first.includes(c.id))).toBe(true);
    s = watchDays(s, 15, true);
    expect(s.candidates.some((c) => first.includes(c.id))).toBe(false);
    expect(s.candidates.length).toBeGreaterThan(0);
  });
  it('those already waiting in an older save get a day to leave too', () => {
    const s = newGame(5);
    s.day = 928;
    for (const c of s.candidates) delete c.leaves;
    const old = s.candidates.map((c) => c.id);
    expect(advanceDays(s, 25, { offline: true }).candidates.some((c) => old.includes(c.id))).toBe(false);
  });
  it('a recruit no longer has one foot out of the gate', () => {
    const s = advanceDays(newGame(5), 1);
    const r = recruit(s, s.candidates[0].id);
    expect(r.ok && r.state.disciples.at(-1)!.leaves).toBeUndefined();
  });
});
