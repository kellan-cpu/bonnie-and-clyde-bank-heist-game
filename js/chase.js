'use strict';
/* Part 3: Bonnie drives. South on Division, east on the highway beside the Rock Island freight,
   over the crossing before it gets there, then fifteen hundred yards of hills to the timber. */

/* The road behind you. The posse drives where you drove. */
const Trail = {
  reset(list) { this.X = []; this.Z = []; this.S = []; this.len = 0; list.forEach(p => this.push(p.x, p.z, true)); },
  push(x, z, force) { const n = this.X.length; if (n) { const d = Math.hypot(x - this.X[n - 1], z - this.Z[n - 1]); if (d < 2.4 && !force) return; this.len += d; } this.X.push(x); this.Z.push(z); this.S.push(this.len); },
  at(s, o) { const S = this.S; let lo = 0, hi = S.length - 1; s = clamp(s, 0, this.len); while (hi - lo > 1) { const m = (lo + hi) >> 1; S[m] <= s ? lo = m : hi = m; } const t = clamp((s - S[lo]) / (S[hi] - S[lo] || 1), 0, 1); o.x = lerp(this.X[lo], this.X[hi], t); o.z = lerp(this.Z[lo], this.Z[hi], t); o.yaw = Math.atan2(this.X[hi] - this.X[lo], this.Z[hi] - this.Z[lo]); return o; },
  near(x, z, s0) { /* search a window around the last known place */
    let b = 1e9, bs = s0, i = 0, hi = this.S.length - 1, lo = 0; while (hi - lo > 1) { const m = (lo + hi) >> 1; this.S[m] <= s0 ? lo = m : hi = m; } for (i = Math.max(0, lo - 5); i < Math.min(this.S.length - 1, lo + 16); i++) { const ex = this.X[i + 1] - this.X[i], ez = this.Z[i + 1] - this.Z[i], t = clamp(((x - this.X[i]) * ex + (z - this.Z[i]) * ez) / (ex * ex + ez * ez || 1), 0, 1), d = Math.hypot(x - this.X[i] - ex * t, z - this.Z[i] - ez * t); if (d < b) { b = d; bs = lerp(this.S[i], this.S[i + 1], t); } } return { s: bs, d: b };
  }
};

/* How far ahead of the Oldsmobile the engine should be, by where the Oldsmobile is: a long run up past the boxcars,
   level with the engine seven hundred yards on, then a short lead to spend on the turn. */
const RACE = [[16, 290], [600, 26], [690, 0], [780, -22]];

/* Other people out on the highway that morning. They mind the horn. */
const Others = {
  list: [], live: false,
  build() {
    const line = (a, b) => { const q = []; for (let i = 0; i <= 20; i++) q.push([lerp(a, b, i / 20), 0]); return new Road('us', 'x', 4, q, { curve: 1 }); }, E = line(30, 1000), W = line(1034, -20);
    /* what it is, which way it goes, where it ought to meet the Oldsmobile */
    this.list = [['truck', E, 275, 0x7a5434], ['coupe', W, 385, 0x3d6a52], ['modelA', E, 490, 0x59606a], ['modelA', W, 600, 0x8a7a55]].map(([k, R, meet, paint], i) => { const c = Cast.car('hw' + i, k, [i ? townLook(rng(70 + i)) : LOOKS.farmer], { paint, vmax: 19, acc: 5 }); return { c, d: new Driver(c, R), meet, east: R === E }; });
  },
  hide() { this.live = false; this.list.forEach(t => { t.c.root.visible = false; }); },
  eta(t, me) { return me.z < -8 ? (-6 - me.z) / 16 + (t.meet - 16) / 30 + 1 : Math.max(.6, (t.meet - me.x) / Math.max(15, lerp(me.vf, 31, .5))); },
  start(me) {
    if (!this.list.length) this.build(); this.live = true;
    this.list.forEach(t => { const R = t.d.route, x = clamp(t.meet + (t.east ? -12 : 14) * this.eta(t, me), 60, 1020), p = R.at(R.near(x, 0).s, -2.2); t.c.root.visible = true; t.c.place(p.x, p.z, p.yaw, t.east ? 12 : 14); Object.assign(t.d, { hint: -1, off: -2.2, back: 0, stuck: 0 }); t.give = t.cool = 0; t.hit = false; });
  },
  step(dt, me, horn, fn) {
    if (!this.live) return;
    this.list.forEach(t => {
      const c = t.c; if (!c.root.visible) return; const gap = c.x - me.x; if (gap < -190) { c.root.visible = false; return; }
      t.give -= dt; t.cool -= dt; if (horn && gap > 1 && gap < 80) t.give = 4.5;
      if (!t.east && gap > 0 && gap < 62 && Math.abs(me.z - c.z) < 2.7) { t.give = Math.max(t.give, 1.6); if (t.cool <= 0) { t.cool = 5; Sound.horn(.5); } }
      const way = t.east ? t.meet - c.x : c.x - t.meet; let want = gap > 3 ? clamp(way / this.eta(t, me), t.east ? 9 : 10, t.east ? 14 : 18) : t.east ? 12 : 14, side = -2.2;
      if (t.give > 0) { side = -5.3; want = Math.min(want, t.east ? 7 : 11); } if (t.hit || (t.east && c.x > 890)) { side = -6.4; want = t.hit || c.x > 920 ? 0 : 7; }
      t.d.off = damp(t.d.off, side, t.give > 0 ? 3.4 : 1.4, dt); t.d.want = want; t.d.stuck = 0; t.d.step(dt); carsTouch(me, c, rv => fn(t, rv));
    });
  },
  /* somebody in the way of a car heading east? gives the lane to use instead */
  lane(k, v) { if (this.live && Math.abs(k.z) < 7) for (const t of this.list) { const q = t.c, f = q.x - k.x; if (q.root.visible && f > 0 && f < 14 + v * 1.1 && Math.abs(q.z - k.z) < 2.8) return q.z > 0 ? -1.8 : 2.3; } return null; }
};

class Hunter {
  constructor(id, kind, crew, over) { this.car = Cast.car(id, kind, crew, Object.assign({ vmax: 37, acc: 9.6 }, over)); this.c = { steer: 0, gas: 0, brake: 0, hand: 0 }; this.p = {}; this.side = Math.random() < .5 ? 1 : -1; this.state = 'off'; this.car.root.visible = false; }
  start(x, z, yaw, v, s, wait = 0) { const k = this.car; k.root.visible = true; k.place(x, z, yaw, v); this.s = s; this.wait = wait; this.state = 'chase'; this.wary = this === Chase.pack[0] || Math.random() < .7; this.steam = 0; this.lunge = -3 - Math.random() * 3; this.gun = 2 + Math.random() * 2; this.stuck = 0; this.back = 0; this.gap = 99; k.onHit = (v, o) => { if (v > 13 && o.kind !== 'post' && this.gap < 90) this.out('wreck'); }; }
  off() { this.state = 'off'; this.car.root.visible = false; }
  out(why) { if (this.state === 'out') return; this.state = 'out'; this.why = why; this.idle = 0; Chase.lost(this, why); }
  step(dt, me, lead) {
    const k = this.car, c = this.c, v = k.speed; if (this.state === 'off') return; c.hand = 0;
    if (this.wait > 0) { this.wait -= dt; return; }
    if (this.state === 'out') { this.idle += dt; c.gas = 0; c.brake = v > 1 ? .3 : 0; c.steer = Math.sin(this.idle * 3) * (v > 8 ? .5 : 0); if (this.idle < 7) k.step(dt, c); if (this.idle > 5 && Math.hypot(k.x - me.x, k.z - me.z) > 170) this.off(); return; }
    const n = Trail.near(k.x, k.z, this.s); this.s = Math.max(this.s - 6, n.s); const gap = this.gap = Trail.len - this.s;
    if (this.back > 0) { this.back -= dt; c.gas = 0; c.brake = 1; c.steer = this.bs; k.step(dt, c); return; }
    /* cut off by the train, at the crossing or wherever she went over? */
    const T = Chase.train, gate = Math.abs(k.x - CROSS_X) < 60 ? CROSS_X : k.x, held = T.x > gate - 9 - T.v * 3.4 && T.tail < gate + 7 && k.z < TRACK_Z - 3 && me.z > TRACK_Z + 2 && (gate === CROSS_X || k.z > 5); if (held) { /* nobody is that keen: they stand on the brakes and slew to a stop short of the rails */
      const room = TRACK_Z - 4.6 - k.z, a = k.vz * k.vz / (2 * Math.max(.4, room)); if (k.vz > 1 && a > 8) { const f = Math.exp(-Math.min(70, a) / k.vz * dt); k.vx *= f; k.vz *= f; k.spin += this.side * 3 * dt; }
      this.cut = (this.cut || 0) + dt; if (this.cut > 1.2) return this.out('train');
    }
    if (T.root.visible && Math.abs(k.z - TRACK_Z) < 2.8 && k.x < T.x + 1.4 && k.x > T.tail) { k.z = TRACK_Z - 4.6; k.vz = -5; k.vx = T.v * .4; k.spin = 2; return this.out('wreck'); }
    /* lunge now and then, hang back otherwise */
    this.lunge += dt; if (this.lunge > 3.6) this.lunge = -4 - Math.random() * 3.5; const go = this.lunge > 0 && lead, hold = go ? -4 : 15 + lead * 4, d = Math.hypot(me.x - k.x, me.z - k.z);
    let want = me.speed + clamp((gap - hold) * .42, -7, 11) + (go ? 2.4 : 0); /* a long way back they make up ground, so they are in the mirror by the middle of the highway */ const far = gap > (Chase.crossed ? 125 : Chase.carry.exchange ? 105 : 75); c.boost = far ? 1.16 : 1; want = clamp(want, 7, far ? 41 - Chase.ease * 2 : Chase.pace); if (me.speed < 4 && d < 26) want = clamp((d - 5) * .7, 1.5, 9);
    const f = Math.cos(wrapA(Math.atan2(me.x - k.x, me.z - k.z) - k.yaw)); let tx, tz;
    if (d < 20 && f > .3) { const o = go ? 0 : this.side * 2.2, lead2 = clamp(d / 30, .1, .45); tx = me.x + me.vx * lead2 + Math.cos(me.yaw) * o; tz = me.z + me.vz * lead2 - Math.sin(me.yaw) * o; } else { const q = Trail.at(this.s + 7 + v * .5, this.p); tx = q.x; tz = q.z; const o = lead ? 0 : this.side * 1.3; tx += Math.cos(q.yaw) * o; tz -= Math.sin(q.yaw) * o; const a = Trail.at(this.s + 6 + v * .45, this.p).yaw, b = Trail.at(this.s + 22 + v * 1.1, this.p).yaw; want = Math.min(want, clamp(42 - Math.abs(wrapA(b - a)) * 27, 11, 60)); }
    if (this.wary && k.vx > 8) { const z = Others.lane(k, v); if (z !== null) { tx = k.x + 10 + v * .5; tz = z; } }
    const err = wrapA(Math.atan2(tx - k.x, tz - k.z) - k.yaw); c.steer = clamp(err * 2.7 - k.yr * .12, -1, 1); if (Math.abs(err) > .9) want = Math.min(want, 9); if (held) want = 0;
    c.gas = v < want ? clamp((want - v) * .5, .25, 1) : 0; c.brake = v > want + 1.6 ? clamp((v - want) * .16, .15, 1) : 0;
    if (v < 1.1 && want > 4) { this.stuck += dt; if (this.stuck > 1.1) { this.stuck = 0; if (gap > 55) { const q = Trail.at(Trail.len - 105, this.p); k.place(q.x, q.z, q.yaw, 14); this.s = Trail.len - 105; } else { this.back = .9; this.bs = err > 0 ? -1 : 1; } } } else this.stuck = 0;
    if (gap > 185 && !held) { const q = Trail.at(Trail.len - 135, this.p); k.place(q.x, q.z, q.yaw, me.speed); this.s = Trail.len - 135; }
    k.step(dt, c);
    /* a shot at the tires when lined up */
    this.gun -= dt; if (this.gun < 0 && d > 9 && d < 62 && f > .93) { this.gun = 2 + Math.random() * 2.4 + d * .02; Chase.shotAt(this, d); }
  }
}

const Chase = {
  title: 'The getaway', mode: 'drive', pace: 34,

  setup() {
    const w = Game.world, H = World.byId.hill, L = World.byId.lane, sx = (x, z) => H.near(x, z).s;
    /* the line you are meant to drive */
    const fork = sx(1072, 1113), join = sx(1392, 1450), pts = [[-2.8, -140], [-2.6, -120], [-2.6, -80], [-2.6, -40], [-1.2, -14], [7, -.8], [22, 2.1], [60, 2.2]]; for (let x = 160; x <= 940; x += 60) pts.push([x, 2.2]); pts.push([978, 1.6], [995, 8], [998.4, 22]);
    const add = (R, a, b, o) => { for (let s = a; s < b; s += 13) { const p = R.at(s, o); pts.push([p.x, p.z]); } }; add(H, 38, fork - 14, -1.3); add(L, 8, L.len - 8, 0); add(H, join + 12, H.stop, -1); { const p = H.at(H.stop); pts.push([p.x, p.z]); }
    const R = this.route = new Road('route', 'x', 3, pts, { curve: 1 }), at = (x, z) => R.near(x, z).s; this.sCross = at(998, 26); this.sFork = at(1072, 1113); this.sBarn = at(World.barn.x, World.barn.z); this.sBridge = at(943, 935); this.H = H; this.hFork = fork; this.hJoin = join;

    /* the freight */
    const T = this.train = Object.assign(buildTrain(), { x: -340, v: 15 }); w.add(T.root);

    /* barricades, up only while the town is after you */
    this.props = new THREE.Group(); w.add(this.props); this.gates = []; const b = new Batch(), sg = new SignBatch();
    const horse = (x, z, ry) => { const y = World.ground(x, z).y; b.at(x, y, z, ry); [-1.3, 1.3].forEach(q => { b.bar(q, 0, .35, q, 1.05, 0, .05, 0x6a4c2e); b.bar(q, 0, -.35, q, 1.05, 0, .05, 0x6a4c2e); }); for (let i = 0; i < 6; i++) b.box(-1.5 + i * .6, .86, 0, .6, .24, .08, i % 2 ? PAL.barn : PAL.white); b.end(); };
    const gate = (x, z, w, d, ry = 0) => this.gates.push(World.wall(x, z, w, d, ry, 'car')), car = (k, x, z, ry, o) => { parkCar(b, k, x, World.ground(x, z).y + .02, z, ry, o); };
    car('truck', -2.5, -160, Math.PI / 2, {}); horse(4, -159.4, .1); horse(7.4, -160, -.1); gate(0, -160, 18, 2.4);
    car('modelA', -27, -110, .2, { paint: 0x59606a }); horse(-26.4, -106, Math.PI / 2); horse(-26.6, -113.8, Math.PI / 2); gate(-27, -110, 2.4, 12.6); car('coupe', 27, -110, -.2, { paint: 0x3d6a52 }); horse(26.6, -106, Math.PI / 2); horse(26.4, -113.8, Math.PI / 2); gate(27, -110, 2.4, 12.6);
    car('truck', -38, -1, .15, { paint: 0x7a5434 }); car('modelA', -37, 6, -.1, { paint: 0x2b3231 }); horse(-37, 11, Math.PI / 2); horse(-37, 15, Math.PI / 2); horse(-37, 19, Math.PI / 2); gate(-37.6, 7.5, 2.6, 27);
    car('coupe', 1052, -1.6, .1, { paint: 0x4a5a78 }); horse(1049, 3.4, Math.PI / 2); horse(1049, -5.4, Math.PI / 2); gate(1051, -.5, 2.8, 13);
    /* the roadblock on the hill road */
    { const s = sx(1300, 1196), p = H.at(s), at2 = (o, f) => { const q = H.at(s + f, o); return [q.x, q.z]; }; const [a, c] = [at2(2.3, 0), at2(-2.5, 1.5)]; car('marshal', a[0], a[1], p.yaw + 1.35, { light: 0 }); car('truck', c[0], c[1], p.yaw + 1.7, { paint: 0x7a5434 }); [7, -7.4].forEach(o => { const q = at2(o, -1); horse(q[0], q[1], p.yaw); }); gate(p.x, p.z, 19, 3.2, p.yaw); this.block = { s, p, men: [[4.4, 4], [.2, 4.6], [-5, 4.4]].map(([o, f]) => at2(o, f)) };
      const S = Signs.text('FARM LANE', { w: 240, h: 50, bg: PAL.white, fg: PAL.ink, wt: 700 }), q = H.at(fork - 9, -7.4), g = World.ground(q.x, q.z).y; b.box(q.x, g, q.z, .12, 1.8, .12, 0x6a4c2e); b.at(q.x, g, q.z, q.yaw + Math.PI); b.box(0, 1.45, .0, 1.7, .4, .05, PAL.white); sg.add(S, 0, 1.65, .05, 1.6, .34, 0, frame(b)); b.end(); }
    this.props.add(b.mesh(), sg.mesh());

    /* loft bales that come down behind you */
    this.bales = []; { const g = new Batch(); g.box(0, -.5, 0, 1.5, 1, 2.2, 0xe2bd68); [-.6, .6].forEach(z => g.box(0, -.52, z, 1.54, 1.04, .08, 0xb98a44)); const geo = g.geometry(), B = World.barn, c = Math.cos(B.yaw), s = Math.sin(B.yaw); for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(geo, MAT.vc); m.castShadow = true; w.add(m); const u = -2.7 + (i % 4) * 1.8, v = 7.4 + Math.floor(i / 8) * 2.3, q = { m, x: B.x + u * c + v * s, z: B.z - u * s + v * c, y0: B.y + 6 + (i % 3) * .4, y1: B.y + .5 + Math.floor((i % 8) / 4) * 1.02 + (i % 2) * .05, ry: B.yaw + (i % 3 - 1) * .24, d: (i % 5) * .07 }; this.bales.push(q); } const x = B.x + 8.4 * s, z = B.z + 8.4 * c; this.baleWall = World.wall(x, z, 7.4, 4.4, B.yaw, 'hay'); this.gates.push(this.baleWall); }

    /* wagon, cattle, nails */
    this.wagon = hayWagon(); w.add(this.wagon.root); this.wagonBox = { hx: 1.35, hz: 4.6, c: 1, s: 0, x: 0, z: 0, kind: 'hay' };
    const r = rng(5); this.cows = Array.from({ length: 8 }, (_, i) => { const m = new THREE.Mesh(cowGeo(r), MAT.vc); m.castShadow = true; w.add(m); return { m, x: 0, z: 0, r: .85, kind: 'cow' }; });
    const ng = new Batch(); for (let i = 0; i < 34; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 2.3; ng.bar(Math.cos(a) * d, .02, Math.sin(a) * d, Math.cos(a) * d + (r() - .5) * .3, .12, Math.sin(a) * d + (r() - .5) * .3, .022, i % 3 ? 0x59636a : PAL.chrome, 4); } const geo = ng.geometry(); this.nailM = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(geo, MAT.vc); m.visible = false; w.add(m); return m; });
    this.men = this.block.men.map((q, i) => { const p = Cast.person('block' + i, i === 1 ? LOOKS.marshal : townLook(rng(60 + i)), ['gun']); return p; });
    this.spark = new Puffs(24, 0xfff0b8); Game.air.add(this.spark.mesh);
    const f = (id, k, seed, over) => new Hunter(id, k, [townLook(rng(seed)), townLook(rng(seed + 1))], over); this.pack = [new Hunter('law', 'marshal', [LOOKS.marshal, townLook(rng(3))]), f('p1', 'modelA', 21, { paint: 0x59606a }), f('p2', 'coupe', 31, { paint: 0x2f5f68 }), f('p3', 'marshal', 41, { paint: 0x4a3a2c, light: 0, trim: PAL.cream }), f('p4', 'modelA', 51, { paint: 0x8a7a55 })];
    /* a farmer coming the other way */
    { const q = []; for (let s = sx(1255, 690); s > 340; s -= 14) { const p = H.at(s, 1.7); q.push([p.x, p.z]); } this.onRoad = new Road('on', 'x', 2, q, { curve: 1 }); this.farmer = { car: null }; }
    this.idle(); this.ready = true;
  },
  /* put the chase furniture away */
  idle() { this.gates.forEach(g => { g.off = true; }); this.props.visible = false; this.train.root.visible = false; this.wagon.root.visible = false; this.cows.forEach(c => { c.m.visible = false; }); this.nailM.forEach(m => { m.visible = false; }); this.bales.forEach(q => { q.m.visible = true; q.m.position.set(q.x, q.y0, q.z); q.m.rotation.set(0, q.ry, 0); }); World.dyn = null; this.pack.forEach(h => h.off()); Others.hide(); this.spark.clear(); },

  /* ================= starting, from any checkpoint ================= */
  enter(carry, cp = 0) {
    this.carry = carry; this.ease = carry.ease; this.pace = 34 - this.ease * .8; Cast.hide(); World.restorePosts(); World.shadowSpan(75); this.idle(); this.gates.forEach(g => { g.off = g === this.baleWall; }); this.props.visible = true; Puff.clear();
    const car = this.car = Cast.car('gang', 'olds', [LOOKS.bonnie, LOOKS.clyde, LOOKS.henry], { vmax: 33.5, acc: 8.8 }), R = this.route; car.onHit = (v, o, x, z) => this.bump(v, o, x, z); car.onLand = k => { Sound.thud(k); Rig.shake = Math.max(Rig.shake, k * .6); carry.bestJump = Math.max(carry.bestJump, k); if (k > .75) this.hurt(3 * k); }; car.onCurb = k => Sound.curb(k);
    this.max = carry.tank ? 135 : 100; const S0 = [0, this.sCross + 34, this.sBridge + 40, this.sBarn + 34][cp], p = R.at(S0); if (cp) car.place(p.x, p.z, p.yaw, 15); else car.place(BANK_SPOT.x, BANK_SPOT.z + .6, .12, 0); Rig.snap(car);
    this.cond = cp ? Math.max(this.cpCond || 0, this.max * .62) : this.max; this.nails = cp ? Math.max(this.cpNails || 0, 2) : 3; this.cp = cp; this.s = S0; this.hint = cp ? p.i : 0; this.t = 0; this.lostT = 0; this.box = 0; this.patches = []; this.nailI = 0; this.said = {}; this.ctl = { steer: 0, gas: 0, brake: 0, hand: 0 }; this.hitCool = 0; this.over = false; this.fresh = 0; this.quiet = false; this.nailCool = 0; this.ringT = 0; this.crossed = cp > 0; this.smoke = 0; this.rolling = cp > 0; this.still = 0; this.glance = this.crowd = 0; this.watch(false); this.beat = this.hop = this.byFord = 0; this.beatX = CROSS_X;
    /* the head start you earned */
    const lead = clamp(9.5 - carry.heat * .068, 2.6, 9) + (carry.exchange ? 4 : 0) + this.ease * .9; this.lead = lead;
    if (cp) { const L = []; for (let s = Math.max(0, S0 - 220); s <= S0; s += 3) { const q = R.at(s); L.push({ x: q.x, z: q.z }); } Trail.reset(L); if (cp < 3) this.pack.slice(cp === 1 ? 2 : 0, cp === 1 ? 4 : 2).forEach((h, i) => { const q = Trail.at(Trail.len - 95 - i * 16, {}); h.start(q.x, q.z, q.yaw, 14, Trail.len - 95 - i * 16, .4); }); }
    else { Trail.reset([{ x: 4.4, z: -137.5 }, { x: 1, z: -133 }, { x: -3.5, z: -129 }, { x: BANK_SPOT.x, z: BANK_SPOT.z + .6 }]); this.pack[0].start(6.9, -134.6, 2.32, 0, 0, lead); this.pack[1].start(3.2, -152, 0, 0, 0, lead + 1.4); }
    /* the train */
    const T = this.train; T.root.visible = true; T.x = cp ? 1500 : 170; T.v = cp ? 24 : 17; T.block = false; T.lock = cp > 0; T.won = null; T.blew = 0; this.placeTrain(0);
    /* road furniture */
    const H = this.H; this.wag = { s: H.near(1322, 600).s, on: cp < 2 }; this.wagon.root.visible = cp < 2; this.herd = { on: cp < 2, go: false, s: H.near(1090, 745).s }; this.setHerd(); World.dyn = cp < 2 ? [this.wagonBox, ...this.cows] : []; this.moveWagon(0);
    this.men.forEach((m, i) => { const q = this.block.men[i]; Cast.put(m, q[0], q[1], this.block.p.yaw + Math.PI); m.root.visible = true; }); this.farmer.on = false; this.bale = cp > 2 ? 9 : 0; if (cp > 2) { this.baleWall.off = false; this.dropBales(9); }
    const f = this.ford = Cast.car('fordEmpty', 'ford', [], { paint: 0xb9a57c }), fp = H.at(H.stop - 8, -4.5); f.place(fp.x, fp.z, fp.yaw + .1); const g = Cast.car('ford', 'ford', [LOOKS.bonnie, LOOKS.clyde, LOOKS.henry], { paint: 0xb9a57c, vmax: 20, acc: 4 }); g.place(fp.x, fp.z, fp.yaw + .1); g.root.visible = false;
    const m = H.at(H.stop - 17, .4); this.goal = Markers.make(m.x, m.z, 5, 0xb4371f); this.laneMark = Markers.make(World.byId.lane.at(12).x, World.byId.lane.at(12).z, 2.4); this.laneMark.on = cp === 2;
    if (!cp) { Street.reset(); Traffic.hide(); } this.scatter = !cp;
    UI.reset(); UI.mode('drive'); UI.show('dial', true); UI.show('map', true); Sound.music('chase');
    if (cp === 0) { UI.say('Clyde', 'South, then left at the highway!'); } else if (cp === 1) UI.say('Henry', 'More of them behind.'); else if (cp === 2) UI.say('Clyde', 'They will have the main road blocked. Watch for a lane.'); else UI.say('Henry', "There's your timber.");
    this.once('cp' + cp, () => {});
  },
  leave() { this.watch(false); Sound.drive(null, false); Sound.train(999, 10, false); World.dyn = null; Markers.clear(); },
  once(k, fn) { if (!this.said[k]) { this.said[k] = 1; fn(); } },
  check(n) { if (n <= this.cp) return; this.cp = n; this.carry.ease = this.ease = this.ease >> 1; this.cpCond = this.cond; this.cpNails = this.nails; Game.cp = n; },

  /* ================= damage ================= */
  hurt(n) { if (this.over) return; n *= 1 - this.ease * .13; this.cond -= n; Hurt.k = clamp(n / 16, .1, .7); if (this.cond <= 0) { this.cond = 0; this.end('The Oldsmobile quit', 'Steam from the radiator, a rod through the block, and the posse rolling up behind.'); } },
  end(a, b) { if (this.over) return; this.over = true; this.carry.retries++; this.leave(); Game.fail(a, b); },
  bump(v, o, x, z) {
    if (o.kind === 'post') { this.hurt(.5); Sound.wood(); Rig.shake = Math.max(Rig.shake, .25); return; }
    if (o.kind === 'cow') { Sound.moo(); Sound.thud(1); this.hurt(Math.min(9, 3 + v * .3)); this.once('cowhit', () => UI.now('Henry', 'The cow is fine. The radiator ain\'t.')); this.car.vx *= .55; this.car.vz *= .55; return; }
    if (o.kind === 'hay') { Sound.thud(1); Debris.burst(x, this.car.y + 1, z, this.car.vx * .3, this.car.vz * .3, 14, 0xe2bd68, .8); this.hurt(Math.min(9, 2 + v * .35)); Rig.shake = .5; return; }
    Sound.hit(v / 18); Rig.shake = Math.min(1, .3 + v / 16); Debris.burst(x, this.car.y + .6, z, this.car.vx * .2, this.car.vz * .2, Math.min(9, 2 + v / 3 | 0), o.kind === 'tree' ? 0x6a4c34 : 0x7c1f25, .7); this.hurt(o.kind === 'rail' || o.kind === 'wall' ? Math.min(11, 1 + v * .55) : Math.min(15, 1.5 + v * .72)); /* no single knock ends the run */
  },
  shotAt(h, d) {
    const k = h.car, c = this.car, s = Math.sin(k.yaw), q = Math.cos(k.yaw); Sound.shot(d + 25); Puff.emit(k.x + s * 1.2 - q * .95, k.y + 1.35, k.z + q * 1.2 + s * .95, s * 3, .6, q * 3, .26, .4, 0xfff3cc);
    const p = clamp(.62 - d / 110 - Math.abs(c.vl) * .06 - Math.abs(c.yr) * .35, .06, .6); if (Math.random() < p) { this.hurt(2.4); Sound.ping(); this.spark.emit(c.x - Math.sin(c.yaw) * 2, c.y + .9, c.z - Math.cos(c.yaw) * 2, 0, 2, 0, .22, .25, 0xfff0b8); Motes.sparks(c.x - Math.sin(c.yaw) * 2, c.y + .9, c.z - Math.cos(c.yaw) * 2, c.vx, c.vz, 14); this.once('shot', () => UI.now('Bonnie', "That was the back glass. They're shooting at the car!")); }
  },
  /* a posse car is finished */
  lost(h, why) {
    this.carry.stopped++; if (why === 'nails') { this.carry.nailed = (this.carry.nailed || 0) + 1; Sound.flat(); UI.flash('Flat tire', this.active() ? `${this.active()} still coming` : 'Road is clear behind you'); this.once('n1', () => UI.now('Henry', "That's one that won't write home about it.")); }
    else if (why === 'train') { const n = this.pack.filter(q => q.state === 'out' && q.why === 'train').length; if (n === 1 && !this.pack.some(q => q.state === 'chase' && q.car.z > TRACK_Z)) UI.say('Clyde', "They're on the wrong side of a mile of boxcars."); }
    else if (why === 'bales') this.once('bl', () => UI.now('Clyde', "That's the barn shut.")); else if (why === 'lost') { h.steam = 5; this.once('boil', () => UI.now('Henry', "He's boiling over. That's the last of them.")); } else if (why === 'wreck') { Sound.hit(1); Debris.burst(h.car.x, h.car.y + 1, h.car.z, 0, 0, 10, 0x4a4a44, 1); UI.flash('One of them is in the ditch'); }
  },
  active() { return this.pack.filter(h => h.state === 'chase').length; },
  dropNails() {
    if (this.nailCool > 0) return; if (!this.nails) { UI.now('Henry', "That's all the nails."); this.nailCool = 1.5; return; } this.nails--; this.nailCool = .8; const c = this.car, x = c.x - Math.sin(c.yaw) * 3.4, z = c.z - Math.cos(c.yaw) * 3.4, m = this.nailM[this.nailI++ % 6]; m.visible = true; m.position.set(x, World.ground(x, z).y + .05, z); m.rotation.y = Math.random() * 6; this.patches.push({ x, z, t: 0 }); if (this.patches.length > 6) this.patches.shift(); Sound.chips(); this.once('nail', () => UI.now('Henry', 'Roofing nails, two pounds of them!'));
  },

  /* ================= train ================= */
  placeTrain(dt) {
    const T = this.train; T.x += T.v * dt; T.step(T.v * dt); T.root.position.set(T.x, TRACK_Y, TRACK_Z); T.tail = T.x - T.len; T.block = T.x > CROSS_X - 9 && T.tail < CROSS_X + 7;
    if (!T.root.visible) return; if (Math.hypot(T.x - Rig.cam.position.x, TRACK_Z - Rig.cam.position.z) < 300) Motes.train(T, dt); this.smoke += dt * (8 + T.v * .35) * (T.hard ? 1.7 : 1); while (this.smoke > 1) { this.smoke--; if (Math.hypot(T.x - this.car.x, TRACK_Z - this.car.z) < 420) Puff.emit(T.x - 2.1 + (Math.random() - .5) * .4, TRACK_Y + 4.3, TRACK_Z, T.v * .42 + Math.random(), 4.4 + Math.random() * 2, -1 + Math.random() * .8, .8 + Math.random() * .9, 1.5 + Math.random() * 1.1, Math.random() < .3 ? 0x8a8d84 : T.hard ? 0x3f4744 : 0x626a66); }
  },
  runTrain(dt) {
    const T = this.train, c = this.car; if (!T.root.visible) return;
    if (!T.lock) {
      let want; if (c.z < -8 || c.x < 16) want = clamp((306 - T.x) / Math.max(1.5, (Math.max(0, -6 - c.z)) / 19 + .8), 6, 32); /* rolls past the end of the street */
      else if (c.x < 780) { /* runs along beside the highway, and does not care to be passed */
        let i = 0; while (i < RACE.length - 2 && c.x > RACE[i + 1][0]) i++; const [x0, r0] = RACE[i], [x1, r1] = RACE[i + 1], k = (r1 - r0) / (x1 - x0), par = lerp(clamp(c.vf, 14, 34), 30, .5);
        want = clamp(par * (1 + k) + .35 * (r0 + k * (c.x - x0) + c.x - T.x), 12 - this.ease, 30); if (T.x > 850) T.lock = true;
      } else { const eff = lerp(clamp(c.vf, 14, 34), 30, .4), tp = Math.max(0, CROSS_X - 6 - c.x) / eff + 3.1, margin = (this.carry.depot ? 3.6 : 2.3) + this.ease * .7; want = clamp((CROSS_X - T.x) / (tp + margin), 17 - this.ease, 29); if (T.x > 835) T.lock = true; }
      T.v += clamp(want - T.v, -3.4 * dt, 3.4 * dt);
    } else if (!this.crossed && T.x > CROSS_X + 6) T.v = Math.min(28, T.v + 2.5 * dt); /* if you wait for it, it does not dawdle */
    T.hard = !this.crossed && c.x > 560 && c.x < CROSS_X;
    this.placeTrain(dt); if (T.tail > 1700 && !this.crossed) T.root.visible = false; if (T.tail > 2300) T.root.visible = false;
    const d = Math.hypot(Math.max(0, T.tail - c.x, c.x - T.x), TRACK_Z - c.z); Sound.train(d, T.v, true); if (T.x > 560 && !T.blew) { T.blew = 1; Sound.whistle(clamp(1 - d / 500, .25, 1)); } if (T.x > 850 && T.blew === 1) { T.blew = 2; Sound.whistle(1); }
    /* into the side of it: thrown back, with a long scrape */
    if (Math.abs(c.z - TRACK_Z) < 3 && c.x < T.x - 7 && c.x > T.tail - 1) { const k = c.z < TRACK_Z ? -1 : 1; c.z = TRACK_Z + 3.05 * k; c.vz = k * Math.max(4, Math.abs(c.vz) * .5); c.vx = lerp(c.vx, T.v, .35); c.spin -= k * .5; if (this.hitCool <= 0) { this.hitCool = .7; Sound.hit(.8); Rig.shake = .8; Debris.burst(c.x, c.y + 1, TRACK_Z + 1.6 * k, T.v * .5, k * 3, 9, 0x7c1f25, .9); this.hurt(11); this.once('side', () => UI.now('Clyde', "Not into the side of it!")); } }
    /* metal beats sheet metal */
    if (Math.abs(c.z - TRACK_Z) < 2.9 && c.x < T.x + 1.6 && c.x > T.tail - 1.2) { Sound.hit(1); Rig.shake = 1; Debris.burst(c.x, c.y + 1, c.z, T.v * .6, 0, 18, 0x7c1f25, 1.3); return this.end('The freight won', 'It weighs two thousand tons and it has the right of way. Beat it to the crossing, or let it pass.'); }
    /* over the bare rails in front of it, short of the crossing: nobody says you can, but you can */
    if (!this.hop && !this.crossed && c.z > TRACK_Z + 3.2 && c.x > 420 && c.x < CROSS_X - 30 && T.x < c.x) {
      const m = this.hop = Math.max(.1, (c.x - 2.4 - T.x) / T.v); this.beatX = c.x; UI.hush(); Game.photo(); Sound.whistle(1); this.beat = Game.calm || m > 4.4 ? 0 : 1;
      this.tell = () => { UI.flash('Over the bare rails', `${m.toFixed(1)} seconds to spare`); UI.say('Clyde', "There's a crossing for that!"); UI.say('Bonnie', 'It was busy.'); }; if (!this.beat) this.tell();
    }
    /* over the crossing */
    if (!this.crossed && c.z > TRACK_Z + 3.2 && Math.abs(c.x - CROSS_X) < 30) {
      this.crossed = true; const m = Math.max(.1, (Math.max(CROSS_X - 4, c.x - 1.6) - T.x) / T.v); this.carry.train = this.hop || (T.tail > CROSS_X ? -1 : m); this.carry.bare = this.hop > 0; this.check(1); Game.save();
      if (this.hop) { if (this.active()) UI.say('Henry', 'And here they come after us.'); } else if (T.x < CROSS_X && m < 14) { Game.photo(); Sound.whistle(1); this.beat = Game.calm || m > 4.4 ? 0 : 1; this.tell = () => { UI.flash(m < 1 ? 'By a coat of paint' : 'You beat the freight', `${m.toFixed(1)} seconds to spare`); UI.say('Bonnie', 'How close was that?'); UI.say('Clyde', 'Drive.'); if (this.pack.some(h => h.state === 'chase' && h.car.z > TRACK_Z)) UI.say('Henry', 'One of them made it over with us!'); }; if (!this.beat) this.tell(); } else UI.say('Henry', 'And here they come after us.');
    }
    /* one look back as the engine shuts the road; the car keeps to the lane by itself */
    if (this.beat === 1 && T.x > this.beatX - 15) { this.beat = 2; this.beatT = 1; Game.slow(2, .5); this.watch(true); } else if (this.beat === 2 && (this.beatT -= dt) <= 0) { this.watch(false); this.tell(); }
  },

  watch(on) { if (!on && this.beat !== 2) return; if (!on) { this.beat = 0; Game.slow(0, 1); } Rig.first = true; document.body.classList.toggle('beat', on); if (on) UI.hush(); },

  /* ================= road furniture ================= */
  moveWagon(dt) { const W = this.wag; if (!W.on) return; const near = Math.abs(this.s - this.route.near(this.wagonBox.x, this.wagonBox.z).s) < 500; if (near || !dt) W.s += 2.6 * dt; const p = this.H.at(W.s, -1.9), g = this.wagon.root, y = World.ground(p.x, p.z).y, a = this.H.at(W.s + 3), b = this.H.at(W.s - 3); g.position.set(p.x, y, p.z); g.rotation.order = 'YXZ'; g.rotation.set(-Math.atan2(a.y - b.y, 6), p.yaw, 0); Object.assign(this.wagonBox, { x: p.x, z: p.z, c: Math.cos(p.yaw), s: Math.sin(p.yaw) }); },
  setHerd() { const H = this.H, h = this.herd; this.cows.forEach((c, i) => { c.off = !h.on; c.m.visible = h.on; if (!h.on) return; const p = H.at(h.s - 9 + (i % 4) * 6 + (i > 3 ? 3 : 0), 11 - (i > 3 ? 5.4 : 0) - (i % 2) * 3); c.x = p.x; c.z = p.z; c.u = 11; c.yaw = p.yaw - Math.PI / 2 + (Math.random() - .5) * .5; c.v = .55 + Math.random() * .25; c.scare = 0; c.ph = Math.random() * 6; }); this.moveCows(0); },
  moveCows(dt) {
    if (!this.herd.on) return; const c = this.car, d0 = Math.hypot(c.x - this.cows[0].x, c.z - this.cows[0].z); if (d0 < 210) this.herd.go = true;
    this.cows.forEach(k => { const dx = k.x - c.x, dz = k.z - c.z, d = Math.hypot(dx, dz); if (this.horned > 0 && d < 60) k.scare = Math.max(k.scare, 2.4); if (d < 8 && c.speed > 3 && k.scare < .4) k.scare = 1; let v = this.herd.go ? k.v : 0; if (k.scare > 0) { k.scare -= dt; v = 5.4; /* step off the road, whichever side is closer */ const n = this.H.near(k.x, k.z, this.H.at(this.herd.s).i), q = this.H.at(n.s), side = n.off < 0 ? -1 : 1, w = Math.atan2(q.dz * side, -q.dx * side); k.yaw += wrapA(w - k.yaw) * (1 - Math.exp(-7 * dt)); if (Math.abs(n.off) > 12) v = 0; } k.x += Math.sin(k.yaw) * v * dt; k.z += Math.cos(k.yaw) * v * dt; k.ph += dt * (v * 3 + .4); k.m.position.set(k.x, World.ground(k.x, k.z).y + Math.abs(Math.sin(k.ph)) * (v > 2 ? .14 : .03), k.z); k.m.rotation.set(0, k.yaw, Math.sin(k.ph) * (v > 2 ? .07 : .02)); });
  },
  dropBales(t) { this.bales.forEach(q => { const k = clamp((t - q.d) / .75, 0, 1), y = lerp(q.y0, q.y1, k * k); q.m.position.y = y + (k >= 1 ? Math.max(0, Math.sin(clamp((t - q.d - .75) * 9, 0, Math.PI))) * .16 : 0); q.m.rotation.x = Math.sin(k * 3 + q.d * 20) * .3 * (1 - k); }); },

  /* ================= every frame ================= */
  step(dt) {
    if (this.over) return; const car = this.car, c = Input.drive(this.ctl), R = this.route;
    /* nobody is after you until you pull out, or sit there too long */
    if (!this.rolling && (c.gas || c.brake || car.speed > .6 || (this.still += dt) > 4)) this.rolling = true; const roll = this.rolling ? dt : 0; this.t += roll; this.carry.chaseSecs += roll; this.hitCool -= dt; this.nailCool -= dt; this.horned = Math.max(0, (this.horned || 0) - dt);
    if (this.beat === 2) { const p = R.at(this.s + 8 + car.speed * .6); c.steer = this.hop && !this.crossed ? 0 : clamp(wrapA(Math.atan2(p.x - car.x, p.z - car.z) - car.yaw) * 2.4, -1, 1); c.hand = c.brake = 0; c.gas = Math.max(c.gas, .7); }
    car.weak = this.cond < this.max * .25 ? .72 : 1; car.step(dt, c); if (this.over) return; Trail.push(car.x, car.z);
    const n = R.near(car.x, car.z, this.hint, 24); if (n.d < 34) { this.hint = n.i; this.s = n.s; this.lostT = 0; } else { this.lostT += dt; const g = R.near(car.x, car.z); if (g.d < 30) { this.hint = g.i; this.s = g.s; } }
    const s = this.s;
    if (Input.hit('nails')) this.dropNails();
    if (Input.hit('horn')) { Sound.horn(); this.horned = .6; }
    if (Roam.sunk(car, dt)) Input.hits.reset = 1;
    if (Input.hit('reset')) { /* back in her own lane, clear of the other cars and on the same side of the rails */
      const near = (o, p, m) => Math.hypot(o.x - p.x, o.z - p.z) < m;
      const p = World.berth(R, s, 0, p => Math.abs(p.z - TRACK_Z) > 6 && p.z < TRACK_Z === car.z < TRACK_Z && !Others.list.some(t => t.c.root.visible && near(t.c, p, 10)) && !this.pack.some(h => h.state === 'chase' && near(h.car, p, 7))); car.place(p.x, p.z, p.yaw, 3); Rig.snap(car); this.hurt(5);
    }

    /* the posse */
    let gap = 999, close = 0, order = this.pack.filter(h => h.state === 'chase').sort((a, b) => Trail.len - a.s - (Trail.len - b.s)); this.pack.forEach(h => { h.step(h.wait > 0 ? roll : dt, car, order[0] === h ? 1 : 0); if (this.over || h.state === 'off' || h.wait > 0) return; carsTouch(car, h.car, rv => this.ram(h, rv)); if (h.state !== 'chase') return; const d = Math.hypot(h.car.x - car.x, h.car.z - car.z); gap = Math.min(gap, d); if (d < 7.5) close++; if (!h.car.flat) for (const p of this.patches) if (Math.hypot(h.car.x - p.x, h.car.z - p.z) < 2.7) { h.car.flat = 1; h.car.spin += (Math.random() < .5 ? -1 : 1) * 1.6; h.out('nails'); break; } if (this.bale > .5 && h.state === 'chase' && Math.hypot(h.car.x - this.baleWall.x, h.car.z - this.baleWall.z) < 9) h.out('bales'); if (this.quiet) { this.carry.stopped--; h.out('lost'); } }); if (this.over) return;
    for (let i = 0; i < this.pack.length; i++) for (let j = i + 1; j < this.pack.length; j++) { const a = this.pack[i], b = this.pack[j]; if (a.state !== 'off' && b.state !== 'off' && !(a.wait > 0) && !(b.wait > 0)) carsTouch(a.car, b.car); }
    this.gap = gap; if (car.speed < 2.6 && close) { this.box += dt * Math.min(close, 2) * .6; if (this.box > 2.6) return this.end('Boxed in', 'They had a car across your bumper and three rifles on the door.'); } else this.box = Math.max(0, this.box - dt * 2);

    /* the rest of the traffic */
    if (this.cp === 0 && !Others.live && !this.crossed && car.z > -36) Others.start(car);
    if (Others.live) {
      Others.step(dt, car, this.horned > 0, (t, rv) => { if (this.hitCool > 0 || rv < 1.5) return; this.hitCool = .8; t.hit = true; Sound.hit(rv / 16); Rig.shake = Math.min(1, .4 + rv / 30); Debris.burst((t.c.x + car.x) / 2, car.y + .7, (t.c.z + car.z) / 2, car.vx * .4, car.vz * .4, 7, 0x7c1f25, .8); this.hurt(Math.min(16, 3 + rv * .5)); this.once('bystander', () => UI.now('Bonnie', 'Sorry! Sorry!')); });
      this.pack.forEach(h => { if (h.state === 'chase' && !(h.wait > 0)) Others.list.forEach(t => { if (t.c.root.visible) carsTouch(h.car, t.c, rv => { if (rv > 6) { t.hit = true; if (!h.wary) h.out('wreck'); } }); }); });
      if (car.z > 150) Others.hide();
    }

    this.runTrain(dt); if (this.over) return; this.moveWagon(dt); this.moveCows(dt);
    if (this.scatter && car.x < 260) Street.step(dt, car);
    this.men.forEach(m => { if (m.root.visible = Math.hypot(m.x - car.x, m.z - car.z) < 260) { m.yaw += wrapA(Math.atan2(car.x - m.x, car.z - m.z) - m.yaw) * (1 - Math.exp(-4 * dt)); m.root.rotation.y = m.yaw; m.pose('aim', dt, 0); } });
    const F = this.farmer; if (F.on) { F.d.want = 10.5; F.d.step(dt); carsTouch(car, F.car, rv => { if (this.hitCool <= 0) { this.hitCool = .8; Sound.hit(rv / 16); Rig.shake = .7; this.hurt(Math.min(24, 4 + rv * .8)); } }); if (F.d.s > this.onRoad.len - 20) { F.on = false; F.car.root.visible = false; } }
    if (this.bale > 0 && this.bale < 4) { this.bale += dt; this.dropBales(this.bale); if (this.bale > .45) this.baleWall.off = false; }

    this.story(s, dt); if (this.over) return; this.hud(dt, s, gap);
    car.dust(dt, Puff); if (this.t < 40 && Game.carry.take > 0 && car.speed > 9 && Math.random() < dt * 1.1) Motes.bills(car.x - Math.cos(car.yaw) * .9, car.y + 1.3, car.z + Math.sin(car.yaw) * .9, car.vx * .7, car.vz * .7, 1 + Math.random() * 2.5 | 0); /* not every bag was shut */ this.pack.forEach(h => { if (h.state === 'off') return; h.car.dust(dt, Puff, .7); if (h.steam > 0) { h.steam -= dt; if (Math.random() < dt * 16) Puff.emit(h.car.x + Math.sin(h.car.yaw) * 1.7, h.car.y + 1.2, h.car.z + Math.cos(h.car.yaw) * 1.7, h.car.vx * .4, 2.4, h.car.vz * .4, .5 + Math.random() * .5, 1.1, 0xf4f6ee); } }); this.spark.step(dt);
    if (this.cond < this.max * .35) { this.steam = (this.steam || 0) + dt * 9; while (this.steam > 1) { this.steam--; Puff.emit(car.x + Math.sin(car.yaw) * 1.7, car.y + 1.1, car.z + Math.cos(car.yaw) * 1.7, car.vx * .6, 1.8, car.vz * .6, .3 + Math.random() * .3, .7, 0xeef0e6); } }
    /* a look across at the engine as you draw level */
    const T = this.train, by = T.x - car.x, look = !this.crossed && !Game.calm && car.x > 200 && Math.abs(car.z) < 9 ? smooth(78, 34, by) * smooth(-24, -4, by) * -.34 : 0; this.glance = damp(this.glance, look, 2.4, dt);
    /* somebody on the bumper: rise and drop back far enough to have both cars in the picture */
    const tail = this.pack.some(h => { if (h.state !== 'chase' || h.wait > 0) return false; const dx = h.car.x - car.x, dz = h.car.z - car.z, f = dx * Math.sin(car.yaw) + dz * Math.cos(car.yaw); return f < 1 && f > -17 && Math.abs(dx * Math.cos(car.yaw) - dz * Math.sin(car.yaw)) < 5; }); this.crowd = damp(this.crowd, tail ? 1 : 0, tail ? 2.2 : 1.1, dt);
    if (this.beat === 2) Rig.follow(car, dt, { turn: Math.PI, k: 99, dist: Rig.cam.aspect < 1 ? 8 : 12.5, h: 1.7, fov: 34 }); else Rig.follow(car, dt, { dist: 7.4 + this.crowd * 3.4, h: 2.75 + this.crowd * 1.75, turn: Input.held.back ? Math.PI : this.glance, k: Input.held.back ? 30 : 5.2, still: Game.calm }); Sound.drive(car);
  },
  ram(h, rv) { if (rv < 1.1 || this.hitCool > 0) return; this.hitCool = .75; const front = Math.cos(wrapA(Math.atan2(h.car.x - this.car.x, h.car.z - this.car.z) - this.car.yaw)); Sound.hit(rv / 9 + .2); Rig.shake = Math.min(1, .4 + rv / 12); Debris.burst((h.car.x + this.car.x) / 2, this.car.y + .7, (h.car.z + this.car.z) / 2, this.car.vx * .6, this.car.vz * .6, 5, 0x7c1f25, .7); this.hurt(front > .4 ? 2 : Math.min(18, 4 + rv * .9)); this.once('ram', () => UI.now('Bonnie', "He's in the back seat with Henry!")); if (h.lunge > 0) h.lunge = -4; },

  story(s, dt) {
    const c = this.car, T = this.train, H = this.H;
    const hs = s > this.sCross ? H.near(c.x, c.z).s : 0, fresh = (a, b, x, z, tx, tz) => { /* new cars pull out of a side road */ let k = 0; this.pack.forEach(h => { if (this.active() < 3 && k < a && (h.state === 'off' || (h.state === 'out' && Math.hypot(h.car.x - c.x, h.car.z - c.z) > 120))) { h.car.flat = 0; h.cut = 0; const d = Math.hypot(tx - x, tz - z), o = k * 9; h.start(x - (tx - x) / d * o, z - (tz - z) / d * o, Math.atan2(tx - x, tz - z), 9, Trail.len - 8, k * .7); k++; } }); return k; };
    if (this.cp === 0 && !this.crossed) {
      if (this.t > this.lead - .2) this.once('coming', () => UI.now('Henry', 'Here comes the law.'));
      if (c.z > -84) this.once('freight', () => UI.say('Clyde', 'See that freight? Half a mile on, we cross in front of it.'));
      if (c.x > 60 && c.z < 20) this.once('hwy', () => { UI.say('Bonnie', 'How fast does a freight go?'); UI.say('Clyde', 'Slower than you.'); });
      const slow = Others.live && Others.list[0].c, by = T.x - c.x; if (slow && c.x > 90 && slow.x - c.x < 105 && slow.x > c.x) this.once('slow', () => UI.now('Clyde', 'Slow truck. Go around him, or give him the horn!'));
      if (c.x > 200 && by < T.riders + 20 && by > 60) this.once('riders', () => { UI.say('Henry', 'Two fellas in that boxcar are waving.'); UI.say('Bonnie', 'Then wave back.'); });
      if (c.x > 520 && c.x < 680 && !this.active() && this.t > this.lead + 4) this.once('spare', () => { if (fresh(1, 0, 430, -46, 432, -6)) UI.say('Henry', 'Another one, out of that side road!'); });
      if (c.x > 420 && by < 34) this.once('level', () => { UI.now('Henry', "He sees us. He's opening her up!"); Sound.whistle(.8); });
      if (c.x > 770 && !this.hop) this.once('board', () => UI.now('Clyde', 'Next right! Brake, then turn!', 2.6)); if (!this.hop && T.x > CROSS_X - 60 && c.x < CROSS_X - 90) this.once('late', () => UI.now('Henry', "We ain't going to make it. Let it by!"));
    }
    if (this.crossed) {
      if (hs > 420 && hs < 700) this.once('fresh1', () => { if (fresh(2, 0, 1222, 278, 1168, 322)) UI.now('Henry', 'More of them, off that farm road!'); });
      if (hs > this.wag.s - 190 && hs < this.wag.s) this.once('wag', () => { UI.now('Clyde', 'Hay wagon. Go around him.'); });
      if (hs > 430) this.once('farm', () => { const F = this.farmer, p = this.onRoad.at(6); F.car = Cast.car('onc', 'truck', [LOOKS.farmer], { vmax: 13, acc: 4 }); F.car.place(p.x, p.z, p.yaw, 9); F.d = new Driver(F.car, this.onRoad); F.on = true; });
      if (hs > this.herd.s - 190 && hs < this.herd.s) this.once('cows', () => { UI.now('Bonnie', 'Cows. Cows!'); UI.say('Clyde', 'Horn! Hit the horn!'); });
      if (s > this.sBridge - 120) this.once('br', () => UI.now('Henry', 'Narrow bridge.'));
      if (s > this.sBridge + 30) this.check(2);
      if (s > this.sBridge + 55 && s < this.sFork) this.once('fresh2', () => { if (this.active() < 2) { const q = Trail.at(Trail.len - 150, {}); const h = this.pack.find(h => h.state === 'off'); if (h) { h.car.flat = 0; h.cut = 0; h.start(q.x, q.z, q.yaw, 22, Trail.len - 150); } } });
      if (s > this.sFork - 175) this.once('fork', () => { this.laneMark.on = true; UI.now('Clyde', "They've blocked the road. Farm lane, on the right. Take it!", 3.4); }); if (s > this.sFork + 25) this.laneMark.on = false;
      if (hs > this.hFork + 60 && hs < this.block.s && this.route.near(c.x, c.z).d > 22) this.once('miss', () => UI.now('Henry', 'That was the lane back there!'));
      if (s > this.sBarn - 95) this.once('barn', () => { UI.now('Bonnie', "That's a barn."); UI.say('Clyde', 'Both doors are open.'); });
      if (s > this.sBarn - 12 && s < this.sBarn + 20) this.once('cluck', () => { Sound.cluck(); for (let i = 0; i < 16; i++) Puff.emit(c.x + (Math.random() - .5) * 5, c.y + .6, c.z + (Math.random() - .5) * 5, (Math.random() - .5) * 6, 2 + Math.random() * 3, (Math.random() - .5) * 6, .16, .9, 0xffffff); });
      if (s > this.sBarn + 13.5 && !this.bale && this.route.near(c.x, c.z, this.hint).d < 9) { this.bale = .01; Sound.wood(); Sound.thud(1); UI.say('Henry', 'I pulled the loft rope.'); this.check(3); }
      if (s > this.sBarn + 80) this.once('timber', () => UI.say('Clyde', "Timber's two hills off. The Ford's at the end of the road."));
      if (s > this.sBarn + 175 && !this.quiet && this.ease < 3) this.once('round', () => { const p = this.route.at(s - 66, 38), q = this.route.at(s - 30); if (fresh(1, 0, p.x, p.z, q.x, q.z)) UI.now('Henry', 'One of them came around the barn!'); }); if (s > this.route.len - 430 && !this.quiet) { this.quiet = true; }
      if (s > this.route.len - 260) this.once('ease', () => UI.say('Clyde', 'Ease off. Pull up beside the Ford.'));
      const g = this.goal, d = Math.hypot(c.x - g.x, c.z - g.z); if (d < 26) this.byFord = 1; else if (this.byFord && d > 32) this.once('past', () => UI.now('Clyde', 'That was the Ford! Go back!')); if (d < 6.5 && c.speed < 1.6) { this.ringT += dt; g.done = this.ringT / .6; if (this.ringT > .6) { this.over = true; this.leave(); this.pack.forEach(h => h.off()); const o = this.car; Scenes.swap(o, () => Game.finish()); } }
    }
  },
  hud(dt, s, gap) {
    const c = this.car, T = this.train, L = this.route.len, us6 = !this.crossed && c.x > 30;
    const goal = this.byFord ? 'Pull up beside the Ford' : this.hop && !this.crossed ? 'Cut across to the hill road' : this.lostT > 2.5 ? 'Get back to the road' : !this.crossed ? (us6 ? (c.x > 800 ? 'Turn right, over the tracks' : 'Beat the freight to the crossing') : 'South on Division, then left on the highway') : s < this.sFork - 175 ? 'Shake the posse in the hills' : s < this.sBarn ? 'Take the farm lane, through the barn' : 'Reach the Ford in the timber';
    let eta = ''; if (us6 && this.carry.depot && T.x < CROSS_X) eta = `Freight at the crossing in ${Math.max(0, (CROSS_X - T.x) / T.v).toFixed(0)} s`; UI.goal(goal, eta ? [{ t: eta }] : []);
    UI.meter(1, 'Oldsmobile', this.cond / this.max, '', this.cond < this.max * .3 ? 'hot' : this.cond < this.max * .6 ? 'mid' : ''); const near = gap < 400; UI.meter(2, 'Posse', near ? 1 - clamp((gap - 6) / 150, 0, 1) : 0, near ? `${Math.max(1, Math.round(gap * 1.094))} yd` : 'Out of sight', gap < 26 ? 'hot' : gap < 70 ? 'mid' : ''); UI.count(`Nails: ${this.nails}`); UI.dial(c.speed * 2.237);
    Hurt.k = Math.max(0, Hurt.k - dt * 1.5);
    UI.prompt(this.box > .5 ? 'Boxed in! Break out' : Math.abs(c.z) > 30 && this.ringT > 0 ? 'Hold still' : null, this.box > .5 ? this.box / 2.6 : this.ringT / .6);
    const dots = this.pack.filter(q => q.state === 'chase' && !(q.wait > 0)).map(q => ({ x: q.car.x, z: q.car.z, c: '#b4371f', r: S5() * .9 })); if (s > this.sBarn) dots.push({ x: this.goal.x, z: this.goal.z, c: '#f4d98b', r: S5(), pin: 1 }); else if (this.crossed && s > this.sBridge) { const q = World.byId.lane.at(20); dots.push({ x: q.x, z: q.z, c: '#f4d98b', r: S5(), pin: 1 }); } else if (!this.crossed) dots.push({ x: CROSS_X, z: TRACK_Z, c: '#f4d98b', r: S5(), pin: 1 });
    UI.map({ x: c.x, z: c.z, yaw: c.yaw, span: 420, dots, train: T.root.visible ? [T.tail, T.x] : null });
  }
};
