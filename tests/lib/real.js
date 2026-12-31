/* Plays the game by itself on this computer's own graphics card and writes down how fast it goes. The other tests draw with the processor, which says nothing about that.
   python3 tools/one-file.py --timed packs it together with the game into dist/Time-the-game.html. Open that in Chrome and it begins:
     Time-the-game.html           the start, then every place for 2 seconds, at the level the game picks and at the best one, then every level and how long the change to it takes. Two or three minutes
     Time-the-game.html#all       after that the whole game too, at its own speed, with every frame that took over 34 ms. Five minutes more
     Time-the-game.html#whole     the start and the whole game, without the places
     Time-the-game.html#start     only the start
     Time-the-game.html#try       a little of everything, for tests/timed.js
   At the end the page shows the text and the pictures. Nothing is sent anywhere. */
(() => {
  const mode = location.hash.slice(1) || 'tour', S = mode === 'try' ? .2 : 2, wait = ms => new Promise(r => setTimeout(r, ms)), sec = () => (performance.now() / 1000).toFixed(2), shots = [], troubles = [];
  const el = (tag, css, text = '') => { const e = document.createElement(tag); e.style.cssText = css; e.textContent = text; return e; };
  const note = el('p', 'position:fixed;left:50%;top:0;transform:translateX(-50%);z-index:9999;margin:0;padding:6px 14px;max-width:92vw;background:#000;color:#fff;font:15px/1.4 sans-serif;text-align:center;pointer-events:none'), out = el('pre', 'font:13px/1.5 Consolas,monospace;overflow-x:auto;color:#111;margin:16px 0'); out.id = 'timed-out';
  const say = t => { out.textContent += t + '\n'; }, tell = t => { note.textContent = 'This copy plays by itself, to see how fast the game runs here. Please leave this window in front. ' + t; };
  /* the page counts as still loading until this is closed, so that a browser without a window which is asked for the text of the page (--dump-dom) waits for the end */
  const hold = el('iframe', 'display:none'); document.body.append(hold, note); hold.contentDocument.open(); tell('');
  addEventListener('error', e => troubles.push(e.message)); addEventListener('unhandledrejection', e => troubles.push(String(e.reason)));

  /* ---- the game, with a clock on it ---- */
  let gl = null, tq = null, hands = null, robber = null, on = false, spent = 0, cpu = [], gpu = []; const asked = [];
  const begin = () => {
    gl = Game.gl.getContext(); tq = gl.getExtension('EXT_disjoint_timer_query_webgl2'); hands = Input.drive; const d = gl.getExtension('WEBGL_debug_renderer_info'), tick = Game.tick, draw = Game.draw;
    Game.tick = dt => { if (robber && !Cut.on && Game.part === 2 && Game.state === 'play') robber.step(dt); const a = performance.now(); tick.call(Game, dt); spent = performance.now() - a; };
    Game.draw = () => {
      const q = on && tq && asked.length < 8 ? gl.createQuery() : null; if (q) gl.beginQuery(tq.TIME_ELAPSED_EXT, q); const a = performance.now(); draw.call(Game); if (on) cpu.push(spent + performance.now() - a); if (q) { gl.endQuery(tq.TIME_ELAPSED_EXT); asked.push(q); }
      while (asked.length && gl.getQueryParameter(asked[0], gl.QUERY_RESULT_AVAILABLE)) { const k = asked.shift(); if (!gl.getParameter(tq.GPU_DISJOINT_EXT)) gpu.push(gl.getQueryParameter(k, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(k); }
    };
    say(`${d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : '?'}; window ${innerWidth}x${innerHeight}, ${devicePixelRatio} dots each way, drawn at ${gl.drawingBufferWidth}x${gl.drawingBufferHeight}; screen ${screen.width}x${screen.height}`);
  };
  /* average, 99th of a hundred, and longest */
  const of = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? [s.reduce((x, y) => x + y, 0) / n, s[Math.min(n - 1, Math.floor(n * .99))], s[n - 1]].map(v => v.toFixed(1)).join(' / ') : '-'; };
  /* so many seconds as a player sees them, beginning with the first picture of a new place, which has the most to do. What happens while the window is out of sight does not count */
  const live = (name, s = S) => new Promise(ok => { cpu = []; gpu = []; on = true; const f = [], long = []; let t0 = 0, last = 0, busy = 0, w = Timed.away; const go = t => {
    if (!t0) t0 = t; else if (w === Timed.away) { f.push(t - last); if (t - last > 34) long.push(busy.toFixed(0)); } else { w = Timed.away; t0 += t - last; } last = t; busy = cpu[cpu.length - 1] || 0; if (t - t0 < s * 1000 || !f.length) return requestAnimationFrame(go);
    on = false; say(`${name.padEnd(24)} ${(1000 * f.length / f.reduce((x, y) => x + y, 0)).toFixed(1).padStart(6)} fps  frame ${of(f).padEnd(19)} work ${of(cpu).padEnd(19)} card ${of(gpu).padEnd(19)} over 34 ms: ${long.length}${long.length ? ' (work in ' + (long.length > 1 ? 'those' : 'that one') + ' ' + long.slice(0, 5).join(', ') + ')' : ''}  level ${Quality.level}`); ok(); }; requestAnimationFrame(go); });
  const skip = (until, max = 300) => { for (let i = 0; i < max * 60 && !until(i / 60); i++) { Game.tick(1 / 60); if (Game.wantPhoto) Game.draw(); } World.tick = 0; };
  const ride = () => Bot.follow(Bot.path([[-452, 2.1], [-200, 2.1], [-40, 2.1], [-8, 1.6], [2.6, -10], [2.7, -40], [2.7, -90], [1, -112], [-4, -122], [-6.7, -128.6]]), (s, R, k) => { const left = R.len - s; return left < 1.6 ? 0 : Math.min(left * .8 + 1.2, World.inTown(k.x, k.z) ? 8.6 : 15); });
  const rob = () => { robber = BankBot({ events: 1, think: .6, shoot: 1, look: 80, settle: 40 }); }, flee = () => { robber = null; Bot.chase({ nails: 1, vmax: 32, noise: .1 }); };
  const press = id => $(id).click(), key = (type, code) => dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true })), pick = p => { Game.picture = p; Quality.choose(); };

  /* ---- what there is to see: the moments of the job in the order a player meets them, and places in the free drive ---- */
  const MOMENTS = {
    'title'() {}, 'road to Stuart'() { Game.fresh(1); Game.begin(); ride(); skip(t => t > 6); }, 'Division Street'() { skip(() => PARTS[1].car.z < -24); }, 'inside the bank'() { skip(() => Game.part === 2); Game.begin(); rob(); skip(t => t > 14); },
    'out of the bank'() { skip(() => Game.part === 2 && Cut.on); skip(() => Game.part === 3); flee(); }, 'beside the train'() { skip(() => Chase.car.x > 560 && Math.abs(Chase.car.z) < 14); }, 'over the crossing'() { skip(() => Chase.car.x > 900); }, 'hill road'() { skip(() => Chase.s > Chase.sCross + 330); },
    'through the barn'() { skip(() => Chase.s > Chase.sBarn - 95); }, 'the timber'() { skip(() => Chase.s > Chase.route.len - 230); }, 'the last scene'() { skip(() => Cut.on || Game.state === 'results'); }, 'front page'() { skip(() => Game.state === 'results'); }
  };
  const E = Math.PI / 2, PLACES = [['lake road, morning', 701, -330, Math.PI, 14], ['bridge, morning', 980, -690, 1.7785, 14], ['city street, morning', 1440, -754.5, E, 8], ['city avenue, morning', 1509.5, -880, Math.PI, 8], ['timber, morning', 0, 0, 0, 8], ['creek, morning', 1070, 880, 0, 18], ['lake road, evening', 701, -330, Math.PI, 14], ['highway west, evening', -180, -2.2, -E, 12],
    ['city street, evening', 1440, -754.5, E, 8], ['city street, night', 1440, -754.5, E, 8], ['bridge, night', 980, -690, 1.7785, 14], ['country road, night', 420, 2.2, E, 14], ['Division Street, night', 2.7, -20, Math.PI, 6]];
  /* one of the places, with the car already rolling and the gas held down */
  const free = ([name, x, z, yaw, v]) => { const hour = name.split(', ')[1]; Input.drive = hands; robber = null; Game.garage(); Roam.clock(hour); Game.drive(); Day.set(hour); if (/^timber/.test(name)) { const H = World.byId.hill, p = H.at(H.stop - 90, 2); [x, z, yaw] = [p.x, p.z, p.yaw]; } Roam.car.place(x, z, yaw, v); Rig.snap(Roam.car); Roam.from = null; Input.held.up = true; for (let i = 0; i < 90; i++) Game.tick(1 / 60); World.tick = 0; };
  const picture = label => {
    World.tick = 0; Game.draw(); const v = $('view'), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 950; c.height = Math.round(950 * v.height / v.width); g.drawImage(v, 0, 0, c.width, c.height); c.title = label; label += ', level ' + Quality.level;
    g.font = '15px sans-serif'; g.fillStyle = '#000'; g.fillRect(0, 0, g.measureText(label).width + 16, 25); g.fillStyle = '#fff'; g.fillText(label, 8, 17); shots.push(c);
  };
  const sheet = a => { const h = a[0].height + 4, s = document.createElement('canvas'), g = s.getContext('2d'); s.width = 1904; s.height = h * Math.ceil(a.length / 2); a.forEach((c, j) => g.drawImage(c, j % 2 * 954, (j >> 1) * h)); return s.toDataURL('image/jpeg', .9); };

  /* ---- the three tests ---- */
  /* the start, step by step, and when each shader was asked for and finished */
  const start = async () => {
    const steps = [], P = new Map(); let state = '', was = '', g = null, x = null;
    while (performance.now() < 180000 && state !== 'title' && state !== 'broken') {
      const t = $('load-t').textContent; if (t !== was) { steps.push(sec() + ' ' + t); was = t; } state = Game.state; if (Game.gl) { if (!g) { g = Game.gl.getContext(); x = g.getExtension('KHR_parallel_shader_compile'); }
        Game.gl.info.programs.forEach(p => { let q = P.get(p.id); if (!q) P.set(p.id, q = { asked: +sec(), done: 0, name: p.name + ' ' + (p.cacheKey.match(/pbr\w*|plain\d/) || [''])[0] }); if (!q.done && x && g.getProgramParameter(p.program, x.COMPLETION_STATUS_KHR)) q.done = +sec(); }); } await wait(10);
    }
    say(`${state} after ${sec()} s: ${steps.join(' | ')}`); const L = [...P.values()], end = Math.max(...L.map(q => q.done)); say(`${L.length} shaders, asked for from ${Math.min(...L.map(q => q.asked))} to ${Math.max(...L.map(q => q.asked))} s; ${x ? 'the last one finished at ' + end + ' s' : 'this browser does not say when each is finished'}`); if (mode === 'start' && x) L.filter(q => q.done > end - 1).forEach(q => say(`   ${q.name}: ${q.asked} to ${q.done} s`));
    say(`one picture took ${Quality.took && Quality.took.toFixed(1)} ms, so the game begins at level ${Quality.level}`); if (state !== 'title') throw new Error('the game did not start: ' + document.body.innerText.slice(0, 200));
  };
  const tour = async () => {
    const few = mode === 'try', some = (a, n) => (few ? a.slice(0, n) : a); say('--- at the level the game picks by itself');
    for (const m of some(Object.keys(MOMENTS), 2)) {
      tell(`About two minutes. Now: ${m}`); MOMENTS[m](); await live(m); if (m !== 'front page') picture(m);
      if (m === 'title') { press('b-start'); await wait(300); press('b-card'); await wait(200); key('keydown', 'ArrowUp'); await wait(2500); const v = Math.round(PARTS[1].car.speed * 2.237); key('keyup', 'ArrowUp'); key('keydown', 'Escape'); key('keyup', 'Escape'); await wait(300); const p = !$('pause').hidden; press('b-resume'); await wait(200); say(`keys: 2.5 s of gas gives ${v} mph; Esc pauses: ${p}; plays on after: ${Game.state === 'play'}; level ${Quality.level}`); }
    }
    for (const i of some([0, 2, 4, 9], 1)) { tell(`About one minute. Now: ${PLACES[i][0]}`); free(PLACES[i]); await live(PLACES[i][0]); }
    say('--- at the best level'); pick('best'); for (const q of some(PLACES, 1)) { tell(`About one minute. Now: ${q[0]}, at its best`); free(q); await live(q[0]); picture(q[0]); }
    say('--- every level, and how long the change to it takes'); tell('Nearly done.');
    for (const i of some([2, 4], 1)) for (const l of [0, 1, 2, 3, 0, 3]) { free(PLACES[i]); const a = performance.now(); Quality.lock = true; Quality.set(l); World.tick = 0; Game.draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); const ms = Math.round(performance.now() - a); await live(`change ${String(ms).padStart(5)} ms, ${PLACES[i][0].split(',')[0]}`, S / 2); }
    pick('auto');
  };
  /* the whole job in one sitting */
  const whole = async (most = mode === 'try' ? 3 : 330) => {
    say('--- the whole game at its own speed'); Input.drive = hands; robber = null; Game.title(); await wait(1200); press('b-start'); await wait(900); press('b-card'); ride(); const slow = [], per = {}, levels = []; let busy = 0, last = 0, t1 = 0, w = Timed.away, part = 1, two = 0, seen = 0;
    on = true; await new Promise(done => { const step = t => {
      if (!t1) t1 = last = t; const c = Game.part === 3 ? Chase.car : PARTS[1].car, state = Cut.on ? 'scene' : Game.state, k = `part ${Game.part} ${state}`, r = per[k] || (per[k] = { n: 0, sum: 0, late: 0, long: 0, worst: 0 }), d = w === Timed.away ? t - last : 0, at = ((t - t1) / 1000).toFixed(1); w = Timed.away; last = t; if (!levels.length || levels[levels.length - 1][1] !== Quality.level) { levels.push([at + ' s', Quality.level]); tell(`About ${Math.max(1, Math.round((most - (t - t1) / 1000) / 60))} minutes.`); }
      if (d > 0) { r.n++; r.sum += d; if (d > 20) r.late++; if (d > 34) { r.long++; slow.push(`${at.padStart(6)} s  ${d.toFixed(0).padStart(4)} ms, work ${busy.toFixed(0).padStart(3)}  ${k.padEnd(14)} at ${Math.round(c.x)}, ${Math.round(c.z)}`); } r.worst = Math.max(r.worst, d); } busy = cpu[cpu.length - 1] || 0; cpu.length = gpu.length = 0;
      if (Game.part === 2 && state === 'card' && !two) two = t; if (two && t - two > 1500 && state === 'card' && Game.part === 2) { two = Infinity; press('b-card'); rob(); } if (Game.part === 3 && part !== 3) { part = 3; flee(); } if (state === 'results' && !seen) seen = t;
      if (t - t1 > most * 1000 || state === 'fail' || (seen && t - seen > 1500)) return done(); requestAnimationFrame(step); }; requestAnimationFrame(step); });
    on = false; say(`played for ${Math.round((last - t1) / 1000)} s and ended at: ${Game.state}, part ${Game.part}, take ${Game.carry.take}; picture level over time ${JSON.stringify(levels)}`); Object.entries(per).forEach(([k, r]) => { if (r.n) say(`${k.padEnd(16)} ${(r.sum / 1000).toFixed(0).padStart(4)} s  ${(1000 * r.n / r.sum).toFixed(1).padStart(6)} fps  over 20 ms: ${String(r.late).padStart(4)}  over 34 ms: ${String(r.long).padStart(3)}  worst ${r.worst.toFixed(0)} ms`); });
    say('every frame over 34 ms: ' + slow.length); slow.slice(0, 60).forEach(say); Input.drive = hands; robber = null;
  };
  const sums = () => { const P = Game.gl.info.programs, bad = P.filter(p => !gl.getProgramParameter(p.program, gl.LINK_STATUS)).map(p => p.name + ' ' + (gl.getProgramInfoLog(p.program) || '').trim().slice(0, 200)); say(`graphics errors: ${gl.getError()}, lost: ${gl.isContextLost()}, ${P.length} shaders, broken: ${bad.length} ${bad.join(' | ')}`); };

  /* ---- the page at the end ---- */
  const show = () => {
    document.querySelectorAll('.timed').forEach(e => e.remove()); note.hidden = true; Timed.over = true; if (Game.state) Game.state = 'broken'; /* nothing more to draw */
    const page = el('div', 'position:fixed;inset:0;z-index:9999;overflow:auto;box-sizing:border-box;padding:24px;background:#fff;color:#111;font:16px/1.5 sans-serif;text-align:left;user-select:text;cursor:auto'), row = el('div', 'display:flex;flex-wrap:wrap;gap:10px;margin:14px 0'); page.className = 'timed';
    const button = (t, f) => { const b = el('button', 'font:600 16px/1.2 sans-serif;padding:12px 18px;min-height:44px;border:0;border-radius:4px;background:#14302e;color:#fff;cursor:pointer', t); b.type = 'button'; b.onclick = () => f(b); row.append(b); };
    button('Copy the results', b => { const good = () => { b.textContent = 'Copied'; }, old = () => { getSelection().selectAllChildren(out); document.execCommand('copy'); good(); }; navigator.clipboard ? navigator.clipboard.writeText(out.textContent).then(good, old) : old(); });
    const best = shots.filter(c => /^(title|Division|the last|lake|bridge, night|city street)/.test(c.title)).slice(0, 10); if (best.length) button('Save the pictures', () => { const a = document.createElement('a'); a.href = sheet(best); a.download = 'game-test-pictures.jpg'; a.click(); });
    if (gl && !/every frame over/.test(out.textContent)) button('Play the whole game too (5 minutes)', async () => { page.remove(); note.hidden = false; Timed.over = false; try { await whole(); sums(); } catch (e) { say('STOPPED: ' + e.message); } show(); });
    page.append(el('h1', 'font:700 26px/1.2 sans-serif;margin:0', 'Done. This is how the game runs here.'), row, out); for (let i = 0; i < shots.length; i += 6) { const m = new Image(); m.id = 's' + (i / 6 + 1); m.style.cssText = 'display:block;width:100%;max-width:1904px;margin:0 0 8px'; m.src = sheet(shots.slice(i, i + 6)); page.append(m, '\n'); } document.body.append(page);
  };
  (async () => { try {
    await start(); if (mode !== 'start') { await wait(1200); begin(); if (mode !== 'whole') await tour(); if (mode !== 'tour') await whole(); sums(); }
  } catch (e) { say('STOPPED: ' + e.message + ' ' + (e.stack || '').slice(0, 300)); }
  say('errors: ' + (troubles.join(' | ') || 'none') + '; took ' + sec() + ' s'); show(); hold.contentDocument.close(); })();
})();
