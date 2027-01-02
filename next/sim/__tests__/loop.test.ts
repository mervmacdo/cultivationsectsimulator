import { describe, expect, it } from 'vitest';
import {
  advanceDays, bigEvents, callToArms, callToWalls, eventOdds, finishHaul, giveFromHaul, newGame, nextBig, partyFor, preps, shareOf,
  type ActionResult, type GameState,
} from '..';
import { openHaul, strengthNow } from '../haul';
import { playLoop } from './loopbot';
import { watchDays } from './watch';

const ok = (r: ActionResult): GameState => { if (!r.ok) throw new Error(r.error); return r.state; };
const seeds = [11, 22, 33, 44, 55, 66, 77, 88];

// Why: Merv asked for the first stretch to play as one clear loop: see it coming, prepare, risk it, share, grow.
describe('the core loop', () => {
  it('a new sect has something to get ready for on its first morning, and hardly ever nothing in sight', () => {
    let s = advanceDays(newGame(3), 1, { interactive: true });
    expect(nextBig(s)).toBeDefined();
    let quiet = 0;
    for (let i = 0; i < 150; i++) {
      s = watchDays(s, 1, true);
      if (!nextBig(s) && !s.parties.length) quiet++;
    }
    expect(quiet).toBeLessThan(25);
  });

  it('every kind of attack shows up on the same screen as the realms', () => {
    const s = watchDays(newGame(3), 13);
    const raid = bigEvents(s).find((e) => e.kind === 'attack')!;
    expect(raid.force).toBeGreaterThan(0);
    expect(raid.eventId).toBeDefined();
  });

  it('getting ready decides the battles: a prepared sect holds where a careless one breaks', () => {
    const stands = (effort: 0 | 2) => seeds.flatMap((x) => playLoop(x, 160, effort).beats).filter((b) => b.what === 'the bandit attack' && b.outcome === 'The sect stands').length;
    const careless = stands(0), careful = stands(2);
    expect(careful).toBeGreaterThanOrEqual(seeds.length * 3 * 0.75);
    expect(careless).toBeLessThanOrEqual(seeds.length * 3 * 0.5);
  }, 30_000); // plays 16 half-years; about 3 s here, twice that on a CI machine

  it('a preparation does what its button says, and looking at the odds changes nothing', () => {
    const s = advanceDays(newGame(3), 1, { interactive: true });
    const before = JSON.stringify(s);
    const e = nextBig(s)!;
    const p = preps(s, e)[0];
    expect(JSON.stringify(s)).toBe(before);
    const after = ok(p.act(s));
    expect(eventOdds(after, e).win).toBeCloseTo(p.win, 6);
    expect(p.win).toBeGreaterThan(eventOdds(s, e).win);
  });
});

describe('those called to the walls', () => {
  it('go back to their work once the attack is over, or the herb garden would quietly stay empty', () => {
    let s = watchDays(newGame(3), 13);
    const d = s.disciples.find((x) => x.post === 'gardener' && !x.partyId && !x.injuryDays)!;
    s = ok(callToWalls(ok(callToArms(s)), d.id));
    expect(partyFor(s, bigEvents(s).find((e) => e.kind === 'attack')!).map((x) => x.id)).toContain(d.id);
    s.events = s.events.filter((e) => e.kind !== 'bandits');
    s = watchDays(s, 1);
    expect(s.disciples.find((x) => x.id === d.id)!.post).toBe('gardener');
  });
});

describe('sharing the spoils', () => {
  const won = () => {
    const s = newGame(4);
    const before = strengthNow(s);
    s.stones.low += 100;
    s.items.ironSword = (s.items.ironSword ?? 0) + 1;
    const [a, b] = s.disciples;
    openHaul(s, before, { title: 'the test', outcome: 'Success', good: true, lines: [], memberIds: [a.id, b.id], names: [a.name, b.name] });
    return s;
  };
  it('lists only what was won, and the clock waits until it is settled', () => {
    const s = won();
    expect(s.haul!.items).toEqual({ ironSword: 1 });
    expect(s.haul!.stones).toBe(100);
    expect(advanceDays(s, 3, { interactive: true }).day).toBe(s.day);
    expect(advanceDays(ok(finishHaul(s, false)), 1, { interactive: true }).day).toBe(s.day + 1);
  });
  it('sharing costs the sect stones and buys loyalty; keeping them costs nothing', () => {
    const s = won();
    const [a] = s.disciples;
    const n = shareOf(s.haul!);
    const shared = ok(finishHaul(s, true));
    expect(shared.stones.low).toBe(s.stones.low - n);
    expect(shared.disciples[0].loyalty).toBeGreaterThanOrEqual(a.loyalty);
    expect(shared.disciples[0].purse).toBeGreaterThan(a.purse);
    expect(ok(finishHaul(s, false)).stones.low).toBe(s.stones.low);
  });
  it('a thing can be given only once', () => {
    const s = won();
    const next = ok(giveFromHaul(s, s.disciples[0].id, 'ironSword'));
    expect(next.haul!.items.ironSword).toBeUndefined();
    expect(giveFromHaul(next, next.disciples[1].id, 'ironSword').ok).toBe(false);
  });
});
