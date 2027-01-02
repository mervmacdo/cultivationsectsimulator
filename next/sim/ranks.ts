// Sect ranks: the slow climb. Each rank has goals; when all are met the patriarch can call a promotion
// trial. Passing it raises the rank, which unlocks buildings, Main Hall levels and hunting grounds.
import { BUILDINGS, DEFAULT_HUNT, FETCH, ELDER_SEATS, HEIR, HUNT_GROUNDS, MAIN_HALL_RENOWN } from './data';
import { defence, isAvailable, mainHallSeats, power, rankOf } from './rules';
import { chance } from './rng';
import { gain, stonesValue } from './stones';
import { scar } from './graves';
import { log, makeDisciple, pushNews } from './state';
import { tideStrength, upkeep } from './world';
import type { BuildingId, Disciple, GameState } from './types';

export interface SectRank {
  label: string;
  /** What this stage of the sect is about. */
  aim: string;
  buildings: BuildingId[];
  hallMax: number;
  hunts: string[];
}

export const SECT_RANKS: SectRank[] = [
  { label: 'Fledgling Sect', aim: 'Survive: loyal disciples, a garden, stones in reserve, guards on the gate.', buildings: ['hall', 'dorms', 'garden', 'alchemy', 'forge', 'wall', 'array', 'infirmary'], hallMax: 2, hunts: ['demonWoods'] },
  { label: 'Rising Sect', aim: 'Specialise: one great craftsman and a name for one thing.', buildings: ['talismanRoom'], hallMax: 3, hunts: ['wolfRidge'] },
  { label: 'Established Sect', aim: 'Raise a pillar: a Foundation talent who teaches the young.', buildings: ['library'], hallMax: 4, hunts: ['serpentMarsh'] },
  { label: 'Regional Power', aim: 'Win a place in the region: an ally, a claimed hunting ground, walls that hold.', buildings: [], hallMax: 5, hunts: ['boneCanyon'] },
  { label: 'Great Sect', aim: 'Build a legacy: elders run the halls, an heir is chosen, a branch sect opens on the continent.', buildings: [], hallMax: 6, hunts: [] },
];

export const TRIAL = { days: 5, cooldown: 60, failStones: 0.15, failRenown: 15 };

export interface Goal { text: string; have: number; need: number; done: boolean }
export interface Trial { label: string; text: string; score: number; need: number }

const rankNow = (s: GameState) => s.sectRank ?? 0;
const g = (text: string, have: number, need: number): Goal => ({ text, have: Math.floor(have), need, done: have >= need });
const bestCraft = (s: GameState) => Math.max(0, ...s.disciples.filter((d) => ['alchemist', 'smith', 'talisman'].includes(d.post)).map((d) => d.craftSkill ?? 0));
const monthlyCost = (s: GameState) => upkeep(s) + s.disciples.reduce((t, d) => t + s.policies.stipend[rankOf(d)], 0);

/** Goals to rise from the current rank. Empty at the top rank. */
export function rankGoals(s: GameState): Goal[] {
  switch (rankNow(s)) {
    case 0:
      return [
        g('Disciples in the sect', s.disciples.length, 6),
        g('Herb Garden level', s.buildings.garden, 2),
        g('Months of costs saved in the treasury', stonesValue(s) / Math.max(1, monthlyCost(s)), 2),
        g('Gate guards or guardians on duty', s.disciples.filter((d) => (d.post === 'gate' || d.post === 'guardian') && !d.partyId).length, 1),
        g('Days survived', s.day, 60),
      ];
    case 1:
      return [
        g('Craft mastery of your best alchemist, smith or talisman master', bestCraft(s), 15),
        g('Pills, artifacts and talismans made by your craftsmen', s.craftedTotal ?? 0, 20),
        g('Disciples in the sect', s.disciples.length, 8),
        g('Renown', s.renown, 60),
        g('Days as a Rising Sect', s.day - (s.rankSince ?? 0), 120),
      ];
    case 2:
      return [
        g('Disciples at Foundation or higher', s.disciples.filter((d) => d.realm !== 'qi').length, 1),
        g('Instructors on duty', s.disciples.filter((d) => d.post === 'instructor').length, 1),
        g('Disciples in the sect', s.disciples.length, 12),
        g('Renown', s.renown, 150),
        g('Days as an Established Sect', s.day - (s.rankSince ?? 0), 180),
      ];
    case 3:
      return [
        g('Main Hall elders', s.disciples.filter((d) => d.hallElder === 'hall').length, 2),
        g('Allied sects', s.rivals.filter((r) => r.ally).length, 1),
        g('Hunting in the Black Serpent Marsh or beyond', ['serpentMarsh', 'boneCanyon'].includes(s.policies.huntGround ?? '') ? 1 : 0, 1),
        g('Disciples at Foundation or higher', s.disciples.filter((d) => d.realm !== 'qi').length, 3),
        g('Defence', defence(s), 600),
        g('Renown', s.renown, 500),
        g('Days as a Regional Power', s.day - (s.rankSince ?? 0), 240),
      ];
    default:
      return [];
  }
}

/** A Great Sect's legacy: what it can still do at the top. */
export function legacyGoals(s: GameState): Goal[] {
  return [
    g('Main Hall council seats filled', s.disciples.filter((d) => d.hallElder === 'hall').length, mainHallSeats(s)),
    g('Other halls run by elders', s.disciples.filter((d) => d.hallElder && d.hallElder !== 'hall').length, ELDER_SEATS[4]),
    g('An heir named', s.heir ? 1 : 0, 1),
  ];
}

/** The promotion trial for the current rank, with the sect's score against what it needs. */
export function trialFor(s: GameState): Trial | null {
  switch (rankNow(s)) {
    case 0:
      return { label: 'The Bandit Test', text: 'A bandit army tests whether your sect can hold its own gate. Defence decides it.', score: defence(s), need: 150 };
    case 1:
      return { label: 'The Craft Exam', text: "Your best craftsman competes at the Jade Lake fair. Their craft mastery decides it.", score: bestCraft(s) * 4, need: 60 };
    case 2: {
      const best = Math.max(0, ...s.disciples.filter((d) => !d.partyId).map((d) => power(s, d)));
      return { label: "The Champion's Duel", text: 'Your strongest disciple duels the champions of the region. Their power decides it.', score: best, need: 200 };
    }
    case 3:
      return { label: 'The Siege', text: 'A great beast horde is driven at your walls to see if you can hold the region. Defence decides it.', score: defence(s), need: Math.round(tideStrength(s, s.day) * 1.5) };
    default:
      return null;
  }
}

/** Chance to pass: 75% when the score just meets the need, up to 95%. */
export function trialOdds(t: Trial): number {
  return Math.max(0.05, Math.min(0.95, 0.75 * (t.score / Math.max(1, t.need)) ** 2));
}

export function canBuild(s: GameState, b: BuildingId): string | null {
  const r = rankNow(s);
  const at = SECT_RANKS.findIndex((x) => x.buildings.includes(b));
  if (at > r) return `Unlocks at rank ${at + 1}: ${SECT_RANKS[at].label}.`;
  if (b === 'hall' && s.buildings.hall >= SECT_RANKS[r].hallMax) {
    const next = SECT_RANKS.findIndex((x) => x.hallMax > s.buildings.hall);
    return next < 0 ? null : `A ${SECT_RANKS[r].label} can't raise its Main Hall higher. Rank ${next + 1} (${SECT_RANKS[next].label}) can.`;
  }
  return null;
}

export function canHunt(s: GameState, id: string): string | null {
  const at = SECT_RANKS.findIndex((x) => x.hunts.includes(id));
  return at > rankNow(s) ? `The ${HUNT_GROUNDS[id].label} opens at rank ${at + 1}: ${SECT_RANKS[at].label}.` : null;
}

/** Where this hunter goes today: to fetch an ingredient that is running out (one hunter each), or to the chosen ground. */
export function groundFor(s: GameState, d: Disciple): string {
  const chosen = HUNT_GROUNDS[s.policies.huntGround ?? ''] ? s.policies.huntGround! : DEFAULT_HUNT;
  if (s.policies.huntStay) return chosen;
  const stock = (g: string) => s.items[HUNT_GROUNDS[g].drop] ?? 0;
  const might = Math.max(1, power(s, d) / 40);
  const short = Object.keys(HUNT_GROUNDS)
    .filter((g) => !canHunt(s, g) && s.renown >= HUNT_GROUNDS[g].renown && stock(g) < FETCH.below)
    .sort((a, b) => stock(a) - stock(b));
  const i = s.disciples.filter((o) => o.post === 'hunter' && isAvailable(o)).indexOf(d);
  return short[i] && HUNT_GROUNDS[short[i]].danger / might <= FETCH.risk ? short[i] : chosen;
}

/** Called once a day: a running trial ends and is judged. */
export function trialDay(s: GameState): void {
  heirDay(s);
  if (!s.trial || s.day < s.trial.ends) return;
  const t = trialFor(s)!;
  const odds = trialOdds(t);
  s.trial = undefined;
  if (chance(s, odds)) promote(s, t);
  else {
    s.trialAfter = s.day + TRIAL.cooldown;
    const lost = Math.round(stonesValue(s) * TRIAL.failStones);
    gain(s, 'low', -Math.min(s.stones.low, lost));
    s.renown = Math.max(0, s.renown - TRIAL.failRenown);
    log(s, `${t.label} is lost (${Math.round(t.score)} against ${t.need}). The sect loses face and stones. It may try again in ${TRIAL.cooldown} days.`, 'bad');
    scar(s, '🏳️', `${t.label} was lost`, `Before the whole region: ${Math.round(t.score)} against the ${t.need} it asked for. −${lost} stones, −${TRIAL.failRenown} renown, and laughter all the way down the mountain.`);
    pushNews(s, '🏳️', `${t.label} failed: ${Math.round(t.score)} against ${t.need}. −${lost} stones, −${TRIAL.failRenown} renown. Try again in ${TRIAL.cooldown} days.`);
  }
}

/** The heir brings renown each month; losing one shakes the whole sect. Elders who left free their seat. */
function heirDay(s: GameState): void {
  // Elders who fell back below Foundation, or seats lost with a rank, free their halls.
  let seats = ELDER_SEATS[s.sectRank ?? 0] ?? 0;
  let council = mainHallSeats(s);
  for (const d of s.disciples) {
    if (!d.hallElder) continue;
    if (d.realm === 'qi') { d.hallElder = undefined; continue; }
    if (d.hallElder === 'hall' ? council-- <= 0 : seats-- <= 0) {
      // Too many seated (a lost rank, or the council shrinking to 4): the newest step down with honour, no mood loss.
      if (d.hallElder === 'hall') log(s, `${d.name} steps down from the Main Hall council: it has only ${mainHallSeats(s)} seats.`, 'info');
      d.hallElder = undefined;
    }
  }
  if (s.day % 30 === 1) s.renown += MAIN_HALL_RENOWN * s.disciples.filter((d) => d.hallElder === 'hall' && !d.partyId).length;
  if (!s.heir) return;
  if (!s.disciples.some((d) => d.id === s.heir) && !s.parties.some((p) => p.memberIds.includes(s.heir!))) {
    s.heir = undefined;
    for (const o of s.disciples) o.mood = Math.max(0, o.mood - HEIR.lossMood);
    log(s, 'The heir is gone. The sect mourns and whispers about who comes next. Name a new heir.', 'bad');
    pushNews(s, '🕯️', `The heir is lost. Every disciple's mood −${HEIR.lossMood}. Name a new heir from the disciple page.`);
    return;
  }
  if (s.day % 30 === 1) s.renown += HEIR.renown;
}

function promote(s: GameState, t: Trial): void {
  const r = rankNow(s) + 1;
  s.sectRank = r;
  s.rankSince = s.day;
  const info = SECT_RANKS[r];
  const renown = 25 * r;
  const stones = 150 * r;
  s.renown += renown;
  gain(s, 'low', stones);
  for (let i = 0; i < 2; i++) s.candidates.push(makeDisciple(s));
  const opens = [...info.buildings.map((b) => BUILDINGS[b].label), `Main Hall level ${info.hallMax}`, ...info.hunts.map((h) => HUNT_GROUNDS[h].label)];
  log(s, `${t.label} is won! ${s.sectName} rises to rank ${r + 1}: ${info.label}. Word spreads; two new hopefuls arrive at the gate.`, 'big');
  pushNews(s, '🎌', `${s.sectName} is now a ${info.label}! +${renown} renown, +${stones} stones, 2 new recruits. Opens: ${opens.join(', ')}.`);
}

/** Saves from before ranks: give the rank that already covers everything the sect has. */
export function rankForExisting(s: GameState): number {
  let r = 0;
  for (const b of Object.keys(s.buildings) as BuildingId[]) {
    if (s.buildings[b] > 0) r = Math.max(r, SECT_RANKS.findIndex((x) => x.buildings.includes(b)));
  }
  r = Math.max(r, SECT_RANKS.findIndex((x) => x.hallMax >= s.buildings.hall));
  const hunt = SECT_RANKS.findIndex((x) => x.hunts.includes(s.policies.huntGround ?? 'demonWoods'));
  return Math.max(r, hunt);
}

