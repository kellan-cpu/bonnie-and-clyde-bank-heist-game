/* Nine ways to meet the freight train: the car may be thrown clear or land on the roof, but must never end up inside it. usage: node tests/freight.js */
const { game } = require('./lib/game'); let bad = 0;
const WAYS = [['parked on the crossing', 1000, 26, 0, 0, 40], ['parked on it sideways', 1000, 26, 1.57, 0, 40], ['into the side', 1000, 10, 0, 20, -60], ['into the side, slowly', 1000, 14, 0, 6, -40], ['just behind the engine', 1000, 12, 0, 16, 4], ['along the rails ahead of it', 900, 26, 1.57, 12, 60], ['toward it on the rails', 900, 26, -1.57, 15, 90], ['onto the roof', 700, 26, 0, 2, -80, 9], ['between the ramp and the train', 700, 21, 0, 0, -20]];
(async () => {
  const { b, p } = await game(960, 540); await p.evaluate(() => { Game.garage(); Roam.hour = 'morning'; Game.drive(); Roam.from = null; Rig.cam.clearViewOffset(); Law.hide(); Law.step = () => {}; County.hide(); County.step = () => {}; });
  for (const way of WAYS) {
    const r = await p.evaluate(([name, x, z, yaw, v, ahead, up]) => {
      const c = Roam.car, T = Chase.train; c.place(x, z, yaw, v); if (up) { c.h = up; c.air = true; c.vy = 0; } Rig.snap(c); Object.assign(Roam, { fly: null, cool: 0, side: z < 26 ? -1 : 1, pace: 24 }); T.root.visible = true; T.v = 24; T.x = x - ahead; T.tail = T.x - T.len; T.blew = 9; let inside = 0;
      for (let i = 0; i < 60 * 16; i++) { Game.tick(1 / 60); if (T.root.visible && Math.abs(c.z - 26) < 1.6 && c.x < T.x - 1 && c.x > T.tail + 1 && c.y < 4.4) inside++; } return { inside, end: `${c.x.toFixed(0)},${c.z.toFixed(0)}` };
    }, way); if (r.inside) bad++; console.log(r.inside ? 'FAIL' : 'ok  ', way[0], r.inside ? `inside for ${r.inside} frames` : `ends at ${r.end}`);
  }
  console.log('errors', JSON.stringify(p.errs)); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAILED', e.message.slice(0, 900)); process.exit(1); });
