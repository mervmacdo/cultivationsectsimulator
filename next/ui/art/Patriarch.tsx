// The patriarch, and the hill where the dead lie. Both are drawn into the sect view.
import { REALMS, type GameState, type Patriarch } from '../../sim';
import { realmRobe } from './robe';
import { Painted, T } from './World';
import { useFigure } from './figures';
import { Name } from './Name';
import { Prop } from './sprites';

/** White hair and beard, a black mantle over a robe in the colour of their realm. */
export function PatriarchFigure({ p }: { p: Patriarch }) {
  const robe = realmRobe(p.realm, p.layer);
  const painted = useFigure('elder', 'stand', robe);
  if (painted) return (
    <g>
      <circle r="19" fill="#ffe9a8" opacity="0.25" className="aura" />
      <ellipse cy="13" rx="11" ry="3.5" fill="#000" opacity="0.2" />
      <Painted href={painted} art="elder" pose="stand" foot={14} tall={50} />
    </g>
  );
  return (
    <g>
      <circle r="19" fill="#ffe9a8" opacity="0.25" className="aura" />
      <ellipse cy="11" rx="13" ry="5" fill={robe} stroke="#1f2522" />
      <path d="M-10 11 Q-9 -6 0 -7 Q9 -6 10 11 Z" fill="#26242b" stroke="#111" />
      <path d="M-4 11 L-2.5 -5 H2.5 L4 11 Z" fill={robe} stroke="#1f2522" strokeWidth="0.7" />
      <path d="M-6.5 -14 Q-9 -2 -7 5 M6.5 -14 Q9 -2 7 5" stroke="#f4f1ea" strokeWidth="3" fill="none" strokeLinecap="round" />
      <circle cy="-13" r="6" fill="#e9c9a5" stroke="#1f2522" />
      <path d="M-6 -14 Q0 -24 6 -14 Q0 -17 -6 -14" fill="#f4f1ea" stroke="#8a857a" strokeWidth="0.6" />
      <path d="M-2.8 -9 Q0 3 2.8 -9 Q0 -7 -2.8 -9" fill="#f4f1ea" stroke="#8a857a" strokeWidth="0.5" />
      <circle cy="-22" r="2.6" fill="#e8c35a" stroke="#6b4a1f" strokeWidth="0.7" />
    </g>
  );
}

export function PatriarchInSect({ state, x, y, onOpen }: { state: GameState; x: number; y: number; onOpen: () => void }) {
  const p = state.patriarch;
  const shut = p.stance === 'seclusion' && p.hurt === 0;
  const text = p.hurt > 0 ? `🤕 wounded ${p.hurt}d` : shut ? '🚪 in seclusion' : p.stance === 'lecture' ? '📿 teaching' : `${REALMS[p.realm].label.split(' ')[0]} ${p.layer}`;
  return (
    <g transform={`translate(${x * T} ${y * T})`} onClick={(e) => { e.stopPropagation(); onOpen(); }} style={{ cursor: 'pointer' }}>
      <circle r="26" fill="transparent" />
      {shut || p.hurt > 0 ? (
        <g>
          <path d="M-17 14 V-10 Q0 -26 17 -10 V14 Z" fill="#6d6a63" stroke="#2b2a27" strokeWidth="1.5" />
          <path d="M-10 14 V-6 Q0 -16 10 -6 V14 Z" fill={p.hurt > 0 ? '#5a2a2a' : '#26303a'} stroke="#2b2a27" />
          <circle cy="3" r="5" fill={p.hurt > 0 ? '#c0594a' : '#8fe6d6'} className="glow" />
        </g>
      ) : (
        <g transform="scale(0.8)">
          {p.stance === 'lecture' && <circle r="24" fill="none" stroke="#e8c35a" strokeWidth="2" className="qiRing" />}
          <g transform="scale(1.35)"><PatriarchFigure p={p} /></g>
        </g>
      )}
      <Name x={x * T} y={y * T + 29}>🧙 You<tspan className="more"> · {text}</tspan></Name>
    </g>
  );
}

/** Where the hill lies: outside the walls, above the river. */
export const HILL = { x: 88, y: 39.5, w: 14, h: 7 };

export function AncestralHill({ state, onOpen }: { state: GameState; onOpen: () => void }) {
  const graves = (state.graves ?? []).slice(-21);
  const scars = state.scars?.length ?? 0;
  const { x, y, w, h } = HILL;
  const fresh = graves.some((g) => state.day - g.day <= 10);
  return (
    <g onClick={(e) => { e.stopPropagation(); onOpen(); }} style={{ cursor: 'pointer' }}>
      <ellipse cx={(x + w / 2) * T} cy={(y + h / 2) * T} rx={(w / 2) * T} ry={(h / 2) * T} fill="#7f9668" stroke="#5f7550" strokeWidth="2" />
      <ellipse cx={(x + w / 2) * T} cy={(y + h / 2 - 0.4) * T} rx={(w / 2 - 0.7) * T} ry={(h / 2 - 0.7) * T} fill="#92a878" />
      <Prop kind="pine" x={x + 1.1} y={y + 2.2} w={2.4} />
      <Prop kind="pine" x={x + w - 1.1} y={y + 2.2} w={2.4} flip />
      {scars > 0 && (
        <g transform={`translate(${(x + w / 2) * T} ${(y + 1.7) * T})`}>
          <rect x="-8" y="-26" width="16" height="28" rx="2" fill="#4a4744" stroke="#1f1d1b" strokeWidth="1.2" />
          {Array.from({ length: Math.min(7, scars) }, (_, i) => <path key={i} d={`M-4.5 ${-21 + i * 3.2} h9`} stroke="#c9584a" strokeWidth="1.4" />)}
        </g>
      )}
      {graves.map((g, i) => {
        const row = Math.floor(i / 7);
        const gx = (x + 1.9 + (i % 7) * 1.2) * T;
        const gy = (y + 2.7 + row * 1) * T;
        const k = 1 + ['qi', 'foundation', 'core', 'nascent', 'soul'].indexOf(g.d.realm) * 0.16;
        return (
          <g key={g.id} transform={`translate(${gx} ${gy}) scale(${k})`}>
            <path d="M-4.5 5 V-4 Q0 -10 4.5 -4 V5 Z" fill="#d9d5ca" stroke="#4d4a43" strokeWidth="1" />
            <path d="M0 -5 V3" stroke={g.killer ? '#b23a2e' : '#6b665c'} strokeWidth="1.3" />
            {g.rite === 'grand' && <circle cx="6.5" cy="3" r="2" fill="#ffcf6b" className="glow" />}
          </g>
        );
      })}
      {fresh && [0, 1].map((i) => <circle key={i} className={`smoke${i ? ' s2' : ''}`} cx={(x + w / 2) * T + i * 4} cy={(y + 3.4) * T} r="3" fill="#efeae0" />)}
      <Name x={(x + w / 2) * T} y={(y + h + 0.9) * T} className="big">Ancestral Hill{graves.length ? ` · ${state.graves!.length} at rest` : ''}</Name>
    </g>
  );
}

/** Danger you can see: enemy tents gathering across the road before an attack, and fires after a defeat. */
export function Omens({ state, gate, hall }: { state: GameState; gate: { x: number; y: number }; hall: { x: number; y: number } }) {
  const ev = state.events.find((e) => e.kind === 'raid' || e.kind === 'bandits' || e.kind === 'war');
  const id = state.war?.rival ?? ev?.ref;
  const color = state.rivals.find((r) => r.id === id)?.color ?? '#3a3632';
  const left = state.war ? state.war.next - state.day : ev ? ev.expires - state.day : null;
  const tents = left === null ? 0 : Math.max(2, 7 - Math.floor(left / 4));
  const burning = (state.scars ?? []).some((x) => state.day - x.day <= 12 && ['⚔️', '🐺', '🔥'].includes(x.icon));
  return (
    <g pointerEvents="none">
      {Array.from({ length: tents }, (_, i) => (
        <g key={i} transform={`translate(${(gate.x - 5 - i * 2.3) * T} ${(gate.y + 2.4 + (i % 2) * 0.7) * T})`}>
          <path d="M-11 7 L0 -11 L11 7 Z" fill={color} stroke="#1f1d1b" strokeWidth="1" />
          <path d="M-3 7 L0 -2 L3 7 Z" fill="#1f1d1b" />
          <path d="M0 -11 V-20 h8 l-2.5 3 l2.5 3 h-8" fill="#1f1d1b" stroke="#1f1d1b" />
          <circle cx="13" cy="6" r="3" fill="#ff9a3c" className="glow" />
        </g>
      ))}
      {burning && [[-4, 1], [3.4, 0], [-9, 9], [8, 10]].map(([dx, dy], i) => (
        <g key={i} transform={`translate(${(hall.x + dx) * T} ${(hall.y + dy) * T})`}>
          <path d="M-7 6 Q-9 -4 -2 -10 Q-1 -4 3 -14 Q10 -3 6 6 Z" fill="#e8632c" className="glow" />
          <path d="M-3 6 Q-4 0 0 -4 Q4 0 3 6 Z" fill="#ffd35a" />
          <circle className={`smoke${i % 2 ? ' s2' : ''}`} cy="-14" r="6" fill="#3a3632" />
        </g>
      ))}
    </g>
  );
}
