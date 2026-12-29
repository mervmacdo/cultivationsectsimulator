// A stand-in player for the core loop: gets ready for each big event with the buttons on the "Next event" screen.
import {
  advanceDays, bigEvents, canUse, chooseEvent, closeBattle, closeSkirmish, duelOdds, escapeSect, escapees, eventOdds, eventView, fightRound, finishHaul,
  giveFromHaul, isAvailable, nextBig, newGame, preps, recruit, seenIt, type ActionResult, type GameState,
} from '..';

export interface Beat { day: number; what: string; odds: number; outcome: string }

const go = (s: GameState, r: ActionResult) => (r.ok ? r.state : s);

/** effort: 0 = never prepares, 1 = only chooses who goes, 2 = uses every preparation it can afford. */
export function playLoop(seed: number, days: number, effort: 0 | 1 | 2): { s: GameState; beats: Beat[] } {
  let s = newGame(seed);
  const beats: Beat[] = [];
  let odds = 0;
  for (let guard = 0; s.day < days && guard < days * 30; guard++) {
    if (s.reveals?.length) { s = go(s, seenIt(s)); continue; }
    if (s.skirmish) { s = go(s, closeSkirmish(s)); continue; }
    if (s.haul) {
      beats.push({ day: s.day, what: s.haul.title, odds, outcome: s.haul.outcome });
      if (effort === 2) for (const id of Object.keys(s.haul.items)) {
        const d = s.disciples.find((x) => canUse(x, id));
        if (d) s = go(s, giveFromHaul(s, d.id, id));
      }
      s = go(s, finishHaul(s, false));
      continue;
    }
    if (s.battle) {
      const b = s.battle;
      if (b.done === 'fallen') s = go(s, escapeSect(s, escapees(s).slice(0, 5).map((d) => d.id)));
      else if (b.done) s = go(s, closeBattle(s));
      else {
        const best = s.disciples.filter(isAvailable).sort((x, y) => duelOdds(s, y) - duelOdds(s, x))[0];
        const duel = b.next === 'champion' && best && duelOdds(s, best) >= 0.4;
        s = go(s, fightRound(s, effort < 2 ? 'hold' : duel ? 'duel' : b.next === 'spread' ? 'charge' : 'hold', duel ? best.id : undefined));
      }
      continue;
    }
    const call = s.events.find((e) => e.kind === 'call' || e.kind === 'raid');
    if (call) {
      const v = eventView(s, call);
      const i = v.options.findIndex((o) => !o.disabled);
      s = go(s, chooseEvent(s, call.id, Math.max(0, i)));
      if (s.events.some((e) => e.id === call.id)) s = advanceDays(s, 1, { interactive: true });
      continue;
    }
    const e = nextBig(s);
    if (e && effort) {
      const list = preps(s, e).filter((p) => p.first || (effort === 2 && s.stones.low > 60));
      if (list.length) { const n = go(s, list[0].act(s)); if (n !== s) { s = n; continue; } }
      if (e.opens - s.day <= 1) odds = eventOdds(s, e).win;
    }
    if (effort === 2 && s.candidates.length && s.stones.low > 150 && s.disciples.length < 7) { s = go(s, recruit(s, s.candidates[0].id)); }
    s = advanceDays(s, 1, { interactive: true });
  }
  void bigEvents;
  return { s, beats };
}
