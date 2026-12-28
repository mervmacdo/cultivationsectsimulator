// The sect grounds, laid out like a real mountain sect: everything hangs off one straight south-to-north
// axis. Gate, forecourt with its incense burner, spirit array, meditation court, then the Main Hall on its
// terrace. Paired halls face the axis; living quarters lie west, training and bamboo east; a lotus lake
// sits by the gate. Ornaments arrive with sect rank and renown so the grounds grow with the sect.
import { memo } from 'react';
import { hash, layout, T, type Layout } from './World';
import type { GameState } from '../../sim';

type XY = { x: number; y: number };
const at = (p: XY, k = 1) => `translate(${p.x * T} ${p.y * T}) scale(${k})`;

/** Twisted pine with flat cloud-like pads. */
export function Pine({ p, k = 1 }: { p: XY; k?: number }) {
  return (
    <g transform={at(p, k)}>
      <ellipse cx="4" cy="2" rx="17" ry="5" fill="#000" opacity="0.16" />
      <path d="M0 2 C-5 -8 5 -13 -2 -26 M0 -12 C6 -15 10 -16 13 -18 M-1 -8 L-11 -13" stroke="#5a3d28" strokeWidth="3" fill="none" strokeLinecap="round" />
      {[[-11, -15, 10], [13, -20, 10], [-3, -29, 12]].map(([x, y, r], i) => (
        <g key={i}>
          <ellipse cx={x} cy={y + 1.5} rx={r} ry={r * 0.45} fill="#24452f" />
          <ellipse cx={x - 1} cy={y - 1} rx={r * 0.85} ry={r * 0.36} fill="#3f6e48" />
          <ellipse cx={x - 2} cy={y - 2.4} rx={r * 0.45} ry={r * 0.16} fill="#6b9a63" />
        </g>
      ))}
    </g>
  );
}

const LEAF = {
  blossom: ['#d98fa6', '#f0b4c5', '#fbdde5'],
  maple: ['#a63d22', '#cf6231', '#eb9750'],
  green: ['#4c7440', '#6b9654', '#96bc74'],
} as const;

/** Round-crowned tree: blossom, red maple or plain green. */
export function Leafy({ p, k = 1, kind }: { p: XY; k?: number; kind: keyof typeof LEAF }) {
  const c = LEAF[kind];
  return (
    <g transform={at(p, k)}>
      <ellipse cx="3" cy="2" rx="14" ry="4.5" fill="#000" opacity="0.16" />
      <path d="M0 2 C-2 -5 2 -8 0 -16 M0 -8 L7 -15 M0 -6 L-7 -13" stroke="#5f4430" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      {[[-8, -15, 7.5], [8, -16, 7.5], [0, -22, 9], [0, -13, 7]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill={c[0]} />)}
      {[[-9, -17, 5.5], [7, -18, 5.5], [-1, -24, 6.5], [0, -15, 5]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill={c[1]} />)}
      {[[-10, -19, 2.4], [6, -20, 2.4], [-3, -27, 3], [2, -17, 2]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill={c[2]} />)}
      {kind !== 'green' && [[-9, 1], [6, 3], [11, 0], [-3, 4]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.1" fill={c[1]} />)}
    </g>
  );
}

function Bamboo({ p, k = 1 }: { p: XY; k?: number }) {
  return (
    <g transform={at(p, k)}>
      <ellipse cx="2" cy="1" rx="11" ry="3.5" fill="#000" opacity="0.14" />
      {[-7, -2, 3, 8].map((x, i) => (
        <g key={i}>
          <path d={`M${x} 1 Q${x + 1} -14 ${x + (i - 1.5) * 2.5} ${-28 - (i % 2) * 6}`} stroke={i % 2 ? '#6d9a4a' : '#557f3b'} strokeWidth="2" fill="none" />
          {[-12, -20, -28].map((y, j) => <path key={j} d={`M${x + (i - 1.5) * (j + 0.4)} ${y} l-7 3 l6 -5 l7 -2 l-4 4 Z`} fill={j % 2 ? '#7fae58' : '#5f8d43'} />)}
        </g>
      ))}
    </g>
  );
}

function Rocks({ p, k = 1 }: { p: XY; k?: number }) {
  return (
    <g transform={at(p, k)}>
      <ellipse cx="2" cy="2" rx="15" ry="4" fill="#000" opacity="0.16" />
      <path d="M-13 2 L-10 -7 L-6 -9 L-3 2 Z" fill="#8f958f" stroke="#4b514d" strokeWidth="0.8" />
      <path d="M-6 3 L-5 -14 L0 -21 L5 -16 L7 3 Z" fill="#a4aaa2" stroke="#4b514d" strokeWidth="0.8" />
      <path d="M0 -21 L5 -16 L7 3 L2 3 Z" fill="#7b827c" />
      <circle cx="-1" cy="-9" r="1.8" fill="#5e6560" />
      <path d="M5 3 L8 -6 L12 -4 L14 3 Z" fill="#959b94" stroke="#4b514d" strokeWidth="0.8" />
      <path d="M-12 2 q4 -4 8 0 M6 3 q3 -3 6 0" fill="#6b9654" />
    </g>
  );
}

function Lion({ p, flip, gold }: { p: XY; flip: boolean; gold: boolean }) {
  const c = gold ? '#dbb04a' : '#b9b6aa';
  return (
    <g transform={`${at(p)} scale(${flip ? -1 : 1} 1)`} stroke="#4a4740" strokeWidth="0.8">
      <rect x="-7" y="-3" width="14" height="6" fill="#8d897e" />
      <path d="M-5 -3 Q-7 -12 -1 -13 L4 -11 L4 -3 Z" fill={c} />
      <circle cx="2" cy="-14" r="5" fill={c} />
      <path d="M-3 -13 q-2 -3 1 -5 q2 -3 5 -1" fill="none" />
      <circle cx="4" cy="-15" r="0.8" fill="#1f2522" stroke="none" />
      <path d="M4 -12 h3" />
    </g>
  );
}

/** Bronze incense burner in the forecourt; smoke rises from it. */
function Censer({ p, k }: { p: XY; k: number }) {
  return (
    <g transform={at(p, k)}>
      <ellipse cx="0" cy="4" rx="13" ry="4.5" fill="#a9a08c" stroke="#7d7564" strokeWidth="0.8" />
      <path d="M-6 1 L-8 5 M6 1 L8 5 M0 2 V6" stroke="#4e3f22" strokeWidth="2.4" />
      <path d="M-9 -7 Q-10 2 0 3 Q10 2 9 -7 Z" fill="#7d6633" stroke="#3a2e16" strokeWidth="0.9" />
      <path d="M-9 -7 v-5 h3 v5 M9 -7 v-5 h-3 v5" fill="none" stroke="#7d6633" strokeWidth="1.8" />
      <ellipse cx="0" cy="-7" rx="9" ry="2.6" fill="#b3944c" stroke="#3a2e16" strokeWidth="0.8" />
      <circle className="smoke" cx="-1" cy="-13" r="3" fill="#e9e4d8" /><circle className="smoke s2" cx="2" cy="-15" r="2.5" fill="#e9e4d8" />
    </g>
  );
}

/** Lotus basin on a stone foot. */
function Basin({ p }: { p: XY }) {
  return (
    <g transform={at(p)}>
      <path d="M-9 -3 Q-7 5 0 5 Q7 5 9 -3 Z" fill="#6f8f98" stroke="#33494f" strokeWidth="0.8" />
      <ellipse cx="0" cy="-3" rx="9" ry="3.2" fill="#3f6f7f" stroke="#33494f" strokeWidth="0.8" />
      <ellipse cx="-3" cy="-3.4" rx="3.6" ry="1.5" fill="#6b9654" /><ellipse cx="4" cy="-2.6" rx="3" ry="1.3" fill="#7fae58" />
      <path d="M0 -4 q-4 -4 0 -7 q4 3 0 7" fill="#f2a9bd" stroke="#c9718a" strokeWidth="0.5" />
    </g>
  );
}

/** Six-sided pavilion on posts. */
function Pavilion({ p, k = 1, gold }: { p: XY; k?: number; gold: boolean }) {
  return (
    <g transform={at(p, k)}>
      <ellipse cx="0" cy="3" rx="25" ry="8" fill="#b8ad96" stroke="#847a66" strokeWidth="1" />
      <ellipse cx="0" cy="1" rx="22" ry="6" fill="#d5cab0" />
      {[-16, -6, 6, 16].map((x) => <rect key={x} x={x - 1.4} y="-20" width="2.8" height={Math.abs(x) > 10 ? 21 : 25} fill="#a8322a" stroke="#5a1a14" strokeWidth="0.5" />)}
      <path d="M-16 -4 H-6 M6 -4 H16" stroke="#7a2a20" strokeWidth="2" />
      <path d="M-27 -17 Q-17 -20 -12 -30 L0 -42 L12 -30 Q17 -20 27 -17 Q13 -13 0 -13 Q-13 -13 -27 -17 Z" fill="#34584e" stroke="#1f2522" strokeWidth="1" />
      <path d="M0 -42 L-9 -14 M0 -42 L9 -14 M0 -42 L0 -13" stroke="#1f3a33" strokeWidth="1" fill="none" />
      <circle cx="0" cy="-43" r="3" fill={gold ? '#f2c84b' : '#a8322a'} stroke="#1f2522" strokeWidth="0.7" />
    </g>
  );
}

/** Lotus lake with a rocky shore, koi, and from Rising Sect on a pavilion reached by a zigzag bridge. */
function Lake({ L, rank }: { L: Layout; rank: number }) {
  const shore = 'M-66 6 C-72 -20 -44 -36 -14 -32 C8 -46 52 -38 64 -14 C76 12 52 34 22 32 C2 42 -56 38 -66 6 Z';
  return (
    <g transform={at(L.pond)}>
      <path d={shore} fill="#b9ad8d" stroke="#8d8367" strokeWidth="2" transform="scale(1.07)" />
      <path d={shore} fill="url(#pondG)" stroke="#47788b" strokeWidth="1.2" />
      <path className="shimmer" d="M-44 12 h26 M8 22 h30 M20 -26 h22 M-30 -20 h18" stroke="#e6f4f8" strokeWidth="1.3" strokeLinecap="round" />
      {[[-46, -6], [-38, 2], [-50, 6], [-20, 24], [-10, 28], [2, 24], [46, 14], [54, 6]].slice(0, 4 + rank * 2).map(([a, c], i) => (
        <g key={i}>
          <ellipse cx={a} cy={c} rx="5" ry="2.6" fill={i % 2 ? '#6b9654' : '#4f7f4a'} />
          {i % 3 === 0 && <path d={`M${a} ${c - 1} q-4 -4 0 -7 q4 3 0 7`} fill="#f5b5c6" stroke="#c9718a" strokeWidth="0.5" />}
        </g>
      ))}
      {[[-26, 8], [-32, 14], [34, 24]].map(([a, c], i) => <path key={i} d={`M${a} ${c} q5 -3 9 0 l3 -2 v4 l-3 -2 q-4 3 -9 0`} fill={i % 2 ? '#fff3e4' : '#ea7a35'} />)}
      {rank >= 1 ? (
        <g>
          <path d="M-60 -24 L-34 -12 L-14 -16 L8 -2" stroke="#4d2a1c" strokeWidth="9" fill="none" strokeLinejoin="round" />
          <path d="M-60 -25 L-34 -13 L-14 -17 L8 -3" stroke="#b9583f" strokeWidth="6.5" fill="none" strokeLinejoin="round" />
          <path d="M-60 -29 L-34 -17 L-14 -21 L8 -7" stroke="#7a2a20" strokeWidth="1.6" fill="none" strokeLinejoin="round" />
          <Pavilion p={{ x: 20 / T, y: 2 / T }} k={0.95} gold={rank >= 3} />
        </g>
      ) : (
        <path d="M-60 -24 q14 6 24 20" stroke="#8d8367" strokeWidth="5" strokeDasharray="5 5" fill="none" />
      )}
      <Rocks p={{ x: -64 / T, y: 22 / T }} k={0.8} />
      <Rocks p={{ x: 62 / T, y: -18 / T }} k={0.75} />
    </g>
  );
}

/** Low white inner wall with a tiled cap and a round moon gate, closing off a side court. */
function InnerWall({ x, y0, y1, gate }: { x: number; y0: number; y1: number; gate: number }) {
  const seg = (a: number, b: number) => (
    <g>
      <rect x={x * T - 3} y={a * T} width="7" height={(b - a) * T} fill="#eee5d0" stroke="#8b8068" strokeWidth="0.7" />
      <rect x={x * T - 5} y={a * T - 3} width="8" height={(b - a) * T} fill="#3f4f4b" stroke="#1f2522" strokeWidth="0.6" />
      <path d={`M${x * T - 1} ${a * T} V${b * T - 4}`} stroke="#73857f" strokeWidth="1" strokeDasharray="3 2" />
    </g>
  );
  return (
    <g>
      {seg(y0, gate - 1.1)}
      {seg(gate + 1.1, y1)}
      {[-1.1, 1.1].map((d) => <rect key={d} x={x * T - 7} y={(gate + d) * T - 6} width="12" height="11" rx="2" fill="#a8322a" stroke="#1f2522" strokeWidth="0.8" />)}
    </g>
  );
}

function FlowerBed({ x, y, w, h, seed }: { x: number; y: number; w: number; h: number; seed: string }) {
  const c = ['#e58aa2', '#f4d35e', '#fff', '#b58bd6', '#e8693f'];
  return (
    <g>
      <rect x={x * T} y={y * T} width={w * T} height={h * T} rx="9" fill="#86a862" stroke="#b9ad90" strokeWidth="3" />
      {Array.from({ length: Math.round(w * h * 2.2) }, (_, i) => {
        const n = hash(`${seed}${i}`);
        return <circle key={i} cx={x * T + 6 + (n % 997) / 997 * (w * T - 12)} cy={y * T + 6 + ((n >>> 10) % 997) / 997 * (h * T - 12)} r="1.9" fill={c[n % c.length]} stroke="#4f7f4a" strokeWidth="0.6" />;
      })}
    </g>
  );
}

function Paved({ x, y, w, h, fill, r = 2 }: { x: number; y: number; w: number; h: number; fill: string; r?: number }) {
  return <rect x={x * T} y={y * T} width={w * T} height={h * T} rx={r} fill={fill} stroke="#a89a78" strokeWidth="2.5" />;
}

/** Everything lying on or growing from the ground inside the walls. Memoised: it only changes when the sect grows. */
export const Grounds = memo(function Grounds({ hall, rank, fame, grove }: { hall: number; rank: number; fame: number; grove: boolean }) {
  const L = layout({ buildings: { hall } } as GameState);
  const { c, mid, plots: P, yard } = L;
  const bottom = c.y + c.h;
  const right = c.x + c.w;
  const stone = rank === 0 ? '#d3c094' : 'url(#flag)';
  const west = c.x + 6.6, east = right - 6.8;
  const terrace = { x: P.hall.x - 1.3, y: P.hall.y + 1.5, w: P.hall.w + 2.6, h: P.hall.h - 0.2 };
  const court = { x: mid - 8.6, y: terrace.y + terrace.h + 0.7, w: 17.2, h: 8 };
  const ac = { x: P.array.x + 4, y: P.array.y + 4 };
  const sideY = P.library.y + P.library.h + 0.5;
  const wingY = P.talismanRoom.y + P.talismanRoom.h + 0.5;
  const bedW = court.x - west - 1.4;
  const trees = [
    // The full planting plan, in the order it is planted as rank and renown rise.
    <Pine key="p1" p={{ x: mid - 7.2, y: P.hall.y + 5.2 }} k={0.9} />, <Pine key="p2" p={{ x: mid + 7.2, y: P.hall.y + 5.2 }} k={0.9} />,
    <Leafy key="b1" kind="blossom" p={{ x: west + 2.2, y: court.y + 4 }} k={1.15} />, <Leafy key="m1" kind="maple" p={{ x: east - 2.2, y: court.y + 4 }} k={1.15} />,
    <Pine key="p3" p={{ x: mid - 4.6, y: bottom - 0.8 }} k={0.75} />, <Pine key="p4" p={{ x: mid + 4.6, y: bottom - 0.8 }} k={0.75} />,
    <Leafy key="b2" kind="blossom" p={{ x: right - 1.6, y: bottom - 5.6 }} />, <Leafy key="g1" kind="green" p={{ x: L.pond.x - 3.6, y: bottom - 0.6 }} k={0.8} />,
    <Leafy key="m2" kind="maple" p={{ x: mid - 6.2, y: ac.y + 3.4 }} k={0.85} />, <Leafy key="b3" kind="blossom" p={{ x: mid + 6, y: ac.y + 3.4 }} k={0.85} />,
    <Leafy key="b4" kind="blossom" p={{ x: west + 2.6, y: court.y + 6.7 }} k={0.8} />, <Leafy key="b5" kind="blossom" p={{ x: east - 2.6, y: court.y + 6.7 }} k={0.8} />,
  ];
  return (
    <g className="grounds">
      {/* Lawn, then paving: the axis and the courts are stone, the rest is garden. */}
      <rect x={c.x * T} y={c.y * T} width={c.w * T} height={c.h * T} fill={rank === 0 ? '#a9b67d' : '#9db776'} />
      {Array.from({ length: 70 }, (_, i) => {
        const n = hash(`gr${i}`);
        return <path key={i} d={`M${(c.x + 0.6 + (n % 991) / 991 * (c.w - 1.2)) * T} ${(c.y + 0.8 + ((n >>> 10) % 991) / 991 * (c.h - 1.4)) * T} l2 -5 l2 5 l2 -4 l1 4`} stroke="#7c9858" strokeWidth="1" fill="none" />;
      })}
      {/* Side paths from the axis to each hall and side court */}
      <Paved x={west - 1} y={sideY} w={east - west + 2} h={1.4} fill={stone} />
      <Paved x={west + 0.8} y={wingY} w={mid - west - 0.8} h={1.5} fill={stone} />
      <Paved x={mid} y={wingY} w={east - mid - 0.8} h={1.5} fill={stone} />
      <Paved x={mid - 1.7} y={terrace.y + terrace.h} w={3.4} h={bottom - terrace.y - terrace.h} fill={stone} />
      <Paved {...court} fill={stone} />
      <Paved x={mid - 8.6} y={bottom - 4.9} w={17.2} h={3.7} fill={stone} />
      {/* Carved centre strip along the axis */}
      <rect x={(mid - 0.55) * T} y={(terrace.y + terrace.h + 0.8) * T} width={1.1 * T} height={(bottom - terrace.y - terrace.h - 1.6) * T} fill={rank >= 3 ? '#f3ead2' : '#c7b78f'} stroke="#a08f66" strokeWidth="1" />
      <path d={`M${mid * T} ${(terrace.y + terrace.h + 1) * T} V${(bottom - 1) * T}`} stroke={rank >= 4 ? '#c9962a' : '#a08f66'} strokeWidth="4" strokeDasharray="2 7" />
      {/* Round platform for the spirit array */}
      <circle cx={ac.x * T} cy={ac.y * T} r={4.5 * T} fill="#b8ab88" /><circle cx={ac.x * T} cy={ac.y * T} r={4.25 * T} fill={rank === 0 ? '#d9c99f' : '#e9e0c9'} stroke="#988a66" strokeWidth="1.5" />
      <path d={`M${(ac.x - 4.2) * T} ${ac.y * T} h${8.4 * T} M${ac.x * T} ${(ac.y - 4.2) * T} v${8.4 * T}`} stroke="#b3a47d" strokeWidth="1.2" />
      {/* Terrace, balustrade and steps under the Main Hall */}
      <rect x={terrace.x * T} y={terrace.y * T} width={terrace.w * T} height={terrace.h * T} fill="#ddd3bb" stroke="#8d8268" strokeWidth="2" />
      <rect x={terrace.x * T} y={(terrace.y + terrace.h) * T} width={terrace.w * T} height="8" fill="#a79c82" stroke="#6f6650" strokeWidth="1" />
      <path d={`M${terrace.x * T} ${(terrace.y + terrace.h) * T - 5} H${(mid - 2) * T} M${(mid + 2) * T} ${(terrace.y + terrace.h) * T - 5} H${(terrace.x + terrace.w) * T}`} stroke="#f7f1e0" strokeWidth="5" strokeDasharray="7 2" />
      {[0, 1, 2, 3].map((i) => <rect key={i} x={(mid - 1.8) * T} y={(terrace.y + terrace.h) * T - 4 + i * 4} width={3.6 * T} height="4" fill={i % 2 ? '#cfc4a8' : '#efe7d3'} stroke="#8d8268" strokeWidth="0.6" />)}
      {/* Garden beds on both sides of the meditation court */}
      <FlowerBed x={west + 0.8} y={court.y + 1} w={bedW} h={5.6} seed="w" />
      <FlowerBed x={court.x + court.w + 0.7} y={court.y + 1} w={bedW} h={5.6} seed="e" />
      {/* Training yard: raked sand with weapon racks and practice posts */}
      <rect x={yard.x * T} y={yard.y * T} width={yard.w * T} height={yard.h * T} fill="#dfcd9f" stroke="#a48e5c" strokeWidth="3" rx="3" />
      {Array.from({ length: Math.floor(yard.h * 1.4) }, (_, i) => <path key={i} d={`M${(yard.x + 0.4) * T} ${(yard.y + 0.6 + i * 0.7) * T} h${(yard.w - 0.8) * T}`} stroke="#cdb982" strokeWidth="1" />)}
      <circle cx={(yard.x + yard.w / 2) * T} cy={(yard.y + yard.h / 2) * T} r={1.7 * T} fill="none" stroke="#b3362a" strokeWidth="2" opacity="0.5" />
      {[0.8, 1.9, 3].map((d) => (
        <g key={d} transform={at({ x: yard.x + d, y: yard.y + yard.h - 0.7 })} stroke="#4d3420">
          <path d="M0 0 V-18 M-5 -13 H5 M-4 -7 H5" strokeWidth="3" strokeLinecap="round" />
        </g>
      ))}
      <g transform={at({ x: yard.x + yard.w - 1.6, y: yard.y + 1.5 })} fill="none">
        <path d="M-14 0 V-12 M14 0 V-12 M-15 -9 H15 M-15 -2 H15" stroke="#6b3a24" strokeWidth="2.2" />
        <path d="M-9 1 L-7 -20 M-3 1 V-22 M3 1 L4 -20 M9 1 L10 -21" stroke="#c4ced3" strokeWidth="1.8" />
      </g>
      <text x={(yard.x + yard.w / 2) * T} y={(yard.y + yard.h) * T + 13} textAnchor="middle" className="lbl">Training yard</text>
      {/* Bamboo grove for quiet meditation */}
      {grove && (
        <g>
          <ellipse cx={(right - 3.3) * T} cy={(yard.y + yard.h + 5.4) * T} rx={3.1 * T} ry={3.2 * T} fill="#87a765" />
          {[[-5.7, 3.7], [-3.5, 3.3], [-1.2, 3.7], [-0.9, 7], [-5.8, 7]].slice(0, 3 + rank).map(([x, y], i) => <Bamboo key={i} p={{ x: right + x, y: yard.y + yard.h + y }} />)}
        </g>
      )}
      {rank >= 1 && <InnerWall x={west} y0={c.y + 0.6} y1={P.garden.y - 0.6} gate={sideY + 0.7} />}
      {rank >= 1 && <InnerWall x={east} y0={c.y + 0.6} y1={P.garden.y - 0.6} gate={sideY + 0.7} />}
      <Lake L={L} rank={rank} />
      {trees.slice(0, 4 + rank * 2 + Math.min(2, fame))}
      {rank >= 1 && [-7.6, 7.6].map((d) => <Basin key={d} p={{ x: mid + d, y: court.y + 0.8 }} />)}
      {rank >= 2 && [-7.6, 7.6].map((d) => <Basin key={d} p={{ x: mid + d, y: court.y + court.h - 0.7 }} />)}
      {rank >= 2 && [-1, 1].map((d) => <Lion key={d} p={{ x: mid + d * 2.6, y: terrace.y + terrace.h + 0.6 }} flip={d > 0} gold={rank >= 4} />)}
      {rank >= 1 && [-1, 1].map((d) => <Lion key={d} p={{ x: mid + d * 2.9, y: bottom + 1.1 }} flip={d > 0} gold={rank >= 4} />)}
      {rank >= 3 && [-5.4, 5.4].map((d) => <Rocks key={d} p={{ x: mid + d, y: ac.y - 2.6 }} k={0.9} />)}
      <Censer p={{ x: mid, y: bottom - 4.1 }} k={0.85 + rank * 0.12} />
    </g>
  );
});
