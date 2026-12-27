import { describe, expect, it } from 'vitest';
import { advanceDays, mapTier, newGame, setHuntGround, setPost, stonesValue, type GameState } from '..';

function ok(r: { ok: boolean; state?: GameState; error?: string }): GameState {
  if (!r.ok) throw new Error(r.error);
  return r.state!;
}

describe('the region map', () => {
  it('far hunting grounds need renown first', () => {
    const s = newGame(31);
    s.sectRank = 3;
    expect(setHuntGround(s, 'boneCanyon').ok).toBe(false);
    s.renown = 500;
    expect(ok(setHuntGround(s, 'boneCanyon')).policies.huntGround).toBe('boneCanyon');
  });

  // Why: choosing a harder ground should be a real risk-for-reward decision.
  it('a richer ground earns more than the Demon Woods', () => {
    const run = (ground: string) => [32, 33, 34, 35].reduce((sum, seed) => {
      let s = newGame(seed);
      s.renown = 500;
      s.sectRank = 3;
      s = ok(setPost(s, s.disciples[0].id, 'hunter'));
      s = ok(setHuntGround(s, ground));
      const before = stonesValue(s);
      s.policies.stipend = { outer: 0, inner: 0, core: 0, elder: 0 };
      s = advanceDays(s, 120);
      return sum + stonesValue(s) - before + s.disciples[0].purse; // the hunter keeps 40%
    }, 0);
    expect(run('serpentMarsh')).toBeGreaterThan(run('demonWoods'));
  });

  it('the map widens as the sect grows', () => {
    const s = newGame(33);
    expect(mapTier(s)).toBe(0);
    s.buildings.hall = 3;
    s.renown = 400;
    expect(mapTier(s)).toBe(1);
  });
});
