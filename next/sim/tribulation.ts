// Major breakthroughs happen only when the patriarch says so, never by themselves. The heavens test the
// disciple with waves of lightning. The sect's preparation (pill, protector, array, formation master, talismans) weakens each wave.
import { ITEMS, NEXT_REALM, PERMADEATH, REALMS, TRIBULATION, TRIBULATION_PILL } from './data';
import { affinity, sig } from './persona';
import { rand } from './rng';
import { atPeak, isAvailable, nextRealmAllowed, onPost, qiFor, realmIndex } from './rules';
import { insight } from './patriarch';
import { injure, log, takeItem } from './state';
import { isActive, readyFor } from './techniques';
import { useOwn } from './spoils';
import { bond, mourn, remember } from './memory';
import { claimantsFor, passOver } from './pillclaim';
import { progressAmbition } from './ai';
import type { Disciple, GameState, RealmId, Tribulation } from './types';

export function tribulationShield(s: GameState, t: Tribulation): number {
  const d = s.disciples.find((x) => x.id === t.discipleId);
  if (!d) return 0;
  let shield = 0;
  const pill = TRIBULATION_PILL[d.realm];
  if (d.bag?.includes(pill) || (t.usePill && (s.items[pill] ?? 0) > 0)) shield += TRIBULATION.pill * affinity(d, ITEMS[pill].element);
  const prot = t.protectorId ? s.disciples.find((x) => x.id === t.protectorId) : undefined;
  if (prot && isAvailable(prot) && realmIndex(prot.realm) >= 1) shield += TRIBULATION.protector;
  shield += Math.min(0.3, s.buildings.array * TRIBULATION.arrayPerLevel);
  if (onPost(s, 'formation').length) shield += TRIBULATION.formationMaster;
  shield += Math.min(4, t.talismans, s.items.talismanCharge ?? 0) * TRIBULATION.talisman;
  shield += sig(d, 'thunderBody') / 100;
  return Math.min(0.85, shield);
}

export function endurance(d: Disciple): number {
  return 60 + TRIBULATION.body[d.realm] + d.constitution * 6 + (isActive(d, 'goldenBell') ? 25 : 0) + (d.traits.includes('brave') ? 5 : 0)
    + (d.traits.includes('calm') ? 15 : 0) + sig(d, 'guard');
}

/** Rough odds for the preparation screen: the share of 400 simulated tribulations survived. */
export function survivalOdds(s: GameState, t: Tribulation): number {
  const d = s.disciples.find((x) => x.id === t.discipleId);
  const next = d ? NEXT_REALM[d.realm] : null;
  if (!d || !next) return 0;
  const shield = tribulationShield(s, t);
  const waves = TRIBULATION.waves[next];
  const dmg = TRIBULATION.waveDamage[next];
  const hp = endurance(d);
  let ok = 0;
  // Deterministic sweep instead of RNG, so the UI doesn't touch the game's seed.
  const N = 400;
  for (let i = 0; i < N; i++) {
    let h = hp;
    for (let w = 0; w < waves; w++) h -= dmg * (0.7 + (((i * 7919 + w * 104729) % 1000) / 1000) * 0.6) * (1 - shield);
    if (h > 0) ok++;
  }
  return ok / N;
}

function prepare(s: GameState, t: Tribulation, d: Disciple): number {
  const before = d.spirit;
  readyFor(s, d, 'trib', false);
  const ward = useOwn(d, 'thunderWardPill') ? 0.15 : 0;
  if (ward) log(s, `${d.name} swallows a Thunder-Warding Pill.`, 'good');
  if (d.spirit < before) log(s, `${d.name} pours their qi into their techniques to meet the lightning (${Math.round(before - d.spirit)} qi).`, 'info');
  const pill = TRIBULATION_PILL[d.realm];
  const own = useOwn(d, pill);
  if (own) {
    s.items[pill] = (s.items[pill] ?? 0) + 1;
    t.usePill = true;
    log(s, `${d.name} swallows the ${ITEMS[pill].label} they carry.`, 'good');
  }
  const shield = tribulationShield(s, t) + ward;
  // The sect's pill, taken without asking those who hoped for it.
  if (t.usePill && !own && pill === 'foundationPill' && (s.items[pill] ?? 0) > 0) passOver(s, d, claimantsFor(s).filter((x) => x !== d));
  if (t.usePill) takeItem(s, TRIBULATION_PILL[d.realm]);
  takeItem(s, 'talismanCharge', Math.min(4, t.talismans, s.items.talismanCharge ?? 0));
  return shield;
}

function strikeDamage(s: GameState, next: RealmId, shield: number): number {
  return Math.round(TRIBULATION.waveDamage[next] * (0.7 + rand(s) * 0.6) * (1 - Math.min(0.9, shield)));
}

/** What a disciple needs before the patriarch can send them to break through. Empty if no realm lies ahead. */
export function breakthroughNeeds(s: GameState, d: Disciple): { text: string; done: boolean }[] {
  const next = NEXT_REALM[d.realm];
  if (!next) return [];
  return [
    { text: d.layer < 9 ? `Reach layer 9 (now ${d.layer})` : `Fill their qi (${Math.floor((Math.min(d.qi, qiFor(d)) / qiFor(d)) * 100)}%)`, done: atPeak(d) },
    { text: d.bottleneck ? 'Break their bottleneck' : 'No bottleneck', done: !d.bottleneck },
    { text: realmIndex(next) >= 3 ? `The patriarch has reached ${REALMS[next].label} and can show the way` : `A cultivation method that reaches ${REALMS[next].label}`, done: nextRealmAllowed(s, d) === next },
    { text: 'At home and not injured', done: isAvailable(d) },
  ];
}

export function breakthroughReady(s: GameState, d: Disciple): boolean {
  const needs = breakthroughNeeds(s, d);
  return needs.length > 0 && needs.every((n) => n.done);
}

/** Mutates s. Opens a live tribulation the player watches strike by strike. */
export function startTribulation(s: GameState): void {
  const t = s.tribulation!;
  const d = s.disciples.find((x) => x.id === t.discipleId);
  const next = d ? NEXT_REALM[d.realm] : null;
  if (!d || !next) { s.tribulation = null; return; }
  // Preparations can wait for months, so the chosen protector may be away or hurt by now.
  if (!s.disciples.some((x) => x.id === t.protectorId && isAvailable(x))) t.protectorId = null;
  const shield = prepare(s, t, d);
  const hp = endurance(d);
  t.live = { struck: 0, waves: TRIBULATION.waves[next], hp, maxHp: hp, shield, boost: 0, block: 0, patriarchUsed: false, last: null, done: null };
  log(s, `Storm clouds gather over the sect. ${d.name}'s tribulation begins: ${t.live.waves} waves of heavenly lightning.`, 'big');
}

/** One strike of lightning. Returns false if there is nothing to strike. Mutates s. */
export function strike(s: GameState): boolean {
  const t = s.tribulation;
  const L = t?.live;
  const d = t && s.disciples.find((x) => x.id === t.discipleId);
  const next = d ? NEXT_REALM[d.realm] : null;
  if (!t || !L || L.done || !d || !next) return false;
  const raw = strikeDamage(s, next, L.shield + L.boost);
  const dmg = Math.round(raw * (1 - Math.min(1, L.block)));
  L.hp -= dmg;
  L.struck++;
  L.last = { dmg, blocked: L.block > 0 };
  L.boost = 0;
  L.block = 0;
  if (L.hp <= 0) {
    log(s, `Strike ${L.struck} hits for ${dmg}. ${d.name} falls.`, 'bad');
    L.done = finish(s, d, next, L.hp, t);
  } else if (L.struck >= L.waves) {
    log(s, `Strike ${L.struck} hits for ${dmg}. ${d.name} endures.`, 'info');
    L.done = finish(s, d, next, L.hp, t);
  } else {
    log(s, `Strike ${L.struck} hits for ${dmg}. ${d.name} endures.`, 'info');
  }
  return true;
}

/** Applies the result. Returns what happened. */
function finish(s: GameState, d: Disciple, next: RealmId, hp: number, t: Tribulation): 'ascended' | 'fallen' | 'died' {
  const guard = hp > 0 && t.protectorId ? s.disciples.find((x) => x.id === t.protectorId && x !== d) : undefined;
  if (guard) {
    bond(s, d, guard, 30);
    remember(s, d, '⚡', `${guard.name} stood under the lightning with me.`);
  }
  if (hp > 0 && t.live?.patriarchUsed) remember(s, d, '⚡', 'The patriarch rose into the storm and took a strike meant for me.', 20);
  if (hp > 0) {
    d.realm = next;
    d.layer = 1;
    d.qi = 0;
    d.mood = Math.min(100, d.mood + 25);
    d.loyalty = Math.min(100, d.loyalty + 10);
    s.renown += TRIBULATION.renown[next];
    progressAmbition(s, d, 'realm');
    insight(s, 'disciple');
    log(s, `${d.name} survives the tribulation and reaches ${REALMS[next].label}! The whole valley saw the lightning. +${TRIBULATION.renown[next]} renown.`, 'big');
    return 'ascended';
  }
  d.qi = Math.floor(d.qi / 2);
  if (hp < -40 && PERMADEATH) {
    s.disciples = s.disciples.filter((x) => x !== d);
    log(s, `${d.name} is reduced to ash by the heavens. The sect mourns.`, 'bad');
    for (const o of s.disciples) o.mood = Math.max(0, o.mood - 10);
    mourn(s, d, 'under heavenly lightning');
    return 'died';
  }
  injure(d, 60);
  d.mood = Math.max(0, d.mood - 20);
  log(s, `${d.name} survives, badly burned, and loses half their qi. They can try again when healed.`, 'bad');
  return 'fallen';
}
