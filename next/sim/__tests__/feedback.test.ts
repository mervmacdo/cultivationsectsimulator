import { describe, expect, it } from 'vitest';
import { advanceDays, newGame, postForecast, setPost, type GameState } from '..';
import { describe as describeResult } from '../../ui/feedback';

function ok(r: { ok: boolean; state?: GameState; error?: string }): GameState {
  if (!r.ok) throw new Error(r.error);
  return r.state!;
}

// Why: Merv clicked orders and saw nothing happen. Every order must show what it will do, show itself
// starting, and report what it produced, in numbers that match what the sim actually does.
describe('orders show their effect', () => {
  it('a new order is announced above the disciple and starts a fresh tally', () => {
    const s0 = newGame(7);
    const id = s0.disciples[0].id;
    const s = ok(setPost(ok(setPost(s0, id, 'none')), id, 'gardener'));
    const d = s.disciples.find((x) => x.id === id)!;
    expect(d.postDay).toBe(s.day);
    expect(d.made).toEqual({});
    expect(d.fx?.[0]).toContain('Herb gardener');
  });

  it("the gardener forecast is close to what they actually grow", () => {
    let s = newGame(8);
    const d = s.disciples[0];
    s = ok(setPost(ok(setPost(s, d.id, 'none')), d.id, 'gardener'));
    const forecast = postForecast(s, s.disciples[0], 'gardener');
    const perMonth = Number(forecast.short.replace(/[^\d.]/g, ''));
    s = advanceDays(s, 90);
    const grown = (s.disciples.find((x) => x.id === d.id)!.made?.herb ?? 0) / 3;
    expect(grown).toBeGreaterThan(perMonth * 0.6);
    expect(grown).toBeLessThan(perMonth * 1.4);
  });

  it('the result of an order names who, and the order before and after', () => {
    const a = newGame(9);
    a.disciples[0].post = 'none';
    const b = ok(setPost(a, a.disciples[0].id, 'hunter'));
    const r = describeResult(a, b);
    expect(r.who).toBe(a.disciples[0].id);
    expect(r.title).toContain(a.disciples[0].name);
    expect(r.lines.join(' ')).toContain('→');
  });
});
