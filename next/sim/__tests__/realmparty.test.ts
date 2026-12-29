// Why: Merv chose a party for a realm, left the screen, and on the day nobody went; once open there was no way to send one.
import { describe, expect, it } from 'vitest';
import { advanceDays, newGame, parseSave, planRealm, sendToRealm, serialize, type GameState } from '..';

const misty = (s: GameState) => s.calendar.find((c) => c.ref === 'mistyRemnant')!;
function announced(seed = 11) {
  const s = advanceDays(newGame(seed), 20);
  const free = s.disciples.filter((d) => d.realm === 'qi' && !d.hallElder && !['guardian', 'gate'].includes(d.post)).slice(0, 2);
  expect(free.length).toBe(2);
  for (const d of free) { d.post = 'none'; d.injuryDays = 0; d.loyalty = 90; }
  return { s, ids: free.map((d) => d.id) };
}
const ok = (r: ReturnType<typeof planRealm>) => { if (!r.ok) throw new Error(r.error); return r.state; };
const inside = (s: GameState) => s.parties.find((p) => p.target === 'mistyRemnant');

describe('realm party', () => {
  it('a chosen party survives saving and leaves on the opening day, for the realm\'s full stay', () => {
    const { s, ids } = announced();
    const kept = parseSave(serialize(ok(planRealm(s, misty(s).id, ids, 'safe')), 1)).state;
    const before = advanceDays(kept, misty(s).opens - s.day - 1);
    expect(inside(before)).toBeUndefined(); // home and working until then
    const p = inside(advanceDays(before, 1))!;
    expect(p.memberIds).toEqual(ids);
    expect(p.order).toBe('safe');
    expect(p.daysLeft).toBe(8);
  });
  it('leaves while the player is away too', () => {
    const { s, ids } = announced();
    const out = advanceDays(ok(planRealm(s, misty(s).id, ids)), misty(s).opens - s.day, { offline: true });
    expect(inside(out)?.memberIds).toEqual(ids);
  });
  it('someone hurt stays behind and the rest go', () => {
    const { s, ids } = announced();
    const day = advanceDays(ok(planRealm(s, misty(s).id, ids)), misty(s).opens - s.day - 1);
    day.disciples.find((d) => d.id === ids[0])!.injuryDays = 9;
    const out = advanceDays(day, 1);
    expect(inside(out)?.memberIds).toEqual([ids[1]]);
    expect(out.news!.some((n) => n.text.includes('Not able to go'))).toBe(true);
  });
  it('can be chosen and sent while the realm is open, once', () => {
    const { s, ids } = announced();
    const open = advanceDays(s, misty(s).opens - s.day + 2);
    for (const d of open.disciples) d.injuryDays = 0;
    const id = misty(open).id;
    const held = advanceDays(ok(planRealm(open, id, ids)), 1);
    expect(inside(held)).toBeUndefined(); // still picking: nobody runs off half chosen
    const sent = ok(sendToRealm(held, id, ids));
    expect(inside(sent)?.memberIds).toEqual(ids);
    expect(sendToRealm({ ...sent, parties: [] }, id, ids).ok).toBe(false);
  });
  it('picks made while open are never wasted: they leave on the last day', () => {
    const { s, ids } = announced();
    const open = advanceDays(s, misty(s).opens - s.day + 2);
    const c = misty(open);
    for (const d of open.disciples) d.injuryDays = 0;
    expect(inside(advanceDays(ok(planRealm(open, c.id, ids)), c.closes - 1 - open.day))?.memberIds).toEqual(ids);
  });
  it('a realm nobody entered waits for a player who is away, but seals on one who is watching', () => {
    const { s } = announced();
    const days = misty(s).closes - s.day + 20;
    const away = advanceDays(s, days, { offline: true });
    expect(misty(away).closes - away.day).toBe(10); // time to choose, not a door slamming
    expect(misty(away).opens).toBeLessThan(away.day);
    expect(misty(advanceDays(s, days)).opens).toBeGreaterThan(s.day + days);
  });
});
