// The living sect. Each disciple follows a day cycle: morning cultivation on their mat, a walk
// to their post, work you can see, a walk home, evening cultivation. Hunters go out to the
// Demon Woods and fight; what they gain floats up over their heads.
import { memo, useState } from 'react';
import type { BuildingId, Disciple, GameState } from '../../sim';
import { PLACES, signals, type PlaceId } from '../places';
import { Camera, type CameraHandle } from './Camera';
import { Market, Rift, Village, Watchtower } from './Lands';
import { BLADE, WOODEN } from './weapon';
import { robeColor } from './robe';
import { FIG, WOLF, artOf, useFigure, type Art, type FigPose } from './figures';
import { Grounds } from './Grounds';
import { AncestralHill, HILL, Omens, PatriarchInSect } from './Patriarch';
import { Name, NameLayer } from './Name';
import { Hall, Prop, Wing } from './sprites';
import { BUILDINGS, ITEMS, PLANTS, bedCount, canBuild, SECRET_REALMS, SECT_RANKS, TALENTS, realmIndex, stonesValue } from '../../sim';

export const T = 16;
export const W = 106;
export const H = 68;
/** Mountains above the land. */
export const SKY = 6;
type Pt = { x: number; y: number };
interface Rect { x: number; y: number; w: number; h: number }

export function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function layout(s: GameState) {
  const hall = s.buildings.hall;
  const cw = Math.min(50, 42 + hall * 2);
  const ch = Math.min(36, 29 + hall * 1.5);
  const c: Rect = { x: 29, y: 9, w: cw, h: ch };
  const mid = c.x + cw / 2;
  const slack = ch - 27.5;
  const plots: Record<BuildingId, Rect> = {
    // The Main Hall heads the axis; library and alchemy flank it, talisman room and forge face each other
    // across the array. Everything between moves down a little as the grounds grow deeper.
    hall: { x: mid - 5, y: c.y + 2, w: 10, h: 5 },
    library: { x: mid - 13.4, y: c.y + 2.4, w: 5, h: 4 },
    alchemy: { x: mid + 8.4, y: c.y + 2.4, w: 5, h: 4 },
    talismanRoom: { x: mid - 13, y: c.y + 17 + slack * 0.5, w: 5, h: 4 },
    dorms: { x: c.x + 1, y: c.y + 1.6, w: 4.8, h: ch * 0.5 },
    array: { x: mid - 4, y: c.y + 15.2 + slack * 0.5, w: 8, h: 7 },
    garden: { x: c.x + 1.2, y: c.y + ch - 6.6, w: 8, h: 5 },
    forge: { x: mid + 8, y: c.y + 17 + slack * 0.5, w: 5, h: 4 },
    infirmary: { x: c.x + cw - 6, y: c.y + 12.9, w: 5.2, h: 3.6 },
    wall: c,
  };
  const yard: Rect = { x: c.x + cw - 6, y: c.y + 2, w: 5.2, h: 8 };
  const pond: Pt = { x: c.x + cw - 5.2, y: c.y + ch - 3.2 };
  const gate: Pt = { x: mid, y: c.y + ch };
  /** The storehouse stands by the forecourt, between the herb garden and the road in. */
  const store: Rect = { x: mid - 12.6, y: c.y + ch - 5.2, w: 3.9, h: 3 };
  const woods: Rect = { x: 85, y: 6, w: 19, h: 27 };
  const roadEnd: Pt = { x: W - 1, y: H - 5 };
  // Path from the gate to the hunting grounds, skirting the compound wall.
  const trail: Pt[] = [{ x: gate.x + 4, y: gate.y + 2.5 }, { x: c.x + cw + 3, y: gate.y + 2 }, { x: woods.x + 2, y: woods.y + woods.h - 2 }];
  return { c, plots, yard, pond, store, gate, woods, roadEnd, mid, trail };
}
export type Layout = ReturnType<typeof layout>;

/** Places outside the walls: the village on the west road, the market where the road leaves the valley,
 *  the watchtower that looks over the region, and the rift in the mountain. */
export const LANDS = { village: { x: 22, y: 53 }, market: { x: 91, y: 56 }, tower: { x: 74, y: 51 }, rift: { x: 14, y: 14 } };

/** Where the camera looks when a place is opened. */
export function placeSpot(s: GameState, id: PlaceId): Pt {
  const L = layout(s);
  const mid = (r: Rect) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
  switch (id) {
    case 'wall': case 'gate': return { x: L.gate.x, y: L.gate.y - 1 };
    case 'store': return mid(L.store);
    case 'woods': return mid(L.woods);
    case 'yard': return mid(L.yard);
    case 'patriarch': return { x: L.plots.hall.x, y: L.plots.hall.y + L.plots.hall.h };
    case 'hill': return mid(HILL);
    case 'village': case 'market': case 'tower': case 'rift': return LANDS[id];
    default: return mid(L.plots[id]);
  }
}

/** Meditation mats: two rows in front of the hall, one in the forecourt, then the
 *  training yard and the garden beds as the sect fills up. */
function mat(L: Layout, i: number): Pt {
  const x = L.mid - 7 + (i % 6) * 2.8;
  if (i < 12) return { x, y: L.c.y + 10.2 + Math.floor(i / 6) * 4.2 };
  if (i < 18) return { x, y: L.c.y + L.c.h - 4.5 };
  const g = (i - 18) % 16;
  const row = Math.floor(g / 2) % 2;
  const side = g % 2;
  const east = L.c.x + L.c.w - 4.7 + side * 2.7;
  if (g < 4) return { x: east, y: L.yard.y + 2 + row * 4 };
  return { x: L.mid + (g < 10 ? -10.4 : 10.4) + (side - 0.5) * 2.6, y: L.c.y + 10.2 + row * 4.2 };
}

function workSpot(s: GameState, d: Disciple, L: Layout, i: number, f: number): Pt {
  const P = L.plots;
  const h = hash(`${d.id}:${s.day}`);
  const jx = ((h % 100) / 100 - 0.5) * 2;
  const jy = (((h >>> 8) % 100) / 100 - 0.5) * 2;
  switch (d.post) {
    case 'gate': return { x: L.gate.x + (i % 2 ? 1.8 : -1.8), y: L.gate.y + 0.6 };
    case 'guardian': return { x: L.gate.x + Math.sin(f * Math.PI * 6 + i) * 6, y: L.gate.y - 1.5 };
    case 'gardener': return { x: P.garden.x + 1 + ((f * 3 + jx) % 1 + 1) % 1 * (P.garden.w - 2), y: P.garden.y + P.garden.h / 2 + jy * 2 };
    case 'alchemist': return { x: P.alchemy.x + 2, y: P.alchemy.y + P.alchemy.h + 1.2 };
    case 'smith': return { x: P.forge.x - 1.5, y: P.forge.y + 2 };
    case 'scripture': return { x: P.library.x + 2, y: P.library.y + P.library.h + 1.2 };
    case 'talisman': return { x: P.talismanRoom.x + 1.5, y: P.talismanRoom.y + P.talismanRoom.h + 1.2 };
    case 'healer': return { x: P.infirmary.x + 0.2 + (i % 2) * 4.4, y: P.infirmary.y + P.infirmary.h - 0.9 };
    case 'formation': {
      const a = f * Math.PI * 2 + i;
      return { x: P.array.x + 4 + Math.cos(a) * 4.6, y: P.array.y + 4 + Math.sin(a) * 4.6 };
    }
    case 'instructor': return { x: L.yard.x + 1, y: L.yard.y + 3 };
    case 'hunter': return { x: L.woods.x + 2 + ((h % 1000) / 1000) * (L.woods.w - 4), y: L.woods.y + 3 + (((h >>> 10) % 1000) / 1000) * (L.woods.h - 6) };
    case 'scout': return { x: LANDS.tower.x + 1.6, y: LANDS.tower.y + (i % 3) * 1.6 };
    case 'steward': return { x: P.hall.x + P.hall.w / 2 + 1, y: P.hall.y + P.hall.h + 1 };
    case 'mission': return { x: L.yard.x + 1 + jx * 2 + L.yard.w / 2, y: L.yard.y + L.yard.h / 2 + jy * 1.5 };
    default: return mat(L, i);
  }
}

function along(pts: Pt[], t: number): Pt {
  if (pts.length === 1) return pts[0];
  const segs = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y));
  const total = segs.reduce((a, b) => a + b, 0) || 1;
  let d = Math.max(0, Math.min(1, t)) * total;
  for (let i = 0; i < segs.length; i++) {
    if (d <= segs[i] || i === segs.length - 1) {
      const k = segs[i] ? d / segs[i] : 0;
      return { x: pts[i].x + (pts[i + 1].x - pts[i].x) * k, y: pts[i].y + (pts[i + 1].y - pts[i].y) * k };
    }
    d -= segs[i];
  }
  return pts[pts.length - 1];
}

export type Pose = 'sit' | 'walk' | 'work' | 'lie' | 'stand';
export interface Placed { d: Disciple; p: Pt; pose: Pose; fight: boolean; showFx: boolean; facing: number }

/** Where each disciple is at this moment of the day, and what they're doing. */
export function place(s: GameState, L: Layout, f: number): Placed[] {
  const out: Placed[] = [];
  s.disciples.forEach((d, i) => {
    const home = mat(L, i);
    if (d.partyId) {
      const party = s.parties.find((p) => p.id === d.partyId);
      if (!party) return;
      const leftToday = party.totalDays - party.daysLeft === 0;
      if (!leftToday) return;
      // Walking out of the gate and down the road on the day they leave.
      const p = along([home, L.gate, { x: L.gate.x, y: H - 5 }, L.roadEnd], f);
      if (f < 0.98) out.push({ d, p, pose: 'walk', fight: false, showFx: false, facing: 1 });
      return;
    }
    if (s.tribulation?.live && s.tribulation.discipleId === d.id) return out.push({ d, p: { x: L.plots.array.x + 4, y: L.plots.array.y + 4 }, pose: 'sit', fight: false, showFx: false, facing: 1 });
    if (d.activity === 'resting' && s.buildings.infirmary > 0) {
      const bed = s.disciples.filter((x) => x.activity === 'resting' && !x.partyId).indexOf(d);
      const r = L.plots.infirmary;
      return out.push({ d, p: { x: r.x + 0.6 + (bed % 3) * 2.1, y: r.y + r.h + 1.9 + Math.floor(bed / 3) * 1.6 }, pose: 'lie', fight: false, showFx: false, facing: 1 });
    }
    if (d.activity === 'resting') return out.push({ d, p: { x: L.plots.dorms.x + 2.5, y: L.plots.dorms.y + 2 + (i * 2.2) % Math.max(2, L.plots.dorms.h - 3) }, pose: 'lie', fight: false, showFx: false, facing: 1 });
    if (d.activity === 'idle') return out.push({ d, p: { x: L.mid + 9.2 + (i % 2) * 2.4, y: L.c.y + 10 + (i % 3) * 1.9 }, pose: 'sit', fight: false, showFx: false, facing: 1 });
    if (d.post === 'none' || d.activity === 'cultivating') return out.push({ d, p: home, pose: 'sit', fight: false, showFx: false, facing: 1 });
    // Day cycle for anyone with a post.
    const route = d.post === 'scout' ? [home, L.gate, L.trail[0], workSpot(s, d, L, i, 0.5)] : d.post === 'hunter' ? [home, L.gate, ...L.trail, workSpot(s, d, L, i, 0.5)] : [home, workSpot(s, d, L, i, 0.25)];
    if (f < 0.12) return out.push({ d, p: home, pose: 'sit', fight: false, showFx: false, facing: 1 });
    if (f < 0.25) {
      const p = along(route, (f - 0.12) / 0.13);
      return out.push({ d, p, pose: 'walk', fight: false, showFx: false, facing: route[route.length - 1].x >= home.x ? 1 : -1 });
    }
    if (f < 0.75) {
      const roam = d.post === 'hunter' || d.post === 'scout' ? route[route.length - 1] : workSpot(s, d, L, i, f);
      const pose: Pose = d.post === 'gate' || d.post === 'steward' ? 'stand' : d.post === 'guardian' || d.post === 'formation' ? 'walk' : 'work';
      return out.push({ d, p: roam, pose, fight: !!d.fought && f > 0.35 && f < 0.6, showFx: f > 0.55, facing: 1 });
    }
    if (f < 0.88) {
      const p = along([...route].reverse(), (f - 0.75) / 0.13);
      return out.push({ d, p, pose: 'walk', fight: false, showFx: false, facing: home.x >= p.x ? 1 : -1 });
    }
    out.push({ d, p: home, pose: 'sit', fight: false, showFx: false, facing: 1 });
  });
  return out;
}

/** A jagged ridge line along the top edge. */
function mountains(width: number, base: number, amp: number, peaks: number, seed: string): string {
  let d = `M0 0 H${width} V${base}`;
  for (let i = peaks; i >= 0; i--) {
    const h = hash(`${seed}${i}`);
    const x = (i / peaks) * width;
    const y = base - amp * (0.35 + ((h % 100) / 100) * 0.65);
    d += ` L${x + width / peaks / 2} ${y} L${x} ${base - amp * 0.15}`;
  }
  return d + ' Z';
}

/** How tall a standing disciple is, in map units: a head above the doors, so faces can be told apart. */
const TALL = 46;
/** A painted cultivator standing with their feet at y = foot. */
export function Painted({ href, art, pose, foot = 13, tall = TALL }: { href: string; art: Art; pose: FigPose; foot?: number; tall?: number }) {
  const h = tall * FIG[art][pose].size, w = h * FIG[art][pose].ratio;
  return <image href={href} x={-w / 2} y={foot - h} width={w} height={h} />;
}

function Figure({ x, d, pose, fight, showFx, day, selected, facing, heir }: Placed & { x: Pt; day: number; selected: boolean; heir?: boolean }) {
  // Robe colour shows cultivation realm and layer (purple for elders); the belt and the carried item show the specialty.
  const col = robeColor(d);
  const belt = TALENTS[d.talent].color;
  const glow = REALM_GLOW[d.realm];
  const art = artOf(d), as: FigPose = pose === 'sit' ? 'sit' : fight ? 'act' : 'stand';
  const painted = useFigure(art, as, col, d.weapon ? BLADE[d.weapon] ?? BLADE.ironSword : WOODEN);
  const head = 13 - TALL * FIG[art][as].size; // top of the head, for what floats above it
  return (
    <g className={`fig pose-${pose}`} style={{ transform: `translate(${x.x * T}px, ${x.y * T}px) scale(var(--fig, 1))` }}>
      <g transform="scale(0.98)">
      <circle r="21" fill="transparent" />
      {(heir || d.hallElder) && <text y={painted ? head - 3 : -19} textAnchor="middle" fontSize="9">{heir ? '👑' : d.hallElder === 'hall' ? '🏯' : '🏛️'}</text>}
      {selected && <circle r="15" fill="none" stroke="#b23a2e" strokeWidth="2" strokeDasharray="4 3" className="spin selRing" />}
      {d.postDay !== undefined && day - d.postDay <= 1 && <circle r="12" fill="none" stroke="#3f7d6e" strokeWidth="2.5" className="orderPing" />}
      {d.realm !== 'qi' && <circle r={realmIndex(d.realm) >= 2 ? 15 : 13} fill={glow} opacity="0.28" className="aura" />}
      {realmIndex(d.realm) >= 2 && <circle r="17" fill="none" stroke={glow} strokeWidth="1.2" strokeDasharray="2 3" className="spin" />}
      {pose === 'sit' && <circle r="13" fill="none" stroke={glow} strokeWidth="2" className="qiRing" />}
      <g transform={`scale(${facing} 1)`}><g className="body">
        {painted && pose === 'lie' ? (
          <g transform="rotate(-90) scale(0.78) translate(0 4)">
            <rect x="-10" y="-25" width="20" height="40" rx="4" fill="#efe6d2" stroke="#6b5a44" />
            <Painted href={painted} art={art} pose="stand" foot={17} tall={38} />
            <rect x="-10" y="-9" width="20" height="24" rx="3" fill="#dfe7e2" stroke="#6b5a44" strokeWidth="0.8" />
          </g>
        ) : painted ? (
          <g>
            <ellipse cy="12.5" rx={pose === 'sit' ? 14 : 9} ry="3" fill="#000" opacity="0.2" />
            {d.weapon && art !== 'sword' && <g transform={`translate(-3 ${pose === 'sit' ? -4 : -14})`}><Weapon id={d.weapon} t={d.talent} /></g>}
            <Painted href={painted} art={art} pose={as} />
            {d.talent !== 'body' && <Emblem t={d.talent} sitting={pose === 'sit'} />}
            {pose === 'work' && !fight && <g transform="translate(6 2)"><Tool post={d.post} /></g>}
          </g>
        ) : pose === 'lie' ? (
          <g transform="rotate(90)">
            <rect x="-6" y="-9" width="12" height="20" rx="4" fill="#efe6d2" stroke="#6b5a44" />
            <circle cx="0" cy="-5" r="4" fill="#e9c9a5" stroke="#1f2522" />
          </g>
        ) : pose === 'sit' ? (
          <g>
            <Weapon id={d.weapon} t={d.talent} sitting />
            <ellipse cx="0" cy="7" rx="9" ry="4" fill={col} stroke="#1f2522" />
            <ellipse cx="0" cy="1" rx="5.5" ry="6.5" fill={col} stroke="#1f2522" />
            <path d="M-5.2 2 H5.2" stroke={belt} strokeWidth="2.4" /><path d="M-2 -5 L0 -2 L2 -5" stroke={belt} strokeWidth="1.4" fill="none" />
            <circle cx="0" cy="-7" r="4.4" fill="#e9c9a5" stroke="#1f2522" />
            <Emblem t={d.talent} sitting />
          </g>
        ) : (
          <g>
            <g className="legs">
              <line x1="-2.5" y1="8" x2="-3" y2="13" stroke="#1f2522" strokeWidth="2" />
              <line x1="2.5" y1="8" x2="3" y2="13" stroke="#1f2522" strokeWidth="2" />
            </g>
            <Weapon id={d.weapon} t={d.talent} />
            <ellipse cx="0" cy="2" rx="6" ry="7.5" fill={col} stroke="#1f2522" />
            <path d="M-5.8 3 H5.8" stroke={belt} strokeWidth="2.4" /><path d="M-2 -4.5 L0 -1.5 L2 -4.5" stroke={belt} strokeWidth="1.4" fill="none" />
            <circle cx="0" cy="-8" r="4.4" fill="#e9c9a5" stroke="#1f2522" />
            <Emblem t={d.talent} />
            {(d.post === 'gate' || d.post === 'guardian') && <line x1="7" y1="-14" x2="7" y2="12" stroke="#5b4a2c" strokeWidth="2" />}
            {pose === 'work' && <Tool post={d.post} />}
          </g>
        )}
      </g></g>
      {fight && (
        <g className="fight">
          {painted ? <image href={WOLF} x="12" y="-14" width="40" height="28.5" /> : <g transform="translate(18 -2)">
            <ellipse rx="9" ry="8" fill="#7a1f24" stroke="#2b0b0d" />
            <path d="M-6 -6 l-3 -6 M6 -6 l3 -6" stroke="#2b0b0d" strokeWidth="2" />
            <circle cx="-3" cy="-1" r="1.5" fill="#ffd35a" /><circle cx="3" cy="-1" r="1.5" fill="#ffd35a" />
          </g>}
          <path className="slash" d="M2 -14 L22 8 M8 -16 L26 2" stroke="#fff" strokeWidth="2.5" />
        </g>
      )}
      {showFx && d.fx && d.fx.length > 0 && (
        <text key={`${day}`} y={painted ? head - 4 : -20} textAnchor="middle" className="fx">{d.fx.join('  ')}</text>
      )}
      </g>
      <g transform="scale(0.72)" className="tag"><text y="34" textAnchor="middle" className="name">{d.root === 'heavenly' ? '✦' : ''}{d.name.split(' ')[1]}</text>
      <g transform="translate(0 46)">
        <rect x="-19" y="-7" width="38" height="14" rx="7" fill={REALM_BADGE[d.realm]} stroke="#1f2522" strokeWidth="0.8" />
        <text y="3.5" textAnchor="middle" className="lvl">{REALM_SHORT[d.realm]} {d.layer}</text>
      </g></g>
    </g>
  );
}

const REALM_GLOW: Record<Disciple['realm'], string> = { qi: '#9fe3cf', foundation: '#f5c842', core: '#ff9f2e', nascent: '#ff6a55', soul: '#5fe0cc' };
const REALM_BADGE: Record<Disciple['realm'], string> = { qi: '#e6f2ec', foundation: '#f6dc85', core: '#f7a94b', nascent: '#f29a8c', soul: '#9fe9dc' };
const REALM_SHORT: Record<Disciple['realm'], string> = { qi: 'Qi', foundation: 'Fdn', core: 'Core', nascent: 'Nasc', soul: 'Soul' };
/** Robe colour shows cultivation realm. */

/** The weapon they really carry, slung over the shoulder and coloured by its make. */
function Weapon({ id, t, sitting = false }: { id: string | null; t: Disciple['talent']; sitting?: boolean }) {
  if (!id && t !== 'sword') return null;
  const y = sitting ? 2 : 0;
  const c = id ? BLADE[id] ?? BLADE.ironSword : WOODEN;
  return (
    <g>
      <line x1="12" y1={-17 + y} x2="-11" y2={12 + y} stroke="#1f2522" strokeWidth="4" strokeLinecap="round" />
      <line x1="12" y1={-17 + y} x2="-11" y2={12 + y} stroke={c} strokeWidth="2.6" strokeLinecap="round" />
      <line x1="5.5" y1={-14 + y} x2="12" y2={-9 + y} stroke="#6b4b2a" strokeWidth="2.2" />
    </g>
  );
}

/** What each specialty always carries, so you can tell them apart at a glance. Drawn on the left. */
function Emblem({ t, sitting = false }: { t: Disciple['talent']; sitting?: boolean }) {
  const y = sitting ? 2 : 0;
  switch (t) {
    case 'sword': // shown by the weapon on their back
      return null;
    case 'alchemy': // gourd at the hip
      return <g><circle cx="-8" cy={5 + y} r="3" fill="#c98a2c" stroke="#1f2522" strokeWidth="0.8" /><circle cx="-8" cy={1 + y} r="2" fill="#c98a2c" stroke="#1f2522" strokeWidth="0.8" /></g>;
    case 'formation': // array disc
      return <g><circle cx="-10" cy={y} r="4" fill="#e8f3ef" stroke="#2f6f62" strokeWidth="1.2" /><path d={`M-10 ${y - 4} V${y + 4} M-14 ${y} H-6`} stroke="#2f6f62" strokeWidth="0.8" /></g>;
    case 'beast': // fox companion at the feet
      return <g><ellipse cx="-11" cy={11} rx="4" ry="2.6" fill="#d9822b" stroke="#1f2522" strokeWidth="0.7" /><path d="M-15 9 l1 -3 l1.5 2.4 M-14 9 l2 -2.4" fill="#d9822b" stroke="#1f2522" strokeWidth="0.7" /></g>;
    case 'body': // red headband and wrapped fists
      return <g><path d={`M-4.4 ${-9 + y} H4.4`} stroke="#d23b2c" strokeWidth="1.8" /><circle cx="-7" cy={4 + y} r="2.2" fill="#e9c9a5" stroke="#d23b2c" strokeWidth="1.2" /></g>;
    case 'talisman': // yellow talisman in hand
      return <g><rect x="-12" y={-4 + y} width="4.5" height="8" fill="#f5dc5a" stroke="#b23a2e" strokeWidth="0.8" /><path d={`M-11 ${-2 + y} h2.5 M-11 ${0 + y} h2.5`} stroke="#b23a2e" strokeWidth="0.7" /></g>;
  }
}

function Tool({ post }: { post: Disciple['post'] }) {
  switch (post) {
    case 'gardener': return <g className="hoe"><line x1="5" y1="0" x2="12" y2="12" stroke="#6b4b2a" strokeWidth="2" /><circle cx="12" cy="12" r="2.5" fill="#7fb35a" /></g>;
    case 'alchemist': return <g><circle cx="14" cy="8" r="6" fill="#3d3a36" stroke="#1f2522" /><circle className="smoke" cx="14" cy="-2" r="3" fill="#cfc8bb" /><circle className="smoke s2" cx="16" cy="-4" r="2.4" fill="#cfc8bb" /></g>;
    case 'smith': return <g><rect x="9" y="6" width="12" height="6" fill="#555" /><line className="hammer" x1="4" y1="-4" x2="12" y2="4" stroke="#333" strokeWidth="3" /><circle className="spark" cx="14" cy="4" r="2" fill="#ffb347" /></g>;
    case 'healer': return <g><path d="M8 6 H20 L18 12 H10 Z" fill="#f3ede0" stroke="#1f2522" /><path d="M14 -4 V2 M11 -1 H17" stroke="#c0392b" strokeWidth="2.6" /></g>;
    case 'talisman':
    case 'scripture': return <g><rect x="8" y="4" width="12" height="8" fill="#a07b4a" /><rect className="paper" x="10" y="2" width="6" height="7" fill="#f7efd9" stroke="#b23a2e" strokeWidth="0.8" /></g>;
    case 'hunter':
    case 'mission': return <line className="swing" x1="5" y1="-2" x2="16" y2="-12" stroke="#c8d3dd" strokeWidth="2.5" />;
    case 'instructor': return <line x1="6" y1="-4" x2="14" y2="-10" stroke="#6b4b2a" strokeWidth="2" />;
    default: return null;
  }
}

/** Wealth, fame and power made visible: stone lanterns line the path as renown grows, the treasury's
 *  chests fill with stones, blossom trees are planted, and the strongest cultivator's realm shows as
 *  qi clouds over the hall (jade for Foundation, gold for Core). */
function Prosperity({ s, L }: { s: GameState; L: Layout }) {
  const P = L.plots;
  const renownTier = [50, 150, 300, 600, 1000, 2000].filter((n) => s.renown >= n).length;
  const wealth = stonesValue(s);
  const chests = [100, 500, 1500, 4000, 10000].filter((n) => wealth >= n).length;
  const top = s.disciples.some((d) => realmIndex(d.realm) >= 2) ? 'core' : s.disciples.some((d) => d.realm === 'foundation') ? 'foundation' : 'qi';
  const pathTop = P.hall.y + P.hall.h + 1;
  const pathLen = L.gate.y - pathTop - 1.5;
  const cx = (P.hall.x + P.hall.w / 2) * T;
  return (
    <g className="prosperity">
      {Array.from({ length: renownTier }, (_, i) => {
        const y = (pathTop + ((i + 0.5) * pathLen) / Math.max(renownTier, 3)) * T;
        return [-1, 1].map((side) => (
          <g key={`${i}${side}`} transform={`translate(${(L.gate.x + side * 2.05) * T} ${y})`}>
            <rect x="-3" y="-2" width="6" height="8" fill="#9a958a" stroke="#4a4740" strokeWidth="0.6" />
            <rect x="-4.5" y="-5" width="9" height="3.5" fill="#6f6b62" />
            <circle cy="1" r="1.8" fill="#ffd77a" className="glow" />
          </g>
        ));
      })}
      {chests > 0 && (
        <g transform={`translate(${(P.hall.x + 0.2) * T} ${(P.hall.y + P.hall.h + 0.7) * T})`}>
          {Array.from({ length: chests }, (_, i) => (
            <g key={i} transform={`translate(${(i % 3) * 13} ${-Math.floor(i / 3) * 9})`}>
              <rect width="11" height="8" fill="#8a5a2b" stroke="#3b2414" strokeWidth="0.8" rx="1" />
              <rect y="2.5" width="11" height="1.5" fill="#d9a93a" />
              <circle cx="5.5" cy="-1" r="2.4" fill="#7fd6f0" stroke="#2c6f86" strokeWidth="0.6" />
            </g>
          ))}
          
        </g>
      )}
      {top !== 'qi' && (
        <g className="qiClouds" opacity={top === 'core' ? 0.85 : 0.6}>
          {[-1, 0, 1].map((i) => (
            <ellipse key={i} cx={cx + i * 3.5 * T} cy={(P.hall.y - 1.2 + Math.abs(i) * 0.4) * T} rx={2.2 * T} ry={0.7 * T} fill={top === 'core' ? '#f6d77a' : '#bfe6da'} className="cloud" style={{ animationDelay: `${i}s` }} />
          ))}
          {top === 'core' && <rect x={cx - 3} y={0} width="6" height={P.hall.y * T} fill="#f6d77a" opacity="0.35" className="glow" />}
        </g>
      )}
    </g>
  );
}

/** Sect rank on show at the gate: one banner per rank on each side, the rank's name under the arch,
 *  red war banners while a promotion trial runs, and a burst of colour for a few days after a promotion. */
function RankBanners({ s, gx, gy }: { s: GameState; gx: number; gy: number }) {
  const r = (s.sectRank ?? 0) + 1;
  const trial = !!s.trial;
  const fresh = (s.news ?? []).some((n) => n.icon === '🎌' && s.day - n.day <= 3);
  const flags = [];
  for (let i = 0; i < r; i++) {
    for (const side of [-1, 1]) {
      const x = (gx + side * (3.2 + i * 1.4)) * T;
      const y = (gy - 0.4) * T;
      flags.push(
        <g key={`${i}${side}`} transform={`translate(${x} ${y})`}>
          <line x1="0" y1="0" x2="0" y2={-T * 1.6} stroke="#3b2f22" strokeWidth="1.6" />
          <path d={`M0 ${-T * 1.6} h${side * 10} l${side * -3} 5 l${side * 3} 5 h${side * -10} Z`} fill={trial ? '#b3362a' : '#2f6f62'} stroke="#1f2522" strokeWidth="0.6" className="flag" />
        </g>,
      );
    }
  }
  return (
    <g className="rankBanners">
      {flags}
      <Name x={gx * T} y={(gy + 1.25) * T} className="big">{trial ? '⚔️ Promotion trial' : SECT_RANKS[r - 1].label}</Name>
      {fresh && [0, 1, 2, 3, 4].map((i) => <circle key={i} cx={(gx + (i - 2) * 1.6) * T} cy={(gy - 2.5 - (i % 2)) * T} r="10" fill="none" stroke={['#e8c35a', '#b3362a', '#2f6f62', '#e8c35a', '#b3362a'][i]} strokeWidth="2.5" className="orderPing burst" style={{ animationDelay: `${i * 0.25}s` }} />)}
    </g>
  );
}

interface LandProps { state: GameState; onOpen: (p: PlaceId) => void }

/** The land and everything standing on it. Memoised: it changes once a day, while people move all the time. */
const Land = memo(function Land({ state, onOpen }: LandProps) {
  const L = layout(state);
  const P = L.plots;
  const b = state.buildings;
  const cons = state.construction;
  const open = (p: PlaceId) => (e: React.MouseEvent) => { e.stopPropagation(); onOpen(p); };
  return (
    <>
      <defs>
        <pattern id="grass" width="48" height="48" patternUnits="userSpaceOnUse">
          <rect width="48" height="48" fill="#9fb67c" />
          <path d="M4 8 l2 -4 l2 4 M20 30 l2 -4 l2 4 M36 12 l1.5 -3 l1.5 3 M10 40 l1.5 -3 l1.5 3 M40 38 l2 -4 l2 4" stroke="#7f9a5e" strokeWidth="1.1" fill="none" />
          <circle cx="28" cy="20" r="1.3" fill="#f3e9a8" /><circle cx="6" cy="26" r="1.1" fill="#f0c2c8" /><circle cx="44" cy="4" r="1" fill="#fff" />
        </pattern>
        <linearGradient id="roofShade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.18" /><stop offset="1" stopColor="#000" stopOpacity="0.25" />
        </linearGradient>
        <linearGradient id="river" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7fb0c4" /><stop offset="1" stopColor="#4f86a0" />
        </linearGradient>
        <radialGradient id="pondG"><stop offset="0" stopColor="#9fd0de" /><stop offset="1" stopColor="#5e97ad" /></radialGradient>
        <linearGradient id="mtnFar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#9aa7b0" /><stop offset="1" stopColor="#b9c3bf" /></linearGradient>
        <linearGradient id="mtnNear" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5f6f68" /><stop offset="1" stopColor="#7d8f7a" /></linearGradient>
        <radialGradient id="light" cx="0.35" cy="0.3" r="0.9"><stop offset="0" stopColor="#fff8e0" stopOpacity="0.35" /><stop offset="1" stopColor="#000" stopOpacity="0.12" /></radialGradient>
        <radialGradient id="miasma"><stop offset="0" stopColor="#5a3a6a" stopOpacity="0.35" /><stop offset="1" stopColor="#5a3a6a" stopOpacity="0" /></radialGradient>
        <pattern id="flag" width="16" height="16" patternUnits="userSpaceOnUse">
          <rect width="16" height="16" fill="#e4d9bc" />
          <path d="M0 0 H16 M0 8 H16 M8 0 V8 M0 8 V16 M12 8 V16" stroke="#cfc1a0" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width={W * T} height={H * T} fill="url(#grass)" />
      {/* Mountains to the north, river to the south */}
      {Array.from({ length: 14 }, (_, i) => {
        const h = hash(`p${i}`);
        return <ellipse key={i} cx={(h % W) * T} cy={((h >>> 8) % H) * T} rx={(3 + (h % 5)) * T} ry={(2 + (h % 3)) * T} fill={i % 2 ? '#b2c58c' : '#8ea86c'} opacity="0.35" />;
      })}
      <rect y={-SKY * T} width={W * T} height={(SKY + 0.6) * T} fill="#d9e2e2" />
      <path d={mountains(W * T, 2.9 * T, 0.9 * T, 7, 'far')} fill="url(#mtnFar)" />
      <path d={mountains(W * T, 2.4 * T, 1.6 * T, 11, 'near')} fill="url(#mtnNear)" />
      <path d={mountains(W * T, 1.0 * T, 0.5 * T, 7, 'far')} fill="#eef2f0" opacity="0.8" />
      <path d={`M0 ${(H - 1.2) * T} Q ${W * T * 0.3} ${(H - 2.4) * T} ${W * T * 0.6} ${(H - 1) * T} T ${W * T} ${(H - 1.8) * T} V ${H * T} H 0 Z`} fill="url(#river)" />
      <path d={`M0 ${(H - 1.2) * T} Q ${W * T * 0.3} ${(H - 2.4) * T} ${W * T * 0.6} ${(H - 1) * T} T ${W * T} ${(H - 1.8) * T}`} stroke="#d7c9a0" strokeWidth="3" fill="none" />
      <path className="shimmer" d={`M${2 * T} ${(H - 0.8) * T} h40 M${14 * T} ${(H - 1.1) * T} h60 M${30 * T} ${(H - 0.6) * T} h50 M${46 * T} ${(H - 0.9) * T} h40 M${58 * T} ${(H - 0.7) * T} h30`} stroke="#e6f4f8" strokeWidth="1.5" strokeLinecap="round" />
      {/* Demon Woods */}
      <g className="plot" onClick={open('woods')}>
      <rect x={L.woods.x * T} y={L.woods.y * T} width={L.woods.w * T} height={L.woods.h * T} fill="#4f6640" rx="40" opacity="0.7" />
      {Array.from({ length: 58 }, (_, i) => {
        const h = hash(`w${i}`);
        return { i, x: (L.woods.x + (h % 1000) / 1000 * L.woods.w) * T, y: (L.woods.y + 1 + ((h >>> 10) % 1000) / 1000 * (L.woods.h - 1)) * T, r: 9 + (h % 6) };
      }).sort((a, b) => a.y - b.y).map((t) => <Prop key={t.i} kind="darktree" x={t.x / T} y={t.y / T + 0.6} w={t.r * 0.23} flip={t.i % 2 === 1} />)}
      <ellipse className="mist" cx={(L.woods.x + L.woods.w / 2) * T} cy={(L.woods.y + L.woods.h / 2) * T} rx={L.woods.w * T * 0.55} ry={L.woods.h * T * 0.45} fill="url(#miasma)" />
      <Name x={(L.woods.x + L.woods.w / 2) * T} y={(L.woods.y + L.woods.h - 0.8) * T} className="big">Demon Woods<tspan className="more"> · hunting grounds</tspan></Name>
      </g>
      {/* Scattered trees */}
      {Array.from({ length: 74 }, (_, i) => {
        const h = hash(`t${i}`);
        const x = (h % W), y = ((h >>> 8) % H);
        const inC = x > L.c.x - 2 && x < L.c.x + L.c.w + 2 && y < L.c.y + L.c.h + 2;
        const inW = x > L.woods.x - 2 && y < L.woods.y + L.woods.h + 2;
        const inH = x > HILL.x - 1 && y > HILL.y - 1 && y < HILL.y + HILL.h + 2;
        const inL = Object.values(LANDS).some((p) => Math.abs(x - p.x) < 8 && Math.abs(y - p.y) < 6);
        if (inC || inW || inH || inL || (y > H - 8 && x > L.gate.x - 3) || y > H - 4 || y < 3 || Math.abs(x - L.gate.x) < 3) return null;
        return <Prop key={i} kind={(['pine', 'pine', 'bamboo', 'maple', 'blossom'] as const)[h % 5]} x={x} y={y} w={2.4 + (h % 4) * 0.25} flip={h % 2 === 1} />;
      })}
      <AncestralHill state={state} onOpen={() => onOpen('hill')} />
      <g className="plot" onClick={open('rift')}><Rift at={LANDS.rift} deep={state.calendar.some((c) => c.ref.startsWith('rift') && state.day >= c.opens && state.day < c.closes)} /></g>
      {/* Roads */}
      <path d={`M${L.gate.x * T} ${L.gate.y * T} V${(H - 5) * T} H${W * T}`} stroke="#a8936a" strokeWidth={T * 1.9} fill="none" strokeLinejoin="round" />
      <path d={`M${L.gate.x * T} ${L.gate.y * T} V${(H - 5) * T} H${W * T}`} stroke="#d6c59a" strokeWidth={T * 1.5} fill="none" strokeLinejoin="round" />
      <path d={`M${L.gate.x * T} ${L.gate.y * T} V${(H - 5) * T} H${W * T}`} stroke="#c4b083" strokeWidth="2" strokeDasharray="3 14" fill="none" />
      <path d={`M${L.gate.x * T} ${L.gate.y * T} ${L.trail.map((p) => `L${p.x * T} ${p.y * T}`).join(' ')}`} stroke="#b9a77a" strokeWidth="7" fill="none" strokeLinejoin="round" strokeLinecap="round" opacity="0.8" />
      {/* West road to the village, the lane up to the watchtower, and the mountain path to the rift */}
      {[`M${L.gate.x * T} ${(LANDS.village.y + 3) * T} H${(LANDS.village.x - 9) * T}`, `M${L.trail[0].x * T} ${L.trail[0].y * T} L${LANDS.tower.x * T} ${(LANDS.tower.y + 0.5) * T}`,
        `M${(LANDS.village.x - 5) * T} ${(LANDS.village.y - 4) * T} Q${8 * T} ${38 * T} ${18 * T} ${29 * T} T${LANDS.rift.x * T} ${(LANDS.rift.y + 3) * T}`].map((d) => (
        <g key={d} fill="none" strokeLinecap="round"><path d={d} stroke="#a8936a" strokeWidth="17" /><path d={d} stroke="#cdbb8e" strokeWidth="13" /></g>
      ))}
      <g className="plot" onClick={open('village')}><Village at={LANDS.village} houses={Math.min(9, 3 + Math.floor(state.renown / 60))} jobs={state.jobs.length} /></g>
      <g className="plot" onClick={open('market')}><Market at={LANDS.market} auction={state.calendar.some((c) => c.kind === 'auction' && state.day >= c.announce)} /></g>
      <g className="plot" onClick={open('tower')}><Watchtower at={LANDS.tower} /></g>
      {/* Courtyard */}
      <Grounds hall={b.hall} rank={state.sectRank ?? 0} fame={[50, 300].filter((n) => state.renown >= n).length} grove={(state.sectRank ?? 0) >= 1 || b.infirmary > 0} />
      <rect x={L.c.x * T} y={L.c.y * T} width={L.c.w * T} height={L.c.h * T} fill="url(#light)" />
      {b.wall ? (
        <g>
          <rect x={L.c.x * T} y={L.c.y * T} width={L.c.w * T} height={L.c.h * T} fill="none" stroke="#8c867a" strokeWidth={6 + b.wall * 1.5} />
          <rect x={L.c.x * T} y={L.c.y * T} width={L.c.w * T} height={L.c.h * T} fill="none" stroke="#3d4a47" strokeWidth="2.5" />
          {[[L.c.x, L.c.y], [L.c.x + L.c.w, L.c.y], [L.c.x, L.c.y + L.c.h], [L.c.x + L.c.w, L.c.y + L.c.h]].map(([cx, cy], i) => (
            <rect key={i} x={cx * T - 9} y={cy * T - 9} width="18" height="18" fill="#7a7468" stroke="#3d4a47" strokeWidth="2" />
          ))}
          {/* One more watchtower pair along the side walls per wall level after the first. */}
          {Array.from({ length: Math.max(0, b.wall - 1) }, (_, i) => {
            const fy = L.c.y + ((i + 1) * L.c.h) / b.wall;
            return [L.c.x, L.c.x + L.c.w].map((cx) => (
              <g key={`${i}-${cx}`}>
                <rect x={cx * T - 8} y={fy * T - 8} width="16" height="16" fill="#7a7468" stroke="#3d4a47" strokeWidth="2" />
                <path d={`M${cx * T - 10} ${fy * T - 8} l10 -8 l10 8 Z`} fill="#2c3e3a" stroke="#1f2522" />
              </g>
            ));
          })}
        </g>
      ) : (
        <g>
          <rect x={L.c.x * T} y={L.c.y * T} width={L.c.w * T} height={L.c.h * T} fill="none" stroke="#8a6a44" strokeWidth="2.5" />
          <rect x={L.c.x * T} y={L.c.y * T} width={L.c.w * T} height={L.c.h * T} fill="none" stroke="#5b4330" strokeWidth="5" strokeDasharray="2.5 22" />
        </g>
      )}
      {/* Paifang gate */}
      <g className="plot" onClick={open('gate')}>
      <rect x={(L.gate.x - 6) * T} y={(L.gate.y - 2.5) * T} width={12 * T} height={5 * T} fill="transparent" />
      {state.candidates.slice(0, 5).map((c, i) => <Hopeful key={c.id} d={c} x={L.gate.x + 3.4 + i * 1.7} y={L.gate.y + 2.6 + (i % 2) * 0.5} />)}
      <rect x={(L.gate.x - 1.9) * T} y={(L.gate.y - 1.1) * T} width="6" height={1.5 * T} fill="#a8322a" stroke="#1f2522" strokeWidth="0.8" />
      <rect x={(L.gate.x + 1.9) * T - 6} y={(L.gate.y - 1.1) * T} width="6" height={1.5 * T} fill="#a8322a" stroke="#1f2522" strokeWidth="0.8" />
      <path d={`M${(L.gate.x - 2.6) * T} ${(L.gate.y - 1.0) * T} q ${T * 0.4} ${-T * 0.1} ${T * 0.6} ${-T * 0.5} H${(L.gate.x + 2.0) * T} q ${T * 0.2} ${T * 0.4} ${T * 0.6} ${T * 0.5} Z`} fill="#2c3e3a" stroke="#1f2522" />
      <rect x={(L.gate.x - 0.9) * T} y={(L.gate.y - 1.05) * T} width={1.8 * T} height="7" fill="#e8c35a" stroke="#1f2522" strokeWidth="0.6" />
      <RankBanners s={state} gx={L.gate.x} gy={L.gate.y} />
      </g>
      <g className="plot" onClick={open('yard')}><rect x={L.yard.x * T} y={L.yard.y * T} width={L.yard.w * T} height={L.yard.h * T} fill="transparent" />
        {/* Above the yard: below it, the infirmary's bubble would cover it. */}
        <Name x={(L.yard.x + L.yard.w / 2) * T} y={L.yard.y * T - 5}>Training yard</Name></g>
      <g className="plot" onClick={open('store')}>
        <Wing kind="hall" x={L.store.x + L.store.w / 2} y={L.store.y + L.store.h} level={1} />
        <Name x={(L.store.x + L.store.w / 2 + 0.9) * T} y={(L.store.y + L.store.h) * T + 9}>📦 Storehouse</Name>
      </g>
      <Prosperity s={state} L={L} />
      {state.disciples.map((_, i) => {
        const m = mat(L, i);
        return <rect key={i} x={(m.x - 0.8) * T} y={(m.y - 0.3) * T} width={1.6 * T} height={1.1 * T} rx="3" fill="#b9a678" opacity="0.6" />;
      })}

      {(Object.keys(P) as BuildingId[]).filter((k) => k !== 'wall').map((k) => {
        const r = P[k];
        const lvl = b[k];
        if (cons?.building === k && lvl === 0) {
          const pct = 1 - cons.daysLeft / cons.total;
          return (
            <g key={k} className="plot" onClick={open(k)}>
              <rect x={r.x * T} y={r.y * T} width={r.w * T} height={r.h * T} fill="#d9c79a" stroke="#8a6a44" strokeDasharray="3 2" />
              <rect x={r.x * T} y={(r.y + r.h) * T + 3} width={r.w * T * pct} height="4" fill="#b8892d" />
              <Name x={(r.x + r.w / 2) * T} y={(r.y + r.h / 2) * T + 4}>🏗️ {BUILDINGS[k].label}</Name>
            </g>
          );
        }
        if (lvl === 0) {
          const lost = state.lost?.includes(k);
          const locked = canBuild(state, k);
          const cx = (r.x + r.w / 2) * T, cy = (r.y + r.h / 2) * T;
          return (
            <g key={k} opacity={locked ? 0.7 : 1} className="plot" onClick={open(k)}>
              <rect x={r.x * T} y={r.y * T} width={r.w * T} height={r.h * T} fill={lost ? '#6b5a44' : '#e9dcb8'} fillOpacity={lost ? 0.55 : locked ? 0 : 0.45} stroke={lost ? '#3b2a1c' : '#9c8f6e'} strokeDasharray="4 4" rx="3" />
              {lost && [[-28, 4, 20], [-8, -6, -35], [14, 6, 60], [28, -4, 10], [2, 14, -10]].map(([x, y, a], n) => <rect key={n} x={cx + x - 11} y={cy + y - 14} width="22" height="4" fill={n % 2 ? '#4a3323' : '#8a5a3a'} stroke="#2b1a12" strokeWidth="0.6" transform={`rotate(${a} ${cx + x} ${cy + y - 12})`} />)}
              <Name x={cx} y={cy + (lost ? 20 : 0)} className={locked ? 'dim' : ''}>{lost ? '🏚️' : locked ? '🔒' : '🔨'} {BUILDINGS[k].label}</Name>
              {!locked && <Name x={cx} y={cy + (lost ? 32 : 13)} className="more">{lost ? 'Tap to rebuild' : 'Tap to build'}</Name>}
            </g>
          );
        }
        if (k === 'array') {
          const cx = (r.x + 4) * T, cy = (r.y + 4) * T;
          return (
            <g key={k} className="plot" onClick={open(k)}>
              <circle cx={cx} cy={cy} r={3.6 * T} fill="transparent" />
              {Array.from({ length: lvl }, (_, i) => <circle key={i} cx={cx} cy={cy} r={(1.6 + i * 0.55) * T} fill="none" stroke="#2f6f62" strokeWidth="2" opacity={0.85 - i * 0.1} />)}
              <circle cx={cx} cy={cy} r="7" fill="#6fd0b8" className="glow" />
              <Name x={cx} y={(r.y + r.h) * T + 12}>Spirit Array · {lvl}</Name>
            </g>
          );
        }
        if (k === 'garden') {
          const cols = Math.floor(r.w), rows = Math.floor(r.h);
          // Special beds take the place of the herb rows under them.
          const covered = (c: number, w: number) => (state.beds ?? []).slice(0, bedCount(state)).some((b, i) => b && Math.abs(c + 0.5 - (1 + (i % 4) * 2)) < 1 && Math.abs(w + 0.5 - (i < 4 ? 1.3 : 3.5)) < 1.1);
          return (
            <g key={k} className="plot" onClick={open(k)}>
              <rect x={r.x * T} y={r.y * T} width={r.w * T} height={r.h * T} fill="#6b5233" rx="3" />
              {(state.beds ?? []).slice(0, bedCount(state)).map((b, i) => b && (
                <g key={`b${i}`} transform={`translate(${(r.x + 1 + (i % 4) * 2) * T} ${(r.y + (i < 4 ? 1.3 : 3.5)) * T})`}>
                  <rect x={-0.92 * T} y={-0.9 * T} width={1.84 * T} height={1.8 * T} rx="4" fill="#4a3620" stroke="#9c7b4d" strokeWidth="1.5" />
                  <text textAnchor="middle" y="6" fontSize={10 + 9 * Math.min(1, b.grown / PLANTS[b.plant].days)}>{ITEMS[b.plant].icon}</text>
                </g>
              ))}
              {Array.from({ length: cols * rows }, (_, i) => !covered(i % cols, Math.floor(i / cols)) && (
                <circle key={i} cx={(r.x + 0.5 + (i % cols)) * T} cy={(r.y + 0.5 + Math.floor(i / cols)) * T} r={2.5 + lvl * 0.6} fill="#7fb35a" />
              ))}
              <Name x={(r.x + r.w / 2) * T} y={(r.y + r.h) * T + 12}>Herb Garden · {lvl}</Name>
            </g>
          );
        }
        const label = (foot: number) => <Name x={(r.x + r.w / 2 + (k === 'hall' ? 3.4 : 0)) * T} y={foot * T + 9}>{k === 'hall' ? '' : `${BUILDINGS[k].icon} `}{BUILDINGS[k].label}{lvl > 1 ? ` · ${lvl}` : ''}</Name>;
        if (k === 'dorms') {
          return <g key={k} className="plot" onClick={open(k)}>{Array.from({ length: Math.max(1, lvl) }, (_, i) => <Wing key={i} kind="hall" x={r.x + r.w / 2} y={r.y + i * 3 + 2.8} level={1} />)}{label(r.y + (Math.max(1, lvl) - 1) * 3 + 2.8)}</g>;
        }
        const foot = r.y + r.h + (k === 'hall' ? 1.1 : 0.4);
        return (
          <g key={k} className="plot" onClick={open(k)}>
            {k === 'hall' ? <Hall x={r.x + r.w / 2} y={foot} level={lvl} /> : <Wing kind={k === 'talismanRoom' ? 'talisman' : k as 'library' | 'alchemy' | 'forge' | 'infirmary'} x={r.x + r.w / 2} y={foot} level={lvl} />}
            {label(foot)}
          </g>
        );
      })}
      {cons && b[cons.building] > 0 && (
        <Name x={(P[cons.building].x + P[cons.building].w / 2) * T} y={P[cons.building].y * T - 4}>🏗️ {Math.round((1 - cons.daysLeft / cons.total) * 100)}%</Name>
      )}

    </>
  );
});

export function WorldView({ state, progress, selected, onSelect, onOpen, cam, inset, follow, onTouch }: LandProps & {
  progress: number; selected: string | null; onSelect: (id: string | null) => void;
  cam: React.RefObject<CameraHandle | null>;
  inset: Pt;
  follow: string | null; onTouch: () => void;
}) {
  const [names, setNames] = useState<SVGGElement | null>(null);
  const L = layout(state);
  const P = L.plots;
  const trib = state.tribulation;
  const f = progress;
  const placed = place(state, L, f);
  const night = f < 0.08 || f > 0.92;
  const tint = night ? { color: '#0d1330', opacity: 0.28 } : f < 0.2 ? { color: '#ffb36b', opacity: 0.12 } : f > 0.8 ? { color: '#ff8247', opacity: 0.14 } : { color: '#fff4d0', opacity: 0.04 };
  const seen = follow ? placed.find((p) => p.d.id === follow)?.p : undefined;
  return (
    <NameLayer.Provider value={names}>
    <Camera ref={cam} world={{ x: 0, y: -SKY * T, w: W * T, h: (H + SKY) * T }} start={{ x: L.mid * T, y: (P.hall.y + 7.5) * T }} inset={inset}
      label={`${state.sectName} and its surroundings`} className="world" target={seen ? { x: seen.x * T, y: seen.y * T } : null} onTouch={onTouch} onTap={() => onSelect(null)}>
      <Land state={state} onOpen={onOpen} />
      {trib?.live && (
        <g>
          <ellipse cx={(P.array.x + 4) * T} cy={(P.array.y) * T} rx={7 * T} ry={2 * T} fill="#2b2f3a" opacity="0.75" className="cloud" />
          <path className="bolt" d={`M${(P.array.x + 4) * T} ${(P.array.y + 0.5) * T} l-8 22 h10 l-8 26`} stroke="#fff6a0" strokeWidth="4" fill="none" />
        </g>
      )}

      {/* Parties away: a marker on the road */}
      {state.parties.map((p, i) => {
        const label = p.kind === 'realm' ? SECRET_REALMS[p.target].label : p.kind === 'errand' ? 'Market errand' : p.title ?? 'Job';
        return (
          <g key={p.id} transform={`translate(${(W - 2) * T} ${(H - 8 - i * 2.2) * T})`}>
            <rect x={-190} y={-12} width={190} height={22} rx="6" fill="#fbf8f1" stroke="#1f2522" opacity="0.92" />
            <text x={-182} y={3} className="lbl">🗺️ {p.memberIds.length} · {label.slice(0, 22)} · {p.daysLeft}d</text>
          </g>
        );
      })}

      {/* Those further down stand in front. Whole tiles only, so the order changes seldom. */}
      {[...placed].sort((a, b) => Math.round(a.p.y) - Math.round(b.p.y) || (a.d.id < b.d.id ? -1 : 1)).map((pl) => (
        <g key={pl.d.id} onClick={(e) => { e.stopPropagation(); onSelect(pl.d.id); }} style={{ cursor: 'pointer' }}>
          <Figure {...pl} x={pl.p} day={state.day} selected={selected === pl.d.id} heir={state.heir === pl.d.id} />
        </g>
      ))}
      <PatriarchInSect state={state} x={P.hall.x - 0.4} y={P.hall.y + P.hall.h + 0.4} onOpen={() => onOpen('patriarch')} />
      <g ref={setNames} />
      <Omens state={state} gate={L.gate} hall={{ x: L.mid, y: P.hall.y + P.hall.h - 1 }} />
      <rect y={-SKY * T} width={W * T} height={(H + SKY) * T} fill={tint.color} opacity={tint.opacity} pointerEvents="none" style={{ transition: 'opacity 1.2s, fill 1.2s' }} />
      <Bubbles state={state} onOpen={onOpen} />
    </Camera>
    </NameLayer.Provider>
  );
}

/** Someone waiting outside, hoping to be taken in. */
function Hopeful({ d, x, y }: { d: Disciple; x: number; y: number }) {
  // Plain cloth: nobody has given them a robe yet.
  const painted = useFigure(artOf(d), 'stand', '#b8aa8c', WOODEN);
  return (
    <g transform={`translate(${x * T} ${y * T})`} className="hopeful">
      <ellipse cy="13" rx="8" ry="2.5" fill="#000" opacity="0.15" />
      {painted ? <Painted href={painted} art={artOf(d)} pose="stand" tall={40} /> : <>
      <path d="M-6 13 Q-6 -4 0 -4.5 Q6 -4 6 13 Z" fill="#b8aa8c" stroke="#1f2522" />
      <path d="M-5.6 4 H5.6" stroke={TALENTS[d.talent].color} strokeWidth="2.2" />
      <circle cy="-8" r="4.4" fill="#e9c9a5" stroke="#1f2522" />
      <path d="M-4.4 -9 Q0 -15 4.4 -9 Q0 -11 -4.4 -9" fill="#2b2420" />
      </>}
    </g>
  );
}

/** What needs the player, floating over the place where it can be done. They keep their size at any zoom. */
const Bubbles = memo(function Bubbles({ state, onOpen }: LandProps) {
  const L = layout(state);
  const spot = (id: PlaceId): Pt => {
    const p = placeSpot(state, id);
    if (id === 'gate') return { x: p.x + 5.5, y: p.y + 1.2 };
    if (id === 'hall') return { x: p.x + 5, y: L.plots.hall.y };
    return { x: p.x, y: p.y - (id === 'woods' || id === 'array' ? 0 : 2.4) };
  };
  return (
    <>
      {signals(state).map((b) => {
        const p = spot(b.place);
        const w = b.text ? 30 + b.text.length * 7.4 : 32;
        return (
          <g key={b.place} transform={`translate(${p.x * T} ${p.y * T})`} className={`bubble ${b.tone}`} role="button" aria-label={`${PLACES[b.place].label}: ${b.say}`} onClick={(e) => { e.stopPropagation(); onOpen(b.place); }}>
            <g className="keep"><g className="bob">
              <rect x={-w / 2 - 5} y="-45" width={w + 10} height="46" fill="transparent" />
              <path d={`M${-w / 2 + 14} -38 H${w / 2 - 14} a14 14 0 0 1 0 28 H6 L0 -2 L-6 -10 H${-w / 2 + 14} a14 14 0 0 1 0 -28 Z`} />
              <text y="-18.5" textAnchor="middle">{b.icon}{b.text ? ` ${b.text}` : ''}</text>
            </g></g>
          </g>
        );
      })}
    </>
  );
});
