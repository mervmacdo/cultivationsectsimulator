// The training ground: every kind of battle and every spell, one tap each. It uses the game's own battle engine.
import '../next/ui/battle/battle.css';
import './trial.css';
import { Stage, type Mode } from '../next/ui/battle/stage';
import { SPELLS, castSpell, type SpellId } from '../next/ui/battle/spells';
import type { Actor, Realm } from '../next/ui/battle/figure';
import { isMuted, music, play, startSound, toggleMute } from '../next/ui/battle/sound';

const $ = (id: string) => document.getElementById(id)!;
const ROBE: Record<Realm, string> = { qi: '#f7f3ea', foundation: '#4f7fc0', core: '#dba92e' };
const REALM: Record<Realm, string> = { qi: 'Qi', foundation: 'Foundation', core: 'Core' };
const REALM_TEXT: Record<Realm, string> = {
  qi: 'Qi Condensation: small spells thrown by hand, white robes, feet on the ground.',
  foundation: 'Foundation: blue robes, standing on a flying sword, commanding swords, dragons and seals.',
  core: 'Core Formation: gold robes, a halo and a golden light. The sky itself answers.',
};
const GLOW: Record<Realm, number> = { qi: 0xdff6ff, foundation: 0x8fc4ff, core: 0xffd36b };
type SceneId = 'duel' | 'one' | 'party' | 'war';
const SCENES: Record<SceneId, string> = { duel: 'Duel', one: '1 v 3', party: 'Party', war: 'Sect war' };

const us = (art: Actor['art'], realm: Realm, i = 0): Actor => ({ id: `u${i}`, name: ['Lin Feng', 'Su Qingyue', 'Elder Bai'][i] ?? 'Disciple', realm, art, robe: art === 'elder' ? '#9466c4' : ROBE[realm], glow: GLOW[realm] });
const them = (art: Actor['art'], realm: Realm, i = 0): Actor => ({ id: `t${i}`, name: 'Blood Moon', realm, art, robe: '#8f1d22', glow: 0xff7a5a });
const wolf = (i: number, scale = 1): Actor => ({ id: `w${i}`, name: 'Demon wolf', realm: 'qi', art: 'wolf', glow: 0xff5a3a, scale });
const lower: Record<Realm, Realm> = { qi: 'qi', foundation: 'qi', core: 'foundation' };
function cast(scene: SceneId, r: Realm): [Mode, Actor[], Actor[]] {
  if (scene === 'duel') return ['duel', [us('sword', r)], [them('elder', r)]];
  if (scene === 'one') return ['party', [us('woman', r, 1)], [wolf(0), wolf(1), wolf(2)]];
  if (scene === 'party') return ['party', [us('sword', r), us('woman', r, 1), us('elder', r, 2)], [them('sword', r), them('woman', r, 1), them('sword', r, 2)]];
  const army = (make: typeof us) => [make('elder', r, 2), make('sword', r, 0), make('woman', r, 1), ...Array.from({ length: 8 }, (_, i) => make(i % 2 ? 'woman' : 'sword', lower[r], i + 3))];
  return ['war', army(us), army(them)];
}

const st = await Stage.create($('host'));
let scene: SceneId = 'party', realm: Realm = 'foundation', busy = false, health = 1, turn = 0;
Object.assign(window, { trial: { st, get busy() { return busy; } } });

async function lock(fn: () => Promise<void>): Promise<void> {
  if (busy) return;
  busy = true; draw();
  try { await fn(); } catch (e) { console.warn(e); $('say').textContent = 'Something went wrong with that one. Pick another fight.'; }
  busy = false; draw();
}
const setUp = () => lock(async () => {
  st.clearBanner(); st.drop();
  await st.cast(...cast(scene, realm), scene === 'one' || scene === 'party' ? 'pass' : 'gate');
  health = 1; turn = 0;
  $('say').textContent = REALM_TEXT[realm];
  if (scene === 'duel') await st.versus(st.left[0], st.right[0], [REALM[realm], REALM[realm]]);
});
async function answer(): Promise<void> {
  if (health <= 0) {
    st.thin('right', 0);
    await st.wait(0.6); await st.banner('Victory', true); await st.wait(1.3);
    st.clearBanner(); for (const f of st.right) f.stand(); health = 1;
    return;
  }
  st.thin('right', health);
  if (scene === 'war') return st.clash('right', () => {});
  const foes = st.standing('right'), f = foes[turn++ % foes.length], to = st.standing('left')[turn % st.standing('left').length];
  await st.melee(f, to, () => { void to.recoil(); });
}
const spell = (id: SpellId) => lock(async () => {
  const line = st.standing('left').slice(0, 3), f = line[turn % line.length];
  $('say').textContent = SPELLS[id].text;
  await castSpell(st, f, id, st.standing('right'), (t, share) => { if (share > 0.2) void t.recoil(0.7); });
  health -= 0.34;
  st.drop();
  await answer();
});
const together = () => lock(async () => {
  $('say').textContent = scene === 'war' ? 'Every sword the sect owns goes up at once, and then both lines charge.' : 'Swords out. No spells, just steel.';
  if (scene === 'war') { await st.volley('left', GLOW[realm], () => {}); await st.clash('left', () => {}); }
  else for (const f of st.standing('left')) { const to = st.standing('right')[0]; await st.melee(f, to, () => { void to.recoil(); }); }
  health -= 0.34;
  await answer();
});
const ward = () => lock(async () => { $('say').textContent = 'The eight trigrams turn in front of the line and stop the next blow.'; if (!st.shielded) await st.raise('left', 0x7fe0c4); });

function button(text: string, on: () => void, pressed?: boolean): HTMLButtonElement {
  const b = document.createElement('button');
  b.textContent = text; b.disabled = busy;
  if (pressed !== undefined) b.setAttribute('aria-pressed', String(pressed));
  b.onclick = () => { startSound(); play('swing'); music(true); on(); };
  return b;
}
function draw(): void {
  $('scenes').replaceChildren(...(Object.keys(SCENES) as SceneId[]).map((k) => button(SCENES[k], () => { scene = k; void setUp(); }, k === scene)));
  $('realms').replaceChildren(...(Object.keys(REALM) as Realm[]).map((k) => button(REALM[k], () => { realm = k; void setUp(); }, k === realm)));
  $('spells').replaceChildren(...(Object.keys(SPELLS) as SpellId[]).filter((k) => SPELLS[k].realm === realm).map((k) => button(SPELLS[k].label, () => void spell(k))), button(scene === 'war' ? 'All swords, charge' : 'Swords only', () => void together()), button('Raise the ward', () => void ward()));
}
const mute = $('mute');
const label = () => { mute.textContent = isMuted() ? '🔇 Sound off' : '🔊 Sound on'; };
mute.onclick = () => { startSound(); toggleMute(); label(); };
label();
await setUp();
$('load').remove();
