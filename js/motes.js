'use strict';
/* Small things in the air. Every leaf, petal, chip of gravel, drop, spark, ember and banknote is a particle with a weight and a drag of its
   own, and thirty or so times a second each one is asked what is pushing it: gravity, the wind, the eddies in the wind (a flow that never
   piles up anywhere, so nothing bunches), and the air that a passing car drags along behind it. They fall, bounce, settle, and get up again
   when something drives by. */

const MOTE = { leaf: 0, grain: 1, drop: 2, spark: 3, ember: 4, fly: 5, dust: 6, bill: 7, straw: 8 };
/*               leaf  grain drop spark ember fly dust bill straw */
const MOTE_G =  [9.8,  9.8,  9.8, 9.8, -1.6,  0,  .02, 9.8, 9.8]; /* weight */
const MOTE_D =  [7.2,  .35,  .3,  .6,   1.4,  2,  3,   6.4, 4.2]; /* how firmly the air holds it */
const MOTE_B =  [0,    .34,  0,   .5,   .2,   0,  0,   0,   .05]; /* how much of a fall it gives back */
const MOTE_S =  [1,    0,    0,   0,    0,    0,  0,   1,   1]; /* does it lie where it lands */

class Swarm {
  /* n: how many at most. floor(x, z): how high the ground is there */
  constructor(n, floor) {
    const f = k => new Float32Array(n * (k || 1)); this.n = n; this.use = n; this.floor = floor; this.i = 0; this.live = 0; Object.assign(this, { x: f(), y: f(), z: f(), vx: f(), vy: f(), vz: f(), life: f(), age: f(), s: f(), ph: f(), fy: f(), seed: f(), kind: new Uint8Array(n), rest: new Uint8Array(n), home: new Uint8Array(n) }); this.clock = 0; this.tick = 0; this.count = 0;
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); const a = k => { const q = new THREE.InstancedBufferAttribute(f(4), 4); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, q); return q; }; this.A = a('a'); this.B = a('b'); this.C = a('c'); g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: Object.assign(airUniforms(), lampUniforms()),
      vertexShader: `attribute vec4 a, b, c; varying vec2 u; varying vec3 vP, vN, vC; varying vec2 vK;
        mat3 turn(vec3 k, float t) { float s = sin(t), q = cos(t), o = 1. - q; return mat3(o * k.x * k.x + q, o * k.x * k.y + k.z * s, o * k.x * k.z - k.y * s, o * k.x * k.y - k.z * s, o * k.y * k.y + q, o * k.y * k.z + k.x * s, o * k.x * k.z + k.y * s, o * k.y * k.z - k.x * s, o * k.z * k.z + q); }
        void main() {
          u = position.xy; float kind = floor(c.w), show = fract(c.w) * 1.02, s = a.w; vC = pow(c.rgb, vec3(2.2)); vK = vec2(kind, show); vec3 p = a.xyz; vN = vec3(0., 1., 0.);
          if (kind < .5 || kind > 6.5) { /* a flat thing, tumbling, or lying on the ground */
            float lie = step(9., abs(b.w)), seed = b.x * 6.28; mat3 R = lie > .5 ? turn(vec3(0., 1., 0.), seed) * turn(vec3(1., 0., 0.), .16 * sin(seed * 7.)) : turn(normalize(vec3(sin(seed), .35, cos(seed))), b.w * 6.) * turn(vec3(0., 1., 0.), seed * 3.);
            vec2 k = kind > 7.5 ? vec2(.11, 1.) : kind > 6.5 ? vec2(1.15, .5) : vec2(.62, 1.); vec3 q = vec3(position.x * k.x, kind > 6.5 && kind < 7.5 ? .22 * sin(position.x * 2.4 + b.w * 9.) * (1. - lie * .7) : .12 * position.y * position.y, position.y * k.y) * s; p += R * q; vN = R * vec3(0., 1., 0.); vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
          } else {
            vec4 q = viewMatrix * vec4(p, 1.); float px = s * max(1., -q.z * .0016 / max(s, 1e-4)); vec2 e = position.xy;
            if (kind > 1.5 && kind < 4.5) { vec3 v = (viewMatrix * vec4(b.xyz, 0.)).xyz; vec2 d = v.xy; float l = length(d), far = min(l * .015, .3); d = l > .01 ? d / l : vec2(0., 1.); q.xy += d * e.y * (px + far) + vec2(-d.y, d.x) * e.x * px; } else q.xy += e * px * (kind > 4.5 && kind < 5.5 ? 5. : 1.);
            vP = p; gl_Position = projectionMatrix * q; vK.y *= min(1., s / px * 1.6); if (kind > 4.5 && kind < 5.5) vK.y *= smoothstep(1.5, 6., -q.z); /* never one right in the lens */
          }
          if (s <= 0.) gl_Position = vec4(2., 2., 2., 1.);
        }`,
      fragmentShader: `varying vec2 u; varying vec3 vP, vN, vC; varying vec2 vK; ${AIRLIB} ${LAMPLIB}
        void main() {
          float k = vK.x, show = vK.y, a = show; vec3 e = normalize(vP - cameraPosition), sun = uSun * townAt(vP, vec3(0., 1., 0.)).x; vec3 li = uAmb + sun * (.2 + .55 * abs(dot(normalize(vN), uAt)) + .5 * pow(max(dot(e, uAt), 0.), 4.)); if (uGlow > 0.) li += lampsOn(vP, vec3(0., 1., 0.)) * uGlow; vec3 c = vC * li;
          if (k < .5) { if (abs(u.x) > (1. - u.y * u.y) * (1. + .3 * u.y)) discard; c *= .82 + .3 * smoothstep(.0, .12, abs(u.x)); }
          else if (k < 1.5) { if (dot(u, u) > 1.) discard; }
          else if (k < 2.5) { float r = dot(u, u); if (r > 1.) discard; a *= .75 * (1. - r * .5); c = (envAt(reflect(e, normalize(vec3(u.x, 1., u.y))), .1) * .5 + li * vec3(.5, .62, .6) * .5); }
          else if (k < 3.5) { float r = dot(u, u); if (r > 1.) discard; r = 1. - r; c = mix(vec3(3.5, .5, .06), vec3(9., 5., 1.9), show) * r * show; a = 0.; }
          else if (k < 4.5) { float r = dot(u, u); if (r > 1.) discard; c = vec3(4.5, 1.1, .18) * (1. - r) * show; a = 0.; }
          else if (k < 5.5) { float r = length(u); if (r > 1.) discard; r = 1. - r; c = vec3(.8, 1.05, .2) * (6. * smoothstep(.74, .92, r) + .3 * r * r) * show; a = 0.; }
          else if (k < 6.5) { float r = dot(u, u); if (r > 1.) discard; c = (sun * (uRoom > .5 ? .8 : .1 + 2.2 * pow(max(dot(e, uAt), 0.), 6.)) + uAmb * .12) * (1. - r) * show * .5; a = 0.; }
          else if (k < 7.5) { vec2 q = abs(u); float rim = smoothstep(.9, .86, max(q.x, q.y * 1.02)); c *= .74 + .26 * rim; c *= 1. - .3 * smoothstep(.42, .3, length(u * vec2(1.5, 1.))) * smoothstep(.1, .2, length(u * vec2(1.5, 1.))); }
          gl_FragColor = vec4(develop(k > 2.5 && k < 6.5 ? c : airOn(c, vP)) * (k > 2.5 && k < 6.5 ? 1. : a), a);
        }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
  /* one more, in place of the oldest. home: it belongs to the scenery, and is counted */
  put(kind, x, y, z, vx, vy, vz, s, life, color = 0xffffff, home = 0) {
    const i = this.i; this.i = (i + 1) % this.use; if (this.home[i] && this.life[i] > 0) this.count--; this.x[i] = x; this.y[i] = y; this.z[i] = z; this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz; this.s[i] = s; this.life[i] = life; this.age[i] = 0; this.kind[i] = kind; this.rest[i] = 0; this.home[i] = home; this.seed[i] = Math.random(); this.ph[i] = Math.random(); this.fy[i] = this.floor(x, z); if (home) this.count++;
    const q = typeof color === 'number' ? rgbOf(color) : color, c = this.C.array, o = i * 4; c[o] = q[0]; c[o + 1] = q[1]; c[o + 2] = q[2]; this.fresh = true; return i;
  }
  /* cars: what is driving by, as {x, y, z, vx, vz} */
  step(dt, cars = []) {
    dt = Math.min(dt, .05); this.clock += dt; this.tick++; const T = this.clock, A = this.A.array, B = this.B.array, C = this.C.array, n = this.use, gust = .75 + .5 * Math.sin(T * .37) + .3 * Math.sin(T * .91 + 2); let live = 0;
    for (let i = 0; i < n; i++) {
      const o = i * 4; if (this.life[i] <= 0) { if (A[o + 3] !== 0) { A[o + 3] = 0; this.fresh = true; } continue; } live++;
      const k = this.kind[i]; let x = this.x[i], y = this.y[i], z = this.z[i], vx = this.vx[i], vy = this.vy[i], vz = this.vz[i]; this.age[i] += dt; if (this.age[i] >= this.life[i]) { this.life[i] = 0; if (this.home[i]) this.count--; A[o + 3] = 0; continue; }
      /* the wake of anything that has just gone by */
      let ax = 0, ay = 0, az = 0; for (const c of cars) { const dx = x - c.x, dz = z - c.z; if (dx > 9 || dx < -9 || dz > 9 || dz < -9 || y > c.y + 3.4) continue; const v = Math.hypot(c.vx, c.vz); if (v < 2.5) continue; const fx = c.vx / v, fz = c.vz / v, back = -(dx * fx + dz * fz), side = dx * fz - dz * fx, a = back < -2.4 ? 0 : back < 8 ? 1 - Math.max(0, back - 1) / 8 : 0, w = a * Math.max(0, 1 - Math.abs(side) / 2.7); if (w <= 0) continue; const p = v * w; ax += fx * p * .5 + fz * side * p * .16; az += fz * p * .5 - fx * side * p * .16; ay += p * (.13 + .1 * Math.sin(this.seed[i] * 40 + T * 9)); }
      if (this.rest[i]) { if (ax * ax + az * az > 5) { this.rest[i] = 0; vx = ax * .7; vz = az * .7; vy = 1 + ay; y += .05; } else { this.write(i, o, x, y, z, 0, 0, 0, A, B, C); continue; } }
      const d = MOTE_D[k], hold = 1 - Math.exp(-d * dt), up = k === 1 || k === 2 || k === 3 ? 0 : 1;
      /* the wind and its eddies: an Arnold-Beltrami-Childress flow, which has no sources or sinks */
      let wx = ax, wy = ay, wz = az; if (up && k !== 5) { const f = this.still ? .06 : 1, s = this.seed[i] * .8; wx += f * (.95 * gust + .8 * Math.sin(z * .43 + T * .7 + s) + .62 * Math.cos(y * .9 + T * 1.1)); wy += f * (.34 * Math.sin(x * .43 + T * .8 + s) + .3 * Math.cos(z * .71 + T * .6)); wz += f * (-.55 * gust + .62 * Math.sin(y * .9 + T * .5) + .8 * Math.cos(x * .43 + T * .9)); }
      if (k === 0 || k === 7) { const t = T * (3 + this.seed[i] * 2) + this.seed[i] * 50; wx += Math.sin(t) * .8; wz += Math.cos(t * .83) * .8; }
      if (k === 5) { const q = this.seed[i] * 90; wx = Math.sin(T * .5 + q) * .7 + Math.sin(T * 1.3 + q * 2) * .4; wy = Math.sin(T * .8 + q * 3) * .35 + (this.fy[i] + 1.1 - y) * .35; wz = Math.cos(T * .6 + q) * .7 + Math.cos(T * 1.1 + q * 2) * .4; }
      vx += (wx - vx) * hold; vy += (wy - vy) * hold - MOTE_G[k] * dt; vz += (wz - vz) * hold; x += vx * dt; y += vy * dt; z += vz * dt; if (((this.tick + i) & 7) === 0) this.fy[i] = this.floor(x, z); const g = this.fy[i] + .02;
      if (y < g && k !== 6) { y = g; if (k === 2) { this.life[i] = 0; A[o + 3] = 0; continue; } if (MOTE_S[k]) { this.rest[i] = 1; vx = vy = vz = 0; } else { vy = Math.abs(vy) * MOTE_B[k]; vx *= .6; vz *= .6; } }
      this.x[i] = x; this.y[i] = y; this.z[i] = z; this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz; this.ph[i] += dt * (.12 + Math.min(1.6, Math.hypot(vx, vy, vz) * .13)); this.write(i, o, x, y, z, vx, vy, vz, A, B, C);
    }
    this.geo.instanceCount = live || this.live ? n : 0; if (live || this.live || this.fresh) this.A.needsUpdate = this.B.needsUpdate = this.C.needsUpdate = true; this.live = live; this.fresh = false; [this.A, this.B, this.C].forEach(q => { q.updateRange.count = n * 4; });
  }
  write(i, o, x, y, z, vx, vy, vz, A, B, C) {
    const k = this.kind[i], t = this.age[i] / this.life[i], flat = k === 0 || k === 7 || k === 8; A[o] = x; A[o + 1] = y; A[o + 2] = z; A[o + 3] = this.s[i];
    if (flat) { B[o] = this.seed[i]; B[o + 3] = this.rest[i] ? 9.5 : this.ph[i] % 8; } else { B[o] = vx; B[o + 1] = vy; B[o + 2] = vz; }
    let show = k === 5 ? Math.pow(Math.max(0, Math.sin(this.clock * (.9 + this.seed[i]) + this.seed[i] * 60)), 3) : k === 6 ? Math.min(1, t * 6, (1 - t) * 6) * (.4 + .6 * Math.abs(Math.sin(this.clock * 1.7 + this.seed[i] * 80))) : k === 4 ? (1 - t) * (.6 + .4 * Math.sin(this.clock * 23 + this.seed[i] * 50)) : k === 3 ? 1 - t * t : Math.min(1, (1 - t) * 8); C[o + 3] = k + clamp(show, 0, .97);
  }
  clear() { this.life.fill(0); this.count = 0; }
}

const Motes = {
  SHARE: [260, 700, 1500, 3000], near: [], look: 0, seen: 0,
  init(scene) { this.w = new Swarm(this.SHARE[3], (x, z) => Math.max(World.ground(x, z, _mg).y, World.water(x, z))); scene.add(this.w.mesh); },
  size(l) { if (this.w) { this.w.use = this.SHARE[l]; for (let i = this.w.use; i < this.w.n; i++) { if (this.w.home[i] && this.w.life[i] > 0) this.w.count--; this.w.life[i] = 0; } this.w.i %= this.w.use; } },
  /* gravel and soil thrown up by wheels */
  kick(c, dt, v, slip, surf) {
    const k = { gravel: 1, dirt: .8, field: 1.1, grass: .35 }[surf]; if (!k || v < 4 && slip < 2) return; const s = Math.sin(c.yaw), q = Math.cos(c.yaw); let n = dt * k * (v * 1.1 + slip * 9); n = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
    for (let i = 0; i < Math.min(n, 6); i++) { const e = Math.random() < .5 ? .75 : -.75, r = Math.random; this.w.put(MOTE.grain, c.x - s * 1.5 + q * e, c.y + .12, c.z - q * 1.5 - s * e, c.vx * .35 + (r() - .5) * 3 + q * e * r() * 2, 1.4 + r() * 3.2 * Math.min(1.4, v / 14 + slip * .1), c.vz * .35 + (r() - .5) * 3 - s * e * r() * 2, .012 + r() * r() * .035, .8 + r() * .9, surf === 'gravel' ? (r() < .5 ? 0xd9c79c : 0xa89468) : surf === 'grass' ? 0x7f9a4a : 0x7a5638); }
  },
  /* iron on iron, or iron on stone */
  sparks(x, y, z, vx, vz, n, up = 3) { for (let i = 0; i < n; i++) { const r = Math.random; this.w.put(MOTE.spark, x, y, z, vx * .5 + (r() - .5) * 9, r() * up + 1, vz * .5 + (r() - .5) * 9, .012 + r() * .012, .35 + r() * .6); } },
  /* whatever was hit comes apart: straw from a bale, chips from wood, sparks from a car */
  burst(x, y, z, vx, vz, n, col) {
    const r = Math.random, w = this.w; if (!w) return; if (col === 0xe2bd68) { for (let i = 0; i < n * 9; i++) w.put(MOTE.straw, x + (r() - .5) * 2, y + r() - .3, z + (r() - .5) * 2, vx * (.4 + r()) + (r() - .5) * 5, 1 + r() * 5, vz * (.4 + r()) + (r() - .5) * 5, .1 + r() * .16, 5 + r() * 6, r() < .5 ? 0xe2bd68 : 0xc99b45); return; }
    if (col === 0x7c1f25 || col === 0x25373c) this.sparks(x, y, z, vx, vz, n * 5); else for (let i = 0; i < n * 4; i++) w.put(MOTE.grain, x, y, z, vx * .6 + (r() - .5) * 7, 1 + r() * 4, vz * .6 + (r() - .5) * 7, .015 + r() * .03, .8 + r(), col);
  },
  splash(c, y, n) { const r = Math.random; for (let i = 0; i < n; i++) { const a = r() * TAU, q = 1.5 + r() * 5; this.w.put(MOTE.drop, c.x + Math.cos(a) * 1.3, y + .1, c.z + Math.sin(a) * 1.3, c.vx * .3 + Math.cos(a) * q, 2.5 + r() * 6.5, c.vz * .3 + Math.sin(a) * q, .007 + r() * r() * .022, 2.4); } },
  bills(x, y, z, vx, vz, n, w = this.w) { const r = Math.random; for (let i = 0; i < n; i++) w.put(MOTE.bill, x + (r() - .5) * .3, y + r() * .2, z + (r() - .5) * .3, vx + (r() - .5) * 2, 1 + r() * 1.6, vz + (r() - .5) * 2, .085, w === this.w ? 26 : 9, r() < .5 ? 0xb4c49a : 0xa8b98e); },
  /* cinders from the engine's stack; brighter work when it is braking */
  train(T, dt) { if (T.v < 2) return; let n = dt * (Day.dark ? 26 : 7); while (Math.random() < n--) this.w.put(MOTE.ember, T.x - 2.1, TRACK_Y + 4.5, TRACK_Z, T.v * .45 + (Math.random() - .5) * 2, 4 + Math.random() * 3, (Math.random() - .5) * 2, .02 + Math.random() * .02, 1.4 + Math.random() * 1.8); if (T.hard) for (let i = 0; i < 2; i++) this.sparks(T.x - 3 - Math.random() * 9, TRACK_Y + .1, TRACK_Z + (Math.random() < .5 ? .8 : -.8), T.v * 1.2, 0, 1, 1.5); },
  /* the ordinary business of the air: leaves and petals under the trees, specks in the sun, fireflies after dark */
  step(dt, cam, cars) {
    const w = this.w, p = cam.position, r = Math.random; if (!w) return; if (this.at && Math.hypot(p.x - this.at[0], p.z - this.at[1]) > 60) { w.clear(); this.look = 0; this.first = true; } this.at = [p.x, p.z];
    if ((this.look -= dt) <= 0) { this.look = .5; this.near = Plants.all.filter(t => Math.abs(t.x - p.x) < 40 && Math.abs(t.z - p.z) < 40); for (let i = 0; i < w.use; i++) if (w.home[i] && w.life[i] > 0) { const dx = w.x[i] - p.x, dz = w.z[i] - p.z; if (dx * dx + dz * dz > (w.kind[i] === 6 ? 250 : 2600)) { w.life[i] = 0; w.count--; } } }
    const most = w.use * .55, want = Math.min(most, this.near.length * 16 + (Day.dark ? 170 : 60)); let left = this.first ? 400 : 5; this.first = false;
    while (w.count < want && left-- > 0) {
      const t = this.near.length && r() < .8 ? this.near[r() * this.near.length | 0] : null;
      if (t) { const a = r() * TAU, d = Math.sqrt(r()) * 5.5 * t.k, high = left < 5 && r() < .4, x = t.x + Math.cos(a) * d, z = t.z + Math.sin(a) * d, petal = t.kind === 'bloom', c = petal ? 0xf6d3c8 : r() < .3 ? 0xb99a3e : r() < .5 ? 0x9a6a34 : 0x7f9a44; const i = w.put(MOTE.leaf, x, high ? t.y + t.top * (.4 + r() * .5) : w.floor(x, z) + .02, z, 0, 0, 0, petal ? .03 + r() * .02 : .06 + r() * .05, 14 + r() * 30, c, 1); if (!high) w.rest[i] = 1; }
      else if (Day.dark) { const d = cam.getWorldDirection(_md), a = Math.atan2(d.x, d.z) + (r() - .5) * 2.2, l = 5 + r() * 42, x = p.x + Math.sin(a) * l, z = p.z + Math.cos(a) * l; /* mostly ahead, where they are seen */ World.footing(x, z, _mg); if (_mg.surf === 'field' || _mg.surf === 'grass') w.put(MOTE.fly, x, _mg.y + .4 + r() * 1.6, z, 0, 0, 0, .045, 8 + r() * 12, 0xffffff, 1); }
      else { const d = cam.getWorldDirection(_md), a = 2.5 + r() * 9; w.put(MOTE.dust, p.x + d.x * a + (r() - .5) * 9, p.y + d.y * a + (r() - .5) * 5, p.z + d.z * a + (r() - .5) * 9, 0, 0, 0, .006 + r() * .008, 3 + r() * 5, 0xffffff, 1); }
    }
    w.still = Game.calm; w.step(dt, cars);
  }
};
const _mg = {}, _md = new THREE.Vector3();
