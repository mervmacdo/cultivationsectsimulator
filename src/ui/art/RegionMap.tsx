// The valley map: home, gathering sites (found as renown grows), the market, rival sects,
// parties on the road, and the fog that lifts at Region tier.
import type { GameState, RivalId, SiteId } from '../../sim';
import { MARKET_RENOWN, SITES, relationLabel } from '../../sim';

const INK = '#1f2522';
const SUB = '#3f382c';
const W = 600;
const H = 400;
const HOME = { x: 270, y: 245 };
export const SITE_POS: Record<SiteId, { x: number; y: number }> = {
  mistyWoods: { x: 170, y: 190 },
  ghostBamboo: { x: 140, y: 290 },
  abandonedMine: { x: 300, y: 140 },
  sunkenTomb: { x: 390, y: 310 },
  beastRidge: { x: 430, y: 160 },
  crimsonMarsh: { x: 70, y: 80 },
  thunderPeak: { x: 540, y: 60 },
};
const MARKET = { x: 220, y: 345 };
export const RIVAL_POS: Record<RivalId, { x: number; y: number }> = {
  bloodMoon: { x: 560, y: 225 },
  azureSword: { x: 420, y: 45 },
  hundredHerb: { x: 40, y: 135 },
};
const FONT = 'Inter, sans-serif';
const SERIF = 'Spectral, Georgia, serif';

function Mtn({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-12 0 L0 -20 L12 0 Z" fill="#b7ab8c" stroke="#5b5242" strokeWidth="1.2" />
      <path d="M0 -20 L4 -9 L1 -11 L-2 -6 Z" fill="#f2ede1" />
    </g>
  );
}

function Tree({ x, y, c = '#6d8f62' }: { x: number; y: number; c?: string }) {
  return <path d={`M${x} ${y - 10} L${x + 5} ${y} L${x - 5} ${y} Z`} fill={c} />;
}

function Flag({ color }: { color: string }) {
  return (
    <g>
      <line x1="0" y1="8" x2="0" y2="-16" stroke={INK} strokeWidth="1.5" />
      <path d="M0 -16 L16 -12 L0 -7 Z" fill={color} />
      <rect x="-10" y="0" width="20" height="10" fill="#e5dcc6" stroke={INK} strokeWidth="1.2" />
      <path d="M-12 1 L0 -6 L12 1 Z" fill={color} stroke={INK} strokeWidth="1" />
    </g>
  );
}

export function RegionMap({
  state,
  selected,
  onSelect,
}: {
  state: GameState;
  selected: SiteId | null;
  onSelect: (s: SiteId) => void;
}) {
  const region = state.tier === 'region';
  const known = new Set(state.discovered);
  const ids = Object.keys(SITES) as SiteId[];
  const marketOpen = state.renown >= MARKET_RENOWN;
  // Local tier: an ellipse around home. Region: the whole map, edges softly fogged.
  const rx = region ? 400 : 250;
  const ry = region ? 280 : 175;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Map of the region" className="map">
      <defs>
        <pattern id="fog" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="8" height="8" fill="#d8ceb4" />
          <line x1="0" y1="0" x2="0" y2="8" stroke="#c4b896" strokeWidth="3" />
        </pattern>
      </defs>
      <rect width={W} height={H} fill="#ebe2c9" />
      {/* River and Jade Lake */}
      <path d="M-5 330 C 80 300, 140 360, 200 345 S 330 280, 420 300 S 540 360, 605 330" stroke="#8fb3c0" strokeWidth="9" fill="none" />
      <path d="M-5 330 C 80 300, 140 360, 200 345 S 330 280, 420 300 S 540 360, 605 330" stroke="#b9d2da" strokeWidth="3" fill="none" />
      <ellipse cx={MARKET.x} cy={MARKET.y + 8} rx="38" ry="16" fill="#9fc0c9" stroke="#6f97a3" />
      {[[290, 115, 1.1], [325, 110, 0.9], [410, 135, 1.2], [455, 140, 1], [520, 40, 1.4], [555, 55, 1.1], [500, 70, 0.9], [360, 100, 0.8]].map(([x, y, s], i) => (
        <Mtn key={i} x={x} y={y} s={s} />
      ))}
      {[[150, 200], [160, 210], [180, 206], [190, 198], [145, 188], [175, 216], [195, 212]].map(([x, y], i) => (
        <Tree key={i} x={x} y={y} />
      ))}
      {[[125, 300], [132, 296], [150, 302], [158, 296], [140, 308]].map(([x, y], i) => (
        <Tree key={`b${i}`} x={x} y={y} c="#7f9b5a" />
      ))}
      {[[60, 90], [80, 95], [70, 100], [90, 85]].map(([x, y], i) => (
        <circle key={`l${i}`} cx={x} cy={y} r="4" fill="#d07a8a" opacity="0.7" />
      ))}

      {/* Fog */}
      <path
        d={`M0 0 H${W} V${H} H0 Z M${HOME.x - rx} ${HOME.y - 40} a ${rx} ${ry} 0 1 0 ${rx * 2} 0 a ${rx} ${ry} 0 1 0 ${-rx * 2} 0 Z`}
        fill="url(#fog)"
        fillRule="evenodd"
        opacity="0.85"
      />
      {!region && (
        <>
          <path
            d={`M${HOME.x - rx} ${HOME.y - 40} a ${rx} ${ry} 0 1 0 ${rx * 2} 0 a ${rx} ${ry} 0 1 0 ${-rx * 2} 0`}
            fill="none"
            stroke="#5b5242"
            strokeWidth="1.5"
            strokeDasharray="6 4"
          />
          <text x={W - 10} y={H - 10} textAnchor="end" fontSize="11" fontFamily={FONT} fill={SUB}>
            Fog lifts at Region tier: 1,000 renown and a Foundation disciple
          </text>
        </>
      )}

      {/* Routes */}
      {ids.filter((id) => known.has(id)).map((id) => (
        <line key={id} x1={HOME.x} y1={HOME.y} x2={SITE_POS[id].x} y2={SITE_POS[id].y} stroke="#b3362a" strokeWidth={selected === id ? 2.5 : 1.2} strokeDasharray="2 5" strokeLinecap="round" opacity={selected === id ? 1 : 0.5} />
      ))}

      {/* Rival sects */}
      {state.rivals.map((r) => {
        const p = RIVAL_POS[r.id];
        const left = p.x > W - 120;
        return (
          <g key={r.id} transform={`translate(${p.x} ${p.y})`}>
            <Flag color={r.color} />
            <text x={left ? -16 : 16} y="-2" textAnchor={left ? 'end' : 'start'} fontSize="12" fontWeight="700" fontFamily={SERIF} fill={INK}>{r.name}</text>
            <text x={left ? -16 : 16} y="11" textAnchor={left ? 'end' : 'start'} fontSize="10" fontFamily={FONT} fill={r.relation <= -20 ? '#8f1d22' : SUB}>
              {relationLabel(r.relation)} · ⚔️ {Math.round(r.strength)}
            </text>
          </g>
        );
      })}

      {/* Market */}
      <g transform={`translate(${MARKET.x} ${MARKET.y})`} opacity={marketOpen ? 1 : 0.55}>
        <rect x="-9" y="-8" width="18" height="12" fill="#e5dcc6" stroke={INK} strokeWidth="1.2" />
        <path d="M-12 -7 L0 -16 L12 -7 Z" fill="#b8862b" stroke={INK} strokeWidth="1" />
        <text x="16" y="-4" fontSize="11" fontWeight="700" fontFamily={SERIF} fill={INK}>Jade Lake Market</text>
        <text x="16" y="8" fontSize="9" fontFamily={FONT} fill={SUB}>{marketOpen ? 'Open to you' : `Opens at ${MARKET_RENOWN} renown`}</text>
      </g>

      {/* Parties on the road */}
      {state.expeditions.map((e) => {
        const total = SITES[e.siteId].days;
        const done = Math.min(1, (total - e.daysLeft) / total);
        const t = e.fled ? Math.min(0.5, e.daysLeft / total) : done < 0.5 ? done * 2 : (1 - done) * 2;
        const p = SITE_POS[e.siteId];
        const x = HOME.x + (p.x - HOME.x) * t;
        const y = HOME.y + (p.y - HOME.y) * t;
        return (
          <g key={e.id} transform={`translate(${x} ${y})`} style={{ transition: 'transform 1s linear' }}>
            <circle r="8" fill="#fbf8f1" stroke={e.auto ? '#2f6f62' : INK} strokeWidth="2" />
            <text y="3.5" textAnchor="middle" fontSize="10" fontWeight="700" fontFamily={FONT} fill={INK}>{e.memberIds.length}</text>
          </g>
        );
      })}

      {/* Sites */}
      {ids.map((id) => {
        const p = SITE_POS[id];
        const site = SITES[id];
        if (!known.has(id)) {
          const hidden = site.tier === 'region' && !region;
          return (
            <g key={id} transform={`translate(${p.x} ${p.y})`} opacity={hidden ? 0.45 : 0.75}>
              <circle r="7" fill="#ebe2c9" stroke={SUB} strokeWidth="1.5" strokeDasharray="2 2" />
              <text y="4" textAnchor="middle" fontSize="10" fontWeight="700" fontFamily={FONT} fill={SUB}>?</text>
              <text x="11" y="4" fontSize="9" fontFamily={FONT} fill={SUB}>{hidden ? 'Beyond the fog' : `Found at ${site.unlockRenown} renown`}</text>
            </g>
          );
        }
        const on = selected === id;
        return (
          <g key={id} transform={`translate(${p.x} ${p.y})`} onClick={() => onSelect(id)} style={{ cursor: 'pointer' }}>
            <circle r="18" fill="transparent" />
            <circle r={on ? 8 : 6} fill="#f2ede1" stroke={on ? '#b3362a' : INK} strokeWidth="2.5" />
            <circle r="2.5" fill={on ? '#b3362a' : INK} />
            <text x="10" y="-4" fontSize="12" fontWeight="700" fontFamily={SERIF} fill={INK}>{site.label}</text>
            <text x="10" y="8" fontSize="9" fontFamily={FONT} fill={SUB}>Danger {site.danger} · {site.days}d</text>
          </g>
        );
      })}

      <g transform={`translate(${HOME.x} ${HOME.y})`}>
        <rect x="-14" y="-14" width="28" height="28" rx="4" fill="#b3362a" transform="rotate(-4)" />
        <text y="6" textAnchor="middle" fontSize="18" fill="#fff" fontFamily="'Ma Shan Zheng', serif">宗</text>
        <text y="30" textAnchor="middle" fontSize="12" fontWeight="700" fontFamily={SERIF} fill={INK}>{state.sectName}</text>
      </g>
    </svg>
  );
}
