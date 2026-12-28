// The map beyond the walls. Starts as the local region: hunting grounds, neighbouring sects, the market,
// secret realms as they open, parties on the road, raids on the march. Widens as the sect grows.
import { useEffect, useRef, useState } from 'react';
import {
  DEFAULT_HUNT, HOSTILE, HUNT_GROUNDS, MAP_POS, MAP_TIERS, SECRET_REALMS, mapTier, setHuntGround, canHunt, type GameState, type Party,
} from '../../sim';
import type { PanelProps } from '../common';
import { hash } from './World';

const MW = 1000;
const MH = 640;
const P = (p: { x: number; y: number }) => ({ x: (p.x / 100) * MW, y: (p.y / 100) * MH });

type Pick = { kind: 'ground' | 'rival' | 'realm' | 'sect' | 'market' | 'job' | 'party'; id: string } | null;

function jobPos(title: string) {
  const h = hash(title);
  return { x: 15 + (h % 70), y: 12 + ((h >>> 8) % 70) };
}

function partyDest(p: Party) {
  if (p.kind === 'realm') return MAP_POS.realms[p.target] ?? { x: 90, y: 10 };
  if (p.kind === 'errand') return MAP_POS.market;
  if (p.kind === 'tournament') return { x: 96, y: 90 };
  return jobPos(p.title ?? p.target);
}

export function MapView({ state, run, onCalendar }: PanelProps & { onCalendar: () => void }) {
  const reach = mapTier(state);
  const [tier, setTier] = useState(0);
  const [pick, setPick] = useState<Pick>(null);
  const scroller = useRef<HTMLDivElement>(null);
  // On a phone the map is wider than the screen: start centred on the sect.
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = (el.scrollWidth - el.clientWidth) * 0.42;
  }, [tier]);
  return (
    <div className="mapWrap">
      <div className="mapTiers">
        {MAP_TIERS.map((t, i) => (
          <button key={t.id} className={tier === i ? 'on' : ''} onClick={() => { setTier(i); setPick(null); }}>
            {i > reach ? '🔒 ' : ''}{t.label}
          </button>
        ))}
      </div>
      <div className="mapScroll" ref={scroller}>
        {tier === 0 ? <Region state={state} pick={pick} setPick={setPick} /> : <Wider state={state} tier={tier} unlocked={tier <= reach} />}
      </div>
      {tier === 0 && <Info state={state} run={run} pick={pick} onCalendar={onCalendar} />}
    </div>
  );
}

function Region({ state: s, setPick }: { state: GameState; pick: Pick; setPick: (p: Pick) => void }) {
  const sect = P(MAP_POS.sect);
  const ground = s.policies.huntGround ?? DEFAULT_HUNT;
  const hunters = s.disciples.filter((d) => d.post === 'hunter' && !d.partyId && d.injuryDays === 0).length;
  const raids = s.events.filter((e) => e.kind === 'raid');
  const realms = s.calendar.filter((c) => c.kind === 'realm' && s.day >= c.announce && s.day < c.closes);
  const sel = (kind: NonNullable<Pick>['kind'], id: string) => (e: React.MouseEvent) => { e.stopPropagation(); setPick({ kind, id }); };
  return (
    <svg viewBox={`0 0 ${MW} ${MH}`} className="regionMap" onClick={() => setPick(null)}>
      <defs>
        <radialGradient id="parch" cx="0.5" cy="0.5" r="0.8"><stop offset="0" stopColor="#f3e9cf" /><stop offset="1" stopColor="#d9c79c" /></radialGradient>
        <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke="#b9a57a" strokeWidth="1" /></pattern>
      </defs>
      <rect width={MW} height={MH} fill="url(#parch)" />
      {/* mountains */}
      {Array.from({ length: 34 }, (_, i) => {
        const h = hash(`m${i}`);
        const x = (h % 1000), y = 20 + ((h >>> 10) % 120);
        const r = 18 + (h % 16);
        return <path key={i} d={`M${x - r} ${y + r * 0.6} L${x} ${y - r * 0.6} L${x + r} ${y + r * 0.6} Z`} fill="#c6b48a" stroke="#7d6b48" strokeWidth="1.2" />;
      })}
      {/* forests by the hunting grounds */}
      {Object.entries(HUNT_GROUNDS).map(([id, g]) => (
        <g key={id} opacity="0.7">
          {Array.from({ length: 10 }, (_, i) => {
            const h = hash(`${id}${i}`);
            const c = P(g);
            return <circle key={i} cx={c.x - 50 + (h % 100)} cy={c.y - 30 + ((h >>> 8) % 60)} r={9 + (h % 5)} fill={g.element === 'water' ? '#8fa88a' : g.element === 'earth' ? '#c9b48a' : '#7f9a6a'} stroke="#5d6f4c" />;
          })}
        </g>
      ))}
      {/* river and lake */}
      <path d={`M0 ${MH * 0.62} C ${MW * 0.25} ${MH * 0.55}, ${MW * 0.4} ${MH * 0.8}, ${MW * 0.58} ${MH * 0.84} S ${MW * 0.85} ${MH * 0.7}, ${MW} ${MH * 0.78}`} stroke="#7fa7b8" strokeWidth="7" fill="none" />
      <ellipse cx={P(MAP_POS.market).x + 40} cy={P(MAP_POS.market).y} rx="60" ry="26" fill="#9cc0cc" stroke="#6f97a3" />
      {/* roads from the sect */}
      {[MAP_POS.market, ...Object.values(MAP_POS.rivals), ...Object.values(HUNT_GROUNDS)].map((p, i) => (
        <path key={i} d={`M${sect.x} ${sect.y} Q ${(sect.x + P(p).x) / 2 + 20} ${(sect.y + P(p).y) / 2 - 20} ${P(p).x} ${P(p).y}`} stroke="#9b8558" strokeWidth="2" strokeDasharray="6 5" fill="none" />
      ))}

      {/* hunting grounds */}
      {Object.entries(HUNT_GROUNDS).map(([id, g]) => {
        const c = P(g);
        const locked = s.renown < g.renown;
        const on = ground === id;
        return (
          <g key={id} transform={`translate(${c.x} ${c.y})`} onClick={sel('ground', id)} className="mk">
            {on && <circle r="30" fill="none" stroke="#b23a2e" strokeWidth="2.5" strokeDasharray="5 4" className="spinMap" />}
            <circle r="20" fill={locked ? '#bdb3a0' : '#6b2a2a'} stroke="#2b1a12" strokeWidth="2" />
            <text y="7" textAnchor="middle" className="micon">{locked ? '🔒' : '👹'}</text>
            <text y="38" textAnchor="middle" className="mlbl">{g.label}</text>
            {on && hunters > 0 && <text y="54" textAnchor="middle" className="mlbl small">🗡️ {hunters} hunting</text>}
            {g.rivals.map((r, i) => {
              const rv = s.rivals.find((x) => x.id === r);
              return rv ? <circle key={r} cx={18 + i * 9} cy={-18} r="5" fill={rv.color} stroke="#fff" /> : null;
            })}
          </g>
        );
      })}

      {/* market */}
      <g transform={`translate(${P(MAP_POS.market).x} ${P(MAP_POS.market).y})`} onClick={sel('market', 'market')} className="mk">
        <circle r="18" fill="#c9962a" stroke="#2b1a12" strokeWidth="2" />
        <text y="6" textAnchor="middle" className="micon">🏮</text>
        <text y="34" textAnchor="middle" className="mlbl">Jade Lake market</text>
      </g>

      {/* rival sects */}
      {s.rivals.map((r) => {
        const pos = MAP_POS.rivals[r.id];
        if (!pos) return null;
        const c = P(pos);
        return (
          <g key={r.id} transform={`translate(${c.x} ${c.y})`} onClick={sel('rival', r.id)} className="mk">
            <rect x="-16" y="-22" width="32" height="30" rx="3" fill={r.color} stroke="#1f2522" strokeWidth="2" />
            <path d="M-20 -22 L0 -34 L20 -22 Z" fill="#2c3e3a" stroke="#1f2522" />
            <text y="4" textAnchor="middle" className="micon">⛩️</text>
            <text y="26" textAnchor="middle" className={`mlbl ${r.relation <= HOSTILE ? 'hostile' : r.relation >= 30 ? 'friendly' : ''}`}>{r.name}</text>
          </g>
        );
      })}

      {/* your sect */}
      <g transform={`translate(${sect.x} ${sect.y})`} onClick={sel('sect', 'sect')} className="mk">
        <circle r="26" fill="#b23a2e" stroke="#1f2522" strokeWidth="2.5" />
        <text y="10" textAnchor="middle" className="micon big">宗</text>
        <text y="44" textAnchor="middle" className="mlbl you">{s.sectName}</text>
      </g>

      {/* secret realms that are announced or open */}
      {realms.map((c) => {
        const pos = MAP_POS.realms[c.ref];
        if (!pos) return null;
        const p = P(pos);
        const open = s.day >= c.opens;
        return (
          <g key={c.id} transform={`translate(${p.x} ${p.y})`} onClick={sel('realm', c.ref)} className="mk">
            <circle r="26" fill="#7b5fd0" opacity="0.25" className="pulseMap" />
            <circle r="16" fill="#4b3a8a" stroke="#e8dcff" strokeWidth="2" />
            <text y="6" textAnchor="middle" className="micon">🌀</text>
            <text y="34" textAnchor="middle" className="mlbl">{SECRET_REALMS[c.ref].label}</text>
            <text y="48" textAnchor="middle" className="mlbl small">{open ? 'open now' : `opens in ${c.opens - s.day}d`}</text>
          </g>
        );
      })}

      {/* jobs on the board */}
      {s.jobs.map((j) => {
        const p = P(jobPos(j.title));
        return (
          <g key={j.id} transform={`translate(${p.x} ${p.y})`} onClick={sel('job', j.id)} className="mk">
            <circle r="10" fill="#f5dc5a" stroke="#7d6418" strokeWidth="1.5" />
            <text y="4.5" textAnchor="middle" className="micon small">❗</text>
          </g>
        );
      })}

      {/* parties on the road */}
      {s.parties.map((pt) => {
        const dest = P(partyDest(pt));
        const k = Math.max(0, Math.min(1, 1 - pt.daysLeft / Math.max(1, pt.totalDays)));
        // out and back: halfway is the destination
        const f = k < 0.5 ? k * 2 : (1 - k) * 2;
        const x = sect.x + (dest.x - sect.x) * f, y = sect.y + (dest.y - sect.y) * f;
        return (
          <g key={pt.id} onClick={sel('party', pt.id)} className="mk">
            <line x1={sect.x} y1={sect.y} x2={dest.x} y2={dest.y} stroke="#b23a2e" strokeWidth="2" strokeDasharray="3 4" />
            <g transform={`translate(${x} ${y})`}>
              <circle r="11" fill="#fbf8f1" stroke="#b23a2e" strokeWidth="2" />
              <text y="4.5" textAnchor="middle" className="micon small">🚶</text>
              <text y="-15" textAnchor="middle" className="mlbl small">{pt.memberIds.length} · {pt.daysLeft}d</text>
            </g>
          </g>
        );
      })}

      {/* raids on the march */}
      {raids.map((e) => {
        const r = s.rivals.find((x) => x.id === e.ref);
        const pos = r && MAP_POS.rivals[r.id];
        if (!pos) return null;
        const a = P(pos);
        return (
          <g key={e.id} className="raidMarch">
            <line x1={a.x} y1={a.y} x2={sect.x} y2={sect.y} stroke="#b23a2e" strokeWidth="5" strokeDasharray="12 8" />
            <text x={(a.x + sect.x) / 2} y={(a.y + sect.y) / 2 - 10} textAnchor="middle" className="mlbl hostile">⚔️ {r!.name} marching · {e.expires - s.day}d</text>
          </g>
        );
      })}
    </svg>
  );
}

function Info({ state: s, run, pick, onCalendar }: PanelProps & { pick: Pick; onCalendar: () => void }) {
  if (!pick) return <p className="small muted mapHint">Tap a place on the map. 👹 hunting grounds · ⛩️ neighbouring sects · 🌀 secret realms when they open · ❗ jobs · 🚶 your parties on the road. Coloured dots show which sects hunt where.</p>;
  if (pick.kind === 'ground') {
    const g = HUNT_GROUNDS[pick.id];
    const on = (s.policies.huntGround ?? DEFAULT_HUNT) === pick.id;
    const names = g.rivals.map((r) => s.rivals.find((x) => x.id === r)?.name).filter(Boolean).join(', ');
    return (
      <div className="mapInfo">
        <strong>👹 {g.label}</strong>
        <p className="small">{g.text} Rewards ×{g.reward}, danger ×{g.danger}. Element: {g.element}. Also hunted by: {names || 'nobody'}.</p>
        {on ? <p className="small good">Your demon hunters hunt here.</p> : (
          <button className="primary" disabled={!!canHunt(s, pick.id) || s.renown < g.renown} onClick={() => run((st) => setHuntGround(st, pick.id))}>
            {canHunt(s, pick.id) ?? (s.renown < g.renown ? `Needs ${g.renown} renown` : 'Send our hunters here')}
          </button>
        )}
      </div>
    );
  }
  if (pick.kind === 'rival') {
    const r = s.rivals.find((x) => x.id === pick.id)!;
    return <div className="mapInfo"><strong>⛩️ {r.name}</strong><p className="small">Strength ⚔️ {Math.round(r.strength)} · relation {Math.round(r.relation)} ({r.relation <= HOSTILE ? 'hostile: they raid, poach and ambush hunters' : r.relation >= 30 ? 'friendly: shared kills warm relations further' : 'neutral'}).</p></div>;
  }
  if (pick.kind === 'realm') {
    const r = SECRET_REALMS[pick.id];
    return <div className="mapInfo"><strong>🌀 {r.label}</strong><p className="small">{r.text}</p><button className="primary" onClick={onCalendar}>Choose a party in the Calendar</button></div>;
  }
  if (pick.kind === 'job') {
    const j = s.jobs.find((x) => x.id === pick.id);
    if (!j) return null;
    return <div className="mapInfo"><strong>❗ {j.title}</strong><p className="small">Danger {j.danger} · {j.days} days · pays {j.reward.low} 💠. Send a party from the Calendar, or put disciples on Run missions.</p><button onClick={onCalendar}>Open the jobs board</button></div>;
  }
  if (pick.kind === 'party') {
    const p = s.parties.find((x) => x.id === pick.id);
    if (!p) return null;
    const who = p.memberIds.map((id) => s.disciples.find((d) => d.id === id)?.name).filter(Boolean).join(', ');
    return <div className="mapInfo"><strong>🚶 {p.title ?? (p.kind === 'realm' ? SECRET_REALMS[p.target].label : 'Errand')}</strong><p className="small">{who} · back in {p.daysLeft} days.</p></div>;
  }
  if (pick.kind === 'market') return <div className="mapInfo"><strong>🏮 Jade Lake market</strong><p className="small">Stock changes monthly. Send your steward with a shopping list from Stores.</p></div>;
  return <div className="mapInfo"><strong>宗 {s.sectName}</strong><p className="small">Renown {s.renown} · Main Hall level {s.buildings.hall}. Grow both to see beyond the region.</p></div>;
}

const CONTINENT_LANDS = [
  { name: 'Azure Valley (your region)', x: 52, y: 58, you: true },
  { name: 'Ten Thousand Peaks', x: 30, y: 30 },
  { name: 'Southern Fire Wastes', x: 62, y: 84 },
  { name: 'Misty Sea Coast', x: 84, y: 46 },
  { name: 'Imperial Heartland', x: 48, y: 24 },
];
const WORLD_LANDS = [
  { name: 'Eastern Continent (yours)', x: 72, y: 46, you: true },
  { name: 'Western Desert Continent', x: 22, y: 42 },
  { name: 'Northern Frost Continent', x: 50, y: 14 },
  { name: 'Southern Beast Continent', x: 46, y: 78 },
  { name: 'Central Holy Continent', x: 48, y: 46 },
];

function Wider({ state: s, tier, unlocked }: { state: GameState; tier: number; unlocked: boolean }) {
  const t = MAP_TIERS[tier];
  const lands = tier === 1 ? CONTINENT_LANDS : WORLD_LANDS;
  const need = `Needs Main Hall level ${t.hall}, ${t.renown} renown${t.core ? ' and a Core Formation disciple' : ''}. You have level ${s.buildings.hall} and ${s.renown} renown.`;
  return (
    <div>
      <svg viewBox={`0 0 ${MW} ${MH}`} className={`regionMap ${unlocked ? '' : 'fogged'}`}>
        <rect width={MW} height={MH} fill={tier === 3 ? '#0f1b2e' : '#9cc0cc'} />
        {tier === 3 ? (
          <g>
            <circle cx={MW / 2} cy={MH / 2} r="270" fill="#6f9fb8" stroke="#cfe3ee" strokeWidth="3" />
            {WORLD_LANDS.map((l, i) => <ellipse key={i} cx={MW / 2 - 180 + (l.x / 100) * 360} cy={MH / 2 - 180 + (l.y / 100) * 360} rx="58" ry="38" fill={l.you ? '#c9b47a' : '#a7b07a'} stroke="#5d6f4c" />)}
            {Array.from({ length: 60 }, (_, i) => { const h = hash(`st${i}`); return <circle key={i} cx={h % MW} cy={(h >>> 10) % MH} r={1 + (h % 2)} fill="#fff" opacity="0.7" />; })}
          </g>
        ) : (
          lands.map((l, i) => {
            const c = P(l);
            return (
              <g key={i}>
                <ellipse cx={c.x} cy={c.y} rx={tier === 1 ? 130 : 110} ry={tier === 1 ? 80 : 70} fill={l.you ? '#e7d6a5' : '#cbbd8f'} stroke="#7d6b48" strokeWidth="2" />
                <text x={c.x} y={c.y + 5} textAnchor="middle" className={`mlbl ${l.you ? 'you' : ''}`}>{unlocked || l.you ? l.name : '???'}</text>
              </g>
            );
          })
        )}
      </svg>
      <p className="small mapHint">{unlocked ? `${t.label}: your sect is now known here. Journeys, great sects and realms in these lands are coming in a later update.` : `🔒 ${t.label}. ${need}`}</p>
    </div>
  );
}
