import { useState } from 'react';
import {
  BACKGROUNDS, GATE, POSTS, RANK_LABEL, RECRUIT_COST, STIPEND_EXPECTED, STIPEND_OPTIONS, TALENTS, TRAITS, capacity, dismiss,
  power, rankOf, recruit, realmIndex, setPolicies, setPost, type PostId, type Rank,
} from '../../sim';
import { IdleWorkshops } from '../Workshops';
import { DiscipleHead, Kit, Mood, QiBar, Thought, activityText, type PanelProps } from '../common';

const ALL_POSTS = Object.keys(POSTS) as PostId[];
const RANKS: Rank[] = ['outer', 'inner', 'core', 'elder'];

export function DisciplesPanel({ state, run, onSelect }: PanelProps & { onSelect?: (id: string) => void }) {
  const [confirm, setConfirm] = useState<string | null>(null);
  return (
    <div>
      <IdleWorkshops state={state} run={run} />
      <Stipends state={state} run={run} />
      <p className="muted small">
        {state.disciples.length} / {capacity(state)} disciples. Give each a standing order; they repeat it every day. ★ marks orders that suit their talent. Tap a portrait to open their page.
      </p>
      <div className="cards">
        {state.disciples.map((d) => (
          <div key={d.id} className="card">
            <div className="clickable" onClick={() => onSelect?.(d.id)}><DiscipleHead d={d} /></div>
            <QiBar d={d} />
            <div className="row small">
              <span>{activityText(d, state)}</span>
              <span title="Power">⚔️ {Math.round(power(state, d))}</span>
              <span title="Contribution points">🏅 {Math.floor(d.contribution)}</span>
              <span title="Own stones">👛 {d.purse}</span>
              <Mood d={d} />
            </div>
            <Thought d={d} />
            <Kit d={d} />
            <div className="row">
              <select
                className="postSelect"
                value={d.post}
                aria-label={`Order for ${d.name}`}
                disabled={!!d.partyId}
                onChange={(e) => run((s) => setPost(s, d.id, e.target.value as PostId))}
              >
                {ALL_POSTS.map((p) => {
                  const info = POSTS[p];
                  const blocked = info.minRealm && realmIndex(d.realm) < realmIndex(info.minRealm);
                  const nob = info.needs && state.buildings[info.needs] < 1;
                  return (
                    <option key={p} value={p} disabled={!!blocked}>
                      {info.icon} {info.label}{info.suits.includes(d.talent) ? ' ★' : ''}{nob ? ' (needs building)' : ''}{blocked ? ' (Foundation+)' : ''}
                    </option>
                  );
                })}
              </select>
              <button
                className="danger small"
                onClick={() => (confirm === d.id ? (run((s) => dismiss(s, d.id)), setConfirm(null)) : setConfirm(d.id))}
                onBlur={() => setConfirm(null)}
              >
                {confirm === d.id ? 'Tap again to dismiss' : 'Dismiss'}
              </button>
            </div>
            <div className="muted small">{POSTS[d.post].text}</div>
          </div>
        ))}
      </div>

    </div>
  );
}

/** Who is waiting outside, and room for them. */
export function Hopefuls({ state, run }: PanelProps) {
  return (
    <div>
      <h3>At the gate <span className="muted small">{state.disciples.length} of {capacity(state)} places filled</span></h3>
      {state.disciples.length >= capacity(state) && state.candidates.length > 0 && <p className="small bad">The dormitories are full. Raise the Dormitories, or nobody new can join.</p>}
      {state.candidates.length === 0 ? (
        <p className="empty">No one is waiting. New hopefuls come every {GATE.every} days.</p>
      ) : (
        <div className="cards">
          {[...state.candidates].reverse().map((c) => (
            <div key={c.id} className="card">
              <DiscipleHead d={c} size={56} />
              <div className="small muted">
                {BACKGROUNDS[c.background].perk}. {TALENTS[c.talent].label} talent · {c.traits.map((t) => `${t}: ${TRAITS[t]}`).join('; ')}
              </div>
              {c.leaves !== undefined && <div className="small muted">⏳ Leaves in {Math.max(1, c.leaves - state.day)} days</div>}
              <button className="primary" onClick={() => run((s) => recruit(s, c.id))} disabled={state.disciples.length >= capacity(state)}>
                Recruit · {RECRUIT_COST} 💠
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Stipends({ state, run }: PanelProps) {
  const st = state.policies.stipend;
  const monthly = state.disciples.reduce((n, d) => n + st[rankOf(d)], 0);
  return (
    <details className="policy" open={state.day < 5}>
      <summary>
        <strong>💠 Monthly stipends</strong> <span className="muted small">· {monthly} stones a month</span>
      </summary>
      <p className="muted small">
        Paid on the 1st into each disciple's own purse. They spend it on cultivation (+40% speed while it lasts). Paying less than a rank expects hurts their mood.
      </p>
      {RANKS.map((r) => (
        <div key={r} className="stipendRow">
          <span className="small">{RANK_LABEL[r]} <span className="muted">(expects {STIPEND_EXPECTED[r]})</span></span>
          <div className="seg">
            {STIPEND_OPTIONS.map((n) => (
              <button key={n} className={st[r] === n ? 'on' : ''} onClick={() => run((s) => setPolicies(s, { stipend: { ...s.policies.stipend, [r]: n } }))}>
                {n || 'None'}
              </button>
            ))}
          </div>
        </div>
      ))}
    </details>
  );
}
