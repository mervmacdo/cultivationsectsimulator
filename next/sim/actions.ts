// The patriarch's decisions. Each returns a new state or a reason it can't happen.
import { ALLIANCE, GIFT, EXPLORE_PARTY, PLANTS, RUMOUR, TELLERS, ELDER_SEATS, HALL_ELDER, HEIR, BOOST_DAYS, BUILDINGS, DRILL, ERRAND_DAYS, HUNT_GROUNDS, ITEMS, LEARN_DAYS, NEXT_REALM, POSTS, RECRUIT_COST, SECRET_REALMS, SELL_RATE, TRIBULATION, TRIBULATION_PILL } from './data';
import { battleAid, battleRound, escapeWith, finishBattle } from './battle';
import { crafterPost, dropCraft } from './craft';
import { bedCount, plant } from './garden';
import { siteOf } from './rumours';
import { allianceNeeds, giftWait } from './diplomacy';
import { breakthroughNeeds, startTribulation, strike } from './tribulation';
import { chooseEventIn } from './events';
import { canBuild, canHunt, rankGoals, trialFor, trialOdds, TRIAL } from './ranks';
import { mainHallSeats, patriarchReady } from './rules';
import { buildCost, buildDays, capacity, isAvailable, realmIndex } from './rules';
import { gain, pay, stonesValue } from './stones';
import { log, newId, note, takeItem } from './state';
import { bond, farewell } from './memory';
import { sectStrength } from './bigevent';
import { closeHaul, haulGiven, openHaul, wanters } from './haul';
import { callDays } from './calls';
import { makeSignature, signatureOptions } from './persona';
import { arm, desire, takePill } from './spoils';
import { cast, isActive, readScroll, scrollFor, techCost, techDays, techIds, techName } from './techniques';
import { enterRealm, eventBar, workBar, realmBar, realmTaken } from './realms';
import type { BattleAid, BattleTactic, BuildingId, Disciple, GameState, PartyOrder, Policies, PostId, SignatureKind, Tribulation } from './types';

export type ActionResult = { ok: true; state: GameState } | { ok: false; error: string };

export function act(state: GameState, fn: (s: GameState) => string | void | null): ActionResult {
  const s = structuredClone(state);
  const error = fn(s);
  return error ? { ok: false, error } : { ok: true, state: s };
}

const find = (s: GameState, id: string) => s.disciples.find((d) => d.id === id);

export function recruit(state: GameState, id: string): ActionResult {
  return act(state, (s) => {
    const c = s.candidates.find((x) => x.id === id);
    if (!c) return 'They have gone.';
    if (s.disciples.length >= capacity(s)) return 'No room. Build more dormitories.';
    if (!pay(s, RECRUIT_COST)) return `Recruiting costs ${RECRUIT_COST} stones.`;
    s.candidates = s.candidates.filter((x) => x !== c);
    delete c.leaves;
    s.disciples.push(c);
    log(s, `${c.name} joins the sect as an outer disciple.`, 'good');
  });
}

export function dismiss(state: GameState, id: string): ActionResult {
  return act(state, (s) => {
    const d = find(s, id);
    if (!d) return 'No such disciple.';
    if (d.partyId) return `${d.name} is away.`;
    s.disciples = s.disciples.filter((x) => x !== d);
    for (const o of s.disciples) o.mood = Math.max(0, o.mood - 3);
    log(s, `${d.name} is sent down the mountain.`, 'info');
    farewell(s, d, 'was sent away by the patriarch', 8);
  });
}

export function setPost(state: GameState, id: string, post: PostId): ActionResult {
  return act(state, (s) => {
    const d = find(s, id);
    if (!d) return 'No such disciple.';
    const info = POSTS[post];
    if (info.minRealm && realmIndex(d.realm) < realmIndex(info.minRealm)) return `${info.label} needs Foundation Establishment or higher.`;
    if (d.post !== post) {
      dropCraft(s, d);
      d.postDay = s.day;
      d.made = {};
      d.fx = [`→ ${info.icon} ${info.label}`];
      log(s, `${d.name} takes up a new order: ${info.label}.`, 'info');
    }
    d.post = post;
    d.wasPost = undefined;
  });
}

/** Stand on the walls until the attack is over, then back to work. Asked again, they return at once. */
export function callToWalls(state: GameState, id: string): ActionResult {
  return act(state, (s) => {
    const d = find(s, id);
    if (!d) return 'No such disciple.';
    if (d.wasPost) {
      d.post = d.wasPost;
      d.wasPost = undefined;
      return;
    }
    if (!isAvailable(d)) return `${d.name} ${d.partyId ? 'is away' : 'is wounded'}.`;
    if (POSTS[d.post].staysHome || d.hallElder) return `${d.name} already guards the sect.`;
    const busy = eventBar(s, d);
    if (busy) return `${d.name} is ${busy}. Call to arms first.`;
    dropCraft(s, d);
    d.wasPost = d.post;
    d.post = 'gate';
    d.fx = ['🛡️ To the walls!'];
  });
}

/** Pills the patriarch can hand over, to be taken on the spot. */
export const GIVE_PILLS = ['healPill', 'serpentElixir', 'qiPill', 'mushroomPill', 'wolfBloodPill', 'marrowPill', 'lotusPill', 'longevityPill', 'calmPill', 'bambooPill', 'ginsengPill'];

/** Why this pill would be wasted on them today, or null if they can take it. */
export function pillBar(d: Disciple, item: string): string | null {
  if (d.partyId) return `${d.name} is away.`;
  if (!GIVE_PILLS.includes(item)) return `${d.name} can't use that now.`;
  if (item === 'healPill' && d.injuryDays < 2) return `${d.name} does not need it.`;
  if (item === 'serpentElixir' && d.injuryDays < 1) return `${d.name} is not wounded.`;
  if (item === 'marrowPill' && d.constitution >= 10) return `${d.name}'s body can't be made stronger.`;
  if (item === 'bambooPill' && d.mastery >= 50) return `${d.name}'s martial skill is already complete.`;
  if (item === 'calmPill' && d.mood >= 95) return `${d.name} is at peace already.`;
  if (item === 'lotusPill' && d.comprehension >= 10) return `${d.name}'s mind can't be made sharper.`;
  return null;
}

/** Hand a pill straight to a disciple, who takes it at once. */
export function givePill(state: GameState, id: string, item: string): ActionResult {
  return act(state, (s) => {
    const d = find(s, id);
    if (!d) return 'No such disciple.';
    const bar = pillBar(d, item);
    if (bar) return bar;
    if ((s.items[item] ?? 0) < 1) return `There is no ${ITEMS[item].label} in the stores.`;
    if (item === 'healPill') d.injuryDays = Math.ceil(d.injuryDays / 2);
    else if (item === 'serpentElixir') d.injuryDays = 0;
    else if (item === 'wolfBloodPill') d.boosts = { ...d.boosts, wolfBlood: BOOST_DAYS.wolfBlood };
    else takePill(d, item);
    d.fx = [`${ITEMS[item].icon} ${ITEMS[item].label}`];
    takeItem(s, item);
    d.mood = Math.min(100, d.mood + 3);
    const text = `${d.name} takes the ${ITEMS[item].label} you gave them.`;
    log(s, text, 'good');
    note(s, item, text);
  });
}

/** One pill from the stores for everyone wounded at home, the worst hurt first. */
export function treatAll(state: GameState): ActionResult {
  return act(state, (s) => {
    const hurt = s.disciples.filter((d) => d.injuryDays >= 2 && !d.partyId).sort((a, b) => b.injuryDays - a.injuryDays);
    if (!hurt.length) return 'Nobody at home is badly enough hurt to need a pill.';
    const done: string[] = [];
    for (const d of hurt) {
      const id = d.injuryDays >= 8 && takeItem(s, 'serpentElixir') ? 'serpentElixir' : takeItem(s, 'healPill') ? 'healPill' : takeItem(s, 'serpentElixir') ? 'serpentElixir' : null;
      if (!id) break;
      d.injuryDays = id === 'serpentElixir' ? 0 : Math.ceil(d.injuryDays / 2);
      d.fx = [`${ITEMS[id].icon} ${ITEMS[id].label}`];
      d.mood = Math.min(100, d.mood + 3);
      done.push(`${d.name} (${ITEMS[id].label})`);
    }
    if (!done.length) return 'There are no healing pills in the stores.';
    log(s, `You have the wounded treated: ${done.join(', ')}.${done.length < hurt.length ? ` The pills ran out before ${hurt.length - done.length} more.` : ''}`, 'good');
  });
}

/** Put a plant from the stores in one of the garden's beds. */
export function plantBed(state: GameState, bed: number, id: string): ActionResult {
  return act(state, (s) => {
    if (bed < 0 || bed >= bedCount(s)) return 'The garden has no such bed. Raise the Herb Garden for more.';
    if (!PLANTS[id]) return `${ITEMS[id].label} can't be grown.`;
    if ((s.items[id] ?? 0) < 1) return `There is no ${ITEMS[id].label} in the stores to plant.`;
    plant(s, bed, id);
  });
}

/** Pay for a rumour: the place it tells of can be explored from now on. */
export function buyRumour(state: GameState, id: string): ActionResult {
  return act(state, (s) => {
    const r = s.rumours?.find((x) => x.id === id);
    if (!r) return 'That rumour is no longer going round.';
    if (Object.keys(s.sites ?? {}).length >= RUMOUR.max) return `You already hold ${RUMOUR.max} rumours. Explore one of those places first, or let it go.`;
    if (!pay(s, r.price)) return `The rumour costs ${r.price} stones.`;
    s.rumours = s.rumours!.filter((x) => x !== r);
    s.sites = { ...s.sites, [r.id]: r.place };
    log(s, `${TELLERS[r.teller].label} takes ${r.price} stones and tells of the ${r.place.label}. It is marked on your map: choose a party to explore it.`, 'good');
  });
}

/** Give up on a rumour, to make room for another. */
export function dropSite(state: GameState, id: string): ActionResult {
  return act(state, (s) => {
    const x = s.sites?.[id];
    if (!x) return 'No such place.';
    if (s.parties.some((p) => p.target === id)) return 'A party is on its way there.';
    delete s.sites![id];
    log(s, `You let the tale of the ${x.label} go.`, 'info');
  });
}

/** Hunters may leave the chosen ground to fetch what the stores are short of, or not. */
export function setFetch(state: GameState, on: boolean): ActionResult {
  return act(state, (s) => {
    s.policies.huntStay = !on;
    log(s, on ? 'Hunters will fetch ingredients the stores are short of before they hunt.' : 'Hunters will keep to the ground you chose.', 'info');
  });
}

/** Everyone may be chosen, whatever their work, until the next event is over. Called again, it is taken back. */
export function callToArms(state: GameState): ActionResult {
  return act(state, (s) => {
    s.arms = !s.arms;
    log(s, s.arms ? 'You call the sect to arms. Even the alchemists and gardeners may be chosen now.' : 'The call to arms is over. Craftsmen and gardeners stay at their work.', 'info');
  });
}

/** Hard drill for a coming event: costs stones, leaves lasting martial skill. Once per event. */
export function drillParty(state: GameState, key: string, ids: string[]): ActionResult {
  return act(state, (s) => {
    if (s.drilled === key) return 'They have drilled for this already.';
    const who = s.disciples.filter((d) => ids.includes(d.id) && !d.partyId);
    if (!who.length) return 'Choose who goes first.';
    const cost = DRILL.cost * who.length;
    if (!pay(s, cost)) return `Drilling them costs ${cost} stones.`;
    for (const d of who) {
      d.mastery = Math.min(50, d.mastery + DRILL.mastery);
      d.fx = ['🥋 Drilling'];
    }
    who.forEach((a, i) => who.slice(i + 1).forEach((b) => bond(s, a, b, 5)));
    s.drilled = key;
    log(s, `${who.map((d) => d.name).join(', ')} drill${who.length > 1 ? ' together' : 's'} from dawn to dark: +${DRILL.mastery}% martial skill for good.`, 'good');
  });
}

/** Someone who is free walks to the market for one thing. No steward needed. */
export function fetchFromMarket(state: GameState, item: string, qty = 1, spare: string[] = []): ActionResult {
  return act(state, (s) => {
    const offer = s.market.find((m) => m.item === item);
    if (!offer) return 'The market does not have it this month.';
    if (stonesValue(s) < offer.price * qty) return `That costs ${offer.price * qty} stones.`;
    const free = s.disciples.filter((d) => isAvailable(d) && !POSTS[d.post].staysHome && !workBar(s, d) && !d.hallElder);
    // A steward first, then someone who isn't needed for the event, then whoever is left.
    const who = free.sort((a, b) => Number(b.post === 'steward') - Number(a.post === 'steward') || Number(spare.includes(a.id)) - Number(spare.includes(b.id)) || a.layer - b.layer)[0];
    if (!who) return 'Nobody is free to go.';
    const p = { id: newId(s, 'p'), target: 'market', kind: 'errand' as const, memberIds: [who.id], daysLeft: ERRAND_DAYS, totalDays: ERRAND_DAYS, shopping: [{ item, qty }] };
    s.parties.push(p);
    who.partyId = p.id;
    log(s, `${who.name} sets off for the Jade Lake market to buy a ${ITEMS[item].label}.`, 'info');
  });
}

/** Give something from the haul to someone. Those who helped win it and wanted it will remember. */
export function giveFromHaul(state: GameState, id: string, item: string): ActionResult {
  const others = wanters(state, item);
  const r = giveItem(state, id, item);
  if (r.ok) haulGiven(r.state, find(r.state, id)!, item, others.map((o) => find(r.state, o.id)!));
  return r;
}

/** The player keeps the sect they have. */
export function keepSect(state: GameState): ActionResult {
  return act(state, (s) => { s.begun = true; });
}

/** Everything is shared out: back to work, and on to the next event. */
export function finishHaul(state: GameState, share: boolean): ActionResult {
  return act(state, (s) => {
    const err = closeHaul(s, share);
    if (err) return err;
    if (!s.war) s.arms = false;
    s.mark = { day: s.day, strength: sectStrength(s), disciples: s.disciples.length };
  });
}

export function build(state: GameState, b: BuildingId): ActionResult {
  return act(state, (s) => {
    if (s.construction) return `Already building the ${BUILDINGS[s.construction.building].label}.`;
    if (s.buildings[b] >= BUILDINGS[b].max) return 'Already at its highest level.';
    const locked = canBuild(s, b);
    if (locked) return locked;
    if (b !== 'hall' && s.buildings[b] >= s.buildings.hall + 1) return 'Upgrade the Main Hall first.';
    const cost = buildCost(s, b);
    if (!pay(s, cost)) return `Needs ${cost} stones.`;
    const days = buildDays(s, b);
    s.construction = { building: b, daysLeft: days, total: days };
    log(s, `Construction begins: ${BUILDINGS[b].label} level ${s.buildings[b] + 1}.`, 'info');
  });
}

/** Stones that come back if the builders stop today: the share of the price not yet built. */
export function buildRefund(s: GameState): number {
  const c = s.construction;
  return c ? Math.floor((buildCost(s, c.building) * c.daysLeft) / c.total) : 0;
}

/** Send the builders home. The building stays as it was before they started. */
export function cancelBuild(state: GameState): ActionResult {
  return act(state, (s) => {
    if (!s.construction) return 'Nothing is being built.';
    const back = buildRefund(s);
    gain(s, 'low', back);
    log(s, `Work on the ${BUILDINGS[s.construction.building].label} stops. ${back} stones come back.`, 'info');
    s.construction = null;
  });
}

/** Would this artifact, manual or scroll do anything for them right now? */
export function canUse(d: Disciple, item: string): boolean {
  if (d.partyId) return false;
  return ITEMS[item]?.kind === 'talisman' ? !!scrollFor(d, item) : ['artifact', 'skill', 'method'].includes(ITEMS[item]?.kind) && !(d.learning && ITEMS[item].kind !== 'artifact') && desire(d, item) > 0;
}

/** The patriarch hands an item from the stores to a disciple, who uses it at once. Free, and they are honoured. */
export function giveItem(state: GameState, id: string, item: string): ActionResult {
  return act(state, (s) => {
    const d = find(s, id);
    if (!d) return 'No such disciple.';
    if ((s.items[item] ?? 0) < 1) return `There is no ${ITEMS[item].label} in the stores.`;
    if (!canUse(d, item)) return `${d.name} has no use for the ${ITEMS[item].label} now.`;
    const kind = ITEMS[item].kind;
    if (kind === 'skill' || kind === 'method') {
      d.learning = { item, days: LEARN_DAYS }; // the book stays in the library
      const text = `${d.name} begins to study the ${ITEMS[item].label} on your word.`;
      log(s, text, 'good');
      note(s, item, text);
    } else {
      takeItem(s, item);
      if (kind === 'artifact') arm(s, d, item, 'receives the % from your hand');
      else {
        const text = `${d.name} studies the ${ITEMS[item].label} you gave them: ${readScroll(d, item)}.`;
        log(s, text, 'good');
        note(s, item, text);
      }
    }
    d.mood = Math.min(100, d.mood + 3);
  });
}

/** The patriarch has looked at the newest thing. */
export function seenIt(state: GameState): ActionResult {
  return act(state, (s) => {
    s.reveals = (s.reveals ?? []).slice(1);
  });
}

/** Make one of these, ahead of everything else. Optionally puts someone on the order that makes it. */
export function orderOne(state: GameState, recipe: string, who?: string): ActionResult {
  const r = act(state, (s) => {
    if ((s.items[recipe] ?? 0) < 1) return `The sect does not have the ${ITEMS[recipe].label}.`;
    s.craftMode = { ...s.craftMode, [recipe]: 'once' };
    log(s, `You order one ${ITEMS[ITEMS[recipe].makes!].label} to be made.`, 'info');
  });
  return r.ok && who ? setPost(r.state, who, crafterPost(recipe)) : r;
}

/** No more of these unless ordered. */
export function holdCraft(state: GameState, recipe: string): ActionResult {
  return act(state, (s) => {
    s.craftMode = { ...s.craftMode, [recipe]: 'hold' };
  });
}

/** From now on keep this many in stock without being asked. Only once the sect has made its first. */
export function automate(state: GameState, recipe: string, target: number): ActionResult {
  return act(state, (s) => {
    const makes = ITEMS[recipe].makes!;
    if (s.craftMode?.[recipe] && !s.seen?.includes(`made:${makes}`)) return `Have the first ${ITEMS[makes].label} made before making it automatic.`;
    const { [recipe]: _, ...rest } = s.craftMode ?? {};
    s.craftMode = rest;
    const key = ITEMS[recipe].kind === 'recipe' ? 'pillTargets' : 'forgeTargets';
    s.policies[key] = { ...s.policies[key], [makes]: Math.max(1, target) };
  });
}

export function setPolicies(state: GameState, patch: Partial<Policies>): ActionResult {
  return act(state, (s) => {
    s.policies = { ...s.policies, ...patch };
  });
}

/** `busy` says who is kept by their work: for jobs always, for events until a call to arms. */
function checkParty(s: GameState, ids: string[], max: number, busy: (d: Disciple) => string | null = (d) => workBar(s, d)): string | null {
  if (!ids.length || ids.length > max) return `A party needs 1 to ${max} disciples.`;
  for (const id of ids) {
    const d = find(s, id);
    if (!d) return 'No such disciple.';
    if (!isAvailable(d)) return `${d.name} isn't available.`;
    if (POSTS[d.post].staysHome) return `${d.name} is a ${POSTS[d.post].label.toLowerCase()} and stays home. Change their post first.`;
    if (d.hallElder) return `${d.name} runs the ${BUILDINGS[d.hallElder].label} as its elder and stays home.`;
    const work = busy(d);
    if (work) return `${d.name} is ${work}.`;
  }
  return null;
}

/** Keeps the patriarch's choice for a realm. They leave by themselves on the opening day. */
export function planRealm(state: GameState, entryId: string, ids: string[], order: PartyOrder = 'together'): ActionResult {
  return act(state, (s) => {
    const t = s.calendar.find((x) => x.id === entryId && x.kind === 'tournament');
    if (t) {
      if (ids.length > 3) return 'Only three may fight.';
      const busy = s.disciples.find((d) => ids.includes(d.id) && !t.plan?.ids.includes(d.id) && eventBar(s, d));
      if (busy) return `${busy.name} is ${eventBar(s, busy)}. Call to arms first.`;
      if (ids.length) t.plan = { ids, order };
      else delete t.plan;
      return;
    }
    const c = s.calendar.find((x) => x.id === entryId && x.kind === 'realm');
    if (!c) return 'The entrance has already sealed.';
    if (s.day < c.announce) return 'Nobody knows of it yet.';
    if (realmTaken(s, c)) return 'A party has already gone in.';
    const max = SECRET_REALMS[c.ref].party;
    if (ids.length > max) return `Only ${max} can enter.`;
    for (const id of ids) {
      const d = find(s, id);
      if (!d) return 'No such disciple.';
      const bar = realmBar(d, c.ref);
      if (bar) return `${d.name} can't go: ${bar}.`;
      const busy = c.plan?.ids.includes(id) ? null : eventBar(s, d);
      if (busy) return `${d.name} is ${busy}. Call to arms first.`;
    }
    if (ids.length) c.plan = { ids, order, ...(s.day >= c.opens ? { hold: true } : {}) };
    else delete c.plan;
  });
}

/** Sends a party into a realm that is open now. */
export function sendToRealm(state: GameState, entryId: string, ids: string[], order: PartyOrder = 'together'): ActionResult {
  return act(state, (s) => {
    const c = s.calendar.find((x) => x.id === entryId && x.kind === 'realm');
    if (!c || s.day >= c.closes) return 'The entrance has already sealed.';
    if (s.day < c.opens) return 'That realm is not open yet.';
    if (realmTaken(s, c)) return 'A party has already gone in.';
    const err = checkParty(s, ids, SECRET_REALMS[c.ref].party, (d) => (c.plan?.ids.includes(d.id) ? null : eventBar(s, d)));
    if (err) return err;
    const members = ids.map((id) => find(s, id)!);
    const barred = members.find((d) => realmBar(d, c.ref));
    if (barred) return `${barred.name} can't go: ${realmBar(barred, c.ref)}.`;
    enterRealm(s, c, members, order);
  });
}

export function sendToJob(state: GameState, jobId: string, ids: string[], order: PartyOrder = 'together'): ActionResult {
  return act(state, (s) => {
    const j = s.jobs.find((x) => x.id === jobId);
    if (!j) return 'That job is gone.';
    const err = checkParty(s, ids, 4);
    if (err) return err;
    s.jobs = s.jobs.filter((x) => x !== j);
    const p = {
      id: newId(s, 'p'), target: j.id, kind: 'job' as const, memberIds: ids, daysLeft: j.days, totalDays: j.days,
      title: j.title, danger: j.danger, reward: j.reward.low, extra: j.extra, order, calls: callDays(j.days),
    };
    s.parties.push(p);
    for (const id of ids) find(s, id)!.partyId = p.id;
    log(s, `${ids.map((id) => find(s, id)!.name).join(', ')} take the job: ${j.title}.`, 'info');
  });
}

export function sendErrand(state: GameState, shopping: { item: string; qty: number }[]): ActionResult {
  return act(state, (s) => {
    const steward = s.disciples.find((d) => d.post === 'steward' && isAvailable(d));
    if (!steward) return 'Appoint a steward first.';
    const list = shopping.filter((l) => l.qty > 0);
    if (!list.length) return 'The shopping list is empty.';
    const p = { id: newId(s, 'p'), target: 'market', kind: 'errand' as const, memberIds: [steward.id], daysLeft: ERRAND_DAYS, totalDays: ERRAND_DAYS, shopping: list };
    s.parties.push(p);
    steward.partyId = p.id;
    log(s, `${steward.name} sets off for the Jade Lake market with your list.`, 'info');
  });
}

export function sell(state: GameState, item: string, qty: number): ActionResult {
  return act(state, (s) => {
    if (!takeItem(s, item, qty)) return 'Not enough in stock.';
    const v = Math.floor(ITEMS[item].value * SELL_RATE * qty);
    gain(s, 'low', v);
    log(s, `Sold ${qty} ${ITEMS[item].label} for ${v} stones.`, 'info');
  });
}

export function setBid(state: GameState, index: number, bid: number): ActionResult {
  return act(state, (s) => {
    const lot = s.auction[index];
    if (!lot) return 'No such lot.';
    lot.bid = Math.max(0, Math.round(bid));
  });
}

export function setTribulation(state: GameState, patch: Partial<Tribulation>): ActionResult {
  return act(state, (s) => {
    if (s.tribulation?.live) return 'The lightning is already falling.';
    if (!s.tribulation) return 'No tribulation is being prepared.';
    const d = find(s, s.tribulation.discipleId);
    if (patch.usePill && d && (s.items[TRIBULATION_PILL[d.realm]] ?? 0) < 1) return `You have no ${ITEMS[TRIBULATION_PILL[d.realm]].label}.`;
    if (patch.protectorId) {
      const p = find(s, patch.protectorId);
      if (!p || realmIndex(p.realm) < 1) return 'A protector must be at least Foundation Establishment.';
    }
    s.tribulation = { ...s.tribulation, ...patch };
  });
}

export function chooseEvent(state: GameState, id: string, choice: number): ActionResult {
  return act(state, (s) => chooseEventIn(s, id, choice));
}

export function renameSect(state: GameState, name: string): ActionResult {
  return act(state, (s) => {
    const n = name.trim();
    if (!n) return 'The sect needs a name.';
    s.sectName = n.slice(0, 40);
  });
}

/** Forms a disciple's own signature skill. Needs Foundation or above; one per disciple. */
export function formSignature(state: GameState, id: string, kind: SignatureKind, name: string): ActionResult {
  return act(state, (s) => {
    const d = s.disciples.find((x) => x.id === id);
    if (!d) return 'No such disciple.';
    if (realmIndex(d.realm) < 1) return 'A signature skill can only be formed at Foundation Establishment or above.';
    // Skills formed before unique paths existed may be chosen again, once.
    if (d.signature && d.signature.value !== undefined) return `${d.name} already has a signature skill.`;
    if (!signatureOptions(d).some((o) => o.kind === kind)) return 'That path does not suit them.';
    d.signature = makeSignature(d, kind, name, s.day);
    d.mood = Math.min(100, d.mood + 15);
    d.thought = `I have found my own way: the ${d.signature.name}.`;
    log(s, `${d.name} forms a signature skill: the ${d.signature.name}.`, 'good');
  });
}

/** The patriarch tells a disciple to cast one of their techniques now. */
export function castTechnique(state: GameState, id: string, tech: string): ActionResult {
  return act(state, (s) => {
    const d = s.disciples.find((x) => x.id === id);
    if (!d) return 'No such disciple.';
    if (!techIds(d).includes(tech)) return 'They do not know that technique.';
    if (isActive(d, tech)) return 'It is already active.';
    if (d.spirit < techCost(d, tech)) return `Not enough qi: needs ${techCost(d, tech)}, has ${Math.floor(d.spirit)}.`;
    cast(s, d, tech);
    log(s, `${d.name} casts the ${techName(d, tech)} (${techDays(d, tech)} days).`, 'info');
  });
}

export type TribulationAid = 'heal' | 'talisman' | 'stones' | 'patriarch';

/** Open the preparations for a breakthrough. Nothing strikes until beginBreakthrough. */
export function prepareBreakthrough(state: GameState, id: string): ActionResult {
  return act(state, (s) => {
    const d = find(s, id);
    if (!d) return 'No such disciple.';
    if (s.tribulation?.live) return 'The lightning is already falling.';
    const other = s.tribulation && s.tribulation.discipleId !== id ? find(s, s.tribulation.discipleId) : undefined;
    if (other) return `You are already preparing ${other.name}. Begin or put off theirs first.`;
    const missing = notReady(s, id);
    if (missing) return missing;
    s.tribulation = { discipleId: id, usePill: false, protectorId: null, talismans: 0 };
  });
}

/** Put it off. The disciple stays at their peak, ready for whenever you decide. */
export function cancelBreakthrough(state: GameState): ActionResult {
  return act(state, (s) => {
    if (!s.tribulation) return 'No breakthrough is being prepared.';
    if (s.tribulation.live) return 'The lightning is already falling.';
    s.tribulation = null;
  });
}

/** The patriarch gives the word and the tribulation begins at once. */
export function beginBreakthrough(state: GameState): ActionResult {
  return act(state, (s) => {
    if (!s.tribulation) return 'No breakthrough is being prepared.';
    if (s.tribulation.live) return 'The lightning is already falling.';
    const missing = notReady(s, s.tribulation.discipleId);
    if (missing) return missing;
    if (s.battle) return 'The sect is under attack.';
    startTribulation(s);
  });
}

function notReady(s: GameState, id: string): string | null {
  const d = find(s, id);
  if (!d) return 'No such disciple.';
  const needs = breakthroughNeeds(s, d);
  if (!needs.length) return `${d.name} is already at the highest realm.`;
  const missing = needs.filter((n) => !n.done);
  return missing.length ? `${d.name} is not ready. Still needed: ${missing.map((n) => n.text.toLowerCase()).join(', ')}.` : null;
}

/** The next lightning strike of a live tribulation. */
export function tribulationStrike(state: GameState): ActionResult {
  return act(state, (s) => (strike(s) ? undefined : 'No tribulation is under way.'));
}

/** Step in between strikes. */
export function aidTribulation(state: GameState, aid: TribulationAid): ActionResult {
  return act(state, (s) => {
    const t = s.tribulation;
    const L = t?.live;
    if (!t || !L || L.done) return 'No tribulation is under way.';
    const d = s.disciples.find((x) => x.id === t.discipleId);
    const next = d && NEXT_REALM[d.realm];
    if (!d || !next) return 'No tribulation is under way.';
    switch (aid) {
      case 'heal':
        if ((L.heals ?? 0) >= TRIBULATION.maxHeals) return `Their body can take no more than ${TRIBULATION.maxHeals} pills in one tribulation.`;
        if (!takeItem(s, 'healPill')) return 'No healing pills left.';
        L.heals = (L.heals ?? 0) + 1;
        L.hp = Math.min(L.maxHp, L.hp + TRIBULATION.healPill);
        log(s, `A healing pill is thrown to ${d.name} between strikes.`, 'info');
        return;
      case 'talisman':
        if (L.block >= 0.8) return 'Talismans already cover the next strike.';
        if ((L.tals ?? 0) >= TRIBULATION.maxTalismans) return `The storm burns every talisman after the first ${TRIBULATION.maxTalismans}.`;
        if (!takeItem(s, 'talismanCharge')) return 'No protective talismans left.';
        L.tals = (L.tals ?? 0) + 1;
        L.block = Math.min(0.8, L.block + TRIBULATION.talismanBlock);
        return;
      case 'stones': {
        if (L.boost > 0) return 'The array is already blazing for this strike.';
        if (!pay(s, TRIBULATION.stonesCost[next])) return 'Not enough spirit stones.';
        L.boost = TRIBULATION.stonesBoost;
        return;
      }
      case 'patriarch':
        if (L.patriarchUsed) return 'You have already stepped in once.';
        if (!patriarchReady(s)) return 'You are wounded or in seclusion and cannot step in.';
        L.patriarchUsed = true;
        L.block = 1;
        s.renown = Math.max(0, s.renown - TRIBULATION.patriarchRenown);
        log(s, `The patriarch rises into the storm to take the next strike for ${d.name}.`, 'big');
        return;
    }
  });
}

/** Leave the tribulation scene once it is over. */
export function closeTribulation(state: GameState): ActionResult {
  return act(state, (s) => {
    if (!s.tribulation?.live?.done) return 'The tribulation is not over yet.';
    s.tribulation = null;
  });
}

/** Fight one round of the battle at the walls. */
export function fightRound(state: GameState, tactic: BattleTactic, duelist?: string): ActionResult {
  return act(state, (s) => battleRound(s, tactic, duelist));
}

/** Throw something the sect has into the battle between rounds. */
export function aidBattle(state: GameState, aid: BattleAid, ref?: string): ActionResult {
  return act(state, (s) => battleAid(s, aid, ref));
}

/** Leave the rest of the battle to the elders. */
export function eldersCommand(state: GameState): ActionResult {
  return act(state, (s) => {
    if (!s.battle || s.battle.done) return 'There is no battle to fight.';
    finishBattle(s);
  });
}

/** The sect is lost: these disciples escape to rebuild it. */
export function escapeSect(state: GameState, ids: string[]): ActionResult {
  return act(state, (s) => escapeWith(s, ids));
}

/** Leave the battle scene once it is over. */
export function closeBattle(state: GameState): ActionResult {
  return act(state, (s) => {
    if (!s.battle?.done) return 'The battle is not over yet.';
    if (s.battle.done === 'fallen') return 'Choose who escapes first.';
    const b = s.battle;
    const home = s.disciples.filter((d) => !d.partyId);
    s.battle = undefined;
    if (b.had) openHaul(s, b.had, {
      title: b.kind === 'tide' ? 'the beast tide' : b.war ? 'the assault' : b.rival ? 'the raid' : 'the bandit attack', outcome: b.done === 'won' ? 'The sect stands' : 'The walls were broken', good: b.done === 'won',
      memberIds: home.map((d) => d.id), names: home.map((d) => d.name), lines: b.report.slice(-1),
    });
  });
}

/** Leave the scene of a fight on the road. */
export function closeSkirmish(state: GameState): ActionResult {
  return act(state, (s) => {
    s.skirmish = undefined;
  });
}

/** A gift to a neighbouring sect: warmer relations, fewer old grudges. */
export function sendGift(state: GameState, id: string): ActionResult {
  return act(state, (s) => {
    const r = s.rivals.find((x) => x.id === id);
    if (!r) return 'No such sect.';
    const wait = giftWait(s, r);
    if (wait) return `Another gift so soon would look like begging. Wait ${wait} more days.`;
    if (!pay(s, GIFT.cost)) return `A worthy gift costs ${GIFT.cost} stones.`;
    r.giftDay = s.day;
    r.relation = Math.min(100, r.relation + GIFT.relation);
    r.grudge = Math.max(0, (r.grudge ?? 0) - GIFT.grudge);
    log(s, `Your gifts reach ${r.patriarch ?? r.name}. Relations with the ${r.name} rise to ${Math.round(r.relation)}.`, 'good');
  });
}

/** Propose an alliance. They accept when everything they ask for is met. */
export function proposeAlliance(state: GameState, id: string): ActionResult {
  return act(state, (s) => {
    const r = s.rivals.find((x) => x.id === id);
    if (!r) return 'No such sect.';
    if (r.ally) return `The ${r.name} is already your ally.`;
    const missing = allianceNeeds(s, r).filter((n) => !n.done);
    if (missing.length) return `${r.patriarch ?? r.name} would refuse. Still needed: ${missing.map((n) => n.text).join('; ')}.`;
    pay(s, ALLIANCE.cost);
    r.ally = true;
    s.events = s.events.filter((e) => !(e.kind === 'alliance' && e.ref === id));
    log(s, `${r.patriarch ?? r.name} drinks the oath wine. The ${r.name} is now your ally and will come when the sect is attacked.`, 'big');
  });
}

/** Send the sect's demon hunters to another ground. */
export function setHuntGround(state: GameState, id: string): ActionResult {
  return act(state, (s) => {
    const g = HUNT_GROUNDS[id];
    if (!g) return 'No such place.';
    const locked = canHunt(s, id);
    if (locked) return locked;
    if (s.renown < g.renown) return `Your hunters need ${g.renown} renown before they dare go to the ${g.label}.`;
    s.policies.huntGround = id;
    log(s, `Demon hunters will now hunt in the ${g.label}.`, 'info');
  });
}

/** Call the promotion trial once every goal of the current rank is met. */
export function beginTrial(state: GameState): ActionResult {
  return act(state, (s) => {
    const t = trialFor(s);
    if (!t) return 'Your sect is at the highest rank there is, for now.';
    if (s.trial) return 'A trial is already under way.';
    if ((s.trialAfter ?? 0) > s.day) return `The sect is still recovering face. Try again in ${s.trialAfter! - s.day} days.`;
    const left = rankGoals(s).filter((g) => !g.done);
    if (left.length) return `Not ready: ${left.map((g) => g.text.toLowerCase()).join(', ')}.`;
    s.trial = { ends: s.day + TRIAL.days };
    log(s, `${t.label} begins. In ${TRIAL.days} days the sect will be judged (odds now ${Math.round(trialOdds(t) * 100)}%).`, 'big');
  });
}

/** Put a Foundation-or-higher disciple in charge of a hall (or relieve them with null). */
export function appointElder(state: GameState, id: string, hall: BuildingId | null): ActionResult {
  return act(state, (s) => {
    const d = find(s, id);
    if (!d) return 'No such disciple.';
    if (!hall) {
      if (!d.hallElder) return `${d.name} runs no hall.`;
      log(s, `${d.name} steps down as elder of the ${BUILDINGS[d.hallElder].label}.`, 'info');
      d.hallElder = undefined;
      return;
    }
    const seats = ELDER_SEATS[s.sectRank ?? 0] ?? 0;
    if (!seats) return 'Hall elders come with rank 4, Regional Power.';
    if (hall === 'hall') {
      if (d.realm === 'qi') return 'Only a Foundation cultivator or higher can sit on the Main Hall council.';
      if (d.partyId) return `${d.name} is away.`;
      const council = s.disciples.filter((x) => x.hallElder === 'hall' && x !== d).length;
      if (council >= mainHallSeats(s)) return `The Main Hall has ${mainHallSeats(s)} elder seats, all filled. Dismiss one to make room.`;
      d.hallElder = 'hall';
      d.mood = Math.min(100, d.mood + 10);
      d.fx = ['🏯 Main Hall elder'];
      log(s, `${d.name} takes a seat on the Main Hall elder council. ${HALL_ELDER.hall!.text}`, 'good');
      return;
    }
    if (!HALL_ELDER[hall]) return 'That building needs no elder.';
    if (s.buildings[hall] < 1) return `Build the ${BUILDINGS[hall].label} first.`;
    if (d.realm === 'qi') return 'Only a Foundation cultivator or higher can run a hall.';
    if (d.partyId) return `${d.name} is away.`;
    const taken = s.disciples.find((x) => x.hallElder === hall && x !== d);
    if (taken) return `${taken.name} already runs the ${BUILDINGS[hall].label}.`;
    if ((!d.hallElder || d.hallElder === 'hall') && s.disciples.filter((x) => x.hallElder && x.hallElder !== 'hall').length >= seats) return `A sect of this rank has ${seats} elder seats, all filled.`;
    d.hallElder = hall;
    d.mood = Math.min(100, d.mood + 10);
    d.fx = [`🏛️ Elder of the ${BUILDINGS[hall].label}`];
    log(s, `${d.name} is made elder of the ${BUILDINGS[hall].label}. ${HALL_ELDER[hall]!.text}`, 'good');
  });
}

/** Name the patriarch's heir (Great Sect). */
export function chooseHeir(state: GameState, id: string): ActionResult {
  return act(state, (s) => {
    const d = find(s, id);
    if (!d) return 'No such disciple.';
    if ((s.sectRank ?? 0) < 4) return 'Only a Great Sect names an heir.';
    if (d.realm === 'qi') return 'The heir must be a Foundation cultivator or higher.';
    if (s.heir === d.id) return `${d.name} is already your heir.`;
    const old = s.disciples.find((x) => x.id === s.heir);
    if (old) old.mood = Math.max(0, old.mood - 25);
    s.heir = d.id;
    d.mood = 100;
    d.fx = ['👑 Named heir'];
    for (const o of s.disciples) if (o !== d && o.realm === d.realm && o !== old) o.mood = Math.max(0, o.mood - 5);
    log(s, `${d.name} is named heir to the patriarch.${old ? ` ${old.name} is passed over and takes it hard.` : ''} The heir cultivates ${Math.round(HEIR.qi * 100)}% faster and the sect gains ${HEIR.renown} renown a month.`, 'big');
  });
}

/** Send a chosen party to explore a place. They come back with treasure, or hurt, or not at all. */
export function sendExplore(state: GameState, site: string, ids: string[], order: PartyOrder = 'together'): ActionResult {
  return act(state, (s) => {
    const x = siteOf(s, site);
    if (!x) return 'No such place.';
    if (s.renown < x.renown) return `The way to the ${x.label} is only known to sects with ${x.renown} renown.`;
    const err = checkParty(s, ids, EXPLORE_PARTY);
    if (err) return err;
    const p = { id: newId(s, 'p'), target: site, kind: 'explore' as const, memberIds: ids, daysLeft: x.days, totalDays: x.days, title: x.label, order, calls: callDays(x.days), ...(s.sites?.[site] ? { site: x } : {}) };
    s.parties.push(p);
    for (const id of ids) find(s, id)!.partyId = p.id;
    log(s, `${ids.map((id) => find(s, id)!.name).join(', ')} set out to explore the ${x.label}. Back in about ${x.days} days.`, 'info');
  });
}
