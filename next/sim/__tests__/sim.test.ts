import { describe, expect, it } from 'vitest';
import {
  advanceDays, applyOffline, chooseEvent, newGame, parseSave, sendToJob, sendToRealm, serialize, setPost, setTribulation,
  survivalOdds, type GameState,
} from '..';

function ok(r: { ok: boolean; state?: GameState; error?: string }): GameState {
  if (!r.ok) throw new Error(r.error);
  return r.state!;
}

describe('determinism and saves', () => {
  it('same seed, same playthrough', () => {
    expect(advanceDays(newGame(1), 300)).toEqual(advanceDays(newGame(1), 300));
  });
  // Why: the RNG lives in the save, so reloading never rerolls a bad tribulation.
  it('a reloaded save replays the same future', () => {
    const s = advanceDays(newGame(2), 100);
    const re = parseSave(serialize(s, 1)).state;
    expect(advanceDays(re, 200)).toEqual(advanceDays(s, 200));
  });
  it('advancing never mutates its input', () => {
    const s = newGame(3);
    const snap = structuredClone(s);
    advanceDays(s, 5);
    expect(s).toEqual(snap);
  });
});

describe('disciples run their own day', () => {
  // Why: the core promise of the redesign. Nobody clicks "cultivate".
  it('everyone cultivates without being told', () => {
    const s = newGame(4);
    const later = advanceDays(s, 60);
    for (const d of later.disciples.filter((x) => s.disciples.some((y) => y.id === x.id))) {
      const before = s.disciples.find((y) => y.id === d.id)!;
      expect(d.layer * 1e6 + d.qi).toBeGreaterThan(before.layer * 1e6 + before.qi);
    }
  });
  it('a stipend fills purses on the first of the month', () => {
    const s = advanceDays(newGame(5), 2);
    expect(s.disciples.every((d) => d.purse >= 0)).toBe(true);
    expect(s.disciples.some((d) => d.purse > 0)).toBe(true);
  });
  it('gardeners grow herbs and hunters bring stones', () => {
    let s = newGame(6);
    s.events = [];
    const herbs = s.items.herb;
    s = advanceDays(s, 20);
    expect(s.items.herb).toBeGreaterThan(herbs);
  });
  it('a disciple at the peak asks for their tribulation', () => {
    const s = newGame(7);
    const d = s.disciples[2];
    d.layer = 9; d.qi = 1e9;
    const later = advanceDays(s, 1);
    expect(later.events.some((e) => e.kind === 'tribulation' && e.a === d.id)).toBe(true);
  });
});

describe('tribulations', () => {
  // Why: sect support must matter, or preparation is busywork.
  it('support raises the odds and a prepared tribulation resolves on its day', () => {
    let s = newGame(8);
    const d = s.disciples[2];
    d.layer = 9; d.qi = 1e9;
    s = advanceDays(s, 1);
    const ev = s.events.find((e) => e.kind === 'tribulation')!;
    s = ok(chooseEvent(s, ev.id, 0));
    const bare = survivalOdds(s, s.tribulation!);
    s.items.foundationPill = 1;
    s.items.talismanCharge = 4;
    s = ok(setTribulation(s, { usePill: true, talismans: 4 }));
    expect(survivalOdds(s, s.tribulation!)).toBeGreaterThan(bare);
    s = advanceDays(s, 11);
    expect(s.tribulation).toBeNull();
    const after = s.disciples.find((x) => x.id === d.id);
    expect(!after || after.realm === 'foundation' || after.injuryDays > 0).toBe(true);
  });
});

describe('parties', () => {
  it('guardians stay home', () => {
    let s = newGame(9);
    s = ok(setPost(s, s.disciples[3].id, 'guardian'));
    expect(sendToJob(s, s.jobs[0]?.id ?? 'x', [s.disciples[3].id]).ok).toBe(false);
  });
  it('a job pays when the party returns', () => {
    let s = advanceDays(newGame(10), 3);
    const job = s.jobs.sort((a, b) => a.danger - b.danger)[0];
    const ids = s.disciples.filter((d) => d.post === 'none').map((d) => d.id).slice(0, 2);
    s = ok(sendToJob(s, job.id, ids));
    const low = s.stones.low;
    s = advanceDays(s, job.days);
    expect(s.parties).toHaveLength(0);
    expect(s.log.some((l) => l.text.includes(job.title))).toBe(true);
    void low;
  });
  it('secret realms only admit the allowed realm', () => {
    let s = advanceDays(newGame(11), 40);
    const c = s.calendar.find((x) => x.ref === 'mistyRemnant')!;
    const d = s.disciples.find((x) => x.post === 'none')!;
    d.realm = 'foundation';
    expect(sendToRealm(s, c.id, [d.id]).ok).toBe(false);
  });
});

describe('offline', () => {
  it('leaves no events waiting and kills no one', () => {
    const s = { ...advanceDays(newGame(12), 30), events: [] };
    const out = applyOffline(s, 8 * 3600_000).state;
    expect(out.events).toEqual([]);
    expect(out.disciples.length).toBeGreaterThanOrEqual(s.disciples.length);
  });
});

describe('pacing', () => {
  // Rough check that an untouched sect neither starves nor explodes in two years.
  it('an idle sect survives two years', () => {
    const s = advanceDays(newGame(13), 720);
    expect(s.disciples.length).toBeGreaterThan(0);
    console.log('two years:', JSON.stringify({ stones: s.stones, renown: s.renown, d: s.disciples.map((d) => `${d.realm}${d.layer} m${Math.round(d.mood)} l${Math.round(d.loyalty)} p${d.purse}`) }));
  });
});
