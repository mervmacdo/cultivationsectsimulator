// The Ancestral Hill: every disciple who dies gets a headstone, and every great failure is cut into the
// stele beside them. Both stop the clock once, so the patriarch has to face them and decide what follows.
import { LESSONS, RITES } from './data';
import { act, type ActionResult } from './actions';
import { insight } from './patriarch';
import { realmIndex } from './rules';
import { log, newId } from './state';
import { pay } from './stones';
import type { Disciple, GameState, Grave, Scar } from './types';

const MAX_GRAVES = 80;
const MAX_SCARS = 40;

/** Mutates s. Raises a headstone. Deaths on the same day are faced together. */
export function bury(s: GameState, dead: Disciple, how: string): void {
  const { memories, bonds: _b, made: _m, turns: _t, fx: _f, tech: _c, ...rest } = dead;
  const deeds = [...(memories ?? [])].sort((a, b) => Math.abs(b.regard) - Math.abs(a.regard) || b.day - a.day).slice(0, 3).sort((a, b) => a.day - b.day).map((m) => `${m.icon} ${m.text}`);
  const g: Grave = { id: newId(s, 'g'), day: s.day, how, killer: s.rivals.find((r) => how.includes(r.name))?.id, d: { ...rest, tech: {}, injuryDays: 0, partyId: null }, deeds, heir: s.heir === dead.id || undefined };
  s.graves = [...(s.graves ?? []), g].slice(-MAX_GRAVES);
  const open = s.reckonings?.find((r) => r.kind === 'death' && r.day === s.day);
  if (open?.kind === 'death') open.ids.push(g.id);
  else s.reckonings = [...(s.reckonings ?? []), { kind: 'death', ids: [g.id], day: s.day }];
}

/** Mutates s. Cuts a failure into the stele. */
export function scar(s: GameState, icon: string, title: string, text: string, face = true): void {
  // The same misfortune again within a season is carved, but does not stop the clock a second time.
  if (s.scars?.some((y) => y.title === title && s.day - y.day < 90)) face = false;
  const x: Scar = { id: newId(s, 'x'), day: s.day, icon, title, text };
  s.scars = [...(s.scars ?? []), x].slice(-MAX_SCARS);
  if (face) s.reckonings = [...(s.reckonings ?? []), { kind: 'scar', id: x.id, day: s.day }];
}

/** A funeral worthy of them all: dearer for the strong. */
export function ritePrice(graves: Grave[]): number {
  return graves.reduce((n, g) => n + RITES.grand.cost * 4 ** realmIndex(g.d.realm), 0);
}

/** How the sect buries its dead. */
export function faceDeath(state: GameState, rite: NonNullable<Grave['rite']>): ActionResult {
  return act(state, (s) => {
    const r = s.reckonings?.[0];
    if (r?.kind !== 'death') return 'There is nobody to bury.';
    const graves = (s.graves ?? []).filter((g) => r.ids.includes(g.id));
    const names = graves.map((g) => g.d.name).join(' and ');
    const killer = s.rivals.find((x) => graves.some((g) => g.killer === x.id));
    if (rite === 'grand') {
      if (!pay(s, ritePrice(graves))) return `A grand funeral costs ${ritePrice(graves)} stones.`;
      for (const d of s.disciples) {
        d.mood = Math.min(100, d.mood + RITES.grand.mood);
        d.loyalty = Math.min(100, d.loyalty + RITES.grand.regard);
      }
      log(s, `White lanterns line the path. The whole sect walks ${names} up the Ancestral Hill.`, 'big');
    } else if (rite === 'vow') {
      if (!killer) return 'There is no enemy to swear against.';
      for (const d of s.disciples) d.driveDays = Math.max(d.driveDays ?? 0, RITES.vow.drive);
      killer.grudge = Math.min(100, (killer.grudge ?? 0) + RITES.vow.grudge);
      killer.relation = Math.max(-100, killer.relation - 20);
      log(s, `Over the open grave of ${names} the sect swears blood vengeance on the ${killer.name}. For ${RITES.vow.drive} days everyone trains like the possessed.`, 'big');
    } else log(s, `${names} ${graves.length > 1 ? 'are' : 'is'} laid to rest on the Ancestral Hill at dusk, without speeches.`, 'info');
    for (const g of graves) g.rite = rite;
    s.reckonings = s.reckonings!.slice(1);
  });
}

/** What the patriarch makes of a failure. */
export function faceScar(state: GameState, lesson: NonNullable<Scar['lesson']>): ActionResult {
  return act(state, (s) => {
    const r = s.reckonings?.[0];
    if (r?.kind !== 'scar') return 'There is nothing to face.';
    const x = s.scars?.find((y) => y.id === r.id);
    if (x) x.lesson = lesson;
    if (lesson === 'drill') {
      for (const d of s.disciples) {
        d.driveDays = Math.max(d.driveDays ?? 0, LESSONS.drill.days);
        d.mastery = Math.min(50, d.mastery + LESSONS.drill.mastery);
      }
    }
    if (lesson === 'insight') insight(s, 'shame');
    log(s, `"${LESSONS[lesson].label}." You have the words cut into the Stele of Defeats.`, 'big');
    s.reckonings = s.reckonings!.slice(1);
  });
}

const INCENSE_REST = 30;
export const incenseWait = (s: GameState) => Math.max(0, (s.incense ?? -INCENSE_REST) + INCENSE_REST - s.day);

/** A quiet hour on the hill, once a month. */
export function burnIncense(state: GameState): ActionResult {
  return act(state, (s) => {
    if (!s.graves?.length) return 'Nobody lies here yet.';
    if (incenseWait(s)) return `The last incense still smoulders. Come back in ${incenseWait(s)} days.`;
    s.incense = s.day;
    for (const d of s.disciples) d.mood = Math.min(100, d.mood + 4);
    log(s, 'You burn incense on the Ancestral Hill. Disciples see it from the courtyard and stand a little straighter.', 'good');
  });
}
