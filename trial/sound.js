// Every sound is made here in code, so there is no recording to license.
const Sound = (() => {
  let ac, out, noise, muted = false, beat;
  const freq = [146.8, 174.6, 196, 220, 261.6, 293.7, 349.2, 392]; // D minor pentatonic

  function start() {
    if (ac) return ac.resume();
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ac.createDynamicsCompressor();
    out = ac.createGain();
    out.gain.value = muted ? 0 : 0.8;
    out.connect(comp).connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ac.resume();
  }
  const env = (t, peak, attack, len) => {
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    g.connect(out);
    return g;
  };
  function tone(type, f0, f1, peak, len, delay = 0, attack = 0.005) {
    if (!ac) return;
    const t = ac.currentTime + delay, o = ac.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + len);
    o.connect(env(t, peak, attack, len));
    o.start(t); o.stop(t + len);
  }
  function hiss(type, f0, f1, q, peak, len, delay = 0, attack = 0.005) {
    if (!ac) return;
    const t = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter();
    s.buffer = noise; s.loop = true;
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + len);
    s.connect(f).connect(env(t, peak, attack, len));
    s.start(t, Math.random()); s.stop(t + len);
  }
  function pluck(f, delay, vol) { // a plucked silk string
    tone('triangle', f, f * 0.995, vol, 1.8, delay);
    tone('sine', f * 2.01, f * 2, vol * 0.4, 0.8, delay);
    tone('sine', f * 3.02, f * 3, vol * 0.2, 0.35, delay);
  }

  const play = {
    drum: (v = 0.7) => { tone('sine', 130, 42, v, 0.5); hiss('lowpass', 900, 120, 1, v * 0.35, 0.12); },
    swing: () => hiss('bandpass', 900, 5200, 2.5, 0.5, 0.22, 0, 0.07),
    steel: () => { for (const [f, l] of [[2093, 0.9], [3151, 0.7], [4710, 0.5], [6230, 0.3]]) tone('sine', f, f * 0.995, 0.09, l); hiss('highpass', 4000, 7000, 1, 0.25, 0.07); },
    hit: () => { tone('sine', 190, 48, 0.8, 0.28); hiss('lowpass', 2600, 200, 1, 0.6, 0.16); },
    thunder: () => { hiss('highpass', 1200, 500, 0.7, 0.9, 0.16); hiss('lowpass', 1400, 60, 1, 1, 1.9, 0.04); tone('sine', 70, 28, 0.8, 1.3, 0.03); },
    bell: () => { for (const [m, l] of [[1, 2.6], [2.4, 1.8], [2.99, 1.4], [4.1, 0.9]]) tone('sine', 196 * m, 196 * m, 0.2 / m, l); },
    roar: () => { tone('sawtooth', 120, 46, 0.4, 1.1, 0, 0.15); tone('sawtooth', 127, 50, 0.3, 1.1, 0, 0.2); hiss('bandpass', 700, 240, 1.5, 0.8, 1.1, 0, 0.16); },
    rise: () => { hiss('bandpass', 300, 4200, 3, 0.35, 0.8, 0, 0.6); tone('sine', 220, 880, 0.12, 0.8, 0, 0.5); },
    win: () => [0, 2, 3, 5, 7].forEach((n, i) => pluck(freq[n] * 2, i * 0.14, 0.32)),
    lose: () => [5, 3, 1, 0].forEach((n, i) => pluck(freq[n], i * 0.3, 0.32)),
  };

  let step = 0;
  function music(on) {
    clearInterval(beat);
    if (!on) return;
    beat = setInterval(() => {
      if (!ac || document.hidden) return;
      const s = step++ % 16;
      if (s % 8 === 0) tone('sine', 95, 45, 0.4, 0.4);
      if (s === 5 || s === 6 || s === 13) tone('sine', 140, 80, 0.16, 0.2);
      if ([0, 3, 4, 7, 8, 11, 14].includes(s)) pluck(freq[(s * 5 + (step >> 4) * 3) % 8], 0, 0.11);
    }, 230);
  }
  return {
    start, music, play: (name, v) => ac && play[name](v),
    toggle() { muted = !muted; if (out) out.gain.value = muted ? 0 : 0.8; return muted; },
  };
})();
