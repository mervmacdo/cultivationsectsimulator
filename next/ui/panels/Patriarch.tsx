// You: your realm, what you give your days to, the Dao the sect follows, and your own road to heaven.
import { useState } from 'react';
import {
  DAOS, NEXT_REALM, PATRIARCH, REALMS, STANCES, TRIBULATION, TRIBULATION_PILL, beginAscension, chooseDao, daoDepth, patriarchAtPeak, patriarchOutlook,
  patriarchPower, patriarchQi, patriarchReady, qiFor, realmIndex, realmLabel, refineStones, refineWait, setStance, stonesValue, type DaoId, type Stance,
} from '../../sim';
import { Bar, fmt, type PanelProps } from '../common';
import { ItemLink } from '../ItemSheet';
import { PatriarchFigure } from '../art/Patriarch';

export function PatriarchPanel({ state, run }: PanelProps) {
  const p = state.patriarch;
  const next = NEXT_REALM[p.realm];
  const peak = patriarchAtPeak(p);
  const daily = patriarchQi(state);
  const need = qiFor(p);
  const days = daily > 0 ? Math.ceil((need - p.qi) / daily) : null;
  const [swap, setSwap] = useState<DaoId | null>(null);
  const wait = refineWait(state);
  const cost = PATRIARCH.refine.cost[p.realm];
  const look = patriarchOutlook(state);
  const pill = TRIBULATION_PILL[p.realm];
  const behind = state.disciples.filter((d) => realmIndex(d.realm) < realmIndex(p.realm) || (d.realm === p.realm && d.layer < p.layer)).length;
  const waiting = state.disciples.filter((d) => d.realm === 'core' && realmIndex(p.realm) < 3).length;
  return (
    <div className="patriarch">
      <div className="dsum">
        <svg viewBox="-30 -34 60 60" width="96" height="96" aria-hidden="true"><PatriarchFigure p={p} /></svg>
        <div className="dinfo">
          <h3>The patriarch</h3>
          <div><strong>{realmLabel(p)}</strong> · ⚔️ {fmt(patriarchPower(state))}</div>
          <Bar value={p.qi} max={need} className="qibar" />
          <div className="small muted">
            {p.hurt > 0 ? <span className="bad">🤕 Wounded: {p.hurt} days before you can fight, teach or cultivate.</span>
              : peak ? 'Your qi is full.' : `${fmt(p.qi)} of ${fmt(need)} qi, +${fmt(daily)} a day · next layer in about ${days} days`}
            {p.hurt === 0 && p.stance !== 'seclusion' && !patriarchReady(state) && ` · out of seclusion in ${(p.back ?? 0) - state.day} days`}
          </div>
        </div>
      </div>
      <p className="small">
        {behind > 0 ? `${behind} of your ${state.disciples.length} disciples walk behind you and learn from it. ` : 'Nobody walks behind you: every disciple has caught up, and you have nothing left to teach them. '}
        {waiting > 0 && <strong>{waiting} at Core Formation cannot go further until you reach Nascent Soul.</strong>}
      </p>

      <h3>What you give your days to</h3>
      <div className="stances">
        {(Object.keys(STANCES) as Stance[]).map((k) => (
          <button key={k} className={p.stance === k ? 'on' : ''} disabled={p.stance === k || p.hurt > 0} onClick={() => run((s) => setStance(s, k))}>
            <b>{STANCES[k].icon} {STANCES[k].label}</b>
            <span className="hintLine">{STANCES[k].text}{k === 'seclusion' && ` ${PATRIARCH.burn[p.realm]} stones a day.`}</span>
          </button>
        ))}
      </div>

      {next && (
        <div className={`breakBox ${peak ? 'ready' : ''}`}>
          {!peak && <button disabled={wait > 0 || p.hurt > 0 || stonesValue(state) < cost} onClick={() => run(refineStones)}>🔥 {wait ? `Refine stones again in ${wait} days` : `Refine ${fmt(cost)} stones: +${PATRIARCH.refine.gain * 100}% of this layer`}</button>}
          <button className="primary" disabled={!peak || p.hurt > 0} onClick={() => run(beginAscension, true)}>⚡ Face the {REALMS[next].label} tribulation</button>
          <p className="small">
            {peak ? <>{TRIBULATION.waves[next]} strikes, about <b>{look.damage}</b> damage in all; you can take <b>{look.endurance}</b>. <span className={look.damage > look.endurance ? 'bad' : 'good'}>{look.damage > look.endurance * 1.6 ? 'Reckless as you are now.' : look.damage > look.endurance ? 'You will need pills, talismans and someone beside you.' : 'You should live through it.'}</span></>
              : 'Opens when you reach layer 9 with full qi.'}
          </p>
          <p className="small muted"><ItemLink id={pill} />: {(state.items[pill] ?? 0) > 0 ? 'one is ready and will be used (−30%)' : `none in the stores (would take 30% off)`}. The Spirit Gathering Array and a formation master weaken the lightning; healing pills and talismans help while it falls. Failing does not kill you, but you lose half your qi and lie wounded for {PATRIARCH.failHurt} days while every enemy hears of it.</p>
        </div>
      )}

      <h3>The Dao your sect follows</h3>
      {!p.dao && <p className="small">Choose the path you will lead them down. It strengthens the whole sect and deepens as you climb.</p>}
      <div className="stances">
        {(Object.keys(DAOS) as DaoId[]).map((k) => {
          const pct = Math.round(DAOS[k].per * daoDepth(state) * 1000) / 10;
          return (
            <button key={k} className={p.dao === k ? 'on' : ''} disabled={p.dao === k} onBlur={() => setSwap(null)}
              onClick={() => { if (p.dao && swap !== k) return setSwap(k); setSwap(null); run((s) => chooseDao(s, k)); }}>
              <b>{DAOS[k].icon} {DAOS[k].label}</b>
              <span className="hintLine">{swap === k ? 'Tap again: changing scatters the qi of your current layer.' : DAOS[k].text(pct)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
