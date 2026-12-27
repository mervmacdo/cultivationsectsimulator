import { describe, expect, it } from 'vitest';
import { advanceDays, beginTrial, build, newGame, parseSave, rankGoals, serialize, setHuntGround, trialFor, trialOdds, type GameState } from '..';

function ok(r: { ok: boolean; state?: GameState; error?: string }): GameState {
  if (!r.ok) throw new Error(r.error);
  return r.state!;
}

// Why: Merv wants the sect to grow slowly, one stage at a time, with each stage earned and visibly changing the sect.
describe('sect ranks', () => {
  it('a new sect must earn its workshops and farther hunting grounds', () => {
    const s = newGame(50);
    s.stones.low = 5000;
    expect(build(s, 'forge').ok).toBe(false);
    expect(setHuntGround({ ...s, renown: 500 }, 'wolfRidge').ok).toBe(false);
    expect(build(s, 'wall').ok).toBe(true);
  });

  it('the trial cannot start until every goal is met', () => {
    const s = newGame(51);
    expect(rankGoals(s).some((g) => !g.done)).toBe(true);
    expect(beginTrial(s).ok).toBe(false);
  });

  it('passing the trial raises the rank and opens new buildings', () => {
    const s = newGame(52);
    s.sectRank = 1;
    s.stones.low = 5000;
    expect(build(s, 'forge').ok).toBe(true);
    expect(build(s, 'library').ok).toBe(false);
    // Force a sure pass: every goal met by hand, judged after the trial days.
    let t = ok({ ok: true, state: { ...structuredClone(s), trial: { ends: s.day + 1 } } });
    t.disciples[0].post = 'smith';
    t.disciples[0].craftSkill = 50;
    t = advanceDays(t, 2);
    // 95% odds with mastery 50; this seed passes.
    expect(t.sectRank).toBe(2);
    expect(t.news?.some((n) => n.text.includes('Established Sect'))).toBe(true);
    expect(build(t, 'library').ok).toBe(true);
  });

  it('odds are shown before the trial and rise with the score', () => {
    const s = newGame(53);
    const t = trialFor(s)!;
    expect(trialOdds({ ...t, score: t.need })).toBeCloseTo(0.75);
    expect(trialOdds({ ...t, score: t.need / 2 })).toBeLessThan(0.75);
  });

  it('an old save keeps everything it has built', () => {
    const s = newGame(54);
    s.buildings.forge = 2;
    s.buildings.library = 1;
    s.buildings.hall = 4;
    const raw = JSON.parse(serialize(s, 1));
    raw.version = 7;
    delete raw.state.sectRank;
    const loaded = parseSave(JSON.stringify(raw)).state;
    expect(loaded.sectRank).toBe(2);
  });
});
