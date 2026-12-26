// The sect seen from above, colony-sim style. Everything is derived from the live state:
// the compound grows with the Main Hall, each building appears at its level, and every
// disciple walks to where their path and status put them. Movement is a CSS transition,
// so the simulation stays pure.
import { useState } from 'react';
import type { Disciple, GameState } from '../../sim';
import { BUILDINGS, DUTIES, PATHS, realmLabel, status } from '../../sim';
import { Portrait, RANK_LABEL, rankOf } from './Portrait';
import { statusText } from '../common';

const T = 16; // px per tile
const W = 44; // tiles
const H = 30;
const INK = '#1f2522';

function hash(s: string): number {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return h;
}

interface Rect { x: number; y: number; w: number; h: number }

/** Where everything sits, in tiles. Grows with building levels. */
function layout(s: GameState) {
  const hall = s.buildings.mainHall;
  const cw = Math.min(W - 6, 20 + hall * 3); // compound size
  const ch = Math.min(H - 7, 14 + hall * 2);
  const cx = Math.floor((W - cw) / 2);
  const cy = 3;
  const compound: Rect = { x: cx, y: cy, w: cw, h: ch };
  const gate = { x: cx + cw / 2, y: cy + ch };
  const hw = 5 + Math.min(hall, 6);
  const hh = 3 + Math.ceil(Math.min(hall, 6) / 2);
  const mainHall: Rect = { x: cx + cw / 2 - hw / 2, y: cy + 1.5, w: hw, h: hh };
  const dorms: Rect[] = Array.from({ length: Math.min(hall, 6) }, (_, i) => ({
    x: cx + 1.5,
    y: cy + 1.5 + i * 3.4,
    w: 4,
    h: 2.6,
  })).filter((r) => r.y + r.h < cy + ch - 1);
  const gardenRows = Math.min(10, 2 + s.buildings.herbGarden * 2);
  const arrayR0 = s.buildings.gatheringArray > 0 ? 1.8 + s.buildings.gatheringArray * 0.7 : 0;
  const garden: Rect = {
    x: cx + 7,
    y: cy + ch - 2 - gardenRows * 0.8,
    w: Math.max(3, Math.min(3 + s.buildings.herbGarden * 1.5, cw / 2 - 8 - arrayR0)),
    h: gardenRows * 0.8,
  };
  const alchemy: Rect = { x: cx + cw - 6.5, y: cy + 2, w: 5, h: 4 };
  const yard: Rect = { x: cx + cw - 8.5, y: cy + ch - 6.5, w: 7, h: 5 };
  const arrayR = arrayR0;
  const array = { x: cx + cw / 2, y: mainHall.y + mainHall.h + 3 + arrayR * 0.6, r: arrayR };
  return { compound, gate, mainHall, dorms, garden, alchemy, yard, array };
}

type Layout = ReturnType<typeof layout>;

/** Where a disciple stands right now, in tiles, plus whether they are visible. */
function spot(d: Disciple, s: GameState, L: Layout, index: number): { x: number; y: number; visible: boolean } {
  const h = hash(`${d.id}:${Math.floor(s.day / 2)}`);
  const jx = ((h % 100) / 100 - 0.5) * 2;
  const jy = (((h >>> 8) % 100) / 100 - 0.5) * 2;
  const st = status(d);
  if (st === 'expedition') return { x: L.gate.x + jx * 2, y: H + 1, visible: false };
  if (st === 'recovering') {
    const dorm = L.dorms[index % Math.max(L.dorms.length, 1)] ?? L.compound;
    return { x: dorm.x + dorm.w / 2 + jx * 0.8, y: dorm.y + dorm.h / 2, visible: true };
  }
  const inRect = (r: Rect) => ({ x: r.x + r.w / 2 + jx * (r.w / 2 - 0.6), y: r.y + r.h / 2 + jy * (r.h / 2 - 0.6), visible: true });
  switch (d.duty) {
    case 'guard':
      return { x: L.gate.x + (index % 2 ? 1.6 : -1.6), y: L.gate.y + 0.8, visible: true };
    case 'guardian':
      return { x: L.mainHall.x + L.mainHall.w / 2 + jx * 4, y: L.mainHall.y + L.mainHall.h + 2.2, visible: true };
    case 'hunt':
      return { x: L.gate.x + jx * 8, y: Math.min(H - 1.5, L.gate.y + 4 + Math.abs(jy) * 3), visible: true };
    case 'herbs':
      return inRect(L.garden);
    case 'alchemy':
      return { x: L.alchemy.x + L.alchemy.w / 2 + jx * 2, y: L.alchemy.y + L.alchemy.h + 0.8, visible: true };
    case 'training':
      return inRect(L.yard);
    case 'artifacts':
      return { x: L.yard.x + L.yard.w + 0.8, y: L.yard.y + 1 + Math.abs(jy) * 2, visible: true };
    case 'talismans':
      return { x: L.mainHall.x + L.mainHall.w / 2 + jx * 3, y: L.mainHall.y + L.mainHall.h + 1, visible: true };
    case 'scrolls':
      return { x: L.mainHall.x - 0.8, y: L.mainHall.y + L.mainHall.h / 2 + jy * 1.5, visible: true };
    case 'cultivate':
      break;
  }
  switch (d.path) {
    case 'sword':
    case 'body':
      return inRect(L.yard);
    case 'alchemy':
      return s.buildings.alchemyRoom > 0
        ? { x: L.alchemy.x + L.alchemy.w / 2 + jx * 2, y: L.alchemy.y + L.alchemy.h + 0.8, visible: true }
        : inRect(L.garden);
    case 'formation':
      if (L.array.r > 0) {
        const a = (h % 360) * (Math.PI / 180);
        return { x: L.array.x + Math.cos(a) * L.array.r * 0.9, y: L.array.y + Math.sin(a) * L.array.r * 0.9, visible: true };
      }
      return inRect({ x: L.array.x - 3, y: L.array.y - 1, w: 6, h: 3 });
    case 'beast':
      return { x: L.gate.x + 5 + jx * 3, y: L.gate.y + 2.5 + jy, visible: true };
    case 'talisman':
      return { x: L.mainHall.x + L.mainHall.w / 2 + jx * 3, y: L.mainHall.y + L.mainHall.h + 1, visible: true };
  }
}

function Roof({ r, color, label, level }: { r: Rect; color: string; label: string; level?: number }) {
  const x = r.x * T, y = r.y * T, w = r.w * T, h = r.h * T;
  const stripes = Math.floor(w / 6);
  return (
    <g>
      <rect x={x + 3} y={y + 4} width={w} height={h} fill="#000" opacity="0.18" rx="2" />
      <rect x={x} y={y} width={w} height={h} fill={color} rx="2" />
      {Array.from({ length: stripes }, (_, i) => (
        <line key={i} x1={x + 3 + i * 6} y1={y + 2} x2={x + 3 + i * 6} y2={y + h - 2} stroke="#000" opacity="0.12" />
      ))}
      <line x1={x + 4} y1={y + h / 2} x2={x + w - 4} y2={y + h / 2} stroke="#c9a54a" strokeWidth="2" />
      <text x={x + w / 2} y={y + h + 10} textAnchor="middle" fontSize="8" fontFamily="Inter, sans-serif" fill={INK}>
        {label}
        {level ? ` ${level}` : ''}
      </text>
    </g>
  );
}

function Site({ r, days, total }: { r: Rect; days: number; total: number }) {
  const x = r.x * T, y = r.y * T, w = r.w * T, h = r.h * T;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill="#e8dcbc" opacity="0.7" stroke="#7b4a2c" strokeDasharray="4 3" />
      <path d={`M${x} ${y} L${x + w} ${y + h} M${x + w} ${y} L${x} ${y + h}`} stroke="#7b4a2c" opacity="0.5" />
      <rect x={x} y={y - 6} width={w} height="4" fill="#ddd3bf" />
      <rect x={x} y={y - 6} width={w * (1 - days / total)} height="4" fill="#b8862b" />
    </g>
  );
}

export function TopDownSect({ state, buildDaysTotal }: { state: GameState; buildDaysTotal: number }) {
  const [zoom, setZoom] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const L = layout(state);
  const b = state.buildings;
  const c = state.construction;
  const { compound: K } = L;
  const sel = state.disciples.find((d) => d.id === picked) ?? null;
  const recoveringIndex = new Map(state.disciples.filter((d) => status(d) === 'recovering').map((d, i) => [d.id, i]));

  // Deterministic scenery: trees outside the walls, grass tufts.
  const trees: [number, number][] = [];
  for (let i = 0; i < 70; i++) {
    const h = hash(`tree${i}`);
    const x = (h % (W * 10)) / 10;
    const y = ((h >>> 10) % (H * 10)) / 10;
    const inside = x > K.x - 1.5 && x < K.x + K.w + 1.5 && y > K.y - 1.5 && y < K.y + K.h + 3;
    if (!inside && y < H - 3.5) trees.push([x, y]);
  }
  const away = state.disciples.filter((d) => status(d) === 'expedition').length;

  return (
    <div>
      <div className="tdTools">
        <span className="muted small">
          {state.disciples.length - away} at home{away ? ` · ${away} away` : ''}. Tap a disciple.
        </span>
        <button onClick={() => setZoom((z) => !z)}>{zoom ? 'Fit' : 'Zoom in'}</button>
      </div>
      <div className={`tdWrap ${zoom ? 'zoom' : ''}`}>
        <svg viewBox={`0 0 ${W * T} ${H * T}`} className="topdown" role="img" aria-label={`${state.sectName} seen from above`}>
          <rect width={W * T} height={H * T} fill="#9cb07a" />
          {Array.from({ length: 120 }, (_, i) => {
            const h = hash(`g${i}`);
            return <circle key={i} cx={(h % (W * T))} cy={((h >>> 11) % (H * T))} r={2 + (h % 3)} fill="#8ea56c" />;
          })}
          {/* mountains along the top edge, river along the bottom */}
          <path d={`M0 0 H${W * T} V22 ${Array.from({ length: 12 }, (_, i) => `L${W * T - i * 60 - 30} ${i % 2 ? 30 : 16}`).join(' ')} L0 26 Z`} fill="#8b8d83" />
          <path d={`M0 ${H * T - 26} C 160 ${H * T - 40}, 300 ${H * T - 10}, 440 ${H * T - 28} S 640 ${H * T - 18}, ${W * T} ${H * T - 30} V${H * T} H0 Z`} fill="#7fa6b4" />
          <path d={`M0 ${H * T - 20} C 160 ${H * T - 34}, 300 ${H * T - 4}, 440 ${H * T - 22} S 640 ${H * T - 12}, ${W * T} ${H * T - 24}`} stroke="#b9d2da" strokeWidth="3" fill="none" />
          {trees.map(([x, y], i) => (
            <g key={i}>
              <circle cx={x * T + 2} cy={y * T + 3} r="7" fill="#000" opacity="0.15" />
              <circle cx={x * T} cy={y * T} r="7" fill="#4f7a45" />
              <circle cx={x * T - 2} cy={y * T - 2} r="3" fill="#6d9a5c" />
            </g>
          ))}

          {/* road from the gate to the river ford */}
          <path d={`M${L.gate.x * T} ${L.gate.y * T} L${L.gate.x * T} ${H * T}`} stroke="#c9b48a" strokeWidth="14" />
          {/* courtyard */}
          <rect x={K.x * T} y={K.y * T} width={K.w * T} height={K.h * T} fill="#d9cba6" />
          <path d={`M${L.gate.x * T} ${L.gate.y * T} V${(L.mainHall.y + L.mainHall.h) * T}`} stroke="#cdbb92" strokeWidth="18" />
          {/* walls, or a fence before the hall is upgraded */}
          {b.mainHall >= 2 ? (
            <g fill="none" stroke="#efe6d2" strokeWidth="6">
              <path d={`M${(L.gate.x - 1.5) * T} ${(K.y + K.h) * T} H${K.x * T} V${K.y * T} H${(K.x + K.w) * T} V${(K.y + K.h) * T} H${(L.gate.x + 1.5) * T}`} />
              <path d={`M${(L.gate.x - 1.5) * T} ${(K.y + K.h) * T} H${K.x * T} V${K.y * T} H${(K.x + K.w) * T} V${(K.y + K.h) * T} H${(L.gate.x + 1.5) * T}`} stroke="#3d5a55" strokeWidth="2" transform="translate(0 -3)" />
            </g>
          ) : (
            <path d={`M${(L.gate.x - 1.5) * T} ${(K.y + K.h) * T} H${K.x * T} V${K.y * T} H${(K.x + K.w) * T} V${(K.y + K.h) * T} H${(L.gate.x + 1.5) * T}`} fill="none" stroke="#7b4a2c" strokeWidth="2" strokeDasharray="2 4" />
          )}
          {b.mainHall >= 2 && (
            <g>
              <rect x={(L.gate.x - 1.7) * T} y={(K.y + K.h) * T - 6} width="7" height="12" fill="#b3362a" />
              <rect x={(L.gate.x + 1.7) * T - 7} y={(K.y + K.h) * T - 6} width="7" height="12" fill="#b3362a" />
            </g>
          )}

          {/* herb garden */}
          {b.herbGarden > 0 && (
            <g>
              <rect x={L.garden.x * T} y={L.garden.y * T} width={L.garden.w * T} height={L.garden.h * T} fill="#8a6a44" />
              {Array.from({ length: Math.round(L.garden.h / 0.8) }, (_, r) =>
                Array.from({ length: Math.floor(L.garden.w * 1.6) }, (_, k) => (
                  <circle key={`${r}-${k}`} cx={L.garden.x * T + 5 + k * 10} cy={L.garden.y * T + 6 + r * 12.8} r="3" fill="#7fb069" />
                )),
              )}
              <text x={(L.garden.x + L.garden.w / 2) * T} y={(L.garden.y + L.garden.h) * T + 10} textAnchor="middle" fontSize="8" fontFamily="Inter, sans-serif" fill={INK}>Herb garden {b.herbGarden}</text>
            </g>
          )}
          {/* training yard */}
          <rect x={L.yard.x * T} y={L.yard.y * T} width={L.yard.w * T} height={L.yard.h * T} fill="#e6d7a8" stroke="#b9a56f" />
          {[0, 1, 2].map((i) => (
            <rect key={i} x={(L.yard.x + 1 + i * 2) * T} y={(L.yard.y + 0.6) * T} width="4" height="10" fill="#7b4a2c" />
          ))}
          <text x={(L.yard.x + L.yard.w / 2) * T} y={(L.yard.y + L.yard.h) * T + 10} textAnchor="middle" fontSize="8" fontFamily="Inter, sans-serif" fill={INK}>Training yard</text>

          {/* spirit gathering array */}
          {L.array.r > 0 && (
            <g className="array">
              <circle cx={L.array.x * T} cy={L.array.y * T} r={L.array.r * T} fill="#9fd3c4" opacity="0.35" stroke="#2f6f62" strokeWidth="2" strokeDasharray="6 4" />
              <circle cx={L.array.x * T} cy={L.array.y * T} r={L.array.r * T * 0.6} fill="none" stroke="#2f6f62" strokeWidth="1.5" />
              <path d={`M${L.array.x * T} ${(L.array.y - L.array.r * 0.6) * T} l${L.array.r * 0.52 * T} ${L.array.r * 0.9 * T} h${-L.array.r * 1.04 * T} Z`} fill="none" stroke="#2f6f62" strokeWidth="1.5" />
            </g>
          )}

          {/* buildings */}
          <Roof r={L.mainHall} color="#2c3a37" label="Main Hall" level={b.mainHall} />
          {L.dorms.map((r, i) => (
            <Roof key={i} r={r} color="#6b5a3e" label={i === 0 ? 'Dorms' : ''} />
          ))}
          {b.alchemyRoom > 0 && (
            <g>
              <Roof r={L.alchemy} color="#7a4b2a" label="Alchemy" level={b.alchemyRoom} />
              <circle cx={(L.alchemy.x + L.alchemy.w - 1) * T} cy={(L.alchemy.y + 0.8) * T} r="4" fill="#3b3a35" />
              <circle className="smoke" cx={(L.alchemy.x + L.alchemy.w - 0.6) * T} cy={(L.alchemy.y + 0.1) * T} r="6" fill="#e6ebe8" opacity="0.7" />
            </g>
          )}
          {c && (() => {
            const r =
              c.building === 'mainHall' ? L.mainHall
              : c.building === 'alchemyRoom' ? L.alchemy
              : c.building === 'herbGarden' ? L.garden
              : { x: L.array.x - 2.5, y: L.array.y - 1.5, w: 5, h: 3 };
            return <Site r={r} days={c.daysLeft} total={buildDaysTotal} />;
          })()}

          {/* disciples */}
          {state.disciples.map((d, i) => {
            const p = spot(d, state, L, recoveringIndex.get(d.id) ?? i);
            const rank = rankOf(d);
            const robe = rank === 'core' ? '#ffffff' : rank === 'inner' ? '#eef1ef' : '#d6d0c2';
            const hair = ['#1f2522', '#3a2a1e', '#2b2b33'][hash(d.id) % 3];
            const on = picked === d.id;
            return (
              <g
                key={d.id}
                className="walker"
                style={{ transform: `translate(${p.x * T}px, ${p.y * T}px) scale(1.4)`, opacity: p.visible ? 1 : 0 }}
                onClick={() => setPicked(on ? null : d.id)}
              >
                <circle r="11" fill="transparent" />
                {on && <circle r="10" fill="none" stroke="#b3362a" strokeWidth="2" />}
                <ellipse cx="1.5" cy="2" rx="6" ry="4" fill="#000" opacity="0.2" />
                <ellipse rx="6.5" ry="5" fill={robe} stroke={PATHS[d.path].color} strokeWidth="2" />
                <circle r="3.6" fill={hair} />
                {d.injuryDays > 0 && <path d="M5 -9 h5 M7.5 -11.5 v5" stroke="#b3362a" strokeWidth="2" />}
                {d.path === 'beast' && <ellipse cx="9" cy="4" rx="4" ry="2.5" fill="#8a8f96" />}
                <text y="15" textAnchor="middle" fontSize="7" fontFamily="Inter, sans-serif" fill={INK}>{d.name.split(' ')[1] ?? d.name}</text>
              </g>
            );
          })}
        </svg>
      </div>
      {sel && (
        <div className="tdInfo">
          <div className="portrait"><Portrait d={sel} size={60} /></div>
          <div>
            <strong>{sel.name}</strong> <span className="muted small">{PATHS[sel.path].label} · {RANK_LABEL[rankOf(sel)]}</span>
            <div className="small">{realmLabel(sel)} · {statusText(sel)} · {DUTIES[sel.duty].icon} {DUTIES[sel.duty].label}</div>
            <div className="small muted">{PATHS[sel.path].description}</div>
          </div>
        </div>
      )}
      {c && <p className="muted small">Building {BUILDINGS[c.building].label}: {c.daysLeft} days left.</p>}
    </div>
  );
}
