// The calendar and the world: stipend day, recruits, the jobs board, the market, auctions,
// secret realms, the tournament, rival sects and raids.
import {
  ANNOUNCE_DAYS, AUCTION_EVERY, AUCTION_FIRST, AUCTION_POOL, BUILDINGS, DAYS_PER_MONTH, DAYS_PER_YEAR, HOSTILE, ITEMS,
  JOB_TEMPLATES, JOBS_ON_BOARD, MARKET_POOL, MARKET_SIZE, RAID_CHANCE, SECRET_REALMS, STIPEND_EXPECTED, TOURNAMENT_DAY,
  TOURNAMENT_PRIZES,
} from './data';
import { pushEvent } from './events';
import { chance, pick, rand, randInt } from './rng';
import { isAvailable, onPost, partyPower, power, rankOf } from './rules';
import { sig } from './persona';
import { gain, pay } from './stones';
import { addItem, log, makeDisciple, newId } from './state';
import type { GameState } from './types';

export function worldDay(s: GameState, offline: boolean): void {
  // Construction
  if (s.construction && --s.construction.daysLeft <= 0) {
    const b = s.construction.building;
    s.buildings[b]++;
    s.renown += 5 * s.buildings[b];
    log(s, `${BUILDINGS[b].label} reaches level ${s.buildings[b]}.`, 'good');
    s.construction = null;
  }

  const dom = s.day % DAYS_PER_MONTH;
  if (dom === 1) payStipends(s);
  if (dom === 15) newCandidates(s);
  if (dom === 2 || s.jobs.length === 0) refreshJobs(s);
  if (dom === 3 || s.market.length === 0) restockMarket(s);

  autoMissions(s);
  scheduleCalendar(s);
  runCalendar(s);

  // Rivals grow; relations drift back to each sect's nature.
  for (const r of s.rivals) r.strength += r.growth;
  // Raids, with warning.
  if (s.day > 90 && !s.events.some((e) => e.kind === 'raid')) {
    for (const r of s.rivals) {
      if (r.relation > HOSTILE || !chance(s, RAID_CHANCE)) continue;
      const warned = onPost(s, 'scout').length || onPost(s, 'gate').length ? 4 : 1;
      pushEvent(s, { kind: 'raid', ref: r.id }, offline, warned);
      if (!offline) log(s, `${r.name} disciples are seen on the road. ${warned} day${warned > 1 ? 's' : ''} until they arrive.`, 'bad');
      break;
    }
  }

  // Poaching: hostile sects lure the unhappy, monthly, never while you're away.
  if (!offline && dom === 20) {
    const guarded = onPost(s, 'gate').length > 0;
    for (const r of s.rivals.filter((x) => x.relation <= HOSTILE)) {
      const unhappy = s.disciples.filter((d) => d.loyalty < 35 && !d.partyId);
      if (!unhappy.length || !chance(s, guarded ? 0.15 : 0.3)) continue;
      const d = pick(s, unhappy);
      s.disciples = s.disciples.filter((x) => x !== d);
      log(s, `${r.name} lures ${d.name} away. Unhappy disciples are easy prey.`, 'bad');
    }
  }
  // Desertion
  if (!offline) {
    for (const d of [...s.disciples]) {
      if (d.loyalty < 15 && !d.partyId && chance(s, 0.02)) {
        s.disciples = s.disciples.filter((x) => x !== d);
        log(s, `${d.name} slips away in the night, never to return.`, 'bad');
      }
    }
  }
}

function payStipends(s: GameState): void {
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

function newCandidates(s: GameState): void {
  const n = randInt(s, 1, 3) + (onPost(s, 'gate').length ? 1 : 0) + (s.renown >= 100 ? 1 : 0) + (s.renown >= 400 ? 1 : 0);
  s.candidates = Array.from({ length: n }, () => makeDisciple(s));
  log(s, `${n} young hopeful${n > 1 ? 's climb' : ' climbs'} the mountain path to the gate.`, 'info');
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

/** Keeps the next occurrence of each realm, auction and tournament on the calendar. */
function scheduleCalendar(s: GameState): void {
  for (const [id, r] of Object.entries(SECRET_REALMS)) {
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
  if (!s.calendar.some((c) => c.kind === 'tournament')) {
    const year = Math.floor(s.day / DAYS_PER_YEAR);
    let day = year * DAYS_PER_YEAR + TOURNAMENT_DAY;
    if (day <= s.day) day += DAYS_PER_YEAR;
    s.calendar.push({ id: newId(s, 'c'), kind: 'tournament', ref: 'tournament', announce: day - 30, opens: day, closes: day, intel: 2 });
  }
  s.calendar.sort((a, b) => a.opens - b.opens);
}

function runCalendar(s: GameState): void {
  for (const c of [...s.calendar]) {
    if (s.day === c.announce) {
      if (c.kind === 'realm') log(s, `Rumours spread: the ${SECRET_REALMS[c.ref].label} will open in ${c.opens - s.day} days. Choose a party on the Calendar.`, 'big');
      if (c.kind === 'auction') {
        s.auction = pickLots(s);
        log(s, `The Jade Lake Auction House announces its sale in 30 days: ${s.auction.map((l) => ITEMS[l.item].label).join(', ')}.`, 'big');
      }
      if (c.kind === 'tournament') log(s, 'The Heavenly Sword Sect invites the valley to its tournament in 30 days. Your three strongest will compete.', 'info');
    }
    if (s.day === c.opens) {
      if (c.kind === 'auction') runAuction(s);
      if (c.kind === 'tournament') runTournament(s);
    }
    if (s.day >= c.closes) {
      s.calendar = s.calendar.filter((x) => x !== c);
      if (c.kind === 'realm' && SECRET_REALMS[c.ref].every === null) s.doneRealms.push(c.ref);
    }
  }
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

function runTournament(s: GameState): void {
  const team = s.disciples.filter(isAvailable).sort((a, b) => power(s, b) - power(s, a)).slice(0, 3);
  if (!team.length) return;
  const roll = () => 0.85 + rand(s) * 0.3;
  const entries = [
    { name: s.sectName, you: true, score: team.reduce((n, d) => n + power(s, d), 0) * roll() },
    ...s.rivals.map((r) => ({ name: r.name, you: false, score: r.strength * roll() })),
  ].sort((a, b) => b.score - a.score);
  const place = entries.findIndex((e) => e.you);
  const prize = TOURNAMENT_PRIZES[place];
  s.renown += prize.renown;
  gain(s, 'low', prize.low);
  log(s, `Tournament results: ${entries.map((e, i) => `${i + 1}. ${e.name}`).join(', ')}.${prize.low ? ` Prize: ${prize.low} stones, +${prize.renown} renown.` : ''}`, place === 0 ? 'big' : 'info');
}

/** Disciples on the "Run missions" order take the best job they can handle, by themselves. */
function autoMissions(s: GameState): void {
  const crew = s.disciples.filter((d) => d.post === 'mission' && isAvailable(d)).slice(0, 4);
  if (!crew.length) return;
  const strength = partyPower(s, crew);
  const job = s.jobs.filter((j) => j.danger * 1.1 <= strength).sort((a, b) => b.reward.low - a.reward.low)[0];
  if (!job) return;
  s.jobs = s.jobs.filter((x) => x !== job);
  const p = {
    id: newId(s, 'p'), target: job.id, kind: 'job' as const, memberIds: crew.map((d) => d.id), daysLeft: job.days,
    totalDays: job.days, title: job.title, danger: job.danger, reward: job.reward.low, extra: job.extra,
  };
  s.parties.push(p);
  for (const d of crew) d.partyId = p.id;
  log(s, `${crew.map((d) => d.name).join(', ')} take a job on their own: ${job.title}.`, 'info');
}
