// Places outside the walls, each one a door into the game: the village (jobs), the market, the
// watchtower (the region map) and the rift in the mountain.
import { hash, T } from './World';
import { Name } from './Name';
import { Prop } from './sprites';

type XY = { x: number; y: number };
const at = (p: XY) => `translate(${p.x * T} ${p.y * T})`;

function Hut({ x, y, k = 1, roof }: { x: number; y: number; k?: number; roof: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <ellipse cx="6" cy="1" rx="30" ry="6" fill="#000" opacity="0.18" />
      <rect x="-20" y="-20" width="40" height="21" fill="#e6d8b8" stroke="#4a3323" strokeWidth="1.2" />
      <path d="M-20 -13 H20 M-10 -20 V1 M10 -20 V1" stroke="#8a6a44" strokeWidth="1.4" />
      <rect x="-5" y="-13" width="10" height="14" fill="#4a3323" />
      <path d="M-28 -17 Q-17 -24 -13 -38 H13 Q17 -24 28 -17 Q0 -22 -28 -17 Z" fill={roof} stroke="#2b1a12" strokeWidth="1.2" />
      <path d="M-13 -38 H13" stroke="#2b1a12" strokeWidth="3" strokeLinecap="round" />
    </g>
  );
}

/** Grows with the sect's name: people settle where they feel safe. */
export function Village({ at: p, houses, jobs }: { at: XY; houses: number; jobs: number }) {
  const spots = [[-60, -14], [4, -26], [64, -10], [-104, -40], [-32, -66], [36, -72], [100, -46], [-88, 4], [104, 4]];
  return (
    <g transform={at(p)}>
      <ellipse cy="-20" rx="150" ry="74" fill="#c8b98a" opacity="0.45" />
      {[[-128, 18], [-86, 34], [92, 32]].map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y})`}><rect width="38" height="22" rx="2" fill="#8d9f4e" stroke="#6b5233" strokeWidth="2" /><path d="M3 5 H35 M3 11 H35 M3 17 H35" stroke="#d9c25a" strokeWidth="2" strokeDasharray="3 2" /></g>
      ))}
      {spots.slice(0, houses).map(([x, y], i) => ({ x, y, i })).sort((a, b) => a.y - b.y).map(({ x, y, i }) => <Hut key={i} x={x} y={y} roof={['#a58a4c', '#8d7440', '#6f6a5c'][hash(`hut${i}`) % 3]} k={0.95} />)}
      {/* The notice board, one paper for each job */}
      <g transform="translate(-14 20)">
        <path d="M-20 8 V-22 M20 8 V-22" stroke="#4a3323" strokeWidth="3" /><rect x="-24" y="-24" width="48" height="22" fill="#8a5a3a" stroke="#2b1a12" />
        <path d="M-28 -23 L0 -34 L28 -23 Z" fill="#6f4a2c" stroke="#2b1a12" />
        {Array.from({ length: Math.min(4, jobs) }, (_, i) => <rect key={i} x={-20 + i * 10.5} y={-20 + (i % 2) * 2} width="8" height="13" fill="#f7efd9" stroke="#b23a2e" strokeWidth="0.8" />)}
      </g>
      <Name x={p.x * T} y={p.y * T + 46} className="big">Village · jobs board</Name>
    </g>
  );
}

export function Market({ at: p, auction }: { at: XY; auction: boolean }) {
  return (
    <g transform={at(p)}>
      <ellipse cy="-8" rx="142" ry="58" fill="#cdbb8e" opacity="0.6" />
      <Prop kind="pavilion" x={0} y={-0.6} w={5} />
      {[[-92, -6, '#b23a2e'], [-52, 20, '#c9962a'], [56, 20, '#3f7d6e'], [96, -6, '#6f62a8'], [-70, -44, '#c9962a'], [72, -44, '#b23a2e']].map(([x, y, c], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <ellipse cy="2" rx="22" ry="5" fill="#000" opacity="0.15" />
          <path d="M-16 0 V-22 M16 0 V-22" stroke="#4a3323" strokeWidth="2.4" /><rect x="-17" y="-11" width="34" height="11" fill="#8a5a3a" stroke="#2b1a12" />
          {[-10, -3, 4, 11].map((d, k) => <circle key={d} cx={d} cy="-13" r="3" fill={['#e58aa2', '#7fb35a', '#f4d35e', '#7fd6f0'][(k + i) % 4]} stroke="#2b1a12" strokeWidth="0.5" />)}
          <path d="M-22 -20 L-15 -33 H15 L22 -20 Z" fill={c as string} stroke="#2b1a12" /><path d="M-8 -33 L-11 -20 M0 -33 V-20 M8 -33 L11 -20" stroke="#fff6" strokeWidth="2" />
        </g>
      ))}
      {[-28, 28].map((x) => <g key={x} transform={`translate(${x} -46)`} className="lantern"><path d="M0 -10 V0" stroke="#2b1a12" /><ellipse cy="6" rx="6" ry="7" fill={auction ? '#ffcf6b' : '#c9362a'} stroke="#5c0f0f" /></g>)}
      <Name x={p.x * T} y={p.y * T + 46} className="big">Jade Lake market{auction ? ' · auction soon' : ''}</Name>
    </g>
  );
}

export function Watchtower({ at: p }: { at: XY }) {
  return (
    <g transform={at(p)}>
      <circle cy="-34" r="50" fill="transparent" />
      <ellipse cx="8" cy="8" rx="34" ry="8" fill="#000" opacity="0.18" />
      <path d="M-20 8 L-13 -44 H13 L20 8 Z" fill="#8a6a44" stroke="#2b1a12" strokeWidth="1.5" />
      <path d="M-18 -8 L15 -28 M18 -8 L-15 -28 M-16 -20 H16" stroke="#4a3323" strokeWidth="2" />
      <rect x="-20" y="-56" width="40" height="14" fill="#a8322a" stroke="#2b1a12" /><path d="M-14 -56 V-68 M14 -56 V-68" stroke="#4a3323" strokeWidth="3" />
      <path d="M-28 -66 Q-14 -72 0 -88 Q14 -72 28 -66 Q0 -71 -28 -66 Z" fill="#2c3e3a" stroke="#1f2522" strokeWidth="1.5" />
      <Name x={p.x * T} y={p.y * T + 24} className="big">Watchtower · region map</Name>
    </g>
  );
}

/** The crack in the mountain behind the sect. It shines while it is open. */
export function Rift({ at: p, deep }: { at: XY; deep: boolean }) {
  return (
    <g transform={at(p)}>
      <path d="M-150 44 L-112 -30 L-84 -52 L-52 -112 L-22 -96 L4 -138 L34 -92 L62 -78 L88 -34 L118 -12 L146 44 Q0 62 -150 44 Z" fill="#76817b" stroke="#4d5a55" strokeWidth="2" />
      <path d="M-52 -112 L-22 -96 L4 -138 L34 -92 L12 -78 L-6 -96 L-28 -70 Z" fill="#eef2f0" opacity="0.85" />
      <path d="M-112 -30 L-84 -52 L-70 -8 L-96 40 M34 -92 L48 -30 L36 10 M88 -34 L80 20" stroke="#59665f" strokeWidth="2" fill="none" />
      <ellipse cx="0" cy="8" rx="46" ry="58" fill={deep ? '#8fe6f2' : '#4a6c78'} opacity="0.4" className="glow" />
      <path d="M-22 48 L-26 14 L-10 -18 L-14 -44 L4 -24 L16 8 L10 26 L22 48 Z" fill="#0f1b24" stroke="#2b3a40" strokeWidth="2" />
      <path d="M-8 44 L-12 14 L0 -14 L6 12 L4 44 Z" fill={deep ? '#bff6ff' : '#3f7f92'} className="glow" />
      <Prop kind="pine" x={-6.4} y={3.4} w={2.8} /><Prop kind="pine" x={6} y={3.6} w={3} flip /><Prop kind="rock" x={3.4} y={3.5} w={1.4} />
      <Name x={p.x * T} y={p.y * T + 72} className="big">Bottomless Rift{deep ? ' · open' : ''}</Name>
    </g>
  );
}
