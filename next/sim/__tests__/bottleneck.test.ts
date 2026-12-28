import { describe, expect, it } from 'vitest';
import { advanceDays, chooseEvent, newGame, setPost, type GameState } from '..';
import { rollBottleneck } from '../bottleneck';

function ok(r: { ok: boolean; state?: GameState; error?: string }): GameState {
  if (!r.ok) throw new Error(r.error);
  return r.state!;
}

// Why: Merv says cultivators sometimes hit a block at major levels that qi alone can't push through.
describe('bottlenecks', () => {
  it('only sometimes: some disciples get stuck at a layer, others pass', () => {
    const s = newGame(60);
    let stuck = 0;
    for (let i = 0; i < 100; i++) {
      const d = { ...s.disciples[0], comprehension: 5, layer: 3, btChecked: undefined, bottleneck: null };
      if (rollBottleneck(s, d, 'minor')) stuck++;
    }
    expect(stuck).toBeGreaterThan(5);
    expect(stuck).toBeLessThan(60);
  });

  it('a stuck disciple gains no cultivation', () => {
    let s = newGame(61);
    const d = s.disciples[0];
    Object.assign(d, { layer: 4, qi: 10, comprehension: 1, traits: [], bottleneck: { kind: 'minor', since: 0 } });
    s = advanceDays(s, 10);
    const me = s.disciples.find((x) => x.id === d.id)!;
    expect(me.layer).toBe(4);
    expect(me.qi).toBeLessThanOrEqual(10);
  });

  it('a Heart Clarity Pill breaks a minor bottleneck but not a great one; a Meridian pill breaks both', () => {
    const run = (kind: 'minor' | 'major', pill: string) => {
      let s = newGame(62);
      const d = s.disciples[0];
      Object.assign(d, { comprehension: 1, traits: [], bottleneck: { kind, since: 0 }, bag: [pill] });
      s = advanceDays(s, 1);
      return s.disciples.find((x) => x.id === d.id)!.bottleneck;
    };
    expect(run('minor', 'clarityPill')).toBeNull();
    expect(run('major', 'clarityPill')).toBeTruthy();
    expect(run('major', 'meridianPill')).toBeNull();
  });

  it("the patriarch's guidance breaks a bottleneck", () => {
    let s = newGame(63);
    const d = s.disciples[0];
    Object.assign(d, { contribution: 500, bottleneck: { kind: 'major', since: 0 } });
    s.events.push({ id: 'v1', kind: 'boon', day: 0, expires: 10, a: d.id, ref: 'guidance' });
    s = ok(chooseEvent(s, 'v1', 0));
    expect(s.disciples.find((x) => x.id === d.id)!.bottleneck).toBeNull();
  });
});

// Why: Merv wants more pills as the alchemist levels up.
describe('craft mastery', () => {
  const brew = (skill: number) => {
    let s = newGame(64);
    s.buildings.alchemy = 1;
    s.truceUntil = 9999;
    s.items.foundationRecipe = 1;
    s.items.herb = 200;
    s.items.rareHerb = 30;
    s.stones.low = 100000;
    s.policies.pillTargets = { foundationPill: 3 };
    s = ok(setPost(s, s.disciples[0].id, 'alchemist'));
    s.disciples[0].craftSkill = skill;
    s.disciples[0].traits = [];
    return advanceDays(s, 60);
  };

  it('a novice cannot brew a Foundation Pill; a skilled alchemist can', () => {
    expect(brew(0).items.foundationPill ?? 0).toBe(0);
    expect(brew(12).items.foundationPill ?? 0).toBeGreaterThan(0);
  });

  it('brewing raises the alchemist\'s skill', () => {
    let s = newGame(65);
    s.buildings.alchemy = 1;
    s.truceUntil = 9999;
    s.items.herb = 200;
    s.stones.low = 100000;
    s = ok(setPost(s, s.disciples[0].id, 'alchemist'));
    s = advanceDays(s, 60);
    expect(s.disciples.find((d) => d.post === 'alchemist')!.craftSkill ?? 0).toBeGreaterThan(0);
  });
});
