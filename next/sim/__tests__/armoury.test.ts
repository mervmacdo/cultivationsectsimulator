import { describe, expect, it } from 'vitest';
import { advanceDays, giveItem, idleWorkshops, newGame, parseSave, serialize, setPost, techLevel, type ActionResult, type GameState } from '..';

const ok = (r: ActionResult): GameState => { if (!r.ok) throw new Error(r.error); return r.state; };

/** A quiet sect with every workshop built and ingredients for the basics. */
function sect(seed: number): GameState {
  const s = newGame(seed);
  s.truceUntil = 9999;
  Object.assign(s.buildings, { alchemy: 1, forge: 1, library: 1, talismanRoom: 1 });
  Object.assign(s.items, { herb: 5000, ore: 500, demonCore: 100, flyingSword: 1 });
  s.stones.low = 1e6;
  return s;
}

// Why: Merv asked for normal pills, swords, artifacts, martial arts books and scrolls, and had seen none of them.
// Each kind must turn up in ordinary play, and the player must be able to see who got it.
describe('things get made and used', () => {
  it('a forge with nobody at it is reported until someone takes the order', () => {
    let s = sect(1);
    expect(idleWorkshops(s).find((w) => w.post === 'smith')?.makes).toContain('ironSword');
    s = ok(setPost(s, s.disciples[2].id, 'smith'));
    expect(idleWorkshops(s).some((w) => w.post === 'smith')).toBe(false);
  });

  it('within two months of ordinary orders, swords are carried, scrolls written and a book learnt', () => {
    for (let seed = 1; seed <= 8; seed++) {
      let s = sect(seed);
      s = ok(setPost(s, s.disciples[2].id, 'smith'));
      s = ok(setPost(s, s.disciples[3].id, 'scripture'));
      for (const d of s.disciples) d.contribution = 100;
      s = advanceDays(s, 60, { offline: true });
      expect(s.disciples.some((d) => d.weapon === 'ironSword'), `sword ${seed}`).toBe(true);
      expect(s.disciples.some((d) => d.skills.includes('flyingSword')), `book ${seed}`).toBe(true);
      expect(s.seen, `scroll ${seed}`).toContain('item:practiceScroll');
      expect(s.ledger!.length).toBeGreaterThan(0);
    }
  });

  it('the stores keep some everyday pills although disciples want them all', () => {
    let s = sect(3);
    s.policies.pillTargets = { qiPill: 10 };
    for (const d of s.disciples) d.contribution = 1e6;
    s = ok(setPost(s, s.disciples[2].id, 'alchemist'));
    s = advanceDays(s, 60, { offline: true });
    expect(s.items.qiPill).toBeGreaterThanOrEqual(5);
  });

  it('a skilled smith works out a better sword within a year, not in several', () => {
    let found = 0;
    for (let seed = 1; seed <= 10; seed++) {
      let s = sect(seed);
      s.disciples[2].craftSkill = 10;
      s = ok(setPost(s, s.disciples[2].id, 'smith'));
      s = advanceDays(s, 360, { offline: true });
      if (s.items.jadeSwordPlan) found++;
    }
    expect(found).toBeGreaterThanOrEqual(8);
  });
});

describe('giving things out', () => {
  it('a gifted sword is carried, and the old one returns for someone else', () => {
    let s = sect(5);
    s.items.jadeSword = 1;
    s.disciples[0].weapon = 'ironSword';
    s.items.ironSword = 0;
    s = ok(giveItem(s, s.disciples[0].id, 'jadeSword'));
    expect(s.disciples[0].weapon).toBe('jadeSword');
    expect(s.items.jadeSword).toBe(0);
    expect(s.items.ironSword).toBe(1);
    expect(giveItem({ ...s, items: { ...s.items, ironSword: 1 } }, s.disciples[0].id, 'ironSword').ok).toBe(false); // no worse weapon
  });

  it('a gifted book is studied and stays in the library; scrolls add up to a level', () => {
    let s = sect(6);
    s = ok(giveItem(s, s.disciples[0].id, 'flyingSword'));
    expect(s.disciples[0].learning?.item).toBe('flyingSword');
    expect(s.items.flyingSword).toBe(1);
    s.disciples[1].skills = ['flyingSword'];
    s.items.practiceScroll = 2;
    const id = s.disciples[1].id;
    s = ok(giveItem(ok(giveItem(s, id, 'practiceScroll')), id, 'practiceScroll'));
    expect(techLevel(s.disciples[1], 'flyingSword')).toBe(2);
    expect(giveItem(s, id, 'practiceScroll').ok).toBe(false); // none left
  });

  it('an older save can write scrolls too', () => {
    const s = sect(7);
    delete s.items.practiceText;
    delete s.policies.hall.practiceScroll;
    const raw = JSON.parse(serialize(s, 1));
    raw.version = 10;
    const back = parseSave(JSON.stringify(raw)).state;
    expect(back.items.practiceText).toBe(1);
    expect(back.policies.hall.practiceScroll).toBeGreaterThan(0);
  });
});
