import { describe, expect, it } from 'vitest';
import {
  advanceDays, aidBattle, allianceNeeds, applyOffline, chooseEvent, closeBattle, defence, eldersCommand, escapeSect, fightRound,
  newGame, parseSave, proposeAlliance, sendGift, serialize, type ActionResult, type BattleTactic, type GameState,
} from '..';
import { startBattle } from '../battle';

const ok = (r: ActionResult): GameState => { if (!r.ok) throw new Error(r.error); return r.state; };

/** A battle at exactly this ratio of your strength to theirs, past every grace period. */
function battle(seed: number, ratio: number): GameState {
  const s = newGame(seed);
  s.day = 500;
  startBattle(s, 'tide', 100);
  s.battle!.line = s.battle!.lineMax = 100 * ratio;
  return s;
}
function fight(s: GameState, answer: Record<string, BattleTactic>): GameState {
  while (!s.battle!.done) s = ok(fightRound(s, answer[s.battle!.next]));
  return s;
}

// Why: Merv wants to see attacks happen and decide the defence, able to win or lose by it.
describe('battles at the walls', () => {
  it('a raid and a beast tide both wait on screen for the patriarch, and the clock stops', () => {
    let s = newGame(60);
    s.events.push({ id: 'v1', kind: 'raid', day: 0, expires: 1, ref: s.rivals[0].id });
    s = advanceDays(s, 5, { interactive: true });
    expect(s.battle?.kind).toBe('raid');
    expect(s.day).toBe(1);
    expect(applyOffline(s, 3600_000).state).toBe(s);

    s = advanceDays(newGame(61), 1);
    s.day = s.calendar.find((c) => c.kind === 'tide')!.opens - 1;
    expect(advanceDays(s, 5, { interactive: true }).battle?.kind).toBe('tide');
  });

  it('reading the enemy wins battles that misreading loses', () => {
    let good = 0, bad = 0;
    for (let i = 1; i <= 60; i++) {
      if (fight(battle(i, 1), { rush: 'hold', spread: 'charge', champion: 'hold' }).battle!.done === 'won') good++;
      if (fight(battle(i, 1), { rush: 'charge', spread: 'hold', champion: 'charge' }).battle!.done === 'won') bad++;
    }
    expect(good).toBeGreaterThan(45);
    expect(bad).toBeLessThan(15);
  });

  it('every help comes from what the sect has, and is spent', () => {
    let s = battle(62, 1);
    Object.assign(s.items, { thunderTalisman: 0, talismanCharge: 1, healPill: 0 });
    s.buildings.array = 0;
    for (const a of ['thunder', 'talisman', 'heal', 'formation'] as const) expect(aidBattle(s, a).ok).toBe(false);
    expect(aidBattle(s, 'ally', s.rivals[2].id).ok).toBe(false);

    Object.assign(s.items, { thunderTalisman: 1, talismanCharge: 2 });
    s.rivals[2].ally = true;
    const before = s.battle!;
    s = ok(aidBattle(ok(aidBattle(ok(aidBattle(s, 'thunder')), 'talisman')), 'ally', s.rivals[2].id));
    expect(s.items.thunderTalisman).toBe(0);
    expect(s.items.talismanCharge).toBe(0);
    expect(s.battle!.foes).toBeLessThan(before.foes);
    expect(s.battle!.ward).toBeGreaterThan(0);
    expect(s.battle!.line).toBeGreaterThan(before.line);
    expect(aidBattle(s, 'ally', s.rivals[2].id).ok).toBe(false);
  });

  it('only a disciple at home can duel, and only when a champion calls', () => {
    const s = battle(63, 1);
    s.battle!.next = 'rush';
    expect(fightRound(s, 'duel', s.disciples[0].id).ok).toBe(false);
    s.battle!.next = 'champion';
    expect(fightRound(s, 'duel', s.disciples[0].id).ok).toBe(true);
    s.disciples[0].injuryDays = 5;
    expect(fightRound(s, 'duel', s.disciples[0].id).ok).toBe(false);
  });

  it('a battle in progress survives saving and loading', () => {
    const s = ok(fightRound(battle(64, 1), 'hold'));
    expect(parseSave(serialize(s, 1)).state.battle).toEqual(s.battle);
  });

  it('a narrow defeat costs, but the sect stands', () => {
    const s = fight(battle(65, 0.7), { rush: 'hold', spread: 'hold', champion: 'hold' });
    expect(s.battle!.done).toBe('lost');
    const after = ok(closeBattle(s));
    expect(after.battle).toBeUndefined();
    expect(after.falls).toBeUndefined();
  });
});

// Why: Merv decided that when the sect is lost, up to five disciples can be saved to rebuild it.
describe('escaping a lost sect', () => {
  const lost = () => {
    const s = battle(70, 0.1);
    const extra = newGame(71);
    extra.disciples.forEach((d, i) => s.disciples.push({ ...d, id: `x${i}`, loyalty: 0 }));
    s.disciples[7].partyId = 'p1';
    s.parties.push({ id: 'p1', target: 'ally', kind: 'job', memberIds: ['x3'], daysLeft: 9, totalDays: 9, title: 'a job', danger: 1, reward: 1 });
    return ok(eldersCommand(s));
  };

  it('exactly the chosen escape, those on the road are safe, the rest die', () => {
    const s = lost();
    expect(s.battle!.done).toBe('fallen');
    expect(closeBattle(s).ok).toBe(false);
    const home = s.disciples.filter((d) => !d.partyId).map((d) => d.id);
    expect(home.length).toBe(7);
    expect(escapeSect(s, home.slice(0, 6)).ok).toBe(false);
    expect(escapeSect(s, []).ok).toBe(false);
    // x0-x2 have no loyalty: being chosen, they stay all the same.
    const chosen = home.slice(-5);
    const after = ok(escapeSect(s, chosen));
    expect(after.disciples.map((d) => d.id).sort()).toEqual([...chosen, 'x3'].sort());
    expect(after.falls).toBe(1);
    expect(after.battle).toBeUndefined();
    expect(advanceDays(after, 20).day).toBe(after.day + 20);
  });

  it('never happens while away', () => {
    let s = newGame(72);
    s.day = 500;
    s.rivals[0].strength = 1e6;
    s.events.push({ id: 'v1', kind: 'raid', day: 500, expires: 501, ref: s.rivals[0].id });
    const n = s.disciples.length;
    s = advanceDays(s, 1, { offline: true });
    expect(s.falls).toBeUndefined();
    expect(s.disciples.length).toBe(n);
  });
});

// Why: Merv found no way to ally. An offer needed relation 60, which no sect ever reached by itself.
describe('alliances', () => {
  it('gifts can bring even the most hostile sect to an oath, which then holds', () => {
    let s = newGame(80);
    const id = s.rivals[0].id;
    const r = () => s.rivals.find((x) => x.id === id)!;
    s.buildings.wall = 20; // strong enough to be respected
    let months = 0;
    while (!allianceNeeds(s, r()).every((n) => n.done) && months++ < 12) {
      s.stones.low = 5000;
      s = ok(sendGift(s, id));
      expect(sendGift(s, id).ok).toBe(false); // one gift a month
      s = advanceDays(s, 30, { offline: true });
      s.stones.low = 5000;
    }
    expect(months).toBeLessThan(12);
    const def = defence(s);
    s = ok(proposeAlliance(s, id));
    expect(defence(s)).toBeGreaterThan(def);
    for (let m = 0; m < 24; m++) { s.stones.low = 5000; s.events = []; s = advanceDays(s, 30, { offline: true }); }
    expect(r().ally).toBe(true);
  });

  it('is refused, with the reason, until they are willing', () => {
    const s = newGame(81);
    s.stones.low = 5000;
    const p = proposeAlliance(s, s.rivals[0].id);
    expect(p.ok).toBe(false);
    expect(!p.ok && p.error).toMatch(/Relation 40/);
  });

  it('answering a raid opens the battle instead of deciding it unseen', () => {
    const s = newGame(82);
    s.events.push({ id: 'v1', kind: 'raid', day: 0, expires: 5, ref: s.rivals[0].id });
    expect(ok(chooseEvent(s, 'v1', 0)).battle?.done).toBeNull();
  });
});

it('years of unwatched play stay sound', () => {
  for (let seed = 90; seed < 94; seed++) {
    const s = advanceDays(newGame(seed), 1000);
    expect(s.day).toBe(1000);
    expect(s.battle).toBeUndefined();
    for (const v of [s.stones.low, s.renown, ...Object.values(s.items), ...s.rivals.map((r) => r.strength)]) expect(Number.isFinite(v)).toBe(true);
  }
});
