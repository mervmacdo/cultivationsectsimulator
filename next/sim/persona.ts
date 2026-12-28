// What makes each disciple their own: elemental roots, a background, and later a signature skill.
// The same pill, manual, post or secret realm can do much more for one cultivator than another.
import {
  AFFINITY, BACKGROUNDS, BASE_ELEMENTS, ELEMENT_COUNT, ELEMENTS, GENERATES, OVERCOMES, POSTS, POST_ELEMENT, ROOT_LABEL,
  LEGACY_SIGNATURE, ROOT_PURITY, SIG_EFFECTS, SUITED_SPEED, VARIANT_CHANCE, VARIANT_OF,
} from './data';
import { chance, pick, randInt, type HasRng } from './rng';
import type { BackgroundId, Disciple, Element, PostId, Trait, Root, Signature, SignatureKind, Talent } from './types';

const base = (e: Element): Element => VARIANT_OF[e] ?? e;

/** How strongly an element agrees with a disciple's root: >1 helps, <1 hinders. */
export function affinity(d: Pick<Disciple, 'elements'>, el: Element | undefined): number {
  if (!el || !d.elements?.length) return 1;
  const b = base(el);
  if (d.elements.some((e) => base(e) === b)) return d.elements.length === 1 ? AFFINITY.pure : AFFINITY.match;
  if (d.elements.some((e) => GENERATES[b] === base(e))) return AFFINITY.fed; // the thing feeds their root
  if (OVERCOMES[b] === base(d.elements[0])) return AFFINITY.clash; // the thing overwhelms their main element
  return 1;
}

export function rootPurity(d: Pick<Disciple, 'elements'>): number {
  return ROOT_PURITY[Math.min(4, d.elements?.length || 3)] * (d.elements?.some((e) => VARIANT_OF[e]) ? 1.15 : 1);
}

export function rootName(d: Pick<Disciple, 'root' | 'elements'>): string {
  const els = (d.elements ?? []).map((e) => ELEMENTS[e].label);
  const kind = els.length === 1 ? 'single' : els.length === 2 ? 'dual' : els.length === 3 ? 'triple' : 'mixed';
  return `${ROOT_LABEL[d.root]} ${kind} ${els.join('-').toLowerCase()} root`;
}

/** Rolls elements and a background for a new disciple. Background leans on talent and root. */
export function rollPersona(s: HasRng, root: Root, talent: Talent): { elements: Element[]; background: BackgroundId } {
  const ids = Object.keys(BACKGROUNDS) as BackgroundId[];
  const fits = ids.filter((b) => BACKGROUNDS[b].talents.includes(talent));
  const background = fits.length && chance(s, 0.7) ? pick(s, fits) : pick(s, ids);
  const [lo, hi] = ELEMENT_COUNT[root];
  const count = randInt(s, lo, hi);
  const elements: Element[] = [];
  // The first element usually follows the background.
  if (chance(s, 0.65)) elements.push(pick(s, BACKGROUNDS[background].elements));
  while (elements.length < count) {
    const e = pick(s, BASE_ELEMENTS);
    if (!elements.includes(e)) elements.push(e);
  }
  if (chance(s, VARIANT_CHANCE[root])) elements[0] = elements[0] === 'water' || chance(s, 0.4) ? 'ice' : 'lightning';
  return { elements, background };
}

/** Work speed on a post: talent, background and root all count. */
export function postSpeed(d: Disciple): number {
  let v = POSTS[d.post].suits.includes(d.talent) ? SUITED_SPEED : 1;
  v *= BACKGROUNDS[d.background]?.posts[d.post] ?? 1;
  const el = POST_ELEMENT[d.post];
  if (el) v *= 1 + (affinity(d, el) - 1) * 0.5;
  if (POSTS[d.post].suits.includes(d.talent)) v *= 1 + sig(d, 'craft') / 100;
  return v;
}

/** Aptitude for a post they are not on (for the order buttons). */
export function aptitude(d: Disciple, post: PostId): number {
  return postSpeed({ ...d, post });
}

export interface SignatureOption { kind: SignatureKind; name: string; element: Element; value: number; effect: string; label: string }

/** How well each kind of skill suits this disciple. 0 means it is not open to them. */
function sigWeights(d: Disciple): Partial<Record<SignatureKind, number>> {
  const t = d.talent, bg = d.background, tr = (x: Trait) => d.traits.includes(x);
  const has = (e: Element) => d.elements.some((x) => x === e || VARIANT_OF[x] === e);
  const w: Partial<Record<SignatureKind, number>> = {
    attack: 1 + (t === 'sword' || t === 'body' ? 2 : 0) + (tr('brave') || tr('proud') ? 2 : 0) + (bg === 'swordClan' ? 3 : 0),
    realmBane: d.elements.length === 1 ? 4 : d.elements.length === 2 ? 1 : 0,
    huntBounty: (t === 'beast' ? 3 : 0) + (bg === 'hunters' ? 4 : 0) + (bg === 'beastValley' ? 2 : 0) + (has('metal') ? 1 : 0),
    craft: (['alchemy', 'talisman', 'formation'].includes(t) ? 3 : 0) + (tr('diligent') ? 2 : 0) + (bg === 'forge' ? 2 : 0),
    doubleCraft: (t === 'alchemy' || t === 'talisman' ? 2 : 0) + (bg === 'forge' || bg === 'herbalist' ? 3 : 0) + (d.luck >= 7 ? 1 : 0),
    herbWhisper: (has('wood') ? 3 : 0) + (bg === 'herbalist' ? 4 : 0) + (tr('kind') ? 1 : 0),
    insight: 1 + (tr('calm') ? 3 : 0) + (bg === 'temple' || bg === 'scholar' ? 3 : 0) + (d.comprehension >= 8 ? 2 : 0),
    sectAura: (t === 'formation' ? 3 : 0) + (bg === 'temple' ? 3 : 0) + (tr('kind') ? 2 : 0) + (has('earth') ? 1 : 0),
    guard: (t === 'body' ? 3 : 0) + (bg === 'miner' || bg === 'forge' ? 2 : 0) + (d.constitution >= 7 ? 2 : 0),
    bulwark: (has('earth') ? 3 : 0) + (bg === 'miner' || bg === 'swordClan' ? 2 : 0) + (tr('loyal') ? 2 : 0),
    fortune: (d.luck >= 7 ? 3 : 0) + (bg === 'fisher' ? 4 : 0) + (tr('greedy') ? 1 : 0),
    mentor: (bg === 'scholar' ? 4 : 0) + (tr('curious') ? 2 : 0) + (d.comprehension >= 7 ? 2 : 0),
    charisma: (bg === 'noble' || bg === 'orphan' ? 3 : 0) + (tr('kind') ? 2 : 0) + (tr('ambitious') ? 1 : 0),
    evasion: (has('water') ? 3 : 0) + (tr('timid') ? 2 : 0) + (bg === 'orphan' ? 2 : 0) + (has('ice') ? 1 : 0),
    thunderBody: (d.elements.includes('lightning') ? 6 : 0) + (has('fire') ? 1 : 0) + (tr('brave') ? 1 : 0),
    beastBond: (t === 'beast' ? 4 : 0) + (bg === 'beastValley' ? 4 : 0) + (bg === 'hunters' ? 1 : 0),
  };
  return w;
}

function seeded(str: string): number {
  let h = 2166136261;
  for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return (h % 1000) / 1000;
}

/** Strength of a skill for this disciple: sharper minds and purer roots make stronger arts. */
export function sigStrength(d: Disciple, kind: SignatureKind): number {
  const base = SIG_EFFECTS[kind].base;
  const v = base * (0.75 + d.comprehension / 20) * rootPurity(d) * (0.9 + seeded(d.id + kind) * 0.2);
  return Math.max(1, Math.round(v));
}

/** The three paths open to a disciple, drawn from who they are. Different disciples get different paths. */
export function signatureOptions(d: Disciple): SignatureOption[] {
  const el = d.elements[0] ?? 'earth';
  const w = sigWeights(d);
  const ranked = (Object.keys(w) as SignatureKind[])
    .filter((k) => (w[k] ?? 0) > 0)
    .map((k) => ({ k, score: (w[k] ?? 0) + seeded(d.id + k) * 2.5 }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
  const given = d.name.split(' ')[0];
  return ranked.map(({ k }, i) => {
    const info = SIG_EFFECTS[k];
    const adj = ELEMENTS[el].adj[Math.floor(seeded(d.id + k + 'a') * ELEMENTS[el].adj.length)];
    const noun = info.nouns[Math.floor(seeded(d.id + k + 'n') * info.nouns.length)];
    const flavour = d.background === 'swordClan' && i === 0 ? `${given} Family ` : d.background === 'temple' && k === 'insight' ? 'Bodhi ' : '';
    const value = sigStrength(d, k);
    return { kind: k, label: info.label, element: el, value, name: `${flavour}${adj} ${noun}`, effect: info.text(value, ELEMENTS[el].label.toLowerCase()) };
  });
}

export function makeSignature(d: Disciple, kind: SignatureKind, name: string, day: number): Signature {
  const o = signatureOptions(d).find((x) => x.kind === kind)!;
  return { kind, name: name.trim().slice(0, 40) || o.name, element: o.element, day, value: o.value };
}

/** Strength of this disciple's signature if it is of the given kind, whether or not it is active. */
export function sigValue(d: Pick<Disciple, 'signature'>, kind: SignatureKind): number {
  if (d.signature?.kind !== kind) return 0;
  return d.signature.value ?? LEGACY_SIGNATURE[kind] ?? 0;
}

/** Strength of their signature of this kind while it is cast and active, else 0. */
export function sig(d: Pick<Disciple, 'signature' | 'tech'>, kind: SignatureKind): number {
  return (d.tech?.sig?.left ?? 0) > 0 ? sigValue(d, kind) : 0;
}

/** Describes an existing signature. */
export function signatureText(d: Disciple): string {
  if (!d.signature) return '';
  const info = SIG_EFFECTS[d.signature.kind];
  return `${info.label}: ${info.text(sigValue(d, d.signature.kind), ELEMENTS[d.signature.element].label.toLowerCase())}`;
}

/** What helps and hinders this disciple, in words. */
export function affinityText(d: Disciple): { thrives: Element[]; struggles: Element[] } {
  const all = Object.keys(ELEMENTS) as Element[];
  return { thrives: all.filter((e) => affinity(d, e) > 1), struggles: all.filter((e) => affinity(d, e) < 1) };
}

/** Fills in elements and background for saves made before they existed, the same way every time. */
export function backfillPersona(d: Disciple): void {
  if (d.elements?.length && d.background) return;
  let h = 2166136261;
  for (const c of d.id + d.name) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const s: HasRng = { rng: h || 1 };
  const p = rollPersona(s, d.root, d.talent);
  d.elements = p.elements;
  d.background = p.background;
  d.signature ??= null;
}

/** How fast they get through a manual. */
export function learnSpeed(d: Disciple): number {
  return (BACKGROUNDS[d.background]?.learn ?? 1) * (d.traits.includes('curious') ? 1.4 : 1);
}
