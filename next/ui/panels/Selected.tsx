// The selected disciple: who they are, what they're doing right now, and the order buttons.
// An order is a standing order: they repeat it every day until you change it.
import { useState } from 'react';
import {
  BACKGROUNDS, ELEMENTS, ITEMS, POSTS, TALENTS, TECH_LEVEL, TITHE, TRAITS, castTechnique, breakthroughNeeds, breakthroughReady, prepareBreakthrough, NEXT_REALM, REALMS, isActive, maxSpirit, realmLabel, techCost, techDays, techIds, techInfo, techLevel, techName, signatureText, affinityText, aptitude, dismiss, formSignature, power, realmIndex, setPost, signatureOptions, postForecast, appointElder, chooseHeir, mainHallElders, mainHallSeats, BUILDINGS, ELDER_SEATS, HALL_ELDER, HEIR,
  type Disciple, type PostId, type SignatureKind,
} from '../../sim';
import { robeColor } from '../art/robe';
import { People } from '../People';
import { Bar, DiscipleHead, Kit, Mood, QiBar, Thought, activityText, type PanelProps } from '../common';

const ORDERS = Object.keys(POSTS) as PostId[];

export function SelectedPanel({ state, run, id, onSelect }: PanelProps & { id: string | null; onSelect: (id: string | null) => void }) {
  const d = state.disciples.find((x) => x.id === id);
  if (!d) {
    return (
      <div>
        <p className="muted">Click a disciple in the sect to see them and give orders.</p>
        <p className="small legend">
          <strong>Reading the sect:</strong> robe colour shows cultivation: white for Qi Condensation, blue for Foundation, gold for Core, a deeper shade with every level. Hall elders wear purple and the Main Hall council dark purple.
          The belt colour and carried item show the specialty (sword on the back, gourd for alchemy, disc for formations, fox for beast taming, red headband for body refining, yellow talisman). The badge shows realm and level; Foundation disciples glow gold and Core disciples orange. ✦ marks a heavenly root.
        </p>
        <div className="pickList">
          {state.disciples.map((x) => (
            <button key={x.id} className="pickRow" onClick={() => onSelect(x.id)}>
              <span className="robeDot" style={{ background: robeColor(x), borderColor: TALENTS[x.talent].color }} />
              <strong>{x.name}</strong>
              <span className="muted small">{realmLabel(x)} · {POSTS[x.post].icon} {POSTS[x.post].label}{x.partyId ? ' · away' : ''}{breakthroughReady(state, x) ? ' · ⚡ ready to break through' : ''}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div>
      <button className="backBtn" onClick={() => onSelect(null)}>← All disciples</button>
      <Detail d={d} state={state} run={run} onSelect={onSelect} />
    </div>
  );
}

/** What their current order has produced so far: the payoff of the player's choice, in numbers. */
/** Hall elder and heir: the top ranks' way of handing the sect to its strongest. */
function SectRoles({ d, state, run }: PanelProps & { d: Disciple }) {
  const rank = state.sectRank ?? 0;
  const seats = ELDER_SEATS[rank] ?? 0;
  if (!seats && rank < 4) return null;
  const used = state.disciples.filter((x) => x.hallElder && x.hallElder !== 'hall').length;
  const council = mainHallElders(state);
  const councilSeats = mainHallSeats(state);
  const halls = (Object.keys(HALL_ELDER) as (keyof typeof HALL_ELDER)[]).filter((b) => b !== 'hall' && state.buildings[b] > 0);
  const low = d.realm === 'qi';
  return (
    <div className="roles">
      <h3>Sect roles</h3>
      {state.heir === d.id && <p className="small good">👑 Heir to the patriarch: cultivates {Math.round(HEIR.qi * 100)}% faster, +{HEIR.renown} renown a month for the sect. Losing them upsets everyone.</p>}
      {seats > 0 && (
        <div className="small">
          <b>🏯 Main Hall council</b> ({council.length}/{councilSeats} seats{council.length ? `: ${council.map((x) => x.name).join(', ')}` : ''}). {HALL_ELDER.hall?.text}
          {!low && (
            <div className="elderBtns">
              <button className={d.hallElder === 'hall' ? 'on' : ''} disabled={!!d.partyId || (d.hallElder !== 'hall' && council.length >= councilSeats)}
                onClick={() => run((s) => appointElder(s, d.id, d.hallElder === 'hall' ? null : 'hall'))}>
                🏯 {d.hallElder === 'hall' ? 'Leave the council' : council.length >= councilSeats ? 'Council full' : 'Join the Main Hall council'}
                <span className="fc">{council.length >= councilSeats && d.hallElder !== 'hall' ? `All ${councilSeats} seats are filled.` : `${councilSeats} seats. Council elders wear dark purple.`}</span>
              </button>
            </div>
          )}
          <b>Hall elder</b> ({used}/{seats} seats used){d.hallElder && d.hallElder !== 'hall' ? `: runs the ${BUILDINGS[d.hallElder].label}. ${HALL_ELDER[d.hallElder]?.text} Stays home.` : low ? ': needs Foundation or higher.' : ':'}
          {!low && (
            <div className="elderBtns">
              {halls.map((b) => {
                const other = state.disciples.find((x) => x.hallElder === b && x !== d);
                return (
                  <button key={b} className={d.hallElder === b ? 'on' : ''} disabled={!!other || !!d.partyId || ((!d.hallElder || d.hallElder === 'hall') && used >= seats)} title={HALL_ELDER[b]?.text}
                    onClick={() => run((s) => appointElder(s, d.id, d.hallElder === b ? null : b))}>
                    {BUILDINGS[b].icon} {d.hallElder === b ? 'Step down' : other ? `${other.name.split(' ')[1] ?? other.name}` : BUILDINGS[b].label}
                    <span className="fc">{HALL_ELDER[b]?.text}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
      {rank >= 4 && state.heir !== d.id && !low && (
        <button className="primary small" onClick={() => run((s) => chooseHeir(s, d.id))}>
          👑 Name {d.name} heir{state.heir ? ` (replaces ${state.disciples.find((x) => x.id === state.heir)?.name ?? 'the current heir'}, who will take it hard)` : ''}
        </button>
      )}
    </div>
  );
}

function SinceOrder({ d, day }: { d: Disciple; day: number }) {
  if (d.postDay === undefined) return null;
  const days = day - d.postDay;
  const made = Object.entries(d.made ?? {}).filter(([, n]) => n > 0);
  const name = (k: string) => (k === 'stones' ? 'stones' : k === 'intel' ? 'realm reports' : ITEMS[k]?.label ?? k);
  return (
    <div className="small sinceOrder">
      <b>{POSTS[d.post].icon} {POSTS[d.post].label}, {days} day{days === 1 ? '' : 's'} so far:</b>{' '}
      {made.length ? made.map(([k, n]) => `${Math.round(n * 10) / 10} ${name(k)}`).join(', ') : days < 2 ? 'starts work tomorrow.' : 'nothing produced yet.'}
    </div>
  );
}

function Detail({ d, state, run, onSelect }: PanelProps & { d: Disciple; onSelect: (id: string | null) => void }) {
  const [confirm, setConfirm] = useState(false);
  const away = !!d.partyId;
  return (
    <div>
      <DiscipleHead d={d} size={72} />
      <QiBar d={d} />
      <Breakthrough d={d} state={state} run={run} />
      <div className="qi" title="Spiritual qi in their dantian, spent to cast techniques. Refills a quarter each day, faster in seclusion.">
        <Bar value={d.spirit ?? 0} max={maxSpirit(d)} className="spiritbar" />
        <span className="small muted">💧 {Math.floor(d.spirit ?? 0)}/{maxSpirit(d)} qi</span>
      </div>
      <div className="row small">
        <span>{activityText(d, state)}</span>
        <span title="Power">⚔️ {Math.round(power(state, d))}</span>
        <span title="Contribution points">🏅 {Math.floor(d.contribution)}</span>
        <span title="Own stones">👛 {d.purse}</span>
        <Mood d={d} />
      </div>
      <Thought d={d} />
      {d.fx && d.fx.length > 0 && <div className="small good">Today: {d.fx.join(', ')}</div>}
      <Kit d={d} />
      <People d={d} state={state} onSelect={onSelect} />
      <Story d={d} />
      <SignatureBox d={d} state={state} run={run} />
      <Techniques d={d} state={state} run={run} />
      <Belongings d={d} />
      <SectRoles d={d} state={state} run={run} />
      <SinceOrder d={d} day={state.day} />
      <h3>Standing order</h3>
      <p className="muted small">
        {away ? 'Away from the sect. Orders can change once they return.' : 'They repeat this every day until you change it, and cultivate morning and night. The % is how much better than average they work there, from talent, upbringing and root.'}
      </p>
      <div className="orders">
        {ORDERS.map((p) => {
          const info = POSTS[p];
          const low = info.minRealm && realmIndex(d.realm) < realmIndex(info.minRealm);
          const nob = info.needs && state.buildings[info.needs] < 1;
          const fc = !away && !low && !nob ? postForecast(state, d, p) : null;
          return (
            <button
              key={p}
              className={`order ${d.post === p ? 'on' : ''}`}
              disabled={away || !!low}
              title={fc?.long ?? info.text}
              onClick={() => run((s) => setPost(s, d.id, p))}
            >
              <span className="oicon">{info.icon}</span>
              <span>{info.label}</span>
              <Apt v={aptitude(d, p)} />
              {nob && <span className="why">needs building</span>}
              {low && <span className="why">Foundation+</span>}
              {fc && <span className="fc">{fc.short}</span>}
            </button>
          );
        })}
      </div>
      <p className="small orderText">{POSTS[d.post].icon} {POSTS[d.post].text} <b>Expect:</b> {postForecast(state, d, d.post).long}</p>
      <button className="danger small" onClick={() => (confirm ? run((s) => dismiss(s, d.id)) : setConfirm(true))} onBlur={() => setConfirm(false)}>
        {confirm ? 'Click again to dismiss' : 'Dismiss from the sect'}
      </button>
    </div>
  );
}

/** The next realm: only ever entered on the patriarch's word. */
function Breakthrough({ d, state, run }: PanelProps & { d: Disciple }) {
  const next = NEXT_REALM[d.realm];
  if (!next) return null;
  const needs = breakthroughNeeds(state, d);
  const ready = needs.every((n) => n.done);
  const preparing = state.tribulation?.discipleId === d.id;
  const show = () => setTimeout(() => document.querySelector('.event.trib')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  return (
    <div className={`breakBox ${ready ? 'ready' : ''}`}>
      <button className="primary" disabled={!ready} onClick={() => { if (preparing || run((s) => prepareBreakthrough(s, d.id))) show(); }}>
        ⚡ {preparing ? 'See the preparations' : `Break through to ${REALMS[next].label}`}
      </button>
      {ready
        ? <p className="small muted">Ready, and will wait as long as you like. You choose the support first; the lightning falls only when you say so.</p>
        : <ul className="small needs">{needs.map((n) => <li key={n.text} className={n.done ? 'good' : ''}>{n.done ? '✓' : '○'} {n.text}</li>)}</ul>}
    </div>
  );
}

function Apt({ v }: { v: number }) {
  const pct = Math.round((v - 1) * 100);
  if (Math.abs(pct) < 5) return null;
  return <span className={`apt ${pct > 0 ? 'good' : 'bad'}`}>{pct > 0 ? '+' : ''}{pct}%</span>;
}

function Story({ d }: { d: Disciple }) {
  const bg = BACKGROUNDS[d.background];
  const given = d.name.split(' ')[1];
  const { thrives, struggles } = affinityText(d);
  return (
    <div className="story">
      <h3>{bg.label}</h3>
      <p className="small">{bg.story.replaceAll('{n}', given)}</p>
      <p className="small"><strong>Upbringing:</strong> {bg.perk}.</p>
      <p className="small">
        <strong>Root:</strong>{' '}
        {d.elements.map((e) => <span key={e} className="el" style={{ background: ELEMENTS[e].color }}>{ELEMENTS[e].icon} {ELEMENTS[e].label}</span>)}{' '}
        {d.elements.length === 1 ? 'A pure single root: cultivates fast, and things of its element work wonders.' : d.elements.length >= 3 ? 'A mixed root: slower, but few things clash with it.' : ''}
      </p>
      <p className="small">
        <strong>Thrives with</strong> {thrives.map((e) => ELEMENTS[e].icon + ' ' + ELEMENTS[e].label).join(', ') || 'nothing in particular'}
        {struggles.length > 0 && <> · <strong>struggles with</strong> {struggles.map((e) => ELEMENTS[e].icon + ' ' + ELEMENTS[e].label).join(', ')}</>}.{' '}
        <span className="muted">Pills, manuals, posts and secret realms carry elements: a match can give up to +60%, a clash −30%.</span>
      </p>
      <p className="small"><strong>Personality:</strong> {d.traits.map((t) => `${t} (${TRAITS[t]})`).join('; ')}</p>
    </div>
  );
}

function SignatureBox({ d, run }: PanelProps & { d: Disciple }) {
  const [names, setNames] = useState<Record<string, string>>({});
  const legacy = d.signature && d.signature.value === undefined;
  if (d.signature && !legacy) {
    return (
      <div className="sigBox">
        <h3>✴️ {d.signature.name}</h3>
        <p className="small">{ELEMENTS[d.signature.element].icon} {signatureText(d)} (while cast).</p>
      </div>
    );
  }
  if (realmIndex(d.realm) < 1) {
    return <p className="small muted">✴️ At Foundation Establishment {d.name.split(' ')[1]} can form a signature skill of their own, shaped by root, talent and upbringing.</p>;
  }
  return (
    <div className="sigBox ready">
      <h3>✴️ {legacy ? 'Choose their path again' : 'Form a signature skill'}</h3>
      <p className="small">
        {legacy
          ? `${d.name} formed the ${d.signature!.name} before every disciple had paths of their own. You can choose again once, from paths that fit them. Their current skill keeps working until you do.`
          : `These paths come from ${d.name.split(' ')[1]}'s root, talent, upbringing and personality; other disciples will see different ones. You can rename it. This cannot be changed later.`}
      </p>
      {signatureOptions(d).map((o) => (
        <div key={o.kind} className="sigOpt">
          <div className="small"><strong>{o.label}</strong></div>
          <input value={names[o.kind] ?? o.name} maxLength={40} aria-label="Skill name" onChange={(e) => setNames({ ...names, [o.kind]: e.target.value })} />
          <div className="small muted">{o.effect} (while cast).</div>
          <div className="small muted">💧 {techCost({ ...d, signature: { kind: o.kind as SignatureKind, name: o.name, element: o.element, day: 0, value: o.value } }, 'sig')} qi a cast, lasts {techDays({ ...d, signature: { kind: o.kind as SignatureKind, name: o.name, element: o.element, day: 0, value: o.value } }, 'sig')} day(s) now; longer with practice and higher realms.</div>
          <button className="primary small" onClick={() => run((s) => formSignature(s, d.id, o.kind as SignatureKind, names[o.kind] ?? o.name))}>Choose this path</button>
        </div>
      ))}
    </div>
  );
}

const USE_TEXT: Record<string, string> = {
  fight: 'in fights', raid: 'defending the sect', loot: 'when treasure is shared', work: 'at work', home: 'at home', trib: 'in tribulations', heal: 'when injured',
};

function Techniques({ d, run }: PanelProps & { d: Disciple }) {
  const ids = techIds(d);
  if (!ids.length) return null;
  return (
    <div className="techs">
      <h3>Techniques</h3>
      <p className="small muted">Cast with their own qi and last a while. They cast them by themselves {[...new Set(ids.flatMap((id) => techInfo(d, id)!.use))].map((u) => USE_TEXT[u]).join(', ')}. You can order a cast now.</p>
      {ids.map((id) => {
        const on = isActive(d, id);
        const cost = techCost(d, id);
        const lvl = techLevel(d, id);
        const t = d.tech?.[id];
        return (
          <div key={id} className={`tech ${on ? 'on' : ''}`}>
            <div className="small">
              <strong>{id === 'sig' ? '✴️' : ITEMS[id].icon} {techName(d, id)}</strong> <span className="muted">Lv {lvl}{lvl < TECH_LEVEL.max && t ? ` (${t.uses}/${lvl * TECH_LEVEL.usesPer})` : ''}</span>
            </div>
            <div className="small muted">💧 {cost} qi · lasts {techDays(d, id)} day(s){on ? ` · active, ${t!.left} day(s) left` : ''}</div>
            <button className="small" disabled={on || (d.spirit ?? 0) < cost || !!d.partyId} onClick={() => run((s) => castTechnique(s, d.id, id))}>
              {on ? 'Active' : (d.spirit ?? 0) < cost ? 'Not enough qi' : 'Cast now'}
            </button>
          </div>
        );
      })}
    </div>
  );
}

function Belongings({ d }: { d: Disciple }) {
  const bag = d.bag ?? [];
  return (
    <p className="small muted">
      🎒 Keeps {Math.round((1 - TITHE) * 100)}% of what they find and hands {Math.round(TITHE * 100)}% to the sect; they buy gear and manuals with contribution or their own stones.
      {bag.length > 0 && <> Carrying: {bag.map((id) => ITEMS[id].label).join(', ')}.</>}
    </p>
  );
}
