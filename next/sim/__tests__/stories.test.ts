import { describe, expect, it } from 'vitest';
import { SAVE_VERSION,
  advanceDays, bondKind, bondOf, chooseEvent, closeSkirmish, dailyQi, eventView, newGame, parseSave, partyPower, regard, sendExplore, serialize, survivalOdds,
  type Disciple, type GameState, type PendingEvent,
} from '..';
import { watchDays } from './watch';
import { bond, mourn, remember } from '../memory';
import { likelyReaction } from '../pillclaim';

function ok(r: { ok: boolean; state?: GameState; error?: string }): GameState {
  if (!r.ok) throw new Error(r.error);
  return r.state!;
}
// Free of any workshop: craftsmen don't go out.
const calm = (d: Disciple) => { d.traits = ['calm']; d.loyalty = 80; d.post = 'none'; };

// Why: Merv wants to be asked while a party is out, not only told the result at the end.
describe('expeditions that call home', () => {
  const depart = (seed: number, order: 'safe' | 'together' | 'treasure' = 'together') => {
    const s = newGame(seed);
    s.disciples.forEach(calm);
    return ok(sendExplore(s, 'bambooValley', s.disciples.slice(0, 2).map((d) => d.id), order));
  };

  it('the party stops and waits for the answer, then the choice becomes part of the tale', () => {
    let s = watchDays(depart(1), 2);
    const call = s.events.find((e) => e.kind === 'call')!;
    expect(call).toBeTruthy();
    const left = s.parties[0].daysLeft;
    s = watchDays(s, 1);
    expect(s.parties[0].daysLeft).toBe(left);
    s = ok(chooseEvent(s, call.id, 0));
    const line = s.parties[0].story![0];
    s = watchDays(s, 8);
    expect(s.tales!.at(-1)!.lines).toContain(line);
  });

  it('with no answer they follow the standing order and still come home', () => {
    for (const order of ['safe', 'together', 'treasure'] as const) {
      const s = watchDays(depart(2, order), 16);
      expect(s.parties).toHaveLength(0);
      expect(s.tales!.at(-1)!.lines.length).toBeGreaterThan(1);
    }
  });

  // Why: a fight the player chose must be seen, but never pop up for one they were not there for.
  it('choosing a fight on the road shows it, and the scene says who won', () => {
    const results = new Set<boolean>();
    for (let seed = 1; seed <= 60; seed++) {
      let s = watchDays(depart(seed), 2);
      const e = s.events.find((x) => x.kind === 'call');
      if (e?.scene !== 'sealedCave') continue;
      const before = s.disciples.map((d) => d.injuryDays);
      s = ok(chooseEvent(s, e.id, 1));
      expect(s.skirmish?.foe).toBe('rival');
      expect(s.skirmish!.won).toBe(s.disciples.every((d, i) => d.injuryDays <= before[i]));
      expect(parseSave(serialize(s, 1)).state.skirmish).toEqual(s.skirmish);
      expect(ok(closeSkirmish(s)).skirmish).toBeUndefined();
      results.add(s.skirmish!.won);
    }
    expect(results.size).toBeGreaterThan(0);
    expect(advanceDays(depart(3, 'treasure'), 12, { offline: true }).skirmish).toBeUndefined();
  });

  it('nobody is left waiting while the player is away', () => {
    const s = advanceDays(depart(3), 12, { offline: true });
    expect(s.events.some((e) => e.kind === 'call')).toBe(false);
    expect(s.parties).toHaveLength(0);
  });

  it('every scene and every option can be played without breaking the game', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 250; seed++) {
      let s = newGame(seed);
      s.renown = 100;
      s.items.talismanCharge = 5;
      for (const d of s.disciples) d.post = 'none';
      s = ok(sendExplore(s, 'drownedShrine', s.disciples.slice(0, 3).map((d) => d.id)));
      for (let i = 0; i < 25 && s.parties.length; i++) {
        s = watchDays(s, 1);
        const e = s.events.find((x) => x.kind === 'call');
        if (!e) continue;
        const v = eventView(s, e);
        expect(v.text).not.toMatch(/undefined|NaN/);
        const c = seed % v.options.length;
        seen.add(`${e.scene}${c}`);
        const r = chooseEvent(s, e.id, c);
        if (r.ok) s = r.state;
        expect(JSON.stringify(s)).not.toMatch(/undefined |NaN/);
      }
      expect(s.parties).toHaveLength(0);
      expect(s.disciples.every((d) => !d.partyId)).toBe(true);
    }
    expect(seen.size).toBeGreaterThanOrEqual(24);
  });
});

// Why: a scarce pill with several people who deserve it is a real choice; whoever loses must react.
describe('one pill, several disciples', () => {
  const setup = () => {
    const s = newGame(5);
    s.items.foundationPill = 1;
    s.disciples.forEach((d) => { d.layer = 7; d.bonds = {}; d.memories = []; });
    return s;
  };
  const claim = (s: GameState) => {
    const n = watchDays(s, 1);
    return { s: n, e: n.events.find((x) => x.kind === 'pillClaim') as PendingEvent };
  };

  it('they come to ask, the winner carries it, and the others remember', () => {
    const { s, e } = claim(setup());
    expect(e.ids).toHaveLength(3);
    const after = ok(chooseEvent(s, e.id, 0));
    const [won, ...lost] = e.ids!;
    expect(after.items.foundationPill).toBe(0);
    expect(after.disciples.find((d) => d.id === won)!.bag).toContain('foundationPill');
    for (const id of lost) {
      const d = after.disciples.find((x) => x.id === id);
      expect(!d || regard(d) < 0).toBe(true);
    }
  });

  it('the pill they carry counts in their tribulation odds', () => {
    const s = setup();
    const d = s.disciples[0];
    const t = { discipleId: d.id, usePill: false, protectorId: null, talismans: 0 };
    s.buildings.array = 3;
    const before = survivalOdds(s, t);
    d.bag.push('foundationPill');
    expect(survivalOdds(s, t)).toBeGreaterThan(before);
  });

  it('character decides how they take it', () => {
    const d = setup().disciples[0];
    Object.assign(d, { traits: ['loyal'], loyalty: 20 });
    expect(likelyReaction(d)).toBe('strive');
    Object.assign(d, { traits: ['proud'], loyalty: 20 });
    expect(likelyReaction(d)).toBe('leave');
    Object.assign(d, { traits: ['greedy'], loyalty: 60 });
    expect(likelyReaction(d)).toBe('steal');
  });

  it('a would-be thief is caught and the patriarch judges them', () => {
    let s = setup();
    const [t, v] = s.disciples;
    v.bag.push('foundationPill');
    s.theft = { thief: t.id, victim: v.id, day: 1 };
    s = watchDays(s, 1);
    const e = s.events.find((x) => x.kind === 'theft')!;
    const forgiven = ok(chooseEvent(s, e.id, 2));
    expect(regard(forgiven.disciples.find((d) => d.id === t.id)!)).toBeGreaterThan(0);
    const cast = ok(chooseEvent(s, e.id, 0));
    expect(cast.disciples.some((d) => d.id === t.id)).toBe(false);
  });

  it('the sect can brew only one every half year', () => {
    let s = setup();
    s.items.foundationPill = 0;
    Object.assign(s.items, { foundationRecipe: 1, herb: 500, rareHerb: 100 });
    s.stones.low = 100000;
    s.truceUntil = 9999;
    s.buildings.alchemy = 1;
    s.policies.pillTargets = { foundationPill: 5 };
    Object.assign(s.disciples[0], { post: 'alchemist', craftSkill: 40, traits: [], signature: null });
    s = advanceDays(s, 150);
    expect((s.items.foundationPill ?? 0) + s.disciples.reduce((n, d) => n + d.bag.filter((b) => b === 'foundationPill').length, 0)).toBe(1);
  });
});

// Why: Merv wants disciples who remember; memories have to change what happens later.
describe('disciples who remember', () => {
  it('a new sect already has friends and rivals, and friends fight better together', () => {
    const s = newGame(6);
    const [a, b, c, d] = s.disciples;
    expect(bondKind(a, b)).toBe('friend');
    expect(bondKind(c, d)).toBe('rival');
    const together = partyPower(s, [a, b]);
    a.bonds = {}; b.bonds = {};
    expect(together).toBeGreaterThan(partyPower(s, [a, b]));
  });

  it('a grudge keeps pulling loyalty down long after the event', () => {
    // Several sects: in any one of them, this disciple may leave or fall for other reasons.
    const run = (hurt: boolean) => [1, 2, 3, 4, 5, 6].reduce((sum, seed) => {
      const s = newGame(seed);
      const d = s.disciples[2];
      d.traits = [];
      if (hurt) remember(s, d, '⛓️', 'abandoned', -25);
      return sum + (advanceDays(s, 100).disciples.find((x) => x.id === d.id)?.loyalty ?? 0);
    }, 0) / 6;
    expect(run(true)).toBeLessThan(run(false) - 8);
  });

  it('a master speeds up their student, and their death marks the student', () => {
    const s = newGame(8);
    const [m, d] = s.disciples;
    const alone = dailyQi(s, d);
    d.masterId = m.id;
    expect(dailyQi(s, d)).toBeCloseTo(alone * 1.2, 5);
    d.bottleneck = { kind: 'major', since: 0 };
    s.disciples = s.disciples.filter((x) => x !== m);
    mourn(s, m, 'in battle');
    expect(d.bottleneck).toBeNull();
    expect(d.masterId).toBeUndefined();
    expect(d.memories!.some((x) => x.text.includes(m.name))).toBe(true);
  });

  it('memories stay short and keep what matters most', () => {
    const s = newGame(9);
    const d = s.disciples[0];
    remember(s, d, '⛓️', 'the great wrong', -25);
    for (let i = 0; i < 30; i++) remember(s, d, '🗺️', `trip ${i}`);
    expect(d.memories!.length).toBeLessThanOrEqual(10);
    expect(d.memories!.some((m) => m.text === 'the great wrong')).toBe(true);
  });

  it('bonds go both ways', () => {
    const s = newGame(10);
    const [a, , c] = s.disciples;
    bond(s, a, c, 50);
    expect(bondOf(a, c)).toBe(50);
    expect(bondOf(c, a)).toBe(50);
  });
});

// Why: Merv is mid-playthrough; an update must never cost them their sect.
it('a version 8 save with a party already out loads and plays on', () => {
  let s = newGame(11);
  s.disciples[0].post = 'none';
  s = ok(sendExplore(s, 'bambooValley', [s.disciples[0].id]));
  for (const d of s.disciples) { delete d.bonds; delete d.memories; }
  delete s.parties[0].order;
  delete s.parties[0].calls;
  const raw = JSON.parse(serialize(s, 1));
  raw.version = 8;
  const save = parseSave(JSON.stringify(raw));
  expect(save.version).toBe(SAVE_VERSION);
  expect(save.state.disciples).toHaveLength(s.disciples.length);
  expect(bondKind(save.state.disciples[0], save.state.disciples[1])).toBe('friend');
  const later = watchDays(save.state, 200, true);
  expect(later.day).toBe(s.day + 200);
  expect(later.parties.some((p) => p.id === s.parties[0].id)).toBe(false);
});
