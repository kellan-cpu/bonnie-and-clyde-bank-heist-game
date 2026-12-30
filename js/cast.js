'use strict';
/* Shared by the outdoor parts: the cars and people on call, goal markers, walkers, short scenes. */

const Cast = {
  cars: {}, people: {},
  car(id, kind, crew, over) {
    let c = this.cars[id]; if (!c) { c = this.cars[id] = new Car(kind, crew, over); c.id = id; Game.world.add(c.root); }
    c.root.visible = true; c.onHit = c.onLand = c.onCurb = null; c.weak = 1; return c;
  },
  person(id, look, gear = []) {
    let p = this.people[id]; if (!p) { p = this.people[id] = new Person(look); gear.forEach(g => p.give(g)); Game.world.add(p.root); }
    p.root.visible = true; return p;
  },
  put(p, x, z, yaw) { p.x = x; p.z = z; p.yaw = yaw; p.root.position.set(x, World.ground(x, z).y, z); p.root.rotation.y = yaw; return p; },
  /* step toward a spot; true once there */
  go(p, x, z, v, dt, stance = 'stand') {
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d < .12) { p.pose(stance, dt, 0); return true; }
    const m = Math.min(d, v * dt); p.x += dx / d * m; p.z += dz / d * m; p.yaw += wrapA(Math.atan2(dx, dz) - p.yaw) * (1 - Math.exp(-10 * dt));
    p.root.position.set(p.x, World.ground(p.x, p.z).y, p.z); p.root.rotation.y = p.yaw; p.pose(stance, dt, v); return false;
  },
  hide() { Object.values(this.cars).forEach(c => { c.root.visible = false; }); Object.values(this.people).forEach(p => { p.root.visible = false; }); Markers.clear(); }
};

/* A ring on the ground with a bobbing pin above it. */
const Markers = {
  list: [], paint: {}, /* kept, because a shader that nothing uses any more is thrown away, and has to be built again for the next marker */
  make(x, z, r, col = 0xf4d98b) {
    const g = new THREE.Group(), mat = (c, side = THREE.DoubleSide) => this.paint[c + ' ' + side] || (this.paint[c + ' ' + side] = plain({ color: c, clear: true, side }));
    const ring = new THREE.Mesh(new THREE.RingGeometry(r - .24, r, 48), mat(col)); ring.rotation.x = -Math.PI / 2; ring.position.y = .16; g.add(ring);
    const pin = new THREE.Group(), cone = new THREE.Mesh(new THREE.ConeGeometry(.62, 1.5, 4), mat(col)), rim = new THREE.Mesh(new THREE.ConeGeometry(.78, 1.85, 4), mat(PAL.ink, THREE.BackSide));
    cone.rotation.x = rim.rotation.x = Math.PI; pin.add(cone, rim); g.add(pin); g.position.set(x, World.ground(x, z).y, z); Game.world.add(g);
    const m = { g, ring, pin, x, z, r, col, on: true, done: 0 }; this.list.push(m); return m;
  },
  step(t) { this.list.forEach(m => { m.g.visible = m.on; m.pin.position.y = 4.4 + Math.sin(t * 2.6 + m.x) * .28; m.pin.rotation.y = t * 1.1; m.ring.scale.setScalar(1 - m.done * .55); }); },
  clear() { this.list.forEach(m => { Game.world.remove(m.g); m.g.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); }); this.list = []; }
};

/* Someone out on an errand. They always see the car coming and jump clear. */
class Walker {
  constructor(id, look, path, v = 1.25) { this.p = Cast.person(id, look); this.path = path; this.v = v; this.reset(); }
  reset() { this.away = false; this.i = Math.floor(Math.random() * this.path.length); this.dir = 1; this.wait = Math.random() * 3; this.jump = 0; this.cool = 0; const q = this.path[this.i]; Cast.put(this.p, q[0], q[1], Math.random() * TAU); }
  step(dt, car, onDodge) {
    if (this.away) return; const p = this.p, dx = p.x - car.x, dz = p.z - car.z, near = dx * dx + dz * dz; this.cool -= dt;
    p.root.visible = Math.hypot(p.x - Rig.cam.position.x, p.z - Rig.cam.position.z) < 125;
    if (near < 90 && car.speed > .9) {
      /* distance to where the car will be in the next half second */
      const s = Math.sin(car.yaw), c = Math.cos(car.yaw), f = clamp(dx * s + dz * c, -2.4, 2.4 + car.speed * .55), ex = dx - s * f, ez = dz - c * f, d = Math.hypot(ex, ez);
      if (d < 2.1) { const side = Math.abs(ex * c - ez * s) < .05 ? 1 : Math.sign(ex * c - ez * s); this.jx = c * side; this.jz = -s * side; this.jump = .55; if (this.cool <= 0) { this.cool = 4; onDodge && onDodge(this, d); } }
    }
    if (this.jump > 0) { this.jump -= dt; const v = Math.max(4.6, car.speed * .8); p.x += this.jx * v * dt; p.z += this.jz * v * dt; p.yaw = Math.atan2(this.jx, this.jz); p.root.position.set(p.x, World.ground(p.x, p.z).y + Math.sin(clamp(this.jump / .55, 0, 1) * Math.PI) * .45, p.z); p.root.rotation.y = p.yaw; p.pose('up', dt, 3, 1); this.wait = 1.6; this.startled = 2; return; }
    if (!p.root.visible) return;
    if (this.wait > 0) { this.wait -= dt; if (this.startled > 0) { this.startled -= dt; p.yaw += wrapA(Math.atan2(car.x - p.x, car.z - p.z) - p.yaw) * (1 - Math.exp(-6 * dt)); p.root.rotation.y = p.yaw; } p.pose(this.startled > 0 ? 'hips' : 'stand', dt, 0); return; }
    if (this.hold && this.hold(car)) { p.pose('stand', dt, 0); return; }
    const q = this.path[this.i];
    if (Cast.go(p, q[0], q[1], this.v, dt)) { this.wait = (q[2] || .1) * (.6 + Math.random() * .8); if (this.i + this.dir < 0 || this.i + this.dir >= this.path.length) this.dir *= -1; this.i += this.path.length > 1 ? this.dir : 0; }
  }
}

/* The town's regular traffic: right turns round the block, forever. */
const Traffic = {
  list: [],
  build() {
    const ring = pts => { const out = [], n = 9; for (let k = 0; k < n; k++) pts.forEach(p => out.push(p)); out.push(pts[0]); return new Road('loop', 'x', 2, out, { curve: 1 }); };
    const L = [
      ring([[-2.7, -92], [-2.7, -14], [-10, -2.1], [-60, -2.1], [-106, -2.1], [-117.4, -14], [-117.4, -60], [-117.4, -96], [-106, -107.3], [-60, -107.3], [-14, -107.3]]),
      ring([[2.7, -14], [2.7, -92], [14, -107.3], [60, -107.3], [106, -107.3], [117.4, -94], [117.4, -50], [117.4, -14], [106, -2.1], [60, -2.1], [14, -2.1]]),
      ring([[2.7, -126], [2.7, -198], [14, -212.4], [60, -212.4], [106, -212.4], [117.4, -198], [117.4, -160], [117.4, -126], [106, -112.7], [60, -112.7], [14, -112.7]])
    ];
    [['coupe', 0, .02, 0x3d6a52], ['modelA', 0, .07, 0x59606a], ['truck', 1, .02, 0x3f6076], ['modelA', 1, .065, 0x8a7a55], ['coupe', 2, .04, 0x4a5a78]].forEach(([k, l, u, paint], i) => {
      const r = rng(40 + i), c = Cast.car('t' + i, k, [townLook(r)], { paint, vmax: 14, acc: 3.6 }); this.list.push({ c, d: new Driver(c, L[l]), u, honk: 0 });
    });
  },
  reset() { if (!this.list.length) this.build(); this.list.forEach(t => { const r = t.d.route, p = r.at(r.len * t.u); t.hold = t.pass = t.d.off = 0; t.c.root.visible = true; t.c.place(p.x, p.z, p.yaw, 6); t.d.hint = -1; t.d.back = 0; t.d.stuck = 0; }); },
  hide() { this.list.forEach(t => { t.c.root.visible = false; }); },
  step(dt, me, fn, afoot = null) {
    this.list.forEach((t, i) => {
      const c = t.c, s = Math.sin(c.yaw), k = Math.cos(c.yaw); let want = 7.6;
      const look = (x, z, m) => { const dx = x - c.x, dz = z - c.z, f = dx * s + dz * k, l = Math.abs(dx * k - dz * s); if (f > 1 && f < 15 && l < 2.3) want = Math.min(want, f < 7.5 ? 0 : (f - 6) * .8); };
      if (!(t.pass > 0)) look(me.x, me.z); if (afoot) look(afoot.x, afoot.z); this.list.forEach((o, j) => { if (j !== i) look(o.c.x, o.c.z); });
      /* parked at the curb? swing out past it */
      if (want === 0 && me.speed < .6 && Math.hypot(me.x - c.x, me.z - c.z) < 11) t.hold += dt; else t.hold = Math.max(0, t.hold - dt); if (t.hold > 1.1) { t.pass = 4.2; t.hold = 0; } t.pass = Math.max(0, t.pass - dt); if (t.pass > 0) want = Math.min(want, 5.2); t.d.off = damp(t.d.off, t.pass > 1.4 ? 3.5 : 0, 2.5, dt);
      if (want === 0 && Math.hypot(me.x - c.x, me.z - c.z) < 10) { t.honk += dt; if (t.honk > 3.4) { t.honk = -5; Sound.horn(); fn && fn('block', c); } } else t.honk = Math.min(0, t.honk + dt);
      t.d.want = want; t.d.stuck = 0; if (t.d.s > t.d.route.len - 40) { t.d.hint = 4; const p = t.d.route.at(30); c.place(p.x, p.z, p.yaw, 6); }
      t.d.step(dt); carsTouch(me, c, rv => fn && !(t.pass > 0 && me.speed < .6) && fn('hit', c, rv));
    });
  }
};

/* Short scenes: letterboxed, skippable. Each shot is {t, start, step(dt, u)}. */
const Cut = {
  on: false,
  play(shots, done) { this.shots = shots; this.done = done; this.i = -1; this.on = true; this.ready = .35; UI.mode('cut'); UI.show('skip', true); this.next(); },
  next() { this.i++; if (this.i >= this.shots.length) return this.end(); this.k = 0; const s = this.shots[this.i]; Rig.fov = 0; World.tick = 0; s.start && s.start(); s.step(0, 0); },
  end() { if (!this.on) return; this.on = false; UI.show('skip', false); UI.hush(); const d = this.done; this.done = null; d && d(); },
  step(dt) {
    this.ready -= dt; if (this.ready < 0 && (Input.hit('use') || Input.hit('hand') || this.skip)) { this.skip = false; return this.end(); }
    this.skip = false; const s = this.shots[this.i]; this.k += dt; s.step(dt, clamp(this.k / s.t, 0, 1)); if (this.on && this.k >= s.t) this.next();
  },
  /* camera from a to b, looking at p; heights are above the ground */
  cam(a, b, u, look, fov) { const e = u * u * (3 - 2 * u), x = lerp(a[0], b[0], e), z = lerp(a[2], b[2], e), y = lerp(a[1], b[1], e), c = Rig.cam; Rig.clip(.4); c.position.set(x, World.ground(x, z).y + y, z); c.lookAt(look[0], look[1], look[2]); Rig.lens(c, fov, 0); }
};

/* what one part hands to the next */
const freshCarry = () => ({ attention: 0, tank: false, depot: false, exchange: false, heat: 8, take: 0, secs: 0, shots: 0, vaulted: false, alarm: false, chaseSecs: 0, train: null, stopped: 0, bestJump: 0, retries: 0, ease: 0, photo: null });
