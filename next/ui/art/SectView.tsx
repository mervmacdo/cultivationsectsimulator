// The sect from above. Buildings appear on their plots as you build them; disciples go
// where their post and mood take them. Tap a disciple to see what they are thinking.
import { useState } from 'react';
import type { BuildingId, Disciple, GameState } from '../../sim';
import { BUILDINGS, POSTS, TALENTS } from '../../sim';
import { Portrait } from './Portrait';
import { Kit, QiBar, activityText } from '../common';

const T = 16;
const W = 40;
const H = 28;
interface Rect { x: number; y: number; w: number; h: number }

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

function layout(s: GameState) {
  const hall = s.buildings.hall;
  const cw = Math.min(36, 22 + hall * 2);
  const ch = Math.min(24, 15 + hall * 1.5);
  const c: Rect = { x: (W - cw) / 2, y: 2, w: cw, h: ch };
  const plots: Record<BuildingId, Rect> = {
    hall: { x: c.x + cw / 2 - 4, y: c.y + 1, w: 8, h: 4 + Math.min(2, hall * 0.4) },
    library: { x: c.x + cw / 2 - 10, y: c.y + 1.5, w: 5, h: 3.5 },
    alchemy: { x: c.x + cw / 2 + 5, y: c.y + 1.5, w: 5, h: 3.5 },
    dorms: { x: c.x + 1, y: c.y + 1, w: 4, h: ch * 0.55 },
    array: { x: c.x + cw / 2 - 3, y: c.y + ch * 0.45 - 3, w: 6, h: 6 },
    garden: { x: c.x + 1.5, y: c.y + ch - 6, w: 7, h: 4.5 },
    forge: { x: c.x + cw - 7.5, y: c.y + ch - 6, w: 6, h: 4 },
    talismanRoom: { x: c.x + cw - 5.5, y: c.y + 1, w: 4.5, h: 4 },
    wall: c,
  };
  const yard: Rect = { x: c.x + cw / 2 + 4, y: c.y + ch * 0.42, w: Math.max(6, cw / 2 - 10), h: 5 };
  const gate = { x: c.x + cw / 2, y: c.y + ch };
  return { c, plots, yard, gate };
}
type L = ReturnType<typeof layout>;

function spot(s: GameState, d: Disciple, L: L, i: number): { x: number; y: number; lying?: boolean } | null {
  if (d.partyId) return null;
  const h = hash(`${d.id}:${Math.floor(s.day / 2)}`);
  const jx = ((h % 100) / 100 - 0.5) * 2;
  const jy = (((h >>> 8) % 100) / 100 - 0.5) * 2;
  const P = L.plots;
  const inR = (r: Rect) => ({ x: r.x + r.w / 2 + jx * (r.w / 2 - 0.5), y: r.y + r.h / 2 + jy * (r.h / 2 - 0.5) });
  const below = (r: Rect) => ({ x: r.x + r.w / 2 + jx * (r.w / 2), y: r.y + r.h + 0.9 });
  if (d.activity === 'tribulation') return { x: P.array.x + 3, y: P.array.y + 3 };
  if (d.activity === 'resting') return { x: P.dorms.x + P.dorms.w / 2 + jx, y: P.dorms.y + 1 + ((i * 1.7) % P.dorms.h), lying: true };
  if (d.activity === 'idle') return { x: L.c.x + L.c.w * 0.3 + jx * 3, y: L.c.y + L.c.h * 0.7 + jy };
  switch (d.post) {
    case 'gate': return { x: L.gate.x + (i % 2 ? 1.6 : -1.6), y: L.gate.y + 0.2 };
    case 'guardian': return { x: L.gate.x + jx * 5, y: L.gate.y - 2 };
    case 'gardener': return inR(P.garden);
    case 'alchemist': return below(P.alchemy);
    case 'smith': return { x: P.forge.x - 0.8, y: P.forge.y + 1 + Math.abs(jy) * 2 };
    case 'scripture': return below(P.library);
    case 'talisman': return below(P.talismanRoom);
    case 'formation': {
      const a = (h % 360) * (Math.PI / 180);
      return { x: P.array.x + 3 + Math.cos(a) * 3.6, y: P.array.y + 3 + Math.sin(a) * 3.6 };
    }
    case 'instructor': return { x: L.yard.x - 0.8, y: L.yard.y + L.yard.h / 2 };
    case 'hunter':
    case 'scout': return { x: L.gate.x + 6 + jx * 6, y: Math.min(H - 1, L.gate.y + 2 + Math.abs(jy) * 2) };
    case 'steward': return below(P.hall);
    default: return inR(L.yard);
  }
}

function Roof({ r, color, label, level }: { r: Rect; color: string; label: string; level: number }) {
  const x = r.x * T, y = r.y * T, w = r.w * T, h = r.h * T;
  return (
    <g>
      <rect x={x + 3} y={y + 4} width={w} height={h} fill="#000" opacity="0.18" rx="2" />
      <rect x={x} y={y} width={w} height={h} fill={color} rx="2" />
      <line x1={x} y1={y + h / 2} x2={x + w} y2={y + h / 2} stroke="#000" opacity="0.25" strokeWidth="2" />
      {Array.from({ length: Math.floor(w / 7) }, (_, i) => (
        <line key={i} x1={x + 4 + i * 7} y1={y + 2} x2={x + 4 + i * 7} y2={y + h - 2} stroke="#000" opacity="0.1" />
      ))}
      <text x={x + w / 2} y={y + h + 10} textAnchor="middle" fontSize="8.5" fill="#3f382c" fontFamily="Inter, sans-serif">
        {label}{level > 1 ? ` ${level}` : ''}
      </text>
    </g>
  );
}

function Plot({ r, label }: { r: Rect; label: string }) {
  return (
    <g opacity="0.7">
      <rect x={r.x * T} y={r.y * T} width={r.w * T} height={r.h * T} fill="none" stroke="#9c8f6e" strokeDasharray="3 3" rx="2" />
      <text x={(r.x + r.w / 2) * T} y={(r.y + r.h / 2) * T + 3} textAnchor="middle" fontSize="8" fill="#7a6f55" fontFamily="Inter, sans-serif">{label}</text>
    </g>
  );
}

const ROOF: Record<BuildingId, string> = {
  hall: '#2c3e3a', library: '#4b3f63', alchemy: '#7a4a24', dorms: '#6b5a44', array: '#2f6f62', garden: '#5d7d3f',
  forge: '#4a4a4a', talismanRoom: '#8a6a1f', wall: '#777',
};

export function SectView({ state }: { state: GameState }) {
  const [sel, setSel] = useState<string | null>(null);
  const [zoom, setZoom] = useState(false);
  const L = layout(state);
  const P = L.plots;
  const b = state.buildings;
  const cons = state.construction;
  const trib = state.tribulation;
  const away = state.disciples.filter((d) => d.partyId).length;
  const selected = state.disciples.find((d) => d.id === sel);
  const walled = b.wall > 0;

  return (
    <div className="sectView">
      <div className="tdTools">
        <span className="muted small">
          {state.disciples.length - away} at home{away ? ` · ${away} away` : ''}. Tap a disciple to hear their thoughts.
        </span>
        <button onClick={() => setZoom((z) => !z)}>{zoom ? 'Fit' : 'Zoom in'}</button>
      </div>
      <div className={`tdWrap ${zoom ? 'zoom' : ''}`}>
        <svg viewBox={`0 0 ${W * T} ${H * T}`} className="topdown" role="img" aria-label={`${state.sectName} from above`}>
          <defs>
            <pattern id="grass" width="32" height="32" patternUnits="userSpaceOnUse">
              <rect width="32" height="32" fill="#9fb27e" />
              <path d="M4 8 l2 -3 l2 3 M20 22 l2 -3 l2 3 M26 6 l1.5 -2 l1.5 2" stroke="#86996a" strokeWidth="1" fill="none" />
            </pattern>
            <pattern id="flag" width="16" height="16" patternUnits="userSpaceOnUse">
              <rect width="16" height="16" fill="#e2d6b8" />
              <path d="M0 0 H16 M0 8 H16 M8 0 V8 M0 8 V16 M12 8 V16" stroke="#cdbf9c" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width={W * T} height={H * T} fill="url(#grass)" />
          <path d={`M0 ${(H - 1.5) * T} Q ${W * T * 0.3} ${(H - 2.5) * T} ${W * T * 0.6} ${(H - 1.2) * T} T ${W * T} ${(H - 2) * T} V ${H * T} H 0 Z`} fill="#8fb3c0" />
          <path d={`M0 0 H${W * T} V${T * 1.2} Q ${W * T * 0.5} ${T * 2.2} 0 ${T * 1.2} Z`} fill="#7f8a7a" />
          {Array.from({ length: 26 }, (_, i) => {
            const h = hash(`tree${i}`);
            const x = (h % W) * T;
            const y = ((h >>> 8) % H) * T;
            const inside = x > (L.c.x - 1) * T && x < (L.c.x + L.c.w + 1) * T && y < (L.c.y + L.c.h + 4) * T;
            if (inside || y > (H - 3) * T) return null;
            return <circle key={i} cx={x} cy={y} r={7 + (h % 4)} fill="#5f7e4c" stroke="#4b6a3c" />;
          })}
          {/* Path to the gate */}
          <rect x={(L.gate.x - 0.8) * T} y={L.gate.y * T} width={1.6 * T} height={(H - L.gate.y) * T} fill="#c9b98f" />
          {/* Courtyard */}
          <rect x={L.c.x * T} y={L.c.y * T} width={L.c.w * T} height={L.c.h * T} fill="url(#flag)" />
          <rect x={L.c.x * T} y={L.c.y * T} width={L.c.w * T} height={L.c.h * T} fill="none"
            stroke={walled ? '#6f6a60' : '#8a6a44'} strokeWidth={walled ? 4 + b.wall : 2} strokeDasharray={walled ? undefined : '5 3'} />
          <rect x={(L.gate.x - 1.2) * T} y={(L.gate.y - 0.3) * T} width={2.4 * T} height={0.6 * T} fill="#b23a2e" />
          {/* Training yard */}
          <rect x={L.yard.x * T} y={L.yard.y * T} width={L.yard.w * T} height={L.yard.h * T} fill="#d8c79e" stroke="#b9a678" rx="3" />
          <text x={(L.yard.x + L.yard.w / 2) * T} y={(L.yard.y + L.yard.h) * T + 10} textAnchor="middle" fontSize="8.5" fill="#3f382c" fontFamily="Inter, sans-serif">Training yard</text>

          {(Object.keys(P) as BuildingId[]).filter((k) => k !== 'wall').map((k) => {
            const r = P[k];
            const lvl = b[k];
            if (cons?.building === k && lvl === 0) {
              const pct = 1 - cons.daysLeft / cons.total;
              return (
                <g key={k}>
                  <rect x={r.x * T} y={r.y * T} width={r.w * T} height={r.h * T} fill="#d9c79a" stroke="#8a6a44" strokeDasharray="2 2" />
                  <rect x={r.x * T} y={(r.y + r.h) * T + 2} width={r.w * T * pct} height="3" fill="#b8892d" />
                  <text x={(r.x + r.w / 2) * T} y={(r.y + r.h / 2) * T + 3} textAnchor="middle" fontSize="8" fill="#5b4a2c">🏗️ {BUILDINGS[k].label}</text>
                </g>
              );
            }
            if (lvl === 0) return <Plot key={k} r={r} label={`+ ${BUILDINGS[k].label}`} />;
            if (k === 'array') {
              const cx = (r.x + 3) * T, cy = (r.y + 3) * T;
              return (
                <g key={k}>
                  {Array.from({ length: lvl }, (_, i) => (
                    <circle key={i} cx={cx} cy={cy} r={(1.4 + i * 0.4) * T} fill="none" stroke="#2f6f62" strokeWidth="1.5" opacity={0.8 - i * 0.1} />
                  ))}
                  <circle cx={cx} cy={cy} r="5" fill="#6fd0b8" className="glow" />
                </g>
              );
            }
            if (k === 'garden') {
              return (
                <g key={k}>
                  <rect x={r.x * T} y={r.y * T} width={r.w * T} height={r.h * T} fill="#6b5233" rx="2" />
                  {Array.from({ length: Math.floor(r.w) * Math.floor(r.h) }, (_, i) => (
                    <circle key={i} cx={(r.x + 0.5 + (i % Math.floor(r.w))) * T} cy={(r.y + 0.5 + Math.floor(i / Math.floor(r.w))) * T} r={2 + lvl * 0.6} fill="#7fb35a" />
                  ))}
                  <text x={(r.x + r.w / 2) * T} y={(r.y + r.h) * T + 10} textAnchor="middle" fontSize="8.5" fill="#3f382c" fontFamily="Inter, sans-serif">Herb Garden {lvl > 1 ? lvl : ''}</text>
                </g>
              );
            }
            if (k === 'dorms') {
              return (
                <g key={k}>
                  {Array.from({ length: lvl }, (_, i) => (
                    <Roof key={i} r={{ x: r.x, y: r.y + i * 2.6, w: r.w, h: 2 }} color={ROOF.dorms} label={i === lvl - 1 ? 'Dorms' : ''} level={0} />
                  ))}
                </g>
              );
            }
            return <Roof key={k} r={r} color={ROOF[k]} label={BUILDINGS[k].label} level={lvl} />;
          })}
          {cons && b[cons.building] > 0 && (
            <text x={(P[cons.building].x + P[cons.building].w / 2) * T} y={P[cons.building].y * T - 3} textAnchor="middle" fontSize="9">🏗️ {Math.round((1 - cons.daysLeft / cons.total) * 100)}%</text>
          )}

          {/* Tribulation clouds */}
          {trib && (
            <g className="tribCloud">
              <ellipse cx={(P.array.x + 3) * T} cy={(P.array.y - 1) * T} rx={5 * T} ry={1.6 * T} fill="#2b2f3a" opacity="0.75" />
              {trib.day - state.day <= 1 && (
                <path className="bolt" d={`M${(P.array.x + 3) * T} ${(P.array.y - 0.5) * T} l-6 16 h8 l-6 18`} stroke="#fff6a0" strokeWidth="3" fill="none" />
              )}
            </g>
          )}

          {/* Disciples */}
          {state.disciples.map((d, i) => {
            const p = spot(state, d, L, i);
            if (!p) return null;
            const on = sel === d.id;
            const col = TALENTS[d.talent].color;
            return (
              <g key={d.id} className="walker" style={{ transform: `translate(${p.x * T}px, ${p.y * T}px)` }} onClick={() => setSel(on ? null : d.id)}>
                <circle r="12" fill="transparent" />
                {on && <circle r="10" fill="none" stroke="#b23a2e" strokeWidth="2" />}
                <g transform={`scale(1.4)${p.lying ? ' rotate(90)' : ''}`}>
                  <ellipse cx="0" cy="4" rx="5.5" ry="6" fill={col} stroke="#1f2522" strokeWidth="1" />
                  <circle cx="0" cy="-3" r="3.6" fill="#e9c9a5" stroke="#1f2522" strokeWidth="1" />
                  {d.realm !== 'qi' && <circle r="9" fill="none" stroke="#f1d27a" strokeWidth="1.2" opacity="0.8" />}
                </g>
                <text y="22" textAnchor="middle" fontSize="9" fill="#1f2522" fontFamily="Inter, sans-serif" fontWeight="600">{d.name.split(' ')[1]}</text>
                {d.activity === 'idle' && <text x="7" y="-8" fontSize="8">💤</text>}
                {d.activity === 'resting' && <text x="7" y="-8" fontSize="8">🤕</text>}
              </g>
            );
          })}
        </svg>
      </div>
      {selected && (
        <div className="tdInfo">
          <div className="portrait"><Portrait d={selected} size={64} /></div>
          <div>
            <strong>{selected.name}</strong> <span className="muted small">{POSTS[selected.post].icon} {POSTS[selected.post].label}</span>
            <div className="small">{activityText(selected)}</div>
            <div className="thought">“{selected.thought}”</div>
            <QiBar d={selected} />
            <Kit d={selected} />
          </div>
        </div>
      )}
    </div>
  );
}
