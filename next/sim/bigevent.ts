// The core loop in one place: what big event comes next, who goes, what it would take to win it, and
// what every preparation is worth. The odds here are worked out from the same rules that decide the
// event, on the sect as it will be on the day, so a button's "48% → 63%" is what it really does.
import { BATTLE, DRILL, EXPLORE_SITES, ITEMS, OUTCOMES, PARTY_ORDERS, SECRET_REALMS, TOURNAMENT_FORCE, TOURNAMENT_PRIZES } from './data';
import { buildCost, buildDays, homeDefence, isAvailable, partyPower, power, qiFor, dailyQi, recoveryDays, healRate } from './rules';
import { chosenFor, eventBar, isPromised, realmBar, realmTaken } from './realms';
import { canBuild } from './ranks';
import { stonesValue } from './stones';
import { comingAttacks, type Attack } from './war';
import type { ActionResult } from './actions';
import { build, callToArms, callToWalls, canUse, drillParty, fetchFromMarket, giveItem, givePill, planRealm } from './actions';
import type { CalendarEntry, Disciple, Element, GameState, PartyOrder } from './types';

export interface BigEvent {
  key: string;
  kind: 'realm' | 'attack' | 'tournament' | 'auction';
  icon: string;
  label: string;
  text: string;
  opens: number;
  closes: number;
  /** Realms and the tournament: the calendar entry that holds the chosen party. */
  entry?: CalendarEntry;
  /** Attacks: their strength, if anyone has counted it. */
  force?: number;
  /** Attacks: the message that offers another way out, if there is one. */
  eventId?: string;
  max: number;
  element?: Element;
}

const ATTACK: Record<Attack['kind'], { icon: string; text: string }> = {
  tide: { icon: '👹', text: 'A horde of demon beasts comes down on the sect.' },
  bandits: { icon: '🗡️', text: 'They want your stores, and they have counted your swords.' },
  raid: { icon: '🗡️', text: 'Disciples of a hostile sect are on the road to your gate.' },
  war: { icon: '⚔️', text: 'The war goes to whoever wins two assaults. From the Map, under Rivals, you can strike their camp by night, or buy peace.' },
};

/** Every attack anyone has seen coming, soonest first. */
const attacks = (s: GameState): BigEvent[] => comingAttacks(s).filter((a) => s.day >= a.announce).map((a) => ({
  key: a.id, kind: 'attack', ...ATTACK[a.kind], label: a.title, opens: a.opens, closes: a.opens, force: a.force, max: 0, eventId: a.eventId,
}));

/** Big events the sect knows about, soonest first. A realm nobody has entered stays until it seals. */
export function bigEvents(s: GameState): BigEvent[] {
  const out = attacks(s);
  for (const c of s.calendar) {
    if (s.day < c.announce) continue;
    if (c.kind === 'realm' && !realmTaken(s, c)) {
      const r = SECRET_REALMS[c.ref];
      out.push({ key: c.id, kind: 'realm', icon: r.icon ?? '🌀', label: r.label, text: r.text, opens: c.opens, closes: c.closes, entry: c, max: r.party, element: r.element });
    }
    if (c.kind === 'tournament') out.push({ key: c.id, kind: 'tournament', icon: '🏆', label: 'Valley tournament', text: 'The Heavenly Sword Sect calls the sects of the valley together. Three of yours fight for the sect\'s name.', opens: c.opens, closes: c.opens, entry: c, max: 3 });
    if (c.kind === 'auction') out.push({ key: c.id, kind: 'auction', icon: '🔨', label: 'Jade Lake auction', text: 'Rare books, recipes and treasures under the hammer.', opens: c.opens, closes: c.opens, entry: c, max: 0 });
  }
  return out.sort((a, b) => a.opens - b.opens);
}

/** The one the sect should be getting ready for. Auctions need stones, not a party, so they are never it. */
export const nextBig = (s: GameState): BigEvent | undefined => bigEvents(s).find((e) => e.kind !== 'auction');

/** Days left to prepare. */
export const daysTo = (s: GameState, e: BigEvent): number => Math.max(0, e.opens - s.day);

/** A copy of the sect as it should stand in n days: cultivated, healed, built. Uses no dice and ignores bottlenecks. */
export function sectIn(s: GameState, days: number): GameState {
  const t = structuredClone(s);
  t.day += days;
  if (t.construction && t.construction.daysLeft <= days) {
    t.buildings[t.construction.building]++;
    t.construction = null;
  }
  const heal = healRate(s);
  for (const d of t.disciples) {
    const p = t.parties.find((x) => x.id === d.partyId);
    const from = p ? Math.min(days, p.daysLeft) : 0;
    if (p && p.daysLeft <= days) d.partyId = null;
    const sick = Math.min(days - from, Math.ceil(d.injuryDays / heal));
    d.injuryDays = Math.max(0, d.injuryDays - Math.floor((days - from) * heal));
    let left = days - from - sick;
    while (left > 0 && !d.bottleneck) {
      const qi = dailyQi(s, d);
      // Pills and purses run out on the way: step to the day one of them does.
      const step = Math.max(1, Math.min(left, d.pillDays || left, d.boosts?.mushroom || left));
      d.qi += qi * step;
      d.pillDays = Math.max(0, d.pillDays - step);
      if (d.boosts?.mushroom) d.boosts.mushroom = Math.max(0, d.boosts.mushroom - step);
      left -= step;
      while (d.layer < 9 && d.qi >= qiFor(d)) { d.qi -= qiFor(d); d.layer++; }
    }
    if (d.boosts?.wolfBlood) d.boosts.wolfBlood = Math.max(0, d.boosts.wolfBlood - days);
  }
  t.parties = t.parties.filter((p) => p.daysLeft > days);
  return t;
}

export interface Odds {
  /** Chance of a success (or better): 0-1. */
  win: number;
  /** Chance of the best outcome. */
  best: number;
  /** Chance that at least one of them comes home wounded, and that at least one does not come home. */
  hurt: number;
  death: number;
  /** Your strength on the day against theirs. */
  mine: number;
  theirs: [number, number];
}

/** Exact odds of an expedition: luck of ±20% against any danger in the range (see parties.ts). */
export function partyOdds(s: GameState, members: Disciple[], danger: [number, number], element: Element | undefined, order: PartyOrder): Odds {
  const mine = members.length ? partyPower(s, members, element) : 0;
  const how = PARTY_ORDERS[order];
  const talismans = Math.min(members.length, s.items.talismanCharge ?? 0);
  let win = 0, best = 0, hurt = 0, death = 0;
  const N = 24;
  if (members.length) {
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const luck = 0.8 + (0.4 * (i + 0.5)) / N;
      const dg = danger[0] + ((danger[1] - danger[0]) * (j + 0.5)) / N;
      const o = OUTCOMES.find((x) => (mine * luck) / dg >= x.min)!;
      if (o.min >= 1) win++;
      if (o === OUTCOMES[0]) best++;
      const inj = members.reduce((p, d) => p * (1 - Math.min(1, o.injury * how.injury * (talismans ? 0.6 : 1) * (d.traits.includes('timid') ? 0.6 : 1))), 1);
      const die = members.reduce((p, d) => p * (1 - Math.min(1, o.death * how.death * (1.2 - d.constitution * 0.04))), 1);
      hurt += 1 - inj;
      death += 1 - die;
    }
  }
  const n = N * N;
  return { win: win / n, best: best / n, hurt: hurt / n, death: death / n, mine, theirs: danger };
}

/** Dice of its own, so asking for the odds never changes what will happen. */
function dice(seed: number) {
  let x = seed | 1;
  return () => { x = Math.imul(x, 48271) % 2147483647; return (x < 0 ? x + 2147483647 : x) / 2147483647; };
}

/** Chance to hold the walls if every enemy move gets the right answer, without spending anything from the stores. */
export function battleOdds(line: number, foes: number, best: number): number {
  const RUNS = 400;
  const r = dice(7919);
  let won = 0;
  for (let i = 0; i < RUNS; i++) {
    let mine = Math.max(1, line), theirs = foes * (0.9 + r() * 0.2);
    const l0 = mine, f0 = theirs;
    const champ = f0 * BATTLE.champion;
    for (let k = 0; k < 40; k++) {
      const m = r();
      let [deal, take] = m < 1 / 3 ? BATTLE.table.rush.hold! : m < 2 / 3 ? BATTLE.table.spread.charge! : BATTLE.table.champion.duel!;
      let extra = 0;
      if (m >= 2 / 3) {
        const p = (best * best) / (best * best + champ * champ);
        if (p < 0.4) [deal, take] = BATTLE.table.champion.hold!;
        else if (r() < p) extra = f0 * BATTLE.duelWin;
        else mine -= l0 * BATTLE.duelLoss;
      }
      const hit = mine * BATTLE.rate * deal * (0.8 + r() * 0.4) + extra;
      mine -= theirs * BATTLE.rate * take * (0.8 + r() * 0.4);
      theirs -= hit;
      if (theirs <= f0 * BATTLE.breakAt) { won++; break; }
      if (mine <= l0 * BATTLE.breakAt) break;
    }
  }
  return won / RUNS;
}

/** The three who fight for the sect: those chosen if they can, then the strongest. */
export function tourneyTeam(s: GameState, c: CalendarEntry | undefined): Disciple[] {
  const can = s.disciples.filter(isAvailable);
  const chosen = can.filter((d) => c?.plan?.ids.includes(d.id));
  return [...chosen, ...can.filter((d) => !chosen.includes(d) && !eventBar(s, d)).sort((a, b) => power(s, b) - power(s, a))].slice(0, 3);
}

/** Chance of taking first place, and of a place that pays. */
export function tourneyOdds(s: GameState, team: Disciple[]): { first: number; paid: number; mine: number } {
  const mine = team.reduce((n, d) => n + power(s, d), 0);
  const r = dice(104729);
  const roll = () => 0.85 + r() * 0.3;
  const RUNS = 500;
  let first = 0, paid = 0;
  for (let i = 0; i < RUNS; i++) {
    const me = mine * roll();
    const above = s.rivals.filter((x) => x.strength * TOURNAMENT_FORCE * roll() > me).length;
    if (!above) first++;
    if (TOURNAMENT_PRIZES[above]?.low) paid++;
  }
  return { first: first / RUNS, paid: paid / RUNS, mine };
}

/** Its calendar entry as it is in this state, not when the event was read. */
export const entryOf = (s: GameState, e: BigEvent) => s.calendar.find((c) => c.id === e.key);

/** The party for this event: those chosen, or for an attack everyone who will stand on the walls. */
export function partyFor(s: GameState, e: BigEvent): Disciple[] {
  if (e.kind === 'attack') return s.disciples.filter((d) => ['gate', 'guardian', 'formation'].includes(d.post) && !d.partyId);
  const c = entryOf(s, e);
  return c ? chosenFor(s, c) : [];
}

/** How the event would go on the day if nothing more were done. */
export function eventOdds(s: GameState, e: BigEvent): Odds {
  const t = sectIn(s, daysTo(s, e));
  if (e.kind === 'attack') {
    const line = homeDefence(t);
    const force = e.force ?? 0;
    const best = Math.max(0, ...t.disciples.filter(isAvailable).map((d) => power(t, d)));
    const win = force ? battleOdds(line, force, best) : 0;
    return { win, best: 0, hurt: 0, death: 0, mine: line, theirs: [force, force] };
  }
  if (e.kind === 'tournament') {
    const team = tourneyTeam(t, entryOf(t, e));
    const o = tourneyOdds(t, team);
    const rivals = t.rivals.map((r) => r.strength * TOURNAMENT_FORCE);
    return { win: o.first, best: o.paid, hurt: 0, death: 0, mine: o.mine, theirs: [Math.min(...rivals), Math.max(...rivals)] };
  }
  const c = entryOf(t, e)!;
  const r = SECRET_REALMS[c.ref];
  const members = chosenFor(t, c).filter((d) => isAvailable(d) && !realmBar(d, c.ref));
  return partyOdds(t, members, r.danger, r.element, c.plan?.order ?? 'together');
}

export interface Prep {
  id: string;
  icon: string;
  label: string;
  /** What it does and what it costs, in words. */
  why: string;
  /** Chance to win if done, 0-1. */
  win: number;
  /** Change in the chance that someone is wounded (negative is better). */
  hurt: number;
  /** Change in the sect's strength on the day. */
  more: number;
  act: (s: GameState) => ActionResult;
  /** Only the choice of people, which costs nothing, or the thing that must come first. */
  first?: boolean;
}

/** Everything the sect could still do for this event, with what each would change. Best first. */
export function preps(s: GameState, e: BigEvent, now = eventOdds(s, e)): Prep[] {
  const out: Prep[] = [];
  const days = daysTo(s, e);
  const purse = stonesValue(s);
  /** Tries it on a copy: only what really changes the odds is offered. */
  const offer = (p: Omit<Prep, 'win' | 'hurt' | 'more'>, keep = false) => {
    const r = p.act(s);
    if (!r.ok) return;
    const o = eventOdds(r.state, e);
    const hurt = o.hurt - now.hurt;
    if (keep || o.win - now.win >= 0.005 || hurt <= -0.02 || o.mine - now.mine >= 0.5) out.push({ ...p, win: o.win, hurt, more: o.mine - now.mine });
  };
  const party = e.kind === 'tournament' ? tourneyTeam(s, e.entry) : partyFor(s, e);
  const fighters = e.kind === 'attack' ? s.disciples.filter((d) => !d.partyId) : party;

  if (e.kind === 'realm' || e.kind === 'tournament') {
    const ref = e.entry!.ref;
    const can = s.disciples.filter((d) => e.kind === 'tournament' ? !d.partyId : !realmBar(d, ref));
    const backInTime = (d: Disciple) => {
      const p = s.parties.find((x) => x.id === d.partyId);
      return (p ? p.daysLeft : 0) + recoveryDays(s, d) <= days;
    };
    const chosen = chosenFor(s, e.entry!);
    const strongest = (free: (d: Disciple) => boolean) => can.filter((d) => (backInTime(d) || !days) && (free(d) || chosen.includes(d))).sort((a, b) => partyPower(s, [b], e.element) - partyPower(s, [a], e.element)).slice(0, e.max);
    const best = strongest((d) => !eventBar(s, d));
    if (best.length > chosen.length || !chosen.length) {
      offer({
        id: 'party', icon: '👥', first: true, label: chosen.length ? 'Fill the party' : `Choose the strongest ${best.length}`,
        why: `${best.map((d) => d.name).join(', ')}. You can change this below.`,
        act: (x) => planRealm(x, e.entry!.id, [...new Set([...chosen, ...best].map((d) => d.id))].slice(0, e.max), e.entry!.plan?.order),
      });
    }
    // Too few without the craftsmen: say who could join, and what it would change.
    const all = strongest(() => true);
    const extra = all.filter((d) => eventBar(s, d) && !chosen.includes(d));
    if (extra.length && best.length < (e.max ?? 0) && chosen.length >= best.length) {
      offer({
        id: 'arms', icon: '🔔', label: 'Call to arms', why: `${extra.map((d) => d.name).join(', ')} would leave their work and join. They go back to it afterwards.`,
        act: (x) => {
          const r = callToArms(x);
          return r.ok ? planRealm(r.state, e.entry!.id, [...new Set([...chosen, ...all].map((d) => d.id))].slice(0, e.max), e.entry!.plan?.order) : r;
        },
      });
    }
  }
  if (e.kind === 'attack') {
    const free = s.disciples.filter((d) => isAvailable(d) && !d.hallElder && !['gate', 'guardian', 'formation'].includes(d.post) && !isPromised(s, d) && !eventBar(s, d)).sort((a, b) => power(s, b) - power(s, a));
    for (const d of free.slice(0, 2)) offer({ id: `wall-${d.id}`, icon: '🛡️', label: `Call ${d.name} to the walls`, why: `Leaves their work until the attack is over, then goes back to it.`, act: (x) => callToWalls(x, d.id) });
    for (const b of ['wall', 'array'] as const) {
      if (!canBuild(s, b) && buildDays(s, b) <= days) offer({ id: `build-${b}`, icon: b === 'wall' ? '🧱' : '🔆', label: b === 'wall' ? 'Raise the walls' : 'Build the Spirit Gathering Array', why: `${buildCost(s, b)} stones, ready in ${buildDays(s, b)} days.`, act: (x) => build(x, b) });
    }
  }

  // Weapons, scrolls and books already in the stores: to whoever gains most.
  for (const id of Object.keys(s.items)) {
    if ((s.items[id] ?? 0) < 1 || ITEMS[id]?.kind !== 'artifact') continue;
    const d = fighters.filter((x) => canUse(x, id)).sort((a, b) => (a.weapon ? ITEMS[a.weapon].power ?? 0 : 0) - (b.weapon ? ITEMS[b.weapon].power ?? 0 : 0) || power(s, b) - power(s, a))[0];
    if (d) offer({ id: `give-${id}`, icon: ITEMS[id].icon, label: `Give ${d.name} the ${ITEMS[id].label}`, why: 'It lies unused in the stores.', act: (x) => giveItem(x, d.id, id) });
  }
  for (const id of ['mushroomPill', 'qiPill', 'wolfBloodPill']) {
    if ((s.items[id] ?? 0) < 1) continue;
    // Strength pills wear off: only worth taking close to the day.
    if (id === 'wolfBloodPill' && days > 12) continue;
    for (const d of fighters.filter((x) => isAvailable(x) && (id === 'wolfBloodPill' ? !(x.boosts?.wolfBlood ?? 0) : !(x.pillDays > 0 || (x.boosts?.mushroom ?? 0) > 0))).slice(0, 2)) {
      offer({ id: `pill-${id}-${d.id}`, icon: ITEMS[id].icon, label: `Give ${d.name} a ${ITEMS[id].label}`, why: `${ITEMS[id].text} You have ${s.items[id]}.`, act: (x) => givePill(x, d.id, id) });
    }
  }
  const hurt = fighters.find((d) => d.injuryDays >= 2 && !d.partyId);
  if (hurt && (s.items.healPill ?? 0) > 0) offer({ id: `heal-${hurt.id}`, icon: '🩹', label: `Give ${hurt.name} a Healing Pill`, why: `Wounded for ${recoveryDays(s, hurt)} more days. A pill halves it.`, act: (x) => givePill(x, hurt.id, 'healPill') }, recoveryDays(s, hurt) > days);
  if (party.length && s.drilled !== e.key && days >= 1) {
    const cost = DRILL.cost * party.length;
    offer({ id: 'drill', icon: '🥋', label: 'Drill them together', why: `${cost} stones for weapons, meat and medicine. Lasting martial skill; once per event.`, act: (x) => drillParty(x, e.key, party.map((d) => d.id)) }, purse >= cost);
  }
  // What the stores lack, if someone can be back from the market in time.
  if (days >= 1 && !s.parties.some((p) => p.kind === 'errand')) {
    for (const m of s.market) {
      const it = ITEMS[m.item];
      const wants = it.kind === 'artifact' ? fighters.some((d) => canUse(d, m.item)) : m.item === 'talismanCharge' ? e.kind === 'realm' && (s.items.talismanCharge ?? 0) < party.length : m.item === 'qiPill' ? (s.items.qiPill ?? 0) < 1 && days > 12 : false;
      if (!wants || purse < m.price) continue;
      const r = fetchFromMarket(s, m.item, 1, e.entry?.plan?.ids);
      if (!r.ok) continue;
      const trip = r.state.parties[r.state.parties.length - 1];
      if (trip.daysLeft >= days) continue;
      // Worth what it will do once it is here and handed over.
      const then = structuredClone(r.state);
      then.items[m.item] = (then.items[m.item] ?? 0) + 1;
      const d = it.kind === 'artifact' ? fighters.find((x) => canUse(x, m.item)) : undefined;
      const given = d ? giveItem(then, d.id, m.item) : null;
      const o = eventOdds(given?.ok ? given.state : then, e);
      if (o.win - now.win < 0.005 && o.hurt - now.hurt > -0.02 && m.item !== 'qiPill') continue;
      const who = s.disciples.find((x) => x.id === trip.memberIds[0])!;
      out.push({ id: `buy-${m.item}`, icon: '🏪', label: `Buy a ${it.label}`, why: `${m.price} stones. ${who.name} fetches it from the market, back in ${trip.daysLeft} days.`, win: Math.max(o.win, now.win), hurt: Math.min(0, o.hurt - now.hurt), more: o.mine - now.mine, act: (x) => fetchFromMarket(x, m.item, 1, e.entry?.plan?.ids) });
    }
  }
  return out.sort((a, b) => Number(!!b.first) - Number(!!a.first) || (b.win - b.hurt * 0.3) - (a.win - a.hurt * 0.3)).slice(0, 7);
}

/** The sect's fighting strength: its four strongest together. The yardstick for growth between events. */
export function sectStrength(s: GameState): number {
  return Math.round([...s.disciples].map((d) => power(s, d)).sort((a, b) => b - a).slice(0, 4).reduce((a, b) => a + b, 0));
}

/** An expedition the patriarch sent, still out there. */
export const partiesOut = (s: GameState) => s.parties.filter((p) => !p.quiet && (p.kind === 'realm' || p.kind === 'explore' || p.kind === 'job'));

export const dangerOf = (kind: string, ref: string): [number, number] | undefined => (kind === 'realm' ? SECRET_REALMS[ref]?.danger : EXPLORE_SITES[ref]?.danger);
