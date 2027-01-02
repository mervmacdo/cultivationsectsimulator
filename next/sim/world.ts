// The calendar and the world: stipend day, recruits, the jobs board, the market, auctions,
// secret realms, the tournament, rival sects and raids.
import { apprenticePair, bondsMonth, farewell, remember } from './memory';
import { callDays } from './calls';
import {
  GATE, BANDITS, PATRIARCH, RIVALRY, TIDE_DRAWN, ALLOTMENT, ALLIANCE, ANNOUNCE_DAYS, RAID_GRACE, AUCTION_EVERY, BANKRUPT_AFTER, DILEMMA_CHANCE, GRUDGE, COVET, DISASTER_CHANCE, RUIN_AFTER, TIDE, UPKEEP, AUCTION_FIRST, AUCTION_POOL, BUILDINGS, DAYS_PER_MONTH, DAYS_PER_YEAR, HOSTILE, ITEMS,
  JOB_TEMPLATES, JOBS_ON_BOARD, MARKET_POOL, MARKET_SIZE, RAID_CHANCE, SECRET_REALMS, RIFT_FIRST, RIFT_GAP, riftId, STIPEND_EXPECTED, TOURNAMENT_DAY, TOURNAMENT_FORCE,
  TOURNAMENT_PRIZES, REALM_WAIT_DAYS, SPROUT } from './data';
import { pushEvent } from './events';
import { chance, pick, rand, randInt } from './rng';
import { isPromised, realmTaken } from './realms';
import { defence, homeDefence, isAvailable, onPost, patriarchReady, partyPower, power, rankOf } from './rules';
import { autoBattle, startBattle } from './battle';
import { fallSect } from './fall';
import { sig } from './persona';
import { scar } from './graves';
import { gain, pay } from './stones';
import { addItem, log, makeDisciple, newId, pushNews, ruinBuilding } from './state';
import { tourneyTeam } from './bigevent';
import { comingAttacks } from './war';
import { newRumours } from './rumours';
import { sprout } from './garden';
import { openHaul, strengthNow } from './haul';
import type { CalendarEntry, GameState } from './types';

export function worldDay(s: GameState, offline: boolean, live = false): void {
  // Construction
  if (s.construction && --s.construction.daysLeft <= 0) {
    const b = s.construction.building;
    const def = defence(s);
    s.buildings[b]++;
    s.lost = s.lost?.filter((x) => x !== b);
    s.renown += 5 * s.buildings[b];
    const gain = Math.round(defence(s) - def);
    log(s, `${BUILDINGS[b].label} reaches level ${s.buildings[b]}.`, 'good');
    pushNews(s, BUILDINGS[b].icon, `${BUILDINGS[b].label} reaches level ${s.buildings[b]}. ${BUILDINGS[b].text}${gain > 0 ? ` Defence ${Math.round(def)} → ${Math.round(def + gain)}.` : ''} +${5 * s.buildings[b]} renown.`);
    s.construction = null;
  }

  const dom = s.day % DAYS_PER_MONTH;
  if (dom === 1) payStipends(s, offline);
  gateDay(s);
  if (dom === 25) bondsMonth(s);
  if (dom === 22 && s.events.length < 3 && chance(s, 0.5)) {
    const pair = apprenticePair(s);
    if (pair) pushEvent(s, { kind: 'apprentice', a: pair[0].id, b: pair[1].id }, offline);
  }
  if (dom === 10 && s.day > 60 && s.events.length < 3 && chance(s, DILEMMA_CHANCE)) dilemma(s, offline);
  if (dom === 2 || s.jobs.length === 0) refreshJobs(s);
  if (dom === 3 || s.market.length === 0) restockMarket(s);
  if (dom === 3 || !s.rumours) newRumours(s);

  standDown(s);
  autoMissions(s);
  scheduleCalendar(s);
  runCalendar(s, offline, live);

  const band = BANDITS.raids.find((b) => b[0] - BANDITS.warn === s.day);
  if (band && !offline && s.day > (s.truceUntil ?? 0) && (s.sectRank ?? 0) < 3) {
    const force = Math.round(Math.max(band[2], homeDefence(s) * band[1]) * (1 + BANDITS.paid * (s.banditsPaid ?? 0)));
    pushEvent(s, { kind: 'bandits', ref: String(force) }, offline, BANDITS.warn);
    log(s, `Black Wind bandits are seen below the mountain, about ${force} strong. ${BANDITS.warn} days until they reach the gate.`, 'bad');
  }

  // Rivals grow; relations drift back to each sect's nature.
  for (const r of s.rivals) r.strength += r.growth;
  // Raids, with warning.
  if (s.day > RAID_GRACE && !s.war && s.day > Math.max(s.truceUntil ?? 0, s.raidAfter ?? 0) && !s.events.some((e) => e.kind === 'raid')) {
    for (const r of s.rivals) {
      if (r.relation > HOSTILE || !chance(s, RAID_CHANCE * (patriarchReady(s) ? 1 : PATRIARCH.bold) * (1 + (r.grudge ?? 0) / 50) * (r.temper === 'ruthless' ? 1.3 : 1))) continue;
      const warned = onPost(s, 'scout').length || onPost(s, 'gate').length ? 4 : 1;
      pushEvent(s, { kind: 'raid', ref: r.id }, offline, warned);
      s.raidAfter = s.day + RIVALRY.raidRest;
      if (!offline) log(s, `${r.name} disciples are seen on the road. ${warned} day${warned > 1 ? 's' : ''} until they arrive.`, 'bad');
      break;
    }
  }

  if (s.day >= (s.allotment ?? ALLOTMENT.first)) {
    s.allotment = s.day + ALLOTMENT.every;
    addItem(s, 'foundationPill');
    log(s, 'The valley shares out this year\'s Foundation Pills. Your sect receives exactly one.', 'big');
    pushNews(s, '🌕', 'The valley shares out this year\'s Foundation Pills. Your sect receives exactly one.');
  }

  // Disasters strike without warning.
  if (s.day > 120 && s.events.length < 3 && chance(s, DISASTER_CHANCE)) {
    const kinds = ['quake', 'drought'];
    if ((s.items.herb ?? 0) + (s.items.qiPill ?? 0) + (s.items.healPill ?? 0) > 10) kinds.push('fire');
    pushEvent(s, { kind: pick(s, kinds) }, offline, 5);
  }

  // Poaching: hostile sects lure the unhappy, monthly, never while you're away.
  if (!offline && dom === 20) {
    const guarded = onPost(s, 'gate').length > 0;
    for (const r of s.rivals.filter((x) => x.relation <= HOSTILE || (x.temper === 'ruthless' && x.relation < 10))) {
      const unhappy = s.disciples.filter((d) => d.loyalty < 35 && !d.partyId);
      if (!unhappy.length || !chance(s, guarded ? 0.15 : 0.3)) continue;
      const d = pick(s, unhappy);
      s.disciples = s.disciples.filter((x) => x !== d);
      log(s, `${r.patriarch ?? r.name} of the ${r.name} lures ${d.name} away with promises. Unhappy disciples are easy prey.`, 'bad');
      farewell(s, d, `was lured away by the ${r.name}`);
    }
  }
  // Desertion
  if (!offline) {
    for (const d of [...s.disciples]) {
      if (d.loyalty < 15 && !d.partyId && chance(s, 0.02)) {
        s.disciples = s.disciples.filter((x) => x !== d);
        log(s, `${d.name} slips away in the night, never to return.`, 'bad');
        farewell(s, d, 'left in the night');
      }
    }
  }
}

/** Monthly running costs. Unpaid months pile up: mood and loyalty fall, then buildings fall into ruin. */
function payUpkeep(s: GameState, offline: boolean): void {
  payLoan(s, offline);
  const cost = upkeep(s);
  if (pay(s, cost)) {
    if (s.debt) log(s, `The treasury pays the sect's upkeep (${cost}) again.`, 'good');
    s.debt = 0;
    return;
  }
  // While you are away the sect scrapes by: no debt piles up, but hunger still hurts.
  if (!offline) s.debt = (s.debt ?? 0) + 1;
  if (!offline && !s.loan && !s.events.some((e) => e.kind === 'creditors')) pushEvent(s, { kind: 'creditors' }, offline, 10);
  for (const d of s.disciples) {
    d.mood = Math.max(0, d.mood - 10);
    d.loyalty = Math.max(0, d.loyalty - 8);
  }
  if (!offline && (s.debt ?? 0) >= BANKRUPT_AFTER) {
    fallSect(s, 'bankrupt');
    return;
  }
  if (!offline && (s.debt ?? 0) >= RUIN_AFTER) {
    const b = ruinBuilding(s);
    scar(s, '💸', 'The treasury ran dry', `${s.debt} months unpaid. ${b ? `The ${b} fell into ruin because nobody could be paid to hold it up.` : 'Disciples went hungry.'}`);
    log(s, `The sect cannot pay its upkeep for the ${s.debt}${s.debt === 2 ? 'nd' : s.debt === 3 ? 'rd' : 'th'} month running. ${b ? `The ${b} falls into ruin.` : ''} Disciples whisper about leaving.`, 'bad');
  } else log(s, `The treasury cannot pay this month's upkeep of ${cost} stones. Disciples go hungry; another month like this and buildings will fall into ruin.`, 'bad');
}

export function upkeep(s: GameState): number {
  const halls = Object.values(s.buildings).reduce((a, b) => a + b * b, 0);
  return s.disciples.reduce((n, d) => n + UPKEEP.perRealm[d.realm], 0) + halls * UPKEEP.perBuildingLevel;
}

/** Everything the treasury owes in a month: upkeep, stipends, tribute, loans, and stones burned in seclusion. */
export function monthlyCosts(s: GameState): number {
  const stipends = s.disciples.reduce((t, d) => t + s.policies.stipend[rankOf(d)], 0);
  return upkeep(s) + stipends + (s.tribute?.amount ?? 0) + (s.loan?.amount ?? 0) + (s.patriarch.stance === 'seclusion' ? PATRIARCH.burn[s.patriarch.realm] * DAYS_PER_MONTH : 0);
}

/** The lenders come first. If they are not paid they take a building's worth of beams and tiles. */
function payLoan(s: GameState, offline: boolean): void {
  if (!s.loan) return;
  if (pay(s, s.loan.amount)) {
    if (--s.loan.months <= 0) {
      s.loan = undefined;
      log(s, 'The last of the Jade Lake loan is paid. The sect owes nobody.', 'good');
    }
    return;
  }
  if (offline) return;
  const b = ruinBuilding(s);
  const text = `The Jade Lake lenders were not paid. ${b ? `Their men carry off the ${b}, beam by beam.` : 'Their men find nothing worth taking.'}`;
  log(s, text, 'bad');
  s.loan = undefined; // they take the building in place of the rest
  if (b) scar(s, '💸', 'The lenders took their due', text);
}

/** Each month relations drift back toward each sect's nature, but strong sects covet weak neighbours. */
function driftRelations(s: GameState, offline: boolean): void {
  const def = Math.max(1, defence(s));
  for (const r of s.rivals) {
    r.grudge = Math.max(0, (r.grudge ?? 0) - GRUDGE.fade);
    // A rising power makes its enemies arm.
    const aim = homeDefence(s) * RIVALRY.share;
    if (!r.ally && r.relation <= HOSTILE && r.strength < aim) r.strength += (aim - r.strength) * RIVALRY.close;
    if (r.ally && r.relation < 20) {
      r.ally = false;
      log(s, `The alliance with ${r.name} breaks.`, 'bad');
    }
    if (!r.ally && r.relation >= ALLIANCE.relation && !s.events.some((e) => e.kind === 'alliance' && e.ref === r.id) && chance(s, 0.3)) {
      pushEvent(s, { kind: 'alliance', ref: r.id }, offline);
    }
    if (!r.ally && r.strength > def * COVET.ratio) {
      const before = r.relation;
      r.relation = Math.max(-100, r.relation - COVET.drop);
      if (before > HOSTILE && r.relation <= HOSTILE) log(s, `${r.name} sees how weak your sect is and turns hostile.`, 'bad');
    } else {
      // An oath holds them closer than their nature would.
      const n = (r.ally ? Math.max(r.nature ?? 0, ALLIANCE.settles) : r.nature ?? 0) - (r.grudge ?? 0) / 2;
      r.relation += Math.sign(n - r.relation) * Math.min(2, Math.abs(n - r.relation));
    }
  }
}

function payStipends(s: GameState, offline: boolean): void {
  payUpkeep(s, offline);
  driftRelations(s, offline);
  if (s.tribute) {
    const r = s.rivals.find((x) => x.id === s.tribute!.rival);
    if (r && pay(s, s.tribute.amount)) {
      r.relation = Math.min(100, r.relation + 3);
      log(s, `${s.tribute.amount} stones of tribute go to ${r.name}.`, 'info');
    } else if (r) {
      r.relation -= 30;
      r.grudge = Math.min(100, (r.grudge ?? 0) + GRUDGE.refused);
      log(s, `You miss a tribute payment to ${r.name}. ${r.patriarch ?? 'Their patriarch'} is furious.`, 'bad');
      s.tribute.months = 1;
    }
    if (--s.tribute.months <= 0) s.tribute = undefined;
  }
  // Silver-tongued disciples keep the neighbours friendly.
  const charm = s.disciples.reduce((n, d) => n + sig(d, 'charisma'), 0);
  if (charm) for (const r of s.rivals) r.relation = Math.min(100, r.relation + charm);
  let short = 0;
  for (const d of s.disciples) {
    const r = rankOf(d);
    const amount = s.policies.stipend[r];
    if (amount > 0 && pay(s, amount)) d.purse += amount;
    else if (amount > 0) short++;
    const paid = amount > 0 && !short ? amount : 0;
    const expected = STIPEND_EXPECTED[r];
    const proud = d.traits.includes('proud');
    d.mood = Math.max(0, Math.min(100, d.mood + (paid >= expected ? 8 : paid > 0 ? (proud ? -4 : 0) : proud ? -18 : -12)));
  }
  if (short) log(s, `The treasury could not pay ${short} stipend${short > 1 ? 's' : ''}. Mood falls.`, 'bad');
}

/** Hopefuls come in small groups all month and leave on their own, so the gate is never the same faces for long. */
function gateDay(s: GameState): void {
  const gone = s.candidates.filter((c) => c.leaves !== undefined && s.day >= c.leaves);
  if (gone.length) {
    s.candidates = s.candidates.filter((c) => !gone.includes(c));
    log(s, `${gone.map((c) => c.name).join(', ')} waited long enough and left to try another sect.`, 'info');
  }
  if (s.day % GATE.every === 5) {
    const draws = [onPost(s, 'gate').length > 0, s.renown >= 100, s.renown >= 400];
    const n = 1 + draws.filter((d) => d && chance(s, GATE.extra)).length;
    const fresh = Array.from({ length: n }, () => makeDisciple(s));
    s.candidates.push(...fresh);
    log(s, `${fresh.map((c) => c.name).join(', ')} climb${n > 1 ? '' : 's'} the mountain path and wait${n > 1 ? '' : 's'} at the gate.`, 'info');
  }
  // Also those who came another way, or were already waiting in an older save.
  for (const c of s.candidates) c.leaves ??= s.day + GATE.stays;
}

function refreshJobs(s: GameState): void {
  s.jobs = s.jobs.filter((j) => j.expires > s.day);
  const scale = 1 + s.renown / 400;
  while (s.jobs.length < JOBS_ON_BOARD) {
    const fresh = JOB_TEMPLATES.filter((t) => !s.jobs.some((j) => j.title === t.title));
    const t = pick(s, fresh.length ? fresh : JOB_TEMPLATES);
    s.jobs.push({
      id: newId(s, 'j'),
      title: t.title,
      danger: Math.round(randInt(s, t.danger[0], t.danger[1]) * scale),
      days: t.days,
      reward: { low: Math.round(randInt(s, t.reward[0], t.reward[1]) * scale), mid: 0, high: 0 },
      extra: t.extra ? { item: t.extra, qty: randInt(s, 1, 4) } : undefined,
      expires: s.day + 30,
    });
  }
}

function restockMarket(s: GameState): void {
  const pool = [...MARKET_POOL];
  s.market = [];
  for (let i = 0; i < MARKET_SIZE && pool.length; i++) {
    const item = pool.splice(Math.floor(rand(s) * pool.length), 1)[0];
    s.market.push({ item, price: Math.round(ITEMS[item].value * (0.9 + rand(s) * 0.4)) });
  }
}

/** Never a quiet stretch: when nothing else is coming, the rift behind the sect opens, a layer deeper after each success. */
function scheduleRift(s: GameState): void {
  if (s.calendar.some((c) => SECRET_REALMS[c.ref]?.layer) || s.parties.some((p) => SECRET_REALMS[p.target]?.layer)) return;
  let opens = RIFT_FIRST;
  if (s.day >= RIFT_FIRST - 1) {
    const soon = (day: number) => day >= s.day && day <= s.day + RIFT_GAP.quiet;
    if (s.calendar.some((c) => c.kind !== 'auction' && soon(c.opens) && !(c.kind === 'realm' && realmTaken(s, c))) || comingAttacks(s).some((a) => soon(a.opens))) return;
    opens = s.day + RIFT_GAP.notice;
  }
  // A sect from before the rift starts at the deepest layer it could manage today.
  if (!s.riftLayer) {
    const best = [...s.disciples].sort((a, b) => power(s, b) - power(s, a)).slice(0, 4);
    let layer = 1;
    while (s.day > RIFT_FIRST && SECRET_REALMS[riftId(layer + 1)] && riftId(layer + 1) !== riftId(layer) && partyPower(s, best) >= SECRET_REALMS[riftId(layer + 1)].danger[0]) layer++;
    s.riftLayer = layer;
  }
  const ref = riftId(s.riftLayer);
  s.calendar.push({ id: newId(s, 'c'), kind: 'realm', ref, announce: s.day, opens, closes: opens + 12, intel: 1 });
}

/** The attack is over: those called from their work go back to it. */
function standDown(s: GameState): void {
  if (!s.disciples.some((d) => d.wasPost) || s.battle || s.war || comingAttacks(s).some((a) => s.day >= a.announce)) return;
  for (const d of s.disciples) {
    if (!d.wasPost) continue;
    d.post = d.wasPost;
    d.wasPost = undefined;
  }
}

/** Keeps the next occurrence of each realm, auction and tournament on the calendar. */
function scheduleCalendar(s: GameState): void {
  scheduleRift(s);
  for (const [id, r] of Object.entries(SECRET_REALMS)) {
    if (r.layer) continue; // the Bottomless Rift keeps its own time
    if (s.calendar.some((c) => c.ref === id)) continue;
    if (r.every === null && s.doneRealms.includes(id)) continue;
    let opens = r.firstDay;
    if (r.every !== null) while (opens <= s.day) opens += r.every;
    else if (opens <= s.day) continue;
    s.calendar.push({ id: newId(s, 'c'), kind: 'realm', ref: id, announce: opens - ANNOUNCE_DAYS, opens, closes: opens + r.days, intel: 0 });
  }
  if (!s.calendar.some((c) => c.kind === 'auction')) {
    let day = AUCTION_FIRST;
    while (day <= s.day) day += AUCTION_EVERY;
    s.calendar.push({ id: newId(s, 'c'), kind: 'auction', ref: 'auction', announce: day - 30, opens: day, closes: day, intel: 2 });
  }
  if (!s.calendar.some((c) => c.kind === 'tide')) {
    const day = s.day < TIDE.first - TIDE.warn ? TIDE.first : s.day + randInt(s, TIDE.every[0], TIDE.every[1]);
    s.calendar.push({ id: newId(s, 'c'), kind: 'tide', ref: 'tide', announce: day - TIDE.warn, opens: day, closes: day, intel: 2 });
  }
  if (!s.calendar.some((c) => c.kind === 'tournament')) {
    const year = Math.floor(s.day / DAYS_PER_YEAR);
    let day = year * DAYS_PER_YEAR + TOURNAMENT_DAY;
    if (day <= s.day) day += DAYS_PER_YEAR;
    s.calendar.push({ id: newId(s, 'c'), kind: 'tournament', ref: 'tournament', announce: day - 30, opens: day, closes: day, intel: 2 });
  }
  s.calendar.sort((a, b) => a.opens - b.opens);
}

function runCalendar(s: GameState, offline: boolean, live: boolean): void {
  for (const c of [...s.calendar]) {
    if (c.kind === 'tide' && c.force === undefined && s.day >= c.announce) c.force = Math.round(Math.max(tideStrength(s, c.opens), homeDefence(s) * (TIDE_DRAWN[0] + rand(s) * (TIDE_DRAWN[1] - TIDE_DRAWN[0]))));
    if (s.day === c.announce) {
      if (c.kind === 'realm') log(s, `Rumours spread: the ${SECRET_REALMS[c.ref].label} will open in ${c.opens - s.day} days. Choose who goes, and get them ready.`, 'big');
      if (c.kind === 'auction') {
        s.auction = pickLots(s);
        log(s, `The Jade Lake Auction House announces its sale in 30 days: ${s.auction.map((l) => ITEMS[l.item].label).join(', ')}.`, 'big');
      }
      if (c.kind === 'tide') log(s, `Scouts report a demon beast tide gathering in the wilds: about ${Math.round(tideForce(s, c))} strong, arriving in ${c.opens - s.day} days. Your defence: ${Math.round(defence(s))}. Call disciples home and man the walls.`, 'big');
      if (c.kind === 'tournament') log(s, 'The Heavenly Sword Sect invites the valley to its tournament in 30 days. Choose the three who fight, or your strongest will.', 'big');
    }
    if (s.day === c.opens) {
      if (c.kind === 'auction') runAuction(s);
      if (c.kind === 'tournament') runTournament(s, c, live);
      if (c.kind === 'tide') runTide(s, tideForce(s, c), offline, live);
    }
    // Nobody loses a realm to time away: with no party sent, it stays open until the player is back.
    if (offline && c.kind === 'realm' && s.day >= c.closes - REALM_WAIT_DAYS && s.day >= c.opens && !realmTaken(s, c)) c.closes = s.day + REALM_WAIT_DAYS;
    if (s.day >= c.closes) {
      s.calendar = s.calendar.filter((x) => x !== c);
      if (c.kind === 'realm' && SECRET_REALMS[c.ref].every === null) s.doneRealms.push(c.ref);
    }
  }
}

export function tideStrength(_s: GameState, day: number): number {
  return TIDE.base + TIDE.perDay * day;
}

/** What the scouts counted, or the yearly guess before they have. */
export const tideForce = (s: GameState, c: { opens: number; force?: number }): number => c.force ?? tideStrength(s, c.opens);

/** The horde hits the sect. No tribute buys them off. */
function runTide(s: GameState, force: number, offline: boolean, live: boolean): void {
  const horde = force * (0.9 + rand(s) * 0.2);
  if (live) startBattle(s, 'tide', horde);
  else autoBattle(s, 'tide', horde, undefined, offline);
}

/** A hard choice for the patriarch, picked from what fits the sect's situation. */
function dilemma(s: GameState, offline: boolean): void {
  const def = Math.max(1, defence(s));
  const opts: (() => void)[] = [];
  const bully = s.rivals.filter((r) => r.strength > def * 1.3 && !r.ally && r.temper !== 'gentle').sort((a, b) => b.strength - a.strength)[0];
  if (bully && !s.tribute) opts.push(() => pushEvent(s, { kind: 'tributeDemand', ref: bully.id }, offline));
  const hostile = s.rivals.filter((r) => r.relation <= HOSTILE || (r.grudge ?? 0) >= 30);
  const out = s.disciples.filter((d) => d.post === 'hunter' && isAvailable(d));
  if (hostile.length && out.length) {
    opts.push(() => {
      const d = pick(s, out);
      d.partyId = 'captive';
      d.activity = 'away';
      pushEvent(s, { kind: 'captured', ref: pick(s, hostile).id, a: d.id }, offline);
    });
  }
  const other = s.rivals.filter((r) => !r.ally);
  if (other.length) opts.push(() => pushEvent(s, { kind: 'refugee', ref: pick(s, other).id }, offline));
  const ally = s.rivals.find((r) => r.ally);
  if (ally && s.disciples.filter(isAvailable).length >= 3) opts.push(() => pushEvent(s, { kind: 'allyCall', ref: ally.id }, offline));
  if (opts.length) pick(s, opts)();
}

function pickLots(s: GameState) {
  const pool = [...AUCTION_POOL];
  return Array.from({ length: 3 }, () => {
    const item = pool.splice(Math.floor(rand(s) * pool.length), 1)[0];
    return { item, reserve: Math.round(ITEMS[item].value * 0.8), bid: 0 };
  });
}

function runAuction(s: GameState): void {
  const steward = onPost(s, 'steward')[0];
  for (const lot of s.auction) {
    const rivalBid = Math.round(lot.reserve * (1 + rand(s) * 1.2));
    const label = ITEMS[lot.item].label;
    if (!steward || lot.bid <= 0) {
      log(s, `Auction: the ${label} goes to another sect for ${rivalBid}.`, 'info');
      continue;
    }
    const price = Math.max(lot.reserve, rivalBid + 1);
    if (lot.bid >= price && pay(s, price)) {
      addItem(s, lot.item);
      log(s, `Auction: ${steward.name} wins the ${label} for ${price} stones!`, 'good');
    } else log(s, `Auction: outbid on the ${label} (it went for ${rivalBid}).`, 'bad');
  }
  if (!steward && s.auction.some((l) => l.bid > 0)) log(s, 'No steward was home to bid for you at the auction.', 'bad');
  s.auction = [];
}

function runTournament(s: GameState, c: CalendarEntry, live: boolean): void {
  const team = tourneyTeam(s, c);
  if (!team.length) return;
  const before = strengthNow(s);
  const roll = () => 0.85 + rand(s) * 0.3;
  const entries = [
    { name: s.sectName, you: true, score: team.reduce((n, d) => n + power(s, d), 0) * roll() },
    ...s.rivals.map((r) => ({ name: r.name, you: false, score: r.strength * TOURNAMENT_FORCE * roll() })),
  ].sort((a, b) => b.score - a.score);
  const place = entries.findIndex((e) => e.you);
  const prize = TOURNAMENT_PRIZES[place];
  s.renown += prize.renown;
  gain(s, 'low', prize.low);
  log(s, `Tournament results: ${entries.map((e, i) => `${i + 1}. ${e.name}`).join(', ')}.${prize.low ? ` Prize: ${prize.low} stones, +${prize.renown} renown.` : ''}`, place === 0 ? 'big' : 'info');
  const gift = place < 2 ? sprout(s, SPROUT.event, 'The tournament hosts honour the sect with a living %.') : undefined;
  for (const d of team) {
    d.mastery = Math.min(50, d.mastery + 2);
    d.mood = Math.max(0, Math.min(100, d.mood + (place === 0 ? 12 : place === 3 ? -10 : 0)));
    remember(s, d, '🏆', `I fought for the sect at the valley tournament. We came ${['first', 'second', 'third', 'last'][place]}.`, place === 0 ? 4 : 0);
  }
  if (live) openHaul(s, before, {
    title: 'the valley tournament', outcome: ['First place', 'Second place', 'Third place', 'Last place'][place], good: place < 2, memberIds: team.map((d) => d.id), names: team.map((d) => d.name),
    lines: [entries.map((e, i) => `${i + 1}. ${e.name}`).join(' · '), 'Each of the three gains martial skill from the bouts.', ...(gift ? [`The hosts gave a living ${ITEMS[gift].label} for the herb garden.`] : [])],
  });
}

/** Disciples on the "Run missions" order take the best job they can handle, by themselves. */
function autoMissions(s: GameState): void {
  const crew = s.disciples.filter((d) => d.post === 'mission' && isAvailable(d) && !isPromised(s, d)).slice(0, 4);
  if (!crew.length) return;
  const strength = partyPower(s, crew);
  const job = s.jobs.filter((j) => j.danger * 1.1 <= strength).sort((a, b) => b.reward.low - a.reward.low)[0];
  if (!job) return;
  s.jobs = s.jobs.filter((x) => x !== job);
  const p = {
    id: newId(s, 'p'), target: job.id, kind: 'job' as const, memberIds: crew.map((d) => d.id), daysLeft: job.days,
    totalDays: job.days, title: job.title, danger: job.danger, reward: job.reward.low, extra: job.extra,
    order: 'safe' as const, calls: callDays(job.days), quiet: true,
  };
  s.parties.push(p);
  for (const d of crew) d.partyId = p.id;
  log(s, `${crew.map((d) => d.name).join(', ')} take a job on their own: ${job.title}.`, 'info');
}
