// Parties away from the sect: secret realms, jobs, steward errands. Resolved when they return.
import { BOND, BOTTLENECK, EXPLORE_SITES, GRUDGE, ITEMS, OUTCOMES, PARTY_ORDERS, PERMADEATH, REALM_RIVALRY, RESCUE, SECRET_REALMS, SPROUT, riftId } from './data';
import { chance, pick, rand, randInt } from './rng';
import { partyPower } from './rules';
import { foundStones, shareTreasures } from './spoils';
import { breakBottleneck, tryBreak } from './bottleneck';
import { isActive, readyFor } from './techniques';
import { gain, pay } from './stones';
import { addItem, injure, log, newId, pushNews, takeItem } from './state';
import { sig } from './persona';
import { progressAmbition } from './ai';
import { bond, bondOf, mourn, remember } from './memory';
import { bringFinds, maybeCall, where } from './calls';
import { openHaul, strengthNow } from './haul';
import { sprout } from './garden';
import type { Disciple, GameState, Party } from './types';

export function partiesDay(s: GameState, offline: boolean, watching = false): void {
  for (const p of [...s.parties]) {
    // They made camp and wait for the patriarch's answer.
    if (s.events.some((e) => e.kind === 'call' && e.ref === p.id)) continue;
    if (--p.daysLeft > 0) {
      maybeCall(s, p, watching);
      continue;
    }
    s.parties = s.parties.filter((x) => x !== p);
    const members = p.memberIds.map((id) => s.disciples.find((d) => d.id === id)).filter((d): d is Disciple => !!d);
    for (const d of members) d.partyId = null;
    if (!members.length) continue;
    if (p.kind === 'errand') errand(s, p, members[0]);
    else fight(s, p, members, offline, watching);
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

function fight(s: GameState, p: Party, members: Disciple[], offline: boolean, watching = false): void {
  const before = strengthNow(s);
  const site = p.kind === 'explore' ? p.site ?? EXPLORE_SITES[p.target] : null;
  const realm = p.kind === 'realm' ? SECRET_REALMS[p.target] : site;
  const firstVisit = !!site && !p.site && !(s.explored ?? []).includes(p.target);
  if (firstVisit) s.explored = [...(s.explored ?? []), p.target];
  const danger = (realm ? randInt(s, realm.danger[0], realm.danger[1]) : (p.danger ?? 50)) * (p.dangerMult ?? 1);
  const label = realm ? realm.label : (p.title ?? 'the job');
  for (const d of members) {
    readyFor(s, d, 'fight');
    readyFor(s, d, 'loot');
  }
  const ratio = (partyPower(s, members, realm?.element) * (0.8 + rand(s) * 0.4)) / danger;
  const how = p.order ? PARTY_ORDERS[p.order] : { loot: 1, injury: 1, death: 1 };
  const hollow = !!p.site?.hollow && !p.turnedBack;
  const base = hollow ? { label: 'Nothing there', loot: 0, injury: 0, death: 0 } : p.turnedBack ? { label: 'Turned back', loot: 0.3, injury: 0.05, death: 0 } : OUTCOMES.find((x) => ratio >= x.min)!;
  const o = { label: base.label, loot: base.loot * how.loot, injury: base.injury * how.injury, death: base.death * how.death };
  const won = !p.turnedBack && !hollow && ratio >= 1;
  // The story of the trip, told when they come home.
  const story = [...(p.story ?? [])];
  // A rumour is good for one visit: what was there is taken, or never was. After a disaster or a retreat they can try again.
  const got = !!p.site && !p.turnedBack && base.loot >= 0.5;
  if (p.site && s.sites) {
    if (hollow) story.push('They searched for days. There was nothing there, and there never had been: the tale was false.');
    if (hollow || got) delete s.sites[p.target];
  }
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
    if (!site && p.target !== riftId(1) && o.loot > 0 && chance(s, REALM_RIVALRY)) {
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
    const items: string[] = bringFinds(p, base.loot);
    for (let i = 0; i < picks; i++) items.push(pick(s, realm.loot.items));
    // What the rumour promised goes to the sect whole: nobody keeps a recipe or a seed for themselves.
    if (got) for (const id of p.site?.sure ?? []) {
      const n = ITEMS[id].kind === 'material' ? 2 : 1;
      addItem(s, id, n);
      found.push(...Array(n).fill(ITEMS[id].label));
    }
    found.push(...items.map((id) => ITEMS[id].label));
    const kept = shareTreasures(s, members, items);
    if (kept.length) found.push(`kept as their 40%: ${kept.join(', ')}`);
  } else {
    const picked = bringFinds(p, base.loot);
    if (picked.length) {
      found.push(...picked.map((id) => ITEMS[id].label));
      const kept = shareTreasures(s, members, picked);
      if (kept.length) found.push(`kept as their 40%: ${kept.join(', ')}`);
    }
  }
  if (!realm && p.reward) {
    const greedy = members.some((d) => d.traits.includes('greedy')) ? 0.85 : 1;
    const st = Math.round(p.reward * o.loot * greedy);
    gain(s, 'low', st);
    found.push(`${st} stones`);
    if (p.extra && won) {
      addItem(s, p.extra.item, p.extra.qty);
      found.push(`${p.extra.qty} ${ITEMS[p.extra.item].label}`);
    }
  }
  // A living plant for the gardeners, if the trip went well enough to stop and dig.
  if (!p.turnedBack && !hollow && base.loot >= 0.5 && p.kind !== 'errand') {
    const herb = sprout(s, SPROUT[realm ? (site ? 'explore' : 'realm') : 'job'], `${members[0].name} brings a % home ${realm ? `from the ${label.replace(/^the /i, '')}` : 'from the road'}, roots and all.`, realm?.element);
    if (herb) found.push(`a living ${ITEMS[herb].label} for the gardeners`);
  }
  if (won) s.renown += site ? 5 : realm ? 10 : 2;
  const layer = p.kind === 'realm' ? SECRET_REALMS[p.target].layer : undefined;
  if (won && layer) s.riftLayer = Math.max(s.riftLayer ?? 1, layer + 1);
  log(s, `${o.label} at ${label}: ${members.map((d) => d.name).join(', ')}. ${found.length ? `Brought back ${found.join(', ')}.` : 'Nothing gained.'}`, won ? (realm ? 'big' : 'good') : p.turnedBack ? 'info' : 'bad');
  if (p.quiet || !p.order) pushNews(s, won ? '🎉' : '🩸', `${o.label} at ${label}: ${members.map((d) => d.name).join(', ')} come home. ${found.length ? `Brought back ${found.join(', ')}.` : 'Nothing gained.'}`);

  for (const d of members) {
    if (p.target === 'wander') {
      if (o.loot >= 0.5) breakBottleneck(s, d, 'on their journey through the wilds');
    } else if (won) tryBreak(s, d, BOTTLENECK.expedition, `after the trials of ${label}`);
    d.contribution += site ? 10 : realm ? 20 : 5;
    if (won) progressAmbition(s, d, 'glory');
    const deathChance = o.death * (isActive(d, 'cloudStep') || sig(d, 'evasion') ? 0 : 1) * (1.2 - d.constitution * 0.04);
    if (deathChance > 0 && chance(s, deathChance)) {
      if (takeItem(s, 'escapeTalisman')) {
        injure(d, 10);
        story.push(`An Escape Talisman tore ${d.name} away a moment before death.`);
        log(s, `An Escape Talisman flares and whisks ${d.name} out of ${label} a moment before death.`, 'good');
        continue;
      }
      const savers = members.filter((m) => m !== d && s.disciples.includes(m));
      const saver = savers.find((m) => chance(s, RESCUE.base + (p.order === 'together' ? RESCUE.together : 0) + (bondOf(m, d) >= BOND.friend || m.masterId === d.id || d.masterId === m.id ? RESCUE.close : 0) + (m.traits.includes('brave') || m.traits.includes('kind') ? 0.1 : 0)));
      if (saver) {
        injure(d, RESCUE.savedDays);
        injure(saver, RESCUE.saverDays);
        bond(s, saver, d, 45);
        remember(s, d, '🛡️', `${saver.name} threw themselves in front of me ${where(p)}. I would be dead.`);
        remember(s, saver, '🛡️', `I saved ${d.name}'s life ${where(p)}.`);
        story.push(`${d.name} was as good as dead when ${saver.name} threw themselves in the way. Both live.`);
        log(s, `${saver.name} saves ${d.name}'s life ${where(p)}.`, 'big');
        continue;
      }
      if (PERMADEATH && !offline) {
        s.disciples = s.disciples.filter((x) => x !== d);
        log(s, `${d.name} fell in ${label}.`, 'bad');
        for (const o2 of s.disciples) o2.mood = Math.max(0, o2.mood - 6);
        mourn(s, d, where(p));
        story.push(`${d.name} did not come home.`);
        continue;
      }
      injure(d, 40);
      log(s, `${d.name} barely escaped ${label} alive.`, 'bad');
      continue;
    }
    const inj = o.injury * (talismans ? 0.6 : 1) * (isActive(d, 'goldenBell') ? 0.5 : 1) * (d.traits.includes('timid') ? 0.6 : 1);
    if (chance(s, inj)) {
      // The unknown hurts more: a failed exploration can leave someone badly wounded for weeks.
      const days = Math.max(1, Math.round((site && !won ? randInt(s, 12, 35) : randInt(s, 6, 20)) * (1 - sig(d, 'evasion') / 100)));
      injure(d, days);
      if (days >= 12) story.push(`${d.name} came back on a stretcher.`);
      log(s, days >= 20 ? `${d.name} comes home badly injured: ${days} days in bed.` : `${d.name} was injured.`, 'bad');
    }
  }
  tell(s, p, label, base.label, won || !!p.turnedBack, members, story, found);
  if (watching && !offline && p.order && !p.quiet) {
    openHaul(s, before, { title: `the ${label.replace(/^the /i, '')}`, outcome: base.label, good: won, memberIds: members.map((d) => d.id), names: members.map((d) => d.name), lines: [...story, ...found.filter((f) => /^(kept as|a treasure won|\()/.test(f)).map((f) => (f.startsWith('kept') ? `They ${f}.` : `${f.replace(/^\(|\)$/g, '').replace(/^a /, 'A ')}.`))] });
    if (s.tales?.length) s.tales[s.tales.length - 1].told = true;
    if (layer && won && riftId(layer + 1) !== riftId(layer)) s.haul!.lines.push('Behind the last chamber the crack goes on, deeper. It will open again.');
  }
}

/** Closes the trip: the survivors grow closer, remember it, and the tale goes into the sect's records. */
function tell(s: GameState, p: Party, label: string, outcome: string, good: boolean, members: Disciple[], story: string[], found: string[]): void {
  const back = members.filter((d) => s.disciples.includes(d));
  back.forEach((a, i) => back.slice(i + 1).forEach((b) => bond(s, a, b, p.order === 'together' ? BOND.trip * 1.5 : BOND.trip)));
  // Trips they made on their own, for an ally or alone are not worth a tale.
  if (p.quiet || !p.order) return;
  for (const d of back) {
    const others = back.filter((x) => x !== d).map((x) => x.name.split(' ')[1]).join(', ');
    if (p.kind !== 'job') remember(s, d, good ? '🗺️' : '🩸', `${label}${others ? ` with ${others}` : ', alone'}: ${outcome.toLowerCase()}.`);
  }
  const counts = new Map<string, number>();
  for (const f of found) counts.set(f, (counts.get(f) ?? 0) + 1);
  const haul = [...counts].map(([f, n]) => (n > 1 ? `${n} × ${f}` : f));
  const lines = [...story, haul.length ? `They brought back ${haul.join(', ')}.` : 'They brought back nothing.'];
  s.tales = [...(s.tales ?? []), { id: newId(s, 't'), day: s.day, title: label, outcome, good, members: members.map((d) => d.name), lines }].slice(-12);
}
