import { describe, expect, it } from 'vitest';
import { advanceDays, affinity, aptitude, castTechnique, dailyQi, formSignature, newGame, parseSave, power, signatureOptions, type GameState } from '..';

function ok(r: { ok: boolean; state?: GameState; error?: string }): GameState {
  if (!r.ok) throw new Error(r.error);
  return r.state!;
}

describe('every disciple is their own cultivator', () => {
  it('starting disciples have roots and backgrounds', () => {
    for (const d of newGame(5).disciples) {
      expect(d.elements.length).toBeGreaterThan(0);
      expect(d.background).toBeTruthy();
    }
  });

  // Why: Merv wants the same pill or manual to inspire one cultivator and do little for another.
  it('a fire pill or manual favours a fire root over a metal root', () => {
    expect(affinity({ elements: ['fire'] }, 'fire')).toBeGreaterThan(affinity({ elements: ['fire', 'earth'] }, 'fire'));
    expect(affinity({ elements: ['fire', 'earth'] }, 'fire')).toBeGreaterThan(1);
    expect(affinity({ elements: ['metal'] }, 'fire')).toBeLessThan(1); // fire melts metal
    expect(affinity({ elements: ['earth'] }, 'fire')).toBeGreaterThan(1); // fire feeds earth
    expect(affinity({ elements: ['lightning'] }, 'fire')).toBeGreaterThan(1); // variant counts as its parent
  });

  it('the same manual speeds a matching root more than a clashing one', () => {
    const s = newGame(6);
    const a = { ...s.disciples[0], method: 'nineSuns', elements: ['fire' as const] };
    const b = { ...s.disciples[0], method: 'nineSuns', elements: ['metal' as const] };
    expect(dailyQi(s, a)).toBeGreaterThan(dailyQi(s, b) * 1.3);
  });

  it("upbringing changes how well they work a post", () => {
    const d = newGame(7).disciples[0];
    const herbalist = { ...d, background: 'herbalist' as const, elements: ['earth' as const] };
    const miner = { ...d, background: 'miner' as const, elements: ['earth' as const] };
    expect(aptitude(herbalist, 'gardener')).toBeGreaterThan(aptitude(miner, 'gardener'));
  });

  it('a signature skill needs Foundation and then changes them', () => {
    let s = newGame(8);
    const d0 = { ...s.disciples[0], talent: 'sword' as const, background: 'swordClan' as const, traits: ['brave' as const] };
    s.disciples[0] = d0;
    const id = d0.id;
    expect(formSignature(s, id, 'attack', 'Test Blade').ok).toBe(false);
    s.disciples[0].realm = 'foundation';
    expect(signatureOptions(s.disciples[0]).map((o) => o.kind)).toContain('attack');
    const before = power(s, s.disciples[0]);
    s = ok(formSignature(s, id, 'attack', 'Test Blade'));
    expect(s.disciples[0].signature?.name).toBe('Test Blade');
    expect(power(s, s.disciples[0])).toBe(before); // a technique does nothing until it is cast
    s.disciples[0].spirit = 1000;
    s = ok(castTechnique(s, id, 'sig'));
    expect(power(s, s.disciples[0])).toBeGreaterThan(before);
    expect(formSignature(s, id, signatureOptions(s.disciples[0])[1].kind, 'Again').ok).toBe(false);
  });

  // Why: Merv saw every disciple offered the same three skills. Paths must come from who they are.
  it('different disciples are offered different paths', () => {
    const base = newGame(10).disciples[0];
    const herbalist = { ...base, talent: 'alchemy' as const, background: 'herbalist' as const, elements: ['wood' as const], traits: ['kind' as const] };
    const thunder = { ...base, talent: 'sword' as const, background: 'swordClan' as const, elements: ['lightning' as const], traits: ['brave' as const] };
    const a = signatureOptions(herbalist).map((o) => o.kind);
    const b = signatureOptions(thunder).map((o) => o.kind);
    expect(a).toContain('herbWhisper');
    expect(b).toContain('thunderBody');
    expect(a).not.toEqual(b);
  });

  it('a herb whisperer grows more herbs than a plain gardener', () => {
    const grow = (withSig: boolean) => {
      const s = newGame(11);
      const d = s.disciples[0];
      d.post = 'gardener';
      d.signature = withSig ? { kind: 'herbWhisper', name: 'x', element: 'wood', day: 0, value: 60 } : null;
      d.realm = 'foundation'; // enough qi to keep it cast
      const before = s.items.herb ?? 0;
      return (advanceDays(s, 60).items.herb ?? 0) - before;
    };
    expect(grow(true)).toBeGreaterThan(grow(false));
  });

  it('a skill from before unique paths can be chosen again, once', () => {
    let s = newGame(12);
    const d = s.disciples[0];
    d.realm = 'foundation';
    d.signature = { kind: 'attack', name: 'Old', element: 'fire', day: 0 };
    const k = signatureOptions(d)[0].kind;
    s = ok(formSignature(s, d.id, k, ''));
    expect(s.disciples[0].signature?.value).toBeGreaterThan(0);
    expect(formSignature(s, d.id, k, '').ok).toBe(false);
  });

  it('old saves gain roots and backgrounds, the same way each load', () => {
    const s = newGame(9);
    const old = structuredClone(s) as unknown as { version: number; disciples: Record<string, unknown>[]; candidates: Record<string, unknown>[] };
    old.version = 1;
    for (const d of [...old.disciples, ...old.candidates]) { delete d.elements; delete d.background; delete d.signature; }
    const text = JSON.stringify({ version: 1, savedAt: 0, speed: 1, state: old });
    const a = parseSave(text).state;
    const b = parseSave(text).state;
    expect(a.disciples[0].elements.length).toBeGreaterThan(0);
    expect(a.disciples[0].signature).toBeNull();
    expect(a.disciples).toEqual(b.disciples);
  });
});
