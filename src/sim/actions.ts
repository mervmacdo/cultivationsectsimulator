// Player actions. Each returns a new state, or an error explaining why it can't happen.
import {
  BEAST_CORE_VALUE, BREAKTHROUGH, BUILDINGS, MAX_PARTY, PILLS, QI_PILL_DAYS, RECRUIT_COST, REWARD_COST,
  REWARD_LOYALTY, SELL_WITHOUT_VAULT, SITES,
} from './config';
import { rand } from './rng';
import { breakthroughChance, brewCost, buildCost, buildDays, canBreakthrough, capacity, status } from './rules';
import { injure, log, newId } from './state';
import type { BuildingId, Disciple, Duty, GameState, Orders, PillId, RivalId, SiteId } from './types';
import { applyEventChoice } from './events';
import { MARKET_HERBS, MARKET_RENOWN } from './config';

export type ActionResult = { ok: true; state: GameState } | { ok: false; error: string };

/** Runs a mutation on a copy. The mutation returns an error string to abort. */
function act(state: GameState, fn: (s: GameState) => string | void): ActionResult {
  const s = structuredClone(state);
  const error = fn(s);
  return error ? { ok: false, error } : { ok: true, state: s };
}

function findDisciple(s: GameState, id: string): Disciple | undefined {
  return s.disciples.find((d) => d.id === id);
}

export function recruit(state: GameState, candidateId: string): ActionResult {
  return act(state, (s) => {
    const c = s.candidates.find((x) => x.id === candidateId);
    if (!c) return 'That candidate has left.';
    if (s.disciples.length >= capacity(s)) return 'The sect is full. Upgrade the Main Hall.';
    if (s.resources.stones < RECRUIT_COST) return `Recruiting costs ${RECRUIT_COST} stones.`;
    s.resources.stones -= RECRUIT_COST;
    s.candidates = s.candidates.filter((x) => x !== c);
    s.disciples.push(c);
    log(s, `${c.name} joins the sect.`, 'good');
  });
}

export function startBuilding(state: GameState, b: BuildingId): ActionResult {
  return act(state, (s) => {
    if (s.construction) return `Already building the ${BUILDINGS[s.construction.building].label}.`;
    const cost = buildCost(s, b);
    if (s.resources.stones < cost) return `Needs ${cost} stones.`;
    s.resources.stones -= cost;
    s.construction = { building: b, daysLeft: buildDays(s, b) };
    log(s, `Construction begins on ${BUILDINGS[b].label} level ${s.buildings[b] + 1}.`, 'info');
  });
}

export function brew(state: GameState, pill: PillId): ActionResult {
  return act(state, (s) => {
    const p = PILLS[pill];
    if (s.buildings.alchemyRoom < p.alchemyLevel) return `Needs Alchemy Room level ${p.alchemyLevel}.`;
    const cost = brewCost(s, pill);
    if (s.resources.herbs < cost) return `Needs ${cost} herbs.`;
    s.resources.herbs -= cost;
    s.pills[pill]++;
  });
}

export function giveQiPill(state: GameState, discipleId: string): ActionResult {
  return act(state, (s) => {
    const d = findDisciple(s, discipleId);
    if (!d) return 'No such disciple.';
    if (s.pills.qiGathering < 1) return 'No Qi Gathering Pills.';
    if (d.expeditionId) return `${d.name} is away.`;
    s.pills.qiGathering--;
    d.qiPillDays += QI_PILL_DAYS;
  });
}

export function giveHealingPill(state: GameState, discipleId: string): ActionResult {
  return act(state, (s) => {
    const d = findDisciple(s, discipleId);
    if (!d) return 'No such disciple.';
    if (s.pills.healing < 1) return 'No Healing Pills.';
    if (d.injuryDays <= 0) return `${d.name} is not injured.`;
    if (d.expeditionId) return `${d.name} is away.`;
    s.pills.healing--;
    d.injuryDays = Math.ceil(d.injuryDays / 2);
  });
}

export function attemptBreakthrough(state: GameState, discipleId: string, useFoundationPill: boolean): ActionResult {
  return act(state, (s) => {
    const d = findDisciple(s, discipleId);
    if (!d) return 'No such disciple.';
    if (!canBreakthrough(d)) return `${d.name} is not ready.`;
    if (useFoundationPill && s.pills.foundation < 1) return 'No Foundation Pills.';
    if (useFoundationPill) s.pills.foundation--;

    const p = breakthroughChance(d, useFoundationPill);
    const roll = rand(s);
    if (roll < p) {
      d.realm = 'foundation';
      d.layer = 1;
      d.qi = 0;
      d.loyalty = Math.min(100, d.loyalty + 5);
      s.renown += BREAKTHROUGH.renown;
      log(s, `${d.name} breaks through to Foundation Establishment! The valley trembles.`, 'good');
    } else if (roll >= BREAKTHROUGH.deviationRoll) {
      d.qi = Math.floor(d.qi / 2);
      injure(d, BREAKTHROUGH.deviationDays, 'qi deviation');
      log(s, `${d.name} suffers a qi deviation and is crippled for a year.`, 'bad');
    } else {
      d.qi = Math.floor(d.qi / 2);
      injure(d, BREAKTHROUGH.injuryDays, 'failed breakthrough');
      log(s, `${d.name} fails the breakthrough, losing half their qi.`, 'bad');
    }
  });
}

export function sendExpedition(state: GameState, siteId: SiteId, memberIds: string[]): ActionResult {
  return act(state, (s) => {
    if (memberIds.length < 1 || memberIds.length > MAX_PARTY) return `A party needs 1 to ${MAX_PARTY} disciples.`;
    const members = memberIds.map((id) => findDisciple(s, id));
    for (const d of members) {
      if (!d) return 'No such disciple.';
      if (status(d) !== 'cultivating') return `${d.name} is not available.`;
    }
    if (!s.discovered.includes(siteId)) return 'Scouts have not found that place yet.';
    const e = { id: newId(s, 'e'), siteId, memberIds: [...memberIds], daysLeft: SITES[siteId].days };
    s.expeditions.push(e);
    for (const d of members) d!.expeditionId = e.id;
    log(s, `${members.map((d) => d!.name).join(', ')} set out for ${SITES[siteId].label}.`, 'info');
  });
}

export function equipTreasure(state: GameState, treasureId: string, discipleId: string | null): ActionResult {
  return act(state, (s) => {
    const t = s.treasures.find((x) => x.id === treasureId);
    if (!t) return 'No such treasure.';
    const holder = s.disciples.find((d) => d.treasureId === treasureId);
    if (holder?.expeditionId) return `${holder.name} is away with it.`;
    if (holder) holder.treasureId = null;
    if (discipleId) {
      const d = findDisciple(s, discipleId);
      if (!d) return 'No such disciple.';
      if (d.expeditionId) return `${d.name} is away.`;
      d.treasureId = treasureId;
    }
  });
}

export function sellTreasure(state: GameState, treasureId: string): ActionResult {
  return act(state, (s) => {
    const t = s.treasures.find((x) => x.id === treasureId);
    if (!t) return 'No such treasure.';
    const holder = s.disciples.find((d) => d.treasureId === treasureId);
    if (holder?.expeditionId) return `${holder.name} is away with it.`;
    if (holder) holder.treasureId = null;
    const price = Math.floor(t.value * SELL_WITHOUT_VAULT);
    s.treasures = s.treasures.filter((x) => x !== t);
    s.resources.stones += price;
    log(s, `Sold the ${t.name} for ${price} stones.`, 'info');
  });
}

export function sellBeastCores(state: GameState): ActionResult {
  return act(state, (s) => {
    const n = s.resources.beastCores;
    if (n < 1) return 'No beast cores.';
    s.resources.beastCores = 0;
    s.resources.stones += n * BEAST_CORE_VALUE;
    log(s, `Sold ${n} beast core${n > 1 ? 's' : ''} for ${n * BEAST_CORE_VALUE} stones.`, 'info');
  });
}

export function rewardDisciple(state: GameState, discipleId: string): ActionResult {
  return act(state, (s) => {
    const d = findDisciple(s, discipleId);
    if (!d) return 'No such disciple.';
    if (s.resources.stones < REWARD_COST) return `A reward costs ${REWARD_COST} stones.`;
    if (d.loyalty >= 100) return `${d.name} is already utterly loyal.`;
    s.resources.stones -= REWARD_COST;
    d.loyalty = Math.min(100, d.loyalty + REWARD_LOYALTY);
  });
}

export function renameSect(state: GameState, name: string): ActionResult {
  return act(state, (s) => {
    const trimmed = name.trim().slice(0, 40);
    if (!trimmed) return 'The sect needs a name.';
    s.sectName = trimmed;
  });
}

export function chooseEvent(state: GameState, eventId: string, choice: number): ActionResult {
  return act(state, (s) => applyEventChoice(s, eventId, choice) ?? undefined);
}

export function setOrders(state: GameState, patch: Partial<Orders>): ActionResult {
  return act(state, (s) => {
    s.orders = { ...s.orders, ...patch };
  });
}

/** Jade Lake Market: buy herbs for stones once renown opens the market. */
export function buyHerbs(state: GameState): ActionResult {
  return act(state, (s) => {
    if (s.renown < MARKET_RENOWN) return `The market traders don't know you yet (${MARKET_RENOWN} renown).`;
    if (s.resources.stones < MARKET_HERBS.stones) return `Needs ${MARKET_HERBS.stones} stones.`;
    s.resources.stones -= MARKET_HERBS.stones;
    s.resources.herbs += MARKET_HERBS.herbs;
  });
}

/** Send a gift to warm relations with a rival sect. */
export function giftRival(state: GameState, rivalId: RivalId): ActionResult {
  return act(state, (s) => {
    const r = s.rivals.find((x) => x.id === rivalId);
    if (!r) return 'No such sect.';
    if (s.resources.stones < 60) return 'A worthy gift costs 60 stones.';
    s.resources.stones -= 60;
    r.relation = Math.min(100, r.relation + 15);
    log(s, `You send gifts to ${r.name}. Relations warm.`, 'info');
  });
}

export function setDuty(state: GameState, discipleId: string, duty: Duty): ActionResult {
  return act(state, (s) => {
    const d = findDisciple(s, discipleId);
    if (!d) return 'No such disciple.';
    if (duty === 'alchemy' && s.buildings.alchemyRoom < 1) return 'Pill making needs an Alchemy Room.';
    if (d.duty !== duty) d.craft = 0;
    d.duty = duty;
  });
}
