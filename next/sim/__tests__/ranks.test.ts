import { describe, expect, it } from 'vitest';
import { advanceDays, buildDays, appointElder, chooseHeir, sendToJob, beginTrial, build, newGame, parseSave, rankGoals, serialize, setHuntGround, trialFor, trialOdds, type GameState } from '..';

function ok(r: { ok: boolean; state?: GameState; error?: string }): GameState {
  if (!r.ok) throw new Error(r.error);
  return r.state!;
}

// Why: Merv wants the sect to grow slowly, one stage at a time, with each stage earned and visibly changing the sect.
describe('sect ranks', () => {
  it('a new sect must earn its workshops and farther hunting grounds', () => {
    const s = newGame(50);
    s.stones.low = 5000;
    expect(build(s, 'talismanRoom').ok).toBe(false);
    expect(build(s, 'forge').ok).toBe(true); // brewing and forging are how a new sect prepares for its first events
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

// Why: the top ranks hand the sect to its strongest: elders who run the halls and an heir.
describe('hall elders and the heir', () => {
  const strong = (s: GameState) => {
    const d = s.disciples[0];
    d.realm = 'foundation';
    d.layer = 1;
    return d;
  };

  it('elders need Regional Power, a Foundation cultivator and a free seat', () => {
    const s = newGame(60);
    const d = strong(s);
    expect(appointElder(s, d.id, 'garden').ok).toBe(false);
    s.sectRank = 3;
    expect(appointElder(s, s.disciples[1].id, 'garden').ok).toBe(false);
    expect(ok(appointElder(s, d.id, 'garden')).disciples[0].hallElder).toBe('garden');
  });

  it('a garden with an elder grows more herbs', () => {
    const grow = (elder: boolean) => {
      let s = newGame(61);
      s.sectRank = 3;
      const d = strong(s);
      s.disciples[1].post = 'gardener';
      s.disciples[0].post = 'none';
      if (elder) s = ok(appointElder(s, d.id, 'garden'));
      const before = s.items.herb ?? 0;
      s = advanceDays(s, 60);
      return (s.items.herb ?? 0) - before;
    };
    expect(grow(true)).toBeGreaterThan(grow(false));
  });

  it('an elder stays home: they cannot join a party', () => {
    let s = newGame(62);
    s.sectRank = 3;
    const d = strong(s);
    s = ok(appointElder(s, d.id, 'garden'));
    s = advanceDays(s, 3);
    expect(s.jobs.length).toBeGreaterThan(0);
    const r = sendToJob(s, s.jobs[0].id, [d.id]);
    expect(r.ok ? '' : r.error).toContain('elder');
  });

  it('only a Great Sect names an heir, and losing the heir upsets everyone', () => {
    let s = newGame(63);
    const d = strong(s);
    expect(chooseHeir(s, d.id).ok).toBe(false);
    s.sectRank = 4;
    s = ok(chooseHeir(s, d.id));
    expect(s.heir).toBe(d.id);
    const moods = s.disciples.slice(1).map((x) => x.mood);
    s.disciples = s.disciples.slice(1);
    s = advanceDays(s, 1);
    expect(s.heir).toBeUndefined();
    expect(s.disciples[0].mood).toBeLessThan(moods[0]);
  });
});

// Why: Merv wants a Main Hall council of exactly 4 seats, and at least 2 elders to rise to Great Sect.
describe('Main Hall council', () => {
  const council = (n: number, hall = 4) => {
    let s = newGame(80);
    s.sectRank = 3;
    s.buildings.hall = hall;
    for (let i = 0; i < 6; i++) s.disciples.push(structuredClone(s.disciples[0]));
    s.disciples.forEach((d, i) => { d.id = `x${i}`; d.realm = 'foundation'; });
    for (let i = 0; i < n; i++) { const r = appointElder(s, `x${i}`, 'hall'); if (!r.ok) return { s, error: r.error }; s = r.state; }
    return { s, error: '' };
  };

  it('has exactly 4 seats, separate from the other halls, whatever the Main Hall level', () => {
    expect(council(4).error).toBe('');
    expect(council(5).error).toContain('4 elder seats');
    expect(council(5, 9).error).toContain('4 elder seats');
    const { s } = council(4);
    expect(ok(appointElder(s, 'x5', 'garden')).disciples.find((d) => d.id === 'x5')!.hallElder).toBe('garden');
  });

  it('the promotion to Great Sect needs at least 2 Main Hall elders', () => {
    const goal = (n: number) => rankGoals(council(n).s).find((g) => g.text === 'Main Hall elders')!;
    expect(goal(1).done).toBe(false);
    expect(goal(2).done).toBe(true);
  });

  it('council elders speed up construction', () => {
    const plain = council(0).s;
    const full = council(3).s;
    expect(buildDays(full, 'wall')).toBeLessThan(buildDays(plain, 'wall'));
  });

  it('an old save with more than 4 council elders keeps 4; the rest step down without losing mood', () => {
    const { s } = council(4);
    s.disciples[4].hallElder = 'hall'; s.disciples[5].hallElder = 'hall';
    const after = advanceDays(s, 1);
    expect(after.disciples.filter((d) => d.hallElder === 'hall')).toHaveLength(4);
    expect(after.disciples[5].hallElder).toBeUndefined();
    // Same day as an ordinary disciple (x6): stepping down itself costs no mood.
    expect(after.disciples[5].mood).toBeCloseTo(after.disciples[6].mood, 0);
  });
});
