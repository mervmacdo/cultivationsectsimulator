// The trial fight itself: three disciples, three beasts, one technique each.
{
  const $ = (id) => document.getElementById(id);
  const QI = 3, COST = 2, LINE = 100;
  const world = new PIXI.Container();
  let heroes = [], beasts = [], scene, mist = [], petals = 0, busy = true, line = LINE, round = 0, seal = null, omen = null;

  const load = (src) => new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(new Error(src)); i.src = src; });
  const alive = () => beasts.filter((b) => b.hp > 0);
  const say = (t) => { $('say').textContent = t; };
  /** Shows the face part of a painting inside a box `w` wide. */
  function crop(img, a, w) { const s = w / a.face[2]; Object.assign(img.style, { width: `${s}px`, maxWidth: 'none', left: `${-a.face[0] * s}px`, top: `${-a.face[1] * s * (a.img.height / a.img.width)}px` }); }

  function layout() {
    W = app.screen.width; H = app.screen.height;
    const tall = H > W, floor = H - ($('panel').offsetHeight || (tall ? 270 : 170)) + (tall ? 22 : 18);
    const s = Math.max((W * 1.15) / scene.texture.width, (floor * (tall ? 1.42 : 1.5)) / scene.texture.height);
    scene.scale.set(s); scene.y = floor + 46 - scene.texture.height * s;
    // Your line stands in front on the left, the beasts come from the back on the right.
    const size = tall ? Math.min(floor * 0.42, W * 0.58) : floor * 0.74;
    const at = tall ? [[0.42, 0.01], [0.16, -0.05], [0.7, 0.03]] : [[0.3, 0], [0.1, -0.03], [0.2, 0.05]];
    heroes.forEach((h, i) => h.fig.place(W * at[i][0], floor + size * at[i][1], size));
    const bat = tall ? [[0.2, 0.61], [0.86, 0.69], [0.6, 0.6]] : [[0.56, 0.86], [0.88, 1.02], [0.74, 0.9]];
    beasts.forEach((b, i) => b.fig.place(W * bat[i][0], floor * bat[i][1], (tall ? W * 0.42 : floor * 0.54) * b.size));
    mist.forEach((m, i) => { m.width = W * 1.9; m.height = H * 0.3; m.y = [floor * 0.42, floor * 0.6, floor * 0.99][i]; });
  }

  function cards() {
    $('cards').innerHTML = '';
    heroes.forEach((h) => {
      const b = document.createElement('button'), i = document.createElement('img'), s = document.createElement('span');
      b.className = 'card'; b.id = `card-${h.id}`; b.style.setProperty('--robe', h.robe); i.src = h.src; i.alt = '';
      s.innerHTML = `<b>${h.move}</b>${h.name}<em aria-label="${h.qi} of ${QI} qi">${Array.from({ length: QI }, (_, k) => `<i class="${k < h.qi ? 'on' : ''}"></i>`).join('')}</em>`;
      b.setAttribute('aria-label', `${h.name}: ${h.move}, ${h.blurb}. ${h.qi} of ${QI} qi.`); b.append(i, s); b.disabled = busy || h.qi < COST; b.onclick = () => turn(() => technique(h), h);
      $('cards').append(b); crop(i, h, Math.min(b.clientWidth, 120)); if (b.clientWidth > 140) i.style.left = `${b.clientWidth - 120 - h.face[0] * (120 / h.face[2])}px`;
    });
    $('charge').disabled = busy;
  }
  function bars() {
    const sum = (f) => beasts.reduce((n, b) => n + f(b), 0);
    $('lineBar').style.transform = `scaleX(${Math.max(0, line / LINE)})`;
    $('foeBar').style.transform = `scaleX(${sum((b) => Math.max(0, b.hp)) / sum((b) => b.max)})`;
  }

  // ---- blows ------------------------------------------------------------------------------------
  function hurt(b, n, dir = 1) {
    if (b.hp <= 0) return;
    b.hp -= n; bars(); number(b.fig.cx, Math.max(100, b.fig.cy - b.fig.h * 0.2), n, 0xffe08a, n > 40 ? 64 : 42);
    if (b.hp > 0) return void b.fig.recoil(dir);
    burst(b.fig.cx, b.fig.cy, 40, 0xb04dff, 520);
    b.fig.glow(1, 0.9); over(0.9, (k) => { b.fig.root.alpha = 1 - k; b.fig.squash = 0.4 * k; b.fig.dy = 30 * k; });
  }
  async function dash(h, b, n, last) {
    const f = h.fig, x = Math.max(f.w * 0.45, b.fig.x - b.fig.w * 0.3 - f.w * 0.2) - f.x, y = b.fig.y - f.y + f.h * 0.25;
    await over(0.16, (k) => { f.lean = -0.08 * k; f.squash = 0.05 * k; });
    Sound.play('swing'); f.pose('act'); f.lift(true);
    let g = 0;
    await over(0.17, (k, raw) => { f.dx = x * k; f.dy = y * k; f.lean = 0.14 * (1 - k); f.squash = 0; f.zoom = 1 - 0.18 * k; if (raw > g) { g += 0.22; f.ghost(h.glow); } }, ease.in);
    slash(b.fig.cx, b.fig.cy, b.fig.h * 0.62, rnd(-0.9, 0.5), h.glow); Sound.play('steel'); Sound.play('hit');
    burst(b.fig.cx, b.fig.cy, 18, h.glow, 560); hitStop(0.07); shake(last ? 14 : 8); hurt(b, n, 1);
    await wait(0.2); f.pose('idle');
    await over(0.3, (k) => { f.dx = x * (1 - k); f.dy = y * (1 - k) - Math.sin(k * 3.14) * 40; f.lean = 0; f.zoom = 0.82 + 0.18 * k; }, ease.io);
    f.lift(false);
  }
  async function cutIn(h) {
    const c = $('cut'), i = c.querySelector('img'); const art = h.act ?? h; i.src = art.src; c.style.setProperty('--robe', h.robe); c.querySelector('b').textContent = h.move;
    crop(i, art, Math.min(W * 0.62, 330)); c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
    Sound.play('rise'); Sound.play('drum'); h.fig.glow(0.7, 0.9);
    for (let k = 0; k < 24; k++) spark(h.fig.cx + rnd(-60, 60), h.fig.y, 0, rnd(-260, -90), { tint: h.glow, life: rnd(0.6, 1.2), size: rnd(8, 18), drag: 0.4 });
    await wait(0.92); c.classList.remove('go');
  }

  const MOVES = {
    async swords(h) {
      const n = 15, list = alive(), f = h.fig, swords = Array.from({ length: n }, () => flyingSword(Math.max(70, f.h * 0.3), 0x8fd8ff));
      const home = (i) => { const a = Math.PI * (1.08 + (0.84 * i) / (n - 1)), r = Math.min(W * 0.42, f.h * 0.95); return [W * (W > H ? 0.26 : 0.5) + Math.cos(a) * r, f.y - f.h * 0.75 + Math.max(-f.h * (W > H ? 0.1 : 1), Math.sin(a) * r * 0.75)]; };
      Sound.play('swing');
      await over(0.75, (k, raw) => swords.forEach((s, i) => { const [x, y] = home(i), q = ease.back(Math.min(1, raw * 1.6 + 0.001)); s.position.set(f.cx + (x - f.cx) * q, f.cy + (y - f.cy) * q); s.rotation = -1.57; s.alpha = Math.min(1, raw * 4); }), ease.line);
      const dealt = new Map(list.map((b) => [b, 0]));
      await Promise.all(swords.map(async (s, i) => {
        await wait(i * 0.055);
        const b = list[i % list.length], x0 = s.x, y0 = s.y, x1 = b.fig.cx + rnd(-0.2, 0.2) * b.fig.w, y1 = b.fig.cy + rnd(-0.25, 0.25) * b.fig.h, a = Math.atan2(y1 - y0, x1 - x0);
        await over(0.07, (k) => { s.rotation = -1.57 + Math.atan2(Math.sin(a + 1.57), Math.cos(a + 1.57)) * k; });
        await over(0.17, (k) => { s.position.set(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k); spark(s.x, s.y, 0, 0, { tint: 0x8fd8ff, size: 20, life: 0.28 }); }, ease.in);
        Sound.play('steel'); burst(x1, y1, 7, 0xbfe8ff, 380); shake(7); b.fig.recoil(1, 0.5); s.destroy({ children: true });
        dealt.set(b, dealt.get(b) + 1);
        if (dealt.get(b) === Math.ceil((n - list.indexOf(b)) / list.length)) hurt(b, 34);
      }));
    },
    async ward(h) {
      const r = Math.min(W * 0.42, H * 0.26);
      seal?.destroy({ children: true }); seal = wardSeal(r, h.glow); Sound.play('bell'); flash(h.glow, 0.25);
      ring(h.fig.cx, h.fig.cy, W * 0.7, h.glow, 0.9);
      await over(0.7, (k) => { seal.scale.set(k); seal.alpha = k * 0.85; }, ease.back);
      line = Math.min(LINE, line + 18); bars(); number(h.fig.cx, h.fig.cy - 90, '+18', 0x9ff0d5);
    },
    async thunder(h) {
      const tx = h.fig.x + h.fig.h * 0.316, ty = h.fig.y - h.fig.h * 0.837; // the talisman in the outstretched hand
      burst(tx, ty, 26, 0x9fdcff, 420); lightning(tx, ty, 0.5, 0x7fc8ff);
      const b = alive().at(-1), y = b.fig.y - b.fig.h * 0.1;
      await over(0.5, (k) => { world.tint = PIXI.Color.shared.setValue([1 - 0.55 * k, 1 - 0.55 * k, 1 - 0.4 * k]).toNumber(); });
      for (let i = 0; i < 2; i++) { lightning(b.fig.cx + rnd(-60, 60), y, 0.2); Sound.play('steel'); flash(0xcfc4ff, 0.3, 0.2); await wait(0.24); }
      Sound.play('thunder'); lightning(b.fig.cx, y, 0.6); lightning(b.fig.cx + 14, y, 0.5, 0xffffff); flash(0xffffff, 0.6, 0.35);
      hitStop(0.05); shake(30); ring(b.fig.cx, y, W * 0.6, 0xb9a2ff, 0.8); burst(b.fig.cx, b.fig.cy, 60, 0xb9a2ff, 760); hurt(b, 72);
      slowMo(0.3, 0.7);
      await over(0.6, (k) => { world.tint = PIXI.Color.shared.setValue([0.45 + 0.55 * k, 0.45 + 0.55 * k, 0.6 + 0.4 * k]).toNumber(); });
    },
  };
  async function technique(h) { h.qi -= COST; await cutIn(h); h.fig.pose('act'); await MOVES[h.kind](h); await wait(0.25); h.fig.pose('idle'); }
  async function together() {
    for (const h of heroes) { const b = alive()[0]; if (!b) break; await dash(h, b, 16 + Math.floor(rnd(0, 6)), h === heroes.at(-1)); }
  }

  // ---- the beasts answer ------------------------------------------------------------------------
  async function strike(b, power) {
    const h = heroes[Math.floor(rnd(0, 3))], f = b.fig, x = h.fig.x - f.x + f.w * 0.42, y = h.fig.y - f.y - h.fig.h * 0.12;
    if (b.king) { Sound.play('roar'); shake(6); await over(0.35, (k) => { f.zoom = 1 + 0.12 * k; f.lean = 0.04 * k; }); }
    else await over(0.2, (k) => { f.squash = 0.12 * k; });
    f.pose('act'); f.lift(true);
    await over(0.26, (k) => { f.dx = x * k; f.dy = y * k - Math.sin(k * 3.14) * f.h * 0.3; f.squash = 0; f.zoom = 1 + 0.3 * k; }, ease.in);
    if (seal) {
      Sound.play('bell'); shake(6); ring(f.cx, h.fig.cy, 190, 0x7fe0c4); burst(f.cx, h.fig.cy, 20, 0x7fe0c4, 480); power = Math.round(power * 0.3);
    } else {
      Sound.play('hit'); shake(b.king ? 24 : 12); hitStop(0.06); flash(0x9c1408, 0.35);
      for (let i = -1; i < 2; i++) slash(h.fig.cx + i * 26, h.fig.cy, h.fig.h * 0.36, 0.9, 0xff5a3a, 0.4);
    }
    line -= power; bars(); number(h.fig.cx, Math.max(100, h.fig.cy - 40), power, 0xff8a6e, 46); h.fig.recoil(-1, seal ? 0.4 : 1);
    await wait(0.28); f.pose('idle');
    await over(0.35, (k) => { f.dx = x * (1 - k); f.dy = y * (1 - k); f.zoom = 1.3 - 0.3 * k; f.lean = 0; }, ease.io);
    f.lift(false);
  }
  async function beastsTurn() {
    for (const b of alive()) { if (line <= 0) return; await strike(b, b.king ? (omen ? 38 : 14) : 8); }
    if (seal) { const s = seal; seal = null; over(0.4, (k) => { s.alpha = 0.85 * (1 - k); s.scale.set(1 + k); }).then(() => s.destroy({ children: true })); }
    omen = null;
  }

  async function turn(act, h) {
    if (busy) return;
    busy = true; round++; cards(); say(h ? `${h.name} calls on ${h.move}.` : 'The three attack as one.');
    await act(); await wait(0.45);
    if (!alive().length) return finish(true);
    say('The beasts strike back.'); await beastsTurn();
    if (line <= 0) return finish(false);
    heroes.forEach((x) => { x.qi = Math.min(QI, x.qi + 1); });
    const king = beasts.at(-1);
    if (king.hp > 0 && round % 3 === 2) { omen = true; Sound.play('roar'); king.fig.glow(0.8, 1.2); shake(8); say(`The ${king.name} draws in dark qi. Its next blow will be terrible: raise the ward.`); } else say('Choose who acts. A technique costs two qi, and one returns each round.');
    busy = false; cards();
  }

  async function finish(won) {
    Sound.music(false);
    if (won) { flash(0xffffff, 0.8, 0.9); Sound.play('drum', 1); slowMo(0.25, 1.4); for (let i = 0; i < 90; i++) spark(rnd(0, W), rnd(H * 0.4, H), rnd(-20, 20), rnd(-160, -40), { tint: 0xffd070, life: rnd(1.5, 3), size: rnd(6, 16), drag: 0 }); }
    await wait(0.9); Sound.play(won ? 'win' : 'lose');
    $('end').querySelector('h1').textContent = won ? 'The gate holds' : 'The gate falls';
    $('end').querySelector('p').textContent = won ? `The beasts are broken in ${round} rounds.` : 'The line breaks. Raise the ward before the king strikes.';
    $('panel').hidden = true; $('end').hidden = false;
  }

  function reset() {
    line = LINE; round = 0; omen = null; seal?.destroy({ children: true }); seal = null;
    heroes.forEach((h) => { h.qi = QI; });
    beasts.forEach((b) => { b.hp = b.max; Object.assign(b.fig, { dx: 0, dy: 0, squash: 0, lean: 0, zoom: 1 }); b.fig.pose('idle'); b.fig.root.alpha = 1; });
    $('end').hidden = true; $('intro').hidden = true; $('panel').hidden = false; busy = false;
    bars(); cards(); layout(); say('Choose who acts. A technique costs two qi, and one returns each round.'); Sound.music(true); arrive();
  }
  function arrive() {
    Sound.play('roar'); shake(10);
    beasts.forEach((b, i) => over(0.8 + i * 0.2, (k) => { b.fig.dy = -70 * (1 - k); b.fig.root.alpha = k; }, ease.back));
    heroes.forEach((h, i) => over(0.6 + i * 0.15, (k) => { h.fig.dx = -W * 0.6 * (1 - k); }));
  }

  async function boot() {
    await app.init({ resizeTo: window, background: 0x16221f, resolution: Math.min(devicePixelRatio || 1, 2), autoDensity: true, antialias: true, preference: 'webgl' });
    $('stage').append(app.canvas);
    dotTex = softDot(64, [[0, '#fff'], [0.25, 'rgba(255,255,255,.75)'], [1, 'rgba(255,255,255,0)']]);
    mistTex = softDot(256, [[0, 'rgba(255,255,255,.55)'], [0.5, 'rgba(255,255,255,.2)'], [1, 'rgba(255,255,255,0)']]);
    const people = [...ART.heroes, ...ART.beasts], all = [...new Set([ART.scene, ...people, ...people.map((a) => a.act).filter(Boolean)])];
    let n = 0;
    await Promise.all(all.map(async (a) => { a.img = await load(a.src); a.tex = PIXI.Texture.from(a.img); a.tex.source.autoGenerateMipmaps = true; a.tex.source.updateMipmaps?.(); $('begin').textContent = `Loading the art: ${++n} of ${all.length}`; }));

    world.addChild(shaker); app.stage.addChild(world, flashG); flashG.alpha = 0;
    shaker.addChild(back, foesL, heroesL, front, fx);
    scene = new PIXI.Sprite(ART.scene.tex); back.addChild(scene);
    mist = [back, foesL, front].map((l) => { const m = new PIXI.Sprite(mistTex); m.anchor.set(0.5); m.tint = 0xc9b6cf; l.addChild(m); return m; });
    beasts = ART.beasts.map((b) => ({ ...b, max: b.hp, fig: new Figure(b.tex, foesL, { wind: 0.012, breath: 0.018, tint: b.tint, act: b.act }) }));
    heroes = ART.heroes.map((h) => ({ ...h, qi: QI, fig: new Figure(h.tex, heroesL, { wind: 0.009, breath: 0.006, flip: h.flip, act: h.act }) }));
    layout(); app.renderer.on('resize', () => { layout(); if (!$('panel').hidden) cards(); });

    app.ticker.add((tk) => {
      tick(Math.min(0.05, tk.deltaMS / 1000)); const t = Clock.t;
      [...heroes, ...beasts].forEach((x) => x.fig.update(t));
      const spare = Math.max(0, scene.width - W); scene.x = Math.min(0, Math.max(-spare, W * 0.56 - scene.width * 0.575 + Math.sin(t * 0.25) * 7)); // the gate stays behind the beasts, so their feet stay on its steps
      mist.forEach((m, i) => { m.x = W * (0.5 + 0.35 * Math.sin(t * (0.07 + i * 0.03) + i * 2)); m.alpha = [0.25, 0.35, 0.45][i]; });
      if (seal) { seal.position.set(W * (W > H ? 0.42 : 0.5), heroes[1].fig.cy - (W > H ? 0 : heroes[1].fig.h * 0.2)); seal.spin(t); }
      if (omen && Math.random() < 0.5) { const f = beasts.at(-1).fig, a = rnd(0, 6.28); spark(f.cx + Math.cos(a) * 150, f.cy + Math.sin(a) * 150, -Math.cos(a) * 260, -Math.sin(a) * 260, { tint: 0xb04dff, life: 0.6, size: 18, drag: 0 }); }
      petals += tk.deltaMS; if (petals > 170) { petals = 0; spark(rnd(0, W * 1.2), -10, rnd(-60, -20), rnd(30, 80), { tint: 0xffb36b, life: 5, size: rnd(5, 10), drag: 0, layer: front }); }
    });
    $('credits').innerHTML = ART.credits; $('begin').disabled = false; $('begin').textContent = 'Defend the gate';
  }

  $('begin').onclick = () => { Sound.start(); reset(); };
  $('again').onclick = reset;
  $('charge').onclick = () => turn(together);
  $('mute').onclick = () => { const m = Sound.toggle(); $('mute').textContent = m ? 'Sound off' : 'Sound on'; $('mute').setAttribute('aria-pressed', m); };
  window.trial = { get rows() { return [foesL, heroesL].map((l) => l.children.length); }, get state() { return { busy, line, round, foes: beasts.map((b) => b.hp), qi: heroes.map((h) => h.qi) }; }, Clock }; // for the browser check
  boot().catch((e) => { $('begin').textContent = 'The scene could not load'; $('intro').querySelector('p').textContent = String(e.message ?? e); });
}
