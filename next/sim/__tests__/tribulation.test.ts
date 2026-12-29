import { describe, expect, it } from 'vitest';
import { advanceDays, aidTribulation, beginBreakthrough, breakthroughReady, cancelBreakthrough, parseSave, prepareBreakthrough, serialize, closeTribulation, newGame, tribulationStrike, type GameState } from '..';
import { watchDays } from './watch';

function ok(r: { ok: boolean; state?: GameState; error?: string }): GameState {
  if (!r.ok) throw new Error(r.error);
  return r.state!;
}

function liveTribulation(seed: number): GameState {
  let s = newGame(seed);
  const d = s.disciples[2];
  d.layer = 9; d.qi = 1e9; d.traits = []; d.btChecked = 'qi9'; // past any bottleneck
  s = advanceDays(s, 1);
  return ok(beginBreakthrough(ok(prepareBreakthrough(s, d.id))));
}

// Why: Merv found breakthroughs starting by themselves, ready or not. Only the patriarch's button may start one.
describe('breakthroughs wait for the patriarch', () => {
  const peak = (seed: number) => {
    const s = newGame(seed);
    const d = s.disciples[2];
    Object.assign(d, { layer: 9, qi: 1e9, traits: ['calm'], loyalty: 90, btChecked: 'qi9' });
    return { s: advanceDays(s, 1), id: d.id };
  };

  it('never starts by itself, watched, unwatched or away, even once prepared', () => {
    const { s, id } = peak(25);
    const prepared = ok(prepareBreakthrough(s, id));
    for (const start of [s, prepared]) {
      for (const go of [(x: GameState, n: number) => watchDays(x, n, true), advanceDays, (x: GameState, n: number) => advanceDays(x, n, { offline: true })]) {
        const later = go(start, 90);
        expect(later.day).toBe(start.day + 90);
        expect(later.disciples.find((d) => d.id === id)?.realm ?? 'qi').toBe('qi');
        expect(later.tribulation?.live).toBeUndefined();
      }
    }
  });

  it('is refused until the disciple is ready', () => {
    const s = newGame(26);
    const d = s.disciples[2];
    expect(breakthroughReady(s, d)).toBe(false);
    expect(prepareBreakthrough(s, d.id).ok).toBe(false);
    const p = peak(26);
    p.s.disciples[2].injuryDays = 5;
    expect(prepareBreakthrough(p.s, p.id).ok).toBe(false);
  });

  it('can be put off and taken up again, but not begun while they are hurt', () => {
    const { s, id } = peak(27);
    let p = ok(cancelBreakthrough(ok(prepareBreakthrough(s, id))));
    expect(p.tribulation).toBeNull();
    p = ok(prepareBreakthrough(p, id));
    p.disciples.find((d) => d.id === id)!.injuryDays = 5;
    expect(beginBreakthrough(p).ok).toBe(false);
  });

  it('an older save with a countdown running loads and simply waits', () => {
    const { s, id } = peak(28);
    const raw = JSON.parse(serialize(s, 1));
    raw.version = 9;
    raw.state.tribulation = { discipleId: id, day: s.day + 2, usePill: false, protectorId: null, talismans: 0 };
    raw.state.disciples.find((d: { id: string }) => d.id === id).activity = 'tribulation';
    raw.state.events.push({ id: 'v99', kind: 'tribulation', day: s.day, expires: s.day + 15, a: id });
    const st = parseSave(JSON.stringify(raw)).state;
    expect(st.events.some((e) => e.kind === 'tribulation')).toBe(false);
    const later = watchDays(st, 20);
    expect(later.tribulation?.live).toBeUndefined();
    expect(ok(beginBreakthrough(st)).tribulation!.live).toBeTruthy();
  });
});

describe('live tribulations', () => {
  // Why: Merv wants to watch the tribulation and step in, so it must wait for the player.
  it('starts live and holds the world still until it is over', () => {
    const s = liveTribulation(21);
    expect(s.tribulation?.live?.struck).toBe(0);
    const day = s.day;
    expect(watchDays(s, 5).day).toBe(day);
  });

  it("the patriarch's hand stops a whole strike, once", () => {
    let s = liveTribulation(22);
    const hp = s.tribulation!.live!.hp;
    s = ok(aidTribulation(s, 'patriarch'));
    s = ok(tribulationStrike(s));
    expect(s.tribulation!.live!.hp).toBe(hp);
    expect(aidTribulation(s, 'patriarch').ok).toBe(false);
  });

  it('a healing pill between strikes restores health', () => {
    let s = liveTribulation(23);
    s = ok(tribulationStrike(s));
    const hp = s.tribulation!.live!.hp;
    s.items.healPill = 1;
    s = ok(aidTribulation(s, 'heal'));
    expect(s.tribulation!.live!.hp).toBeGreaterThan(hp);
  });

  it('plays to an end, then the sect carries on', () => {
    let s = liveTribulation(24);
    for (let i = 0; i < 10 && !s.tribulation!.live!.done; i++) s = ok(tribulationStrike(s));
    expect(s.tribulation!.live!.done).not.toBeNull();
    s = ok(closeTribulation(s));
    expect(s.tribulation).toBeNull();
    expect(watchDays(s, 3).day).toBe(s.day + 3);
  });
});
