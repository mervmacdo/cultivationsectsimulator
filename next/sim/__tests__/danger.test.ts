import { describe, expect, it } from 'vitest';
import {
  TRIBULATION, aidAscension, ascensionStrike, beginAscension, burnIncense, chooseEvent, closeAscension, comingAttacks, eventView, faceDeath, faceScar, monthlyCosts, newGame,
  parseSave, patriarchAtPeak, qiFor, raidCamp, refineStones, serialize, setStance, stonesValue, threats, type ActionResult, type GameState,
} from '..';
import { autoBattle } from '../battle';
import { applyOffline } from '../save';
import { bury, scar } from '../graves';
import { leadBonus, nextRealmAllowed } from '../rules';
import { beginWar, warOutcome } from '../war';
import { advanceDays } from '../tick';
import { watchDays } from './watch';

const ok = (r: ActionResult): GameState => { if (!r.ok) throw new Error(r.error); return r.state; };
const atPeak = (s: GameState) => { s.patriarch.layer = 9; s.patriarch.qi = qiFor(s.patriarch); return s; };
const storm = (s: GameState): GameState => { while (!s.patriarch.trib!.done) s = ok(ascensionStrike(s)); return s; };

// Why: Merv felt no sense of danger. It has to be there from a new sect's first weeks, and seen coming.
describe('a new sect is in danger', () => {
  it('bandits are seen within the first two weeks, warned about, and strike if nothing is done', () => {
    let s = newGame(5);
    expect(comingAttacks(s)[0].kind).toBe('bandits');
    s = watchDays(s, 12);
    const e = s.events.find((x) => x.kind === 'bandits')!;
    expect(threats(s)[0]).toMatchObject({ level: 2, to: 'event' });
    expect(comingAttacks(s)[0]).toMatchObject({ eventId: e.id, opens: e.expires });
    s = watchDays(s, 10);
    expect(s.battle?.kind).toBe('raid');
  });

  it('paying them off works, and makes the next band stronger', () => {
    const force = (paid: number) => {
      const s = newGame(6);
      s.day = 68;
      s.banditsPaid = paid;
      return Number(advanceDays(s, 1).events.find((x) => x.kind === 'bandits')!.ref);
    };
    expect(force(1)).toBeGreaterThan(force(0));
    let s = watchDays(newGame(6), 12);
    s = ok(chooseEvent(s, s.events.find((x) => x.kind === 'bandits')!.id, 1));
    expect(s.banditsPaid).toBe(1);
    expect(s.events.some((x) => x.kind === 'bandits')).toBe(false);
  });

  it('nothing strikes while the player is away', () => {
    const s = newGame(7);
    const later = advanceDays(s, 200, { offline: true });
    expect(later.disciples.length).toBeGreaterThanOrEqual(s.disciples.length);
    expect(later.graves ?? []).toHaveLength(0);
    expect(later.reckonings ?? []).toHaveLength(0);
  });

  it('an empty treasury brings creditors, a loan is repaid monthly, and missing it costs a building', () => {
    let s = newGame(8);
    s.day = 29;
    s.stones = { low: 0, mid: 0, high: 0, supreme: 0 } as GameState['stones'];
    s = advanceDays(s, 2);
    expect(s.debt).toBe(1);
    const e = s.events.find((x) => x.kind === 'creditors')!;
    expect(eventView(s, e).options[0].label).toMatch(/Borrow/);
    s = ok(chooseEvent(s, e.id, 0));
    expect(stonesValue(s)).toBeGreaterThan(monthlyCosts(s));
    expect(s.loan).toBeDefined();
    s.stones.low = 0;
    s.buildings.garden = 2;
    s.day = 59;
    s = advanceDays(s, 2);
    expect(s.loan).toBeUndefined();
    expect(s.scars?.some((x) => /lenders/.test(x.title))).toBe(true);
  });
});

describe('war', () => {
  const war = (seed: number) => { const s = newGame(seed); s.day = 500; s.stones.low = 5000; beginWar(s, s.rivals[0]); return s; };

  it('comes in assaults the player can see, and two lost end it in defeat', () => {
    let s = war(10);
    const first = comingAttacks(s)[0];
    expect(first).toMatchObject({ kind: 'war', opens: s.war!.next });
    s = watchDays(s, 60);
    expect(s.battle?.war).toBe(1);
    s = war(10);
    const before = stonesValue(s), renown = (s.renown = 100);
    warOutcome(s, false);
    warOutcome(s, false);
    expect(s.war).toBeUndefined();
    expect(stonesValue(s)).toBeLessThan(before);
    expect(s.renown).toBeLessThan(renown);
    expect(s.scars!.at(-1)!.title).toMatch(/war lost/i);
  });

  it('two won end it in victory', () => {
    const s = war(11);
    const before = stonesValue(s);
    warOutcome(s, true); warOutcome(s, true);
    expect(s.war).toBeUndefined();
    expect(stonesValue(s)).toBeGreaterThan(before);
  });

  it('the camp can be raided once before each assault, and it can go wrong', () => {
    let won = 0, lost = 0;
    for (let i = 1; i <= 40; i++) {
      const s = war(i);
      s.arms = true;
      const after = ok(raidCamp(s, [s.disciples[0].id, s.disciples[1].id]));
      if (after.war!.army < s.war!.army) won++; else lost++;
      expect(raidCamp(after, [after.disciples.at(-1)!.id]).ok).toBe(false);
    }
    expect(won).toBeGreaterThan(5);
    expect(lost).toBeGreaterThan(2);
  });
});

// Why: "i think one died but no cemetery of some kind".
describe('the dead and the defeats are remembered', () => {
  it('a death stops the clock until they are buried, and stays on the hill', () => {
    let s = newGame(12);
    const d = s.disciples[0];
    s.disciples = s.disciples.slice(1);
    bury(s, d, `defending the sect against the ${s.rivals[0].name}`);
    expect(advanceDays(s, 5, { interactive: true }).day).toBe(s.day);
    expect(advanceDays(s, 5, { offline: true }).day).toBe(s.day + 5);
    const vow = ok(faceDeath(s, 'vow'));
    expect(vow.rivals[0].grudge ?? 0).toBeGreaterThan(s.rivals[0].grudge ?? 0);
    s.stones.low = 0;
    expect(faceDeath(s, 'grand').ok).toBe(false);
    s = ok(faceDeath(s, 'quiet'));
    expect(s.reckonings).toHaveLength(0);
    expect(s.graves![0]).toMatchObject({ d: { name: d.name }, rite: 'quiet', killer: s.rivals[0].id });
    s = ok(burnIncense(s));
    expect(burnIncense(s).ok).toBe(false);
    expect(parseSave(serialize(s, 1)).state.graves![0].d.name).toBe(d.name);
  });

  it('a lost battle is carved into the stele and teaches something', () => {
    let s = newGame(13);
    s.day = 100;
    autoBattle(s, 'raid', 5000, undefined, false);
    expect(s.scars!.at(-1)!.title).toMatch(/broke the gate/);
    while (s.reckonings!.length) s = ok(s.reckonings![0].kind === 'death' ? faceDeath(s, 'quiet') : faceScar(s, 'drill'));
    expect(s.scars!.at(-1)!.lesson).toBe('drill');
    // The same thing again within a season is carved but does not nag.
    scar(s, '⚔️', s.scars!.at(-1)!.title, 'again');
    expect(s.reckonings).toHaveLength(0);
  });
});

// Why: "Shouldnt the patriarch also cultivate and lead the cultivation path?"
describe('the patriarch', () => {
  it('cultivates every day, faster in seclusion, and leads those behind them', () => {
    const s = newGame(14);
    const gain = (x: GameState) => advanceDays(x, 1).patriarch.qi - x.patriarch.qi;
    expect(gain(s)).toBeGreaterThan(0);
    const shut = ok(setStance(s, 'seclusion'));
    expect(gain(shut)).toBeGreaterThan(gain(s) * 2);
    const d = s.disciples[0];
    expect(leadBonus(ok(setStance(s, 'lecture')), d)).toBeGreaterThan(leadBonus(s, d));
    expect(leadBonus(shut, d)).toBe(0);
    d.realm = 'foundation'; // the student has passed the teacher
    expect(leadBonus(s, d)).toBe(0);
    s.stones.low = 1000;
    expect(refineStones(ok(refineStones(s))).ok).toBe(false);
  });

  it('rises only on the button, can fail, and failing wounds but never kills', () => {
    const base = atPeak(newGame(15));
    base.stones.low = 0;
    expect(advanceDays(base, 30).patriarch.realm).toBe('qi');
    expect(beginAscension(newGame(15)).ok).toBe(false);
    const begun = ok(beginAscension(base));
    expect(advanceDays(begun, 3).day).toBe(begun.day);
    expect(applyOffline(begun, 3600_000).state.patriarch.realm).toBe('qi');
    begun.patriarch.trib!.hp = 1;
    const fell = storm(structuredClone(begun));
    expect(fell.patriarch).toMatchObject({ realm: 'qi', trib: { done: 'fallen' } });
    expect(fell.patriarch.hurt).toBeGreaterThan(0);
    expect(fell.scars).toHaveLength(1);
    begun.patriarch.trib!.hp = begun.patriarch.trib!.maxHp = 9999;
    const up = ok(closeAscension(storm(begun)));
    expect(up.patriarch).toMatchObject({ realm: 'foundation', layer: 1 });
    expect(up.patriarch.trib).toBeUndefined();
  });

  it('healing pills and talismans help only so far', () => {
    let s = atPeak(newGame(16));
    s.items.healPill = 50;
    s = ok(beginAscension(s));
    for (let i = 0; i < TRIBULATION.maxHeals; i++) s = ok(aidAscension(s, 'heal'));
    expect(aidAscension(s, 'heal').ok).toBe(false);
  });

  // Why: Merv asked why cultivation stops at Core. It goes on now, behind the patriarch.
  it('opens the road past Core: no disciple can go where the patriarch has not', () => {
    const s = newGame(17);
    const d = s.disciples[0];
    Object.assign(d, { realm: 'core', layer: 9 });
    s.patriarch.realm = 'core';
    expect(nextRealmAllowed(s, d)).toBeFalsy();
    s.patriarch.realm = 'nascent';
    expect(nextRealmAllowed(s, d)).toBeTruthy();
    atPeak(s);
    expect(patriarchAtPeak(s.patriarch)).toBe(true);
    const up = ok(beginAscension(s));
    up.patriarch.trib!.hp = up.patriarch.trib!.maxHp = 1e6;
    expect(storm(up).patriarch.realm).toBe('soul');
  });
});

it('a version 13 save loads with a patriarch just ahead of the best disciple', () => {
  const s = newGame(18);
  Object.assign(s.disciples[0], { realm: 'core', layer: 3 });
  const raw = JSON.parse(serialize(s, 1));
  raw.version = 13;
  delete raw.state.patriarch;
  const loaded = parseSave(JSON.stringify(raw)).state;
  expect(loaded.patriarch).toMatchObject({ realm: 'core', layer: 5, hurt: 0 });
  expect(advanceDays(loaded, 30).day).toBe(s.day + 30);
});
