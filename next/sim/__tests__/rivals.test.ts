import { describe, expect, it } from 'vitest';
import { advanceDays, chooseEvent, eldersCommand, defence, newGame, type GameState } from '..';

function ok(r: { ok: boolean; state?: GameState; error?: string }): GameState {
  if (!r.ok) throw new Error(r.error);
  return r.state!;
}
const push = (s: GameState, kind: string, extra: Record<string, string> = {}) => {
  s.events.push({ id: 'v9', kind, day: s.day, expires: s.day + 10, ...extra });
  return 'v9';
};

// Why: Merv wants rival sects with personalities who remember what you did to them.
describe('rival sects with personality', () => {
  it('every rival has a named patriarch and a temper', () => {
    const s = newGame(50);
    for (const r of s.rivals) {
      expect(r.patriarch).toBeTruthy();
      expect(r.temper).toBeTruthy();
    }
  });

  it('beating back a raid leaves a grudge', () => {
    let s = newGame(51);
    s.rivals[0].strength = 1;
    const id = push(s, 'raid', { ref: s.rivals[0].id });
    s = ok(eldersCommand(ok(chooseEvent(s, id, 0))));
    expect(s.rivals[0].grudge).toBeGreaterThan(0);
  });

  it('an ally adds to your defence', () => {
    const s = newGame(52);
    const before = defence(s);
    s.rivals[2].ally = true;
    expect(defence(s)).toBeGreaterThan(before);
  });
});

// Why: Merv wants hard choices with consequences that last.
describe('hard choices', () => {
  it('paying tribute drains the treasury monthly; refusing brings war', () => {
    let s = newGame(53);
    s.stones.low = 2000;
    let id = push(s, 'tributeDemand', { ref: s.rivals[0].id });
    const paid = ok(chooseEvent(s, id, 0));
    expect(paid.tribute?.months).toBe(6);
    const later = advanceDays(paid, 31);
    expect(later.tribute?.months).toBeLessThan(6);
    s = newGame(53);
    id = push(s, 'tributeDemand', { ref: s.rivals[0].id });
    const refused = ok(chooseEvent(s, id, 1));
    expect(refused.events.some((e) => e.kind === 'raid')).toBe(true);
    expect(refused.rivals[0].grudge).toBeGreaterThanOrEqual(30);
  });

  it('a captured disciple is lost if abandoned and comes home if ransomed', () => {
    const s = newGame(54);
    s.stones.low = 5000;
    const d = s.disciples[0];
    d.partyId = 'captive';
    const id = push(s, 'captured', { ref: s.rivals[0].id, a: d.id });
    const ransomed = ok(chooseEvent(s, id, 0));
    expect(ransomed.disciples.find((x) => x.id === d.id)?.partyId).toBeNull();
    const abandoned = ok(chooseEvent(s, id, 2));
    expect(abandoned.disciples.some((x) => x.id === d.id)).toBe(false);
  });

  it('taking in a runaway gains a gifted disciple and their old sect\'s grudge', () => {
    let s = newGame(55);
    const n = s.disciples.length;
    const id = push(s, 'refugee', { ref: s.rivals[1].id });
    s = ok(chooseEvent(s, id, 0));
    expect(s.disciples.length).toBe(n + 1);
    expect(s.rivals[1].grudge).toBeGreaterThanOrEqual(20);
  });
});
