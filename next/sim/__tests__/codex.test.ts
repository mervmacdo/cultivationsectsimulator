import { describe, expect, it } from 'vitest';
import { MARKET_POOL, advanceDays, ingredientsOf, newGame, sourcesOf } from '..';

// Why: Merv ordered pills but couldn't tell why none existed at tribulation time, or where ingredients come from.
describe('where things come from', () => {
  it('a pill whose recipe is unknown says so and says where to find the recipe', () => {
    const s = newGame(70);
    const src = sourcesOf(s, 'foundationPill');
    expect(src.some((x) => x.action?.kind === 'craft' && !x.ready)).toBe(true);
    expect(sourcesOf(s, 'foundationRecipe').length).toBeGreaterThan(0);
  });

  it('the Foundation Pill recipe can turn up at the market, not only in realms and auctions', () => {
    expect(MARKET_POOL).toContain('foundationRecipe');
  });

  it('an ingredient points to the hunting ground that drops it', () => {
    const s = newGame(71);
    expect(sourcesOf(s, 'wolfFang').some((x) => x.action?.kind === 'hunt' && x.action.ground === 'wolfRidge')).toBe(true);
  });

  it('ingredients list what the sect has against what one batch needs', () => {
    const s = newGame(72);
    const g = ingredientsOf(s, 'foundationPill');
    expect(g.find((x) => x.id === 'herb')).toEqual({ id: 'herb', need: 10, have: 20 });
  });

  it("disciples can't buy the sect's last tribulation pill from the hall", () => {
    const run = (stock: number) => {
      let s = newGame(73);
      s.items.thunderWardPill = stock;
      s.policies.hall.thunderWardPill = 1;
      for (const d of s.disciples) { d.contribution = 99999; d.purse = 99999; d.layer = 9; d.qi = 1e6; d.btChecked = 'qi9'; d.traits = []; }
      s = advanceDays(s, 3);
      return s.items.thunderWardPill;
    };
    expect(run(3)).toBe(1); // they buy all but the last
    expect(run(1)).toBe(1);
  });
});
