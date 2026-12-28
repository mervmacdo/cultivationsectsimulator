// Parties away from the sect: secret realms, jobs, steward errands. Resolved when they return.
import { BOTTLENECK, EXPLORE_SITES, GRUDGE, ITEMS, OUTCOMES, PERMADEATH, REALM_RIVALRY, SECRET_REALMS } from './data';
import { chance, pick, rand, randInt } from './rng';
import { partyPower } from './rules';
import { foundStones, shareTreasures } from './spoils';
import { breakBottleneck, tryBreak } from './bottleneck';
import { isActive, readyFor } from './techniques';
import { gain, pay } from './stones';
import { addItem, injure, log, pushNews, takeItem } from './state';
import { sig } from './persona';
import { progressAmbition } from './ai';
import type { Disciple, GameState, Party } from './types';

export function partiesDay(s: GameState, offline: boolean): void {
  for (const p of [...s.parties]) {
    if (--p.daysLeft > 0) continue;
    s.parties = s.parties.filter((x) => x !== p);
    const members = p.memberIds.map((id) => s.disciples.find((d) => d.id === id)).filter((d): d is Disciple => !!d);
    for (const d of members) d.partyId = null;
    if (!members.length) continue;
    if (p.kind === 'errand') errand(s, p, members[0]);
    else fight(s, p, members, offline);
  }
}

function errand(s: GameState, p: Party, steward: Disciple): void {
  if (chance(s, 0.05)) {
    log(s, `${steward.name} was robbed on the road home and returns empty-handed.`, 'bad');
    return;
  }
  const bought: string[] = [];
  for (const line of p.shopping ?? []) {
    const offer = s.market.find((m) => m.item === line.item);
    if (!offer) continue;
    let n = 0;
    while (n < line.qty && pay(s, offer.price)) n++;
    if (n) {
      addItem(s, line.item, n);
      bought.push(`${n} ${ITEMS[line.item].label}`);
    }
  }
  log(s, bought.length ? `${steward.name} returns from market with ${bought.join(', ')}.` : `${steward.name} found nothing affordable on the list.`, 'info');
  steward.contribution += 3;
}

function fight(s: GameState, p: Party, members: Disciple[], offline: boolean): void {
  const site = p.kind === 'explore' ? EXPLORE_SITES[p.target] : null;
  const realm = p.kind === 'realm' ? SECRET_REALMS[p.target] : site;
  const firstVisit = !!site && !(s.explored ?? []).includes(p.target);
  if (firstVisit) s.explored = [...(s.explored ?? []), p.target];
  const danger = realm ? randInt(s, realm.danger[0], realm.danger[1]) : (p.danger ?? 50);
  const label = realm ? realm.label : (p.title ?? 'the job');
  for (const d of members) {
    readyFor(s, d, 'fight');
    readyFor(s, d, 'loot');
  }
  const ratio = (partyPower(s, members, realm?.element) * (0.8 + rand(s) * 0.4)) / danger;
  const o = OUTCOMES.find((x) => ratio >= x.min)!;
  const talismans = Math.min(members.length, s.items.talismanCharge ?? 0);
  takeItem(s, 'talismanCharge', talismans);

  // Loot
  const found: string[] = [];
  if (realm) {
    const st = Math.round(randInt(s, realm.loot.stones[0], realm.loot.stones[1]) * o.loot);
    const sect = foundStones(s, members, realm.loot.grade, st);
    if (st) found.push(`${st} ${realm.loot.grade}-grade stones (${sect} to the sect)`);
    const lucky = members.some((d) => sig(d, 'fortune') && chance(s, sig(d, 'fortune') / 100));
    let picks = Math.round(realm.loot.picks * o.loot) + (lucky && o.loot > 0 ? 1 : 0) + (firstVisit && o.loot > 0 ? 1 : 0);
    if (firstVisit && o.loot > 0) found.push('a first explorer\'s find');
    // Another sect's party is inside too: whoever is stronger takes the better treasure.
    if (!site && o.loot > 0 && chance(s, REALM_RIVALRY)) {
      const r = pick(s, s.rivals.filter((x) => !x.ally));
      if (r) {
        const mine = partyPower(s, members, realm.element) * (0.8 + rand(s) * 0.4);
        if (mine >= r.strength * (r.temper === 'proud' ? 0.45 : 0.35)) {
          picks++;
          r.grudge = Math.min(100, (r.grudge ?? 0) + GRUDGE.realm);
          found.push(`a treasure won from a ${r.name} party`);
        } else {
          picks = Math.max(0, picks - 1);
          for (const d of members) if (chance(s, 0.3)) injure(d, randInt(s, 5, 12));
          found.push(`(a ${r.name} party beat them to one treasure)`);
        }
      }
    }
    const items: string[] = [];
    for (let i = 0; i < picks; i++) items.push(pick(s, realm.loot.items));
    found.push(...items.map((id) => ITEMS[id].label));
    const kept = shareTreasures(s, members, items);
    if (kept.length) found.push(`kept as their 40%: ${kept.join(', ')}`);
  } else if (p.reward) {
    const greedy = members.some((d) => d.traits.includes('greedy')) ? 0.85 : 1;
    const st = Math.round(p.reward * o.loot * greedy);
    gain(s, 'low', st);
    found.push(`${st} stones`);
    if (p.extra && o.loot >= 1) {
      addItem(s, p.extra.item, p.extra.qty);
      found.push(`${p.extra.qty} ${ITEMS[p.extra.item].label}`);
    }
  }
  if (o.loot >= 1) s.renown += site ? 5 : realm ? 10 : 2;
  log(s, `${o.label} at ${label}: ${members.map((d) => d.name).join(', ')}. ${found.length ? `Brought back ${found.join(', ')}.` : 'Nothing gained.'}`, o.loot >= 1 ? (realm ? 'big' : 'good') : 'bad');
  pushNews(s, o.loot >= 1 ? '🎉' : '🩸', `${o.label} at ${label}: ${members.map((d) => d.name).join(', ')} come home. ${found.length ? `Brought back ${found.join(', ')}.` : 'Nothing gained.'}`);

  for (const d of members) {
    if (p.target === 'wander') {
      if (o.loot >= 0.5) breakBottleneck(s, d, 'on their journey through the wilds');
    } else if (o.loot >= 1) tryBreak(s, d, BOTTLENECK.expedition, `after the trials of ${label}`);
    d.contribution += site ? 10 : realm ? 20 : 5;
    if (o.loot >= 1) progressAmbition(s, d, 'glory');
    const deathChance = o.death * (isActive(d, 'cloudStep') || sig(d, 'evasion') ? 0 : 1) * (1.2 - d.constitution * 0.04);
    if (deathChance > 0 && chance(s, deathChance)) {
      if (takeItem(s, 'escapeTalisman')) {
        injure(d, 10);
        log(s, `An Escape Talisman flares and whisks ${d.name} out of ${label} a moment before death.`, 'good');
        continue;
      }
      if (PERMADEATH && !offline) {
        s.disciples = s.disciples.filter((x) => x !== d);
        log(s, `${d.name} fell in ${label}.`, 'bad');
        for (const o2 of s.disciples) o2.mood = Math.max(0, o2.mood - 6);
        continue;
      }
      injure(d, 40);
      log(s, `${d.name} barely escaped ${label} alive.`, 'bad');
      continue;
    }
    const inj = o.injury * (talismans ? 0.6 : 1) * (isActive(d, 'goldenBell') ? 0.5 : 1) * (d.traits.includes('timid') ? 0.6 : 1);
    if (chance(s, inj)) {
      // The unknown hurts more: a failed exploration can leave someone badly wounded for weeks.
      const days = Math.max(1, Math.round((site && o.loot < 1 ? randInt(s, 12, 35) : randInt(s, 6, 20)) * (1 - sig(d, 'evasion') / 100)));
      injure(d, days);
      log(s, days >= 20 ? `${d.name} comes home badly injured: ${days} days in bed.` : `${d.name} was injured.`, 'bad');
    }
  }
}
