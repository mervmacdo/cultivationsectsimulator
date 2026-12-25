// Events: things that happen to the sect or a party, each with a choice. Generation and
// resolution are pure functions of state and its RNG, so saves replay exactly.
import {
  CHAMPION_SHARE, EVENT_EXPIRY_DAYS, HOME_EVENT_CHANCE, HOSTILE_RELATION, MAX_PENDING_EVENTS,
  ROAD_EVENT_CHANCE, SITES, TREASURE_NAMES, TREASURE_VALUE_PER_POWER,
} from './config';
import { chance, pick, rand, randInt } from './rng';
import { breakthroughChance, canBreakthrough, disciplePower, partyPower, qiNeeded, status } from './rules';
import { injure, log, newId } from './state';
import { rollBreakthrough } from './breakthrough';
import { raidDefence } from './world';
import type { Disciple, Expedition, EventKind, GameState, PendingEvent, Rival } from './types';

export interface EventOption {
  label: string;
  /** Why it can't be picked right now, if it can't. */
  disabled?: string;
}

interface EventDef {
  title: (s: GameState, e: PendingEvent) => string;
  text: (s: GameState, e: PendingEvent) => string;
  options: (s: GameState, e: PendingEvent) => EventOption[];
  /** Picked when the event expires or happens while you're away. */
  fallback: number;
  resolve: (s: GameState, e: PendingEvent, choice: number) => void;
}

const disciple = (s: GameState, id?: string) => s.disciples.find((d) => d.id === id);
const rival = (s: GameState, id?: string) => s.rivals.find((r) => r.id === id);
const expedition = (s: GameState, id?: string) => s.expeditions.find((x) => x.id === id);
const party = (s: GameState, e?: Expedition) =>
  (e?.memberIds ?? []).map((id) => disciple(s, id)).filter((d): d is Disciple => !!d);
const strongest = (s: GameState) =>
  s.disciples.filter((d) => status(d) === 'cultivating').sort((a, b) => disciplePower(s, b) - disciplePower(s, a))[0];
const champion = (r: Rival) => r.strength * CHAMPION_SHARE;
const tribute = (s: GameState) => Math.max(50, Math.floor(s.resources.stones * 0.15));

function addTreasure(s: GameState, lo: number, hi: number, name?: string) {
  const power = randInt(s, lo, hi);
  const t = { id: newId(s, 't'), name: name ?? pick(s, TREASURE_NAMES), power, value: power * TREASURE_VALUE_PER_POWER };
  s.treasures.push(t);
  return t;
}

const AMBITIONS: Record<string, string> = {
  sword: 'seek out a sword master in the hills',
  alchemy: 'attempt a rare pill recipe',
  formation: 'study the ruins of an ancient array',
  beast: 'track a spirit beast for a companion',
  body: 'train under the waterfall for a month',
  talisman: 'buy cinnabar ink for stronger talismans',
};

export const EVENTS: Record<EventKind, EventDef> = {
  wanderer: {
    title: () => 'A wandering cultivator at the gate',
    text: () => 'A ragged cultivator asks to rest for a few days. His eyes are sharp; his robe hides a sword.',
    options: (s) => [
      { label: 'Host him (20 stones)', disabled: s.resources.stones < 20 ? 'Not enough stones' : undefined },
      { label: 'Challenge him to a spar', disabled: strongest(s) ? undefined : 'No one is free' },
      { label: 'Turn him away' },
    ],
    fallback: 2,
    resolve(s, _e, c) {
      if (c === 0) {
        s.resources.stones -= 20;
        const d = pick(s, s.disciples.filter((x) => status(x) === 'cultivating'));
        if (d && chance(s, 0.6)) {
          d.qi += Math.round(qiNeeded(d) * 0.4);
          log(s, `The wanderer stays a week and corrects ${d.name}'s breathing. Their qi surges.`, 'good');
        } else log(s, 'The wanderer eats well, thanks you and leaves at dawn.', 'info');
      } else if (c === 1) {
        const d = strongest(s)!;
        if (disciplePower(s, d) * (0.8 + rand(s) * 0.4) > 55) {
          s.renown += 8;
          log(s, `${d.name} bests the wanderer. Word spreads through the valley.`, 'good');
        } else {
          injure(d, 8, 'spar wound');
          log(s, `The wanderer disarms ${d.name} in three moves, then vanishes.`, 'bad');
        }
      } else log(s, 'The wanderer shrugs and walks on.', 'info');
    },
  },
  blight: {
    title: () => 'Blight in the herb garden',
    text: () => 'Black spots spread across the spirit herbs. Left alone, it will take half the store.',
    options: (s) => [
      { label: 'Buy treatment (30 stones)', disabled: s.resources.stones < 30 ? 'Not enough stones' : undefined },
      { label: 'Let it run its course' },
    ],
    fallback: 1,
    resolve(s, _e, c) {
      if (c === 0) {
        s.resources.stones -= 30;
        log(s, 'The garden is treated and recovers.', 'info');
      } else {
        const lost = Math.floor(s.resources.herbs / 2);
        s.resources.herbs -= lost;
        log(s, `Blight destroys ${lost} herbs.`, 'bad');
      }
    },
  },
  ambition: {
    title: (s, e) => `${disciple(s, e.a)?.name ?? 'A disciple'} asks a favour`,
    text: (s, e) => {
      const d = disciple(s, e.a);
      return d ? `${d.name} wants to ${AMBITIONS[d.path]}. It would cost the sect 25 stones.` : 'The disciple has left.';
    },
    options: (s) => [
      { label: 'Support them (25 stones)', disabled: s.resources.stones < 25 ? 'Not enough stones' : undefined },
      { label: 'Refuse' },
    ],
    fallback: 1,
    resolve(s, e, c) {
      const d = disciple(s, e.a);
      if (!d) return;
      if (c === 0) {
        s.resources.stones -= 25;
        d.loyalty = Math.min(100, d.loyalty + 20);
        d.qiPillDays += 10;
        log(s, `${d.name} returns inspired. Loyalty and cultivation rise.`, 'good');
      } else {
        d.loyalty = Math.max(0, d.loyalty - 10);
        log(s, `${d.name} bows stiffly. They will remember this.`, 'bad');
      }
    },
  },
  quarrel: {
    title: (s, e) => `${disciple(s, e.a)?.name ?? '?'} and ${disciple(s, e.b)?.name ?? '?'} quarrel`,
    text: (s, e) =>
      `Over a cultivation spot by the array, ${disciple(s, e.a)?.name} and ${disciple(s, e.b)?.name} came to blows. Both look to you.`,
    options: (s, e) => [
      { label: `Side with ${disciple(s, e.a)?.name ?? '?'}` },
      { label: `Side with ${disciple(s, e.b)?.name ?? '?'}` },
      { label: 'Punish both' },
    ],
    fallback: 2,
    resolve(s, e, c) {
      const a = disciple(s, e.a), b = disciple(s, e.b);
      if (!a || !b) return;
      const shift = (d: Disciple, n: number) => (d.loyalty = Math.max(0, Math.min(100, d.loyalty + n)));
      if (c === 0) { shift(a, 10); shift(b, -15); }
      else if (c === 1) { shift(b, 10); shift(a, -15); }
      else { shift(a, -5); shift(b, -5); }
      log(s, c === 2 ? `${a.name} and ${b.name} sweep the courtyard for a week.` : 'The quarrel is settled, not forgotten.', 'info');
    },
  },
  merchant: {
    title: () => 'A travelling merchant',
    text: () => 'A merchant with a mule train offers a genuine Foundation Pill, sealed in wax, for 120 stones.',
    options: (s) => [
      { label: 'Buy it (120 stones)', disabled: s.resources.stones < 120 ? 'Not enough stones' : undefined },
      { label: 'Decline' },
    ],
    fallback: 1,
    resolve(s, _e, c) {
      if (c === 0) {
        s.resources.stones -= 120;
        s.pills.foundation++;
        log(s, 'You buy the Foundation Pill.', 'good');
      } else log(s, 'The merchant moves on toward Jade Lake.', 'info');
    },
  },
  duel: {
    title: (s, e) => `${rival(s, e.rival)?.name ?? 'A rival'} issues a challenge`,
    text: (s, e) => {
      const r = rival(s, e.rival);
      return `${r?.name} challenges your strongest disciple to a public duel. Their champion has about ${Math.round(r ? champion(r) : 0)} power.`;
    },
    options: (s) => [{ label: 'Accept', disabled: strongest(s) ? undefined : 'No one is free' }, { label: 'Decline' }],
    fallback: 1,
    resolve(s, e, c) {
      const r = rival(s, e.rival);
      if (!r) return;
      if (c === 1) {
        s.renown = Math.max(0, s.renown - 5);
        log(s, `You decline ${r.name}'s challenge. Some call it wisdom, most call it fear.`, 'bad');
        return;
      }
      const d = strongest(s)!;
      const win = disciplePower(s, d) * (0.8 + rand(s) * 0.4) > champion(r) * (0.8 + rand(s) * 0.4);
      if (win) {
        s.renown += 15;
        r.relation = Math.max(-100, r.relation - 10);
        log(s, `${d.name} defeats ${r.name}'s champion before a crowd!`, 'good');
      } else {
        s.renown = Math.max(0, s.renown - 5);
        injure(d, 15, 'duel wound');
        log(s, `${d.name} falls to ${r.name}'s champion.`, 'bad');
      }
    },
  },
  envoy: {
    title: (s, e) => `An envoy from ${rival(s, e.rival)?.name ?? 'a sect'}`,
    text: (s, e) => `${rival(s, e.rival)?.name} sends an envoy proposing closer ties between your sects.`,
    options: (s) => [
      { label: 'Send a gift (50 stones)', disabled: s.resources.stones < 50 ? 'Not enough stones' : undefined },
      { label: 'Polite words only' },
      { label: 'Insult the envoy' },
    ],
    fallback: 1,
    resolve(s, e, c) {
      const r = rival(s, e.rival);
      if (!r) return;
      if (c === 0) { s.resources.stones -= 50; r.relation = Math.min(100, r.relation + 25); }
      else if (c === 1) r.relation = Math.min(100, r.relation + 5);
      else { r.relation = Math.max(-100, r.relation - 30); s.renown += 3; }
      log(s, `Relations with ${r.name}: ${Math.round(r.relation)}.`, c === 2 ? 'bad' : 'info');
    },
  },
  beast: {
    title: (s, e) => `A wounded spirit beast near ${SITES[expedition(s, e.expedition)?.siteId ?? 'mistyWoods'].label}`,
    text: () => 'A wounded spirit wolf blocks the path. It snarls but cannot stand.',
    options: (s, e) => {
      const tamer = party(s, expedition(s, e.expedition)).some((d) => d.path === 'beast');
      return [
        { label: 'Fight for its core' },
        { label: 'Tame it', disabled: tamer ? undefined : 'Needs a beast tamer in the party' },
        { label: 'Go around (+1 day)' },
      ];
    },
    fallback: 2,
    resolve(s, e, c) {
      const x = expedition(s, e.expedition);
      const members = party(s, x);
      if (!x || members.length === 0) return;
      if (c === 0) {
        s.resources.beastCores++;
        if (chance(s, 0.25)) {
          const d = pick(s, members);
          injure(d, 10, 'bitten');
          log(s, `The party takes the beast's core. ${d.name} is bitten.`, 'bad');
        } else log(s, "The party takes the beast's core.", 'good');
      } else if (c === 1) {
        const tamer = members.find((d) => d.path === 'beast')!;
        const t = addTreasure(s, 25, 45, 'Spirit Wolf Companion');
        log(s, `${tamer.name} calms the wolf. It follows them home (${t.name}, +${t.power} power).`, 'good');
      } else {
        x.daysLeft++;
        log(s, 'The party takes the long way around.', 'info');
      }
    },
  },
  ambush: {
    title: (s, e) => `${rival(s, e.rival)?.name ?? 'Rivals'} ambush your party`,
    text: (s, e) =>
      `Disciples of ${rival(s, e.rival)?.name} block the road to ${SITES[expedition(s, e.expedition)?.siteId ?? 'mistyWoods'].label}, blades drawn.`,
    options: () => [{ label: 'Fight' }, { label: 'Flee home with nothing' }],
    fallback: 1,
    resolve(s, e, c) {
      const x = expedition(s, e.expedition);
      const r = rival(s, e.rival);
      const members = party(s, x);
      if (!x || !r || members.length === 0) return;
      if (c === 1) {
        x.fled = true;
        x.daysLeft = Math.min(x.daysLeft, 1);
        log(s, 'The party escapes and turns for home.', 'info');
        return;
      }
      const win = partyPower(s, members) * (0.8 + rand(s) * 0.4) > SITES[x.siteId].danger * 0.6;
      r.relation = Math.max(-100, r.relation - 10);
      if (win) {
        s.renown += 8;
        log(s, `Your disciples drive off ${r.name}'s ambush!`, 'good');
      } else {
        for (const d of members) injure(d, 6, 'ambushed');
        x.fled = true;
        x.daysLeft = Math.min(x.daysLeft, 1);
        log(s, `The ambush routs your party. They limp home.`, 'bad');
      }
    },
  },
  breakthrough: {
    title: (s, e) => `${disciple(s, e.a)?.name ?? 'A disciple'} asks to attempt Foundation Establishment`,
    text: (s, e) => {
      const d = disciple(s, e.a);
      if (!d) return 'They are gone.';
      return `${d.name} has reached the peak of Qi Condensation and kneels before you. Alone: ${Math.round(breakthroughChance(d, false) * 100)}% chance. With a Foundation Pill: ${Math.round(breakthroughChance(d, true) * 100)}%. Failure injures them and halves their qi.`;
    },
    options: (s, e) => {
      const d = disciple(s, e.a);
      const ready = d && canBreakthrough(d) ? undefined : 'Not ready now';
      return [
        { label: 'Support them with a Foundation Pill', disabled: ready ?? (s.pills.foundation < 1 ? 'No Foundation Pill' : undefined) },
        { label: 'Let them try alone', disabled: ready },
        { label: 'Tell them to wait and consolidate' },
      ];
    },
    fallback: 2,
    resolve(s, e, c) {
      const d = disciple(s, e.a);
      if (!d || c === 2 || !canBreakthrough(d)) {
        if (d && c === 2) log(s, `${d.name} returns to seclusion to consolidate.`, 'info');
        return;
      }
      rollBreakthrough(s, d, c === 0);
    },
  },
  raid: {
    title: (s, e) => `${rival(s, e.rival)?.name ?? 'Raiders'} march on the sect`,
    text: (s, e) => {
      const r = rival(s, e.rival);
      return `Scouts report ${r?.name} disciples two days out, about ${Math.round((r?.strength ?? 0) * 0.5)} strong. Your defence at home: ${Math.round(raidDefence(s))}. They will accept ${tribute(s)} stones to turn back.`;
    },
    options: (s) => [
      { label: 'Man the walls and fight' },
      { label: `Pay tribute (${tribute(s)} stones)`, disabled: s.resources.stones < tribute(s) ? 'Not enough stones' : undefined },
    ],
    fallback: 0,
    resolve(s, e, c) {
      const r = rival(s, e.rival);
      if (!r) return;
      if (c === 1) {
        s.resources.stones -= tribute(s);
        s.renown = Math.max(0, s.renown - 5);
        log(s, `You pay ${r.name} to turn back. The valley talks.`, 'bad');
        return;
      }
      const attack = r.strength * 0.5 * (0.8 + rand(s) * 0.4);
      const defence = raidDefence(s) * (0.8 + rand(s) * 0.4);
      const defenders = s.disciples.filter((d) => status(d) === 'cultivating');
      if (defence >= attack) {
        s.renown += 10;
        r.strength *= 0.95;
        log(s, `${r.name}'s raid breaks against your gate. +10 renown.`, 'good');
      } else {
        const stones = Math.floor(s.resources.stones * 0.25);
        const herbs = Math.floor(s.resources.herbs * 0.3);
        s.resources.stones -= stones;
        s.resources.herbs -= herbs;
        const hurt = defenders.length ? pick(s, defenders) : undefined;
        if (hurt) injure(hurt, 12, 'wounded defending the sect');
        log(s, `${r.name} breaks through and loots ${stones} stones and ${herbs} herbs${hurt ? `. ${hurt.name} is wounded` : ''}.`, 'bad');
      }
    },
  },
  cave: {
    title: () => 'A hidden cave',
    text: () => 'Behind a waterfall the party finds a cave mouth that breathes cold qi.',
    options: () => [{ label: 'Explore it' }, { label: 'Mark it and move on' }],
    fallback: 1,
    resolve(s, e, c) {
      const x = expedition(s, e.expedition);
      const members = party(s, x);
      if (!x || members.length === 0 || c === 1) {
        if (c === 1) log(s, 'The party marks the cave on the map and moves on.', 'info');
        return;
      }
      if (chance(s, 0.45)) {
        const t = addTreasure(s, 20, 60);
        log(s, `Deep in the cave: a ${t.name} (+${t.power} power).`, 'good');
      } else if (chance(s, 0.5)) {
        const d = pick(s, members);
        injure(d, 10, 'cave-in');
        log(s, `A cave-in! ${d.name} is hurt.`, 'bad');
      } else log(s, 'The cave is empty, its treasure long gone.', 'info');
    },
  },
};

export function eventView(s: GameState, e: PendingEvent) {
  const def = EVENTS[e.kind];
  return { title: def.title(s, e), text: def.text(s, e), options: def.options(s, e) };
}

/** Applies a choice. Returns an error if it can't be picked. Mutates s. */
export function applyEventChoice(s: GameState, eventId: string, choice: number): string | null {
  const e = s.events.find((x) => x.id === eventId);
  if (!e) return 'That moment has passed.';
  const opt = EVENTS[e.kind].options(s, e)[choice];
  if (!opt) return 'No such choice.';
  if (opt.disabled) return opt.disabled;
  s.events = s.events.filter((x) => x !== e);
  EVENTS[e.kind].resolve(s, e, choice);
  return null;
}

export function push(s: GameState, e: Omit<PendingEvent, 'id' | 'day' | 'expires'>, offline: boolean, days = EVENT_EXPIRY_DAYS) {
  const ev: PendingEvent = { ...e, id: newId(s, 'v'), day: s.day, expires: s.day + days };
  if (offline) {
    // Nobody is there to choose: take the cautious option at once.
    EVENTS[ev.kind].resolve(s, ev, EVENTS[ev.kind].fallback);
    return;
  }
  s.events.push(ev);
  log(s, `Event: ${EVENTS[ev.kind].title(s, ev)}.`, 'info');
}

/** Daily: expire old events, maybe start new ones. Mutates s. */
export function tickEvents(s: GameState, offline: boolean): void {
  for (const e of [...s.events]) {
    if (s.day >= e.expires) {
      s.events = s.events.filter((x) => x !== e);
      log(s, `No decision was made: ${EVENTS[e.kind].title(s, e)}.`, 'info');
      EVENTS[e.kind].resolve(s, e, EVENTS[e.kind].fallback);
    }
  }
  if (s.events.length >= MAX_PENDING_EVENTS) return;

  // Road events, once per trip, at the halfway point.
  for (const x of s.expeditions) {
    if (x.hadEvent || x.fled || x.daysLeft !== Math.ceil(SITES[x.siteId].days / 2)) continue;
    x.hadEvent = true;
    if (!chance(s, ROAD_EVENT_CHANCE)) continue;
    const hostile = s.rivals.filter((r) => r.relation <= HOSTILE_RELATION);
    if (hostile.length && chance(s, 0.35)) push(s, { kind: 'ambush', expedition: x.id, rival: pick(s, hostile).id }, offline);
    else push(s, { kind: chance(s, 0.5) ? 'beast' : 'cave', expedition: x.id }, offline);
    return;
  }

  if (!chance(s, HOME_EVENT_CHANCE)) return;
  const home = s.disciples.filter((d) => status(d) === 'cultivating');
  const options: (() => void)[] = [
    () => push(s, { kind: 'wanderer' }, offline),
    () => push(s, { kind: 'merchant' }, offline),
  ];
  if (s.buildings.herbGarden > 0 && s.resources.herbs > 20) options.push(() => push(s, { kind: 'blight' }, offline));
  if (home.length) options.push(() => push(s, { kind: 'ambition', a: pick(s, home).id }, offline));
  if (home.length >= 2) {
    options.push(() => {
      const a = pick(s, home);
      const b = pick(s, home.filter((d) => d !== a));
      push(s, { kind: 'quarrel', a: a.id, b: b.id }, offline);
    });
  }
  const hostile = s.rivals.filter((r) => r.relation <= HOSTILE_RELATION);
  if (hostile.length && home.length) options.push(() => push(s, { kind: 'duel', rival: pick(s, hostile).id }, offline));
  const open = s.rivals.filter((r) => r.relation > HOSTILE_RELATION);
  if (open.length) options.push(() => push(s, { kind: 'envoy', rival: pick(s, open).id }, offline));
  pick(s, options)();
}

