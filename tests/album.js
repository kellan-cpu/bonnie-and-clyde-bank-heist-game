/* Stops in every ring, takes all twelve pictures with E or the touch button, then opens the album. usage: node tests/album.js width height [touch] */
const { game } = require('./lib/game'), [W, H, touch] = [+process.argv[2] || 1366, +process.argv[3] || 641, process.argv[4]]; let bad = 0;
const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n, x); };
(async () => {
  const o = await game(W, H, touch ? { hasTouch: true, isMobile: true } : {}), { p } = o, S = (f, a) => p.evaluate(f, a), hit = s => touch ? p.tap(s) : p.click(s), draw = () => S(() => { Game.tick(1 / 60); Game.draw(); });
  await draw(); await hit('#b-free'); await draw(); ok('five cars to choose from', await S(() => [...document.querySelectorAll('#ga-car label')].filter(e => e.offsetWidth).length === 5)); if (touch) await S(() => Input.touchMode(true)); await hit('#b-drive'); await o.run(2);
  const ids = await S(() => SPOTS.map(s => s.id));
  for (const [i, id] of ids.entries()) {
    const told = await S(([i, hour]) => { const s = SPOTS[i], c = Roam.car; Roam.clock(hour); Day.set(hour); c.place(s.at[0] + 1, s.at[1] + 1, i, 0); Rig.snap(c); Law.hide(); for (let k = 0; k < 20; k++) Game.tick(1 / 60); return !$('prompt').hidden; }, [i, ['morning', 'morning', 'evening', 'night'][i % 4]]);
    await (touch ? p.tap('#pads .snap') : p.keyboard.press('KeyE')); await draw(); const title = await S(() => Game.state === 'print' && !$('print').hidden && $('pr-h').textContent); await p.waitForTimeout(760); if (i === 1 || i === 6) await p.screenshot({ path: `shots/album-${W}-${id}.png` });
    if (i % 2 || touch) await hit('#b-print'); else { await p.keyboard.press('KeyE'); await S(() => Game.tick(1 / 60)); } ok(id, told && title && await S(() => Game.state === 'play'), title); }
  ok('all twelve are saved', await S(() => Album.count() === 12 && Object.keys(JSON.parse(localStorage.getItem('stuart-1934')).album).length === 12)); await o.run(1);
  await S(() => { Game.togglePause(); }); await hit('#b-album'); await p.waitForFunction(() => !Album.todo.length, null, { timeout: 20000 }); await p.waitForTimeout(300); await p.screenshot({ path: `shots/album-${W}.png` }); const wide = await S(() => $('album').scrollWidth - $('album').clientWidth); ok('no sideways scroll', wide <= 0, wide);
  await hit('#b-aback'); ok('back to the map', await S(() => Game.state === 'pause' && !$('pause').hidden)); await hit('#b-garage'); await draw(); ok('and the marshal lends his car', await S(() => [...document.querySelectorAll('#ga-car label')].filter(e => e.offsetWidth).length === 6));
  console.log('errors', JSON.stringify(p.errs)); await o.b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAILED', e.message.slice(0, 900)); process.exit(1); });
