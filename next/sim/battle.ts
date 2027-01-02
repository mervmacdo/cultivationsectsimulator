// Battles at the sect's own walls: rival raids and demon beast tides. Fought round by round. The enemy
// shows its next move, and the patriarch answers with what the sect really has. The same rules decide a
// battle nobody watches (away, or left to the elders), so watching never changes the odds, only choices do.
import { ALLIANCE, BATTLE, BOTTLENECK, ESCAPE_MAX, GRUDGE, ITEMS, SACK_GRACE, SPROUT, THUNDER } from './data';
import { tryBreak } from './bottleneck';
import { fallSect } from './fall';
import { mourn, remember } from './memory';
import { chance, pick, rand, randInt } from './rng';
import { allyHelp, homeDefence, isAvailable, patriarchPower, patriarchReady, power } from './rules';
import { insight } from './patriarch';
import { scar } from './graves';
import { sprout } from './garden';
import { warOutcome } from './war';
import { addItem, injure, log, ruinBuilding, takeItem } from './state';
import { pay, stonesValue } from './stones';
import { readyFor } from './techniques';
import { strengthNow } from './haul';
import type { Battle, BattleAid, BattleMove, BattleTactic, Disciple, GameState } from './types';

const MOVES: BattleMove[] = ['rush', 'spread', 'champion'];
const GUARDS = ['guardian', 'gate', 'formation'];
const rivalOf = (s: GameState, b: Battle) => s.rivals.find((r) => r.id === b.rival);
const home = (s: GameState) => s.disciples.filter(isAvailable);
const foeName = (s: GameState, b: Battle) => (b.kind === 'tide' ? 'the beast tide' : `the ${rivalOf(s, b)?.name ?? 'Black Wind bandits'}`);
const byPower = (s: GameState, list: Disciple[]) => [...list].sort((x, y) => power(s, y) - power(s, x));

/** Mutates s. The enemy is at the gate; the clock stands still until the battle ends. */
export function startBattle(s: GameState, kind: Battle['kind'], attack: number, rival?: string, war?: number): void {
  for (const d of home(s)) readyFor(s, d, 'raid');
  // Allies are not on the walls until you call them.
  const line = Math.max(1, homeDefence(s));
  s.battle = {
    had: strengthNow(s),
    kind, rival, war, round: 0, foes: attack, foesMax: attack, line, lineMax: line,
    champion: attack * BATTLE.champion * (0.8 + rand(s) * 0.4),
    next: pick(s, MOVES), ward: 0, used: [], thunder: 0, heals: 0, allies: [], report: [], last: null, done: null,
  };
  log(s, kind === 'tide' ? 'The demon beast tide reaches the walls!' : `The ${rivalOf(s, s.battle)?.name ?? 'Black Wind bandits'} attack the sect!`, 'big');
}

/** Chance that this disciple beats the enemy champion in single combat. */
export function duelOdds(s: GameState, d: Disciple): number {
  const c = s.battle?.champion ?? 1;
  const p = power(s, d);
  return (p * p) / (p * p + c * c);
}

/** Strength of the disciples who are at home but not standing guard, if all of them take up arms. */
export function allHandsPower(s: GameState): number {
  return home(s).filter((d) => !GUARDS.includes(d.post)).reduce((n, d) => n + power(s, d) * BATTLE.allHands, 0);
}

/** What the patriarch's own blow would take from them. */
export function patriarchBlow(s: GameState): number {
  const b = s.battle!;
  const k = BATTLE.patriarch;
  return b.foesMax * Math.min(k.max, k.base + (k.scale * patriarchPower(s)) / b.foesMax);
}

/** One round. Mutates s. Returns why it can't happen, or null. */
export function battleRound(s: GameState, tactic: BattleTactic, duelist?: string, offline = false): string | null {
  const b = s.battle;
  if (!b || b.done) return 'There is no battle to fight.';
  const d = tactic === 'duel' ? s.disciples.find((x) => x.id === duelist) : undefined;
  if (tactic === 'duel') {
    if (b.next !== 'champion') return 'No champion has stepped forward.';
    if (!d || !isAvailable(d)) return 'Choose a disciple who is home and unhurt.';
  }
  const [deal, take] = BATTLE.table[b.next][tactic] ?? [1, 1];
  const lines: string[] = [];
  const roll = () => 0.8 + rand(s) * 0.4;
  let hit = b.line * BATTLE.rate * deal * roll();
  let hurt = b.foes * BATTLE.rate * take * (1 - b.ward) * roll();
  let duel: 'won' | 'lost' | undefined;
  if (d) {
    const boss = b.kind === 'tide' ? 'the beast king' : 'their champion';
    if (chance(s, duelOdds(s, d))) {
      duel = 'won';
      hit += b.foesMax * BATTLE.duelWin;
      d.contribution += 30;
      d.mood = Math.min(100, d.mood + 10);
      remember(s, d, '⚔️', `I stood alone before the gate and beat ${boss}.`, 5);
      lines.push(`${d.name} defeats ${boss} in single combat!`);
    } else {
      duel = 'lost';
      hurt += b.lineMax * BATTLE.duelLoss;
      if (!offline && chance(s, BATTLE.duelDeath)) {
        s.disciples = s.disciples.filter((x) => x !== d);
        mourn(s, d, `in single combat with ${boss}`);
        lines.push(`${d.name} is killed by ${boss}.`);
      } else {
        injure(d, randInt(s, 12, 30));
        lines.push(`${d.name} is beaten down by ${boss} and carried back inside.`);
      }
    }
  }
  b.foes = Math.max(0, b.foes - hit);
  b.line = Math.max(0, b.line - hurt);
  b.round++;
  b.ward = 0;
  b.last = { tactic, move: b.next, hit: Math.round(hit), hurt: Math.round(hurt), duel, duelist: d?.id };
  lines.unshift(`Round ${b.round}: they lose ${Math.round(hit)}, you lose ${Math.round(hurt)}.`);
  b.report.push(...lines);
  if (b.foes <= b.foesMax * BATTLE.breakAt) win(s, b, offline);
  else if (b.line <= b.lineMax * BATTLE.breakAt) lose(s, b, offline);
  else b.next = pick(s, MOVES);
  return null;
}

/** Help thrown in between rounds. Mutates s. Returns why it can't happen, or null. */
export function battleAid(s: GameState, aid: BattleAid, ref?: string): string | null {
  const b = s.battle;
  if (!b || b.done) return 'There is no battle to fight.';
  const once = () => (b.used.includes(aid) ? 'You have already done that in this battle.' : null);
  const reinforce = (n: number) => { b.line += n; b.lineMax += n; };
  switch (aid) {
    case 'thunder': {
      if (b.thunder >= THUNDER.max) return `Only ${THUNDER.max} can be thrown in one battle.`;
      if (!takeItem(s, 'thunderTalisman')) return 'No thunder talismans in the stores.';
      b.thunder++;
      // Never the last blow: a round still has to be fought.
      b.foes = Math.max(b.foesMax * BATTLE.breakAt * 0.5, b.foes - THUNDER.defence);
      b.report.push(`A thunder talisman bursts among them (−${THUNDER.defence}).`);
      return null;
    }
    case 'talisman':
      if (b.ward) return 'The line is already shielded for this round.';
      if (!takeItem(s, 'talismanCharge', BATTLE.talismans)) return `Needs ${BATTLE.talismans} talismans.`;
      b.ward = BATTLE.talismanWard;
      return null;
    case 'formation':
      if (s.buildings.array < 1) return 'The sect has no Spirit Gathering Array to power a formation.';
      if (once()) return once();
      if (b.ward) return 'The line is already shielded for this round.';
      if (!pay(s, BATTLE.formationCost)) return `Needs ${BATTLE.formationCost} stones.`;
      b.ward = Math.min(0.9, BATTLE.formationWard + BATTLE.formationPerLevel * s.buildings.array);
      b.report.push('The great formation blazes over the sect.');
      break;
    case 'heal':
      if (b.heals >= BATTLE.healMax) return 'Everyone who can be helped has been.';
      if (b.line >= b.lineMax) return 'Nobody is wounded yet.';
      if (!takeItem(s, 'healPill')) return 'No healing pills in the stores.';
      b.heals++;
      b.line = Math.min(b.lineMax, b.line + b.lineMax * BATTLE.heal);
      b.report.push('A healing pill puts the wounded back on their feet.');
      return null;
    case 'ally': {
      const r = s.rivals.find((x) => x.id === ref && x.ally);
      if (!r) return 'They are not your ally.';
      if (b.allies.includes(r.id)) return 'They are already here.';
      b.allies.push(r.id);
      reinforce(allyHelp(r));
      b.report.push(`Banners on the ridge! The ${r.name} joins the line (+${Math.round(allyHelp(r))}).`);
      return null;
    }
    case 'allHands': {
      if (once()) return once();
      const n = allHandsPower(s);
      if (n < 1) return 'There is nobody else to call.';
      reinforce(n);
      b.report.push(`Gardeners, alchemists and novices take up arms (+${Math.round(n)}).`);
      break;
    }
    case 'patriarch':
      if (once()) return once();
      if (!patriarchReady(s)) return 'You are wounded or in seclusion. The sect must hold without you.';
      b.foes = Math.max(b.foesMax * BATTLE.breakAt * 0.5, b.foes - patriarchBlow(s));
      insight(s, 'battle');
      b.report.push('You step out of the hall yourself. The mountain shakes.');
      if (chance(s, BATTLE.patriarchHurt)) {
        s.patriarch.hurt = randInt(s, BATTLE.patriarchHurtDays[0], BATTLE.patriarchHurtDays[1]);
        b.report.push(`A blade finds you in the melee. You are wounded for ${s.patriarch.hurt} days, and everyone saw it.`);
        log(s, `The patriarch is wounded in battle: ${s.patriarch.hurt} days before you can fight or teach.`, 'bad');
      }
      break;
  }
  b.used.push(aid);
  return null;
}

function win(s: GameState, b: Battle, offline: boolean): void {
  b.done = 'won';
  if (b.kind === 'tide') sprout(s, SPROUT.event, 'Seeds from the deep wilds cling to the fallen beasts. A % is saved for the gardeners.');
  const how = b.kind === 'tide' ? 'in the fury of the battle against the beast tide' : 'in the heat of defending the sect';
  let text: string;
  if (b.kind === 'tide') {
    const cores = randInt(s, 2, 5);
    addItem(s, 'demonCore', cores);
    s.renown += 15;
    text = `The demon beast tide breaks against the sect. ${cores} demon cores, +15 renown.`;
    if (chance(s, 0.35)) {
      const t = pick(s, ['spiritVein', 'formationDisk']);
      addItem(s, t);
      text += ` In the beast king's lair they find a ${ITEMS[t].label}!`;
    }
  } else {
    const r = rivalOf(s, b);
    s.renown += 12;
    if (r) {
      r.strength *= 0.95;
      r.grudge = Math.min(100, (r.grudge ?? 0) + GRUDGE.raidRepelled);
    }
    text = `The ${r?.name ?? 'Black Wind bandits'} break against your walls. +12 renown.`;
  }
  for (const id of b.allies) {
    const r = s.rivals.find((x) => x.id === id);
    if (r) r.relation = Math.min(100, r.relation + ALLIANCE.foughtTogether);
  }
  const hurt: string[] = [];
  for (const d of home(s)) {
    tryBreak(s, d, BOTTLENECK.battle, how);
    if (!chance(s, b.used.includes('allHands') ? 0.25 : 0.12)) continue;
    injure(d, randInt(s, 4, 10));
    hurt.push(d.name);
  }
  // A line that nearly broke did not hold for free.
  const guards = home(s).filter((d) => GUARDS.includes(d.post));
  const costly = !offline && b.line < b.lineMax * BATTLE.costly && guards.length > 0 && s.disciples.length > 3 && chance(s, BATTLE.costlyDeath);
  const fallen = costly ? pick(s, guards) : null;
  if (fallen) {
    s.disciples = s.disciples.filter((x) => x !== fallen);
    text += ` But ${fallen.name} did not live to see it: they held the gate alone until the line re-formed.`;
  }
  if (hurt.length) text += ` Lightly wounded: ${hurt.join(', ')}.`;
  b.report.push(text);
  log(s, text, 'big');
  if (fallen) mourn(s, fallen, `holding the gate against ${foeName(s, b)}`);
  if (b.war) warOutcome(s, true);
}

function lose(s: GameState, b: Battle, offline: boolean): void {
  // A crushing defeat ends the sect as it was: choose who escapes. Never while away or in the grace periods.
  if (b.foes >= b.foesMax * BATTLE.fallAt && !offline && s.day > Math.max(SACK_GRACE, s.truceUntil ?? 0)) {
    b.done = 'fallen';
    b.report.push('The gate is down and the line is gone. The sect cannot be held.');
    return;
  }
  b.done = 'lost';
  const r = rivalOf(s, b);
  const tide = b.kind === 'tide';
  const stones = Math.floor(tide ? s.stones.low * 0.2 : stonesValue(s) * 0.3);
  if (tide) s.stones.low -= stones;
  else pay(s, stones);
  s.items.herb = Math.floor((s.items.herb ?? 0) * (tide ? 0.3 : 0.6));
  let taken = '';
  if (!tide && r) {
    r.strength += stones / 20;
    const vault = Object.keys(s.items).filter((id) => (s.items[id] ?? 0) > 0 && ['treasure', 'artifact', 'method', 'skill'].includes(ITEMS[id]?.kind) && id !== 'basicBreath');
    if (vault.length) {
      const id = pick(s, vault);
      takeItem(s, id);
      taken = ` The ${ITEMS[id].label} is carried off.`;
    }
  }
  const ruined = [ruinBuilding(s), tide && b.foes > b.foesMax * 0.7 ? ruinBuilding(s) : null].filter(Boolean);
  const hurt: string[] = [];
  const dead: Disciple[] = [];
  for (const d of home(s)) {
    if (!chance(s, b.used.includes('allHands') ? 0.5 : 0.35)) continue;
    if (!offline && chance(s, 0.15)) {
      s.disciples = s.disciples.filter((x) => x !== d);
      dead.push(d);
    } else {
      injure(d, randInt(s, 8, 28));
      hurt.push(d.name);
    }
  }
  for (const o of s.disciples) o.mood = Math.max(0, o.mood - 8 - dead.length * 5);
  const text = `${tide ? 'The demon beast tide overruns the sect!' : `The ${r?.name ?? 'Black Wind bandits'} break in.`} ${stones} stones and ${tide ? 'most' : 'much'} of the herb stores are lost.${taken}${ruined.length ? ` Ruined: ${ruined.join(', ')}.` : ''}${hurt.length ? ` Wounded: ${hurt.join(', ')}.` : ''}${dead.length ? ` Killed: ${dead.map((d) => d.name).join(', ')}.` : ''}`;
  b.report.push(text);
  log(s, text, 'bad');
  for (const d of dead) mourn(s, d, tide ? 'in the beast tide' : `defending the sect against ${foeName(s, b)}`);
  scar(s, tide ? '🐺' : '⚔️', tide ? 'The beasts came over the wall' : `${r?.name ?? 'Black Wind bandits'} broke the gate`, text, !(b.war && s.war && s.war.lost >= 1)); // a war lost has its own stone
  if (b.war) warOutcome(s, false);
}

/** Who could slip away through the back mountain, strongest first. Those out on the road are safe already. */
export function escapees(s: GameState): Disciple[] {
  return byPower(s, s.disciples.filter((d) => !d.partyId));
}

/** Mutates s. The chosen escape; everyone else at home holds the gate to the end. Returns why not, or null. */
export function escapeWith(s: GameState, ids: string[]): string | null {
  const b = s.battle;
  if (b?.done !== 'fallen') return 'The sect still stands.';
  const can = escapees(s);
  const chosen = can.filter((d) => ids.includes(d.id));
  if (chosen.length > ESCAPE_MAX) return `Only ${ESCAPE_MAX} can slip away.`;
  if (!chosen.length && can.length) return 'Choose at least one to carry on the sect.';
  const lost = can.filter((d) => !chosen.includes(d));
  s.disciples = s.disciples.filter((d) => !lost.includes(d));
  const held = s.reckonings ?? [];
  for (const d of lost) mourn(s, d, `holding the gate against ${foeName(s, b)}`);
  for (const d of chosen) if (lost.length) remember(s, d, '🔥', `${lost.length === 1 ? `${lost[0].name} held` : `${lost.length} of us held`} the gate so I could live.`, 10);
  s.reckonings = held; // the fall itself is what stops the clock, with every name on it
  s.battle = undefined;
  fallSect(s, b.kind, b.rival, { escaped: chosen, lost });
  return null;
}

/** Mutates s. The elders command to the end: hold the line, call allies, throw the thunder talismans. */
export function finishBattle(s: GameState, offline = false): void {
  for (const r of s.rivals) if (r.ally && !s.battle?.allies.includes(r.id)) battleAid(s, 'ally', r.id);
  while (s.battle && !battleAid(s, 'thunder'));
  while (s.battle && !s.battle.done) battleRound(s, 'hold', undefined, offline);
}

/** A battle nobody watches, from first blow to aftermath. Mutates s. */
export function autoBattle(s: GameState, kind: Battle['kind'], attack: number, rival: string | undefined, offline: boolean, war?: number): void {
  startBattle(s, kind, attack, rival, war);
  finishBattle(s, offline);
  if (s.battle?.done === 'fallen') escapeWith(s, escapees(s).slice(0, ESCAPE_MAX).map((d) => d.id));
  s.battle = undefined;
}
