// The world outside the sect gate: site discovery, the Region tier, rival sects, and the
// standing orders elders carry out each day. All mutate s; called from advance.step.
import {
  AUTO_HEAL_MIN_DAYS, CHAMPION_SHARE, DESERTION_RENOWN, ELDER_LAYER, HOSTILE_RELATION, MAX_PARTY, POACH_CHANCE,
  RECRUIT_COST, RECRUIT_RESERVE, REGION_RENOWN, RIVALS, SITES, TOURNAMENT_DAY, TOURNAMENT_PRIZES, DAYS_PER_YEAR,
} from './config';
import { chance, pick, rand } from './rng';
import { brewCost, capacity, disciplePower, partyPower, status } from './rules';
import { log, newId } from './state';
import type { Disciple, GameState, Root, SiteId } from './types';

const ROOT_RANK: Record<Root, number> = { mortal: 0, common: 1, good: 2, heavenly: 3 };
export const ALL_SITES = Object.keys(SITES) as SiteId[];

export function isElder(d: Disciple): boolean {
  return d.realm !== 'qi' || d.layer >= ELDER_LAYER;
}
export function elders(s: GameState): Disciple[] {
  return s.disciples.filter(isElder);
}

/** Sum of the five strongest disciples: what rivals measure you by. */
export function sectStrength(s: GameState): number {
  return s.disciples
    .map((d) => disciplePower(s, d))
    .sort((a, b) => b - a)
    .slice(0, 5)
    .reduce((a, b) => a + b, 0);
}

export function relationLabel(r: number): string {
  if (r <= -50) return 'Sworn enemies';
  if (r <= HOSTILE_RELATION) return 'Hostile';
  if (r < 30) return 'Neutral';
  if (r < 60) return 'Friendly';
  return 'Allied';
}

export function tickWorld(s: GameState, offline: boolean): void {
  // Discovery: scouts find new sites as renown spreads.
  for (const id of ALL_SITES) {
    const site = SITES[id];
    if (s.discovered.includes(id)) continue;
    const ok = site.tier === 'region' ? s.tier === 'region' : s.renown >= site.unlockRenown;
    if (ok) {
      s.discovered.push(id);
      log(s, `Scouts discover ${site.label}. It is marked on the map.`, 'good');
    }
  }
  // Region tier
  if (s.tier === 'local' && s.renown >= REGION_RENOWN && s.disciples.some((d) => d.realm === 'foundation')) {
    s.tier = 'region';
    log(s, `The fog lifts. ${s.sectName} is known across the region.`, 'good');
  }

  // Rivals grow, and relations drift back toward each sect's nature.
  for (const r of s.rivals) {
    r.strength += RIVALS[r.id].growth;
    r.relation += (RIVALS[r.id].relation - r.relation) * 0.005;
  }

  // Poaching, monthly, never while you're away.
  if (!offline && s.day % 30 === 15) {
    for (const r of s.rivals.filter((x) => x.relation <= HOSTILE_RELATION)) {
      const unhappy = s.disciples.filter((d) => d.loyalty < 40 && !d.expeditionId);
      if (!unhappy.length || !chance(s, POACH_CHANCE)) continue;
      const d = pick(s, unhappy);
      if (d.treasureId) d.treasureId = null;
      s.disciples = s.disciples.filter((x) => x !== d);
      s.renown = Math.max(0, s.renown + DESERTION_RENOWN);
      log(s, `${r.name} lures ${d.name} away with promises. Loyalty matters.`, 'bad');
    }
  }

  // The yearly tournament.
  if (s.day % DAYS_PER_YEAR === TOURNAMENT_DAY && s.disciples.length) {
    const roll = () => 0.85 + rand(s) * 0.3;
    const entries = [
      { name: s.sectName, you: true, score: sectStrength(s) * roll() },
      ...s.rivals.map((r) => ({ name: r.name, you: false, score: r.strength * CHAMPION_SHARE * 2.5 * roll() })),
    ].sort((a, b) => b.score - a.score);
    const place = entries.findIndex((e) => e.you);
    const prize = TOURNAMENT_PRIZES[place];
    s.renown = Math.max(0, s.renown + prize.renown);
    s.resources.stones += prize.stones;
    log(
      s,
      `Valley Tournament: ${entries.map((e, i) => `${i + 1}. ${e.name}`).join(', ')}. ` +
        (prize.renown >= 0 ? `+${prize.renown} renown` : `${prize.renown} renown`) +
        (prize.stones ? `, +${prize.stones} stones.` : '.'),
      place === 0 ? 'good' : place === entries.length - 1 ? 'bad' : 'info',
    );
  }
}

/** Standing orders. Pill orders need an Alchemy Room; gathering and recruiting need an elder. */
export function tickOrders(s: GameState): void {
  const o = s.orders;
  for (const [pill, target] of [['qiGathering', o.qiPillStock], ['healing', o.healingPillStock]] as const) {
    for (let i = 0; i < 5 && s.pills[pill] < target && s.buildings.alchemyRoom >= 1; i++) {
      const cost = brewCost(s, pill);
      if (s.resources.herbs < cost) break;
      s.resources.herbs -= cost;
      s.pills[pill]++;
    }
  }
  if (o.autoHeal) {
    for (const d of s.disciples) {
      if (s.pills.healing < 1) break;
      if (d.injuryDays >= AUTO_HEAL_MIN_DAYS && !d.expeditionId) {
        s.pills.healing--;
        d.injuryDays = Math.ceil(d.injuryDays / 2);
        log(s, `Standing order: ${d.name} is given a Healing Pill.`, 'info');
      }
    }
  }
  if (!elders(s).length) return;

  if (o.recruitMinRoot) {
    for (const c of [...s.candidates]) {
      if (ROOT_RANK[c.root] < ROOT_RANK[o.recruitMinRoot]) continue;
      if (s.disciples.length >= capacity(s) || s.resources.stones < RECRUIT_COST + RECRUIT_RESERVE) break;
      s.resources.stones -= RECRUIT_COST;
      s.candidates = s.candidates.filter((x) => x !== c);
      s.disciples.push(c);
      log(s, `Standing order: ${c.name} is recruited.`, 'good');
    }
  }

  const siteId = o.idleSite;
  if (siteId && s.discovered.includes(siteId) && !s.expeditions.some((x) => x.auto)) {
    const site = SITES[siteId];
    // Weakest first, so the elders keep cultivating; stop once the party can handle it.
    const pool = s.disciples
      .filter((d) => status(d) === 'cultivating' && !isElder(d))
      .sort((a, b) => disciplePower(s, a) - disciplePower(s, b));
    const party: Disciple[] = [];
    for (const d of pool) {
      if (party.length >= MAX_PARTY) break;
      party.push(d);
      if (partyPower(s, party) >= site.danger * 1.1) break;
    }
    if (party.length && partyPower(s, party) >= site.danger * 1.1) {
      const e = { id: newId(s, 'e'), siteId, memberIds: party.map((d) => d.id), daysLeft: site.days, auto: true };
      s.expeditions.push(e);
      for (const d of party) d.expeditionId = e.id;
      log(s, `Standing order: ${party.map((d) => d.name).join(', ')} set out for ${site.label}.`, 'info');
    }
  }
}
