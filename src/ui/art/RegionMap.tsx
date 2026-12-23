// The valley map: home, the three gathering sites, parties on the road, and fogged lands
// that later tiers will open.
import type { GameState, SiteId } from '../../sim';
import { SITES } from '../../sim';

const INK = '#1f2522';
const HOME = { x: 120, y: 200 };
export const SITE_POS: Record<SiteId, { x: number; y: number }> = {
  mistyWoods: { x: 70, y: 120 },
  abandonedMine: { x: 175, y: 70 },
  beastRidge: { x: 300, y: 95 },
};

function Mtn({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-12 0 L0 -20 L12 0 Z" fill="#b7ab8c" stroke="#5b5242" strokeWidth="1.2" />
      <path d="M0 -20 L4 -9 L1 -11 L-2 -6 Z" fill="#f2ede1" />
    </g>
  );
}

function Tree({ x, y }: { x: number; y: number }) {
  return <path d={`M${x} ${y - 10} L${x + 5} ${y} L${x - 5} ${y} Z`} fill="#6d8f62" />;
}

export function RegionMap({ state, selected, onSelect }: { state: GameState; selected: SiteId | null; onSelect: (s: SiteId) => void }) {
  return (
    <svg viewBox="0 0 400 260" width="100%" role="img" aria-label="Map of the valley" className="map">
      <defs>
        <pattern id="fog" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="8" height="8" fill="#d8ceb4" />
          <line x1="0" y1="0" x2="0" y2="8" stroke="#c4b896" strokeWidth="3" />
        </pattern>
      </defs>
      <rect width="400" height="260" fill="#ebe2c9" />
      <path d="M-5 215 C 60 190, 110 240, 180 222 S 280 170, 405 200" stroke="#8fb3c0" strokeWidth="9" fill="none" />
      <path d="M-5 215 C 60 190, 110 240, 180 222 S 280 170, 405 200" stroke="#b9d2da" strokeWidth="3" fill="none" />
      {[[150, 52, 1.1], [215, 48, 0.9], [270, 70, 1.2], [345, 80, 1], [250, 45, 0.8]].map(([x, y, s], i) => (
        <Mtn key={i} x={x} y={y} s={s} />
      ))}
      {[[50, 132], [60, 140], [80, 136], [90, 128], [45, 118], [75, 146], [95, 142]].map(([x, y], i) => (
        <Tree key={i} x={x} y={y} />
      ))}
      {/* Fog: beyond the local valley */}
      <path d="M0 0 H400 V260 H0 Z M20 140 a 175 125 0 1 0 350 0 a 175 125 0 1 0 -350 0 Z" fill="url(#fog)" fillRule="evenodd" opacity="0.85" />
      <path d="M20 140 a 175 125 0 1 0 350 0 a 175 125 0 1 0 -350 0" fill="none" stroke="#5b5242" strokeWidth="1.5" strokeDasharray="6 4" />
      <text x="388" y="20" textAnchor="end" fontSize="10" fontFamily="Inter, sans-serif" fill="#3f382c">Fog lifts at Region tier (1,000 renown)</text>
      <g opacity="0.8">
        <circle cx="372" cy="230" r="5" fill="none" stroke="#3f382c" strokeWidth="1.5" />
        <text x="364" y="248" textAnchor="end" fontSize="10" fontFamily="Inter, sans-serif" fill="#3f382c">Rival sects: unknown</text>
      </g>

      {/* Routes and parties */}
      {(Object.keys(SITES) as SiteId[]).map((id) => (
        <line key={id} x1={HOME.x} y1={HOME.y} x2={SITE_POS[id].x} y2={SITE_POS[id].y} stroke="#b3362a" strokeWidth={selected === id ? 2.5 : 1.2} strokeDasharray="2 5" strokeLinecap="round" opacity={selected === id ? 1 : 0.5} />
      ))}
      {state.expeditions.map((e) => {
        const total = SITES[e.siteId].days;
        // Out for the first half, back for the second.
        const done = (total - e.daysLeft) / total;
        const t = done < 0.5 ? done * 2 : (1 - done) * 2;
        const p = SITE_POS[e.siteId];
        const x = HOME.x + (p.x - HOME.x) * t;
        const y = HOME.y + (p.y - HOME.y) * t;
        return (
          <g key={e.id} transform={`translate(${x} ${y})`}>
            <circle r="7" fill="#fbf8f1" stroke={INK} strokeWidth="1.5" />
            <text y="3.5" textAnchor="middle" fontSize="9" fontWeight="700" fontFamily="Inter, sans-serif" fill={INK}>{e.memberIds.length}</text>
          </g>
        );
      })}

      {/* Sites */}
      {(Object.keys(SITES) as SiteId[]).map((id) => {
        const p = SITE_POS[id];
        const on = selected === id;
        return (
          <g key={id} transform={`translate(${p.x} ${p.y})`} onClick={() => onSelect(id)} style={{ cursor: 'pointer' }}>
            <circle r="16" fill="transparent" />
            <circle r={on ? 8 : 6} fill="#f2ede1" stroke={on ? '#b3362a' : INK} strokeWidth="2.5" />
            <circle r="2.5" fill={on ? '#b3362a' : INK} />
            <text x="10" y="-4" fontSize="12" fontWeight="700" fontFamily="Spectral, Georgia, serif" fill={INK}>{SITES[id].label}</text>
            <text x="10" y="8" fontSize="9" fontFamily="Inter, sans-serif" fill="#3f382c">Danger {SITES[id].danger} · {SITES[id].days}d</text>
          </g>
        );
      })}

      <g transform={`translate(${HOME.x} ${HOME.y})`}>
        <rect x="-13" y="-13" width="26" height="26" rx="4" fill="#b3362a" transform="rotate(-4)" />
        <text y="6" textAnchor="middle" fontSize="17" fill="#fff" fontFamily="'Ma Shan Zheng', serif">宗</text>
        <text y="28" textAnchor="middle" fontSize="11" fontWeight="700" fontFamily="Spectral, Georgia, serif" fill={INK}>{state.sectName}</text>
      </g>
    </svg>
  );
}
