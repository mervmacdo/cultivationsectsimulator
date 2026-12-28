import { describe, expect, it } from 'vitest';
import { advanceDays, automate, craftStatus, holdCraft, newGame, orderOne, parseSave, seenIt, serialize, setPost, type ActionResult, type GameState } from '..';
import { addItem } from '../state';

const ok = (r: ActionResult): GameState => { if (!r.ok) throw new Error(r.error); return r.state; };
const look = (s: GameState): GameState => { while (s.reveals?.length) s = ok(seenIt(s)); return s; };

/** A master smith with everything for a Jade Flying Sword, whose plan has just arrived. */
function forge(seed = 1): GameState {
  let s = newGame(seed);
  s.truceUntil = 9999;
  s.buildings.forge = 1;
  s.stones.low = 1e6;
  Object.assign(s.items, { ore: 500, demonCore: 100 });
  s.policies.forgeTargets = { jadeSword: 3 };
  s.disciples[2].craftSkill = 50;
  s = ok(setPost(s, s.disciples[2].id, 'smith'));
  addItem(s, 'jadeSwordPlan');
  return s;
}

// Why: Merv's rule. "When something new happens it should pause and show it to me ... it should be made first,
// then afterwards it can automatically be set. As normal disciples can use contribution points to get items."
describe('new things stop the clock and are shown', () => {
  it('the clock waits until the player has looked, but not while away', () => {
    const s = forge();
    expect(s.reveals).toEqual(['item:jadeSwordPlan']);
    expect(advanceDays(s, 5, { interactive: true }).day).toBe(s.day);
    expect(advanceDays(look(s), 1, { interactive: true }).day).toBe(s.day + 1);
    const away = advanceDays(s, 5, { offline: true });
    expect(away.day).toBe(s.day + 5);
    expect(away.reveals).toContain('item:jadeSwordPlan'); // shown on return
  });

  it('each thing is new only once', () => {
    const s = look(forge());
    addItem(s, 'jadeSwordPlan');
    expect(s.reveals).toEqual([]);
  });

  it('a new game and an older save announce nothing they already have', () => {
    expect(newGame(3).reveals).toEqual([]);
    const s = forge();
    delete s.seen; delete s.reveals; delete s.craftMode;
    s.disciples[0].weapon = 'fangSword';
    const raw = JSON.parse(serialize(s, 1));
    raw.version = 11;
    const back = parseSave(JSON.stringify(raw)).state;
    expect(back.reveals).toEqual([]);
    expect(back.seen).toEqual(expect.arrayContaining(['item:jadeSwordPlan', 'item:jadeSword', 'item:fangSword']));
    expect(back.craftMode).toEqual({}); // what was automatic stays automatic
  });
});

describe('the first is made on order, then it can be automatic', () => {
  it('nothing is made until ordered, then exactly one, and it is shown and not sold first', () => {
    let s = look(forge());
    s = look(advanceDays(s, 60, { offline: true }));
    expect(s.items.jadeSword ?? 0).toBe(0);
    expect(craftStatus(s, 'jadeSwordPlan').text).toContain('waits for your order');
    expect(automate(s, 'jadeSwordPlan', 3).ok).toBe(false); // the first must be made first
    s = ok(orderOne(s, 'jadeSwordPlan'));
    for (const d of s.disciples) d.contribution = 1e6;
    s = advanceDays(s, 60, { offline: true });
    expect(s.disciples[2].made?.jadeSword).toBeLessThanOrEqual(2); // 2 only from a twin-creation signature
    expect(s.items.jadeSword).toBeGreaterThan(0); // still here though everyone could buy it
    expect(s.reveals).toContain('made:jadeSword');
    expect(s.reveals).not.toContain('item:jadeSword');
  });

  it('once automatic, more are made and disciples buy them', () => {
    let s = ok(orderOne(look(forge(2)), 'jadeSwordPlan'));
    s = look(advanceDays(s, 60, { offline: true }));
    s = ok(automate(s, 'jadeSwordPlan', 2));
    for (const d of s.disciples) d.contribution = 1e6;
    s = advanceDays(s, 120, { offline: true });
    expect(s.disciples.filter((d) => d.weapon === 'jadeSword').length).toBeGreaterThan(1);
    expect(s.items.jadeSword).toBeGreaterThan(0);
    // Taken off automatic, it stops again.
    s = ok(holdCraft(s, 'jadeSwordPlan'));
    expect(craftStatus(s, 'jadeSwordPlan').text).toMatch(/only when you order|making one now/);
  });
});
