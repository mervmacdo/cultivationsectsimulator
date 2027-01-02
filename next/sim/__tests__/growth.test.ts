// Healing, the garden's beds, new recipes and rumours: the ways a settled sect still finds something new.
import { describe, expect, it } from 'vitest';
import { ITEMS, PLANTS, RUMOUR, STUDY, advanceDays, bedCount, buyRumour, dropSite, groundFor, healRate, newGame, plantBed, sendExplore, setFetch, siteOf, sourcesOf, treatAll, type GameState } from '..';
import { newRumours } from '../rumours';
import { sprout } from '../garden';
import { partiesDay } from '../parties';
import { discipleDay } from '../ai';

const ok = (r: { ok: boolean; state?: GameState; error?: string }) => { if (!r.ok) throw new Error(r.error); return r.state!; };
const rich = () => { const s = newGame(7); s.stones.low = 50000; s.reveals = []; return s; };

describe('the wounded', () => {
  it('a physician helps before there is an Infirmary, and more once there is one', () => {
    const s = rich();
    expect(healRate(s)).toBe(1);
    s.disciples[1].post = 'healer';
    const bedside = healRate(s);
    expect(bedside).toBeGreaterThan(1);
    s.buildings.infirmary = 1;
    expect(healRate(s)).toBeGreaterThan(bedside + 0.25);
  });

  it('someone with no points and no stones gets a pill from the physician, and only from a physician', () => {
    const day = (physician: boolean) => {
      const s = rich();
      s.items.healPill = 3;
      const d = s.disciples[0];
      Object.assign(d, { injuryDays: 20, contribution: 0, purse: 0 });
      if (physician) s.disciples[1].post = 'healer';
      discipleDay(s, d, false);
      return [d.injuryDays, s.items.healPill];
    };
    expect(day(false)).toEqual([19, 3]);
    expect(day(true)[0]).toBeLessThanOrEqual(10);
    expect(day(true)[1]).toBe(2);
  });

  it('one tap treats the worst hurt first and says who the pills did not reach', () => {
    const s = rich();
    s.items.healPill = 1; s.items.serpentElixir = 0;
    s.disciples[0].injuryDays = 6; s.disciples[1].injuryDays = 20;
    const t = ok(treatAll(s));
    expect(t.disciples[0].injuryDays).toBe(6);
    expect(t.disciples[1].injuryDays).toBe(10);
    expect(t.log[t.log.length - 1].text).toContain('ran out before 1 more');
    expect(treatAll(t).ok).toBe(false);
  });
});

describe('the herb garden', () => {
  it('plants what comes from outside by itself, and it gives more than was planted', () => {
    let s = rich();
    s.items.moonOrchid = 1;
    s.disciples[0].post = 'gardener';
    s = advanceDays(s, 1);
    expect(s.beds?.[0]?.plant).toBe('moonOrchid');
    expect(s.items.moonOrchid).toBe(0);
    s.disciples[0].injuryDays = 0;
    for (let i = 0; i < 200 && !s.items.moonOrchid; i++) { s.reveals = []; s.disciples[0].injuryDays = 0; s.disciples[0].post = 'gardener'; discipleDay(s, s.disciples[0], false); }
    expect(s.items.moonOrchid).toBeGreaterThan(0);
    expect(s.beds?.[0]?.plant).toBe('moonOrchid');
  });

  it('has more beds with every level, and refuses what does not grow', () => {
    const s = rich();
    expect(bedCount(s)).toBe(4);
    s.buildings.garden = 3;
    expect(bedCount(s)).toBe(Object.keys(PLANTS).length); // room for every kind
    s.items.wolfFang = 2; s.items.fireLotus = 1;
    expect(plantBed(s, 0, 'wolfFang').ok).toBe(false);
    expect(plantBed(s, 6, 'fireLotus').ok).toBe(false);
    expect(ok(plantBed(s, 3, 'fireLotus')).items.fireLotus).toBe(0);
  });

  it('a plant dug up on a trip goes to the gardeners at once, and a kind not yet grown comes first', () => {
    const s = rich();
    s.renown = 1000;
    s.disciples[0].post = 'gardener';
    const got = Object.keys(PLANTS).map(() => sprout(s, 1, 'A % comes home.'));
    expect(new Set(got.slice(0, 4)).size).toBe(4); // four beds, four kinds
    expect(s.beds!.map((b) => b.plant)).toEqual(got.slice(0, 4));
    expect(s.items[got[0]!] ?? 0).toBe(got.slice(4).filter((g) => g === got[0]).length); // in the ground, not in a pill
    expect(sprout(s, 0, '%')).toBeUndefined();
  });

  it('a new sect is not handed the rarest plants', () => {
    const s = rich();
    for (let i = 0; i < 40; i++) expect(ITEMS[sprout(s, 1, '%', 'fire')!].value).toBeLessThanOrEqual(60);
  });

  it('comes home from hunts, jobs, explorations and realms alike', () => {
    for (const kind of ['job', 'explore', 'realm'] as const) {
      let n = 0;
      for (let i = 0; i < 30; i++) {
        const s = newGame(100 + i);
        const d = s.disciples[0];
        Object.assign(d, { realm: 'core', layer: 9, partyId: 'p1' });
        s.parties = [{ id: 'p1', kind, target: kind === 'job' ? 'j1' : kind === 'explore' ? 'bambooValley' : 'rift1', memberIds: [d.id], daysLeft: 1, totalDays: 3, title: 'Clear a den', danger: 10, order: 'safe', calls: [] }];
        partiesDay(s, false);
        if (s.log.some((l) => l.text.includes('roots and all'))) n++;
      }
      expect(n, kind).toBeGreaterThan(3);
    }
  });

  it('every plant has a source outside the garden', () => {
    const s = rich();
    for (const id of Object.keys(PLANTS)) expect(sourcesOf(s, id).filter((x) => x.action?.kind !== 'garden').length, id).toBeGreaterThan(0);
  });
});

describe('new pills', () => {
  it('an alchemist works out an unknown recipe in a known number of days once the ingredients are in store', () => {
    const s = rich();
    const d = s.disciples[0];
    d.post = 'alchemist';
    s.policies.pillTargets = {};
    s.items.moonOrchid = 1;
    discipleDay(s, d, false);
    const perDay = s.study!.calmRecipe;
    expect(perDay).toBeGreaterThan(0);
    const days = Math.ceil((STUDY.base + ITEMS.calmRecipe.value * STUDY.perValue) / perDay);
    for (let i = 0; i < days * 2 && !s.items.calmRecipe; i++) { d.injuryDays = 0; discipleDay(s, d, false); }
    expect(s.items.calmRecipe).toBe(1);
  });

  it('one hunter each goes for what has run out; the rest stay at the chosen ground', () => {
    const s = rich();
    s.renown = 1000; s.sectRank = 3; s.policies.huntGround = 'serpentMarsh';
    Object.assign(s.items, { serpentBile: 50, boneMarrow: 9, wolfFang: 0, spiritMushroom: 9 });
    for (const d of s.disciples) { d.post = 'hunter'; d.realm = 'foundation'; d.layer = 9; }
    const at = (x: GameState) => x.disciples.map((d) => groundFor(x, d));
    expect(at(s).filter((g) => g === 'wolfRidge')).toHaveLength(1);
    expect(at(s).filter((g) => g === 'serpentMarsh')).toHaveLength(s.disciples.length - 1);
    expect(at(ok(setFetch(s, false))).every((g) => g === 'serpentMarsh')).toBe(true);
  });
});

describe('rumours', () => {
  const bought = (hollow: boolean) => {
    const s = rich();
    newRumours(s);
    const r = s.rumours!.find((x) => x.kind === 'recipe')!;
    r.place.hollow = hollow;
    r.place.danger = [1, 1];
    return { s: ok(buyRumour(s, r.id)), r };
  };
  const explore = (s0: GameState, id: string) => {
    s0.disciples[0].post = 'none';
    const s = ok(sendExplore(s0, id, [s0.disciples[0].id]));
    const p = s.parties[0];
    p.calls = []; p.daysLeft = 1;
    partiesDay(s, false);
    return s;
  };

  it('costs stones, opens a place, and the recipe promised there comes home to the sect', () => {
    const { s, r } = bought(false);
    expect(s.stones.low).toBe(50000 - r.price);
    expect(siteOf(s, r.id)?.label).toBe(r.place.label);
    const t = explore(s, r.id);
    expect(t.items[r.place.sure![0]]).toBe(1);
    expect(t.sites![r.id]).toBeUndefined(); // one visit only
  });

  it('a false tale wastes the journey but hurts nobody', () => {
    const { s, r } = bought(true);
    const t = explore(s, r.id);
    expect(t.items[r.place.sure![0]] ?? 0).toBe(0);
    expect(t.disciples[0].injuryDays).toBe(0);
    expect(t.sites![r.id]).toBeUndefined();
    expect(t.tales![t.tales!.length - 1].lines.join(' ')).toContain('the tale was false');
  });

  it('holds only a few at a time, and one can be let go', () => {
    let s = rich();
    for (let i = 0; i < RUMOUR.max; i++) { newRumours(s); s = ok(buyRumour(s, s.rumours![0].id)); }
    newRumours(s);
    expect(buyRumour(s, s.rumours![0].id).ok).toBe(false);
    s = ok(dropSite(s, Object.keys(s.sites!)[0]));
    expect(buyRumour(s, s.rumours![0].id).ok).toBe(true);
  });

  it('always has something to sell, even when every recipe is known', () => {
    const s = rich();
    for (const id of Object.keys(ITEMS)) if (ITEMS[id].makes) s.items[id] = 1;
    newRumours(s);
    expect(s.rumours).toHaveLength(3);
    expect(s.rumours!.some((r) => r.kind === 'recipe')).toBe(false);
  });
});
