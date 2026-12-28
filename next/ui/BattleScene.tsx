// An attack on the sect, live: the two lines clash round by round, and between rounds you answer the
// enemy's next move with what the sect has. If the sect is lost, you choose who escapes.
import { useEffect, useRef, useState } from 'react';
import {
  BATTLE, ESCAPE_MAX, THUNDER, aidBattle, allHandsPower, allyHelp, closeBattle, duelOdds, eldersCommand, escapeSect,
  escapees, fightRound, isAvailable, power, realmLabel, type Battle, type BattleAid, type BattleTactic, type GameState,
} from '../sim';
import { robeColor } from './art/robe';
import type { PanelProps } from './common';

const CLASH_MS = 1100; // let each clash play out before the next order
const SHOWN = 9;

const MOVE_TEXT: Record<Battle['kind'], Record<Battle['next'], string>> = {
  raid: {
    rush: 'They mass for a rush at the gate. A steady line behind the walls will break it.',
    spread: 'They spread out to climb the walls. Their centre is thin: a charge would hurt them.',
    champion: 'Their champion steps forward and calls for a duel. Leave the call unanswered and your line loses heart.',
  },
  tide: {
    rush: 'The pack gathers to storm the gate. A steady line behind the walls will break it.',
    spread: 'The beasts scatter around the walls. A charge now would catch them apart.',
    champion: 'The beast king pushes through the horde. Someone must face it, or it will tear into the line.',
  },
};

export function BattleScene({ state, run }: PanelProps) {
  const b = state.battle;
  const [busy, setBusy] = useState(false);
  const [duelist, setDuelist] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  if (!b) return null;

  const fight = (tactic: BattleTactic, id?: string) => {
    if (busy || !run((s) => fightRound(s, tactic, id))) return;
    setBusy(true);
    timer.current = setTimeout(() => setBusy(false), CLASH_MS);
  };
  const aid = (a: BattleAid, ref?: string) => run((s) => aidBattle(s, a, ref));
  const rival = state.rivals.find((r) => r.id === b.rival);
  const able = state.disciples.filter(isAvailable).sort((x, y) => power(state, y) - power(state, x));
  const champion = able.find((d) => d.id === duelist) ?? able[0];
  const items = state.items;
  const extra = Math.round(allHandsPower(state));
  const stones = state.stones;

  return (
    <div className="tribScene" role="dialog" aria-label="Battle">
      <div className="tribCard battle">
        <div className="tribHead">
          <strong>{b.kind === 'tide' ? '🐺 Demon beast tide' : `⚔️ ${rival?.name ?? 'Raiders'} attack`}</strong>
          <span>{b.done ? `${b.round} rounds` : `Round ${b.round + 1}`}</span>
        </div>
        <Field state={state} b={b} color={rival?.color ?? '#6b3a3a'} />
        <div className="bsides small">
          <Side label="🛡️ Your line" now={b.line} max={b.lineMax} color="#3f9d6e" />
          <Side label={b.kind === 'tide' ? '🐺 The horde' : '⚔️ The raiders'} now={b.foes} max={b.foesMax} color="#c0392b" />
        </div>
        {b.done === null && (
          <>
            <p className="small tnext"><strong>Next:</strong> {MOVE_TEXT[b.kind][b.next]}{b.ward > 0 && <span className="good"> Your line is shielded: −{Math.round(b.ward * 100)}% losses.</span>}</p>
            <div className="btactics">
              <button className="primary" disabled={busy} onClick={() => fight('hold')}>🛡️ Hold the walls</button>
              <button className="primary" disabled={busy} onClick={() => fight('charge')}>⚔️ Charge out</button>
            </div>
            {b.next === 'champion' && champion && (
              <div className="bduel">
                <select aria-label="Who fights the duel" value={champion.id} onChange={(e) => setDuelist(e.target.value)}>
                  {able.map((d) => <option key={d.id} value={d.id}>{d.name} · ⚔️ {Math.round(power(state, d))} · {Math.round(duelOdds(state, d) * 100)}%</option>)}
                </select>
                <button className="primary" disabled={busy} onClick={() => fight('duel', champion.id)}>🗡️ Send to the duel</button>
              </div>
            )}
            <div className="taids baids">
              {state.rivals.filter((r) => r.ally && !b.allies.includes(r.id)).map((r) => (
                <button key={r.id} onClick={() => aid('ally', r.id)}>🤝 Call the {r.name} (+{Math.round(allyHelp(r))})</button>
              ))}
              <button disabled={b.used.includes('allHands') || extra < 1} onClick={() => aid('allHands')}>🧘 Everyone to arms (+{extra}, more get hurt)</button>
              <button disabled={!items.thunderTalisman || b.thunder >= THUNDER.max} onClick={() => aid('thunder')}>⚡ Thunder talisman (−{THUNDER.defence}) · {items.thunderTalisman ?? 0}</button>
              <button disabled={(items.talismanCharge ?? 0) < BATTLE.talismans || b.ward > 0} onClick={() => aid('talisman')}>📜 {BATTLE.talismans} talismans (−{BATTLE.talismanWard * 100}% losses next round) · {items.talismanCharge ?? 0}</button>
              <button disabled={state.buildings.array < 1 || b.used.includes('formation') || b.ward > 0} onClick={() => aid('formation')}>
                🔆 Great formation {state.buildings.array < 1 ? '(needs a Gathering Array)' : `(${BATTLE.formationCost} stones of ${stones.low}, −${Math.round((BATTLE.formationWard + BATTLE.formationPerLevel * state.buildings.array) * 100)}% losses next round)`}
              </button>
              <button disabled={!items.healPill || b.heals >= BATTLE.healMax || b.line >= b.lineMax} onClick={() => aid('heal')}>🩹 Healing pill (+{Math.round(b.lineMax * BATTLE.heal)}) · {items.healPill ?? 0}</button>
              <button className="danger" disabled={b.used.includes('patriarch')} onClick={() => aid('patriarch')}>🧙 Fight yourself (once, −{Math.round(b.foesMax * BATTLE.patriarch)}, −{BATTLE.patriarchRenown} renown)</button>
            </div>
            <button className="linkish small" disabled={busy} onClick={() => run(eldersCommand)}>Let the elders finish the battle</button>
          </>
        )}
        <ul className="breport small">{b.report.slice(b.done ? -4 : -3).map((t, i) => <li key={`${b.report.length}-${i}`}>{t}</li>)}</ul>
        {b.done === 'fallen' && <Escape state={state} run={run} />}
        {(b.done === 'won' || b.done === 'lost') && <button className="primary wide" onClick={() => run(closeBattle)}>Return to the sect</button>}
      </div>
    </div>
  );
}

function Side({ label, now, max, color }: { label: string; now: number; max: number; color: string }) {
  return (
    <div>
      <div>{label} <strong>{Math.round(now)}</strong> / {Math.round(max)}</div>
      <div className="tbar"><div style={{ width: `${(now / max) * 100}%`, background: color }} /></div>
    </div>
  );
}

function Escape({ state, run }: PanelProps) {
  const all = escapees(state);
  const [ids, setIds] = useState(() => all.slice(0, ESCAPE_MAX).map((d) => d.id));
  const away = state.disciples.filter((d) => d.partyId).length;
  const toggle = (id: string) => setIds(ids.includes(id) ? ids.filter((x) => x !== id) : ids.length < ESCAPE_MAX ? [...ids, id] : ids);
  return (
    <div className="bescape">
      <h4>🔥 The sect is lost. Who escapes?</h4>
      <p className="small">
        A path over the back mountain is still open for up to {ESCAPE_MAX}. They will rebuild the sect with you.
        {all.length > ids.length && <span className="bad"> The other {all.length - ids.length} will hold the gate and die.</span>}
        {away > 0 && ` ${away} on the road are safe.`}
      </p>
      <div className="bpick">
        {all.map((d) => (
          <label key={d.id} className={ids.includes(d.id) ? 'on' : ''}>
            <input type="checkbox" checked={ids.includes(d.id)} disabled={!ids.includes(d.id) && ids.length >= ESCAPE_MAX} onChange={() => toggle(d.id)} />
            <span><strong>{d.name}</strong> <span className="small">{realmLabel(d)} · ⚔️ {Math.round(power(state, d))} · {d.talent}{state.heir === d.id ? ' · 👑 heir' : ''}{d.injuryDays ? ' · injured' : ''}</span></span>
          </label>
        ))}
      </div>
      <button className="primary wide" disabled={!ids.length && all.length > 0} onClick={() => run((s) => escapeSect(s, ids))}>Escape with {ids.length} of {ESCAPE_MAX}</button>
    </div>
  );
}

/** The battlefield: the sect's gate on the left, the enemy on the right. */
function Field({ state, b, color }: { state: GameState; b: Battle; color: string }) {
  const mine = state.disciples.filter(isAvailable).slice(0, SHOWN);
  const standing = b.line <= 0 ? 0 : Math.ceil((b.line / b.lineMax) * mine.length);
  const foes = Math.ceil((b.foes / b.foesMax) * SHOWN);
  const spot = (i: number) => ({ x: (i % 3) * 21, y: Math.floor(i / 3) * 27 + (i % 3) * 7 });
  const last = b.last?.tactic;
  const over = b.done !== null;
  return (
    <svg viewBox="0 0 360 215" className="tribSvg">
      <defs>
        <linearGradient id="bsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={b.kind === 'tide' ? '#2a1c2e' : '#3a2a2a'} /><stop offset="1" stopColor="#c06a3c" /></linearGradient>
      </defs>
      <rect width="360" height="215" fill="url(#bsky)" />
      <path d="M0 95 L50 55 L95 88 L150 42 L215 90 L270 60 L320 86 L360 66 L360 215 L0 215 Z" fill="#3a2f35" opacity="0.7" />
      <rect y="100" width="360" height="115" fill="#6f7a4c" />
      <ellipse cx="190" cy="165" rx="120" ry="34" fill="#8b7a50" opacity="0.6" />
      {/* the wall and gate, burning once the line is gone */}
      <g>
        <rect x="0" y="86" width="66" height="104" fill="#8d8273" stroke="#2b2622" />
        {[0, 1, 2, 3].map((i) => <rect key={i} x={i * 18} y="77" width="11" height="10" fill="#8d8273" stroke="#2b2622" />)}
        <path d="M-6 74 L34 48 L78 74 Z" fill="#33424a" stroke="#1c2428" />
        <rect x="30" y="128" width="32" height="62" fill={b.done === 'lost' || b.done === 'fallen' ? '#1b1210' : '#7c3b2a'} stroke="#2b2622" />
        {(b.done === 'lost' || b.done === 'fallen') && [8, 30, 52].map((x) => <path key={x} className="bfire" d={`M${x} 90 q-9 -16 2 -30 q2 10 8 12 q6 10 -2 18 Z`} fill="#ff9a3c" />)}
      </g>
      {b.ward > 0 && <ellipse cx="88" cy="150" rx="86" ry="72" fill="#9fe3cf" fillOpacity="0.15" stroke="#9fe3cf" strokeWidth="2" strokeDasharray="6 4" />}

      {/* your line */}
      <g key={`m${b.round}`} className={!b.round ? '' : last === 'charge' ? 'bsurge' : 'bbrace'}>
        {mine.map((d, i) => {
          const p = spot(i);
          return <Fighter key={d.id} x={84 + p.x} y={122 + p.y} robe={robeColor(d)} down={i >= standing} />;
        })}
        {b.allies.map((id, i) => {
          const r = state.rivals.find((x) => x.id === id);
          return <g key={id}>{[0, 1].map((k) => <Fighter key={k} x={92 + k * 20 + i * 8} y={207 - i * 4} robe={r?.color ?? '#4d7a3e'} down={false} banner={k === 0} />)}</g>;
        })}
        {b.used.includes('patriarch') && !over && <g className="bpatriarch"><circle cx="112" cy="84" r="20" fill="#ffd86b" opacity="0.35" /><Fighter x={112} y={92} robe="#f4efe0" down={false} /></g>}
      </g>

      {/* the enemy */}
      <g key={`f${b.round}`} className={!b.round ? 'barrive' : last === 'charge' ? 'bbraceL' : 'bsurgeL'}>
        {Array.from({ length: SHOWN }, (_, i) => {
          const p = spot(i);
          const x = 330 - p.x, y = 122 + p.y;
          if (i >= foes) return null;
          return b.kind === 'tide' ? <Beast key={i} x={x} y={y} /> : <Fighter key={i} x={x} y={y} robe={color} down={false} left />;
        })}
        {b.next === 'champion' && !over && (
          <g transform="translate(238 158) scale(1.7)">
            <circle r="17" cy="-8" fill="#d6402b" opacity="0.3" className="taura" />
            {b.kind === 'tide' ? <Beast x={0} y={0} /> : <Fighter x={0} y={0} robe={color} down={false} left banner />}
          </g>
        )}
      </g>

      {/* the clash, replayed every round */}
      {b.last && (
        <g key={`c${b.round}`} className="bclash">
          {[0, 1, 2, 3].map((i) => <path key={i} d={`M${165 + i * 17} ${126 + i * 15} q14 -12 26 2`} stroke={i % 2 ? '#fff6c8' : '#9fe3cf'} strokeWidth="3" fill="none" />)}
          {b.last.duel && <text x="190" y="118" textAnchor="middle" className="bword">{b.last.duel === 'won' ? 'Duel won!' : 'Duel lost'}</text>}
          <text x="105" y="112" textAnchor="middle" className="tdmg">−{b.last.hurt}</text>
          <text x="300" y="112" textAnchor="middle" className="tdmg foe">−{b.last.hit}</text>
        </g>
      )}
      {b.thunder > 0 && (
        <g key={`t${b.thunder}`} className="tstrike">
          <path d="M290 0 L278 48 L298 52 L282 98 L302 104 L290 150" stroke="#fff6a0" strokeWidth="5" fill="none" />
          <rect width="360" height="215" fill="#fff" className="tflash" />
        </g>
      )}
      {over && <text x="190" y="60" textAnchor="middle" className={`tresult ${b.done === 'won' ? 'ascended' : 'fallen'}`}>{b.done === 'won' ? 'VICTORY' : b.done === 'lost' ? 'DEFEATED' : 'THE GATE FALLS'}</text>}
    </svg>
  );
}

function Fighter({ x, y, robe, down, left, banner }: { x: number; y: number; robe: string; down: boolean; left?: boolean; banner?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) ${down ? 'rotate(82) scale(0.9)' : left ? 'scale(-1 1)' : ''}`} opacity={down ? 0.6 : 1}>
      {banner && <g><line x1="-6" y1="2" x2="-6" y2="-36" stroke="#2b2622" strokeWidth="1.5" /><path d="M-6 -36 h14 l-4 5 l4 5 h-14 Z" fill={robe} stroke="#2b2622" strokeWidth="0.6" /></g>}
      <path d="M-6 4 L-4 -10 H4 L6 4 Z" fill={robe} stroke="#1c1815" strokeWidth="0.8" />
      <circle cy="-14" r="4.2" fill="#e9c9a5" stroke="#1c1815" strokeWidth="0.8" />
      <path d="M-4 -15 a4.2 4.2 0 0 1 8 0 Z" fill="#1c1815" />
      <line x1="4" y1="-5" x2="15" y2="-15" stroke="#e8ecef" strokeWidth="1.8" />
    </g>
  );
}

function Beast({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} stroke="#120d12" strokeWidth="0.8" fill="#3d3340">
      <path d="M9 -8 q9 -2 8 -9 q-3 5 -9 4 Z" />
      <path d="M-6 0 v5 M-2 0 v5 M5 0 v5 M9 0 v5" stroke="#241c26" strokeWidth="2.4" />
      <ellipse cx="2" cy="-4" rx="10" ry="5.5" />
      <path d="M-5 -9 l-3 -6 l-2 5 q-8 1 -9 6 l8 3 q6 -1 7 -6 Z" />
      <circle cx="-11" cy="-6" r="1.3" fill="#ff5a3c" stroke="none" />
    </g>
  );
}
