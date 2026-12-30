import { describe, expect, it } from 'vitest';
import { advanceDays, craftStatus, newGame, postForecast, setPost, type ActionResult, type GameState } from '..';

const ok = (r: ActionResult): GameState => { if (!r.ok) throw new Error(r.error); return r.state; };

/** A master alchemist, plenty of everything, and disciples who buy every Qi Pill as it is brewed. */
function workshop(seed: number, targets: Record<string, number>): GameState {
  const s = newGame(seed);
  for (const d of s.disciples) d.post = 'none';
  s.truceUntil = 9999;
  s.buildings.alchemy = 2;
  Object.assign(s.items, { herb: 5000, rareHerb: 500, demonCore: 500, foundationRecipe: 1, coreRecipe: 1 });
  s.stones.low = 1e6;
  s.policies.pillTargets = targets;
  s.disciples[0].craftSkill = 50;
  return ok(setPost(s, s.disciples[0].id, 'alchemist'));
}
const made = (s: GameState) => s.disciples[0].made ?? {};

// Why: Merv asked "how come no one is making a pill?" The alchemist brewed nothing but Qi Gathering Pills, which
// disciples bought at once, so that target was always the furthest behind and every other pill waited forever.
describe('workshops take turns', () => {
  it('a pill that is always bought up does not starve the others', () => {
    let s = workshop(100, { qiPill: 25, healPill: 15, foundationPill: 3, corePill: 5 });
    for (let i = 0; i < 90; i++) {
      s.items.qiPill = 0;
      s = advanceDays(s, 1, { offline: true });
    }
    for (const id of ['qiPill', 'healPill', 'foundationPill', 'corePill']) expect(made(s)[id] ?? 0, id).toBeGreaterThan(0);
  });

  it('a long brew keeps its ingredients and is finished even if the stores run dry meanwhile', () => {
    let s = workshop(101, { corePill: 5 });
    s = advanceDays(s, 2, { offline: true });
    expect(s.disciples[0].making).toBe('coreRecipe');
    s.items.demonCore = 0;
    s = advanceDays(s, 40, { offline: true });
    expect(made(s).corePill).toBe(1);
  });

  it('changing the order gives the ingredients back', () => {
    let s = workshop(102, { corePill: 5 });
    s = advanceDays(s, 2, { offline: true });
    const cores = s.items.demonCore;
    s = ok(setPost(s, s.disciples[0].id, 'none'));
    expect(s.items.demonCore).toBe(cores + 6);
  });

  it('two alchemists never brew two Foundation Pills in one half year', () => {
    let s = workshop(103, { foundationPill: 9 });
    s.disciples[1].craftSkill = 50;
    s = ok(setPost(s, s.disciples[1].id, 'alchemist'));
    s = advanceDays(s, 100, { offline: true });
    const n = s.disciples.reduce((t, d) => t + (d.made?.foundationPill ?? 0), 0);
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThanOrEqual(2); // 2 only from a twin-creation signature
  });
});

// Why: when nothing is brewed, the game must say why.
describe('why a pill is not being made', () => {
  const why = (s: GameState, r = 'coreRecipe') => craftStatus(s, r).text;
  it('names the reason, in the order the player can fix it', () => {
    const s = workshop(104, { corePill: 5 });
    expect(why(s)).toMatch(/Next in line for/);
    expect(why(advanceDays(s, 1))).toMatch(/is making one now/);
    expect(why({ ...s, items: { ...s.items, demonCore: 2 } })).toMatch(/short of Demon core \(2 of 6\)/i);
    expect(why({ ...s, items: { ...s.items, corePill: 5 } })).toMatch(/at its target \(5 of 5\)/);
    expect(why({ ...s, disciples: s.disciples.map((d) => ({ ...d, craftSkill: 3 })) })).toMatch(/needs craft mastery 40. Your best has 3/);
    expect(why({ ...s, disciples: s.disciples.map((d) => ({ ...d, injuryDays: 4 })) })).toMatch(/away or injured/);
    expect(why({ ...s, disciples: s.disciples.map((d) => ({ ...d, post: 'none' as const })) })).toMatch(/nobody is on the Alchemist order/);
    expect(why({ ...s, buildings: { ...s.buildings, alchemy: 0 } })).toMatch(/has no Alchemy/);
  });

  it('an idle alchemist says what is missing, and the forecast agrees', () => {
    let s = workshop(105, { corePill: 5 });
    s.items.demonCore = 0;
    for (const d of s.disciples.slice(1)) d.post = 'none';
    expect(postForecast(s, s.disciples[0], 'alchemist').long).toMatch(/Demon core/i);
    s = advanceDays(s, 1);
    expect(s.disciples[0].thought).toMatch(/Demon core/i);
  });
});
