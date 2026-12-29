// An attack on the sect, live: the two lines clash round by round, and between rounds you answer the
// enemy's next move with what the sect has. If the sect is lost, you choose who escapes.
import { useEffect, useRef, useState } from 'react';
import {
  BATTLE, ESCAPE_MAX, THUNDER, aidBattle, allHandsPower, allyHelp, closeBattle, duelOdds, eldersCommand, escapeSect,
  escapees, fightRound, isAvailable, patriarchBlow, patriarchReady, power, realmLabel, type Battle, type BattleAid, type BattleTactic, type GameState,
} from '../sim';
import { Arena } from './battle/Arena';
import type { Bars, Director } from './battle/director';
import { startSound } from './battle/sound';
import type { PanelProps } from './common';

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
  return state.battle ? <Live state={state} run={run} /> : null;
}

function Live({ state, run }: PanelProps) {
  // The rules decide at once; the scene takes a few seconds to show it. Until it has, the words and
  // buttons stay at the last moment the player has seen, so nothing gives the outcome away.
  const [seen, setSeen] = useState<GameState>(state);
  const [bars, setBars] = useState<Bars | null>(null);
  const [duelist, setDuelist] = useState('');
  const director = useRef<Director | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const asked = useRef(state);
  const [painted, setPainted] = useState(true);
  const show = (was: GameState, now: GameState) => {
    queue.current = queue.current
      .then(() => director.current?.show(was, now))
      .catch((e) => console.warn('The battle scene stopped:', e))
      .then(() => { setBars(null); setSeen(now); });
  };
  useEffect(() => {
    if (state === asked.current) return;
    const was = asked.current;
    asked.current = state;
    if (director.current) show(was, state);
  }, [state]);
  const ready = (d: Director | null) => {
    director.current = d;
    if (!d) { setPainted(false); return; }
    // Orders given while the pictures loaded are shown as soon as both lines stand.
    const now = asked.current;
    queue.current = d.muster(seen).catch((e) => console.warn(e));
    if (now !== seen) show(seen, now);
  };
  const busy = painted && seen !== state;
  const view = busy ? seen : state;
  const b = view.battle!;

  const fight = (tactic: BattleTactic, id?: string) => { if (!busy) run((s) => fightRound(s, tactic, id)); };
  const aid = (a: BattleAid, ref?: string) => { if (!busy) run((s) => aidBattle(s, a, ref)); };
  const rival = view.rivals.find((r) => r.id === b.rival);
  const able = view.disciples.filter(isAvailable).sort((x, y) => power(view, y) - power(view, x));
  const champion = able.find((d) => d.id === duelist) ?? able[0];
  const items = view.items;
  const extra = Math.round(allHandsPower(view));
  const stones = view.stones;

  return (
    <div className="tribScene" role="dialog" aria-label="Battle" onPointerDown={startSound}>
      <div className="tribCard battle">
        <div className="tribHead">
          <strong>{b.kind === 'tide' ? '🐺 Demon beast tide' : `⚔️ ${rival?.name ?? 'Black Wind bandits'} attack${b.war ? ` · assault ${b.war} of the war` : ''}`}</strong>
          <span>{b.done ? `${b.round} rounds` : `Round ${b.round + 1}`}</span>
        </div>
        <Arena onReady={ready} onBars={setBars} busy={busy} />
        <div className="bsides small">
          <Side label="🛡️ Your line" now={bars?.line ?? b.line} max={b.lineMax} color="#3f9d6e" />
          <Side label={b.kind === 'tide' ? '🐺 The horde' : '⚔️ The raiders'} now={bars?.foes ?? b.foes} max={b.foesMax} color="#c0392b" />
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
                  {able.map((d) => <option key={d.id} value={d.id}>{d.name} · ⚔️ {Math.round(power(view, d))} · {Math.round(duelOdds(view, d) * 100)}%</option>)}
                </select>
                <button className="primary" disabled={busy} onClick={() => fight('duel', champion.id)}>🗡️ Send to the duel</button>
              </div>
            )}
            <fieldset className="taids baids" disabled={busy}>
              {view.rivals.filter((r) => r.ally && !b.allies.includes(r.id)).map((r) => (
                <button key={r.id} onClick={() => aid('ally', r.id)}>🤝 Call the {r.name} (+{Math.round(allyHelp(r))})</button>
              ))}
              <button disabled={b.used.includes('allHands') || extra < 1} onClick={() => aid('allHands')}>🧘 Everyone to arms (+{extra}, more get hurt)</button>
              <button disabled={!items.thunderTalisman || b.thunder >= THUNDER.max} onClick={() => aid('thunder')}>⚡ Thunder talisman (−{THUNDER.defence}) · {items.thunderTalisman ?? 0}</button>
              <button disabled={(items.talismanCharge ?? 0) < BATTLE.talismans || b.ward > 0} onClick={() => aid('talisman')}>📜 {BATTLE.talismans} talismans (−{BATTLE.talismanWard * 100}% losses next round) · {items.talismanCharge ?? 0}</button>
              <button disabled={view.buildings.array < 1 || b.used.includes('formation') || b.ward > 0} onClick={() => aid('formation')}>
                🔆 Great formation {view.buildings.array < 1 ? '(needs a Gathering Array)' : `(${BATTLE.formationCost} stones of ${stones.low}, −${Math.round((BATTLE.formationWard + BATTLE.formationPerLevel * view.buildings.array) * 100)}% losses next round)`}
              </button>
              <button disabled={!items.healPill || b.heals >= BATTLE.healMax || b.line >= b.lineMax} onClick={() => aid('heal')}>🩹 Healing pill (+{Math.round(b.lineMax * BATTLE.heal)}) · {items.healPill ?? 0}</button>
              <button className="danger" disabled={b.used.includes('patriarch') || !patriarchReady(view)} onClick={() => aid('patriarch')}>{patriarchReady(view) || b.used.includes('patriarch') ? `🧙 Fight yourself (once, −${Math.round(patriarchBlow(view))}, ${Math.round(BATTLE.patriarchHurt * 100)}% chance of a wound)` : `🧙 You cannot fight: ${view.patriarch.hurt > 0 ? 'wounded' : 'in seclusion'}`}</button>
            </fieldset>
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
