// Moments that need the patriarch: each has options, and a cautious fallback taken if you
// don't answer in time or are away.
import { ALLIANCE, BOTTLENECK, SACK_GRACE, AUCTION_POOL, BOON, DROUGHT, GRUDGE, SACK_RATIO, EVENT_DAYS, RAID_FORCE, HOME_EVENT_CHANCE, HOSTILE, ITEMS, NEXT_REALM, REALMS, TRIBULATION } from './data';
import { chance, pick, rand, randInt } from './rng';
import { capacity, defence, isAvailable, partyPower, power, qiFor } from './rules';
import { receive } from './spoils';
import { canAfford, pay, stonesValue } from './stones';
import { addItem, injure, log, makeDisciple, newId, ruinBuilding, takeItem, throwThunder } from './state';
import { readyFor } from './techniques';
import { fallSect } from './fall';
import { breakBottleneck, tryBreak } from './bottleneck';
import { bond, bondOf, mourn, remember } from './memory';
import { callFallback, callOptions, callText, callTitle, resolveCall } from './calls';
import { claimFallback, claimOptions, claimText, claimTitle, claimantsFor, passOver, resolveClaim, resolveTheft } from './pillclaim';
import type { Disciple, GameState, PendingEvent } from './types';

export interface EventOption {
  label: string;
  /** What to expect from it. */
  hint?: string;
  disabled?: string;
}
interface EventDef {
  title: (s: GameState, e: PendingEvent) => string;
  text: (s: GameState, e: PendingEvent) => string;
  options: (s: GameState, e: PendingEvent) => EventOption[];
  fallback: number | ((s: GameState, e: PendingEvent) => number);
  resolve: (s: GameState, e: PendingEvent, choice: number, offline?: boolean) => void;
}

const fallbackOf = (s: GameState, e: PendingEvent) => {
  const f = EVENTS[e.kind].fallback;
  return typeof f === 'number' ? f : f(s, e);
};
const who = (s: GameState, id?: string) => s.disciples.find((d) => d.id === id);
const rival = (s: GameState, id?: string) => s.rivals.find((r) => r.id === id);
const demand = (s: GameState, e: PendingEvent) => Math.max(30, Math.round((rival(s, e.ref)?.strength ?? 0) * 0.15 + stonesValue(s) * 0.05));
const ransom = (s: GameState, e: PendingEvent) => Math.round(80 + power(s, who(s, e.a) ?? s.disciples[0]) * 1.5);
function rescuers(s: GameState, e: PendingEvent) {
  const members = s.disciples.filter((d) => isAvailable(d) && d.id !== e.a).sort((a, b) => power(s, b) - power(s, a)).slice(0, 4);
  return { members, power: partyPower(s, members) };
}
const quakeCost = (s: GameState) => 40 + 20 * Object.values(s.buildings).reduce((a, b) => a + b, 0);
const tribute = (s: GameState) => Math.max(60, Math.floor(stonesValue(s) * 0.15));

export const EVENTS: Record<string, EventDef> = {
  call: { title: callTitle, text: callText, options: callOptions, fallback: callFallback, resolve: resolveCall },
  pillClaim: { title: claimTitle, text: claimText, options: claimOptions, fallback: claimFallback, resolve: resolveClaim },
  theft: {
    title: (s, e) => `${who(s, e.a)?.name ?? 'Someone'} is caught at ${who(s, e.b)?.name ?? 'another disciple'}'s chest`,
    text: (s, e) => `The Foundation Pill was already in ${who(s, e.a)?.name ?? 'the thief'}'s sleeve. The whole sect waits to see what you do.`,
    options: () => [
      { label: 'Cast them out', hint: 'They are gone for good; their friends will blame you' },
      { label: 'Ten lashes, and all their contribution', hint: 'Fair in most eyes; they resent it' },
      { label: 'Forgive them', hint: 'You may win their loyalty for life, and lose some of the victim\'s' },
    ],
    fallback: 1,
    resolve: resolveTheft,
  },
  apprentice: {
    title: (s, e) => `${who(s, e.a)?.name ?? 'An elder'} wants to take a student`,
    text: (s, e) => {
      const m = who(s, e.a), d = who(s, e.b);
      return m && d ? `${m.name} has been watching ${d.name} and asks to teach them as a personal student. ${d.name} would cultivate 20% faster while their master is at home. But if a master dies, a student may break, or be broken by it.` : 'The moment has passed.';
    },
    options: () => [{ label: 'Bless them', hint: 'A bond for life' }, { label: 'Not now', hint: 'Both are a little disappointed' }],
    fallback: 0,
    resolve(s, e, c) {
      const m = who(s, e.a), d = who(s, e.b);
      if (!m || !d || d.masterId) return;
      if (c === 1) {
        for (const x of [m, d]) x.mood = Math.max(0, x.mood - 6);
        log(s, `You tell ${m.name} that ${d.name} is not ready for a master.`, 'info');
        return;
      }
      d.masterId = m.id;
      bond(s, m, d, 40);
      remember(s, d, '🍵', `I served tea to ${m.name} and became their student.`, 5);
      remember(s, m, '🍵', `I took ${d.name} as my student.`, 5);
      log(s, `${d.name} kneels and serves tea. ${m.name} accepts them as a student.`, 'big');
    },
  },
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
        remember(s, d, '🚫', 'I asked the patriarch for a boon and was refused.', -5);
        log(s, `You refuse ${d.name}'s request. They keep their points, but they are hurt.`, 'info');
        return;
      }
      if (d.contribution < BOON.cost) return;
      d.contribution -= BOON.cost;
      if (c === 1 || e.ref === 'guidance') remember(s, d, '🪷', 'The patriarch guided my cultivation in person.', 6);
      d.mood = Math.min(100, d.mood + 8);
      d.loyalty = Math.min(100, d.loyalty + 4);
      if (c === 0 && e.ref !== 'guidance' && takeItem(s, e.ref!)) {
        remember(s, d, '🎁', `The patriarch granted me the ${ITEMS[e.ref!].label}.`, 6);
        receive(s, d, e.ref!);
        log(s, `You grant ${d.name} the ${ITEMS[e.ref!].label} for ${BOON.cost} contribution.`, 'good');
        if (e.ref === 'foundationPill') passOver(s, d, claimantsFor(s).filter((x) => x !== d));
        return;
      }
      if (d.bottleneck) {
        breakBottleneck(s, d, "under the patriarch's personal guidance");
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
      return `About ${Math.round((r?.strength ?? 0) * RAID_FORCE)} strong. Your defence at home: ${Math.round(defence(s))}. They will turn back for ${tribute(s)} stones.`;
    },
    options: (s) => [
      { label: 'Man the walls and fight' },
      { label: `Pay tribute (${tribute(s)})`, disabled: canAfford(s, tribute(s)) ? undefined : 'Not enough stones' },
    ],
    fallback: 0,
    resolve(s, e, c, offline) {
      const r = rival(s, e.ref);
      if (!r) return;
      if (c === 1) {
        pay(s, tribute(s));
        s.renown = Math.max(0, s.renown - 5);
        log(s, `You pay ${r.name} to turn back.`, 'bad');
        return;
      }
      const attack = r.strength * RAID_FORCE * (0.8 + rand(s) * 0.4);
      for (const d of s.disciples.filter(isAvailable)) {
        readyFor(s, d, 'raid');
      }
      const def = (defence(s) + throwThunder(s)) * (0.8 + rand(s) * 0.4);
      if (def >= attack) {
        s.renown += 12;
        r.strength *= 0.95;
        r.grudge = Math.min(100, (r.grudge ?? 0) + GRUDGE.raidRepelled);
        log(s, `${r.name}'s raid breaks against your walls. +12 renown.`, 'good');
        for (const d of s.disciples.filter(isAvailable)) tryBreak(s, d, BOTTLENECK.battle, 'in the heat of defending the sect');
        return;
      }
      const lost = Math.floor(stonesValue(s) * 0.3);
      pay(s, lost);
      r.strength += lost / 20;
      const herbs = Math.floor((s.items.herb ?? 0) * 0.4);
      s.items.herb = (s.items.herb ?? 0) - herbs;
      // They take a treasure from the vault if there is one.
      const vault = Object.keys(s.items).filter((id) => (s.items[id] ?? 0) > 0 && ['treasure', 'artifact', 'method', 'skill'].includes(ITEMS[id]?.kind) && id !== 'basicBreath');
      const taken = vault.length ? pick(s, vault) : null;
      if (taken) takeItem(s, taken);
      if (def < attack * SACK_RATIO && !offline && s.day > SACK_GRACE) {
        fallSect(s, 'raid', r.id);
        return;
      }
      const ruined = ruinBuilding(s);
      const home = s.disciples.filter(isAvailable);
      const hurt: string[] = [];
      const dead: Disciple[] = [];
      for (const d of home) {
        if (!chance(s, 0.3)) continue;
        if (!offline && chance(s, 0.15)) {
          s.disciples = s.disciples.filter((x) => x !== d);
          dead.push(d);
        } else {
          injure(d, randInt(s, 8, 25));
          hurt.push(d.name);
        }
      }
      for (const o of s.disciples) o.mood = Math.max(0, o.mood - 8 - dead.length * 5);
      log(s, `${r.name} breaks in and loots ${lost} stones and ${herbs} herbs${taken ? `, and carries off the ${ITEMS[taken].label}` : ''}.${ruined ? ` The ${ruined} is wrecked.` : ''}${hurt.length ? ` Wounded: ${hurt.join(', ')}.` : ''}${dead.length ? ` Killed: ${dead.map((d) => d.name).join(', ')}.` : ''}`, 'bad');
      for (const d of dead) mourn(s, d, `defending the sect against the ${r.name}`);
    },
  },
  alliance: {
    title: (s, e) => `${rival(s, e.ref)?.patriarch ?? 'A patriarch'} proposes an alliance`,
    text: (s, e) => {
      const r = rival(s, e.ref);
      return r ? `The ${r.name} would send about ${Math.round(r.strength * ALLIANCE.help)} strength to defend you against raids and beast tides. In return they will sometimes call on you for help, and refusing them breaks trust.` : '';
    },
    options: () => [{ label: 'Swear the alliance' }, { label: 'Decline politely' }],
    fallback: 1,
    resolve(s, e, c) {
      const r = rival(s, e.ref);
      if (!r) return;
      if (c === 0) {
        r.ally = true;
        log(s, `You swear an alliance with ${r.patriarch ?? r.name} of the ${r.name}.`, 'big');
      } else r.relation -= 5;
    },
  },
  tributeDemand: {
    title: (s, e) => `${rival(s, e.ref)?.patriarch ?? 'A patriarch'} demands tribute`,
    text: (s, e) => {
      const r = rival(s, e.ref);
      return r ? `"Your little sect sits in our shadow." The ${r.name} (strength ${Math.round(r.strength)}, your defence ${Math.round(defence(s))}) demands ${demand(s, e)} stones a month for six months. Refuse, and they will march on you.` : '';
    },
    options: (s, e) => [{ label: `Pay ${demand(s, e)} a month for 6 months` }, { label: 'Refuse and prepare for war' }],
    fallback: 0,
    resolve(s, e, c, offline) {
      const r = rival(s, e.ref);
      if (!r) return;
      if (c === 0) {
        s.tribute = { rival: r.id, months: 6, amount: demand(s, e) };
        r.relation = Math.min(100, r.relation + 10);
        s.renown = Math.max(0, s.renown - 10);
        log(s, `You bow to the ${r.name} and agree to pay tribute. Renown falls.`, 'bad');
        return;
      }
      r.relation = Math.min(r.relation - 40, HOSTILE);
      r.grudge = Math.min(100, (r.grudge ?? 0) + GRUDGE.refused);
      s.renown += 10;
      log(s, `You refuse ${r.patriarch ?? r.name}. The valley admires your nerve, but the ${r.name} gathers for war.`, 'big');
      pushEvent(s, { kind: 'raid', ref: r.id }, !!offline, 10);
    },
  },
  captured: {
    title: (s, e) => `${rival(s, e.ref)?.name ?? 'A rival sect'} captures ${who(s, e.a)?.name ?? 'a disciple'}`,
    text: (s, e) => {
      const r = rival(s, e.ref);
      const d = who(s, e.a);
      if (!r || !d) return 'It is over.';
      return `${d.name} was taken while hunting. ${r.patriarch ?? 'Their patriarch'} asks ${ransom(s, e)} stones. Or you can storm their outpost with your strongest (your best four: ${Math.round(rescuers(s, e).power)}, their guards: about ${Math.round(r.strength * 0.5)}).`;
    },
    options: (s, e) => [
      { label: `Pay the ransom (${ransom(s, e)})`, disabled: canAfford(s, ransom(s, e)) ? undefined : 'Not enough stones' },
      { label: 'Storm the outpost' },
      { label: 'Abandon them' },
    ],
    fallback: 0,
    resolve(s, e, c, offline) {
      const r = rival(s, e.ref);
      const d = who(s, e.a);
      if (!d) return;
      d.partyId = null;
      if (!r) return;
      if (c === 0 && pay(s, ransom(s, e))) {
        log(s, `You pay the ${r.name} and ${d.name} comes home, humbled.`, 'info');
        d.mood = Math.max(0, d.mood - 10);
        remember(s, d, '⛓️', `The ${r.name} held me captive, and the patriarch paid for my life.`, 12);
        return;
      }
      if (offline) {
        injure(d, 15);
        log(s, `${d.name} escapes from the ${r.name} and limps home.`, 'info');
        return;
      }
      if (c === 1) {
        const team = rescuers(s, e);
        team.members.forEach((m) => readyFor(s, m, 'fight'));
        if (partyPower(s, team.members) * (0.8 + rand(s) * 0.4) >= r.strength * 0.5) {
          s.renown += 15;
          r.strength *= 0.95;
          r.grudge = Math.min(100, (r.grudge ?? 0) + GRUDGE.raidRepelled);
          d.loyalty = Math.min(100, d.loyalty + 20);
          remember(s, d, '⛓️', `${team.members.map((m) => m.name).join(', ')} stormed a ${r.name} outpost to free me.`, 20);
          for (const m of team.members) bond(s, m, d, 35);
          log(s, `${team.members.map((m) => m.name).join(', ')} storm the ${r.name} outpost and free ${d.name}! +15 renown.`, 'big');
        } else {
          for (const m of team.members) injure(m, randInt(s, 10, 25));
          if (!offline) {
            s.disciples = s.disciples.filter((x) => x !== d);
            log(s, `The rescue fails. ${d.name} is killed in the fighting and the rescuers limp home.`, 'bad');
            mourn(s, d, `during our failed rescue`);
          } else log(s, `The rescue fails, but ${d.name} escapes in the confusion, badly hurt.`, 'bad');
        }
        return;
      }
      s.disciples = s.disciples.filter((x) => x !== d);
      for (const o of s.disciples) {
        o.mood = Math.max(0, o.mood - 10);
        remember(s, o, '⛓️', `The patriarch abandoned ${d.name} to the ${r.name}.`, bondOf(o, d) >= 40 || o.masterId === d.id || d.masterId === o.id ? -25 : -7);
      }
      mourn(s, d, `in the hands of the ${r.name}`);
      log(s, `You leave ${d.name} to the ${r.name}. The disciples will remember this.`, 'bad');
    },
  },
  refugee: {
    title: (s, e) => `A wounded ${rival(s, e.ref)?.name ?? 'rival'} disciple begs for shelter`,
    text: (s, e) => {
      const r = rival(s, e.ref);
      return r ? `A gifted young cultivator has fled the ${r.name} after crossing ${r.patriarch ?? 'their patriarch'}. Taking them in gives you a talented disciple, but ${r.patriarch ?? 'their patriarch'} will not forget it.` : '';
    },
    options: (s) => [
      { label: 'Take them in', disabled: s.disciples.length >= capacity(s) ? 'No room in the dormitories' : undefined },
      { label: 'Send them back' },
      { label: 'Turn them away' },
    ],
    fallback: 2,
    resolve(s, e, c) {
      const r = rival(s, e.ref);
      if (!r) return;
      if (c === 0 && s.disciples.length < capacity(s)) {
        const d = makeDisciple(s);
        d.root = d.root === 'heavenly' ? 'heavenly' : 'good';
        d.layer = Math.min(9, d.layer + 3);
        d.loyalty = 85;
        s.disciples.push(d);
        r.grudge = Math.min(100, (r.grudge ?? 0) + GRUDGE.refuge);
        r.relation -= 15;
        log(s, `${d.name} joins your sect, grateful for their life. The ${r.name} is enraged.`, 'big');
      } else if (c === 1) {
        r.relation = Math.min(100, r.relation + 15);
        for (const d of s.disciples) if (d.traits.includes('kind')) d.mood = Math.max(0, d.mood - 8);
        log(s, `You send the runaway back to the ${r.name}. They are pleased; your kinder disciples are not.`, 'info');
      } else log(s, 'You turn the runaway away from the gate.', 'info');
    },
  },
  allyCall: {
    title: (s, e) => `${rival(s, e.ref)?.name ?? 'Your ally'} calls on the alliance`,
    text: (s, e) => {
      const r = rival(s, e.ref);
      return r ? `A demon horde besieges the ${r.name}. ${r.patriarch ?? 'Their patriarch'} asks for your two strongest for 12 days. Refusing will break their trust.` : '';
    },
    options: (s) => [
      { label: 'Send two disciples', disabled: s.disciples.filter(isAvailable).length >= 2 ? undefined : 'Nobody to send' },
      { label: 'Refuse' },
    ],
    fallback: 0,
    resolve(s, e, c) {
      const r = rival(s, e.ref);
      if (!r) return;
      const two = s.disciples.filter(isAvailable).sort((a, b) => power(s, b) - power(s, a)).slice(0, 2);
      if (c === 0 && two.length) {
        const p = { id: newId(s, 'p'), target: 'ally', kind: 'job' as const, memberIds: two.map((d) => d.id), daysLeft: 12, totalDays: 12, title: `the defence of the ${r.name}`, danger: Math.round(r.strength * 0.3), reward: 80 };
        s.parties.push(p);
        for (const d of two) d.partyId = p.id;
        r.relation = Math.min(100, r.relation + 15);
        log(s, `${two.map((d) => d.name).join(' and ')} ride to help the ${r.name}.`, 'info');
        return;
      }
      r.relation -= 25;
      r.grudge = Math.min(100, (r.grudge ?? 0) + 10);
      log(s, `You refuse the ${r.name}'s call. Trust between the sects frays.`, 'bad');
    },
  },
  wander: {
    title: (s, e) => `${who(s, e.a)?.name ?? 'A disciple'} asks to wander in search of enlightenment`,
    text: (s, e) => {
      const d = who(s, e.a);
      return d ? `${d.name}'s cultivation has been stuck since ${Math.max(0, s.day - (d.bottleneck?.since ?? s.day))} days ago. They want to leave the sect for 30 days, alone, to seek insight in the wilds. The road is dangerous, but a hard journey often breaks a bottleneck.` : 'They are gone.';
    },
    options: (s, e) => [{ label: 'Let them go (30 days)', disabled: who(s, e.a) && isAvailable(who(s, e.a)!) ? undefined : 'They are not at home' }, { label: 'Keep them home' }],
    fallback: 1,
    resolve(s, e, c) {
      const d = who(s, e.a);
      if (!d) return;
      if (c === 1 || !isAvailable(d)) {
        d.thought = 'The patriarch wants me here. I will keep meditating.';
        return;
      }
      const p = { id: newId(s, 'p'), target: 'wander', kind: 'job' as const, memberIds: [d.id], daysLeft: 30, totalDays: 30, title: 'a journey of enlightenment', danger: Math.round(power(s, d) * 0.9), reward: 0 };
      s.parties.push(p);
      d.partyId = p.id;
      log(s, `${d.name} sets out alone in search of enlightenment.`, 'info');
    },
  },
  fallen: {
    title: () => 'The sect has fallen',
    text: (_s, e) => `${e.b ?? ''} The sect is not finished while you live. Set new orders, recruit, and rebuild.`,
    options: () => [{ label: 'Rebuild from the ashes' }],
    fallback: 0,
    resolve(s) {
      log(s, 'The patriarch gathers the survivors. The rebuilding begins.', 'info');
    },
  },
  quake: {
    title: () => 'The earth shakes under the sect',
    text: (s) => `Cracks run through the halls. Repair crews can shore up the buildings for ${quakeCost(s)} stones; otherwise one of them will collapse.${s.buildings.wall >= 2 ? ' Your wall has taken the worst of it.' : ''}`,
    options: (s) => [
      { label: `Pay the crews (${quakeCost(s)})`, disabled: canAfford(s, quakeCost(s)) ? undefined : 'Not enough stones' },
      { label: 'Let it fall' },
    ],
    fallback: 1,
    resolve(s, _e, c) {
      if (c === 0 && pay(s, quakeCost(s))) {
        log(s, 'Repair crews shore up the halls. Nothing is lost.', 'info');
        return;
      }
      const b = ruinBuilding(s);
      log(s, b ? `The earthquake brings down part of the ${b}.` : 'The earthquake passes.', 'bad');
    },
  },
  fire: {
    title: () => 'Fire in the storehouse!',
    text: (s) => `Flames spread through the herb and pill stores. ${(s.items.talismanCharge ?? 0) >= 3 ? 'Three water talismans would put it out.' : 'You have too few talismans to douse it (3 needed).'} Otherwise half the herbs and pills burn.`,
    options: (s) => [
      { label: 'Use 3 talismans', disabled: (s.items.talismanCharge ?? 0) >= 3 ? undefined : 'Not enough talismans' },
      { label: 'Let it burn out' },
    ],
    fallback: 1,
    resolve(s, _e, c) {
      if (c === 0 && takeItem(s, 'talismanCharge', 3)) {
        log(s, 'Water talismans drown the fire. The stores are saved.', 'good');
        return;
      }
      const lost: string[] = [];
      for (const id of Object.keys(s.items)) {
        if (ITEMS[id]?.kind !== 'pill' && id !== 'herb' && id !== 'rareHerb') continue;
        const n = Math.ceil((s.items[id] ?? 0) / 2);
        if (n > 0) {
          takeItem(s, id, n);
          lost.push(`${n} ${ITEMS[id].label}`);
        }
      }
      log(s, `The storehouse fire burns ${lost.join(', ') || 'little of value'}.`, 'bad');
    },
  },
  drought: {
    title: () => 'The spirit vein under the sect runs dry',
    text: () => `Qi thins across the mountain: everyone cultivates ${Math.round((1 - DROUGHT.qi) * 100)}% slower for ${DROUGHT.days} days. A formation ritual costing ${DROUGHT.ritual} stones could coax the vein back.`,
    options: (s) => [
      { label: `Hold the ritual (${DROUGHT.ritual})`, disabled: canAfford(s, DROUGHT.ritual) ? undefined : 'Not enough stones' },
      { label: 'Endure it' },
    ],
    fallback: 1,
    resolve(s, _e, c) {
      if (c === 0 && pay(s, DROUGHT.ritual)) {
        log(s, 'The ritual draws the spirit vein back. Qi flows again.', 'good');
        return;
      }
      s.drought = s.day + DROUGHT.days;
      log(s, `A qi drought settles on the sect for ${DROUGHT.days} days.`, 'bad');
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
      const [won, lost] = c === 0 ? [a, b] : [b, a];
      if (c !== 2) {
        remember(s, won, '⚖️', `The patriarch took my side against ${lost.name}.`, 5);
        remember(s, lost, '💢', `The patriarch took ${won.name}'s side against me.`, -7);
      }
      bond(s, a, b, c === 2 ? 5 : -20);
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
    EVENTS[ev.kind].resolve(s, ev, fallbackOf(s, ev), true);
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
    EVENTS[e.kind].resolve(s, e, fallbackOf(s, e), offline);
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
      // Quarrels start between those who already dislike each other.
      const b = home.filter((d) => d !== a).sort((x, y) => bondOf(a, x) - bondOf(a, y))[0];
      pushEvent(s, { kind: 'quarrel', a: a.id, b: b.id }, offline);
    });
  }
  const open = s.rivals.filter((r) => r.relation > HOSTILE);
  if (open.length) opts.push(() => pushEvent(s, { kind: 'envoy', ref: pick(s, open).id }, offline));
  pick(s, opts)();
}
