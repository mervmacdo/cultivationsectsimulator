// Expeditions that call home. Once or twice a trip a message talisman reaches the patriarch and the
// party waits for an answer. Every choice changes the danger, the finds, or what they remember.
// With no answer (or nobody watching) they follow the standing order they left with.
import { CALLS, EXPLORE_SITES, GRUDGE, ITEMS, PARTY_ORDERS, SECRET_REALMS } from './data';
import { breakBottleneck } from './bottleneck';
import { bond, bondOf, remember } from './memory';
import { chance, pick, rand } from './rng';
import { partyPower, power } from './rules';
import { gain } from './stones';
import { injure, log, takeItem } from './state';
import { pushEvent, type EventOption } from './events';
import type { Disciple, Element, GameState, Party, PartyOrder, PendingEvent } from './types';

/** What a scenario works with: the party, its strongest, and whoever the scene is about. */
interface Scene {
  s: GameState;
  p: Party;
  members: Disciple[];
  lead: Disciple;
  /** The disciple the scene is about, and a second one for quarrels. */
  a: Disciple;
  b?: Disciple;
  rival?: GameState['rivals'][number];
}
interface CallOption {
  label: string;
  /** What to expect, shown on the button. */
  hint: string;
  /** Standing orders that would choose this without asking. */
  fits: PartyOrder[];
  /** The daring option: bold disciples may do it whatever you say. */
  bold?: boolean;
  disabled?: (x: Scene) => string | undefined;
  /** A fight worth showing: who they face. */
  fight?: 'beast' | 'pack' | 'rival';
  /** Applies it and returns the line of the story. */
  run: (x: Scene) => string;
}
interface CallDef {
  title: (x: Scene) => string;
  text: (x: Scene) => string;
  /** Who the scene is about, or null if it can't happen to this party. */
  cast: (s: GameState, p: Party, members: Disciple[]) => { a: Disciple; b?: Disciple; ref?: string } | null;
  options: CallOption[];
}

const JOB_FINDS = ['rareHerb', 'demonCore', 'spiritMushroom', 'wolfFang', 'ore'];
const given = (d: Disciple) => d.name.split(' ')[1] ?? d.name;
const site = (p: Party) => (p.kind === 'realm' ? SECRET_REALMS[p.target] : p.kind === 'explore' ? p.site ?? EXPLORE_SITES[p.target] : undefined);
export const partyLabel = (p: Party): string => site(p)?.label ?? p.title ?? 'the road';
/** "in the Drowned Shrine", or for a job, which has a sentence for a name, "on the road". */
export const where = (p: Party): string => (site(p) ? `in the ${site(p)!.label}` : 'on a job');
const element = (p: Party): Element | undefined => site(p)?.element;
const danger = (p: Party, k: number) => (p.dangerMult = (p.dangerMult ?? 1) * k);
/** Something found on the way. They carry it home, and lose it if the trip ends in disaster. */
function find(x: Scene): string {
  const loot = site(x.p)?.loot.items.filter((i) => ITEMS[i].kind !== 'treasure') ?? JOB_FINDS;
  const id = pick(x.s, loot);
  x.p.finds = [...(x.p.finds ?? []), id];
  return ITEMS[id].label;
}
const delay = (p: Party, days: number) => {
  p.daysLeft += days;
  p.totalDays += days;
};
/** Everyone in the party remembers how the patriarch answered. */
const recall = (x: Scene, icon: string, text: string, regard: number, who = x.members) => who.forEach((d) => remember(x.s, d, icon, text, regard));

const anyone = (s: GameState, _p: Party, m: Disciple[]) => ({ a: pick(s, m) });

const SCENES: Record<string, CallDef> = {
  sealedCave: {
    title: (x) => `${given(x.a)} has found a sealed cave`,
    text: (x) => `"There is a door here no map shows, and old qi behind it. But a ${x.rival!.name} party is an hour behind us."`,
    cast: (s, p, m) => (p.kind === 'job' ? null : { a: pick(s, m), ref: pick(s, s.rivals.filter((r) => !r.ally).length ? s.rivals.filter((r) => !r.ally) : s.rivals).id }),
    options: [
      { label: 'Break the seal now', hint: 'One more treasure, but the trip gets more dangerous', fits: ['treasure'], bold: true, run: (x) => { danger(x.p, 1.25); return `${x.a.name} broke the seal of a hidden cave and carried out ${find(x)}, with the ${x.rival!.name} on their heels.`; } },
      { label: 'Ambush their party first', hint: 'A fight: win their loot and a grudge, or get hurt', fits: [], bold: true, fight: 'rival', run: (x) => {
        const r = x.rival!;
        r.relation = Math.max(-100, r.relation - 10);
        r.grudge = Math.min(100, (r.grudge ?? 0) + GRUDGE.realm);
        if (partyPower(x.s, x.members, element(x.p)) * (0.8 + rand(x.s) * 0.4) >= r.strength * CALLS.rivalParty) {
          x.s.renown += 5;
          return `${x.lead.name} led an ambush on the ${r.name} party and took ${find(x)} from them.`;
        }
        hurt(x, x.lead, 12);
        return `The ambush on the ${r.name} party went wrong, and ${x.lead.name} was cut down saving the others.`;
      } },
      { label: 'Leave it and move on', hint: 'No extra risk, no extra find', fits: ['safe', 'together'], run: (x) => { x.a.mood = Math.max(0, x.a.mood - 5); return `They left a sealed cave untouched, and ${x.a.name} kept looking back.`; } },
    ],
  },
  wounded: {
    title: (x) => `${given(x.a)} is badly hurt`,
    text: (x) => `"The ground gave way under ${given(x.a)}. ${given(x.a)} says it is nothing, but there is a lot of blood. We can't stay here long."`,
    cast: (s, _p, m) => (m.length < 2 ? null : { a: pick(s, m) }),
    options: [
      { label: 'Carry them with you', hint: 'Slower and more dangerous; nobody forgets it', fits: ['together'], run: (x) => {
        danger(x.p, 1.12);
        delay(x.p, 1);
        hurt(x, x.a, 8);
        for (const m of x.members) if (m !== x.a) bond(x.s, m, x.a, 25);
        remember(x.s, x.a, '🫂', `I was hurt ${where(x.p)}, and the patriarch told them to carry me.`, 12);
        return `They carried the wounded ${x.a.name} on their backs.`;
      } },
      { label: 'Send them home alone', hint: 'They recover safely; the party goes on weaker', fits: ['safe'], run: (x) => {
        hurt(x, x.a, 12);
        x.a.partyId = null;
        x.p.memberIds = x.p.memberIds.filter((id) => id !== x.a.id);
        remember(x.s, x.a, '🩹', `The patriarch called me home when I was hurt ${where(x.p)}.`, 4);
        return `${x.a.name} was sent home wounded, and the others went on without them.`;
      } },
      { label: 'They must keep up', hint: 'No delay, but they suffer and will remember', fits: ['treasure'], bold: true, run: (x) => {
        hurt(x, x.a, 25);
        remember(x.s, x.a, '🩸', `I was bleeding ${where(x.p)}, and the patriarch ordered me to keep up.`, -14);
        return `${x.a.name} was told to keep up, and did, leaving blood on every stone.`;
      } },
      { label: 'Send a Healing Pill by talisman', hint: 'Uses 1 Healing Pill from the stores', fits: [], disabled: (x) => ((x.s.items.healPill ?? 0) > 0 ? undefined : 'No Healing Pills'), run: (x) => {
        takeItem(x.s, 'healPill');
        remember(x.s, x.a, '💊', `The patriarch burned a talisman just to send me a pill ${where(x.p)}.`, 10);
        return `A Healing Pill from the patriarch reached ${x.a.name} on a burning talisman, and they were back on their feet by dawn.`;
      } },
    ],
  },
  stranger: {
    title: (x) => `A dying ${x.rival!.name} disciple on the road`,
    text: (x) => `"One of theirs, alone, with a belly wound. ${given(x.a)} wants to help. What are your orders?"`,
    cast: (s, _p, m) => ({ a: m.find((d) => d.traits.includes('kind')) ?? pick(s, m), ref: pick(s, s.rivals).id }),
    options: [
      { label: 'Heal them', hint: 'Costs a day; their sect will hear of it', fits: ['together'], run: (x) => {
        delay(x.p, 1);
        x.rival!.relation = Math.min(100, x.rival!.relation + 12);
        x.rival!.grudge = Math.max(0, (x.rival!.grudge ?? 0) - 10);
        remember(x.s, x.a, '🌿', `The patriarch let us save an enemy's life ${where(x.p)}.`, x.a.traits.includes('kind') ? 10 : 3);
        return `${x.a.name} saved the life of a ${x.rival!.name} disciple. Word reached ${x.rival!.patriarch ?? 'their patriarch'}.`;
      } },
      { label: 'Make them talk, then leave', hint: 'Safer path ahead; their sect will resent it', fits: ['treasure'], bold: true, run: (x) => {
        danger(x.p, 0.82);
        x.rival!.grudge = Math.min(100, (x.rival!.grudge ?? 0) + 12);
        if (x.a.traits.includes('kind')) remember(x.s, x.a, '😔', `We left a dying stranger by the road ${where(x.p)}, on the patriarch's order.`, -10);
        return `They got the safe path out of a dying ${x.rival!.name} disciple and left them where they lay.`;
      } },
      { label: 'Pass by', hint: 'Nothing gained, nothing lost', fits: ['safe'], run: () => 'They passed a dying stranger on the road and did not stop.' },
    ],
  },
  beastNest: {
    title: () => 'A demon beast guards something',
    text: (x) => `"It sleeps coiled around a glowing plant. ${given(x.a)} swears they can reach it without a sound."`,
    cast: (_s, _p, m) => ({ a: [...m].sort((p, q) => q.luck - p.luck)[0] }),
    options: [
      { label: 'Kill the beast', hint: 'A core and a find, but a hard fight', fits: ['treasure'], bold: true, fight: 'beast', run: (x) => { danger(x.p, 1.2); x.p.finds = [...(x.p.finds ?? []), 'demonCore']; return `They fought the beast in its nest and came away with a demon core and ${find(x)}.`; } },
      { label: 'Let them try to steal it', hint: 'Depends on their luck', fits: [], run: (x) => {
        if (chance(x.s, 0.3 + x.a.luck * 0.05)) {
          remember(x.s, x.a, '🍀', `The patriarch trusted me, and I stole from a sleeping demon ${where(x.p)}.`, 6);
          return `${x.a.name} crept past the sleeping beast and stole ${find(x)} from between its claws.`;
        }
        hurt(x, x.a, 14);
        return `The beast woke with ${x.a.name}'s hand on the prize. They all ran, and ${x.a.name} paid for it.`;
      } },
      { label: 'Go around', hint: 'A day longer and a little safer', fits: ['safe', 'together'], run: (x) => { delay(x.p, 1); danger(x.p, 0.92); return 'They took the long way around a sleeping demon beast.'; } },
    ],
  },
  quarrel: {
    title: (x) => `${given(x.a)} and ${given(x.b!)} refuse to go on together`,
    text: (x) => `"They have been at each other since we left. ${given(x.a)} wants to push on tonight, ${given(x.b!)} wants to make camp. Someone has to lead."`,
    cast: (_s, _p, m) => {
      let worst: [Disciple, Disciple] | null = null;
      m.forEach((a, i) => m.slice(i + 1).forEach((b) => { if (!worst || bondOf(a, b) < bondOf(...worst)) worst = [a, b]; }));
      return worst && bondOf(...(worst as [Disciple, Disciple])) < 20 ? { a: worst[0], b: worst[1] } : null;
    },
    options: [
      { label: 'The first one leads: push on', hint: 'A day faster, a little more danger; the other resents it', fits: ['treasure'], bold: true, run: (x) => { x.p.daysLeft = Math.max(1, x.p.daysLeft - 1); danger(x.p, 1.08); return side(x, x.a, x.b!); } },
      { label: 'The second one leads: make camp', hint: 'A day longer, safer; the other resents it', fits: ['safe'], run: (x) => { delay(x.p, 1); danger(x.p, 0.9); return side(x, x.b!, x.a); } },
      { label: 'Tell them they come home together or not at all', hint: 'They may make peace, or hate each other more', fits: ['together'], run: (x) => {
        if (chance(x.s, 0.6)) { bond(x.s, x.a, x.b!, 30); return `By the fire, ${x.a.name} and ${x.b!.name} finally talked it out.`; }
        bond(x.s, x.a, x.b!, -15);
        return `${x.a.name} and ${x.b!.name} walked the rest of the way without a word.`;
      } },
    ],
  },
  swordMarks: {
    title: () => 'A wall of ancient sword marks',
    text: (x) => `"The cuts are a thousand years old and still hum. ${given(x.a)} has not blinked for an hour. If we let them, we lose time."`,
    cast: (_s, _p, m) => ({ a: m.find((d) => d.bottleneck) ?? [...m].sort((p, q) => q.comprehension - p.comprehension)[0] }),
    options: [
      { label: 'Give them two days with it', hint: 'Insight for one: breaks a bottleneck or teaches the sword', fits: ['together'], run: (x) => {
        delay(x.p, 2);
        remember(x.s, x.a, '🗡️', `The patriarch gave me two days before the sword wall ${where(x.p)}.`, 8);
        if (x.a.bottleneck) breakBottleneck(x.s, x.a, 'before a wall of ancient sword marks');
        else x.a.mastery = Math.min(50, x.a.mastery + 6);
        return `${x.a.name} sat two days before a wall of sword marks and stood up a different cultivator.`;
      } },
      { label: 'Everyone copies what they can', hint: 'A day longer, a little martial skill for all', fits: ['treasure'], run: (x) => { delay(x.p, 1); for (const m of x.members) m.mastery = Math.min(50, m.mastery + 2); return 'They copied the sword marks by torchlight, each as well as they could.'; } },
      { label: 'Keep moving', hint: 'No delay', fits: ['safe'], run: (x) => { x.a.mood = Math.max(0, x.a.mood - 8); return `${x.a.name} was pulled away from a wall of ancient sword marks.`; } },
    ],
  },
  village: {
    title: () => 'A village begs for help',
    text: () => '"Demons come down on them every night. They have nothing to pay us with. It is not why we came."',
    cast: anyone,
    options: [
      { label: 'Defend the village', hint: 'More danger, +12 renown, and pride in the sect', fits: ['together'], fight: 'pack', run: (x) => { danger(x.p, 1.15); x.s.renown += 12; recall(x, '🏮', `We stood between the demons and a village ${where(x.p)}. The patriarch chose that.`, 6); return 'They held a village gate through the night. The people there now burn incense for the sect.'; } },
      { label: 'Only if they pay', hint: '+40 stones, −4 renown', fits: ['treasure'], bold: true, run: (x) => { gain(x.s, 'low', 40); x.s.renown = Math.max(0, x.s.renown - 4); return 'They took a village\'s last 40 stones before drawing a sword.'; } },
      { label: 'Stay on the mission', hint: 'No risk; kind disciples will not forget', fits: ['safe'], run: (x) => { recall(x, '😔', `We heard a village burn behind us ${where(x.p)}.`, -10, x.members.filter((d) => d.traits.includes('kind'))); return 'They walked on. The sky behind them was red that night.'; } },
    ],
  },
  omen: {
    title: () => 'The party has a bad feeling',
    text: (x) => {
      const r = odds(x.s, x.p, x.members);
      return `"${r < 0.7 ? 'This is far beyond us. We have found the bones of a stronger party than ours.' : r < 1.1 ? 'It could go either way. Every shadow here is watching us.' : 'We think we can manage, but something out here is hunting.'} Do we go on?"`;
    },
    cast: (_s, _p, m) => ({ a: [...m].sort((p, q) => q.layer - p.layer)[0] }),
    options: [
      { label: 'Go on', hint: 'Everything stays as it is', fits: ['treasure'], bold: true, run: () => 'They were warned by every sign there is, and went on.' },
      { label: 'Turn back now', hint: 'Home within 2 days, alive, with little to show', fits: ['safe', 'together'], run: (x) => { x.p.turnedBack = true; x.p.calls = []; x.p.daysLeft = Math.min(x.p.daysLeft, 2); return 'On the patriarch\'s word they turned back.'; } },
      { label: 'Send protective talismans', hint: 'Uses 2 talismans; the danger drops', fits: [], disabled: (x) => ((x.s.items.talismanCharge ?? 0) >= 2 ? undefined : 'Needs 2 talismans'), run: (x) => { takeItem(x.s, 'talismanCharge', 2); danger(x.p, 0.78); return 'Two wards from the patriarch burned bright around them all night.'; } },
    ],
  },
};

function hurt(x: Scene, d: Disciple, days: number): void {
  injure(d, days);
  // They fight on hurt: the party is weaker for it.
  danger(x.p, 1 + 0.15 / x.members.length);
}

function side(x: Scene, won: Disciple, lost: Disciple): string {
  bond(x.s, won, lost, -20);
  remember(x.s, won, '🎖️', `The patriarch chose me to lead ${where(x.p)}.`, 6);
  remember(x.s, lost, '💢', `The patriarch chose ${won.name} over me ${where(x.p)}.`, -6);
  return `${won.name} took the lead, and ${lost.name} followed in silence.`;
}

/** Party power against the middle of the danger they face. */
function odds(s: GameState, p: Party, members: Disciple[]): number {
  const dg = site(p)?.danger;
  return partyPower(s, members, element(p)) / Math.max(1, (dg ? (dg[0] + dg[1]) / 2 : p.danger ?? 50) * (p.dangerMult ?? 1));
}

/** When a party of this length will call: days before they are home. */
export function callDays(days: number): number[] {
  if (days < 3) return [];
  return days >= CALLS.twoFrom ? [Math.ceil((days * 2) / 3), Math.ceil(days / 3)] : [Math.ceil(days / 2)];
}

/** Raises a call if this is the day for one. Returns true if the party now waits for an answer. */
export function maybeCall(s: GameState, p: Party, watching: boolean): boolean {
  if (!p.calls?.includes(p.daysLeft)) return false;
  p.calls = p.calls.filter((d) => d !== p.daysLeft);
  const members = membersOf(s, p);
  if (!members.length) return false;
  const last = !p.calls.length;
  const cast = Object.entries(SCENES)
    .filter(([id]) => id !== 'omen' && !p.scenes?.includes(id))
    .map(([id, d]) => ({ id, c: d.cast(s, p, members) }))
    .filter((x) => x.c);
  const fear = last && odds(s, p, members) < 1.1 && chance(s, 0.6);
  const choice = fear || !cast.length ? { id: 'omen', c: SCENES.omen.cast(s, p, members) } : pick(s, cast);
  p.scenes = [...(p.scenes ?? []), choice.id];
  const c = choice.c!;
  pushEvent(s, { kind: 'call', ref: p.id, a: c.a.id, b: c.b?.id, scene: choice.id, rival: c.ref }, !watching || !!p.quiet, CALLS.waitDays);
  return s.events.some((e) => e.kind === 'call' && e.ref === p.id);
}

const membersOf = (s: GameState, p: Party) => p.memberIds.map((id) => s.disciples.find((d) => d.id === id)).filter((d): d is Disciple => !!d);

function sceneOf(s: GameState, e: PendingEvent): Scene | null {
  const p = s.parties.find((x) => x.id === e.ref);
  if (!p) return null;
  const members = membersOf(s, p);
  const a = members.find((d) => d.id === e.a);
  if (!a) return null;
  return { s, p, members, a, b: members.find((d) => d.id === e.b), rival: s.rivals.find((r) => r.id === e.rival), lead: [...members].sort((x, y) => power(s, y) - power(s, x))[0] };
}

export function callTitle(s: GameState, e: PendingEvent): string {
  const x = sceneOf(s, e);
  return x ? `📨 ${SCENES[e.scene!].title(x)}` : 'The talisman has gone dark';
}
export function callText(s: GameState, e: PendingEvent): string {
  const x = sceneOf(s, e);
  if (!x) return 'No answer comes.';
  return `A message talisman from ${x.lead.name} ${where(x.p)}: ${SCENES[e.scene!].text(x)} With no answer they follow your standing order: ${PARTY_ORDERS[x.p.order ?? 'together'].label.toLowerCase()}.`;
}
export function callOptions(s: GameState, e: PendingEvent): EventOption[] {
  const x = sceneOf(s, e);
  if (!x) return [{ label: 'Close' }];
  return SCENES[e.scene!].options.map((o) => ({
    // Quarrels name the two sides on the buttons.
    label: x.b ? o.label.replace('The first one leads', `${given(x.a)} leads`).replace('The second one leads', `${given(x.b)} leads`) : o.label,
    hint: o.hint,
    disabled: o.disabled?.(x),
  }));
}
export function callFallback(s: GameState, e: PendingEvent): number {
  const x = sceneOf(s, e);
  if (!x) return 0;
  return Math.max(0, SCENES[e.scene!].options.findIndex((o) => o.fits.includes(x.p.order ?? 'together')));
}

export function resolveCall(s: GameState, e: PendingEvent, choice: number, _offline = false, live = false): void {
  const x = sceneOf(s, e);
  if (!x) return;
  const opts = SCENES[e.scene!].options;
  let o = opts[choice];
  let line = '';
  // Told to hold back, the bold sometimes don't.
  const daring = opts.find((q) => q.bold && !q.disabled?.(x));
  const rebel = !o.bold && daring && !x.p.quiet ? x.members.find((d) => (d.traits.includes('brave') || d.traits.includes('proud') || d.traits.includes('greedy')) && chance(s, d.loyalty < 45 ? CALLS.disobey * 2 : CALLS.disobey)) : undefined;
  if (rebel && daring) {
    o = daring;
    line = `Your order was "${opts[choice].label}", but ${rebel.name} would not listen. `;
    remember(s, rebel, '🔥', `I ignored the patriarch's order ${where(x.p)}.`);
  }
  const injured = x.lead.injuryDays;
  line += o.run(x);
  if (o.fight && live) {
    const lost = x.lead.injuryDays > injured;
    s.skirmish = { title: { rival: `Ambush on the ${x.rival?.name}`, beast: 'The beast in its nest', pack: 'Demons at the village gate' }[o.fight], place: partyLabel(x.p), members: x.p.memberIds, foe: o.fight, rival: x.rival?.id, won: !lost, hurt: lost ? x.lead.id : undefined, text: line };
  }
  x.p.story = [...(x.p.story ?? []), line];
  if (!x.p.quiet) log(s, `${partyLabel(x.p)}: ${line}`, 'info');
}

/** The sect helps itself to what the party found on the way, unless the trip was a disaster. */
export function bringFinds(p: Party, loot: number): string[] {
  return loot >= 0.3 ? p.finds ?? [] : [];
}
