'use strict';
/* Part 1: ride into Stuart, look it over, and leave the car where it can leave in a hurry. */

const BANK_SPOT = { x: -6.7, z: -128.6 };

/* people out on Division Street; also used when the town scatters in part 3 */
const Street = {
  list: [],
  build() {
    const r = rng(16), w = (path, v) => this.list.push(new Walker('w' + this.list.length, townLook(r), path, v));
    [[-11.4, -12, -46], [-11.2, -98, -52], [-11.6, -34, -96], [-11.3, -120, -168], [-11.7, -196, -140], [11.4, -10, -44], [11.2, -98, -40], [11.6, -56, -96], [11.3, -124, -176], [11.8, -198, -150]].forEach(([x, a, b], i) => w([[x, a, 2], [x, (a + b) / 2 + 5, i % 3 ? .1 : 5], [x, b, 3]], 1.05 + r() * .5));
    w([[26, -6.3, 5], [40, -6.4, 3], [16, -6.2, 1]]); w([[46, 9.6, 6], [57, 9.7, 5]], 1); w([[-30, -112 - 6.6, 1], [-88, -118.5, 3]]); w([[46, -118.2, 3], [66, -118.3, 4], [92, -118.2, 1]]);
    /* two who use the crosswalks and wait for a gap */
    [[-100.9, 0], [-119.2, 1]].forEach(([z, k]) => { w([[-10.9, z, 4 + k], [10.9, z, 5]], 1.7); const q = this.list[this.list.length - 1]; q.hold = car => { const p = q.p; return Math.abs(p.x) > 9.6 && Math.abs(car.x - p.x) < 24 && Math.abs(car.z - p.z) < 20 && car.speed > 1.5; }; });
  },
  reset() { if (!this.list.length) this.build(); this.list.forEach(w => { w.p.root.visible = true; w.reset(); }); },
  step(dt, car, fn) { this.list.forEach(w => w.step(dt, car, fn)); },
  /* keep passers-by out of a shot, until the next reset */
  clear(x, z, r) { this.list.forEach(w => { if (Math.hypot(w.p.x - x, w.p.z - z) < r) { w.away = true; w.p.root.visible = false; } }); }
};

/* Work faces at the filling station and the depot */
const PUMPMAN = { style: 'overalls', shirt: 0xf1e2b6, pants: 0x3f6a5c, skin: PAL.skin, hair: 0x4a2f1d, hat: 'cap', hatCol: PAL.barn };
const AGENT = { style: 'vest', coat: 0x2f3f4d, pants: 0x2f3f4d, tie: PAL.barn, skin: PAL.skin, hair: 0x8f8a80, hat: 'cap', hatCol: 0x2f3f4d, tache: 1, glasses: 1 };

/* ================= errands: somebody gets out and does the work =================
   Each one is a script. It rests at every yield and is handed the time step when it goes on. */
const Errand = {
  start(T, s) { this.t = 0; this.run = this[s.id](T, T.car); this.run.next(); },
  /* true once the work is done and everyone is back in the car */
  step(dt) { this.t += dt; return this.run.next(dt).done; },
  dropHose() { if (this.hose) { Game.world.remove(this.hose); this.hose.geometry.dispose(); this.hose.material.dispose(); this.hose = null; } },
  clear() { this.dropHose(); this.run = null; },

  *walk(p, x, z, v = 2.8) { let dt = yield; while (!Cast.go(p, x, z, v, dt)) dt = yield; },
  /* stay put, facing a spot, for a while */
  *work(p, sec, stance, x, z, fn) {
    for (let t = 0; t < sec;) { const dt = yield; t += dt; p.yaw += wrapA(Math.atan2(x - p.x, z - p.z) - p.yaw) * (1 - Math.exp(-9 * dt)); p.root.rotation.y = p.yaw; p.pose(stance, dt, 0); fn && fn(Math.min(1, t / sec)); }
  },
  /* Henry leaves by whichever side is nearer the job */
  out(T, x, z) {
    const c = T.car, s = Math.sin(c.yaw), k = Math.cos(c.yaw), side = (x - c.x) * k - (z - c.z) * s > 0 ? 1.4 : -1.4;
    this.door = [c.x + side * k - .9 * s, c.z - side * s - .9 * k]; T.seat(false); Sound.door();
    return Cast.put(Cast.person('henry', LOOKS.henry), ...this.door, c.yaw + side);
  },
  *back(T, he) { yield* this.walk(he, ...this.door, 3.4); he.root.visible = false; T.seat(true); Sound.door(); },

  *tank(T, c) {
    const k = c.x < -82 ? 0 : 1, px = k ? -80.4 : -83.6, man = T.pumpman, glass = World.gas[k], out = k ? 1 : -1;
    UI.now('Clyde', 'Fill it. And look at the tires.');
    if (c.z < -11.6) { yield* this.walk(man, out * 5.4 - 82, -17.2, 3.2); yield* this.walk(man, out * 5.4 - 82, -11.4, 3.2); }
    yield* this.walk(man, px + out * .95, -11.5, 3.2);
    /* a hose from the pump to the back of the car */
    const s = Math.sin(c.yaw), q = Math.cos(c.yaw), a = new THREE.Vector3(px, 1.75, -11.3), b = new THREE.Vector3(c.x - s * 2, .95, c.z - q * 2), d = a.distanceTo(b);
    if (d < 9) { const m = a.clone().lerp(b, .5); m.y = Math.max(.1, 1 - d * .18); this.hose = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, b), 16, .04, 6), pbr({ stuff: 'rubber', color: PAL.ink })); this.hose.castShadow = true; Game.world.add(this.hose); }
    UI.now('Attendant', 'Some automobile. Is it new?', 2); let glug = 0;
    yield* this.work(man, 2.5, 'work', px, -11.6, u => { glass.scale.y = 1 - u * .82; if (u > glug) { glug += .16; Sound.tone(150 + u * 90, .16, { to: 95, v: .16 }); } });
    this.dropHose(); UI.now('Clyde', 'New to me.', 1.8);
  },
  *depot(T, c) {
    const he = this.out(T, 37.1, 9.4), ag = T.agent; yield* this.walk(he, 37.1, 9.4);
    UI.now('Henry', 'When is the next freight?', 1.7); yield* this.work(he, 1.3, 'hips', ag.x, ag.z);
    UI.now('Agent', 'Eastbound, quarter past nine. A long one. She never stops here.', 3); yield* this.work(he, 2, 'hips', ag.x, ag.z);
    yield* this.back(T, he);
  },
  *exchange(T) {
    const P = World.trunkAt, he = this.out(T, P.x, P.z); UI.now('Clyde', 'Quick, now.', 1.4); yield* this.walk(he, P.x + .15, P.z + 1, 3.1);
    yield* this.work(he, 1.1, 'work', P.x, P.z);
    Sound.ping(); Sound.wood(); for (let i = 0; i < 10; i++) Puff.emit(P.x + (Math.random() - .5) * .3, 1.7, P.z + .4, (Math.random() - .5) * 3, 1 + Math.random() * 2.4, Math.random() * 2, .07 + Math.random() * .07, .4, 0xfff0b8);
    T.cut = .001; UI.now('Henry', 'One snip. Now they can shout out of windows.'); yield* this.work(he, .9, 'hips', P.x + 5, P.z - 3); yield* this.back(T, he);
  }
};

const MADE = {
  speed: ['A strange sedan going that fast through town is all anybody needs to see. The bank locked its door.', 'The marshal saw you tear past, and he wrote down your plate.'],
  hit: ['You hit one thing too many, and half of Stuart came out to look at the car.', 'The marshal came to see what you hit, and he wrote down your plate.'],
  walk: ['Nobody drives on the walk in Stuart. Three people went to fetch the marshal.', 'The marshal saw you drive on the walk, and he wrote down your plate.'],
  people: 'They jumped clear, and then they went to fetch the marshal.',
  horn: 'Everybody looks up at a horn, and they kept looking.',
  block: 'With the street blocked, people got out of their cars to see who you were.',
  stare: 'The marshal wrote down your plate.'
};

const Town = {
  title: 'Ride into Stuart', mode: 'drive',
  enter(carry, cp = 0) {
    /* a second try starts at the town sign with the errands you already ran */
    const keep = this.keep = cp && this.keep ? this.keep : {}, back = this.cost(keep);
    this.carry = carry; Object.assign(carry, { attention: 0, tank: !!keep.tank, depot: !!keep.depot, exchange: !!keep.exchange }); Cast.hide(); World.restorePosts(); World.shadowSpan(75); Errand.clear();
    const car = this.car = Cast.car('inbound', 'olds', [LOOKS.clyde, LOOKS.bonnie, LOOKS.henry], { vmax: 25, acc: 4.6 });
    this.twin = Cast.car('inbound2', 'olds', [LOOKS.clyde, LOOKS.bonnie], {}); this.twin.root.visible = false; Cast.car('waiting', 'olds', [LOOKS.bonnie], {}).root.visible = false;
    car.place(cp ? -272 : -452, 2.1, Math.PI / 2, 9); car.onHit = (v, o) => this.bump(v, o); car.onCurb = k => Sound.curb(k); Rig.snap(car);
    Traffic.reset(); Street.reset(); Puff.clear();
    this.marshal = Cast.person('marshal', LOOKS.marshal); Cast.put(this.marshal, 11.6, -139, Math.PI); this.beat = { i: 1, wait: 0, path: [[11.6, -147], [11.6, -118], [11.6, -64]], dir: 1 };
    this.lawCar = Cast.car('law', 'marshal', []); this.lawCar.place(6.9, -134.6, 2.32);
    this.pumpman = Cast.put(Cast.person('pumpman', PUMPMAN), -82, -17.5, 0); this.agent = Cast.put(Cast.person('agent', AGENT), 38.7, 9.5, -1.4);
    World.gas.forEach(g => { g.scale.y = 1; }); if (keep.tank) World.gas[1].scale.y = .2; this.cut = keep.exchange ? 9 : 0; World.setTrunk(this.cut);
    this.att = this.floor = back; this.t = 0; this.cool = {}; this.blame = {}; this.ctl = { steer: 0, gas: 0, brake: 0, hand: 0 }; this.inTown = false; this.tIn = 0; this.job = null; this.still = this.turn = this.tWalk = 0; this.view = null; this.said = {};
    this.stops = [
      { id: 'tank', x: -82, z: -7.9, r: 4.4, zone: [-93, -71, -18, -4.6], cost: 8, len: 5.2, t: 'Full tank: tougher car', to: 'fill the tank', doing: 'Filling the tank', ok: ['Tank full, tires checked', 'The Olds will take more punishment'] },
      { id: 'depot', x: 38, z: 6.6, r: 4.2, zone: [22, 56, -.6, 9], cost: 7, len: 6.2, t: 'Freight times: easier race', to: 'ask about the freight', doing: 'Asking about the freight', ok: ['Freight times checked', 'You will know how fast that train is'] },
      { id: 'exchange', x: 58, z: -113.4, r: 4.4, zone: [46, 70, -116.6, -104], cost: 14, len: 6, t: 'Telephone trunk: slower posse', to: 'cut the telephone trunk', doing: 'Cutting the telephone trunk', ok: ['Trunk line cut', 'The posse will hear about it late'] },
      { id: 'bank', x: BANK_SPOT.x, z: BANK_SPOT.z, r: 4.6, zone: [-9.8, -1.2, -136, -121], main: 1 }
    ];
    this.stops.forEach(s => { s.k = 0; s.done = !!keep[s.id]; s.m = Markers.make(s.x, s.z, s.r, s.main ? 0xb4371f : 0xf4d98b); s.m.on = false; });
    UI.reset(); UI.mode('drive'); UI.show('dial', true); UI.show('map', true); Sound.music('ride');
    if (cp) { this.said.sign = 1; UI.say('Bonnie', "That's the sign. Twenty, this time."); } else { UI.say('Clyde', "That's Stuart. We drive in like farmers on a Monday."); UI.say('Bonnie', "Farmers don't own a new Oldsmobile, honey."); }
    this.goals();
  },
  cost(done) { return (done.tank ? 8 : 0) + (done.depot ? 7 : 0) + (done.exchange ? 14 : 0); },
  leave() { Markers.clear(); Errand.clear(); this.job = null; Sound.drive(null, false); },
  goals() { UI.goal(this.inTown ? 'Park by the First National Bank' : 'Drive into Stuart', this.inTown ? this.stops.filter(s => !s.main).map(s => ({ t: s.t, done: s.done })) : []); },
  once(k, fn) { if (!this.said[k]) { this.said[k] = 1; fn(); } },
  add(n, why, who, line, cd = 6) { n *= 1 - this.carry.ease * .12; this.att += n; this.floor += n * .25; /* some of it sticks */ this.blame[why] = (this.blame[why] || 0) + n; if (line && (this.cool[why] || 0) <= this.t) { this.cool[why] = this.t + cd; UI.now(who, line); } },
  bump(v, o) {
    Sound.hit(v / 16); Rig.shake = Math.min(1, .25 + v / 18); if (o.kind === 'post') return this.add(5, 'hit', 'Henry', 'That was a fence.');
    if (v > 2) this.add(3 + v * 1.1, 'hit', 'Bonnie', ['Quiet, Clyde. Quiet!', "They'll remember that one.", 'You want a brass band, too?'][Math.floor(this.t) % 3], 4);
  },
  seen() { /* can the marshal see the car? */
    const m = this.marshal, dx = this.car.x - m.x, dz = this.car.z - m.z, d = Math.hypot(dx, dz); if (d > 44) return 0;
    return Math.cos(Math.atan2(dx, dz) - m.yaw) > .25 || d < 7 ? 1 - d / 60 : 0;
  },
  /* in town Clyde keeps his own foot light: the gas holds twenty, less in a tight turn, unless you hurry him */
  cruise(c, car, dt, hurry) { this.turn = damp(this.turn, Math.abs(c.steer), 3, dt); const lim = 9.1 - 3.7 * smooth(.45, 1, this.turn), v = car.vf; if (!c.gas || c.brake || hurry) return; c.gas = clamp((lim - v) * 1.3, 0, 1); if (v > lim + .9) c.brake = .36; },
  /* the same car with Henry's seat empty */
  seat(on) { const a = this.car, b = this.twin; if (!on) b.place(a.x, a.z, a.yaw); a.root.visible = on; b.root.visible = !on; },
  /* where the camera stands to watch an errand: across the car from the work, a little to one side */
  watch(s) { const c = this.car, p = { tank: [-82, -11.6], depot: [38, 9.5], exchange: [55, -118] }[s.id]; this.view = Math.atan2(p[0] - c.x, p[1] - c.z) + (s.id === 'tank' ? .3 : -.42); },
  made(eye) { this.carry.retries++; const b = this.blame, top = Object.keys(b).sort((x, y) => b[y] - b[x])[0]; const m = MADE[top]; Game.fail('They made you', Array.isArray(m) ? m[eye > .1 ? 1 : 0] : eye > .1 ? MADE.stare : m || 'Too many people had looked twice at the car.'); },

  step(dt) {
    const car = this.car, c = Input.drive(this.ctl), town = World.inTown(car.x, car.z); this.t += dt;
    if (this.job) { if (c.gas > .3 && this.t > this.tJob + .8) this.once('hold', () => UI.say('Bonnie', "He's not back in the car yet.")); c.gas = c.brake = c.steer = 0; c.hand = 1; } else { const hurry = c.hand; c.hand = 0; if (town) this.cruise(c, car, dt, hurry); }
    const v0 = car.speed; car.weak = v0 > 8.5 && town ? .42 : 1; car.step(dt, c); const v = car.speed, mph = v * 2.237; this.still = v < .7 ? this.still + dt : 0;
    const zone = (s, m = 0) => { const z = s.zone; return car.x > z[0] - m && car.x < z[1] + m && car.z > z[2] - m && car.z < z[3] + m; }, onStop = this.stops.some(s => zone(s, 6));
    Traffic.step(dt, car, (k, o, rv) => { if (k === 'hit') { if (rv > .7) { Sound.hit(rv / 12); Rig.shake = .4; this.add(5 + rv * 1.6, 'hit', 'Henry', "You've hit a fella."); } } else if (!onStop) this.add(3, 'block', 'Bonnie', "You're blocking the road."); }, this.job && !car.root.visible ? Cast.people.henry : null);
    Street.step(dt, car, () => { if (car.speed > 3.5) this.add(10, 'people', 'Bonnie', 'Clyde! Watch the people!'); });
    if (Input.hit('horn')) { Sound.horn(); this.add(4, 'horn', 'Bonnie', "Why don't you wave a flag?"); }
    if (Roam.sunk(car, dt)) Input.hits.reset = 1;
    if (Input.hit('reset') && !this.job) { /* back in his own lane, facing the nearest thing still to do */
      const n = World.nearest(car.x, car.z), q = n.r.at(n.s), far = s => Math.hypot(s.x - q.x, s.z - q.z), to = this.stops.filter(s => !s.done).sort((a, b) => far(a) - far(b))[0], k = to ? (to.x - q.x) * q.dx + (to.z - q.z) * q.dz : 0, on = Math.abs(k) > 12 ? k > 0 : Math.cos(q.yaw - car.yaw) > 0;
      const p = World.berth(n.r, n.s, (on ? -1 : 1) * Math.min(2.2, n.r.half * .5), p => !Traffic.list.some(t => Math.hypot(t.c.x - p.x, t.c.z - p.z) < 9)); car.place(p.x, p.z, on ? p.yaw : p.yaw + Math.PI, 0); Rig.snap(car);
    }

    /* the marshal's beat, and the two who stay at their work */
    const m = this.marshal, b = this.beat; if (b.wait > 0) { b.wait -= dt; m.pose('hips', dt, 0); } else if (Cast.go(m, b.path[b.i][0], b.path[b.i][1], 1.9, dt)) { b.wait = b.i === 1 ? 1.5 : 4.5; if (b.i + b.dir < 0 || b.i + b.dir >= b.path.length) b.dir *= -1; b.i += b.dir; }
    if (!this.job || this.job.id !== 'tank') { const p = this.pumpman; if (Math.abs(p.x + 82) > .2 || p.z > -17.3) Cast.go(p, -82, -17.5, 1.7, dt); else { p.yaw += wrapA(-p.yaw) * (1 - Math.exp(-5 * dt)); p.root.rotation.y = p.yaw; p.pose('hips', dt, 0); } } this.agent.pose(this.job && this.job.id === 'depot' ? 'reach' : 'stand', dt * .35, 0);
    if (this.cut > 0) { this.cut += dt; if (this.cut < 9) World.setTrunk(this.cut); }
    const eye = this.seen();
    if (!town) { if (car.x > -350 && car.x < -240) this.once('sign', () => UI.now('Bonnie', 'The sign says twenty, Clyde. Ease off.')); }
    else if (!this.inTown) { this.inTown = true; this.tIn = this.t; Game.cp = 1; this.goals(); }
    if (town && !this.job) this.guide(car);

    /* attention: a moment's grace at the sign, then speed, walks and stares all count */
    const over = town ? Math.max(0, mph - 25) * clamp((this.t - this.tIn) / 2.6, 0, 1) : 0, walk = car.g.surf === 'walk' && !onStop, stare = eye && v < 1 && !onStop, ease = 1 - this.carry.ease * .12;
    const put = (k, n) => { if (n > 0) { n *= ease * dt; this.att += n; this.blame[k] = (this.blame[k] || 0) + n; } }; put('speed', over * 1.15 * (1 + eye * 1.6)); this.tWalk = walk ? this.tWalk + dt : 0; put('walk', walk ? 6.5 * clamp((this.tWalk - .3) / .9, 0, 1) : 0); put('stare', stare ? 3 : 0);
    if (over > 3) this.add(0, 'speed', 'Bonnie', ['Easy. Easy on the gas.', 'Slow down, or they will look up.'][Math.floor(this.t) % 2], 7); if (this.tWalk > .5 && v > 1) this.add(0, 'walk', 'Henry', "This ain't the street.", 8);
    if (!(over > 0 || walk || stare)) this.att = Math.max(Math.min(this.floor, this.att), this.att - 1.8 * dt);
    if (this.att > 64 && this.att < 100) this.once('hot', () => UI.say('Bonnie', "They're looking, Clyde. Drive nice a while and they'll forget us."));
    if (eye > .1) this.once('law', () => UI.now('Bonnie', "There's the marshal. East side of the street."));
    if (this.att >= 100) return this.made(eye);

    /* errands and the bank */
    let tip = null, k = 0;
    if (this.job) {
      const s = this.job; tip = s.doing; k = Math.min(.98, Errand.t / s.len); s.m.on = false;
      if (Errand.step(dt)) { this.job = this.view = null; s.done = this.carry[s.id] = this.keep[s.id] = true; this.att += s.cost; this.floor += s.cost; UI.flash(s.ok[0], s.ok[1]); Sound.good(); this.goals(); }
    } else for (const s of this.stops) {
      if (s.done) continue; s.m.on = this.inTown; const near = this.inTown && zone(s);
      if (!near) { s.k = Math.max(0, s.k - dt); s.m.done = s.main ? s.k / 1.6 : 0; if (this.inTown && this.still > .8 && zone(s, 8)) tip = 'Pull up a little closer'; continue; }
      if (s.main && eye > .5) { tip = 'Wait until the marshal looks away'; this.once('wait', () => UI.now('Clyde', 'Not with him looking.')); } else if (v > .7) tip = s.main ? 'Stop here' : 'Stop here to ' + s.to; else { s.k += dt; k = s.main ? s.k / 1.6 : 0; tip = s.main ? 'Hold still' : s.doing; }
      s.m.done = s.main ? clamp(s.k / 1.6, 0, 1) : 0; if (s.k < (s.main ? 1.6 : .35)) break;
      if (s.main) { s.done = true; s.m.on = false; return this.arrive(); }
      this.job = s; s.k = 0; this.tJob = this.t; this.watch(s); Errand.start(this, s); break;
    }
    UI.prompt(tip, k);
    if (!town && this.inTown && Math.abs(car.x) > 420) this.once('far', () => UI.now('Henry', "Town's the other way."));

    car.dust(dt, Puff, .8); const w = this.view !== null; Rig.follow(car, dt, { dist: w ? 8.2 : 7, h: w ? 3.9 : 2.7, fov: 57, k: w ? 2.6 : 4.4, turn: w ? wrapA(this.view - car.yaw) : Input.held.back ? Math.PI : 0, still: Game.calm });
    UI.dial(mph, town ? 20 : 0); UI.meter(1, 'Attention', this.att / 100, over > 0 ? 'Too fast' : walk ? 'Off the street' : eye > .1 ? 'Marshal watching' : '', this.att > 66 ? 'hot' : this.att > 33 ? 'mid' : '');
    const dots = this.stops.filter(s => !s.done).map(s => ({ x: s.x, z: s.z, c: s.main ? '#b4371f' : '#f4d98b', r: S5(), pin: s.main || this.inTown })); if (town) dots.push({ x: m.x, z: m.z, c: '#f6f0dc', r: S5(), star: 1, t: 'Marshal' });
    UI.map({ x: car.x, z: car.z, yaw: car.yaw, span: town ? 250 : 380, dots }); Sound.drive(car);
  },
  /* somebody in the car says where things are */
  guide(car) {
    const c = this.carry, x = car.x, z = car.z, main = Math.abs(z) < 12;
    if (main && x > -205 && x < -110 && !c.tank) this.once('gTank', () => UI.say('Henry', 'Filling station on the left, if you want the tank topped.'));
    if (main && x > -58 && x < -14) this.once('gDiv', () => UI.say('Henry', c.depot ? 'Division is the next left.' : "Division is the next left. The depot's past it, on the right."));
    if (c.depot && !c.exchange && x > 20 && z > -60) this.once('gLoop', () => UI.say('Henry', "Next left, then left on Second. We'll pass the telephone exchange."));
    if (z < -60 && Math.abs(x) < 12) { this.once('there', () => UI.say('Clyde', 'There she is. The corner door.')); if (z < -72 && !c.exchange) this.once('gWire', () => UI.say('Henry', 'Telephone exchange is down Second, on the right.')); }
  },
  arrive() { this.carry.attention = this.att; this.carry.heat = clamp(6 + this.att * .38, 6, 40); this.leave(); Scenes.arrive(this.car, () => Game.go(2)); },
  focus() { return this.car; }
};
const S5 = () => UI.mapCv.width / 30;

/* ================= short scenes ================= */
const Scenes = {
  /* two men cross the walk; Bonnie slides over behind the wheel */
  arrive(car, done) {
    const x = car.x, z = car.z, yaw = car.yaw; UI.reset(); Markers.clear(); Sound.door(); Sound.music(null);
    const me = Cast.person('clyde', LOOKS.clyde, ['bag']), he = Cast.person('henry', LOOKS.henry);
    Cut.play([
      { t: 5.6, start: () => { Street.clear(-8, -120, 15); car.root.visible = false; const e = this.empty = Cast.car('waiting', 'olds', [LOOKS.bonnie], {}); e.place(x, z, yaw); Cast.put(me, x - 1.6, z + .8, -1.2); Cast.put(he, x - 1.7, z - .9, -1.2); UI.say('Clyde', 'Four minutes. Keep it running.', 2.3); UI.say('Bonnie', "It's been running since Texas.", 2.4); },
        step: (dt, u) => { if (dt) { Cast.go(me, -14.6, -121.6, 1.75, dt); if (u > .06) Cast.go(he, -14.1, -122.5, 1.75, dt); Street.step(dt, this.empty); } Cut.cam([2.2, 1.5, -113], [-1.5, 1.7, -115.5], u, [-11.2, 1.9, -124], 44); } },
      { t: 3.2, start: () => { UI.hush(); UI.say('Bonnie', 'Four minutes.', 2); me.root.visible = he.root.visible = false; }, step: (dt, u) => { const c = Math.cos(yaw), s = Math.sin(yaw), at = (a, b) => [x + a * c + b * s, z - a * s + b * c], p = at(2.7, 1.9), q = at(2.3, 1.7), l = at(.2, -.25); Cut.cam([p[0], 1.62, p[1]], [q[0], 1.56, q[1]], u, [l[0], 1.32, l[1]], 38); } }
    ], done);
  },
  /* out of the door and into the car */
  run(heat, done) {
    const e = Cast.car('waiting', 'olds', [LOOKS.bonnie], {}); e.place(BANK_SPOT.x, BANK_SPOT.z, 0); UI.reset(); Sound.music('chase'); Sound.alarm(); Street.reset(); Street.clear(-8, -122, 17); Rig.cam.position.set(0, 2, -112);
    const me = Cast.person('clyde', LOOKS.clyde, ['bag']), he = Cast.person('henry', LOOKS.henry), law = Cast.person('marshal', LOOKS.marshal);
    Cut.play([
      { t: 3.7, start: () => { Cast.put(me, -14.4, -121.6, 1.6); Cast.put(he, -15, -121, 1.6); Cast.put(law, -5.4, -147, 0); UI.say('Bonnie', 'Get in, get in!', 2); UI.say('Marshal', 'Stop that car!', 2); },
        step: (dt, u) => { if (dt) { if (Cast.go(me, -8.4, -128, 5.2, dt)) me.root.visible = false; if (Cast.go(he, -8.4, -129.6, 4.9, dt)) he.root.visible = false; if (u > .12) Cast.go(law, -.6, -132, 4.4, dt); Street.step(dt, e); } Cut.cam([-1.6, 1.25, -115], [-3, 1.2, -117.6], u, [-9.8, 1.35, -127.4], 48); } }
    ], () => { e.root.visible = me.root.visible = he.root.visible = false; done(); });
  },
  /* change of cars in the timber */
  swap(olds, done) {
    const H = World.byId.hill, f = Cast.car('ford', 'ford', [LOOKS.bonnie, LOOKS.clyde, LOOKS.henry], { paint: 0xb9a57c, vmax: 20, acc: 4 }); UI.reset(); Sound.drive(null, false); Sound.music('end'); World.shadowSpan(46);
    const bx = f.x, bz = f.z, by = f.yaw, b = Cast.person('bonnie', LOOKS.bonnie), me = Cast.person('clyde', LOOKS.clyde, ['bag']), he = Cast.person('henry', LOOKS.henry), idle = Cast.car('fordEmpty', 'ford', [], { paint: 0xb9a57c });
    const seat = (a, c) => [bx + a * Math.cos(by) + c * Math.sin(by), bz - a * Math.sin(by) + c * Math.cos(by)], road = (ds, off, h) => { const p = H.at(H.stop + ds, off); return [p.x, h, p.z]; };
    Cut.play([
      { t: 5.4, start: () => { f.root.visible = false; idle.place(bx, bz, by); olds.vx = olds.vz = 0; const s = Math.sin(olds.yaw), c = Math.cos(olds.yaw); const o = Cast.car('waiting', 'olds', [], {}); o.place(olds.x, olds.z, olds.yaw); olds.root.visible = false; Cast.put(b, olds.x + c * 1.5, olds.z - s * 1.5, 0); Cast.put(me, olds.x - c * 1.5, olds.z + s * 1.5, 0); Cast.put(he, olds.x - c * 1.5 - s * 1.6, olds.z + s * 1.5 - c * 1.6, 0); UI.say('Henry', "Ford's right where we left it.", 2.2); UI.say('Bonnie', 'Leave the Oldsmobile. It earned the rest.', 2.6); },
        step: (dt, u) => { if (dt) { const [p, q, r] = [seat(1.3, .1), seat(-1.3, .1), seat(-1.4, -.9)]; if (Cast.go(b, p[0], p[1], 2.7, dt)) b.root.visible = false; if (Cast.go(me, q[0], q[1], 2.7, dt)) me.root.visible = false; if (Cast.go(he, r[0], r[1], 2.6, dt)) he.root.visible = false; } const l = road(-12.5, -1.7), y = World.ground(l[0], l[2]).y; Cut.cam(road(1.4, 3.4, 1.7), road(-.6, 3.8, 1.6), u, [l[0], y + 1, l[2]], 48); } },
      { t: 5.2, start: () => { b.root.visible = me.root.visible = he.root.visible = idle.root.visible = false; f.root.visible = true; f.place(bx, bz, by); this.away = new Driver(f, H); this.away.off = -1.6; this.away.want = 15; UI.hush(); UI.say('Clyde', 'North, then. Before supper.', 2.4); },
        step: (dt, u) => { if (dt) { this.away.step(dt); f.dust(dt, Puff, 1); } Cut.cam(road(-15.5, 2.4, 1.5), road(-14.5, 2.2, 3.4), u, [f.x, f.y + 1.1, f.z], 44); } }
    ], done);
  }
};
