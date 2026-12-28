// One pill, several disciples. Foundation Pills are rare, so when the vault holds one, those who
// want it come to the patriarch, and whoever is passed over reacts in their own way.
import { PILL_CLAIM } from './data';
import { bond, farewell, masterOf, regard, remember } from './memory';
import { chance, pick, rand, randInt } from './rng';
import { atPeak, isAvailable, power } from './rules';
import { injure, log, takeItem } from './state';
import { pushEvent, type EventOption } from './events';
import type { Disciple, GameState, PendingEvent } from './types';

const PILL = 'foundationPill';
const given = (d: Disciple) => d.name.split(' ')[1] ?? d.name;
const ROOTS = { mortal: 0, common: 1, good: 2, heavenly: 3 };
export type Reaction = 'strive' | 'sulk' | 'steal' | 'leave';

const wants = (d: Disciple) => d.realm === 'qi' && d.layer >= PILL_CLAIM.fromLayer && !d.bag?.includes(PILL);
/** Everyone at home who dreams of the pill. */
export const claimantsFor = (s: GameState) => s.disciples.filter((d) => wants(d) && isAvailable(d));

/** Up to three claimants, each with a different reason: talent, service, and someone's favour. */
function choose(s: GameState): Disciple[] {
  const all = claimantsFor(s);
  const picked: Disciple[] = [];
  const take = (score: (d: Disciple) => number) => {
    const best = all.filter((d) => !picked.includes(d)).sort((a, b) => score(b) - score(a))[0];
    if (best) picked.push(best);
  };
  take((d) => ROOTS[d.root] * 10 + d.comprehension + (atPeak(d) ? 5 : 0));
  take((d) => d.contribution + d.loyalty);
  take((d) => (masterOf(s, d) ? 100 : 0) + (atPeak(d) ? 50 : 0) + power(s, d) / 10);
  return picked;
}

/** Why this disciple says it should be theirs. */
export function claimOf(s: GameState, d: Disciple): string {
  const m = masterOf(s, d);
  if (d.root === 'heavenly' || d.root === 'good') return `a ${d.root === 'heavenly' ? 'heavenly' : 'fine'} root, layer ${d.layer}. "I will not waste it."`;
  if (m) return `${m.name}'s student, layer ${d.layer}. "${m.name} speaks for me."`;
  if (atPeak(d)) return `at the peak and ready now. "I have waited long enough."`;
  if (d.contribution >= 60) return `${Math.floor(d.contribution)} contribution earned, layer ${d.layer}. "I have served the sect every day."`;
  return `layer ${d.layer}, loyalty ${Math.round(d.loyalty)}. "Let me prove myself."`;
}

/** How they are likely to take being passed over. */
export function likelyReaction(d: Disciple): Reaction {
  const hot = d.traits.includes('proud') || d.traits.includes('ambitious');
  if (d.traits.includes('loyal') || d.traits.includes('diligent') || d.traits.includes('calm')) return 'strive';
  if (d.loyalty + regard(d) < 35) return 'leave';
  if (d.traits.includes('greedy') || (hot && d.loyalty < 50)) return 'steal';
  return hot || d.loyalty < 65 ? 'sulk' : 'strive';
}
const REACTION: Record<Reaction, string> = { strive: 'work harder', sulk: 'sulk', steal: 'try to steal it', leave: 'leave the sect' };

/** Daily: when the vault holds a pill and enough people want it, they come to ask. */
export function pillDay(s: GameState, offline: boolean): void {
  if (offline || (s.items[PILL] ?? 0) < 1 || s.day < (s.pillAskAfter ?? 0) || s.tribulation) return;
  if (s.events.some((e) => e.kind === 'pillClaim')) return;
  const all = claimantsFor(s);
  if (all.length < 2 && !all.some(atPeak)) return;
  pushEvent(s, { kind: 'pillClaim', ids: choose(s).map((d) => d.id) }, false);
}

const claimants = (s: GameState, e: PendingEvent) => (e.ids ?? []).map((id) => s.disciples.find((d) => d.id === id)).filter((d): d is Disciple => !!d && wants(d));

export function claimTitle(s: GameState, e: PendingEvent): string {
  const n = claimants(s, e).length;
  return n > 1 ? `🌕 One Foundation Pill, ${n} disciples` : '🌕 A Foundation Pill, and someone who needs it';
}
export function claimText(s: GameState, e: PendingEvent): string {
  const c = claimants(s, e);
  return `${(s.items[PILL] ?? 0) === 1 ? 'A single Foundation Pill lies' : `${s.items[PILL] ?? 0} Foundation Pills lie`} in the vault, and it may be half a year before the next. It blunts the lightning of a Foundation tribulation.\n${c.map((d) => `${d.name}: ${claimOf(s, d)}`).join('\n')}`;
}
export function claimOptions(s: GameState, e: PendingEvent): EventOption[] {
  const c = claimants(s, e);
  const none = (s.items[PILL] ?? 0) < 1 ? 'The pill is gone' : undefined;
  const others = (d: Disciple) => c.filter((x) => x !== d).map((x) => `${given(x)} may ${REACTION[likelyReaction(x)]}`).join(', ');
  return [
    ...c.map((d) => ({ label: `Give it to ${d.name}`, hint: others(d) || 'They will carry it until their tribulation', disabled: none })),
    ...(c.length > 1 ? [{ label: 'Let them fight for it', hint: 'The strongest usually wins; most accept a fair loss, but someone gets hurt', disabled: none }] : []),
    { label: 'Keep it in the vault', hint: `They are disappointed and ask again in ${PILL_CLAIM.askAgain} days` },
  ];
}
// The game's event table reads these while modules load in a circle, so they must be hoisted functions.
export function claimFallback(s: GameState, e: PendingEvent): number {
  return claimOptions(s, e).length - 1;
}

export function resolveClaim(s: GameState, e: PendingEvent, choice: number, offline?: boolean): void {
  const c = claimants(s, e);
  s.pillAskAfter = s.day + PILL_CLAIM.askAgain;
  if (choice < c.length) {
    grant(s, c[choice], c.filter((_, i) => i !== choice));
    return;
  }
  if (c.length > 1 && choice === c.length) {
    if (!takeItem(s, PILL)) return;
    const [win, ...rest] = c.map((d) => ({ d, score: power(s, d) * (0.7 + rand(s) * 0.6) })).sort((a, b) => b.score - a.score).map((x) => x.d);
    receivePill(s, win, 'won it before the whole sect');
    for (const d of rest) {
      bond(s, d, win, d.traits.includes('proud') ? -20 : -5);
      remember(s, d, '⚔️', `I fought ${win.name} for the Foundation Pill and lost.`);
    }
    injure(rest[0], randInt(s, 6, 14));
    log(s, `${rest.map((d) => d.name).join(' and ')} accept${rest.length === 1 ? 's' : ''} the loss. ${rest[0].name} is carried to bed.`, 'info');
    return;
  }
  if (offline) return;
  for (const d of c) d.mood = Math.max(0, d.mood - 8);
  if (c.length) log(s, `The Foundation Pill stays in the vault. ${c.map((d) => d.name).join(', ')} leave${c.length === 1 ? 's' : ''} the hall in silence.`, 'info');
}

function receivePill(s: GameState, d: Disciple, how: string): void {
  d.bag = [...(d.bag ?? []), PILL];
  d.mood = Math.min(100, d.mood + 20);
  d.loyalty = Math.min(100, d.loyalty + 10);
  d.thought = 'The pill is mine. I must not fail.';
  remember(s, d, '🌕', `I received the Foundation Pill: ${how}.`, 12);
  log(s, `${d.name} receives the Foundation Pill (${how}) and will carry it to their tribulation.`, 'big');
}

/** Gives a pill from the vault to one disciple; the others react. */
export function grant(s: GameState, d: Disciple, others: Disciple[]): void {
  if (!takeItem(s, PILL)) return;
  receivePill(s, d, 'the patriarch chose me');
  passOver(s, d, others);
}

/** Those who wanted the pill and saw it go to someone else. */
export function passOver(s: GameState, won: Disciple, others: Disciple[]): void {
  for (const d of others) {
    let r = likelyReaction(d);
    if (chance(s, PILL_CLAIM.surprise)) r = pick(s, ['strive', 'sulk'] as const);
    bond(s, d, won, r === 'strive' ? -5 : -30);
    if (r === 'strive') {
      d.driveDays = PILL_CLAIM.driveDays;
      remember(s, d, '🌑', `The Foundation Pill went to ${won.name}. Next time it will be me.`, -3);
      log(s, `${d.name} bows, says nothing, and trains twice as hard: +${Math.round(PILL_CLAIM.drive * 100)}% cultivation for ${PILL_CLAIM.driveDays} days.`, 'good');
    } else if (r === 'leave') {
      s.disciples = s.disciples.filter((x) => x !== d);
      farewell(s, d, `left when the pill went to ${won.name}`, 4);
      log(s, `${d.name} lays their robe on the hall steps. "You have made your choice, patriarch. So have I." They leave the sect.`, 'bad');
    } else {
      d.mood = Math.max(0, d.mood - 25);
      remember(s, d, '🌑', `The patriarch gave the Foundation Pill to ${won.name} instead of me.`, -14);
      log(s, `${d.name} walks out before the ceremony is over. They will not forget this.`, 'bad');
      if (r === 'steal') s.theft = { thief: d.id, victim: won.id, day: s.day + randInt(s, 3, 8) };
    }
  }
}

/** The night the jealous one makes their move. */
export function theftDay(s: GameState, offline: boolean): void {
  if (!s.theft || s.day < s.theft.day || offline) return;
  const { thief, victim } = s.theft;
  const t = s.disciples.find((d) => d.id === thief);
  const v = s.disciples.find((d) => d.id === victim);
  if (t?.partyId || v?.partyId) return; // wait until both are home
  s.theft = undefined;
  if (t && v?.bag?.includes(PILL)) pushEvent(s, { kind: 'theft', a: thief, b: victim }, false);
}

export function resolveTheft(s: GameState, e: PendingEvent, choice: number): void {
  const t = s.disciples.find((d) => d.id === e.a);
  const v = s.disciples.find((d) => d.id === e.b);
  if (!t || !v) return;
  bond(s, t, v, -20);
  if (choice === 0) {
    s.disciples = s.disciples.filter((d) => d !== t);
    farewell(s, t, 'was cast out as a thief', 6);
    remember(s, v, '⚖️', `The patriarch cast out ${t.name} for stealing from me.`, 6);
    log(s, `${t.name} is cast out of the sect as a thief.`, 'bad');
  } else if (choice === 1) {
    t.contribution = 0;
    injure(t, 10);
    remember(s, t, '⚖️', 'I was whipped before the whole sect for trying to steal the pill.', -6);
    remember(s, v, '⚖️', `The patriarch punished ${t.name} for stealing from me.`, 4);
    log(s, `${t.name} takes ten lashes before the whole sect and loses all their contribution.`, 'info');
  } else {
    remember(s, t, '🙏', 'I tried to steal, and the patriarch forgave me.', 25);
    t.loyalty = Math.min(100, t.loyalty + 20);
    remember(s, v, '😠', `${t.name} tried to rob me, and the patriarch let it pass.`, -10);
    log(s, `You send everyone away and pour ${t.name} a cup of tea. They weep. ${v.name} hears of it.`, 'info');
  }
}
