// A simple greedy bot player, used to probe pacing. Not a test file itself.
import { partyPower, SITES, newGame, advanceDay, sendExpedition, startBuilding, recruit, brew, giveQiPill, canBreakthrough, status, buildCost, capacity, RECRUIT_COST } from '..';
import type { GameState } from '..';

export function botDaysToFirstAttempt(seed: number, maxDays = 2000): { days: number; state: GameState } {
  let s = newGame(seed);
  for (let i = 0; i < maxDays; i++) {
    if (s.disciples.some(canBreakthrough)) return { days: s.day, state: s };
    // Build array, then alchemy
    for (const b of ['gatheringArray', 'alchemyRoom', 'mainHall'] as const) {
      if (!s.construction && s.resources.stones > buildCost(s, b) + 60) {
        const r = startBuilding(s, b); if (r.ok) s = r.state;
      }
    }
    if (s.disciples.length < capacity(s) && s.resources.stones > RECRUIT_COST + 80 && s.candidates.length) {
      const best = [...s.candidates].sort((a, b) => ['mortal','common','good','heavenly'].indexOf(b.root) - ['mortal','common','good','heavenly'].indexOf(a.root))[0];
      const r = recruit(s, best.id); if (r.ok) s = r.state;
    }
    if (s.buildings.alchemyRoom > 0 && s.resources.herbs >= 5) { const r = brew(s, 'qiGathering'); if (r.ok) s = r.state; }
    // Top disciple cultivates with pills; others go to the woods.
    const sorted = [...s.disciples].sort((a, b) => b.layer - a.layer);
    const top = sorted[0];
    if (top && s.pills.qiGathering > 0 && top.qiPillDays === 0 && status(top) === 'cultivating') { const r = giveQiPill(s, top.id); if (r.ok) s = r.state; }
    const idle = sorted.slice(1).filter((d) => status(d) === 'cultivating');
    // Send the strongest viable party to the richest site it can beat comfortably.
    for (const site of ['beastRidge', 'abandonedMine', 'mistyWoods'] as const) {
      const party = idle.slice(0, 4);
      if (party.length && partyPower(s, party) >= SITES[site].danger * 1.3) {
        const r = sendExpedition(s, site, party.map((d) => d.id)); if (r.ok) s = r.state;
        break;
      }
    }
    s = advanceDay(s);
  }
  return { days: -1, state: s };
}

