'use strict';
/* Driving: arcade car physics on the real ground, collisions, AI drivers, the chase camera. */

const SURF = {
  slab: { grip: 8.5, roll: .15, top: 1, dust: 0 }, brick: { grip: 8.5, roll: .2, top: 1, dust: 0 }, street: { grip: 8, roll: .3, top: 1, dust: .3 }, walk: { grip: 7.5, roll: .9, top: .8, dust: 0 },
  gravel: { grip: 5.4, roll: .3, top: 1, dust: 1 }, dirt: { grip: 4.8, roll: .55, top: .96, dust: 1.1 }, grass: { grip: 4.2, roll: 2.6, top: .74, dust: .6 }, field: { grip: 3.6, roll: 4.2, top: .56, dust: 1.4 }
};
/* what a car that can fly passes over, and how high it has to be */
const FLY = { post: 1, rail: 1.1, cow: 1.3, car: 1.5, hay: 2.6 };
const DUSTCOL = { gravel: 0xe9d6a6, dirt: 0xd8b984, grass: 0xb9b872, field: 0xb98d62, street: 0xdcc59a, slab: 0xe0d8c0, brick: 0xd0b090, walk: 0xe0d8c0 };

class Car {
  constructor(kind, crew = [], over = {}) {
    this.v = makeCar(kind, crew, over); this.root = this.v.root; this.root.rotation.order = 'YXZ';
    this.kind = kind; this.vmax = over.vmax || 33; this.acc = over.acc || 8.6; this.mass = over.mass || 1; this.turn = over.turn || 1; this.flies = !!over.flies;
    this.g = {}; this.onHit = null; this.place(0, 0, 0);
  }
  place(x, z, yaw, speed = 0) {
    this.x = x; this.z = z; this.yaw = yaw; this.vx = Math.sin(yaw) * speed; this.vz = Math.cos(yaw) * speed;
    World.ground(x, z, this.g); this.vy = 0; this.air = false; this.steer = 0; this.yr = 0; this.vf = speed; this.vl = 0; this.flat = 0; this.spin = 0; this.stall = 0;
    this.lean = this.dive = 0; this.roll = this.lie(); this.pitch = -this.slope; this.h = this.base; this.spring = this.top; this.y = this.h + this.spring; this.bumpT = 0; this.wheel = 0; this.gas = 0; this.sync(0); return this;
  }
  /* how the ground lies under the four wheels, for a parked car as much as a moving one: base is the land, top is what is built on it */
  lie() {
    const L = 1.45, W = .7, a = Math.sin(this.yaw), b = Math.cos(this.yaw), t = Car._t || (Car._t = {}), q = Car._q || (Car._q = [0, 0, 0, 0]), c = this.g.y - this.g.step; this.base = this.top = 0;
    for (let i = 0; i < 4; i++) { const u = i < 2 ? L : -L, v = i % 2 ? -W : W; World.ground(this.x + a * u + b * v, this.z + b * u - a * v, t); const y = c + clamp(t.y - t.step - c, -.8, .8); this.base += y / 4; this.top += t.step / 4; q[i] = y + t.step; }
    this.slope = Math.atan2(q[0] + q[1] - q[2] - q[3], L * 4); return clamp(Math.atan2(q[0] + q[2] - q[1] - q[3], W * 4), -.35, .35);
  }
  get speed() { return Math.hypot(this.vx, this.vz); }
  step(dt, c) {
    const n = Math.max(1, Math.ceil(dt / .017)); for (let i = 0; i < n; i++) this.sub(dt / n, c);
    this.sync(dt);
  }
  sub(dt, c) {
    const S = SURF[this.g.surf] || SURF.field, fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    let vf = this.vx * fx + this.vz * fz, vl = this.vx * fz - this.vz * fx;
    const want = clamp(c.steer || 0, -1, 1);
    this.steer = damp(this.steer, want, Math.abs(want) > .05 ? 7.5 : 12, dt); this.gas = c.gas || 0;
    const top = this.vmax * S.top * (this.flat ? .4 : 1) * (c.boost || 1), power = this.acc * (this.weak || 1);
    if (!this.air) {
      const v0 = vf;
      if (c.gas) vf += (vf < 0 ? 14 : power * Math.max(0, 1 - Math.pow(Math.max(vf, 0) / top, 2.2))) * c.gas * dt;
      if (c.brake) vf > .6 ? vf = Math.max(0, vf - 17 * c.brake * dt) : vf = Math.max(-7.5, vf - 6 * c.brake * dt);
      if (vf > top) vf -= (vf - top) * 1.6 * dt;
      const drag = (S.roll + (c.gas ? 0 : 1.3) + (c.hand ? 7 : 0) + (this.flat ? 3 : 0)) * dt; vf = Math.abs(vf) <= drag && !c.gas && !c.brake ? 0 : vf - Math.sign(vf) * Math.min(Math.abs(vf), drag);
      vf -= Math.sin(this.slope || 0) * 6 * dt;
      if (!c.gas && !c.brake && Math.abs(vf) < .35) vf = 0;
      const a = Math.abs(vf), w = this.steer * Math.min(a / 5, lerp(2.25, .92, clamp(a / 34, 0, 1))) * Math.sign(vf) * (c.hand && a > 6 ? 1.5 : 1) * this.turn;
      this.yr = damp(this.yr, w, 10, dt); this.yaw += (this.yr + this.spin) * dt; this.spin *= Math.exp(-3.2 * dt);
      vl *= Math.exp(-S.grip * (c.hand ? .28 : 1) * (this.flat ? .6 : 1) * dt);
      this.lean = damp(this.lean, clamp(this.yr * vf * .0034, -.09, .09), 7, dt); this.dive = damp(this.dive, clamp((vf - v0) / dt * .0042, -.05, .06), 7, dt);
    } else { this.yaw += (this.yr * .4 + this.spin) * dt; }
    this.vf = vf; this.vl = vl;
    const sx = Math.sin(this.yaw), sz = Math.cos(this.yaw), k = this.air ? 1 : 0;
    /* momentum keeps its heading; only grip turns it */
    this.vx = fx * vf + fz * vl; this.vz = fz * vf - fx * vl;
    if (!k) { const nf = this.vx * sx + this.vz * sz, nl = this.vx * sz - this.vz * sx, keep = Math.exp(-S.grip * (c.hand ? .2 : .9) * dt); const gain = Math.abs(nl) * (1 - keep) * .55 * Math.sign(nf || 1); const q = nl * keep; this.vx = sx * (nf + gain * (c.hand ? .2 : 1)) + sz * q; this.vz = sz * (nf + gain * (c.hand ? .2 : 1)) - sx * q; this.vl = q; }
    this.x += this.vx * dt; this.z += this.vz * dt;
    this.collide(dt);
    /* Height, crests and landings. Only the land can throw a car. What is built on it (a curb, a slab, the railroad bed) is climbed on the springs:
       step is that part of the rise, and what the land seems to lose where it only changes hands (off the side of a crossing) moves over without a drop */
    const b0 = this.base, t0 = this.top; World.ground(this.x, this.z, this.g); const roll = this.lie(), dt0 = this.top - t0, all = this.base - b0 + dt0, step = clamp(dt0, Math.min(all, 0), Math.max(all, 0));
    this.h -= dt0 - step; this.spring += dt0 - step;
    this.vy -= 17 * dt; let h = this.h + this.vy * dt;
    if (h <= this.base) { if (this.air && this.vy < -4.5) { this.land = Math.min(1, -this.vy / 11); if (this.onLand) this.onLand(this.land); } h = this.base; this.vy = clamp((all - step) / dt, -9, 9); this.air = false; }
    else if (h - this.base > .14) this.air = true;
    this.h = h; this.spring = damp(this.spring, this.air ? Math.max(0, this.top - h + this.base) : this.top, 16, dt); this.y = h + this.spring;
    this.bumpT -= dt; if (step > .025 && !this.air && this.bumpT <= 0 && this.speed > 1.5) { this.bumpT = .4; const k = clamp(this.speed / 26, .25, 1); this.land = Math.max(this.land || 0, .3 * k); if (this.onCurb) this.onCurb(k); }
    if (!this.air) { this.pitch = damp(this.pitch, -this.slope, 13, dt); this.roll = damp(this.roll, roll, 11, dt); } else this.pitch = damp(this.pitch, .06, 1.6, dt);
    this.wheel += this.vf * dt / this.v.k.r;
  }
  collide() {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw); if (this.hay && Math.hypot(this.x - this.hay.x, this.z - this.hay.z) > this.hay.r + 4) this.hay = null;
    for (const o of [1.55, 0, -1.6]) {
      const px = this.x + s * o, pz = this.z + c * o, R = .92;
      World.hits(px, pz, q => {
        if (q.open && q.open(this)) return;
        if (this.flies && q.kind === 'hay') { if (this.hay !== q && Math.hypot(px - q.x, pz - q.z) < q.r) { this.hay = q; const v = this.speed; this.vx *= .8; this.vz *= .8; if (this.onHit) this.onHit(v, q, px, pz); } return; } /* straight through */
        if (this.flies && this.air && this.h - this.base > (q.tall || FLY[q.kind] || 99)) return;
        let nx, nz, pen;
        if (q.r) { const dx = px - q.x, dz = pz - q.z, d = Math.hypot(dx, dz); if (d > R + q.r) return; if (q.kind === 'post') { this.snap(q); return; } nx = dx / (d || 1); nz = dz / (d || 1); pen = R + q.r - d; }
        else {
          const dx = px - q.x, dz = pz - q.z, u = dx * q.c - dz * q.s, v = dx * q.s + dz * q.c, cu = clamp(u, -q.hx, q.hx), cv = clamp(v, -q.hz, q.hz); let eu = u - cu, ev = v - cv, d = Math.hypot(eu, ev);
          if (d > R) return;
          if (d < 1e-4) { const a = q.hx - Math.abs(u), b = q.hz - Math.abs(v); if (a < b) { eu = Math.sign(u) || 1; ev = 0; pen = a + R; } else { eu = 0; ev = Math.sign(v) || 1; pen = b + R; } } else { eu /= d; ev /= d; pen = R - d; }
          nx = eu * q.c + ev * q.s; nz = -eu * q.s + ev * q.c;
        }
        this.bump(nx, nz, pen, q, o);
      });
    }
  }
  bump(nx, nz, pen, q, o) {
    this.x += nx * pen; this.z += nz * pen;
    const vn = this.vx * nx + this.vz * nz; if (vn >= 0) return;
    const soft = q.kind === 'hay' || q.kind === 'cow', slide = q.kind === 'rail' || q.kind === 'wall';
    this.vx -= nx * vn * (soft ? 1.05 : 1.3); this.vz -= nz * vn * (soft ? 1.05 : 1.3);
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), lat = nx * c - nz * s; this.spin += clamp(lat * o * -vn * (slide ? .035 : .05), -1.6, 1.6);
    if (slide) { const k = 1 - clamp(-vn * .01, 0, .2); this.vx *= k; this.vz *= k; }
    if (-vn > 1.5 && this.onHit) this.onHit(-vn, q, this.x + s * o - nx * .6, this.z + c * o - nz * .6);
  }
  snap(q) {
    World.dropPost(q, this.vx, this.vz); this.vx *= .965; this.vz *= .965; Debris.burst(q.x, q.y + .5, q.z, this.vx * .5, this.vz * .5, 3, 0xb59a6c);
    if (this.onHit) this.onHit(1, q, q.x, q.z);
  }
  sync(dt) {
    const r = this.root, b = this.v.body; r.position.set(this.x, this.y, this.z); r.rotation.set(this.pitch, this.yaw, this.roll);
    b.rotation.z = -this.lean * 1 + (this.flat ? .035 : 0); b.rotation.x = -this.dive; this.bounce = (this.bounce || 0) + dt * (3 + this.speed * 1.3);
    b.position.y = Math.sin(this.bounce) * .009 * clamp(this.speed / 8, 0, 1) * (SURF[this.g.surf] === SURF.slab ? .5 : 1.7) - (this.land = Math.max(0, (this.land || 0) - dt * 3.4)) * .13;
    this.v.wheels.forEach((w, i) => { w.piv.rotation.y = i < 2 ? this.steer * .46 : 0; w.m.rotation.x = this.wheel; });
  }
  dust(dt, p, scale = 1) {
    const S = SURF[this.g.surf]; if (!S || this.air) return;
    const slip = Math.abs(this.vl), v = this.speed; this.dq = (this.dq || 0) + dt * (S.dust * clamp(v / 13, 0, 1.7) * 24 + (slip > 2.6 ? slip * 4 : 0)) * scale;
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw); if (scale > .6) Motes.kick(this, dt, v, slip, this.g.surf);
    while (this.dq > 1) { this.dq--; const e = Math.random() < .5 ? .8 : -.8, w = Math.sign(e) * (.8 + Math.random() * 2.2); p.emit(this.x - s * 1.8 + c * e + (Math.random() - .5) * .4, this.y + .15, this.z - c * 1.8 - s * e + (Math.random() - .5) * .4, this.vx * .16 + c * w, .5 + Math.random() * 1.1, this.vz * .16 - s * w, (.34 + Math.random() * .5) * clamp(v / 16, .7, 1.5), .6 + Math.random() * .8, DUSTCOL[this.g.surf]); }
  }
}
/* two moving cars leaning on each other */
function carsTouch(a, b, fn) {
  const dx0 = a.x - b.x, dz0 = a.z - b.z; if (dx0 * dx0 + dz0 * dz0 > 34 || ((a.flies || b.flies) && Math.abs(a.y - b.y) > 1.5)) return;
  const as = Math.sin(a.yaw), ac = Math.cos(a.yaw), bs = Math.sin(b.yaw), bc = Math.cos(b.yaw);
  let best = 0, nx = 0, nz = 0;
  for (const p of [1.5, 0, -1.5]) for (const q of [1.5, 0, -1.5]) { const dx = a.x + as * p - b.x - bs * q, dz = a.z + ac * p - b.z - bc * q, d = Math.hypot(dx, dz) || .01, o = 1.86 - d; if (o > best) { best = o; nx = dx / d; nz = dz / d; } }
  if (best <= 0) return;
  const w = b.mass / (a.mass + b.mass); a.x += nx * best * w; a.z += nz * best * w; b.x -= nx * best * (1 - w); b.z -= nz * best * (1 - w);
  const rv = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; if (rv >= 0) return;
  const j = -rv * 1.25; a.vx += nx * j * w; a.vz += nz * j * w; b.vx -= nx * j * (1 - w); b.vz -= nz * j * (1 - w);
  fn && fn(-rv, nx, nz);
}

/* splinters, bales and hats */
const makeDebris = floor => ({
  init(scene) {
    const n = this.n = 90; this.a = Array.from({ length: n }, () => ({ t: 0 })); this.i = 0;
    const g = GEO.box.clone(), t = this.tint = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); g.setAttribute('tint', t); this.mesh = new THREE.InstancedMesh(g, pbr({ tint: 1 }), n); this.mesh.frustumCulled = false; _m.makeScale(0, 0, 0); for (let i = 0; i < n; i++) this.mesh.setMatrixAt(i, _m); scene.add(this.mesh);
  },
  burst(x, y, z, vx, vz, n, col, size = 1) { if (this === Debris) Motes.burst(x, y, z, vx, vz, n, col); for (let k = 0; k < n; k++) { const p = this.a[this.i], r = Math.random; Object.assign(p, { x, y, z, vx: vx + (r() - .5) * 6, vy: 2.5 + r() * 4, vz: vz + (r() - .5) * 6, rx: r() * 6, ry: r() * 6, w: (r() - .5) * 16, sx: (.09 + r() * .1) * size, sy: (.3 + r() * .5) * size, sz: (.08 + r() * .08) * size, t: 1.5 + r() }); this.tint.array.set(linear(col), this.i * 3); this.tint.needsUpdate = true; this.i = (this.i + 1) % this.n; } },
  step(dt) { let live = false; this.a.forEach((p, i) => { if (p.t <= 0) return; live = true; p.t -= dt; p.vy -= 13 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const g = floor(p.x, p.z); if (p.y < g + .05) { p.y = g + .05; p.vy *= -.35; p.vx *= .6; p.vz *= .6; p.w *= .5; } p.rx += p.w * dt; const s = p.t <= 0 ? 0 : Math.min(1, p.t * 3); _m.compose(_p.set(p.x, p.y, p.z), _q.setFromEuler(_e.set(p.rx, p.ry, p.rx * .6)), _s.set(p.sx * s, p.sy * s, p.sz * s)); this.mesh.setMatrixAt(i, _m); }); if (live) this.mesh.instanceMatrix.needsUpdate = true; }
});
const Debris = makeDebris((x, z) => World.ground(x, z).y);

/* Steers a car along a route; the caller sets speed, offset and what to chase. */
class Driver {
  constructor(car, route, s = 0) { this.car = car; this.route = route; this.s = s; this.hint = -1; this.off = 0; this.want = 20; this.target = null; this.stuck = 0; this.back = 0; this.c = { steer: 0, gas: 0, brake: 0, hand: 0 }; this.p = {}; }
  step(dt) {
    const k = this.car, v = k.speed, n = this.route.near(k.x, k.z, this.hint); this.hint = n.i; this.s = n.s; this.dev = n.d;
    const c = this.c; c.hand = 0;
    if (this.back > 0) { this.back -= dt; c.gas = 0; c.brake = 1; c.steer = this.backSteer; k.step(dt, c); return; }
    let tx, tz; const look = (this.close || 7) + v * .55;
    if (this.target) { tx = this.target.x; tz = this.target.z; } else { const p = this.route.at(n.s + look, this.off, this.p); tx = p.x; tz = p.z; }
    const err = wrapA(Math.atan2(tx - k.x, tz - k.z) - k.yaw);
    c.steer = clamp(err * 2.6 - k.yr * .12, -1, 1);
    /* ease off for the bend ahead */
    const a = this.route.at(n.s + 8 + v * .5, 0, this.p).yaw, b = this.route.at(n.s + 26 + v * 1.25, 0, this.p).yaw, bend = Math.abs(wrapA(b - a)), lim = clamp(42 - bend * 27, 11, 60);
    const goal = Math.min(this.want, this.target ? 60 : lim, Math.abs(err) > .9 ? 9 : 60);
    c.gas = v < goal ? clamp((goal - v) * .5, .25, 1) : 0; c.brake = v > goal + 2.5 ? clamp((v - goal) * .12, .2, 1) : 0;
    if (v < 1.2 && goal > 4) { this.stuck += dt; if (this.stuck > 1.4) { this.stuck = 0; this.back = 1.1; this.backSteer = err > 0 ? -1 : 1; } } else this.stuck = 0;
    k.step(dt, c);
  }
}

/* ---------- camera behind the car ---------- */
const _cg = {};
const Rig = {
  cam: null, yaw: 0, shake: 0, tight: 0, leaf: 0, leafy: 0, pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 60,
  snap(car) { this.yaw = car.yaw; this.first = true; },
  /* behind a car the lens sees through whatever is right against it: a sign, an awning, a leaf */
  clip(n) { const c = this.cam; if (Math.abs(c.near - n) > .04) { c.near = n; c.updateProjectionMatrix(); } },
  /* but never through the road: on a tall screen, going downhill, the bottom of the picture is nearer than that. How far off the ground is along that edge, left, middle and right */
  clear(n) {
    const c = this.cam, p = c.position, fx = this.look.x - p.x, fy = this.look.y - p.y, fz = this.look.z - p.z, l = Math.hypot(fx, fy, fz) || 1, h = Math.hypot(fx, fz) || 1, t = Math.tan(c.fov * Math.PI / 360), cp = h / l, sp = -fy / l, on = cp - t * sp, down = sp + t * cp;
    if (down > .05) for (let i = -1; i < 2; i++) { const w = i * t * c.aspect, dx = fx / h * on - fz / h * w, dz = fz / h * on + fx / h * w; for (let k = 0; k < 2; k++) n = Math.min(n, Math.max(.4, .86 * (p.y - Math.max(World.ground(p.x + dx * n, p.z + dz * n, _cg).y, World.water(p.x + dx * n, p.z + dz * n))) / down)); }
    return n;
  },
  /* the way back from the car to the camera: where a building shuts it off, and whether there are branches over it */
  probe(car, s, c, D) {
    let leaf = 0, wall = false; const at = q => { const x = car.x - s * q, z = car.z - c * q; wall = false; World.hits(x, z, o => {
      if (o.r) { if (o.kind === 'tree' && Math.hypot(o.x - x, o.z - z) < o.r * 7 + .4) leaf = 1; } else if (o.kind === 'wall') { const dx = x - o.x, dz = z - o.z; if (Math.abs(dx * o.c - dz * o.s) < o.hx + .45 && Math.abs(dx * o.s + dz * o.c) < o.hz + .45) wall = true; } }); return wall; };
    let q = 2.4; while (q <= D && !at(q)) q += .6; this.leaf = leaf; if (q > D) return D;
    let a = q - .6, b = q; for (let i = 0; i < 5; i++) { const m = (a + b) / 2; if (at(m)) b = m; else a = m; } return Math.max(2.6, a);
  },
  lens(cam, h, dt, k = 4) { /* keep a decent sideways view on tall screens */
    const want = cam.aspect >= 1.25 ? h : clamp(2 * Math.atan(Math.tan(h * Math.PI / 360) * 1.25 / cam.aspect) * 180 / Math.PI, h, 88);
    this.fov = dt ? damp(this.fov, want, k, dt) : want; if (Math.abs(cam.fov - this.fov) > .01) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
  },
  follow(car, dt, o = {}) {
    const cam = this.cam, v = car.speed, vy = v > 4 ? car.yaw + clamp(wrapA(Math.atan2(car.vx, car.vz) - car.yaw), -.6, .6) * (car.vf > 0 ? .45 : 0) : car.yaw;
    this.yaw += wrapA(vy + (o.turn || 0) - this.yaw) * (1 - Math.exp(-(o.k || 5.2) * dt)); if (this.first) this.yaw = car.yaw + (o.turn || 0);
    const tall = cam.aspect < 1 ? 1.25 : 1, D0 = ((o.dist || 7.4) + v * .035) * tall, H0 = (o.h || 2.75) * (tall > 1 ? 1.15 : 1), s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    /* against a wall it comes in close and high; among trees, close and low */
    const t0 = 1 - this.probe(car, s, c, D0) / D0; this.tight = this.first ? t0 : damp(this.tight, t0, t0 > this.tight ? 15 : 2.6, dt); this.leafy = this.first ? this.leaf : damp(this.leafy, this.leaf, 3.4, dt);
    const D = lerp(D0 * (1 - this.tight), Math.min(D0 * (1 - this.tight), 5.4), this.leafy), H = lerp(H0 + this.tight * 2.7, 1.5, this.leafy);
    const x = car.x - s * D, z = car.z - c * D, gy = Math.max(World.ground(x, z).y, World.water(x, z));
    _p.set(x, Math.max(gy + 1.25, car.y + H), z);
    if (this.first) this.pos.copy(_p); else { this.pos.x = _p.x; this.pos.z = _p.z; this.pos.y = damp(this.pos.y, _p.y, 9, dt); }
    const far = lerp(7, 1.4, clamp(this.tight * 1.5, 0, 1)); this.look.set(car.x + s * far, car.y + 1.15 + (this.pos.y - car.y - H) * .15, car.z + c * far);
    this.shake = Math.max(0, this.shake - dt * 1.9); const q = o.still ? 0 : this.shake * this.shake * .55, t = performance.now() * .04;
    cam.position.set(this.pos.x + Math.sin(t * 1.7) * q, this.pos.y + Math.sin(t * 2.3) * q, this.pos.z + Math.cos(t * 1.3) * q); cam.lookAt(this.look);
    this.lens(cam, (o.fov || 58) + clamp(v / 34, 0, 1.1) * (o.still ? 5 : 15), this.first ? 0 : dt); this.clip(this.clear(clamp(D - 4.6, .4, 2.4))); this.first = false;
  }
};
