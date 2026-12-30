'use strict';
/* A city nobody drew. Streets are laid out in blocks, each block is cut into lots, and every lot gets a building whose height depends on
   how near it is to the middle of town. Anything tall has to step back as it rises, which is what the zoning laws of the time asked for
   and why the towers of 1934 look the way they do. The streets, the shops and the windows are worked out in the paint, and after dark
   somebody is always up. What stands and moves in the streets is in streets.js.
   x0 to z1: the edges. gx, gz: the middle of the first block. px, pz: from one block to the next. bw, bd: how large a block is, walls and all. */
const CITY = { x0: 1286, x1: 2258, z0: -1606, z1: -664, y: 2.2, gx: 1348, gz: -1555, nx: 9, nz: 11, px: 106, pz: 84, bw: 88, bd: 66, kerb: .16, cx: 1610, cz: -1010, park: [1560, -799], heart: [1560, -883] };

const City = {
  blocks: [], tops: [], fronts: [],
  /* the map of how high everything stands: 512 by 512 places, 2 metres apart. T: how high the shadows stand, D: what the paint asks */
  N: 512, X: 1240, Z: -1660, S: 1060 / 512,
  /* laid out before anything is planted or paved */
  plan() {
    const C = CITY, n = this.N; for (let i = 0; i < C.nx; i++) for (let j = 0; j < C.nz; j++) this.blocks.push([C.gx + i * C.px, C.gz + j * C.pz]);
    const [a, b] = this.A, [c, d] = this.B, l = Math.hypot(c - a, d - b); this.way = { l, x: (c - a) / l, z: (d - b) / l, yaw: Math.atan2(c - a, d - b) };
    this.H = new Float32Array(n * n); this.T = new Float32Array(n * n); this.G = new Float32Array(n * n * 2); this.D = new Uint16Array(n * n * 2);
  },
  /* the middle of a street: the one before column i of blocks, or before row j */
  sx: i => CITY.gx - 53 + i * CITY.px, sz: j => CITY.gz - 42 + j * CITY.pz,
  /* something this high stands here */
  raise(x, z, w, d, h) { const n = this.N, S = this.S, f = (v, o) => clamp(Math.round((v - o) / S - .5), 0, n), H = this.H; for (let j = f(z - d / 2, this.Z); j < f(z + d / 2, this.Z); j++) for (let i = f(x - w / 2, this.X); i < f(x + w / 2, this.X); i++) if (H[j * n + i] < h) H[j * n + i] = h; },

  paint() {
    /* walls and ground have a shader each: together they are the longest thing in the game to build, and two can be built at the same time */
    this.mat = pbr({ vertexColors: true, look: { key: 'city', dry: true, wall: true, common: this.LIB, color: 'cityOn(vO, oN, diffuseColor.rgb, rough, h);', lit: 'reflectedLight.indirectDiffuse += cityLit;' } });
    this.pave = pbr({ vertexColors: true, look: { key: 'street', common: this.GROUND, color: 'if (oN.y > .9) groundOn(vO, diffuseColor.rgb, rough, h, wet); else diffuseColor.rgb *= .8 + .3 * vn2(vO.xz * .9 + vO.y);' } });
  },
  build(scene) {
    const r = rng(1931), b = new Batch(), floor = new Batch(), C = CITY, K = C.y + C.kerb, S = h => made('stone', h), B = h => made('brick', h);
    const LIME = [0xd8cdb4, 0xcabfa6, 0xe0d6c0, 0xbfb49c, 0xc9b48e], CLAY = [0xa4573a, 0x8a4630, 0xb57a52, 0xc39a6c, 0x7a4636], ROOF = 0x54524c;
    floor.box((C.x0 + C.x1) / 2, C.y - 3, (C.z0 + C.z1) / 2, C.x1 - C.x0, 3, C.z1 - C.z0, S(0x8c877c)); b.box((C.x0 + C.x1) / 2, C.y - 3.3, (C.z0 + C.z1) / 2, C.x1 - C.x0 + .06, 3, C.z1 - C.z0 + .06, S(0x8c877c)); /* the second one is the wall of the quay under it */
    /* a stepped tower: base, shaft, two or three setbacks, and something on top */
    const tower = (x, z, w, d, H, c, t) => {
      let y = K, k = 1; const n = H > 105 ? 4 : H > 58 ? 3 : 2, cuts = [.3 + r() * .16, .62 + r() * .12, .84 + r() * .06, 1], trim = shade(c, .16);
      for (let i = 0; i < n; i++) { const top = C.y + H * (i === n - 1 ? 1 : cuts[i] * (n < 4 ? .55 + .45 * (i + 1) / n + .1 : 1)), h = Math.max(4, top - y); b.box(x, y, z, w * k, h, d * k, c); b.box(x, y + h - .9, z, w * k + .9, 1.1, d * k + .9, trim); y += h; this.raise(x, z, w * k, d * k, y - C.y); k *= .74 + r() * .08; }
      const W = w * k, D = d * k; if (t < .34) { b.add(GEO.cyl(4), made('brass', 0x7fae98), x, y + H * .06, z, Math.min(W, D) * .72, H * .12, Math.min(W, D) * .72, 0, Math.PI / 4); this.tops.push([x, y + H * .13 + 2, z]); b.cyl(x, y + H * .1, z, .5, H * .09, PAL.chrome, 5, .2); }
      else if (t < .68) { for (let i = 0; i < 4; i++) { const q = 1 - i * .23; b.box(x, y + i * 4.4, z, W * q, 4.6, D * q, i % 2 ? trim : c); } b.cyl(x, y + 17, z, .8, H * .2, PAL.steel, 6, .15); this.tops.push([x, y + 17 + H * .2, z]); }
      else { b.box(x, y, z, W * .8, 5, D * .8, trim); b.box(x, y + 5, z, W * .5, 4, D * .5, S(ROOF)); this.tops.push([x, y + 10, z]); }
    };
    const low = (x, z, w, d, H, c) => { this.raise(x, z, w, d, H); b.box(x, K, z, w, H - C.kerb, d, c); b.box(x, C.y + H - .5, z, w + .7, .9, d + .7, shade(c, .18)); if (r() < .5) b.box(x + (r() - .5) * w * .4, C.y + H, z + (r() - .5) * d * .4, 4, 3, 4, S(ROOF)); if (H > 18 && r() < .42) { const u = x + (r() - .5) * w * .5, v = z + (r() - .5) * d * .5, y = C.y + H; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([p, q]) => b.cyl(u + p * 1.2, y, v + q * 1.2, .14, 3, PAL.iron, 4)); b.cyl(u, y + 3, v, 1.9, 3.6, made('wood', 0x7a5a3e), 9); b.cyl(u, y + 6.6, v, 2, 1.3, made('iron', 0x59636a), 9, .05); } };
    let block; /* the one being built on: whatever side of a lot lies on its edge is a front, with shops */
    const front = (x, z, w, d, H) => { const [u, v] = block; [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([p, q]) => { const e = p ? (x - u) * p + w / 2 - C.bw / 2 : (z - v) * q + d / 2 - C.bd / 2; if (Math.abs(e) < .6) this.fronts.push({ x: x + p * w / 2, z: z + q * d / 2, p, q, len: p ? d : w, H }); }); };
    const lots = (x, z, w, d, deep) => { if (deep && (w > 46 || (w > 24 && r() < .8)) && w >= d * .7) { const k = .4 + r() * .2; lots(x - w / 2 + w * k / 2, z, w * k, d, deep - 1); lots(x + w / 2 - w * (1 - k) / 2, z, w * (1 - k), d, deep - 1); return; } if (deep && d > 40) { const k = .42 + r() * .16; lots(x, z - d / 2 + d * k / 2, w, d * k, deep - 1); lots(x, z + d / 2 - d * (1 - k) / 2, w, d * (1 - k), deep - 1); return; }
      const m = Math.hypot(x - C.cx, (z - C.cz) * 1.1), core = Math.exp(-Math.pow(m / 235, 2)), mid = Math.exp(-Math.pow(m / 430, 2)), u = r(), H = 9 + 13 * r() + mid * 34 * r() + core * (34 + 148 * Math.pow(u, 1.5)), c = core > .25 && r() < .72 ? S(pick(r, LIME)) : B(pick(r, CLAY)), tall = H > 46 && Math.min(w, d) > 15; tall ? tower(x, z, w - .6, d - .6, H, c, r()) : low(x, z, w - .4, d - .4, Math.min(H, 44), c); front(x, z, w - .5, d - .5, tall ? H : Math.min(H, 44)); };
    const is = ([x, z], [u, v]) => x === u && z === v; for (const q of this.blocks) { const [u, v] = block = q; floor.box(u, C.y, v, C.bw + 5, C.kerb, C.bd + 5, S(0xbdb6a4)); if (is(q, C.park)) b.box(u, C.y, v, C.bw, C.kerb + .05, C.bd, PAL.moss); else if (is(q, C.heart)) this.great(b, u, v, S); else { lots(u, v, C.bw, C.bd, 3); World.wall(u, v, C.bw - .5, C.bd - .5); } }
    /* the waterfront: a stone quay, piers with sheds, and a grain dock */
    for (let i = 0; i < 9; i++) { const z = C.z1 - 70 - i * 98, x = 1236 + 40 * Math.sin(z * .009 + .4); b.box(x + 38, LAKE_Y - 6, z, 8, 9.4, 98, S(0x9a9384)); if (i % 2) { const l = 74 + r() * 40; b.box(x + 34 - l / 2, LAKE_Y + 1.5, z, l, 1, 17, made('wood', 0x7a6248)); for (let k = 0; k < l; k += 9) [-7, 7].forEach(q => b.cyl(x + 34 - k, LAKE_Y - 8, z + q, .35, 9.6, made('wood', 0x4a3a2a), 5)); b.box(x + 38 - l / 2, LAKE_Y + 2.5, z, l * .72, 6.5, 12, B(pick(r, CLAY))); b.gable(x + 38 - l / 2, LAKE_Y + 9, z, l * .74, 3, 13, made('shingle', 0x59606a)); } }
    [b.mesh(this.mat, false), floor.mesh(this.pave, false)].forEach(m => { m.receiveShadow = true; scene.add(m); }); this.span(scene); this.soften(); Streets.build(scene);
    this.tops.sort((a, b) => b[1] - a[1]).slice(0, 7).forEach(([x, y, z]) => Glow.lamp(x, y, z, 2.6, 0xff4a30)); /* a red lamp on the tallest, for airplanes */ for (let i = 0; i < 9; i++) Glow.lamp(1262 + 40 * Math.sin((C.z1 - 70 - i * 98) * .009 + .4), 6, C.z1 - 70 - i * 98, 5);
  },
  /* the tallest one, where everybody meets, with a square of its own */
  great(b, x, z, S) {
    const c = S(0xe4dac4), t = S(0xf0e8d6), y0 = CITY.y + CITY.kerb; let y = y0; [[40, 34, 34], [32, 27, 62], [25, 21, 48], [17, 14, 26], [10, 9, 12]].forEach(([w, d, h]) => { b.box(x, y, z, w, h, d, c); b.box(x, y + h - 1.2, z, w + 1.2, 1.6, d + 1.2, t); [-1, 1].forEach(s => { b.box(x + s * w * .32, y, z, w * .1, h + 2.6, d + 1, t); b.box(x, y, z + s * d * .32, w + 1, h + 2.6, d * .1, t); }); y += h; this.raise(x, z, w, d, y - CITY.y); });
    b.add(GEO.cyl(8), made('brass', 0x8fbfa8), x, y + 9, z, 5, 18, 5); b.cyl(x, y + 16, z, .7, 26, PAL.chrome, 6, .1); this.tops.push([x, y + 42, z]); World.wall(x, z, 41, 35); this.fronts.push({ x, z: z + 17, p: 0, q: 1, len: 40, H: 180, great: 1 });
  },

  /* ================= sun and shade in the streets ================= */
  /* once: how built-up it is round every place, which is how much of the open sky is hidden there */
  soften() {
    const n = this.N, R = 9, a = this.H.slice(), q = new Float32Array(n * n), run = (s, t, di, dj) => { for (let j = 0; j < n; j++) { let sum = 0; for (let i = -R; i < n; i++) { const p = i + R, o = i - R - 1; if (p < n) sum += s[j * dj + p * di]; if (o >= 0) sum -= s[j * dj + o * di]; if (i >= 0) t[j * dj + i * di] = sum / (R * 2 + 1); } } };
    run(a, q, 1, n); run(q, a, n, 1); run(a, q, 1, n); run(q, a, n, 1); for (let i = 0; i < n * n; i++) this.G[i * 2 + 1] = a[i] + 1e-3;
    const t = this.tex = new THREE.DataTexture(this.D, n, n, THREE.RGFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; AIR.town.value = t; AIR.townK.value.set(this.X, this.Z, 1 / (n * this.S), 1);
  },
  /* once for every place of the sun: how high the shadows stand. One walk across the map, away from the sun and a row at a time: whatever was passed throws a shadow that sinks as it goes. A thing is in the sun if it is higher than the shadow where it is */
  cast(d) {
    if (!this.tex || this.sun && Math.abs(d.x - this.sun[0]) + Math.abs(d.y - this.sun[1]) + Math.abs(d.z - this.sun[2]) < .004) return; this.sun = [d.x, d.y, d.z];
    const n = this.N, H = this.H, T = this.T, G = this.G, U = new Uint32Array(G.buffer), D = this.D, big = Math.abs(d.x) > Math.abs(d.z), m = Math.max(Math.abs(d.x), Math.abs(d.z), 1e-4), o = (big ? d.z : d.x) / m, up = (big ? d.x : d.z) > 0 ? 1 : -1, fall = this.S * d.y / m, di = big ? 1 : n, dj = big ? n : 1, j0 = Math.floor(o), f = o - j0;
    for (let e = 0, i = up > 0 ? n - 1 : 0; e < n; e++, i -= up) for (let j = 0; j < n; j++) {
      const p = i * di + j * dj, q = p + up * di + j0 * dj, a = e && j + j0 >= 0 && j + j0 < n ? T[q] : 0, b = e && j + j0 + 1 >= 0 && j + j0 + 1 < n ? T[q + dj] : 0, s = Math.max(0, a + (b - a) * f - fall); G[p * 2] = s; T[p] = Math.max(s, H[p]);
    }
    for (let i = 0; i < n * n * 2; i++) D[i] = G[i] > .001 ? (U[i] >> 13) - 114688 : 0; this.tex.needsUpdate = true;
  },

  /* ================= the bridge: from the landing to the foot of the city, hung from two towers ================= */
  A: [738, -640], B: [1296, -757], LOW: ISLE.y + .02, DECK: 11, W: 6.6,
  at(t, o = 0) { const [a, b] = this.A, [c, d] = this.B, w = this.way; return { x: lerp(a, c, t) - w.z * o, z: lerp(b, d, t) + w.x * o, y: this.deck(t), l: w.l, yaw: w.yaw }; },
  deck(t) { return t < .5 ? lerp(this.LOW, this.DECK, smooth(0, .3, t)) + 2.2 * smooth(.2, .5, t) : lerp(CITY.y + .02, this.DECK, smooth(1, .72, t)) + 2.2 * smooth(.8, .5, t); },
  /* how far along it a place is (0 to 1), and how far to the side */
  along(x, z) { const w = this.way, u = x - this.A[0], v = z - this.A[1]; return [(u * w.x + v * w.z) / w.l, v * w.x - u * w.z]; },
  span(scene) {
    const b = new Batch(), G = made('paint', 0xa8432c), D = made('stone', 0xa7a294), n = 88, T = [.27, .73], W = this.W, top = 58, { l: L, yaw } = this.way, len = L / n;
    for (let i = 0; i < n; i++) { const t = (i + .5) / n, p = this.at(t), q = this.deck((i + 1) / n) - this.deck(i / n), a = -Math.atan2(q, len); b.at(p.x, p.y, p.z, yaw); b.box(0, -.5, 0, W * 2, .5, len + .25, D, 0, a); b.box(0, -.01, 0, .16, .02, len * .5, made('paint', 0xe8dcae), 0, a); [-1, 1].forEach(s => { b.box(s * W, -1.9, 0, .5, 1.9, len + .3, G, 0, a); b.box(s * W, .95, 0, .14, .12, len + .3, G, 0, a); b.box(s * W, .45, 0, .08, .08, len + .3, G, 0, a); b.box(s * W, 0, 0, .12, 1, .12, G); }); b.end(); if (t < T[0] - .02 && i % 3 === 1 || t > T[1] + .02 && i % 3 === 1) { b.at(p.x, 0, p.z, yaw); const h = p.y - 1.8 - (LAKE_Y - 9); if (p.y > CITY.y + 1.4 || t < .5) [-1, 1].forEach(s => b.box(s * (W - 1.4), LAKE_Y - 9, 0, 1.6, h, 1.6, D)); b.end(); } }
    /* towers in the taste of the time: stepped legs, and three portals */
    T.forEach(t => { const p = this.at(t); b.at(p.x, 0, p.z, yaw); b.box(0, LAKE_Y - 9, 0, W * 2 + 11, 11.4, 11, D); [-1, 1].forEach(s => { b.box(s * (W + 1.6), LAKE_Y + 2, 0, 3, 30, 4.4, G); b.box(s * (W + 1.6), LAKE_Y + 32, 0, 2.5, 18, 3.6, G); b.box(s * (W + 1.6), LAKE_Y + 50, 0, 2, 14, 2.8, G); b.ball(s * (W + 1.6), LAKE_Y + 65, 0, 1.1, 1.4, 1.1, made('brass', 0xe0b860), 1); }); [[24, 5], [40, 4], [58, 3.4]].forEach(([y, h]) => { b.box(0, LAKE_Y + y, 0, W * 2 + 3.2, h, 2.2, G); b.box(0, LAKE_Y + y - .6, 0, W * 2 + 3.2, .7, 2.9, G); }); b.end(); Glow.lamp(p.x, LAKE_Y + 69, p.z, 2.4, 0xff4a30); });
    /* the cables, each a parabola between the tower tops, and the hangers that carry the road */
    const high = t => { const y0 = LAKE_Y + 63; if (t < T[0]) return lerp(this.deck(0) + 1, y0, Math.pow(t / T[0], 1.35)); if (t > T[1]) return lerp(this.deck(1) + 1, y0, Math.pow((1 - t) / (1 - T[1]), 1.35)); const u = (t - T[0]) / (T[1] - T[0]) * 2 - 1; return lerp(this.DECK + 6, y0, u * u); };
    [-1, 1].forEach(s => { const o = s * (W + 1.2); for (let i = 0; i < n; i++) { const a = this.at(i / n, o), c = this.at((i + 1) / n, o), y = high(i / n), e = high((i + 1) / n); b.bar(a.x, y, a.z, c.x, e, c.z, .32, G, 5); if (i && y > a.y + 2) b.bar(a.x, a.y, a.z, a.x, y, a.z, .07, G, 4); } });
    for (let i = 3; i < n; i += 6) [-1, 1].forEach(s => { const p = this.at(i / n, s * (W - .1)); b.cyl(p.x, p.y, p.z, .08, 5.2, PAL.iron, 6); b.ball(p.x, p.y + 5.4, p.z, .32, .32, .32, lit(2, 0xf6e6b8), 1); if (s > 0) Glow.lamp(p.x, p.y + 5.4, p.z, 3); });
    this.bridge = b.mesh(MAT.vc, true); scene.add(this.bridge);
    for (let i = 0; i < 24; i++) [-1, 1].forEach(s => { const p = this.at((i + .5) / 24, s * W); World.wall(p.x, p.z, .4, L / 24 + .2, yaw, 'rail').tall = 1.1; });
  },

  /* ================= for whoever drives here ================= */
  /* on the bridge, or inside the wall round the city */
  has(x, z, m = 0) { if (z > -580 || x < 700) return false; if (World.cityD(x, z) > -m) return true; const [t, o] = this.along(x, z); return t > -.01 && t < 1.01 && Math.abs(o) < this.W + 3 + m; },
  foot(x, z, o) {
    const [t, s] = this.along(x, z); if (t > -.01 && t < 1.012 && Math.abs(s) < this.W) { o.on = null; o.surf = 'slab'; o.step = 0; o.y = this.deck(clamp(t, 0, 1)); return true; }
    const C = CITY; if (World.cityD(x, z) < 0) return false; o.on = null; o.surf = 'slab'; o.step = 0; o.y = C.y;
    const i = Math.floor((x - C.gx + 53) / C.px), j = Math.floor((z - C.gz + 42) / C.pz); if (i < 0 || j < 0 || i >= C.nx || j >= C.nz) return true; const u = Math.abs(x - C.gx - i * C.px), v = Math.abs(z - C.gz - j * C.pz); if (u > 46.5 || v > 35.5) return true;
    o.step = C.kerb; o.surf = 'walk'; if (C.gx + i * C.px === C.park[0] && C.gz + j * C.pz === C.park[1] && u < 44 && v < 33 && !Streets.path(u, v)) { o.step += .05; o.surf = 'grass'; } o.y += o.step; return true;
  },
  /* the nearest place in a lane of a street, or on the bridge, facing more or less the way the car was */
  lane(x, z, yaw, back = 0) {
    const C = CITY, [t, s] = this.along(x, z), go = a => (Math.cos(a - yaw) >= 0 ? a : a + Math.PI); if (World.cityD(x, z) < -6 && t < 1.02) { const a = go(this.way.yaw), k = a === this.way.yaw ? 1 : -1, p = this.at(clamp(t - k * back / this.way.l, .015, .985), 2.6 * k); return { x: p.x, z: p.z, yaw: a }; }
    const i = clamp(Math.round((x - this.sx(0)) / C.px), 0, C.nx), j = clamp(Math.round((z - this.sz(0)) / C.pz), 0, C.nz), a = this.sx(i), b = this.sz(j), ns = Math.abs(x - a) < Math.abs(z - b), w = go(ns ? 0 : Math.PI / 2), f = [Math.sin(w), Math.cos(w)], o = 2.5;
    return { x: (ns ? a : clamp(x, C.x0 + 8, C.x1 - 8)) - f[1] * o - f[0] * back, z: (ns ? clamp(z, C.z0 + 8, C.z1 - 8) : b) + f[0] * o - f[1] * back, yaw: w };
  },

  /* ================= the paint: streets, walks, shops with rooms behind the glass, and windows ================= */
  GROUND: `
  void groundOn(vec3 p, inout vec3 c, inout float rough, inout float h, inout float wet) {
    bool low = p.y < ${(CITY.y + .08).toFixed(2)}; vec4 k = cellAt(p.xz); float px = max(length(dFdx(p.xz)), length(dFdy(p.xz))), n1 = vn2(p.xz * .15 + 3.7), n2 = vn2(p.xz * .71), n3 = vn2(p.xz * 3.3), n4 = vn2(p.xz * 11.), n5 = vn2(p.xz * 25.); /* five grains, from puddle to pebble, have to do for everything */
    if (!low || abs(k.x) < 46.5 && abs(k.y) < 35.5) { /* paving stones, with granite at the edge */
      vec2 q = p.xz / 1.45, f = abs(fract(q) - .5); float near = 1. - smoothstep(.02, .14, px), joint = smoothstep(.5 - .012 - px * .5, .5 - .003, max(f.x, f.y)) * near, e = max(abs(k.x) - 46.18, abs(k.y) - 35.18);
      c = e > 0. && e < .4 ? vec3(.45, .43, .39) * (.9 + .2 * n3) : vec3(.37, .34, .285) * (.65 + .18 * r21(floor(q)) + .22 * n2 + .12 * (n3 - .5) * near + .06); c *= 1. - .42 * joint; h = -.005 * joint + .0015 * near * n5; rough = .84; return;
    }
    /* the street. o: out from its middle, u: from the middle of the next crossing, s: along it */
    vec2 a = vec2(53., 42.) - abs(k.xy); bool ns = a.x < a.y; float o = ns ? a.x : a.y, u = ns ? a.y : a.x, s = ns ? p.z : p.x, near = 1. - smoothstep(.015, .11, px), far = 1. - smoothstep(.25, 1.4, px), lane = abs(o - 2.4), rut = (lane - .72) * 3.2;
    c = vec3(.2, .188, .17) * (.72 + .34 * n1 + .2 * n3 + .16 * (n4 - .5) * near); if (u > 6.5) c *= 1. + .17 * exp(-rut * rut) - .22 * exp(-lane * lane * 5.);
    c *= 1. - .24 * step(.9, r21(floor(vec2(o * .31 + 40., s * .17)))); c *= 1. - .45 * near * smoothstep(.014, .004, abs(vn2(p.xz * 1.1 + 5.) + .12 * n4 - .56)) * smoothstep(.48, .36, n1); /* patches, and cracks here and there */ c *= 1. - .3 * near * smoothstep(.05, .02, abs(abs(fract(s / 7.3 + .1 * n2) - .5) * 7.3 - 3.6)); /* and seams of tar */ h = (.004 * n3 + .003 * n5) * near; rough = .9;
    /* paint: a line down the middle, and where people cross */
    float w = px * .6 + .01, line = (1. - smoothstep(.07, .07 + w, o)) * step(11.6, u) * (u < 23. ? 1. : step(fract(s / 9.), .4)); if (o < 6.2) line = max(line, 1. - smoothstep(.1, .1 + w, min(abs(u - 8.1), abs(u - 10.9)))); c = mix(c, vec3(.6, .57, .48), line * smoothstep(0., .33, n3) * .8 * far);
    /* a manhole in some of them */
    float r = length(vec2((ns ? k.x : k.y) > 0. ? o - 1.2 : 9., abs(u - 21.))); if (r < .42 && r21(k.zw + (ns ? 3. : 7.)) < .6) { c = vec3(.07, .066, .06); rough = .5; h = .012 * step(.5, fract(r * 13.)) * near; }
    /* rain that has not dried: along the gutters, and in every hollow; more of it at night */
    float pool = n1 * .6 + n2 * .3 + n3 * .1 + .1 * smoothstep(4.4, 6.4, o) + .07 * uGlow, damp = smoothstep(.53, .66, pool); wet = smoothstep(.655, .685, pool); c *= (1. - .3 * smoothstep(5.6, 6.5, o)) * (1. - .45 * damp); rough = mix(rough, .3, damp * .75); h *= 1. - wet;
  }
`,
  LIB: `
  vec3 cityLit;
  vec3 shopCol(float s) { return s < .18 ? vec3(.02, .07, .05) : s < .36 ? vec3(.15, .022, .02) : s < .5 ? vec3(.016, .016, .018) : s < .66 ? vec3(.5, .41, .26) : s < .82 ? vec3(.02, .04, .1) : vec3(.12, .06, .03); }
  /* a room behind a pane: the line of sight goes on until it meets the back, a side, the floor or the ceiling.
     q: where on the pane, from its middle. s: half the size of the room. d: the way you look: along the wall, up, and in */
  vec3 roomIn(vec2 q, vec2 s, float deep, vec3 d, float id, float shop) {
    vec3 k = vec3((d.x > 0. ? s.x - q.x : s.x + q.x) / max(abs(d.x), 1e-3), (d.y > 0. ? s.y - q.y : s.y + q.y) / max(abs(d.y), 1e-3), deep / d.z); float t = min(k.x, min(k.y, k.z)); vec3 p = vec3(q, 0.) + d * t;
    vec3 w = mix(vec3(.62, .5, .34), mix(vec3(.5, .2, .13), vec3(.25, .38, .34), step(.5, fract(id * 17.))), step(.35, fract(id * 7.))), c = w * .8;
    if (t == k.y) c = d.y > 0. ? vec3(.7, .66, .56) : vec3(.24, .15, .09) * (.7 + .5 * step(.5, fract((p.x + floor(p.z)) * .5)));
    else if (t == k.z && shop > .5) { vec2 g = vec2(p.x / .36, (p.y + s.y) / .54); vec3 n = vec3(h21(floor(g) + id * 9.), h21(floor(g) + id * 9. + 31.), h21(floor(g) + id * 9. + 77.)); c = mix(vec3(.09, .05, .03), mix(w, n, .7), step(.14, fract(g.y)) * step(.1, fract(g.x))); if (p.y > s.y * .5) c = w; }
    else if (t == k.x && shop > .5) { float g = fract((p.y + s.y) / .54); vec3 n = vec3(h21(vec2(floor(p.z / .3), floor((p.y + s.y) / .54)) + id * 7.)); c = p.y > s.y * .5 ? w * .8 : mix(vec3(.1, .06, .035), mix(w, n * vec3(.7, .5, .4), .55), step(.14, g)); }
    if (shop > .5) { /* and what stands in the window: boxes, dress forms, hats on stands */
      float t1 = .75 / d.z; if (t1 < t) { vec2 g = q + d.xy * t1; float u = g.x / .7 + id * 3., a = h21(vec2(floor(u), id * 91.)), x = (fract(u) - .5) * .7, y = g.y + s.y - .5; vec3 n = mix(vec3(.72, .66, .55), vec3(fract(a * 5.3), fract(a * 9.1), fract(a * 15.7)) * .75, .75);
        float r = a < .36 ? step(y, .22 + a) * .2 : a < .72 ? (y < .32 ? .02 : y < 1.02 ? .1 + .09 * abs(cos((y - .32) * 3.4)) : y < 1.14 ? .045 : 0.) : (y < .5 ? .015 : y < .56 ? .17 : y < .68 ? .095 : 0.);
        if (g.y + s.y < .5) { c = vec3(.16, .09, .05) * (.8 + .4 * step(.06, .5 - g.y - s.y)); t = t1; p.z = .75; } else if (abs(x) < r && a > .1) { c = n * (1. - .5 * abs(x) / max(r, .01)); p.z = .75; } } }
    return c * (.4 + .8 * exp(-p.z * .24)) * (.65 + .35 * smoothstep(-s.y, s.y, p.y));
  }
  void cityOn(vec3 p, vec3 n, inout vec3 c, inout float rough, inout float h) {
    cityLit = vec3(0.); bool plainWall = vS.w < 1.5 && vS.w > .5 || vS.w > 3.5 && vS.w < 4.5;
    if (vS.w > 5.5 && vS.w < 6.5) { /* striped awnings */ float u = abs(n.x) > abs(n.z) ? p.z : p.x; c = mix(c, vec3(.78, .72, .58), step(.5, fract(u / 1.04))) * (.85 + .15 * vn2(p.xz * 6.)); return; }
    laid(vS.w, p, n, c, rough, h); if (abs(n.y) > .5 || !plainWall || p.y < ${(CITY.y + CITY.kerb).toFixed(2)}) return;
    vec4 b = cellAt(p.xz); if (abs(b.x) > 44.2 || abs(b.y) > 33.2 || b.z < 0. || b.w < 0. || b.z > ${CITY.nx - 1}. || b.w > ${CITY.nz - 1}. || b.z == ${(CITY.park[0] - CITY.gx) / CITY.px}. && b.w == ${(CITY.park[1] - CITY.gz) / CITY.pz}.) return; /* shops and windows are for houses: not for the wall, the piers and the park */
    bool xw = abs(n.x) > abs(n.z); float u = xw ? p.z : p.x, y = p.y - ${(CITY.y + CITY.kerb).toFixed(2)}, px = max(fwidth(u), fwidth(y)); vec3 v = normalize(p - cameraPosition), d = vec3(xw ? v.z : v.x, v.y, max(-dot(v, n), .05)), day = uAmb * .42, beam = vec3(0.); bool near = uFine > .5 && px < .16, shop = y < 4.6; vec4 at = vec4(0.); float who = 0.; /* where on the pane, how large the room is, whose it is, and how much of it is seen */
    if (shop) { /* posts, a painted front with a sign board, glass, and a door */
      float id = shopAt(p + n * .6), f = (fract(u / 5.2) - .5) * 5.2, e = px * .7 + .004, kind = fract(id * 57.3), dr = f - (kind < .4 ? 0. : kind < .7 ? 1.55 : -1.55), door = 1. - smoothstep(.6, .6 + e, abs(dr)), post = smoothstep(2.3 - e, 2.3 + e, abs(f)), on = step(.3, fract(id * 91.7)); vec3 coat = shopCol(id);
      float base = mix(.62, .22, door), pane = (1. - post) * smoothstep(base - e, base + e, y) * (1. - smoothstep(3.36 - e, 3.36 + e, y)); /* bars between the panes, round the door, and across under the top lights */
      float bars = max(max(1. - smoothstep(.035, .035 + e, abs(abs(dr) - .62)), (1. - door) * (1. - smoothstep(.02, .02 + e, abs(abs(f) - 1.1)))), 1. - smoothstep(.04, .04 + e, abs(y - 2.66))); pane *= 1. - bars * smoothstep(.5, .1, px);
      vec3 front = coat * (.85 + .3 * vn2(vec2(u * 3., y * 9.))); float gold = (1. - smoothstep(.018, .018 + e, min(abs(y - 3.5), abs(y - 4.24)))) * (1. - post); front = mix(front, vec3(.62, .45, .16), gold); float top = smoothstep(4.3 - e, 4.3 + e, y); c = mix(front, c * 1.05, max(post, top)); rough = mix(.42, rough, max(post, top)); h *= max(post, top);
      beam = (day * .8 + vec3(1., .8, .56) * (.1 + uGlow * on * 1.7)) * pane; if (px < .5 && uFine > .5) { at = vec4(f, y - 1.85, 2.55, 1.8); who = id; } else cityLit = vec3(.3, .24, .17) * beam; c = mix(c, vec3(.012), pane); rough = mix(rough, .05, pane);
    } else {
    vec2 g = vec2(u / 3.05, (y - 4.6) / 3.7), id = floor(g), f = (fract(g) - .5) * vec2(3.05, 3.7), e = vec2(.76, 1.15), bl = floor(p.xz / 31.) + 64.; float far = smoothstep(.9, 3., px); vec2 k = smoothstep(e + px * .7 + .002, e - px * .7 - .002, abs(f)); float win = k.x * k.y, seed = r21(id + 7. * bl) + .003 * r21(id + 11. * bl), up = .08 + .52 * pow(r21(bl + floor(p.y / 23.)), 1.6), on = step(1. - up, seed) * (.45 + fract(seed * 37.)); /* some houses sit up late and some do not */
    c *= mix(1., .8 + .2 * smoothstep(1.5, .9, abs(f.x)), 1. - far); if (px < .35) c *= 1. + .3 * step(abs(f.x), .95) * step(e.y, -f.y) * step(-f.y, e.y + .16); /* a sill */
    vec3 glass = vec3(.03, .045, .05), glow = vec3(1., .66, .33) * on * 2.3 * uGlow; float shine = 1.;
    if (near && win > 0.) { /* the pane stands back in the wall, half of them have a blind down, and there is a room behind each */
      vec2 q = f + d.xy / d.z * .2, m = abs(q); float blind = e.y - 2.3 * .7 * fract(seed * 31.7) * step(.45, fract(seed * 5.3)); glass = vec3(.012); shine = 1.;
      if (m.x > e.x || m.y > e.y) { glass = c * .62; glow = vec3(0.); shine = 0.; } else if (m.x > e.x - .07 || m.y > e.y - .07 || abs(q.y) < .035) { glass = mix(vec3(.42, .38, .3), vec3(.05, .08, .07), step(.5, r21(bl + 4.))); glow = vec3(0.); shine = 0.; }
      else if (q.y > blind) { glass = vec3(.34, .3, .21); glow *= .3; shine = .3; } else { beam = (day + vec3(1., .72, .42) * on * 3.2 * uGlow) * win; glow = vec3(0.); at = vec4(q, 1.5, 1.75); who = seed; }
    }
    cityLit = near ? glow * win : vec3(1., .66, .33) * 2.3 * uGlow * mix(on * win, up * .25, far);
    win = mix(win, .31, far); c = mix(c, glass, win); rough = mix(rough, mix(.7, .07, shine), win); h *= 1. - win;
    }
    if (at.z > 0.) cityLit += beam * roomIn(at.xy, at.zw, shop ? 5.5 : 4., d, who, shop ? 1. : 0.);
  }`
};
