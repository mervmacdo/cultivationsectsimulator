import { describe, expect, it } from 'vitest';
import {
  advanceDays, callToArms, callToWalls, finishHaul, newGame, nextBig, planRealm, preps, recruit, sendExplore, sendToJob, sendToRealm, tourneyTeam, workBar,
  type ActionResult, type GameState, type PostId,
} from '..';

const ok = (r: ActionResult): GameState => {
  if (!r.ok) throw new Error(r.error);
  return r.state;
};
const on = (s: GameState, post: PostId) => s.disciples.find((d) => d.post === post)!.id;
const job = { id: 'j1', title: 'Escort', days: 5, danger: 5, reward: { low: 10 } } as unknown as GameState['jobs'][number];

// Why: the player's alchemists kept being sent off, and the pills stopped. Work goes on unless the patriarch says otherwise.
describe('craftsmen stay at their work', () => {
  it('are refused for jobs and exploring, even under a call to arms', () => {
    for (const s of [newGame(3), ok(callToArms(newGame(3)))]) {
      s.jobs = [job];
      s.renown = 1000;
      for (const post of ['alchemist', 'gardener'] as const) {
        expect(sendToJob(s, 'j1', [on(s, post)]).ok).toBe(false);
        expect(sendExplore(s, 'bambooValley', [on(s, post)]).ok).toBe(false);
      }
      expect(sendToJob(s, 'j1', [on(s, 'hunter')]).ok).toBe(true);
    }
  });
  it('join realms and the walls only after a call to arms, which ends with the event', () => {
    const s = advanceDays(newGame(3), 2);
    const rift = s.calendar.find((c) => c.kind === 'realm' && s.day >= c.announce)!;
    const id = on(s, 'alchemist');
    expect(planRealm(s, rift.id, [id]).ok).toBe(false);
    expect(callToWalls(s, id).ok).toBe(false);
    const t = ok(callToArms(s));
    expect(callToWalls(t, id).ok).toBe(true);
    const planned = ok(planRealm(t, rift.id, [id]));
    // Standing down later does not undo a choice already made.
    const later = ok(callToArms(planned));
    later.day = rift.opens;
    expect(ok(sendToRealm(later, rift.id, [id])).disciples.find((d) => d.id === id)!.partyId).toBeTruthy();
    t.haul = { items: {}, stones: 0, memberIds: [], names: [], lines: [], title: '', outcome: '', good: true, given: [] } as unknown as GameState['haul'];
    expect(ok(finishHaul(t, false)).arms).toBe(false);
  });
  it('are free to go when their workshop is gone', () => {
    const s = newGame(3);
    s.jobs = [job];
    s.buildings.alchemy = 0;
    expect(sendToJob(s, 'j1', [on(s, 'alchemist')]).ok).toBe(true);
  });
  it('are never sent by themselves to the tournament', () => {
    const s = newGame(3);
    expect(tourneyTeam(s, undefined).some((d) => workBar(s, d))).toBe(false);
  });
});

// Why: with four disciples, two of them craftsmen, the rule must not leave nobody for the first event.
describe('a new sect', () => {
  it('still has people for the first event, and is told what a call to arms would add', () => {
    for (let seed = 1; seed <= 8; seed++) {
      let s = advanceDays(newGame(seed), 2);
      const free = s.disciples.filter((d) => !workBar(s, d)).length;
      expect(free).toBeGreaterThanOrEqual(2);
      s = ok(recruit(s, s.candidates[0].id));
      const e = nextBig(s)!;
      s = ok(preps(s, e).find((p) => p.id === 'party')!.act(s));
      const going = s.calendar.find((c) => c.id === e.key)!.plan!.ids.length;
      expect(going).toBeGreaterThanOrEqual(2);
      const arms = preps(s, nextBig(s)!).find((p) => p.id === 'arms');
      if (going < e.max!) expect(ok(arms!.act(s)).calendar.find((c) => c.id === e.key)!.plan!.ids.length).toBeGreaterThan(going);
    }
  });
});
