// The sect's home, drawn from the live state: every building level, the current
// construction, and where each disciple is right now.
import type { BuildingId, GameState } from '../../sim';
import { BUILDINGS, PATHS, status } from '../../sim';
import { rankOf } from './Portrait';

const INK = '#1f2522';
const WALL = '#efe6d2';
const WOOD = '#7b4a2c';
const ROOF = '#2c3a37';
const SEAL = '#b3362a';
const GOLD = '#b8862b';

function Hall({ x, y, tiers, scale }: { x: number; y: number; tiers: number; scale: number }) {
  const parts = [];
  let yy = 0;
  for (let i = 0; i < tiers; i++) {
    const bw = 70 - i * 10;
    const bh = 20;
    const rw = bw + 14;
    parts.push(
      <g key={i}>
        <rect x={-bw / 2 + 6} y={yy - bh} width={bw - 12} height={bh} fill={WALL} stroke={WOOD} strokeWidth="1.5" />
        {i === 0 && <rect x="-7" y={yy - 15} width="14" height="15" fill={SEAL} />}
        <path
          d={`M${-rw / 2} ${yy - bh} Q${-rw / 2 + 8} ${yy - bh - 6} ${-rw / 2 + 14} ${yy - bh - 10} L${rw / 2 - 14} ${yy - bh - 10} Q${rw / 2 - 8} ${yy - bh - 6} ${rw / 2} ${yy - bh} Q0 ${yy - bh + 4} ${-rw / 2} ${yy - bh} Z`}
          fill={ROOF}
        />
      </g>,
    );
    yy -= bh + 10;
  }
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <rect x="-46" y="0" width="92" height="7" fill="#b9ad94" />
      {parts}
      <line x1="0" y1={yy} x2="0" y2={yy - 10} stroke={GOLD} strokeWidth="2.5" />
      <circle cx="0" cy={yy - 11} r="3" fill={GOLD} />
    </g>
  );
}

function Hut({ x, y, s = 1, roof = '#8a7a52' }: { x: number; y: number; s?: number; roof?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-20" y="-18" width="40" height="22" fill={WALL} stroke={WOOD} strokeWidth="1.5" />
      <path d="M-27 -16 L0 -36 L27 -16 Z" fill={roof} />
      <rect x="-5" y="-8" width="10" height="12" fill={WOOD} />
    </g>
  );
}

function Scaffold({ x, y, w, h, label }: { x: number; y: number; w: number; h: number; label: string }) {
  return (
    <g>
      <rect x={x - w / 2} y={y - h} width={w} height={h} fill="none" stroke={WOOD} strokeWidth="1.5" strokeDasharray="3 2" />
      <path d={`M${x - w / 2} ${y} L${x + w / 2} ${y - h} M${x + w / 2} ${y} L${x - w / 2} ${y - h}`} stroke={WOOD} strokeWidth="1" />
      <rect x={x - 34} y={y - h - 20} width="68" height="15" rx="3" fill="#fff4dc" stroke={GOLD} />
      <text x={x} y={y - h - 9} textAnchor="middle" fontSize="9" fontFamily="Inter, sans-serif" fill={INK}>
        {label}
      </text>
    </g>
  );
}

function Person({ x, y, robe, trim, hurt }: { x: number; y: number; robe: string; trim: string; hurt: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(1.6)`}>
      <circle cx="0" cy="-11" r="3" fill="#f1d5b5" />
      <path d="M-4 -7 L4 -7 L5 2 L-5 2 Z" fill={robe} stroke={trim} strokeWidth="1" />
      {hurt && <path d="M5 -14 h4 M7 -16 v4" stroke="#a3402f" strokeWidth="1.5" />}
    </g>
  );
}

// Where building sites sit in the scene.
const SPOT: Record<BuildingId, { x: number; y: number; w: number; h: number }> = {
  mainHall: { x: 200, y: 170, w: 80, h: 60 },
  gatheringArray: { x: 200, y: 196, w: 90, h: 14 },
  herbGarden: { x: 51, y: 216, w: 64, h: 42 },
  alchemyRoom: { x: 330, y: 186, w: 50, h: 36 },
};

export function SectScene({ state }: { state: GameState }) {
  const b = state.buildings;
  const c = state.construction;
  const hallTiers = Math.min(b.mainHall, 6);
  const hallScale = Math.min(1.15, 125 / (hallTiers * 30 + 25));
  const home = state.disciples.filter((d) => status(d) !== 'expedition');
  const away = state.disciples.length - home.length;
  const arrayR = b.gatheringArray > 0 ? 34 + b.gatheringArray * 8 : 0;

  // Cultivators sit in a ring around the array (or the yard); the injured rest by the huts.
  const cultivators = home.filter((d) => status(d) === 'cultivating');
  const resting = home.filter((d) => status(d) === 'recovering');
  const ringR = Math.max(arrayR, 40);
  const people = [
    ...cultivators.map((d, i) => {
      const t = Math.PI * (0.15 + (0.7 * (i + 0.5)) / Math.max(cultivators.length, 1));
      return { d, x: 200 + Math.cos(t) * ringR * 1.05, y: 200 + Math.sin(t) * ringR * 0.32 + 6 };
    }),
    ...resting.map((d, i) => ({ d, x: 120 + (i % 4) * 12, y: 228 + Math.floor(i / 4) * 12 })),
  ];

  return (
    <svg viewBox="0 0 400 250" width="100%" role="img" aria-label={`${state.sectName}: the sect grounds`} className="scene">
      <rect width="400" height="250" fill="#e3ebe6" />
      <g opacity="0.9">
        <ellipse cx="70" cy="40" rx="26" ry="8" fill="#fff" />
        <ellipse cx="330" cy="30" rx="22" ry="7" fill="#fff" />
      </g>
      <path d="M0 140 L60 70 L110 115 L170 40 L240 110 L300 55 L360 105 L400 80 L400 250 L0 250 Z" fill="#c9d6cf" />
      <path d="M0 175 L70 125 L130 160 L210 110 L290 155 L350 125 L400 145 L400 250 L0 250 Z" fill="#a9bdb4" />
      <path d="M0 185 Q200 168 400 185 L400 250 L0 250 Z" fill="#cdbf98" />

      {b.mainHall >= 2 && (
        <g>
          <rect x="30" y="222" width="340" height="9" fill={WALL} stroke="#b9ad94" />
          <rect x="28" y="218" width="344" height="5" fill="#3d5a55" />
          <g transform="translate(200 236)">
            <rect x="-18" y="-26" width="5" height="26" fill={SEAL} />
            <rect x="13" y="-26" width="5" height="26" fill={SEAL} />
            <path d="M-26 -28 Q0 -34 26 -28 L24 -24 Q0 -29 -24 -24 Z" fill={INK} />
          </g>
        </g>
      )}

      {Array.from({ length: Math.max(0, b.mainHall - 1) }, (_, i) => (
        <Hut key={i} x={[130, 270, 108, 292, 150, 250][i % 6]} y={[198, 198, 210, 210, 212, 212][i % 6]} s={0.7} />
      ))}

      {b.herbGarden > 0 &&
        Array.from({ length: Math.min(8, b.herbGarden * 2) }, (_, i) => (
          <rect key={i} x={22} y={176 + i * 5} width={58} height="3" rx="1.5" fill="#6d9a5c" />
        ))}

      {arrayR > 0 && (
        <g className="array">
          <ellipse cx="200" cy="200" rx={arrayR} ry={arrayR * 0.32} fill="#7fc2b0" opacity="0.3" stroke="#2f6f62" strokeWidth="1.5" strokeDasharray="4 3" />
          <ellipse cx="200" cy="200" rx={arrayR * 0.55} ry={arrayR * 0.18} fill="none" stroke="#2f6f62" strokeWidth="1" />
        </g>
      )}

      <Hall x={200} y={170} tiers={hallTiers} scale={hallScale} />

      {b.alchemyRoom > 0 && (
        <g transform="translate(330 186)">
          <rect x="-16" y="-18" width="32" height="18" fill={WALL} stroke={WOOD} />
          <path d="M-22 -17 L0 -32 L22 -17 Z" fill="#6b4a2a" />
          <rect x="7" y="-40" width="6" height="12" fill="#5b5a52" />
          <path className="smoke" d="M10 -42 q-6 -8 2 -14 q8 -6 0 -14" stroke="#b8c4bf" strokeWidth="3" fill="none" />
          {b.alchemyRoom > 1 && <text x="0" y="12" textAnchor="middle" fontSize="9" fontFamily="Inter, sans-serif" fill={INK}>Lv {b.alchemyRoom}</text>}
        </g>
      )}

      {b.mainHall === 1 && (
        <g>
          {Array.from({ length: 16 }, (_, i) => (
            <line key={i} x1={30 + i * 22} y1="224" x2={30 + i * 22} y2="236" stroke={WOOD} strokeWidth="2" />
          ))}
          <line x1="30" y1="228" x2="360" y2="228" stroke={WOOD} strokeWidth="1.5" />
        </g>
      )}

      {c && (
        <Scaffold
          x={SPOT[c.building].x}
          y={SPOT[c.building].y}
          w={SPOT[c.building].w}
          h={SPOT[c.building].h}
          label={`${BUILDINGS[c.building].label.split(' ').slice(-2).join(' ')}: ${c.daysLeft}d`}
        />
      )}

      {people.map(({ d, x, y }) => {
        const rank = rankOf(d);
        const robe = rank === 'core' ? '#ffffff' : rank === 'inner' ? '#eef1ef' : '#d6d0c2';
        return <Person key={d.id} x={x} y={y} robe={robe} trim={PATHS[d.path].color} hurt={d.injuryDays > 0} />;
      })}

      {away > 0 && (
        <g>
          <rect x="8" y="8" width="108" height="18" rx="4" fill="#fbf8f1" opacity="0.92" />
          <text x="16" y="21" fontSize="11" fontFamily="Inter, sans-serif" fill={INK}>
            {away} away on expedition
          </text>
        </g>
      )}
    </svg>
  );
}
