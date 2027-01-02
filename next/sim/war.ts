// War: a hostile sect declares it, then storms the sect up to three times. Between assaults the player
// prepares, bleeds supplies, can raid the enemy's camp or buy peace. Also here: threats(), the list of
// everything that could hurt the sect soon, so danger is always on screen.
import { BANDITS, BANKRUPT_AFTER, HOSTILE, ITEMS, RAID_FORCE, RUIN_AFTER, WAR } from './data';
import { act, type ActionResult } from './actions';
import { autoBattle, startBattle } from './battle';
import { pushEvent } from './events';
import { scar } from './graves';
import { insight } from './patriarch';
import { mourn } from './memory';
import { chance, pick, rand, randInt } from './rng';
import { eventBar } from './realms';
import { homeDefence, isAvailable, partyPower, patriarchReady } from './rules';
import { gain, pay, stonesValue } from './stones';
import { addItem, injure, log, pushNews, takeItem } from './state';
import { monthlyCosts, tideForce } from './world';
import type { GameState, Rival } from './types';

/** The army a sect would bring today. Against a much stronger sect a greater power lends them troops. */
export function warArmy(s: GameState, r: Rival): { army: number; backed: boolean } {
  const own = r.strength * RAID_FORCE;
  const army = Math.max(own, homeDefence(s) * WAR.army);
  return { army, backed: army > own * 1.25 };
}

export const peacePrice = (s: GameState) => Math.max(200, Math.round(stonesValue(s) * WAR.peace));

export function beginWar(s: GameState, r: Rival): void {
  const { army, backed } = warArmy(s, r);
  s.war = { rival: r.id, since: s.day, next: s.day + WAR.gap, fought: 0, won: 0, lost: 0, army: Math.round(army), backed };
  s.events = s.events.filter((e) => e.kind !== 'raid' && !(e.kind === 'war'));
  r.relation = Math.min(r.relation, -60);
  log(s, `War with the ${r.name}! Their army gathers in the hills: about ${s.war.army} strong. The first assault comes in ${WAR.gap} days.`, 'big');
}

/** Peace on their terms. */
export function buyPeace(s: GameState, r: Rival): void {
  const price = peacePrice(s);
  pay(s, price);
  s.renown = Math.floor(s.renown * 0.8);
  s.war = undefined;
  s.warAfter = s.day + WAR.rest;
  s.raidAfter = s.day + WAR.rest / 3;
  r.relation = Math.max(r.relation, -40);
  r.grudge = Math.min(r.grudge ?? 0, 20);
  log(s, `You kneel to the ${r.name}: ${price} stones and a fifth of the sect's renown for peace.`, 'bad');
  scar(s, '🏳️', `Peace bought from the ${r.name}`, `${price} stones carried down the mountain under a white flag. No one died. No one will meet your eyes either.`);
}

export function sueForPeace(state: GameState): ActionResult {
  return act(state, (s) => {
    const r = s.rivals.find((x) => x.id === s.war?.rival);
    if (!r) return 'There is no war.';
    if (stonesValue(s) < peacePrice(s)) return 'You cannot pay what they ask.';
    buyPeace(s, r);
  });
}

/** Called by the battle once an assault of the war is decided. Mutates s. */
export function warOutcome(s: GameState, won: boolean): void {
  const w = s.war;
  const r = s.rivals.find((x) => x.id === w?.rival);
  if (!w || !r) return;
  w.fought++;
  if (won) w.won++;
  else w.lost++;
  w.next = s.day + WAR.gap;
  if (w.won >= 2) {
    const spoils = monthlyCosts(s) * WAR.reparations;
    gain(s, 'low', spoils);
    s.renown += 80;
    r.strength *= 0.65;
    r.grudge = 30;
    endWar(s);
    insight(s, 'war');
    for (const d of s.disciples) d.mood = Math.min(100, d.mood + 15);
    log(s, `THE WAR IS WON. The ${r.name} pays ${spoils} stones in reparations and crawls home. +80 renown.`, 'big');
    pushNews(s, '🏆', `The war with the ${r.name} is won! +${spoils} stones, +80 renown, and the patriarch has learned much from it.`);
  } else if (w.lost >= 2) {
    const lost = Math.round(stonesValue(s) * WAR.lossStones);
    pay(s, lost);
    const vault = Object.keys(s.items).filter((id) => ITEMS[id]?.kind === 'treasure' && s.items[id] > 0);
    const gone = vault.length ? pick(s, vault) : null;
    if (gone) takeItem(s, gone);
    s.renown = Math.floor(s.renown * 0.7);
    r.strength *= 1.1;
    r.grudge = 0;
    endWar(s);
    const text = `Beaten twice at your own gate, you sign what the ${r.name} puts in front of you: ${lost} stones${gone ? `, the ${ITEMS[gone].label}` : ''} and nearly a third of the sect's renown.`;
    log(s, `THE WAR IS LOST. ${text}`, 'big');
    scar(s, '⚔️', `The war lost to the ${r.name}`, text);
  }
}

function endWar(s: GameState): void {
  s.war = undefined;
  s.warAfter = s.day + WAR.rest;
  s.raidAfter = s.day + WAR.rest / 3;
}

export function warDay(s: GameState, offline: boolean, live: boolean): void {
  const w = s.war;
  if (!w) {
    if (!offline) maybeWar(s);
    return;
  }
  // The front freezes while the player is away.
  if (offline) {
    w.next++;
    w.since++;
    return;
  }
  const r = s.rivals.find((x) => x.id === w.rival);
  if (!r) return void (s.war = undefined);
  if ((s.day - w.since) % WAR.every === 0 && s.day < w.next) hardship(s, r);
  if (s.day < w.next || s.battle) return;
  const force = w.army * WAR.assaults[Math.min(w.fought, WAR.assaults.length - 1)] * (0.92 + rand(s) * 0.16);
  if (live) startBattle(s, 'raid', force, r.id, w.fought + 1);
  else autoBattle(s, 'raid', force, r.id, false, w.fought + 1);
}

/** On the 5th of a month a sect that hates you may decide it has had enough. A long peace always ends. */
function maybeWar(s: GameState): void {
  if (s.day % 30 !== 5 || s.day < Math.max(WAR.first, s.warAfter ?? 0, s.truceUntil ?? 0) || s.events.some((e) => e.kind === 'war' || e.kind === 'raid')) return;
  const foe = s.rivals.filter((r) => !r.ally && r.relation <= HOSTILE).sort((a, b) => (b.grudge ?? 0) - (a.grudge ?? 0))[0];
  if (!foe) return;
  const overdue = s.day - (s.warAfter ?? WAR.first) > WAR.sureAfter;
  if (!overdue && !chance(s, (foe.grudge ?? 0) >= WAR.grudge ? WAR.chance : WAR.calm)) return;
  pushEvent(s, { kind: 'war', ref: foe.id }, false, WAR.decide);
}

/** Every ten days of war costs something you can see. */
function hardship(s: GameState, r: Rival): void {
  const cost = Math.round(monthlyCosts(s) * WAR.supplies);
  const lines: string[] = [];
  if (pay(s, cost)) lines.push(`War supplies cost ${cost} stones.`);
  else {
    for (const d of s.disciples) d.mood = Math.max(0, d.mood - 12);
    lines.push('There are no stones for war supplies. The guards eat thin rice and mutter.');
  }
  const out = s.disciples.filter((d) => isAvailable(d) && ['hunter', 'scout', 'mission', 'gardener'].includes(d.post));
  if (out.length && chance(s, 0.6)) {
    const d = pick(s, out);
    if (s.disciples.length > 3 && chance(s, 0.12)) {
      s.disciples = s.disciples.filter((x) => x !== d);
      lines.push(`${d.name} is ambushed outside the walls and killed.`);
      mourn(s, d, `in an ambush by the ${r.name}`);
    } else {
      injure(d, randInt(s, 10, 22));
      lines.push(`${d.name} is ambushed outside the walls and crawls home bleeding.`);
    }
  } else if ((s.items.herb ?? 0) > 10) {
    const n = Math.ceil(s.items.herb * 0.25);
    takeItem(s, 'herb', n);
    lines.push(`Raiders burn part of the garden: ${n} spirit herbs lost.`);
  }
  const text = `Day ${s.day - s.war!.since} of the war. ${lines.join(' ')}`;
  log(s, text, 'bad');
  pushNews(s, '🔥', text);
}

/** Chance that these disciples come back from the enemy camp with a victory. */
export function campOdds(s: GameState, ids: string[]): number {
  const team = s.disciples.filter((d) => ids.includes(d.id) && isAvailable(d));
  if (!team.length || !s.war) return 0;
  const p = partyPower(s, team);
  return Math.min(0.9, p / (p + s.war.army * WAR.camp.guards));
}

/** Strike their camp by night, once before each assault. */
export function raidCamp(state: GameState, ids: string[]): ActionResult {
  return act(state, (s) => {
    const w = s.war;
    if (!w) return 'There is no war.';
    if (w.raided === w.fought) return 'Their camp is on guard now. Wait until after the next assault.';
    const team = s.disciples.filter((d) => ids.includes(d.id) && isAvailable(d));
    if (!team.length || team.length > WAR.camp.party) return `Choose 1 to ${WAR.camp.party} who are home and unhurt.`;
    const busy = team.find((d) => eventBar(s, d));
    if (busy) return `${busy.name} is ${eventBar(s, busy)}. Call to arms first.`;
    const names = team.map((d) => d.name).join(', ');
    w.raided = w.fought;
    if (chance(s, campOdds(s, ids))) {
      const cut = Math.round(w.army * WAR.camp.cut);
      w.army -= cut;
      for (const d of team) {
        d.contribution += 25;
        if (chance(s, 0.25)) injure(d, randInt(s, 5, 12));
      }
      const loot = randInt(s, 2, 6);
      addItem(s, 'talismanCharge', loot);
      log(s, `${names} set the enemy camp ablaze and are home before dawn. Their army: −${cut}. ${loot} talismans taken.`, 'big');
      return;
    }
    const foe = s.rivals.find((r) => r.id === w.rival)?.name ?? 'enemy';
    const dead = team.filter(() => s.disciples.length > 3 && chance(s, WAR.camp.death));
    s.disciples = s.disciples.filter((d) => !dead.includes(d));
    for (const d of team) if (!dead.includes(d)) injure(d, randInt(s, 15, 30));
    log(s, `The camp was waiting for them. ${names} walked into an ambush.${dead.length ? ` ${dead.map((d) => d.name).join(' and ')} did not come back.` : ' All of them are badly hurt.'}`, 'bad');
    for (const d of dead) mourn(s, d, `in a night raid on the ${foe} camp`);
  });
}

export interface Attack {
  id: string;
  kind: 'tide' | 'bandits' | 'raid' | 'war';
  /** Rival id, or the kind when nobody's banner flies over it. */
  ref: string;
  title: string;
  /** Day it was or will be seen coming, and day it strikes. */
  announce: number;
  opens: number;
  /** About how strong; undefined until it has been counted. */
  force?: number;
  /** The event that asks what to do about it, if one is open. */
  eventId?: string;
}

/** Every attack on the sect that is coming, soonest first, whatever kind it is. */
export function comingAttacks(s: GameState): Attack[] {
  const out: Attack[] = [];
  const rival = (id?: string) => s.rivals.find((r) => r.id === id);
  if (s.war) out.push({ id: `war-${s.war.since}-${s.war.fought}`, kind: 'war', ref: s.war.rival, title: `The ${rival(s.war.rival)?.name} storms the sect`, announce: s.war.next - WAR.gap, opens: s.war.next, force: Math.round(s.war.army * WAR.assaults[Math.min(s.war.fought, 2)]) });
  for (const e of s.events) {
    if (e.kind === 'raid') out.push({ id: e.id, kind: 'raid', ref: e.ref!, title: `${rival(e.ref)?.name ?? 'Raiders'} attack`, announce: e.day, opens: e.expires, force: Math.round((rival(e.ref)?.strength ?? 0) * RAID_FORCE), eventId: e.id });
    if (e.kind === 'bandits') out.push({ id: e.id, kind: 'bandits', ref: 'bandits', title: 'Black Wind bandits', announce: e.day, opens: e.expires, force: Number(e.ref), eventId: e.id });
  }
  if ((s.sectRank ?? 0) < 3) {
    for (const [day] of BANDITS.raids) if (day - BANDITS.warn > Math.max(s.day, s.truceUntil ?? 0)) out.push({ id: `bandits-${day}`, kind: 'bandits', ref: 'bandits', title: 'Black Wind bandits', announce: day - BANDITS.warn, opens: day });
  }
  for (const c of s.calendar) if (c.kind === 'tide') out.push({ id: c.id, kind: 'tide', ref: 'tide', title: 'Demon beast tide', announce: c.announce, opens: c.opens, force: s.day >= c.announce ? Math.round(tideForce(s, c)) : undefined });
  return out.sort((a, b) => a.opens - b.opens);
}

export interface Threat { id: string; icon: string; text: string; level: 0 | 1 | 2; to: 'world' | 'calendar' | 'patriarch' | 'event' | 'dash' }

/** Everything that could hurt the sect soon, worst first. Level 2 is mortal danger. */
export function threats(s: GameState): Threat[] {
  const out: Threat[] = [];
  const def = Math.round(homeDefence(s));
  const lvl = (force: number): 0 | 1 | 2 => (force > def ? 2 : force > def * 0.6 ? 1 : 0);
  const name = (id?: string) => s.rivals.find((r) => r.id === id)?.name ?? 'raiders';
  if (s.war) {
    const force = Math.round(s.war.army * WAR.assaults[Math.min(s.war.fought, 2)]);
    out.push({ id: 'war', icon: '⚔️', level: 2, to: 'world', text: `War with the ${name(s.war.rival)} (${s.war.won} won, ${s.war.lost} lost): assault in ${Math.max(0, s.war.next - s.day)} days, about ${force} against your ${def}` });
  }
  for (const e of s.events) {
    if (e.kind === 'war') out.push({ id: e.id, icon: '📜', level: 2, to: 'event', text: `The ${name(e.ref)} declares war. Answer within ${e.expires - s.day} days` });
    if (e.kind === 'bandits') out.push({ id: e.id, icon: '🗡️', level: 2, to: 'event', text: `Bandits at the gate in ${e.expires - s.day} days: about ${e.ref} against your ${def}` });
    if (e.kind === 'raid') out.push({ id: e.id, icon: '🗡️', level: 2, to: 'event', text: `${name(e.ref)} raiders on the road: ${e.expires - s.day} days` });
  }
  const tide = s.calendar.find((c) => c.kind === 'tide' && s.day >= c.announce);
  if (tide) {
    const f = Math.round(tideForce(s, tide));
    out.push({ id: 'tide', icon: '🐺', level: Math.max(1, lvl(f)) as 1 | 2, to: 'calendar', text: `Beast tide in ${tide.opens - s.day} days: about ${f} against your ${def}` });
  }
  const months = stonesValue(s) / Math.max(1, monthlyCosts(s));
  if (s.debt) out.push({ id: 'debt', icon: '💸', level: 2, to: 'dash', text: `${s.debt} month${s.debt > 1 ? 's' : ''} unpaid. Ruin at ${RUIN_AFTER}, bankrupt at ${BANKRUPT_AFTER}` });
  else if (months < 6) out.push({ id: 'money', icon: '💠', level: months < 2 ? 2 : 1, to: 'dash', text: `The treasury covers ${months < 1 ? 'less than a month' : `${Math.floor(months)} month${months >= 2 ? 's' : ''}`} of costs` });
  if (!patriarchReady(s)) out.push({ id: 'pat', icon: '🧙', level: 1, to: 'patriarch', text: s.patriarch.hurt > 0 ? `You are wounded for ${s.patriarch.hurt} days, and your enemies know` : 'You are in seclusion: nobody leads the defence' });
  const foe = s.rivals.filter((r) => !r.ally && r.relation <= HOSTILE).sort((a, b) => b.strength - a.strength)[0];
  if (!s.war && foe && (foe.grudge ?? 0) >= WAR.grudge) out.push({ id: 'foe', icon: '👁️', level: 1, to: 'world', text: `The ${foe.name} hates you and is arming: ${Math.round(foe.strength)} strong` });
  return out.sort((a, b) => b.level - a.level);
}
