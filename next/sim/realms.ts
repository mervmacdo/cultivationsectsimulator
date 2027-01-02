// Secret realm parties: the patriarch's choice is kept on the calendar entry, and the party leaves by itself
// on the day the realm opens. A party can also be sent any day while the realm is still open.
import { BUILDINGS, POSTS, SECRET_REALMS } from './data';
import { callDays } from './calls';
import { realmIndex } from './rules';
import { log, newId, pushNews } from './state';
import type { CalendarEntry, Disciple, GameState, PartyOrder } from './types';

/** Why this disciple can't be chosen for a realm at all, whatever the day. */
export function realmBar(d: Disciple, ref: string): string | null {
  const r = SECRET_REALMS[ref];
  if (realmIndex(d.realm) > realmIndex(r.maxRealm)) return 'too strong for the barrier';
  if (POSTS[d.post].staysHome) return `stays home as ${POSTS[d.post].label.toLowerCase()}`;
  if (d.hallElder) return `stays home as elder of the ${BUILDINGS[d.hallElder].label}`;
  return null;
}

/** Those who make pills, herbs, talismans and the like keep at it. Never sent on jobs, hunts or errands.
 *  With their workshop in ruins they have nothing to do, and may go. */
export function workBar(s: GameState, d: Disciple): string | null {
  const p = POSTS[d.post];
  return p.works && (!p.needs || s.buildings[p.needs] > 0) ? `busy as ${POSTS[d.post].label.toLowerCase()}` : null;
}

/** The same for wars and special events, where a call to arms frees them. */
export const eventBar = (s: GameState, d: Disciple): string | null => (s.arms ? null : workBar(s, d));

/** Why they couldn't leave today, though they may by the opening day. */
export function realmDelay(d: Disciple): string | null {
  if (d.partyId) return 'away';
  if (d.injuryDays > 0) return `injured for ${d.injuryDays} days`;
  return null;
}

/** A party is inside, on its way, or has already been in this time. */
export function realmTaken(s: GameState, c: CalendarEntry): boolean {
  return !!c.went || s.parties.some((p) => p.kind === 'realm' && p.target === c.ref);
}

/** The disciples chosen for a realm who are still with the sect. */
export function chosenFor(s: GameState, c: CalendarEntry): Disciple[] {
  return (c.plan?.ids ?? []).map((id) => s.disciples.find((d) => d.id === id)).filter((d): d is Disciple => !!d);
}

/** Chosen for a realm trip that hasn't left yet: they don't wander off on other work meanwhile. */
export function isPromised(s: GameState, d: Disciple): boolean {
  return s.calendar.some((c) => c.plan?.ids.includes(d.id));
}

/** Sends them in today. The caller has checked that everyone can go. */
export function enterRealm(s: GameState, c: CalendarEntry, members: Disciple[], order: PartyOrder): void {
  const r = SECRET_REALMS[c.ref];
  const p = { id: newId(s, 'p'), target: c.ref, kind: 'realm' as const, memberIds: members.map((d) => d.id), daysLeft: r.days, totalDays: r.days, order, calls: callDays(r.days) };
  s.parties.push(p);
  for (const d of members) d.partyId = p.id;
  c.went = true;
  delete c.plan;
  log(s, `${members.map((d) => d.name).join(', ')} set out for the ${r.label}.`, 'info');
}

/** Chosen parties leave when their realm opens. If nobody chosen can go, the choice waits while it stays open. */
export function departures(s: GameState): void {
  for (const c of s.calendar) {
    if (c.kind !== 'realm' || !c.plan || s.day < c.opens || realmTaken(s, c)) continue;
    // Picks made while the realm is open wait for the button, but are never wasted: they leave on the last day.
    if (c.plan.hold && s.day < c.closes - 1) continue;
    const reason = (d: Disciple) => realmBar(d, c.ref) ?? realmDelay(d);
    const chosen = chosenFor(s, c);
    const go = chosen.filter((d) => !reason(d));
    if (!go.length) continue;
    const stay = chosen.filter((d) => !go.includes(d)).map((d) => `${d.name} (${reason(d)})`);
    enterRealm(s, c, go, c.plan.order);
    const r = SECRET_REALMS[c.ref];
    pushNews(s, '🌀', `${go.map((d) => d.name).join(', ')} left for the ${r.label}. Back in ${r.days} days.${stay.length ? ` Not able to go: ${stay.join(', ')}.` : ''}`);
  }
}
