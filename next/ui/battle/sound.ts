// Every battle sound is made here in code, so there is no recording to license.
let ac: AudioContext | undefined;
let out: GainNode;
let noise: AudioBuffer;
let muted = (() => { try { return localStorage.getItem('sect-battle-sound') === 'off'; } catch { return false; } })();
let beat: ReturnType<typeof setInterval> | undefined;
let step = 0;
const SCALE = [146.8, 174.6, 196, 220, 261.6, 293.7, 349.2, 392]; // D minor pentatonic

/** Browsers only allow sound after a tap, so call this from a click. */
export function startSound(): void {
  if (ac) { void ac.resume(); return; }
  try { ac = new AudioContext(); } catch { return; }
  out = ac.createGain();
  out.gain.value = muted ? 0 : 0.8;
  out.connect(ac.createDynamicsCompressor()).connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  void ac.resume();
}
export const isMuted = () => muted;
export function toggleMute(): boolean {
  muted = !muted;
  if (ac) out.gain.value = muted ? 0 : 0.8;
  try { localStorage.setItem('sect-battle-sound', muted ? 'off' : 'on'); } catch { /* not kept */ }
  return muted;
}

function env(t: number, peak: number, attack: number, len: number): GainNode {
  const g = ac!.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  g.connect(out);
  return g;
}
function tone(type: OscillatorType, f0: number, f1: number, peak: number, len: number, delay = 0, attack = 0.005): void {
  const t = ac!.currentTime + delay, o = ac!.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + len);
  o.connect(env(t, peak, attack, len));
  o.start(t); o.stop(t + len);
}
function hiss(type: BiquadFilterType, f0: number, f1: number, q: number, peak: number, len: number, delay = 0, attack = 0.005): void {
  const t = ac!.currentTime + delay, s = ac!.createBufferSource(), f = ac!.createBiquadFilter();
  s.buffer = noise; s.loop = true;
  f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(f1, t + len);
  s.connect(f).connect(env(t, peak, attack, len));
  s.start(t, Math.random()); s.stop(t + len);
}
function pluck(f: number, delay: number, vol: number): void {
  tone('triangle', f, f * 0.995, vol, 1.8, delay);
  tone('sine', f * 2.01, f * 2, vol * 0.4, 0.8, delay);
}

const SOUNDS = {
  drum: () => { tone('sine', 130, 42, 0.7, 0.5); hiss('lowpass', 900, 120, 1, 0.25, 0.12); },
  swing: () => hiss('bandpass', 900, 5200, 2.5, 0.5, 0.22, 0, 0.07),
  steel: () => { for (const [f, l] of [[2093, 0.9], [3151, 0.7], [4710, 0.5]]) tone('sine', f, f * 0.995, 0.08, l); hiss('highpass', 4000, 7000, 1, 0.2, 0.07); },
  hit: () => { tone('sine', 190, 48, 0.8, 0.28); hiss('lowpass', 2600, 200, 1, 0.6, 0.16); },
  thunder: () => { hiss('highpass', 1200, 500, 0.7, 0.9, 0.16); hiss('lowpass', 1400, 60, 1, 1, 1.9, 0.04); tone('sine', 70, 28, 0.8, 1.3, 0.03); },
  bell: () => { for (const [m, l] of [[1, 2.6], [2.4, 1.8], [2.99, 1.4], [4.1, 0.9]]) tone('sine', 196 * m, 196 * m, 0.2 / m, l); },
  roar: () => { tone('sawtooth', 120, 46, 0.4, 1.1, 0, 0.15); tone('sawtooth', 127, 50, 0.3, 1.1, 0, 0.2); hiss('bandpass', 700, 240, 1.5, 0.8, 1.1, 0, 0.16); },
  rise: () => { hiss('bandpass', 300, 4200, 3, 0.35, 0.8, 0, 0.6); tone('sine', 220, 880, 0.12, 0.8, 0, 0.5); },
  fire: () => { hiss('lowpass', 500, 2400, 1, 0.7, 0.7, 0, 0.2); tone('sine', 90, 40, 0.4, 0.6); },
  frost: () => { for (let i = 0; i < 5; i++) tone('sine', 1800 + i * 430, 1700 + i * 430, 0.06, 0.5, i * 0.05); },
  army: () => { hiss('bandpass', 500, 900, 0.8, 0.6, 1.4, 0, 0.5); for (let i = 0; i < 4; i++) tone('sine', 120, 45, 0.5, 0.35, i * 0.24); },
  win: () => [0, 2, 3, 5, 7].forEach((n, i) => pluck(SCALE[n] * 2, i * 0.14, 0.32)),
  lose: () => [5, 3, 1, 0].forEach((n, i) => pluck(SCALE[n], i * 0.3, 0.32)),
};
export type SoundName = keyof typeof SOUNDS;
export function play(name: SoundName): void {
  if (ac && !muted) SOUNDS[name]();
}
export function music(on: boolean): void {
  clearInterval(beat);
  if (!on) return;
  beat = setInterval(() => {
    if (!ac || muted || document.hidden) return;
    const s = step++ % 16;
    if (s % 8 === 0) tone('sine', 95, 45, 0.4, 0.4);
    if (s === 5 || s === 6 || s === 13) tone('sine', 140, 80, 0.16, 0.2);
    if ([0, 3, 4, 7, 8, 11, 14].includes(s)) pluck(SCALE[(s * 5 + (step >> 4) * 3) % 8], 0, 0.1);
  }, 230);
}
