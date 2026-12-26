// The simulation clock. advanceDay(state) in, new state out. No UI code here.
import {
  BUILDINGS, CANDIDATE_INTERVAL, CONTRIBUTION_PER_STONES, DEATH_RENOWN, DESERTION_RENOWN, DESERT_CHANCE,
  DESERT_LOYALTY, GREEDY_CUT, HERBS_PER_GARDEN_LEVEL, OFFLINE_DEATHS, OFFLINE_UPKEEP, OFFLINE_NEAR_DEATH_DAYS, OUTCOMES,
  PERMADEATH, RATIO_SWING, RECKLESS_INJURY, BEAST_LUCK, BODY_INJURY, TALISMAN_PARTY_INJURY, REALMS, SITES, TREASURE_NAMES, TREASURE_VALUE_PER_POWER,
  UPKEEP_PER_DISCIPLE, ARTIFACT_COST, ARTIFACT_CRAFT, MASTERY_CAP, MASTERY_PER_DAY, PILL_CRAFT,
  SCROLL_RENOWN_CRAFT, TALISMAN_CRAFT, TALISMAN_INJURY, PURSE_DAILY, POST_CONTRIBUTION, HUNT_FIND_CHANCE, HUNT_STONES,
  HUNT_CORE_CHANCE, HUNT_INJURY_CHANCE,
} from './config';
import { chance, pick, rand, randInt } from './rng';
import { brewCost, dutySpeed, rankOf, lifespanDays, partyPower, qiNeeded, realmLabel, status, dailyQi } from './rules';
import { advanceAmbition, injure, log, newId, rollCandidates } from './state';
import type { Disciple, Expedition, GameState } from './types';
import { tickEvents } from './events';
import { tickDisciples, tickOrders, tickWorld } from './world';

export interface AdvanceOptions {
  /** Offline catch-up: injuries can happen, but deaths and desertions cannot. */
  offline?: boolean;
}

export function advanceDay(state: GameState, opts: AdvanceOptions = {}): GameState {
  return advanceDays(state, 1, opts);
}

export function advanceDays(state: GameState, days: number, opts: AdvanceOptions = {}): GameState {
  const s = structuredClone(state);
  for (let i = 0; i < days; i++) step(s, opts);
  return s;
}

function canDie(opts: AdvanceOptions): boolean {
  return PERMADEATH && (OFFLINE_DEATHS || !opts.offline);
}

/** Mutates s by one day. */
function step(s: GameState, opts: AdvanceOptions): void {
  s.day++;

  // Construction
  if (s.construction) {
    s.construction.daysLeft--;
    if (s.construction.daysLeft <= 0) {
      const b = s.construction.building;
      s.buildings[b]++;
      s.renown += BUILDINGS[b].renown;
      log(s, `${BUILDINGS[b].label} reaches level ${s.buildings[b]}.`, 'good');
      s.construction = null;
    }
  }

  // Herb garden
  s.resources.herbs += HERBS_PER_GARDEN_LEVEL * s.buildings.herbGarden;

  // Upkeep: unpaid upkeep erodes loyalty; paid upkeep lets low loyalty slowly recover.
  const upkeep = opts.offline && !OFFLINE_UPKEEP ? 0 : UPKEEP_PER_DISCIPLE * s.disciples.length;
  const paid = s.resources.stones >= upkeep;
  s.resources.stones = paid ? s.resources.stones - upkeep : 0;
  if (!paid && s.disciples.length > 0 && s.day % 5 === 0) log(s, 'The treasury is empty. Disciples go unpaid.', 'bad');

  // Monthly stipend, paid into each disciple's own purse on the first of the month.
  if (s.day % 30 === 1) payStipends(s);

  for (const d of [...s.disciples]) {
    d.ageDays++;
    if (!paid) d.loyalty = Math.max(0, d.loyalty - 2);
    else if (d.loyalty < 50) d.loyalty = Math.min(50, d.loyalty + 0.2);

    if (d.ageDays > lifespanDays(d) && canDie(opts) && !d.expeditionId) {
      removeDisciple(s, d, true);
      log(s, `${d.name} passes away of old age.`, 'bad');
      continue;
    }

    if (d.qiPillDays > 0) d.qiPillDays--;

    if (d.injuryDays > 0 && !d.expeditionId) {
      d.injuryDays--;
      if (d.injuryDays === 0) {
        log(s, `${d.name} has recovered.`, 'info');
        d.injuryLabel = null;
      }
      continue;
    }

    if (status(d) === 'cultivating') {
      cultivate(s, d);
      work(s, d);
    }
  }

  // Expeditions
  for (const e of [...s.expeditions]) {
    e.daysLeft--;
    if (e.daysLeft <= 0) resolveExpedition(s, e, opts);
  }

  // Desertion
  if (canDie(opts)) {
    for (const d of [...s.disciples]) {
      if (d.loyalty < DESERT_LOYALTY && !d.expeditionId && chance(s, DESERT_CHANCE)) {
        const t = d.treasureId ? s.treasures.find((x) => x.id === d.treasureId) : undefined;
        if (t) s.treasures = s.treasures.filter((x) => x !== t);
        removeDisciple(s, d, false);
        s.renown = Math.max(0, s.renown + DESERTION_RENOWN);
        log(s, `${d.name} deserts the sect in the night${t ? `, taking the ${t.name}` : ''}.`, 'bad');
      }
    }
  }

  // Candidates arrive at the gate
  if (s.day % CANDIDATE_INTERVAL === 0) {
    s.candidates = rollCandidates(s);
    log(s, `${s.candidates.length} candidate${s.candidates.length > 1 ? 's arrive' : ' arrives'} at the sect gate.`, 'info');
  }

  tickWorld(s, !!opts.offline);
  tickOrders(s);
  tickDisciples(s, !!opts.offline);
  tickEvents(s, !!opts.offline);
}

function cultivate(s: GameState, d: Disciple): void {
  const realm = REALMS[d.realm];
  const wasPeak = d.layer === realm.layers && d.qi >= qiNeeded(d);
  const qi = dailyQi(s, d);
  if (d.purse >= PURSE_DAILY) d.purse -= PURSE_DAILY;
  d.qi += qi;
  // Layers within a realm advance automatically; the realm gate waits for the player.
  while (d.qi >= qiNeeded(d) && d.layer < realm.layers) {
    d.qi -= qiNeeded(d);
    d.layer++;
  }
  if (d.layer === realm.layers && d.qi >= qiNeeded(d)) {
    d.qi = qiNeeded(d);
    if (!wasPeak) {
      log(
        s,
        d.realm === 'qi'
          ? `${d.name} reaches the peak of Qi Condensation and is ready to attempt Foundation Establishment.`
          : `${d.name} reaches ${realmLabel(d)} peak, the limit of what this valley can teach.`,
        'good',
      );
    }
  }
}

/** A day at their duty. */
function work(s: GameState, d: Disciple): void {
  const speed = dutySpeed(d);
  if (d.duty !== 'cultivate') d.contribution += POST_CONTRIBUTION;
  switch (d.duty) {
    case 'cultivate':
    case 'guard':
    case 'guardian':
      return;
    case 'hunt':
      if (!chance(s, HUNT_FIND_CHANCE * speed)) return;
      {
        const stones = Math.round(randInt(s, HUNT_STONES[0], HUNT_STONES[1]) * (1 + d.layer / 5) * (d.realm === 'foundation' ? 3 : 1));
        s.resources.stones += stones;
        d.contribution += 2;
        const core = chance(s, HUNT_CORE_CHANCE);
        if (core) s.resources.beastCores++;
        if (chance(s, HUNT_INJURY_CHANCE * (d.path === 'body' ? BODY_INJURY : 1))) {
          injure(d, 5, 'clawed by a demon');
          log(s, `${d.name} slays a demon for ${stones} stones but is clawed.`, 'bad');
        } else if (core || stones >= 20) {
          log(s, `${d.name} hunts down a demon: ${stones} stones${core ? ' and a beast core' : ''}.`, 'good');
        }
      }
      return;
    case 'herbs':
      d.craft += speed * (s.buildings.herbGarden > 0 ? 1.5 : 1);
      while (d.craft >= 1) {
        d.craft--;
        s.resources.herbs++;
      }
      return;
    case 'alchemy': {
      if (s.buildings.alchemyRoom < 1) return;
      // Healing Pills first if the order wants more, else Qi Gathering Pills.
      const pill = s.pills.healing < s.orders.healingPillStock ? 'healing' : 'qiGathering';
      const cost = brewCost(s, pill);
      if (d.craft + speed >= PILL_CRAFT && s.resources.herbs < cost) return; // waits for herbs
      d.craft += speed;
      if (d.craft >= PILL_CRAFT) {
        d.craft -= PILL_CRAFT;
        s.resources.herbs -= cost;
        s.pills[pill]++;
      }
      return;
    }
    case 'artifacts':
      if (d.craft + speed >= ARTIFACT_CRAFT && s.resources.stones < ARTIFACT_COST) return;
      d.craft += speed;
      if (d.craft >= ARTIFACT_CRAFT) {
        d.craft -= ARTIFACT_CRAFT;
        s.resources.stones -= ARTIFACT_COST;
        const power = randInt(s, 10, 25) + d.layer * 2 + (d.realm === 'foundation' ? 30 : 0);
        const t = { id: newId(s, 't'), name: pick(s, TREASURE_NAMES), power, value: power * TREASURE_VALUE_PER_POWER };
        s.treasures.push(t);
        log(s, `${d.name} forges a ${t.name} (+${power} power).`, 'good');
      }
      return;
    case 'talismans':
      d.craft += speed;
      while (d.craft >= TALISMAN_CRAFT) {
        d.craft -= TALISMAN_CRAFT;
        s.resources.talismans++;
      }
      return;
    case 'scrolls':
      d.craft += speed;
      if (d.craft >= SCROLL_RENOWN_CRAFT) {
        d.craft -= SCROLL_RENOWN_CRAFT;
        s.renown++;
      }
      return;
    case 'training':
      d.mastery = Math.min(MASTERY_CAP, d.mastery + MASTERY_PER_DAY * speed);
      return;
  }
}

function removeDisciple(s: GameState, d: Disciple, died: boolean): void {
  s.disciples = s.disciples.filter((x) => x.id !== d.id);
  if (died) s.renown = Math.max(0, s.renown + DEATH_RENOWN);
}

function resolveExpedition(s: GameState, e: Expedition, opts: AdvanceOptions): void {
  const site = SITES[e.siteId];
  const members = e.memberIds
    .map((id) => s.disciples.find((d) => d.id === id))
    .filter((d): d is Disciple => d !== undefined);
  s.expeditions = s.expeditions.filter((x) => x.id !== e.id);
  for (const d of members) d.expeditionId = null;
  if (members.length === 0) return;
  if (e.fled) {
    log(s, `The party returns from the road to ${site.label} with nothing.`, 'info');
    return;
  }

  const power = partyPower(s, members);
  const ratio = (power / site.danger) * (1 + (rand(s) * 2 - 1) * RATIO_SWING);
  const outcome = OUTCOMES.find((o) => ratio >= o.minRatio)!;
  const lootMult = outcome.lootMult[0] + rand(s) * (outcome.lootMult[1] - outcome.lootMult[0]);

  let stones = Math.round(randInt(s, site.stones[0], site.stones[1]) * lootMult);
  const herbs = Math.round(randInt(s, site.herbs[0], site.herbs[1]) * lootMult);
  const cores = Math.round(randInt(s, site.beastCores[0], site.beastCores[1]) * lootMult);

  // Greedy members pocket part of their share.
  const share = stones / members.length;
  let pocketed = 0;
  for (const d of members) {
    if (d.traits.includes('greedy')) pocketed += Math.floor(share * GREEDY_CUT);
    d.contribution += Math.floor(share / CONTRIBUTION_PER_STONES);
    d.loyalty = Math.max(0, Math.min(100, d.loyalty + outcome.loyalty));
  }
  stones -= pocketed;

  s.resources.stones += stones;
  s.resources.herbs += herbs;
  s.resources.beastCores += cores;
  s.renown = Math.max(0, s.renown + outcome.renown);
  if (outcome.label === 'Success' || outcome.label === 'Triumph') for (const d of members) advanceAmbition(s, d, 'glory');

  // Treasure: luck raises the odds; a triumph gets a second roll.
  const avgLuck = members.reduce((a, d) => a + d.luck + (d.path === 'beast' ? BEAST_LUCK : 0), 0) / members.length;
  const tChance = site.treasureChance * lootMult * (1 + (avgLuck - 5) * 0.1);
  const found: string[] = [];
  const rolls = outcome.label === 'Triumph' ? 2 : 1;
  for (let i = 0; i < rolls; i++) {
    if (site.treasureChance > 0 && chance(s, tChance)) {
      const power = randInt(s, site.treasurePower[0], site.treasurePower[1]);
      const t = { id: newId(s, 't'), name: pick(s, TREASURE_NAMES), power, value: power * TREASURE_VALUE_PER_POWER };
      s.treasures.push(t);
      found.push(t.name);
    }
  }

  const names = members.map((d) => d.name).join(', ');
  const lootParts = [
    stones > 0 && `${stones} stones`,
    herbs > 0 && `${herbs} herbs`,
    cores > 0 && `${cores} beast core${cores > 1 ? 's' : ''}`,
    ...found.map((n) => `a ${n}`),
  ].filter(Boolean);
  log(
    s,
    `${outcome.label} at ${site.label} (${names}). ${lootParts.length ? `Brought back ${lootParts.join(', ')}.` : 'Came back empty-handed.'}${pocketed ? ` (${pocketed} stones pocketed by greedy hands.)` : ''}`,
    outcome.label === 'Failure' || outcome.label === 'Partial' ? 'bad' : 'good',
  );

  // Injuries and deaths
  const hasTalisman = members.some((d) => d.path === 'talisman');
  for (const d of members) {
    const deathChance = outcome.deathChance * (1.2 - d.constitution * 0.04);
    if (deathChance > 0 && chance(s, deathChance)) {
      if (canDie(opts)) {
        if (d.treasureId) d.treasureId = null; // treasure is recovered by the party
        removeDisciple(s, d, true);
        log(s, `${d.name} fell at ${site.label}.`, 'bad');
      } else {
        injure(d, OFFLINE_NEAR_DEATH_DAYS, 'near death');
        log(s, `${d.name} barely survived ${site.label}.`, 'bad');
      }
      continue;
    }
    const injuryChance =
      outcome.injuryChance *
      (d.traits.includes('reckless') ? RECKLESS_INJURY : 1) *
      (d.path === 'body' ? BODY_INJURY : 1) *
      (hasTalisman ? TALISMAN_PARTY_INJURY : 1) *
      (outcome.injuryChance > 0 && useTalisman(s) ? TALISMAN_INJURY : 1);
    if (injuryChance > 0 && chance(s, injuryChance)) {
      const light = outcome.label === 'Success';
      injure(d, outcome.injuryDays, light ? 'light injury' : 'injured');
      log(s, `${d.name} was ${light ? 'lightly ' : ''}injured.`, 'bad');
    }
  }
}

/** Burns one carried talisman if the sect has any. */
function useTalisman(s: GameState): boolean {
  if (s.resources.talismans < 1) return false;
  s.resources.talismans--;
  return true;
}

function payStipends(s: GameState): void {
  let short = 0;
  for (const d of s.disciples) {
    const amount = s.orders.stipend[rankOf(d)];
    if (amount <= 0) continue;
    if (s.resources.stones >= amount) {
      s.resources.stones -= amount;
      d.purse += amount;
      d.loyalty = Math.min(100, d.loyalty + 1);
    } else {
      short++;
      d.loyalty = Math.max(0, d.loyalty - 5);
    }
  }
  if (short) log(s, `The treasury could not pay ${short} stipend${short > 1 ? 's' : ''}. Loyalty falls.`, 'bad');
}
