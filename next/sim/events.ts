// Moments that need the patriarch: each has options, and a cautious fallback taken if you
// don't answer in time or are away.
import { AUCTION_POOL, BOON, EVENT_DAYS, HOME_EVENT_CHANCE, HOSTILE, ITEMS, NEXT_REALM, REALMS, TRIBULATION } from './data';
import { chance, pick, rand } from './rng';
import { defence, isAvailable, qiFor } from './rules';
import { receive } from './spoils';
import { canAfford, pay, stonesValue } from './stones';
import { addItem, injure, log, newId, takeItem } from './state';
import { readyFor } from './techniques';
import type { GameState, PendingEvent } from './types';

export interface EventOption {
  label: string;
  disabled?: string;
}
interface EventDef {
  title: (s: GameState, e: PendingEvent) => string;
  text: (s: GameState, e: PendingEvent) => string;
  options: (s: GameState, e: PendingEvent) => EventOption[];
  fallback: number;
  resolve: (s: GameState, e: PendingEvent, choice: number) => void;
}

const who = (s: GameState, id?: string) => s.disciples.find((d) => d.id === id);
const rival = (s: GameState, id?: string) => s.rivals.find((r) => r.id === id);
const tribute = (s: GameState) => Math.max(60, Math.floor(stonesValue(s) * 0.15));

export const EVENTS: Record<string, EventDef> = {
  boon: {
    title: (s, e) => `${who(s, e.a)?.name ?? 'A disciple'} asks the patriarch for a boon`,
    text: (s, e) => {
      const d = who(s, e.a);
      if (!d) return 'They are gone.';
      const wish = e.ref === 'guidance' ? 'an hour of your personal guidance in cultivation' : `the ${ITEMS[e.ref!].label} from the sect vault (${ITEMS[e.ref!].text})`;
      return `${d.name} has earned ${Math.floor(d.contribution)} contribution and offers ${BOON.cost} of it for ${wish}. Your guidance alone would carry them ${Math.round(BOON.guidance * 100)}% of the way through their current layer.`;
    },
    options: (s, e) => {
      const d = who(s, e.a);
      const broke = !d || d.contribution < BOON.cost ? 'They no longer have the points' : undefined;
      const item = e.ref !== 'guidance';
      return [
        { label: item ? `Grant the ${ITEMS[e.ref!].label}` : 'Grant your guidance', disabled: broke ?? (item && (s.items[e.ref!] ?? 0) < 1 ? 'No longer in the vault' : undefined) },
        { label: 'Offer your guidance instead', disabled: broke ?? (item ? undefined : 'That is what they asked for') },
        { label: 'Refuse' },
      ];
    },
    fallback: 1,
    resolve(s, e, c) {
      const d = who(s, e.a);
      if (!d) return;
      if (c === 2) {
        d.mood = Math.max(0, d.mood - 8);
        d.thought = 'The patriarch turned me away.';
        log(s, `You refuse ${d.name}'s request. They keep their points, but they are hurt.`, 'info');
        return;
      }
      if (d.contribution < BOON.cost) return;
      d.contribution -= BOON.cost;
      d.mood = Math.min(100, d.mood + 8);
      d.loyalty = Math.min(100, d.loyalty + 4);
      if (c === 0 && e.ref !== 'guidance' && takeItem(s, e.ref!)) {
        receive(s, d, e.ref!);
        log(s, `You grant ${d.name} the ${ITEMS[e.ref!].label} for ${BOON.cost} contribution.`, 'good');
        return;
      }
      d.qi += Math.round(BOON.guidance * qiFor(d));
      d.thought = "The patriarch's words opened my meridians.";
      log(s, `You guide ${d.name}'s cultivation in person for ${BOON.cost} contribution. Their qi surges.`, 'good');
    },
  },
  tribulation: {
    title: (s, e) => `${who(s, e.a)?.name ?? 'A disciple'} asks to face their tribulation`,
    text: (s, e) => {
      const d = who(s, e.a);
      if (!d) return 'They are gone.';
      const next = NEXT_REALM[d.realm]!;
      return `${d.name} stands at the peak of ${REALMS[d.realm].label}. To reach ${REALMS[next].label} they must survive ${TRIBULATION.waves[next]} waves of heavenly lightning. If you agree, you have ${TRIBULATION.prepDays} days to prepare the sect's support.`;
    },
    options: (s) => [
      { label: 'Begin preparations', disabled: s.tribulation ? 'Another tribulation is under way' : undefined },
      { label: 'Tell them to consolidate first' },
    ],
    fallback: 1,
    resolve(s, e, c) {
      const d = who(s, e.a);
      if (!d) return;
      if (c === 1) {
        d.thought = 'Consolidating, as the patriarch asked.';
        return;
      }
      s.tribulation = { discipleId: d.id, day: s.day + TRIBULATION.prepDays, usePill: false, protectorId: null, talismans: 0 };
      log(s, `${d.name} enters seclusion. The tribulation will strike in ${TRIBULATION.prepDays} days.`, 'big');
    },
  },
  raid: {
    title: (s, e) => `${rival(s, e.ref)?.name ?? 'Raiders'} march on the sect`,
    text: (s, e) => {
      const r = rival(s, e.ref);
      return `About ${Math.round((r?.strength ?? 0) * 0.5)} strong. Your defence at home: ${Math.round(defence(s))}. They will turn back for ${tribute(s)} stones.`;
    },
    options: (s) => [
      { label: 'Man the walls and fight' },
      { label: `Pay tribute (${tribute(s)})`, disabled: canAfford(s, tribute(s)) ? undefined : 'Not enough stones' },
    ],
    fallback: 0,
    resolve(s, e, c) {
      const r = rival(s, e.ref);
      if (!r) return;
      if (c === 1) {
        pay(s, tribute(s));
        s.renown = Math.max(0, s.renown - 5);
        log(s, `You pay ${r.name} to turn back.`, 'bad');
        return;
      }
      const attack = r.strength * 0.5 * (0.8 + rand(s) * 0.4);
      for (const d of s.disciples.filter(isAvailable)) {
        readyFor(s, d, 'raid');
      }
      const def = defence(s) * (0.8 + rand(s) * 0.4);
      if (def >= attack) {
        s.renown += 12;
        r.strength *= 0.95;
        log(s, `${r.name}'s raid breaks against your walls. +12 renown.`, 'good');
        return;
      }
      const lost = Math.floor(s.stones.low * 0.3);
      s.stones.low -= lost;
      const herbs = Math.floor((s.items.herb ?? 0) * 0.4);
      s.items.herb = (s.items.herb ?? 0) - herbs;
      const home = s.disciples.filter(isAvailable);
      const hurt = home.length ? pick(s, home) : undefined;
      if (hurt) injure(hurt, 15);
      log(s, `${r.name} breaks in and loots ${lost} stones and ${herbs} herbs${hurt ? `. ${hurt.name} is wounded` : ''}.`, 'bad');
    },
  },
  merchant: {
    title: () => 'A travelling merchant at the gate',
    text: (_s, e) => `He unwraps the ${ITEMS[e.ref!].label}: ${ITEMS[e.ref!].text} He asks ${price(e)} stones.`,
    options: (s, e) => [
      { label: `Buy it (${price(e)})`, disabled: canAfford(s, price(e)) ? undefined : 'Not enough stones' },
      { label: 'Send him on' },
    ],
    fallback: 1,
    resolve(s, e, c) {
      if (c !== 0) return;
      pay(s, price(e));
      addItem(s, e.ref!);
      log(s, `You buy the ${ITEMS[e.ref!].label}.`, 'good');
    },
  },
  quarrel: {
    title: (s, e) => `${who(s, e.a)?.name} and ${who(s, e.b)?.name} come to blows`,
    text: () => 'A dispute over a cultivation spot by the array. Both look to you.',
    options: (s, e) => [
      { label: `Side with ${who(s, e.a)?.name ?? '?'}` },
      { label: `Side with ${who(s, e.b)?.name ?? '?'}` },
      { label: 'Punish both' },
    ],
    fallback: 2,
    resolve(s, e, c) {
      const a = who(s, e.a), b = who(s, e.b);
      if (!a || !b) return;
      const shift = (d: typeof a, n: number) => (d.mood = Math.max(0, Math.min(100, d.mood + n)));
      if (c === 0) { shift(a, 10); shift(b, -15); }
      if (c === 1) { shift(b, 10); shift(a, -15); }
      if (c === 2) { shift(a, -5); shift(b, -5); }
      log(s, 'The quarrel is settled, if not forgotten.', 'info');
    },
  },
  wanderer: {
    title: () => 'A wandering cultivator asks for shelter',
    text: () => 'Ragged robes, sharp eyes, a sword wrapped in cloth. He offers to teach in exchange for a month of rice and 40 stones.',
    options: (s) => [
      { label: 'Host him (40)', disabled: canAfford(s, 40) ? undefined : 'Not enough stones' },
      { label: 'Turn him away' },
    ],
    fallback: 1,
    resolve(s, _e, c) {
      if (c !== 0) return;
      pay(s, 40);
      for (const d of s.disciples.filter(isAvailable)) d.mastery = Math.min(50, d.mastery + 3);
      log(s, 'The wanderer drills the disciples for a month. Everyone gains martial mastery.', 'good');
    },
  },
  envoy: {
    title: (s, e) => `An envoy from ${rival(s, e.ref)?.name}`,
    text: (s, e) => `${rival(s, e.ref)?.name} proposes closer ties.`,
    options: (s) => [
      { label: 'Send gifts (80)', disabled: canAfford(s, 80) ? undefined : 'Not enough stones' },
      { label: 'Polite words' },
      { label: 'Insult them' },
    ],
    fallback: 1,
    resolve(s, e, c) {
      const r = rival(s, e.ref);
      if (!r) return;
      if (c === 0) { pay(s, 80); r.relation = Math.min(100, r.relation + 25); }
      if (c === 1) r.relation = Math.min(100, r.relation + 5);
      if (c === 2) { r.relation = Math.max(-100, r.relation - 30); s.renown += 3; }
      log(s, `Relations with ${r.name} are now ${Math.round(r.relation)}.`, 'info');
    },
  },
};

const price = (e: PendingEvent) => Math.round(ITEMS[e.ref!].value * 1.2);

export function eventView(s: GameState, e: PendingEvent) {
  const def = EVENTS[e.kind];
  return { title: def.title(s, e), text: def.text(s, e), options: def.options(s, e) };
}

export function pushEvent(s: GameState, e: Omit<PendingEvent, 'id' | 'day' | 'expires'>, offline: boolean, days = EVENT_DAYS): void {
  const ev: PendingEvent = { ...e, id: newId(s, 'v'), day: s.day, expires: s.day + days };
  if (offline) {
    EVENTS[ev.kind].resolve(s, ev, EVENTS[ev.kind].fallback);
    return;
  }
  s.events.push(ev);
}

export function chooseEventIn(s: GameState, id: string, choice: number): string | null {
  const e = s.events.find((x) => x.id === id);
  if (!e) return 'That moment has passed.';
  const opt = EVENTS[e.kind].options(s, e)[choice];
  if (!opt) return 'No such choice.';
  if (opt.disabled) return opt.disabled;
  s.events = s.events.filter((x) => x !== e);
  EVENTS[e.kind].resolve(s, e, choice);
  return null;
}

export function tickEvents(s: GameState, offline: boolean): void {
  for (const e of [...s.events]) {
    if (s.day < e.expires) continue;
    s.events = s.events.filter((x) => x !== e);
    EVENTS[e.kind].resolve(s, e, EVENTS[e.kind].fallback);
  }
  if (s.events.length >= 3 || !chance(s, HOME_EVENT_CHANCE)) return;
  const home = s.disciples.filter(isAvailable);
  const opts: (() => void)[] = [
    () => pushEvent(s, { kind: 'merchant', ref: pick(s, AUCTION_POOL) }, offline),
    () => pushEvent(s, { kind: 'wanderer' }, offline),
  ];
  if (home.length >= 2) {
    opts.push(() => {
      const a = pick(s, home);
      const b = pick(s, home.filter((d) => d !== a));
      pushEvent(s, { kind: 'quarrel', a: a.id, b: b.id }, offline);
    });
  }
  const open = s.rivals.filter((r) => r.relation > HOSTILE);
  if (open.length) opts.push(() => pushEvent(s, { kind: 'envoy', ref: pick(s, open).id }, offline));
  pick(s, opts)();
}
