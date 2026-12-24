/* The road button: shove the car off, ask for the road, hold the gas, compare with a car that was never off it. usage: node tests/road-button.js 1|3 */
const { game } = require('./lib/game'); const part = +process.argv[2]; let bad = 0;
const ok = (n, v, x = '') => { if (!v) bad++; console.log((v ? 'ok   ' : 'FAIL ') + n, x); };
(async () => { const { b, p, run, shot } = await game(960, 540); const S = (f, a) => p.evaluate(f, a);
  const st = () => S(part => { const c = part === 1 ? Town.car : Chase.car, n = World.nearRoad(c.x, c.z); return { x: c.x, z: c.z, yaw: c.yaw, v: c.vf, surf: c.g.surf, off: n ? Math.abs(n.d !== undefined ? n.d : n.off !== undefined ? n.off : NaN) : null }; }, part);
  const begin = async () => { await S(part => { Game.open = 3; Game.go(part); }, part); await run(.1); await S(() => { if (Game.state !== 'play') document.getElementById('b-card').click(); }); await run(.2); };
  await begin(); await S(part => { const c = part === 1 ? Town.car : Chase.car; c.vx = c.vz = c.vf = 0; }, part); const a0 = await st(); await p.keyboard.down('w'); await run(3); await p.keyboard.up('w'); const a1 = await st(); const plain = Math.hypot(a1.x - a0.x, a1.z - a0.z); console.log('normal start, from rest: ' + plain.toFixed(1) + ' m in 3 s, state', await S(() => Game.state), JSON.stringify(a0));
  for (const [dx, dz, dy] of [[26, 9, 1.9], [-14, 22, -2.4], [9, -17, .7]]) {
    await begin(); await S(([part, dx, dz, dy]) => { const c = part === 1 ? Town.car : Chase.car; c.x += dx; c.z += dz; c.yaw += dy; c.vf = 0; }, [part, dx, dz, dy]); await run(.5); const off = await st();
    await p.keyboard.press('Escape'); const shown = await S(() => !document.getElementById('b-road').hidden && !document.getElementById('pause').hidden); await p.click('#b-road'); await run(.1); const on = await st();
    await p.keyboard.down('w'); await run(3); await p.keyboard.up('w'); const go = await st(), m = Math.hypot(go.x - on.x, go.z - on.z);
    ok(`part ${part}, shoved ${dx},${dz}`, shown && ['street', 'brick', 'slab', 'gravel', 'dirt', 'road'].includes(on.surf) && m > plain * .8, `was on ${off.surf}, now on ${on.surf}, then ${m.toFixed(1)} m in 3 s`); }
  await shot('road-' + part); console.log('errs', p.errs); await b.close(); process.exit(bad ? 1 : 0); })().catch(e => { console.error('TEST', e.message.slice(0, 500)); process.exit(1); });
