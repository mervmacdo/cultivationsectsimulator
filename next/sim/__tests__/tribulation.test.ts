import { describe, expect, it } from 'vitest';
import { advanceDays, aidTribulation, chooseEvent, closeTribulation, newGame, tribulationStrike, type GameState } from '..';

function ok(r: { ok: boolean; state?: GameState; error?: string }): GameState {
  if (!r.ok) throw new Error(r.error);
  return r.state!;
}

function liveTribulation(seed: number): GameState {
  let s = newGame(seed);
  const d = s.disciples[2];
  d.layer = 9; d.qi = 1e9; d.traits = []; d.btChecked = 'qi9'; // past any bottleneck
  s = advanceDays(s, 1);
  const ev = s.events.find((e) => e.kind === 'tribulation')!;
  s = ok(chooseEvent(s, ev.id, 0));
  return advanceDays(s, 20, { interactive: true });
}

describe('live tribulations', () => {
  // Why: Merv wants to watch the tribulation and step in, so it must wait for the player.
  it('starts live and holds the world still until it is over', () => {
    const s = liveTribulation(21);
    expect(s.tribulation?.live?.struck).toBe(0);
    const day = s.day;
    expect(advanceDays(s, 5, { interactive: true }).day).toBe(day);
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
    expect(advanceDays(s, 3, { interactive: true }).day).toBe(s.day + 3);
  });
});
