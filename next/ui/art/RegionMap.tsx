// The map beyond the walls. Starts as the local region: hunting grounds, neighbouring sects, the market,
// secret realms as they open, parties on the road, raids on the march. Widens as the sect grows.
import { PartyStatus } from '../Tales';
import { useContext, useState } from 'react';
import { OpenPlace } from '../Sheet';
import { Camera } from './Camera';
import {
  DEFAULT_HUNT, HOSTILE, HUNT_GROUNDS, MAP_POS, MAP_TIERS, SECRET_REALMS, mapTier, setHuntGround, canHunt, type GameState, type Party,
} from '../../sim';
import type { PanelProps } from '../common';
import { Diplomacy } from '../Diplomacy';
import { REGION_MAP, hallPicture } from './sprites';
import { hash } from './World';

const MW = 1000;
const MH = 640;
// The painted region is wider than the maps of the lands beyond.
const RW = 1400;
const RH = 600;
const R = (p: { x: number; y: number }) => ({ x: (p.x / 100) * RW, y: (p.y / 100) * RH });
const P = (p: { x: number; y: number }) => ({ x: (p.x / 100) * MW, y: (p.y / 100) * MH });

type Pick = { kind: 'ground' | 'rival' | 'realm' | 'sect' | 'market' | 'job' | 'party' | 'site'; id: string } | null;

function jobPos(title: string) {
  const h = hash(title);
  return { x: 15 + (h % 70), y: 12 + ((h >>> 8) % 70) };
}

function partyDest(p: Party) {
  if (p.kind === 'realm') return MAP_POS.realms[p.target] ?? { x: 90, y: 10 };
  if (p.site?.pos) return p.site.pos;
  if (p.kind === 'errand') return MAP_POS.market;
  if (p.kind === 'tournament') return { x: 96, y: 90 };
  return jobPos(p.title ?? p.target);
}

export function MapView({ state, run, onCalendar, onRivals, onClose }: PanelProps & { onCalendar: () => void; onRivals: () => void; onClose: () => void }) {
  const reach = mapTier(state);
  const [tier, setTier] = useState(0);
  const [pick, setPick] = useState<Pick>(null);
  const home = R(MAP_POS.sect);
  return (
    <div className="mapView" role="dialog" aria-label="Map">
      {tier === 0 ? (
        <Camera world={{ x: 0, y: 0, w: RW, h: RH }} start={home} wide={820} label="Map of the region" className="regionMap painted" onTap={() => setPick(null)}>
          <Region state={state} setPick={setPick} />
        </Camera>
      ) : <div className="mapFar"><Wider state={state} tier={tier} unlocked={tier <= reach} /></div>}
      <div className="mapTiers">
        {MAP_TIERS.map((t, i) => (
          <button key={t.id} className={tier === i ? 'on' : ''} onClick={() => { setTier(i); setPick(null); }}>
            {i > reach ? '🔒 ' : ''}{t.label}
          </button>
        ))}
        <button onClick={onRivals}>⚔️ Rivals</button>
      </div>
      <button className="mapClose" onClick={onClose}>✕ Back to the sect</button>
      {tier === 0 && <Info state={state} run={run} pick={pick} onCalendar={onCalendar} />}
    </div>
  );
}

function Region({ state: s, setPick }: { state: GameState; setPick: (p: Pick) => void }) {
  const hall = hallPicture(s.buildings.hall);
  const sect = R(MAP_POS.sect);
  const ground = s.policies.huntGround ?? DEFAULT_HUNT;
  const hunters = s.disciples.filter((d) => d.post === 'hunter' && !d.partyId && d.injuryDays === 0).length;
  const raids = s.events.filter((e) => e.kind === 'raid');
  const realms = s.calendar.filter((c) => c.kind === 'realm' && s.day >= c.announce && s.day < c.closes);
  const sel = (kind: NonNullable<Pick>['kind'], id: string) => (e: React.MouseEvent) => { e.stopPropagation(); setPick({ kind, id }); };
  return (
    <>
      <image href={REGION_MAP} width={RW} height={RH} preserveAspectRatio="none" />

      {/* hunting grounds */}
      {Object.entries(HUNT_GROUNDS).map(([id, g]) => {
        const c = R(g);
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
      <g transform={`translate(${R(MAP_POS.market).x} ${R(MAP_POS.market).y})`} onClick={sel('market', 'market')} className="mk">
        <circle r="18" fill="#c9962a" stroke="#2b1a12" strokeWidth="2" />
        <text y="6" textAnchor="middle" className="micon">🏮</text>
        <text y="34" textAnchor="middle" className="mlbl">Jade Lake market</text>
      </g>

      {/* rival sects */}
      {s.rivals.map((r) => {
        const pos = MAP_POS.rivals[r.id];
        if (!pos) return null;
        const c = R(pos);
        return (
          <g key={r.id} transform={`translate(${c.x} ${c.y})`} onClick={sel('rival', r.id)} className="mk">
            <rect x="-55" y="-45" width="110" height="80" fill="transparent" />
            <path d="M0 0 V-34" stroke="#2b1a12" strokeWidth="3" /><path d="M0 -34 H26 L19 -26 L26 -18 H0 Z" fill={r.color} stroke="#1f2522" strokeWidth="1.5" />
            <text y="26" textAnchor="middle" className={`mlbl ${r.relation <= HOSTILE ? 'hostile' : r.relation >= 30 ? 'friendly' : ''}`}>{r.name}</text>
          </g>
        );
      })}

      {/* your sect */}
      <g transform={`translate(${sect.x} ${sect.y})`} onClick={sel('sect', 'sect')} className="mk">
        <image href={hall.href} x={-48} y={18 - 96 / hall.ratio} width={96} height={96 / hall.ratio} />
        <text y="44" textAnchor="middle" className="mlbl you">{s.sectName}</text>
      </g>

      {/* secret realms that are announced or open */}
      {realms.map((c) => {
        const pos = MAP_POS.realms[c.ref];
        if (!pos) return null;
        const p = R(pos);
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

      {/* places heard of in rumours */}
      {Object.entries(s.sites ?? {}).map(([id, x]) => {
        const p = R(x.pos ?? MAP_POS.rumours[0]);
        return (
          <g key={id} transform={`translate(${p.x} ${p.y})`} onClick={sel('site', id)} className="mk">
            <circle r="17" fill="#2f6f62" stroke="#f5dc5a" strokeWidth="2.5" strokeDasharray="4 3" />
            <text y="6" textAnchor="middle" className="micon">{x.icon}</text>
            <text y="34" textAnchor="middle" className="mlbl">{x.label}</text>
          </g>
        );
      })}

      {/* jobs on the board */}
      {s.jobs.map((j) => {
        const p = R(jobPos(j.title));
        return (
          <g key={j.id} transform={`translate(${p.x} ${p.y})`} onClick={sel('job', j.id)} className="mk">
            <circle r="10" fill="#f5dc5a" stroke="#7d6418" strokeWidth="1.5" />
            <text y="4.5" textAnchor="middle" className="micon small">❗</text>
          </g>
        );
      })}

      {/* parties on the road */}
      {s.parties.map((pt) => {
        const dest = R(partyDest(pt));
        const k = Math.max(0, Math.min(1, 1 - pt.daysLeft / Math.max(1, pt.totalDays)));
        // out and back: halfway is the destination
        const f = k < 0.5 ? k * 2 : (1 - k) * 2;
        const x = sect.x + (dest.x - sect.x) * f, y = sect.y + (dest.y - sect.y) * f;
        return (
          <g key={pt.id} onClick={sel('party', pt.id)} className="mk">
            <line x1={sect.x} y1={sect.y} x2={dest.x} y2={dest.y} stroke="#b23a2e" strokeWidth="2" strokeDasharray="3 4" />
            <g transform={`translate(${x} ${y})`}>
              <circle r="11" fill="#fbf8f1" stroke="#b23a2e" strokeWidth="2" />
              <text y="4.5" textAnchor="middle" className="micon small">{s.events.some((e) => e.kind === 'call' && e.ref === pt.id) ? '📨' : '🚶'}</text>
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
        const a = R(pos);
        return (
          <g key={e.id} className="raidMarch">
            <line x1={a.x} y1={a.y} x2={sect.x} y2={sect.y} stroke="#b23a2e" strokeWidth="5" strokeDasharray="12 8" />
            <text x={(a.x + sect.x) / 2} y={(a.y + sect.y) / 2 - 10} textAnchor="middle" className="mlbl hostile">⚔️ {r!.name} marching · {e.expires - s.day}d</text>
          </g>
        );
      })}
    </>
  );
}

function Info({ state: s, run, pick, onCalendar }: PanelProps & { pick: Pick; onCalendar: () => void }) {
  const open = useContext(OpenPlace);
  if (!pick) return <p className="small muted mapHint">Tap a place on the map. 👹 hunting grounds · 🚩 neighbouring sects · 🌀 secret realms when they open · ❗ jobs · 🚶 your parties on the road. Coloured dots show which sects hunt where.</p>;
  if (pick.kind === 'site') {
    const x = s.sites?.[pick.id];
    if (!x) return null;
    return <div className="mapInfo"><strong>{x.icon} {x.label}</strong><p className="small">{x.text} {x.days} days away and back, danger {x.danger[0]}–{x.danger[1]}.</p><button className="primary" onClick={() => open('woods')}>🧭 Choose a party</button></div>;
  }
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
    return <div className="mapInfo"><strong>⛩️ {r.name}</strong><p className="small">Strength ⚔️ {Math.round(r.strength)} · relation {Math.round(r.relation)} ({r.relation <= HOSTILE ? 'hostile: they raid, poach and ambush hunters' : r.relation >= 30 ? 'friendly: shared kills warm relations further' : 'neutral'}).</p><Diplomacy state={s} run={run} r={r} /></div>;
  }
  if (pick.kind === 'realm') {
    const r = SECRET_REALMS[pick.id];
    return <div className="mapInfo"><strong>🌀 {r.label}</strong><p className="small">{r.text}</p><button className="primary" onClick={onCalendar}>Choose a party</button></div>;
  }
  if (pick.kind === 'job') {
    const j = s.jobs.find((x) => x.id === pick.id);
    if (!j) return null;
    return <div className="mapInfo"><strong>❗ {j.title}</strong><p className="small">Danger {j.danger} · {j.days} days · pays {j.reward.low} 💠. Send a party from the village, or put disciples on Run missions.</p><button onClick={onCalendar}>Open the jobs board</button></div>;
  }
  if (pick.kind === 'party') {
    const p = s.parties.find((x) => x.id === pick.id);
    if (!p) return null;
    return <div className="mapInfo"><PartyStatus state={s} p={p} /></div>;
  }
  if (pick.kind === 'market') return <div className="mapInfo"><strong>🏮 Jade Lake market</strong><p className="small">Stock changes monthly. Send your steward with a shopping list: tap the market by the road.</p><button className="primary" onClick={() => open('market')}>🗣️ Rumours and goods</button></div>;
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
