// The sect at a glance: treasury, everything in the storehouse and in disciples' hands,
// the roster, buildings, production and rivals. Read-only; actions live in the side panel.
import {
  BACKGROUNDS, BUILDINGS, ELEMENTS, ITEMS, POSTS, rootName, RANK_LABEL, REALMS, capacity, defence, power, rankOf, realmLabel, stonesValue, tideForce, monthlyCosts, upkeep, HOSTILE, RAID_FORCE, TEMPER_TEXT,
  type BuildingId, type GameState, type ItemKind,
} from '../../sim';
import { Mood } from '../common';

const KINDS: { kind: ItemKind; label: string }[] = [
  { kind: 'artifact', label: 'Artifacts & weapons' },
  { kind: 'pill', label: 'Pills' },
  { kind: 'material', label: 'Materials' },
  { kind: 'method', label: 'Cultivation methods' },
  { kind: 'skill', label: 'Skills' },
  { kind: 'recipe', label: 'Alchemy recipes' },
  { kind: 'plan', label: 'Refining plans' },
  { kind: 'talisman', label: 'Talismans & scrolls' },
  { kind: 'pattern', label: 'Talisman patterns & scroll texts' },
  { kind: 'treasure', label: 'Sect treasures' },
];
const n = (x: number) => Math.round(x).toLocaleString();

export function Dashboard({ state }: { state: GameState }) {
  const s = state;
  const stones = stonesValue(s);
  const stored = Object.entries(s.items).filter(([id, q]) => q > 0 && ITEMS[id]);
  const storeValue = stored.reduce((t, [id, q]) => t + ITEMS[id].value * q, 0);
  // What disciples carry: weapons, known methods and skills.
  const carried: Record<string, string[]> = {};
  for (const d of s.disciples) {
    for (const id of [d.weapon, d.method, ...d.skills]) if (id) (carried[id] ??= []).push(d.name.split(' ')[1]);
  }
  const carriedValue = s.disciples.reduce((t, d) => t + (d.weapon ? ITEMS[d.weapon].value : 0), 0);
  const stipend = s.disciples.reduce((t, d) => t + s.policies.stipend[rankOf(d)], 0);
  const byRealm = (Object.keys(REALMS) as (keyof typeof REALMS)[]).map((r) => [REALMS[r].label, s.disciples.filter((d) => d.realm === r).length] as const);
  const purses = s.disciples.reduce((t, d) => t + d.purse, 0);
  const strongest = [...s.disciples].sort((a, b) => power(s, b) - power(s, a))[0];
  const away = s.disciples.filter((d) => d.partyId).length;
  const injured = s.disciples.filter((d) => d.injuryDays > 0).length;
  const targets = { ...s.policies.pillTargets, ...s.policies.forgeTargets };

  const monthly = monthlyCosts(s);
  const tide = s.calendar.find((c) => c.kind === 'tide');
  const threat = Math.max(0, ...s.rivals.filter((r) => r.relation <= HOSTILE).map((r) => r.strength * RAID_FORCE));
  const def = defence(s);

  return (
    <div className="dash">
      <div className={`threats ${stones < monthly || def < threat || (s.debt ?? 0) > 0 ? 'danger' : ''}`}>
        <h3>Survival</h3>
        <div className="small">💠 Monthly costs: {n(upkeep(s))} upkeep + {n(stipend)} stipends = <strong>{n(monthly)}</strong>; treasury {n(stones)} ({stones >= monthly ? `${Math.floor(stones / Math.max(1, monthly))} months` : <span className="bad">not enough for next month</span>}).{(s.debt ?? 0) > 0 && <span className="bad"> Upkeep unpaid {s.debt} month(s): buildings fall into ruin after 2.</span>}</div>
        <div className="small">⚔️ Strongest hostile raid: about {n(threat)} vs your defence {n(def)} {threat > def ? <span className="bad">(you would lose)</span> : threat ? <span className="good">(you would hold)</span> : '(no hostile sects)'}</div>
        {tide && <div className="small">🐺 Next demon beast tide: {s.day >= tide.announce ? `about ${n(tideForce(s, tide))} strong in ${tide.opens - s.day} days` : `expected in about ${tide.opens - s.day} days, stronger every year`} {s.day >= tide.announce && (tideForce(s, tide) > def ? <span className="bad">(you would be overrun)</span> : <span className="good">(you would hold)</span>)}</div>}
        {s.loan && <div className="small bad">📜 Owing the Jade Lake lenders {s.loan.amount} a month for {s.loan.months} more month(s). Miss one and they take a building.</div>}
        {s.tribute && <div className="small bad">🪙 Paying {s.tribute.amount} a month in tribute to the {s.rivals.find((r) => r.id === s.tribute!.rival)?.name} for {s.tribute.months} more month(s).</div>}
        {(s.falls ?? 0) > 0 && <div className="small muted">🔥 The sect has fallen and been rebuilt {s.falls} time{s.falls === 1 ? '' : 's'}.</div>}
        {(s.drought ?? 0) > s.day && <div className="small bad">🏜️ Qi drought: cultivation slowed for {s.drought! - s.day} more days.</div>}
      </div>
      <div className="tiles">
        <Tile icon="💠" label="Spirit stones" value={n(stones)} sub={`${s.stones.low} low · ${s.stones.mid} mid · ${s.stones.high} high`} />
        <Tile icon="📦" label="Storehouse value" value={n(storeValue)} sub={`${stored.length} kinds of item`} />
        <Tile icon="🗡️" label="Carried by disciples" value={n(carriedValue)} sub="weapons in use" />
        <Tile icon="🏦" label="Total wealth" value={n(stones + storeValue + carriedValue)} sub="stones + items, in low stones" />
        <Tile icon="🧘" label="Disciples" value={`${s.disciples.length} / ${capacity(s)}`} sub={byRealm.filter(([, c]) => c).map(([l, c]) => `${c} ${l}`).join(' · ')} />
        <Tile icon="📜" label="Renown" value={n(s.renown)} sub={`Main Hall level ${s.buildings.hall}`} />
        <Tile icon="🛡️" label="Defence at home" value={n(defence(s))} sub={strongest ? `strongest: ${strongest.name} ⚔️${n(power(s, strongest))}` : ''} />
        <Tile icon="📅" label="Monthly costs" value={n(monthly)} sub={`${n(upkeep(s))} upkeep + ${n(stipend)} stipends · purses ${n(purses)}`} />
        <Tile icon="🗺️" label="Away / injured" value={`${away} / ${injured}`} sub={`${s.parties.length} parties out`} />
      </div>

      <h3>Items and artifacts</h3>
      <div className="itemGroups">
        {KINDS.map((g) => {
          const ids = Array.from(new Set([...stored.map(([id]) => id), ...Object.keys(carried)])).filter((id) => ITEMS[id].kind === g.kind);
          return (
            <div key={g.kind} className="itemGroup">
              <h4>{g.label}</h4>
              {ids.length === 0 ? <p className="muted small">None yet.</p> : (
                <table className="dtable small">
                  <thead><tr><th>Item</th><th>Stored</th><th>Value</th><th>With</th></tr></thead>
                  <tbody>
                    {ids.map((id) => (
                      <tr key={id} title={ITEMS[id].text}>
                        <td>{ITEMS[id].icon} {ITEMS[id].label}{s.policies.hall[id] !== undefined ? ' · 🏅hall' : ''}</td>
                        <td>{s.items[id] ?? 0}{targets[id] ? <span className="muted"> / aim {targets[id]}</span> : ''}</td>
                        <td>{ITEMS[id].value}</td>
                        <td className="muted">{carried[id]?.join(', ') ?? ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          );
        })}
      </div>

      <h3>Disciples</h3>
      <div className="tableScroll"><table className="dtable small wide">
        <thead><tr><th>Name</th><th>Root</th><th>Upbringing</th><th>Rank</th><th>Realm</th><th>Order</th><th>⚔️ Power</th><th>Mood · loyalty</th><th>🏅 Contribution</th><th>👛 Purse</th><th>Weapon</th><th>Doing</th></tr></thead>
        <tbody>
          {[...s.disciples].sort((a, b) => power(s, b) - power(s, a)).map((d) => (
            <tr key={d.id}>
              <td><strong>{d.name}</strong>{d.signature ? <div className="muted">✴️ {d.signature.name}</div> : null}</td>
              <td title={rootName(d)}>{d.elements.map((e) => ELEMENTS[e].icon).join('')} {d.root}</td>
              <td>{BACKGROUNDS[d.background].label}</td>
              <td>{RANK_LABEL[rankOf(d)]}</td>
              <td>{realmLabel(d)}</td>
              <td>{POSTS[d.post].icon} {POSTS[d.post].label}</td>
              <td>{n(power(s, d))}</td>
              <td><Mood d={d} /></td>
              <td>{Math.floor(d.contribution)}</td>
              <td>{d.purse}</td>
              <td>{d.weapon ? `${ITEMS[d.weapon].icon} ${ITEMS[d.weapon].label}` : '—'}</td>
              <td className="muted">{d.partyId ? 'away' : d.injuryDays ? `injured ${d.injuryDays}d` : d.thought}</td>
            </tr>
          ))}
        </tbody>
      </table></div>

      <div className="dashCols">
        <div>
          <h3>Buildings</h3>
          <table className="dtable small">
            <tbody>
              {(Object.keys(BUILDINGS) as BuildingId[]).map((b) => (
                <tr key={b}>
                  <td>{BUILDINGS[b].icon} {BUILDINGS[b].label}</td>
                  <td><Pips level={s.buildings[b]} max={BUILDINGS[b].max} /></td>
                  <td className="muted">{s.construction?.building === b ? `building, ${s.construction.daysLeft}d left` : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div>
          <h3>Orders</h3>
          <table className="dtable small">
            <tbody>
              {(Object.keys(POSTS) as (keyof typeof POSTS)[]).map((p) => {
                const who = s.disciples.filter((d) => d.post === p);
                return who.length ? <tr key={p}><td>{POSTS[p].icon} {POSTS[p].label}</td><td>{who.length}</td><td className="muted">{who.map((d) => d.name.split(' ')[1]).join(', ')}</td></tr> : null;
              })}
            </tbody>
          </table>
          <h3>Rival sects</h3>
          <table className="dtable small">
            <tbody>
              {s.rivals.map((r) => (
                <tr key={r.id} title={r.temper ? TEMPER_TEXT[r.temper] : ''}>
                  <td style={{ borderLeft: `4px solid ${r.color}` }}>{r.name}{r.ally ? ' 🤝' : ''}<div className="muted">{r.patriarch}{r.temper ? ` · ${r.temper}` : ''}</div></td>
                  <td>⚔️ {n(r.strength)}</td>
                  <td className={r.relation < 0 ? 'bad' : 'good'}>{r.relation > 0 ? '+' : ''}{Math.round(r.relation)}{(r.grudge ?? 0) >= 10 ? <div className="bad">grudge {Math.round(r.grudge!)}</div> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function Tile({ icon, label, value, sub }: { icon: string; label: string; value: string; sub: string }) {
  return (
    <div className="tile">
      <div className="tlabel">{icon} {label}</div>
      <div className="tvalue">{value}</div>
      <div className="tsub">{sub}</div>
    </div>
  );
}

function Pips({ level, max }: { level: number; max: number }) {
  return <span className="pips">{Array.from({ length: max }, (_, i) => <i key={i} className={i < level ? 'on' : ''} />)} {level}</span>;
}
