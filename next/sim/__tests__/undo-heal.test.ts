import { describe, expect, it } from 'vitest';
import { advanceDays, build, buildRefund, cancelBuild, givePill, newGame, stonesValue, type ActionResult, type GameState } from '..';

const ok = (r: ActionResult): GameState => {
  if (!r.ok) throw new Error(r.error);
  return r.state;
};

// Why: a wrong tap on a costly building used to lock the builders for weeks with no way back.
describe('stopping the builders', () => {
  const rich = () => { const s = newGame(3); s.stones.low = 5000; return s; };
  it('gives everything back at once, and leaves the building as it was', () => {
    const s = rich();
    const t = ok(cancelBuild(ok(build(s, 'hall'))));
    expect(stonesValue(t)).toBe(stonesValue(s));
    expect(t.buildings.hall).toBe(s.buildings.hall);
    expect(ok(build(t, 'dorms')).construction?.building).toBe('dorms');
  });
  it('keeps the share already built, so stopping late is never free', () => {
    const begun = ok(build(rich(), 'hall'));
    const full = buildRefund(begun);
    const later = advanceDays(begun, 3);
    expect(buildRefund(later)).toBe(Math.floor((full * later.construction!.daysLeft) / later.construction!.total));
    expect(buildRefund(later)).toBeLessThan(full);
    expect(stonesValue(ok(cancelBuild(later))) - stonesValue(later)).toBe(buildRefund(later));
  });
  it('does not rebuild a ruin for free', () => {
    const s = rich();
    s.buildings.alchemy = 0;
    s.lost = ['alchemy'];
    const t = ok(cancelBuild(ok(build(s, 'alchemy'))));
    expect(t.lost).toEqual(['alchemy']);
    expect(t.buildings.alchemy).toBe(0);
  });
  it('refuses when nothing is being built', () => expect(cancelBuild(rich()).ok).toBe(false));
});

// Why: the player saw wounded disciples and pills in the stores, and no way to bring them together.
describe('healing pills', () => {
  const hurt = (pills: number, points: number) => {
    const s = newGame(3);
    Object.assign(s.items, { healPill: pills, serpentElixir: 1 });
    Object.assign(s.disciples[0], { injuryDays: 20, contribution: points, purse: 0 });
    return s;
  };
  const id = (s: GameState) => s.disciples[0].id;
  it('given by hand halve the wound and use one pill; the elixir ends it', () => {
    const s = hurt(2, 0);
    const t = ok(givePill(s, id(s), 'healPill'));
    expect(t.disciples[0].injuryDays).toBe(10);
    expect(t.items.healPill).toBe(1);
    expect(ok(givePill(s, id(s), 'serpentElixir')).disciples[0].injuryDays).toBe(0);
  });
  it('are not wasted on the healthy or on those far away', () => {
    const s = hurt(2, 0);
    expect(givePill(s, s.disciples[1].id, 'healPill').ok).toBe(false);
    s.disciples[0].partyId = 'p1';
    expect(givePill(s, id(s), 'healPill').ok).toBe(false);
  });
  it('are bought by the wounded themselves when they can pay, and it shows', () => {
    const paid = advanceDays(hurt(2, 50), 1);
    expect(paid.disciples[0].injuryDays).toBeLessThan(12);
    expect(paid.disciples[0].fx?.join()).toContain('pill');
    expect(advanceDays(hurt(2, 0), 1).disciples[0].injuryDays).toBeGreaterThan(17);
  });
});
