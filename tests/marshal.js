/* The marshal chases you: he goes into the creek, stops for the freight, and writes a ticket if you pull over. usage: node tests/marshal.js */
const { game } = require('./lib/game'); let bad = 0;
const SCENES = [['jump the creek and he goes in', 'lose wet', { at: [1064, 776, 0, 27], law: [1064, 752], pts: [[1064, 860], [1064, 1000], [1064, 1090]] }], ['jump the freight and he is cut off', 'lose train', { at: [700, -190, 0, 30], law: [700, -222], pts: [[700, 0], [700, 130], [760, 200], [900, 260]], train: 580 }], ['pull over and he writes a ticket', 'ticket', { at: [300, 2, Math.PI / 2, 30], law: [250, 2], pts: [[700, 2]], stop: 5 }]];
(async () => {
  const { b, p } = await game(640, 360); await p.evaluate(() => { window.LOG = []; for (const k of ['lose', 'ticket']) { const f = Law[k].bind(Law); Law[k] = (...a) => { LOG.push((k + ' ' + (k === 'lose' ? a[0] : '')).trim()); return f(...a); }; } });
  for (const ride of ['ford', 'truck']) for (const [name, want, s] of SCENES) {
    if (ride === 'truck' && s.train) continue; /* the truck is too slow to be sure of the same train */
    const r = await p.evaluate(([ride, s]) => {
      const T = Chase.train; LOG.length = 0; Game.garage(); Roam.ride = RIDES.find(q => q.id === ride); Roam.hour = 'evening'; Roam.park(); Game.drive(); const c = Roam.car, h = Input.held; T.root.visible = false; Roam.wait = 999; c.place(...s.at); Rig.snap(c); Law.reset(c); Law.rest = 0; Law.car.place(s.law[0], s.law[1], s.at[2], s.at[3]); Law.chase(c, 'Behind us.'); let i = 0, t = 0;
      if (s.train) { T.root.visible = true; T.v = Roam.pace = 24; T.x = s.train; T.tail = T.x - T.len; T.blew = 4; }
      for (; t < 40 && s.pts[i] && !LOG.length; t += 1 / 60) { const q = s.pts[i]; if (Math.hypot(q[0] - c.x, q[1] - c.z) < 14) { i++; continue; } const e = wrapA(Math.atan2(q[0] - c.x, q[1] - c.z) - c.yaw), want = s.stop && t > s.stop ? 0 : 40; h.left = e > .03; h.right = e < -.03; h.up = c.speed < want; h.down = c.speed > want + .3; Game.tick(1 / 60); }
      h.up = h.down = h.left = h.right = 0; return { log: LOG.join(', '), t: Math.round(t), fine: isFinite(Law.car.x + c.x) };
    }, [ride, s]); const good = r.fine && r.log.startsWith(want); if (!good) bad++; console.log(good ? 'ok  ' : 'FAIL', `${ride}: ${name}`, `(${r.log || 'nothing happened'}, ${r.t} s)`);
  }
  console.log('errors', JSON.stringify(p.errs)); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAILED', e.message.slice(0, 900)); process.exit(1); });
