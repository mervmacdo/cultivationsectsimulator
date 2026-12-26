import { describe, expect, it } from 'vitest';
import { advanceDays, castTechnique, chooseEvent, maxSpirit, newGame, parseSave, techCost, techDays, type GameState } from '..';
import { cast } from '../techniques';
import { foundStones, payOwn, shareTreasures } from '../spoils';

function ok(r: { ok: boolean; state?: GameState; error?: string }): GameState {
  if (!r.ok) throw new Error(r.error);
  return r.state!;
}

function foundationSword(seed: number, value = 30) {
  const s = newGame(seed);
  const d = s.disciples[0];
  d.realm = 'foundation';
  d.layer = 1;
  d.traits = [];
  d.signature = { kind: 'attack', name: 'Test Blade', element: 'metal', day: 0, value };
  d.spirit = maxSpirit(d);
  return { s, d };
}

// Why: Merv's rule is that a skill is performed, costs spiritual qi, and lasts a limited time.
describe('techniques cost qi and wear off', () => {
  it('casting spends qi, and the effect ends after its days', () => {
    const { s, d } = foundationSword(1);
    const before = d.spirit;
    let st = ok(castTechnique(s, d.id, 'sig'));
    const me = st.disciples[0];
    expect(me.spirit).toBe(before - techCost(me, 'sig'));
    expect(me.tech.sig.left).toBe(techDays(me, 'sig'));
    me.post = 'none';
    st = advanceDays(st, techDays(me, 'sig') + 1);
    expect(st.disciples[0].tech.sig.left).toBe(0);
  });

  it('cannot be cast without enough qi', () => {
    const { s, d } = foundationSword(2);
    d.spirit = 5;
    expect(castTechnique(s, d.id, 'sig').ok).toBe(false);
  });

  it('a stronger skill costs more qi; a higher realm and practice make it last longer', () => {
    const weak = foundationSword(3, 30).d;
    const strong = foundationSword(3, 60).d;
    expect(techCost(strong, 'sig')).toBeGreaterThan(techCost(weak, 'sig'));
    const core = { ...strong, realm: 'core' as const, tech: { sig: { lvl: 6, uses: 0, left: 0 } } };
    expect(techDays(core, 'sig')).toBeGreaterThan(techDays(strong, 'sig'));
    expect(techCost(core, 'sig')).toBeLessThan(techCost(strong, 'sig'));
  });

  it('practice raises the technique level', () => {
    const { s, d } = foundationSword(4);
    for (let i = 0; i < 6; i++) {
      d.spirit = 1000;
      d.tech.sig && (d.tech.sig.left = 0);
      cast(s, d, 'sig');
    }
    expect(d.tech.sig.lvl).toBe(2);
  });

  it('a library technique lasts longer for a root of its element', () => {
    const { d } = foundationSword(5);
    const metal = { ...d, skills: ['flyingSword'], elements: ['metal' as const] };
    const wood = { ...d, skills: ['flyingSword'], elements: ['wood' as const] };
    expect(techDays({ ...metal, realm: 'core' }, 'flyingSword')).toBeGreaterThan(techDays({ ...wood, realm: 'core' }, 'flyingSword'));
  });

  it('hunters cast their fighting technique by themselves', () => {
    const { s, d } = foundationSword(6);
    d.post = 'hunter';
    const st = advanceDays(s, 30);
    const t = st.disciples[0].tech.sig;
    expect(t && t.uses + (t.lvl - 1) * 6).toBeGreaterThan(0);
    expect(st.disciples[0].spirit).toBeLessThanOrEqual(maxSpirit(st.disciples[0]));
  });
});

// Why: Merv's rule is that disciples hand in 60% of what they find and keep 40%, choosing their treasures.
describe("the disciple's share", () => {
  it('stones: the sect gets 60%, the finder 40%', () => {
    const { s, d } = foundationSword(7);
    const low = s.stones.low;
    d.purse = 0;
    foundStones(s, [d], 'low', 100);
    expect(s.stones.low - low).toBe(60);
    expect(d.purse).toBe(40);
  });

  it('treasures: they keep 40% and pick the one they want', () => {
    const { s, d } = foundationSword(8);
    d.weapon = null;
    d.share = 0;
    const kept = shareTreasures(s, [d], ['herb', 'herb', 'jadeSword', 'herb', 'herb']);
    expect(kept.length).toBe(2);
    expect(d.weapon).toBe('jadeSword');
  });

  it('they pay from their own purse when contribution runs short', () => {
    const { s, d } = foundationSword(9);
    d.contribution = 0;
    d.purse = 500;
    expect(payOwn(s, d, 100)).toBe('stones');
    expect(d.purse).toBe(400);
  });

  it('with points saved up they ask the patriarch for a boon', () => {
    let { s, d } = foundationSword(10);
    d.contribution = 5000;
    s.items.jadeSword = 1;
    d.weapon = null;
    let ev;
    for (let i = 0; i < 400 && !ev; i++) {
      s = advanceDays(s, 1);
      ev = s.events.find((e) => e.kind === 'boon');
    }
    expect(ev).toBeTruthy();
    const pts = s.disciples.find((x) => x.id === d.id)!.contribution;
    s = ok(chooseEvent(s, ev!.id, 0));
    expect(s.disciples.find((x) => x.id === d.id)!.contribution).toBe(pts - 200);
  });
});

it('old saves gain a qi pool and an empty share', () => {
  const s = newGame(11);
  const old = structuredClone(s) as unknown as { disciples: Record<string, unknown>[]; candidates: Record<string, unknown>[] };
  for (const d of [...old.disciples, ...old.candidates]) { delete d.spirit; delete d.tech; delete d.bag; delete d.share; }
  const st = parseSave(JSON.stringify({ version: 2, savedAt: 0, speed: 1, state: old })).state;
  expect(st.disciples[0].spirit).toBe(maxSpirit(st.disciples[0]));
  expect(st.disciples[0].bag).toEqual([]);
});
