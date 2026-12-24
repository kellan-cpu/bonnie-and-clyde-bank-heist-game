/* Every car, flat out, over a jump: it has to come down on the far side, and clear the roofs of the freight. usage: node tests/jumps.js freight|south|creek */
const { game } = require('./lib/game'), id = process.argv[2] || 'freight'; let bad = 0;
(async () => {
  const { b, p } = await game(640, 360), n = await p.evaluate(() => RIDES.length);
  for (let i = 0; i < n; i++) {
    const r = await p.evaluate(([id, i]) => {
      const j = JUMPS.find(q => q.id === id), at = { freight: [700, -330], south: [0, -120], creek: [1064, 778] }[id], road = World.byId.sect; Game.garage(); Roam.ride = RIDES[i]; Roam.park(); Game.drive(); const c = Roam.car, h = Input.held; Law.hide(); Law.step = () => {}; County.hide(); County.step = () => {}; Traffic.hide(); Game.roam.jump = 0;
      c.place(at[0], at[1], 0, 0); h.up = 1; let was = false, off = 0, down = 0, roof = 99;
      for (let k = 0; k < 60 * 45; k++) {
        const far = id === 'freight' && c.z < -110, x = far ? road.at(Math.max(0, road.near(c.x, c.z).s - 24)).x : at[0], e = wrapA(Math.atan2(x - c.x, 23) - c.yaw); h.left = e > .02; h.right = e < -.02; Game.tick(1 / 60);
        if (c.air && !was && c.z > j.z) off = c.speed; if (c.air && off && !down && Math.abs(c.z - TRACK_Z) < 1.6) roof = Math.min(roof, c.y - (TRACK_Y + 4.1)); if (was && !c.air && off && !down) down = c.z; was = c.air; if (down && c.z > j.z + (id === 'south' ? 100 : 190)) break; }
      return { car: RIDES[i].id, mph: Math.round(off * 2.237), feet: Game.roam.jump, roof, down, end: c.z - j.z };
    }, [id, i]);
    const good = r.down && r.end > 95 && (id !== 'freight' || r.roof > .3); if (!good) bad++; console.log(good ? 'ok  ' : 'FAIL', `${id}, ${r.car}: ${r.mph} mph, ${r.feet} feet` + (id === 'freight' ? `, ${r.roof.toFixed(1)} m over the roofs` : ''));
  }
  console.log('errors', JSON.stringify(p.errs)); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAILED', e.message.slice(0, 900)); process.exit(1); });
