'use strict';
/* Free drive: the whole county at any hour. There is no clock and no way to lose.
   Twelve places to stop for a picture, three jumps, a freight every few minutes,
   and a marshal who does not care for fast cars. */

const RIDES = [
  { id: 'ford', t: 'Ford V-8', kind: 'ford', over: { vmax: 36, acc: 9.6, turn: 1.05 }, note: 'Light and quick, and the best of them over a jump.' },
  { id: 'olds', t: 'Oldsmobile', kind: 'olds', over: { vmax: 33.5, acc: 8.8, mass: 1.15 }, note: 'The car from the Stuart job. Big and steady, and nearly as fast.' },
  { id: 'coupe', t: 'Coupe', kind: 'coupe', over: { vmax: 30, acc: 7.6, mass: .95, turn: 1.13, paint: 0x2f5f68 }, note: 'Short and nimble. It turns tighter than the rest.' },
  { id: 'modelA', t: 'Model A', kind: 'modelA', over: { vmax: 27, acc: 6.4, mass: .9, turn: 1.05, paint: 0x3b4a3c }, note: 'In no hurry. A good car for looking around.' },
  { id: 'truck', t: 'Farm truck', kind: 'truck', over: { vmax: 24.5, acc: 5.6, mass: 2.6, turn: .92 }, note: 'Slow to start and hard to push around.' },
  { id: 'marshal', t: 'Marshal’s car', kind: 'marshal', over: { vmax: 38.5, acc: 10, turn: 1.05 }, note: 'The fastest car in the county, and he wants it back.', all: 1 }
];
const HOURS = [['morning', 'Morning'], ['evening', 'Evening'], ['night', 'Night']];

/* Ramps, all heading south: middle, half length, half width, rise; then where a camera stands to watch */
const JUMPS = [
  { id: 'freight', x: 700, z: 10.1, l: 5, w: 2.6, h: 4.6, cam: [726, 50, 4.3] },
  { id: 'south', x: 0, z: 70, l: 5, w: 2.8, h: 3.2, cam: [21, 96, 1.6] },
  { id: 'creek', x: 1064, z: 884, l: 7, w: 2.7, h: 4, cam: [1101, 919, 8] }
];

/* ================= other people's cars, out on the county roads ================= */
const County = {
  list: [], ways: [],
  build() {
    const W = World.byId, H = W.hill, S = W.sectS, N = W.sect, run = (R, a, b) => { const q = [], n = Math.max(1, Math.round(Math.abs(b - a) / 20)); for (let i = 0; i <= n; i++) { const p = R.at(lerp(a, b, i / n)); q.push([p.x, p.z]); } return q; }, us = (a, b) => run(W.us6, a + 900, b + 900);
    const fork = H.near(1330, 550).s, corner = [[985, 1], [996.5, 8], [1000, 24]], turn = [[700, -15], [702.6, -4], [712, -.4]], west = -742, east = 2328, back = p => p.slice().reverse();
    const toHill = [...us(west, 962), ...corner], far = [...toHill, ...run(H, 44, fork - 16), ...run(S, 16, S.len - 24)], timber = [...toHill, ...run(H, 44, H.len - 40)], north = [...run(N, N.len - 24, 28), ...turn, ...us(736, east)];
    this.ways = [us(west, east), us(east, west), far, back(far), timber, back(timber), north, back(north), ...Streets.tours()].map(p => new Road('way', 'x', 4, p, { curve: 1 }));
    for (let i = 0; i < 7; i++) this.make(i);
  },
  /* seven for the county, and five more that keep to the city: those are built one by one as you drive up to it */
  ALL: [['truck', 0x7a5434], ['coupe', 0x3d6a52], ['modelA', 0x59606a], ['modelA', 0x8a7a55], ['coupe', 0x4a5a78], ['truck', 0x3f6076], ['modelA', 0x2f5f68], ['modelA', 0xe0a52c], ['coupe', 0x6a2a2c], ['modelA', 0x23282a], ['truck', 0x8a7a55], ['coupe', 0x59606a]],
  make(i) { const [k, paint] = this.ALL[i], c = Cast.car('hw' + i, k, [i ? townLook(rng(70 + i)) : LOOKS.farmer], { paint, vmax: 19, acc: 5 }); c.root.visible = false; this.list.push({ c, d: new Driver(c, this.ways[0]), wait: 0, v: 13 + (i * 37 % 10) * .28, town: i > 6 }); },
  reset(me) { if (!this.list.length) this.build(); this.list.forEach((t, i) => { t.c.root.visible = false; t.wait = i * .02; }); for (let k = 0; k < 30; k++) this.list.forEach(t => { if (!t.c.root.visible) this.send(t, me, 1); }); },
  hide() { this.list.forEach(t => { t.c.root.visible = false; }); },
  /* put a car on some road near the player, where nobody sees it arrive: far off in the haze, or behind the camera */
  send(t, me, first) {
    if (t.town && !City.has(me.x, me.z, 330)) return; const R = pick(Math.random, t.town ? this.ways.slice(8) : this.ways), n = R.near(me.x, me.z), s = n.s + (Math.random() < .5 ? -1 : 1) * (first ? 90 + Math.random() * 420 : 400 + Math.random() * 130); if (n.d > 300 || s < 30 || s > R.len - 60) return;
    const p = R.at(s, -2.2), cam = Rig.cam, dx = p.x - cam.position.x, dz = p.z - cam.position.z, D = Math.hypot(dx, dz), look = cam.getWorldDirection(_look);
    if (!first && D < 420 && (D < 90 || (dx * look.x + dz * look.z) / D > -.25) && !this.hid(p, cam.position, D)) return; if (Math.hypot(p.x - me.x, p.z - me.z) < 80 || Math.abs(p.z - TRACK_Z) < 16 || this.list.some(o => o !== t && o.c.root.visible && Math.hypot(o.c.x - p.x, o.c.z - p.z) < 34)) return;
    t.c.root.visible = true; t.c.place(p.x, p.z, p.yaw, 10); t.lamp = first ? 1 : 0; t.s = s; t.off = -2.2; Object.assign(t.d, { route: R, s, hint: p.i, off: -2.2, back: 0, stuck: 0 }); t.give = t.honk = 0; t.hit = 0;
  },
  /* in the city: round the corner from the camera, with a block of houses between */
  hid(p, q, D) { return D > 95 && Math.abs(p.x - q.x) > 38 && Math.abs(p.z - q.z) > 34 && World.cityD(p.x, p.z) > 0 && World.cityD(q.x, q.z) > 0; },
  /* is the freight at, or nearly at, the crossing ahead of this car? */
  barred(c, s, k) { const T = Chase.train, room = Math.abs(c.z - TRACK_Z); return T.root.visible && room > 5.4 && room < 22 && Math.sign(TRACK_Z - c.z) * k > .6 && T.x > c.x - 12 - T.v * 5 && T.tail < c.x + 8; },
  step(dt, me, horn, fn) {
    if (this.list.length < this.ALL.length && City.has(me.x, me.z, 60) && (this.grow = (this.grow || 0) - dt) <= 0) { this.grow = .7; this.make(this.list.length); }
    for (const t of this.list) {
      const c = t.c; if (!c.root.visible) { if ((t.wait -= dt) <= 0) { t.wait = .4 + Math.random(); this.send(t, me); } continue; }
      const D = Math.hypot(c.x - me.x, c.z - me.z), R = t.d.route, last = t.s > R.len - 40; if (D > 660 || (last && D > 330) || (t.town && D > 300 && this.hid(c, Rig.cam.position, D))) { c.root.visible = false; t.wait = 1 + Math.random() * 3; continue; }
      const s = Math.sin(c.yaw), k = Math.cos(c.yaw), v = c.speed, city = World.cityD(c.x, c.z) > -14, inTown = city || World.inTown(c.x, c.z, 30); t.lamp = Math.min(1, (t.lamp || 0) + dt * .5); t.give -= dt; t.honk -= dt; t.hit -= dt;
      let want = last ? 0 : inTown ? 8.4 : c.g.surf === 'slab' ? t.v : t.v * .78, side = -2.2; t.d.close = city ? 4.4 : 7; if (city) want = Math.min(want, 9 - 3.4 * Math.min(1, Math.abs(wrapA(R.at(t.s + 13).yaw - R.at(t.s + 2).yaw)))); /* slowly round the corners */
      const see = o => { const dx = o.x - c.x, dz = o.z - c.z, f = dx * s + dz * k; if (f < 2 || f > 13 + v * 1.3) return; if (Math.abs(dx * k - dz * s) < 2.4) want = Math.min(want, Math.max(0, (f - 7.5) * .75)); };
      see(me); this.list.forEach(o => { if (o !== t && o.c.root.visible) see(o.c); }); if (inTown && !city) Traffic.list.forEach(o => see(o.c)); if (Law.state !== 'off') see(Law.car);
      if (this.barred(c, s, k)) want = 0;
      /* head on, or told to by a horn: over to the shoulder */
      const dx = me.x - c.x, dz = me.z - c.z, f = dx * s + dz * k, l = Math.abs(dx * k - dz * s), facing = Math.cos(me.yaw - c.yaw); if (facing < -.4 && f > 0 && f < 66 && l < 2.8 && me.speed > 4) { t.give = Math.max(t.give, 1.5); if (t.honk <= 0) { t.honk = 5; Sound.horn(.5); } }
      if (horn && facing > .4 && f < 0 && f > -60 && l < 6) t.give = 4; if (t.give > 0 && !inTown) { side = -5.2; want = Math.min(want, 9); } if (t.hit > 0) want = 0;
      if (D > 240) { /* too far off to need tires: it just goes along the road */ t.s += (t.go = damp(t.go || 10, want, 1.4, dt)) * dt; const p = R.at(t.s, t.off = damp(t.off, side, 1.4, dt)); c.place(p.x, p.z, p.yaw, t.go); t.d.hint = p.i; t.d.off = t.off; continue; }
      t.d.off = t.off = damp(t.off, side, t.give > 0 ? 3.2 : 1.3, dt); t.d.want = want; if (want < 1) t.d.stuck = 0; t.d.step(dt); t.s = t.d.s; t.go = c.speed; if (D < 120) c.dust(dt, Puff, .5);
      carsTouch(me, c, rv => { if (rv > 2) t.hit = 2.5; fn(c, rv); }); if (Law.state === 'chase') carsTouch(Law.car, c, rv => { if (rv > 4) t.hit = 2; });
    }
  }
};
const _look = new THREE.Vector3(), _turn = new THREE.Quaternion();

/* ================= the marshal ================= */
const Law = {
  /* where he sits and waits: by the town hall, behind the soap billboard, at the hill road corner, and where the section road comes out */
  POSTS: [[6.9, -134.6, 2.32], [297, -10.8, 1.15], [1013, -8.4, -1.1], [716, -9.6, -1.2]],
  state: 'off', t: 0, gap: 999,
  reset(me) { this.car = Cast.car('roamLaw', 'marshal', [LOOKS.marshal], { vmax: 34.5, acc: 9.4, flies: 1 }); this.c = { steer: 0, gas: 0, brake: 0, hand: 0 }; this.p = {}; this.car.onHit = (v, o, x, z) => { if (this.gap < 120 && v > 3) { Sound.hit(v / 26); Debris.burst(x, this.car.y + .6, z, 0, 0, 4, o.kind === 'post' ? 0xb59a6c : 0x25373c, .7); } }; this.sit(0); this.rest = 8; },
  sit(i) { const [x, z, a] = this.POSTS[this.post = i]; this.state = 'wait'; this.car.root.visible = true; this.car.flat = 0; this.car.place(x, z, a, 0); this.move = 14 + Math.random() * 16; },
  hide() { this.state = 'off'; if (this.car) this.car.root.visible = false; },
  /* a crash or a scare within earshot */
  hear(me, r = 100) { if (this.state === 'wait' && this.rest <= 0 && Math.hypot(me.x - this.car.x, me.z - this.car.z) < r) this.chase(me, 'He heard that!'); },
  chase(me, line) {
    const k = this.car; this.state = 'chase'; this.t = this.far = this.held = this.stop = this.stuck = this.back = 0; this.wail = 0; this.pull = .5; this.side = Math.random() < .5 ? 1 : -1; this.top = clamp(me.vmax * .965, 24, 36); this.tire = 34 + Math.random() * 20;
    const n = Math.max(2, Math.ceil(Math.hypot(me.x - k.x, me.z - k.z) / 6)); Trail.reset(Array.from({ length: n + 1 }, (_, i) => ({ x: lerp(k.x, me.x, i / n), z: lerp(k.z, me.z, i / n) }))); this.s = 0;
    UI.now('Bonnie', line); Sound.music('chase'); Roam.once('law', () => UI.say('Clyde', 'Get out of his sight, or let him catch up and pay the ticket.'));
  },
  over() { this.state = 'done'; this.idle = 0; this.gap = 999; Roam.tune(); },
  lose(why) { this.over(); const r = Game.roam; r.lost = (r.lost || 0) + 1; Game.save(); Sound.good(); UI.flash('You lost him', { train: 'He is on the wrong side of the freight', wet: 'He tried the creek', lake: 'He tried the lake', dust: `After ${Math.max(1, Math.round(this.t))} seconds` }[why]); this.rest = 30; },
  ticket() { this.over(); const r = Game.roam; r.tickets = (r.tickets || 0) + 1; Game.save(); Sound.bell(740, .1); UI.flash('Two dollars', 'The marshal wrote you a ticket'); UI.now('Marshal', pick(Math.random, ['Where is the fire?', 'This is a town, not a racetrack.', 'You dropped your sense back there.'])); UI.say('Clyde', pick(Math.random, ['Sorry, Marshal. New car.', 'Yes, sir. Won\'t happen again.', 'It got away from me, Marshal.'])); Roam.once('names', () => UI.say('Bonnie', 'He never asked our names.')); this.rest = 25; },
  step(dt, me) {
    if (this.state === 'off') return; const k = this.car, c = this.c, v = k.speed, d = this.gap = Math.hypot(me.x - k.x, me.z - k.z); this.rest -= dt;
    if (this.state === 'wait') {
      if (this.rest <= 0 && d < 80 && me.speed > (World.inTown(me.x, me.z, 12) ? 15.8 : 28)) this.chase(me, pick(Math.random, ['He\'s coming out after us!', 'That was the marshal. That was the marshal!', 'Clyde. Behind us.']));
      else if (d > 480 && (this.move -= dt) <= 0) { /* moves only between places too far off to see, and likes the ones you are heading for */
        this.move = 9; const far = this.POSTS.map((q, i) => ({ i, x: q[0] - me.x, z: q[1] - me.z })).filter(q => q.i !== this.post && Math.hypot(q.x, q.z) > 480), ahead = far.filter(q => q.x * me.vx + q.z * me.vz > 0 && Math.hypot(q.x, q.z) < 1200), q = ahead.length && Math.random() < .7 ? pick(Math.random, ahead) : far.length && Math.random() < .3 ? pick(Math.random, far) : null; if (q) this.sit(q.i); }
      return;
    }
    if (this.state === 'done') { this.idle += dt; c.gas = 0; c.brake = v > 1 ? .4 : 0; c.steer = 0; if (this.idle < 6) k.step(dt, c); if (this.idle > 6 && d > 380) this.sit(this.POSTS.map((q, i) => [Math.hypot(me.x - q[0], me.z - q[1]), i]).sort((a, b) => b[0] - a[0])[Math.random() < .5 ? 0 : 1][1]); return; }
    /* after you */
    this.t += dt; Trail.push(me.x, me.z); if (Trail.X.length > 1500) { const q = Trail.at(this.s - 40, {}), keep = Trail.X.map((x, i) => ({ x, z: Trail.Z[i], s: Trail.S[i] })).filter(o => o.s > this.s - 60); Trail.reset(keep); this.s = Trail.near(q.x, q.z, 30).s + 40; }
    if ((this.wail -= dt) <= 0) { this.wail = 3.4; if (d < 260) Sound.siren(1 - d / 300); }
    if (this.pull > 0) { this.pull -= dt; return; }
    if (this.back > 0) { this.back -= dt; c.gas = 0; c.brake = 1; c.steer = this.turn; k.step(dt, c); return; }
    const n = Trail.near(k.x, k.z, this.s); this.s = Math.max(this.s - 6, n.s); const gap = Trail.len - this.s, T = Chase.train, fresh = 1 - smooth(this.tire, this.tire + 26, this.t), late = smooth(24, 95, d), pace = this.top * (.8 + fresh * (.2 + .2 * late)); /* fresh, he makes up lost ground; after half a minute or so his engine has had enough */
    k.vmax = pace * 1.07; k.acc = 9.4 + 6 * late * fresh;
    let want = clamp(me.speed + clamp((gap - 9) * .42, -8, 11), 7, pace); if (me.speed < 4 && d < 26) want = clamp((d - 6) * .7, 0, 9);
    const f = Math.cos(wrapA(Math.atan2(me.x - k.x, me.z - k.z) - k.yaw)); let x, z;
    if (d < 20 && f > .3) { const o = this.side * 2.1, a = clamp(d / 30, .1, .45); x = me.x + me.vx * a + Math.cos(me.yaw) * o; z = me.z + me.vz * a - Math.sin(me.yaw) * o; }
    else { const q = Trail.at(this.s + 7 + v * .5, this.p); x = q.x; z = q.z; const a = Trail.at(this.s + 6 + v * .45, this.p).yaw, b = Trail.at(this.s + 22 + v * 1.1, this.p).yaw; want = Math.min(want, clamp(42 - Math.abs(wrapA(b - a)) * 27, 11, 60)); }
    { const j = JUMPS[2]; if (Math.abs(k.x - j.x) < 5 && k.z > j.z - 78 && k.z < j.z + j.l && me.z > j.z) want = Math.min(want, 14.5); } /* the one jump he loses his nerve on */ if (Math.hypot(k.x - ISLE.x, k.z - ISLE.z) < ISLE.r + 16) want = Math.min(want, 12); /* the sharp turn onto the bridge, with the lake all around it */
    const err = wrapA(Math.atan2(x - k.x, z - k.z) - k.yaw), side = k.z < TRACK_Z ? 1 : -1; c.steer = clamp(err * 2.7 - k.yr * .12, -1, 1); if (Math.abs(err) > .9) want = Math.min(want, 9);
    /* boxcars across his road */
    const shut = T.root.visible && !k.air && T.x > k.x - 9 - T.v * 3 && T.tail < k.x + 7 && Math.abs(k.z - TRACK_Z) < 34 && (me.z - TRACK_Z) * side > 2; if (shut) { want = 0; const room = Math.abs(TRACK_Z - k.z) - 4.8, vz = k.vz * side; if (vz > 1) { const a = vz * vz / (2 * Math.max(.4, room)); if (a > 8) { const q = Math.exp(-Math.min(60, a) / vz * dt); k.vx *= q; k.vz *= q; } } if ((this.held += dt) > 1.6) return this.lose('train'); }
    c.gas = v < want ? clamp((want - v) * .5, .25, 1) : 0; c.brake = v > want + 1.6 ? clamp((v - want) * .16, .15, 1) : 0;
    if (v < 1.1 && want > 4) { if ((this.stuck += dt) > 1.1) { this.stuck = 0; if (gap > 60) { const q = Trail.at(Trail.len - 105, this.p); k.place(q.x, q.z, q.yaw, 14); this.s = Trail.len - 105; } else { this.back = .9; this.turn = err > 0 ? -1 : 1; } } } else this.stuck = 0;
    k.step(dt, c); Roam.freight(k); if (d < 130) k.dust(dt, Puff, .7);
    { const W = World.water(k.x, k.z); if (W - k.h > (k.z < 0 ? .95 : .5)) { Roam.splash(k, 18, W); return this.lose(k.z < 0 ? 'lake' : 'wet'); } }
    carsTouch(me, k, rv => { if (rv < 1.3 || Roam.cool > 0) return; Roam.cool = .8; Sound.hit(rv / 12 + .15); Rig.shake = Math.min(1, .3 + rv / 14); Debris.burst((k.x + me.x) / 2, me.y + .7, (k.z + me.z) / 2, me.vx * .5, me.vz * .5, 4, 0x25373c, .7); });
    this.far = d > 170 && this.t > 9 ? this.far + dt : Math.max(0, this.far - dt * 2); if (this.far > 4) return this.lose('dust');
    this.stop = d < 9 && me.speed < 2.4 && !me.air ? this.stop + dt : Math.max(0, this.stop - dt); if (this.stop > 1.5) this.ticket();
  }
};

/* ================= the mode itself ================= */
const Roam = {
  title: 'Free drive', mode: 'drive', hour: 'morning', ride: RIDES[0], from: null, shot: null, cool: 0, off: [0, 0],
  mine(r) { return !r.all || Album.count() === SPOTS.length; },

  /* built once behind the loading bar, and put away until it is wanted */
  setup() {
    const b = new Batch(), sg = new SignBatch(), W = 0xb08a5a, D = 0x7a5a38, gates = this.gates = [], shut = o => { o.off = true; gates.push(o); return o; }, at = (x, z) => World.footing(x, z, {}).y;
    const board = (rect, x, z, ry, w, h, y = 1.2) => { const g = at(x, z); b.at(x, g, z, ry); [-w * .4, w * .4].forEach(q => b.box(q, 0, -.06, .12, y + h, .1, D)); b.box(0, y - .04, -.01, w + .14, h + .08, .05, 0x4d5a50); sg.add(rect, 0, y + h / 2, .03, w, h, 0, frame(b)); b.end(); };
    this.land = { ramps: [], tracks: [] };
    JUMPS.forEach(j => {
      const y0 = at(j.x, j.z - j.l), r = Object.assign(j, { y: y0, c: 1, s: 0 }), a = Math.atan2(j.h, j.l * 2), up = v => j.h * (v + j.l) / (j.l * 2), n = Math.round(j.l * 2 / .44); this.land.ramps.push(r); b.at(j.x, y0, j.z, 0);
      for (let i = 0; i < n; i++) { const v = -j.l + (i + .5) * j.l * 2 / n, end = i > n - 4; b.box(0, up(v) - .1, v, j.w * 2, .1, .4, end ? (i % 2 ? PAL.barn : PAL.white) : i % 2 ? W : 0xa07c4e, 0, -a); }
      [-1, 1].forEach(s => { b.bar(s * (j.w - .2), -.2, -j.l, s * (j.w - .2), j.h - .22, j.l, .1, D, 6); for (let i = 0; i < n; i += 2) { const v = -j.l + (i + 1) * j.l * 2 / n; b.box(s * (j.w - .07), up(v), v, .14, .15, j.l * 4 / n * .96, (i >> 1) % 2 ? PAL.white : PAL.barn, 0, -a); } });
      const m = Math.max(2, Math.round(j.l * 2 / 2.4)), leg = (u, v) => at(j.x + u, j.z + v) - y0 - .3; for (let i = 1; i <= m; i++) { const v = -j.l + i * j.l * 2 / m - .2, e = v - j.l * 2 / m; [-1, 0, 1].forEach(s => { const u = s * (j.w - .3); b.bar(u, leg(u, v), v, u, up(v) - .12, v, .11, D, 6); }); if (i > 1) [-1, 1].forEach(s => { const u = s * (j.w - .3); b.bar(u, Math.max(leg(u, e) + .3, 0), e, u, up(v) - .3, v, .06, D, 5); }); b.bar(-j.w + .3, up(v) - .24, v, j.w - .3, up(v) - .24, v, .08, D, 5); }
      b.end();
      /* the sides and the high end are solid to anything that is not on the ramp or over it */
      const open = c => c.air || (Math.abs(c.x - j.x) < j.w && c.z > j.z - j.l - 3.4 && c.z < j.z + j.l + .4), wall = (x, z, w, d) => { shut(World.wall(x, z, w, d, 0, 'rail')).open = open; }; [-1, 1].forEach(s => wall(j.x + s * j.w, j.z + .5, .24, j.l * 2 - 1)); wall(j.x, j.z + j.l, j.w * 2, .3);
    });
    /* the old road to the creek, both banks of it, and what is left of the bridge */
    const old = [[1064, 772, 875], [1064, 921, 1095]]; old.forEach(([x, a, z]) => this.land.tracks.push({ x, z: (a + z) / 2, l: (z - a) / 2, w: 2.5, c: 1, s: 0 }));
    { const P = [], I = [], N = [], up = []; old.forEach(([x, a, z]) => { const n = Math.round((z - a) / 2.5); for (let i = 0; i <= n; i++) { const q = lerp(a, z, i / n), w = 2.5 + Math.sin(i * 1.7) * .3, k = P.length / 3; for (const u of [-w, -.55, .55, w]) { P.push(x + u, at(x + u, q) + .1, q); up.push(u); } if (i) for (let e = 0; e < 3; e++) I.push(k + e - 4, k + e, k + e - 3, k + e - 3, k + e, k + e + 1); } });
      const g = new THREE.BufferGeometry(), C = []; up.forEach(u => { const c = hexRGB(made('earth', Math.abs(u) < 1 ? 0xc3ab6c : 0xc9a873)); C.push(...c); }); for (let i = 0; i < P.length / 3; i++) N.push(0, 1, 0); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
      const m = pbr({ vertexColors: true }); m.polygonOffset = true; m.polygonOffsetFactor = -3; m.polygonOffsetUnits = -6; this.path = new THREE.Mesh(g, m); this.path.receiveShadow = true; }
    [[1061.8, 899], [1066.2, 899.6], [1061.6, 906], [1066.4, 905.4], [1062, 912.6], [1066, 913.4], [1061.8, 919], [1066.2, 918.4]].forEach(([x, z], i) => { const g = at(x, z); b.bar(x, g - 1, z, x + (i % 3 - 1) * .25, CREEK_Y + 1 + (i * 7 % 5) * .34, z + (i % 2 - .5) * .3, .17, D, 7); });
    const T = (s, w, bg, fg, h = 92) => Signs.text(s, { w, h, bg, fg, wt: 800, fit: .74, line: fg }), closed = T('ROAD CLOSED', 300, PAL.white, PAL.barn, 70);
    board(T('NO JUMPING', 260, PAL.white, PAL.barn, 70), 704.6, 5.6, Math.PI, 2.5, .68, 1.1); { const q = World.byId.hill, p = q.at(q.near(1064, 768).s, 5.8); board(T('OLD BRIDGE\nOUT', 230, 0xd9a93a, PAL.ink, 104), p.x + 3.6, p.z + 5, 2.4, 2.3, 1.04, 1); }
    /* where the county ends */
    const horse = (x, z, ry) => { b.at(x, at(x, z), z, ry); [-1.3, 1.3].forEach(q => { b.bar(q, 0, .35, q, 1.05, 0, .05, 0x6a4c2e); b.bar(q, 0, -.35, q, 1.05, 0, .05, 0x6a4c2e); }); for (let i = 0; i < 6; i++) b.box(-1.5 + i * .6, .86, 0, .6, .24, .08, i % 2 ? PAL.barn : PAL.white); b.end(); };
    const end = (R, s, dir) => { const p = R.at(s), a = p.yaw + (dir > 0 ? 0 : Math.PI), n = R.half > 4 ? 3 : 2; for (let i = 0; i < n; i++) { const q = R.at(s, (i - (n - 1) / 2) * 3.4); horse(q.x, q.z, a); } shut(World.wall(p.x, p.z, R.half * 2 + 2, .6, a, 'rail')).tall = 1.2; const q = R.at(s + dir * .5, (R.half + 1.7) * -dir); board(closed, q.x, q.z, a + Math.PI, 2.7, .63, 1.25); };
    const R = World.byId; end(R.us6, 135, -1); end(R.us6, 3255, 1); end(R.sectS, R.sectS.len - 8, 1);
    this.props = new THREE.Group(); this.props.add(b.mesh(), sg.mesh(), this.path); Game.world.add(this.props); this.furnish(false);
  },
  furnish(on) { this.props.visible = on; this.gates.forEach(g => { g.off = !on; }); World.extra = on ? this.land : null; },

  /* ================= the garage: the filling station, seen from the road ================= */
  show() {
    const r = Game.roam; this.ride = RIDES.find(q => q.id === r.car && this.mine(q)) || RIDES[0]; this.hour = HOURS.some(h => h[0] === r.hour) ? r.hour : 'morning';
    Cast.hide(); World.restorePosts(); World.shadowSpan(46); World.setTrunk(0); World.gas.forEach(g => { g.scale.y = 1; }); Puff.clear(); Debris.a.forEach(p => { p.t = Math.min(p.t, .01); }); Traffic.reset(); Traffic.hide(); Street.reset(); Street.list.forEach(w => { w.p.root.visible = false; }); this.furnish(true);
    this.man = Cast.put(Cast.person('pumpman', PUMPMAN), -85.4, -11.2, 1); this.t = 0; this.park(); Day.set(this.hour); this.menu(); World.tick = 0; this.preview(.016);
  },
  park() { RIDES.forEach(q => { const c = Cast.cars['ride-' + q.id]; if (c) c.root.visible = false; }); const q = this.ride; this.car = Cast.car('ride-' + q.id, q.kind, [LOOKS.clyde, LOOKS.bonnie], Object.assign({ flies: 1 }, q.over)); this.car.place(-82, -7.9, Math.PI / 2, 0); },
  /* the two rows of choices */
  menu() {
    const row = (id, name, list, on, fn) => { const e = $(id); if (!e.querySelector('input')) list.forEach(([v, t]) => { const l = document.createElement('label'), i = document.createElement('input'), s = document.createElement('span'); i.type = 'radio'; i.name = name; i.value = v; s.textContent = t; l.append(i, s); e.append(l); i.addEventListener('change', () => { Sound.start(); Sound.tick(); fn(v); }); }); e.querySelectorAll('input').forEach(i => { i.checked = i.value === on; }); };
    row('ga-car', 'car', RIDES.map(q => [q.id, q.t]), this.ride.id, v => { this.ride = RIDES.find(q => q.id === v); Game.roam.car = v; Game.save(); this.park(); this.note(); Sound.door(); });
    row('ga-hour', 'hour', HOURS, this.hour, v => { this.hour = Game.roam.hour = v; Game.save(); Day.set(v, Game.calm ? 0 : .8); });
    $('ga-car').querySelectorAll('input').forEach(i => { const q = RIDES.find(o => o.id === i.value); i.parentNode.hidden = !this.mine(q); }); this.note(); $('b-galbum').textContent = `Album: ${Album.count()} of ${SPOTS.length}`;
  },
  note() { $('ga-note').textContent = `${this.ride.note} Top speed ${Math.round(this.ride.over.vmax * 2.237)} mph.`; },
  preview(dt) {
    this.t += dt; const cam = Rig.cam, W = innerWidth, H = innerHeight, q = $('garage').querySelector('.sheet').getBoundingClientRect(), beside = W - q.right > W * .3 && W > H, x0 = beside ? q.right : 0, y1 = beside ? H : Math.max(q.top, H * .3), a = .66 + (Game.calm ? 0 : Math.sin(this.t * .22) * .16);
    const d = clamp(Math.max(7.6 / (W - x0), 4.3 / y1) * H / .728, 8, 34), c = this.car; this.off = [W / 2 - (x0 + W) / 2, H / 2 - y1 / 2]; if (cam.near !== .4) Rig.clip(.4); cam.fov = 40; Rig.fov = 0; cam.setViewOffset(W, H, this.off[0], this.off[1], W, H);
    cam.position.set(c.x + Math.sin(a) * d, 1.35 + d * .055, c.z + Math.cos(a) * d); cam.lookAt(c.x, 1.25, c.z - .5); this.man.pose('hips', dt, 0); this.man.head.rotation.y = .3;
    Day.step(dt); this.lights(); Puff.step(dt, cam); World.follow(c.x, 0, c.z, dt, cam); UI.step(dt);
  },

  /* ================= out of the station and away ================= */
  enter() {
    const cam = Rig.cam; this.from = Game.calm ? null : { p: cam.position.clone(), q: cam.quaternion.clone(), fov: cam.fov, off: this.off.slice(), t: 0 }; if (!this.from) { cam.clearViewOffset(); Game.lifted = -1; }
    World.shadowSpan(75); const car = this.car, r = Game.roam; r.car = this.ride.id; r.hour = this.hour; r.runs = (r.runs || 0) + 1; Game.save();
    car.onHit = (v, o, x, z) => this.bump(v, o, x, z); car.onCurb = k => Sound.curb(k); car.onLand = k => { Sound.thud(k); Rig.shake = Math.max(Rig.shake, k * .55); };
    Traffic.reset(); Street.reset(); County.reset(car); Law.reset(car); this.agent = Cast.put(Cast.person('agent', AGENT), 38.7, 9.5, -1.4);
    Object.assign(this, { ctl: { steer: 0, gas: 0, brake: 0, hand: 0 }, said: {}, t: 0, cool: 0, horned: 0, fly: null, shot: null, wet: 0, lost: 0, tick: 0, wait: 26, over: 0, side: -1, spot: null, call: 5, line: 0, hud2: 0 }); Chase.car = car; Chase.smoke = 0; Chase.train.hard = false; Chase.train.root.visible = false;
    Album.rings(); Rig.snap(car); Rig.shake = 0; UI.reset(); UI.mode('drive'); UI.show('dial', true); UI.show('map', true); UI.keys(4, r.runs > 3 ? 0 : 13); this.tune();
    if (Album.count() === 0) { UI.say('Clyde', 'Full tank. Where to?'); UI.say('Bonnie', 'Anywhere with a good view. I brought the camera.'); } else UI.say('Bonnie', pick(Math.random, ['Where to this time?', 'Left or right?', 'I brought more film.']));
  },
  leave() {
    this.furnish(false); this.watch(null); this.from = null; Rig.cam.clearViewOffset(); Game.lifted = -1; Day.set('morning'); Day.beams([]); Glow.begin(); Glow.end(); County.hide(); Law.hide(); Traffic.hide(); Chase.idle(); World.restorePosts(); Markers.clear(); Sound.drive(null, false); Sound.train(999, 10, false); Sound.city(0);
  },
  once(k, fn) { if (!this.said[k]) { this.said[k] = 1; fn(); } },
  tune() { Sound.music(Law.state === 'chase' ? 'chase' : this.hour === 'night' ? 'title' : 'ride'); },
  /* the hour can change while you drive */
  clock(name) { this.hour = Game.roam.hour = name; Game.save(); Day.set(name, Game.calm ? 0 : Game.state === 'pause' ? 1.2 : 2.5); this.tune(); },

  step(dt) {
    const car = this.car, c = Input.drive(this.ctl), T = Chase.train; this.t += dt; this.cool -= dt; this.horned = Math.max(0, this.horned - dt); Day.step(dt);
    if (this.wet > 0) { c.gas *= .3; c.steer *= .4; } car.step(dt, c); this.freight(car, 1);
    if (Input.hit('horn')) { Sound.horn(); this.horned = .6; } if (Input.hit('reset')) this.road();
    const near = Math.hypot(Math.max(-236 - car.x, car.x - 236, 0), Math.max(-304 - car.z, car.z - 92, 0)) < 400;
    if (near) { Street.step(dt, car, () => { if (this.cool <= 0) { this.cool = 2.5; UI.now('Somebody', pick(Math.random, ['Hey! Watch the road!', 'Slow down!', 'Use the brake, mister!'])); } Law.hear(car); }); Traffic.step(dt, car, (how, q, rv) => { if (how === 'hit') this.knock(q, rv); }); this.man.pose('hips', dt, 0); this.agent.pose('stand', dt, 0); }
    County.step(dt, car, this.horned > 0, (q, rv) => this.knock(q, rv)); this.rail(dt); Law.step(dt, car); Streets.step(dt, car); Sound.city(smooth(-70, 60, World.cityD(car.x, car.z))); this.flight(dt); this.edges(dt); this.places(); if (Game.state === 'print') return;
    car.dust(dt, Puff); this.lights(); this.hud(dt); this.nature(dt); this.view(dt); Sound.drive(car);
  },

  /* ================= bumps and scrapes: loud, and nothing worse ================= */
  bump(v, o, x, z) {
    const c = this.car; if (o.kind === 'post') { Sound.wood(); Rig.shake = Math.max(Rig.shake, .22); return; }
    if (o.kind === 'cow') { Sound.moo(); Sound.thud(1); c.vx *= .55; c.vz *= .55; this.once('cow', () => UI.now('Bonnie', 'She was there first, Clyde.')); return; }
    if (o.kind === 'hay') { Sound.thud(1); Debris.burst(x, c.y + 1, z, c.vx * .3, c.vz * .3, 14, 0xe2bd68, .8); Rig.shake = .5; return; }
    Sound.hit(v / 18); Rig.shake = Math.min(1, .25 + v / 17); Debris.burst(x, c.y + .6, z, c.vx * .2, c.vz * .2, Math.min(9, 2 + v / 3 | 0), o.kind === 'tree' ? 0x6a4c34 : 0x7c1f25, .7); if (v > 5) Law.hear(c);
  },
  knock(q, rv) { const c = this.car; if (this.cool > 0 || rv < 1.5) return; this.cool = .8; Sound.hit(rv / 16); Rig.shake = Math.min(1, .35 + rv / 30); Debris.burst((q.x + c.x) / 2, c.y + .7, (q.z + c.z) / 2, c.vx * .4, c.vz * .4, 7, 0x7c1f25, .8); UI.now('Bonnie', pick(Math.random, ['Sorry! Sorry!', 'We\'ll send you a new fender!', 'Clyde! They have a family!'])); Law.hear(c, 130); },
  splash(c, n, W = CREEK_Y) { Motes.splash(c, W, n * 9); for (let i = 0; i < n; i++) Puff.emit(c.x + (Math.random() - .5) * 3, W + .1, c.z + (Math.random() - .5) * 3, c.vx * .2 + (Math.random() - .5) * 7, 3 + Math.random() * 5, c.vz * .2 + (Math.random() - .5) * 7, .25 + Math.random() * .4, .8, i % 3 ? 0xd9ece6 : 0x9cc7c0); Sound.splash(); },
  /* back on the nearest road, facing the way you were, clear of everybody */
  road(say) {
    const car = this.car; if (City.has(car.x, car.z, 60)) { let p; const busy = [...County.list, Law].map(t => t.c.root ? t.c : t.car).filter(c => c.root.visible); for (const d of [0, 8, 16, 24, 33, 42, -8, -16, 0]) { p = City.lane(car.x, car.z, car.yaw, d); if (!World.blocked(p.x, p.z, 1.3) && !busy.some(c => Math.hypot(c.x - p.x, c.z - p.z) < 9)) break; } car.place(p.x, p.z, p.yaw, 0); this.wet = this.over = 0; this.fly = null; this.watch(null); this.speak(); Rig.snap(car); if (say) UI.flash(say[0], say[1]); return; }
    const n = World.nearest(car.x, car.z); if (n.r === World.byId.divs) n.s = Math.min(n.s, 46); /* short of the ramp */ const q = n.r.at(n.s), on = Math.cos(q.yaw - car.yaw) > 0, all = [...Traffic.list.map(t => t.c), ...County.list.filter(t => t.c.root.visible).map(t => t.c), Law.car];
    const p = World.berth(n.r, n.s, (on ? -1 : 1) * Math.min(2.2, n.r.half * .5), p => Math.abs(p.z - TRACK_Z) > 6 && p.x > -755 && p.x < 2345 && !all.some(c => Math.hypot(c.x - p.x, c.z - p.z) < 9));
    car.place(clamp(p.x, -755, 2345), p.z, on ? p.yaw : p.yaw + Math.PI, 0); this.wet = this.over = 0; this.side = car.z < TRACK_Z ? -1 : 1; this.fly = null; this.watch(null); this.speak(); Rig.snap(car); if (say) UI.flash(say[0], say[1]);
  },
  /* the ends of the map, the creek and the lake. The edge of the lake can be waded, slowly and with a good deal of spray */
  /* a car in the water, in any part of the game: it throws up spray while it can wade, and out of its depth it stops. True once it is time to fish it out */
  sunk(c, dt) {
    const W = World.water(c.x, c.z), deep = c.air ? 0 : W - c.h;
    if (deep > (c.z < 0 ? .95 : .5)) { if (!this.wet) { this.splash(c, 34, W); Rig.shake = .7; } this.wet += dt; const k = Math.exp(-2.4 * dt); c.vx *= k; c.vz *= k; return this.wet > 1.5; }
    this.wet = 0; if (deep > .1 && c.speed > 2) { const k = Math.exp(-(.35 + deep * 1.5) * dt); c.vx *= k; c.vz *= k; this.wade = (this.wade || 0) + dt * c.speed * .9; while (this.wade > 1) { this.wade--; Motes.splash(c, W, 5); } } return false;
  },
  edges(dt) {
    const c = this.car; if (this.sunk(c, dt)) { const again = c.z > 0 && Math.abs(c.x - JUMPS[2].x) < 45; this.road(['Fished out', `The ${c.z < 0 ? 'lake' : 'creek'} is deeper than it looks`]); if (again) { c.place(1064, 788, 0, 0); Rig.snap(c); } /* beside the ramp: back up the old road, facing it, for another try */ this.once('wet', () => UI.say('Clyde', 'She\'ll dry.')); }
    if ((this.tick += dt) < .3) return; this.tick = 0; if (City.has(c.x, c.z, 2)) { const far = City.along(c.x, c.z)[0]; if (World.cityD(c.x, c.z) > 25) this.once('city', () => { UI.say('Clyde', 'All those windows.'); UI.say('Bonnie', 'And nobody behind them knows who we are.'); }); else if (far > .16 && far < .6) this.once('bridge', () => { UI.say('Bonnie', 'Would you look at that.'); UI.say('Clyde', 'I am looking at the road.'); }); return; }
    const n = World.nearest(c.x, c.z), q = n.r.at(n.s), d = Math.hypot(c.x - q.x, c.z - q.z), out = Math.max(d - 330, (-790 - c.x) * 1.6, (c.x - 2385) * 1.6);
    if (out > 0) { this.once('corn' + (this.t / 25 | 0), () => UI.now('Clyde', 'Nothing out there but corn.')); if (out > 100) this.road(['That\'s the county line', 'Back to the road']); }
  },

  /* ================= the freight ================= */
  rail(dt) {
    const T = Chase.train, c = this.car; if (!T.root.visible) { Sound.train(999, 10, false); if ((this.wait -= dt) > 0 || c.x < -350 || c.x > 1900) return; T.root.visible = true; T.x = Math.max(-900, c.x - 1250); T.v = this.pace = 23 + Math.random() * 2.5; T.blew = 0; T.tail = T.x - T.len; }
    /* the rails stop at the edge of the map: if somebody is there to see, so does the train */
    const want = c.x > 1800 && T.x > 2050 ? clamp((2470 - T.x) * .3, 0, this.pace) : this.pace; T.v = Math.max(0, T.v + clamp(want - T.v, -4 * dt, 1.6 * dt)); Chase.placeTrain(dt); if (T.x > 2480 && c.x < 1800) { T.root.visible = false; this.wait = 24 + Math.random() * 14; return; }
    const d = Math.hypot(Math.max(0, T.tail - c.x, c.x - T.x), TRACK_Z - c.z); Sound.train(d, T.v, true); [-360, -70, 560, 900].forEach((x, i) => { if (T.x > x && T.x < x + 40 && T.blew <= i) { T.blew = i + 1; if (d < 620) Sound.whistle(clamp(1 - d / 640, .12, 1)); } });
    /* over the rails with the engine bearing down */
    const side = c.z < TRACK_Z ? -1 : 1; if (side !== this.side && Math.abs(c.z - TRACK_Z) > 3.3) {
      this.side = side; const m = (c.x - 2.4 - T.x) / T.v, r = Game.roam; if (this.over) { this.over = 0; r.hop = (r.hop || 0) + 1; Game.save(); this.tell = ['Over the freight', r.hop === 1 ? 'The engineer will never believe it' : `That makes ${r.hop}`]; if (!this.shot) this.speak(); }
      else if (m > 0 && m < 3.5 && Math.abs(c.vz) > 2) { r.beat = (r.beat || 0) + 1; r.close = Math.min(r.close || 9, +m.toFixed(1)); Game.save(); Sound.whistle(1); UI.flash(m < 1 ? 'By a coat of paint' : 'You beat the freight', `${Math.max(.1, m).toFixed(1)} seconds to spare`); }
    }
  },
  speak() { if (!this.tell) return; UI.flash(...this.tell); this.tell = null; Sound.good(); this.once('hop', () => { UI.say('Clyde', 'Did we just jump a train?'); UI.say('Bonnie', 'Turn around. Do it again.'); }); },
  /* over the top of it, off the side of it, or off the nose of it */
  freight(c, me) {
    const T = Chase.train, dz = Math.abs(c.z - TRACK_Z); if (!T.root.visible || dz > 3.05 || c.x > T.x + 2.2 || c.x < T.tail - 1.5) return; const roof = TRACK_Y + 4.1;
    if (c.y > roof - 1.1) { if (me) this.over = 1; if (c.y < roof && c.vy < 0 && dz < 1.9) { c.h += roof - c.y; c.vy = 3.6; if (me) { Sound.hit(.5); Sound.ping(); Rig.shake = .5; } Debris.burst(c.x, roof, c.z, T.v * .5, c.vz * .3, 6, 0x8a6a44, .8); } return; }
    const k = c.z < TRACK_Z ? -1 : 1, nose = c.x > T.x - 4; c.z = TRACK_Z + 3.05 * k; c.vz = k * Math.max(nose ? 7 : 4, Math.abs(c.vz) * .5); c.vx = nose ? Math.max(c.vx, T.v * .8) : lerp(c.vx, T.v, .35); c.spin -= k * (nose ? 1.6 : .5);
    if (me && this.cool <= 0) { this.cool = .8; Sound.hit(nose ? 1 : .8); Rig.shake = nose ? 1 : .75; Debris.burst(c.x, c.y + 1, TRACK_Z + 1.6 * k, T.v * .5, k * 3, 9, 0x7c1f25, .9); if (T.v > 3) UI.now('Clyde', nose ? 'It does not stop, Bonnie. It does not even slow down.' : pick(Math.random, ['Over it or ahead of it. Not into it.', 'Let it by, let it by!'])); }
  },

  /* ================= off the ground ================= */
  flight(dt) {
    const c = this.car; if (c.air && !this.fly) { const j = JUMPS.find(j => Math.abs(c.x - j.x) < j.w + 1 && c.z > j.z && c.z < j.z + j.l + 5 && c.vz > 9); this.fly = { x: c.x, z: c.z, px: c.x, pz: c.z, t: 0, j }; if (j && c.vz > 15 && !Game.calm) { this.watch(j); Game.slow(4, .5); } }
    const f = this.fly; if (!f) return; const moved = Math.hypot(c.x - f.px, c.z - f.pz) > 9; f.px = c.x; f.pz = c.z; if (moved) { this.fly = null; this.watch(null); this.speak(); return; } /* picked up and put down somewhere else: that is no jump */
    if (c.air) { f.t += dt; f.down = 0; return; } if (!f.down) f.m = Math.hypot(c.x - f.x, c.z - f.z); if ((f.down = (f.down || 0) + dt) < (f.j ? .22 : .05)) return; /* let the wheels settle before the picture cuts back */
    this.fly = null; this.watch(null); this.speak(); const m = f.m, ft = Math.round(m * 3.281), r = Game.roam; if (f.t < .45 || ft < 45) return;
    const best = ft > (r.jump || 0); if (best) { r.jump = ft; Game.save(); } if (!f.j && ft < 90 && !best) return; if (this.said.hop === 1 && UI.flashT > 1.5) { UI.set('flash-s', `${ft} feet through the air`); return; }
    UI.flash(`${ft} feet`, best ? 'Your longest jump' : `${f.t.toFixed(1)} seconds in the air`); if (best) Sound.good();
  },
  /* a camera set down beside the jump */
  watch(j) { if (!j === !this.shot) return; this.shot = j ? { x: j.cam[0], z: j.cam[1], y: Math.max(World.ground(j.cam[0], j.cam[1]).y, j.id === 'creek' ? CREEK_Y : -99) + j.cam[2], fov: 0 } : null; document.body.classList.toggle('beat', !!j); if (j) UI.hush(); else { Rig.first = true; Game.slow(0, 1); Game.slowT = 0; } },
  view(dt) {
    const car = this.car, cam = Rig.cam, s = this.shot;
    if (s) { cam.position.set(s.x, s.y, s.z); cam.lookAt(car.x, car.y + .8, car.z); const d = Math.hypot(car.x - s.x, car.z - s.z), a = cam.aspect; Rig.clip(.4); Rig.fov = 0; cam.fov = clamp(2 * Math.atan(9.5 / d / Math.min(1, a)) * 180 / Math.PI, 26, 74); cam.updateProjectionMatrix(); return; }
    const back = Input.held.back; Rig.follow(car, dt, { turn: back ? Math.PI : 0, k: back ? 30 : 5.2, still: Game.calm });
    const f = this.from; if (!f) return; f.t += dt / 1.6; if (f.t >= 1) { this.from = null; cam.clearViewOffset(); Game.lifted = -1; return; }
    const e = f.t * f.t * (3 - 2 * f.t), W = innerWidth, H = innerHeight; cam.position.lerpVectors(f.p, cam.position, e); cam.quaternion.copy(_turn.copy(f.q).slerp(cam.quaternion, e)); cam.fov = lerp(f.fov, Rig.fov, e); Rig.clip(.4); cam.setViewOffset(W, H, f.off[0] * (1 - e), f.off[1] * (1 - e), W, H);
  },

  /* ================= stopping for a picture ================= */
  places() { const c = this.car, s = Album.at(c, Rig.cam.position), stop = s && c.speed < 2.2 ? s : null; if (stop !== this.spot) { this.spot = stop; document.body.classList.toggle('spot', !!stop); } if (stop && Input.hit('use')) Game.snap(stop); },

  /* ================= lamps ================= */
  lights() {
    Glow.begin(); if (!Day.dark) { Glow.end(); Day.beams([]); return; }
    const me = this.car, p = Rig.cam.position, T = Chase.train, near = [], put = (c, k) => { if (c.root.visible && c !== me) near.push([Math.hypot(c.x - p.x, c.z - p.z), c, k]); }, beam = (c, on) => ({ x: c.x, y: c.y, z: c.z, yaw: c.yaw, pitch: c.pitch, on });
    Traffic.list.forEach(t => put(t.c, 1)); County.list.forEach(t => put(t.c, t.lamp)); if (Law.state === 'chase' || Law.state === 'done') put(Law.car, 1); near.sort((a, b) => a[0] - b[0]); near.length = Math.min(near.length, 5);
    Glow.car(me); near.forEach(q => Glow.car(q[1], q[2])); const B = [beam(me, 1), ...near.slice(0, 2).filter(q => q[0] < 110).map(q => beam(q[1], q[2] * .35))]; /* a car close behind should not turn the road to daylight */
    if (T.root.visible) { Glow.add(T.x - .9, TRACK_Y + 3.35, TRACK_Z, 1.5); if (Math.abs(T.x - p.x) < 260) B.push({ x: T.x - 1.4, y: TRACK_Y, z: TRACK_Z, yaw: Math.PI / 2, pitch: .05, h: 3.3, reach: 90, on: 1 }); } Glow.end(); Day.beams(B);
  },
  nature(dt) { if ((this.call -= dt) > 0) return; const n = this.hour === 'night'; if (World.cityD(this.car.x, this.car.z) > -20) { this.call = (n ? 5 : 2.2) + Math.random() * (n ? 9 : 5); if (Math.random() < .72) Sound.horn(.04 + Math.random() * .1); else Sound.bell(n ? 520 : 690, .03); return; } this.call = (n ? 1.6 : 5) + Math.random() * (n ? 2.4 : 7); if (this.car.speed > 17) return; if (!n) Sound.bird(); else if (Math.random() < .1 && Math.abs(this.car.x) > 300) Sound.owl(); else Sound.cricket(); },

  /* ================= readouts ================= */
  far(d) { const y = d * 1.0936; return y < 400 ? `${Math.max(10, Math.round(y / 10) * 10)} yards` : `${(d / 1609).toFixed(1)} miles`; },
  hud(dt) {
    const c = this.car, T = Chase.train, r = Game.roam, mph = c.speed * 2.237, n = Album.count(), left = SPOTS.filter(s => !Game.album[s.id]).map(s => [Math.hypot(s.at[0] - c.x, s.at[1] - c.z), s]).sort((a, b) => a[0] - b[0]); if (mph > (r.top || 0) && !c.air) r.top = Math.round(mph);
    if ((this.hud2 -= dt) <= 0) { this.hud2 = .25; const L = []; if (left.length) L.push({ t: `Nearest: ${left[0][1].near}, ${this.far(left[0][0])}` }); else L.push({ t: r.jump ? `Longest jump: ${r.jump} feet` : 'Every picture found' });
      const j = JUMPS[0]; if (Math.hypot(c.x - j.x, c.z - j.z) < 420 && T.root.visible && T.v > 5) { const a = (j.x - T.x) / T.v; if (a > 0 && a < 45) L.push({ t: `Freight at the ramp in ${Math.ceil(a)} s` }); else if (T.tail < j.x && T.x > j.x) L.push({ t: 'Freight at the ramp now' }); }
      UI.goal(`Pictures: ${n} of ${SPOTS.length}`, L); }
    if (Law.state === 'chase') { const g = Law.gap; UI.meter(2, 'Marshal', 1 - clamp((g - 6) / 150, 0, 1), g < 400 ? `${Math.max(1, Math.round(g * 1.094))} yd` : 'Out of sight', g < 24 ? 'hot' : g < 70 ? 'mid' : ''); } else UI.meter(2, null);
    UI.prompt(Law.stop > .4 && Law.state === 'chase' ? 'He is writing a ticket' : this.spot ? (Input.touch ? 'Tap Picture' : Input.pad ? 'Press X to take a picture' : 'Press E to take a picture') : null, Law.state === 'chase' ? Law.stop / 1.5 : 0); UI.dial(mph);
    const R = S5(), dots = JUMPS.map(j => ({ x: j.x, z: j.z, c: '#f6f0dc', r: R * .8, star: 1 })); SPOTS.forEach(s => { if (Game.album[s.id]) dots.push({ x: s.at[0], z: s.at[1], c: '#8fae8b', r: R * .7 }); }); left.slice().reverse().forEach(([d, s], i) => dots.push({ x: s.at[0], z: s.at[1], c: '#f4d98b', r: R, pin: i === left.length - 1 })); if (Law.state === 'chase') dots.push({ x: Law.car.x, z: Law.car.z, c: '#b4371f', r: R, pin: 1 });
    UI.map({ x: c.x, z: c.z, yaw: c.yaw, span: 460, dots, train: T.root.visible ? [T.tail, T.x] : null });
  }
};
