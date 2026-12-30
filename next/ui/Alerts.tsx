// Pop-up alerts in the top-right corner, visible whatever panel is open. They fire once per thing:
// a new event to decide, a disciple ready to break through, a realm/auction/tournament announced or about to open.
import { useEffect, useRef, useState } from 'react';
import { GATE, chosenFor, realmDelay, realmTaken, BUILDINGS, buildCost, canBuild, recoveryDays, ITEMS, NEXT_REALM, POSTS, REALMS, SECRET_REALMS, atPeak, breakthroughReady, allianceNeeds, SECT_RANKS, eventView, idleWorkshops, rankGoals, stonesValue, monthlyCosts, type GameState } from '../sim';

import { bestFor } from './panels/Explore';

export type AlertTarget = 'tale' | 'event' | 'calendar' | 'disciple' | 'news' | 'rank' | 'world' | 'post' | 'build' | 'gate';
export interface Alert { key: string; icon: string; text: string; target: AlertTarget; ref?: string; urgent: boolean; at: number }

const SOON = 6;
const LIFE_MS = 14_000;

function calLabel(ref: string, kind: string): string {
  if (kind === 'realm') return SECRET_REALMS[ref]?.label ?? 'A secret realm';
  if (kind === 'auction') return 'The Jade Lake auction';
  if (kind === 'tournament') return 'The regional tournament';
  return 'A demon beast tide';
}

/** Everything that deserves an alert right now, keyed so each fires only once. */
function candidates(s: GameState): Omit<Alert, 'at'>[] {
  const out: Omit<Alert, 'at'>[] = [];
  // A workshop with wanted goods and nobody at it makes nothing, silently: say so, with the fix on the button.
  for (const { post, makes } of idleWorkshops(s)) {
    const d = bestFor(s, post);
    if (d) out.push({ key: `idle-${post}`, icon: POSTS[post].icon, text: `Nobody is making ${makes.slice(0, 2).map((id) => ITEMS[id].label).join(' or ')}. ${d.name} (now ${POSTS[d.post].label}) could take the ${POSTS[post].label} order.`, target: 'post', ref: `${post}:${d.id}`, urgent: false });
  }
  // A destroyed building stays gone until the player rebuilds it: say so, once per loss.
  for (const b of s.lost ?? []) {
    if (s.construction?.building !== b && !canBuild(s, b)) out.push({ key: `lost-${b}`, icon: '🏚️', text: `The ${BUILDINGS[b].label} lies in ruins. Rebuild it for ${buildCost(s, b)} stones.`, target: 'build', ref: b, urgent: true });
  }
  const hurt = s.disciples.filter((d) => d.injuryDays >= 4 && !d.partyId);
  if (hurt.length && s.buildings.infirmary < 1 && !s.lost?.includes('infirmary') && s.construction?.building !== 'infirmary') out.push({ key: 'want-infirmary', icon: '🏥', text: `${hurt[0].name} is injured for ${recoveryDays(s, hurt[0])} days. An Infirmary would heal the injured faster.`, target: 'build', ref: 'infirmary', urgent: false });
  if (hurt.length && s.buildings.infirmary > 0 && !s.disciples.some((d) => d.post === 'healer')) {
    const d = bestFor(s, 'healer');
    if (d) out.push({ key: `healer-${s.buildings.infirmary}`, icon: '🩺', text: `The infirmary has no physician. ${d.name} (now ${POSTS[d.post].label}) could treat the injured.`, target: 'post', ref: `healer:${d.id}`, urgent: false });
  }
  // Newcomers at the gate, once per group.
  const came = s.candidates.filter((c) => c.leaves !== undefined && c.leaves - GATE.stays > s.day - 3);
  if (came.length) out.push({ key: `gate-${came[came.length - 1].leaves}`, icon: '🚪', text: `${came.map((c) => c.name).join(', ')} ${came.length > 1 ? 'wait' : 'waits'} at the gate, hoping to join.`, target: 'gate', urgent: false });
  for (const e of s.events) {
    const urgent = ['raid', 'bandits', 'war', 'creditors'].includes(e.kind) || e.kind === 'fallen' || e.kind === 'call' || e.kind === 'pillClaim' || e.kind === 'theft';
    out.push({ key: `ev-${e.id}`, icon: ['raid', 'bandits', 'war'].includes(e.kind) ? '⚔️' : e.kind === 'creditors' ? '💸' : e.kind === 'fallen' ? '🔥' : e.kind === 'call' ? '📨' : e.kind === 'pillClaim' ? '🌕' : '❗', text: eventView(s, e).title.replace(/^(📨|🌕) /, ''), target: 'event', urgent });
  }
  for (const c of s.calendar) {
    if (s.day < c.announce) continue;
    const name = calLabel(c.ref, c.kind);
    const sent = c.kind === 'realm' && realmTaken(s, c);
    const chosen = chosenFor(s, c);
    if (c.kind === 'realm' && s.day >= c.opens && s.day < c.closes && !sent) {
      const left = c.closes - s.day;
      const last = left <= 3;
      out.push({ key: `cal-o-${c.id}${last ? '-last' : ''}`, icon: '🌀', text: `${name} is open and none of yours are inside. It seals in ${left} day${left === 1 ? '' : 's'}.`, target: 'calendar', ref: c.id, urgent: true });
    }
    if (s.day >= c.opens) continue;
    out.push({ key: `cal-a-${c.id}`, icon: '📅', text: `${name} opens in ${c.opens - s.day} days.`, target: 'calendar', ref: c.id, urgent: false });
    if (c.opens - s.day <= SOON && !sent) {
      const tail = c.kind === 'realm' ? (chosen.length ? ` ${chosen.map((d) => `${d.name}${realmDelay(d) ? ` (${realmDelay(d)})` : ''}`).join(', ')} will go.` : ' No party chosen yet.') : c.kind === 'auction' ? ' Set your bids.' : '';
      out.push({ key: `cal-s-${c.id}`, icon: '⏳', text: `${name} opens in ${c.opens - s.day} days.${tail}`, target: 'calendar', ref: c.id, urgent: c.kind === 'realm' && (!chosen.length || chosen.some((d) => !!realmDelay(d))) });
    }
  }
  // Money trouble: warn in the last days of the month if next month's costs can't be met.
  const monthly = monthlyCosts(s);
  if (s.day % 30 >= 25 && stonesValue(s) < monthly) out.push({ key: `broke-${Math.floor(s.day / 30)}`, icon: '💸', text: `The treasury can't cover next month's costs (${monthly}). Unpaid upkeep ruins buildings.`, target: 'calendar', urgent: true });
  for (const d of s.disciples) {
    if (breakthroughReady(s, d) && s.tribulation?.discipleId !== d.id) out.push({ key: `ready-${d.id}-${d.realm}`, icon: '⚡', text: `${d.name} is ready to break through to ${REALMS[NEXT_REALM[d.realm]!].label}, whenever you decide.`, target: 'disciple', ref: d.id, urgent: false });
    if (d.bottleneck) out.push({ key: `bn-${d.id}-${d.bottleneck.since}`, icon: '🧱', text: `${d.name} hits a ${d.bottleneck.kind === 'major' ? 'great ' : ''}bottleneck. Their cultivation has stopped.`, target: 'disciple', ref: d.id, urgent: false });
    if (d.realm !== 'qi' && d.signature && d.signature.value === undefined) out.push({ key: `resig-${d.id}`, icon: '✴️', text: `${d.name} can choose their signature path again, from paths of their own.`, target: 'disciple', ref: d.id, urgent: false });
    if (d.realm !== 'qi' && !d.signature) out.push({ key: `sig-${d.id}`, icon: '✴️', text: `${d.name} can now form a signature skill.`, target: 'disciple', ref: d.id, urgent: false });
  }
  for (const r of s.rivals) if (!r.ally && allianceNeeds(s, r).every((n) => n.done)) out.push({ key: `ally-${r.id}`, icon: '🤝', text: `The ${r.name} would accept an alliance now, if you propose it.`, target: 'world', ref: r.id, urgent: false });
  // Every goal of the rank met: the trial can be called.
  const goals = rankGoals(s);
  const rank = s.sectRank ?? 0;
  if (goals.length && goals.every((g) => g.done) && !s.trial && (s.trialAfter ?? 0) <= s.day) out.push({ key: `rank-${rank}-${s.trialAfter ?? 0}`, icon: '🎌', text: `Every goal is met. The sect can take its trial to become a ${SECT_RANKS[rank + 1].label}.`, target: 'rank', urgent: false });
  for (const t of s.tales ?? []) if (!t.told && t.day >= s.day - 6) out.push({ key: `tale-${t.id}`, icon: t.good ? '🎉' : '🩸', text: `${t.members.join(', ')} ${t.members.length > 1 ? 'are' : 'is'} back from ${t.title}: ${t.outcome.toLowerCase()}.`, target: 'tale', ref: t.id, urgent: false });
  // Results: a building finished, a party home.
  for (const n of s.news ?? []) if (n.day >= s.day - 3) out.push({ key: `news-${n.id}`, icon: n.icon, text: n.text, target: 'news', urgent: false });
  // A week after an order is given, report what it has produced, so the choice visibly pays off (or doesn't).
  for (const d of s.disciples) {
    if (d.postDay === undefined || d.partyId || s.day - d.postDay < 7 || s.day - d.postDay > 9) continue;
    const made = Object.entries(d.made ?? {}).filter(([, n]) => n > 0).map(([k, n]) => `${Math.round(n)} ${k === 'stones' ? 'stones' : k === 'intel' ? 'realm reports' : ITEMS[k]?.label ?? k}`);
    const p = POSTS[d.post];
    out.push({ key: `order-${d.id}-${d.postDay}`, icon: p.icon, text: `${d.name}, a week as ${p.label}: ${made.length ? made.join(', ') : 'nothing to show yet'}.`, target: 'disciple', ref: d.id, urgent: false });
  }
  return out;
}

export function useAlerts(state: GameState, onUrgent: () => void) {
  const seen = useRef<Set<string> | null>(null);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  if (seen.current === null) {
    // Calendar notices already past at load time are not news; an open realm, pending events and tribulations are.
    seen.current = new Set(candidates(state).filter((a) => a.target === 'calendar' && !a.key.startsWith('cal-o-')).map((a) => a.key));
  }
  useEffect(() => {
    const all = candidates(state);
    const live = new Set(all.map((a) => a.key));
    // Drop alerts for things already dealt with (an event answered, a tribulation over).
    setAlerts((prev) => {
      const kept = prev.filter((a) => (a.target === 'calendar' && !a.key.startsWith('cal-')) || live.has(a.key));
      return kept.length === prev.length ? prev : kept;
    });
    // Failing drops a disciple from their peak; growing ready again is news again. A trip away is not.
    for (const d of state.disciples) if (!atPeak(d)) seen.current!.delete(`ready-${d.id}-${d.realm}`);
    for (const k of seen.current!) if (k.startsWith('lost-') && !live.has(k)) seen.current!.delete(k);
    const fresh = all.filter((a) => !seen.current!.has(a.key));
    if (!fresh.length) return;
    fresh.forEach((a) => seen.current!.add(a.key));
    const now = Date.now();
    setAlerts((prev) => [...fresh.map((a) => ({ ...a, at: now })), ...prev].slice(0, 5));
    if (fresh.some((a) => a.urgent)) onUrgent();
  }, [state, onUrgent]);
  useEffect(() => {
    const id = setInterval(() => setAlerts((prev) => prev.filter((a) => a.urgent || Date.now() - a.at < LIFE_MS)), 1000);
    return () => clearInterval(id);
  }, []);
  return { alerts, dismiss: (key: string) => setAlerts((p) => p.filter((a) => a.key !== key)) };
}

export function Toasts({ alerts, onOpen, onDismiss }: { alerts: Alert[]; onOpen: (a: Alert) => void; onDismiss: (key: string) => void }) {
  return (
    <div className="toasts" aria-live="polite">
      {alerts.map((a) => (
        <div key={a.key} className={`toast ${a.urgent ? 'urgent' : ''}`}>
          <span className="ticon">{a.icon}</span>
          <span className="ttext">{a.text}</span>
          {a.target !== 'news' && <button className="primary small" onClick={() => { onOpen(a); onDismiss(a.key); }}>{a.target === 'calendar' ? (a.ref ? 'Get ready' : 'Open calendar') : a.target === 'disciple' ? 'See them' : a.target === 'rank' ? 'See trial' : a.target === 'build' ? 'See it' : a.target === 'post' ? 'Give the order' : a.target === 'tale' ? 'Hear the story' : a.target === 'gate' ? 'Meet them' : 'Decide'}</button>}
          <button className="link" aria-label="Dismiss" onClick={() => onDismiss(a.key)}>✕</button>
        </div>
      ))}
    </div>
  );
}
