// What makes each disciple their own: elemental roots, a background, and later a signature skill.
// The same pill, manual, post or secret realm can do much more for one cultivator than another.
import {
  AFFINITY, BACKGROUNDS, BASE_ELEMENTS, ELEMENT_COUNT, ELEMENTS, GENERATES, OVERCOMES, POSTS, POST_ELEMENT, ROOT_LABEL,
  ROOT_PURITY, SIGNATURE, SUITED_SPEED, TALENT_NOUN, VARIANT_CHANCE, VARIANT_OF,
} from './data';
import { chance, pick, randInt, type HasRng } from './rng';
import type { BackgroundId, Disciple, Element, PostId, Root, Signature, SignatureKind, Talent } from './types';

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
  if (d.signature?.kind === 'craft' && POSTS[d.post].suits.includes(d.talent)) v *= SIGNATURE.craftSpeed;
  return v;
}

/** Aptitude for a post they are not on (for the order buttons). */
export function aptitude(d: Disciple, post: PostId): number {
  return postSpeed({ ...d, post });
}

export interface SignatureOption { kind: SignatureKind; name: string; element: Element; effect: string }

/** Three signature skills a disciple could form, shaped by root, talent and background. */
export function signatureOptions(d: Disciple): SignatureOption[] {
  const el = d.elements[0] ?? 'earth';
  const adj = ELEMENTS[el].adj;
  const noun = TALENT_NOUN[d.talent];
  const bg = BACKGROUNDS[d.background];
  const opts: SignatureOption[] = [
    { kind: 'attack', name: `${adj[0]} ${noun.attack}`, element: el, effect: `+${Math.round((SIGNATURE.attackPower - 1) * 100)}% power in every fight` },
    { kind: 'craft', name: `${adj[1]} ${noun.craft}`, element: el, effect: `+${Math.round((SIGNATURE.craftSpeed - 1) * 100)}% work on posts that suit their talent` },
  ];
  const calm = d.traits.includes('calm') || d.background === 'temple' || d.background === 'scholar';
  opts.push(calm || d.elements.length === 1
    ? { kind: 'insight', name: `${adj[2]} Heart Sutra`, element: el, effect: `+${Math.round((SIGNATURE.insightQi - 1) * 100)}% cultivation for life` }
    : { kind: 'guard', name: `${adj[2]} ${bg.label.includes('miner') || d.talent === 'body' ? 'Iron Skin' : 'Spirit Armour'}`, element: el, effect: `+${SIGNATURE.guardEndurance} tribulation endurance, injuries heal twice as fast` });
  return opts;
}

export function makeSignature(d: Disciple, kind: SignatureKind, name: string, day: number): Signature {
  const o = signatureOptions(d).find((x) => x.kind === kind)!;
  return { kind, name: name.trim().slice(0, 40) || o.name, element: o.element, day };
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
