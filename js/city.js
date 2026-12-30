'use strict';
/* A city nobody drew. Streets are laid out in blocks, each block is cut into lots, and every lot gets a building whose height depends on
   how near it is to the middle of town. Anything tall has to step back as it rises, which is what the zoning laws of the time asked for
   and why the towers of 1934 look the way they do. The windows are worked out in the paint, and after dark somebody is always up. */
const CITY = { x0: 1290, x1: 2320, z0: -1600, z1: -660, y: 2.2, cx: 1610, cz: -1010, bw: 88, bd: 66, st: 18 };

const City = {
  blocks: [], tops: [],
  build(scene) {
    const r = rng(1931), b = new Batch(), C = CITY, S = h => made('stone', h), B = h => made('brick', h);
    const LIME = [0xd8cdb4, 0xcabfa6, 0xe0d6c0, 0xbfb49c, 0xc9b48e], CLAY = [0xa4573a, 0x8a4630, 0xb57a52, 0xc39a6c, 0x7a4636], ROOF = 0x54524c;
    b.box((C.x0 + C.x1) / 2, C.y - 3, (C.z0 + C.z1) / 2, C.x1 - C.x0, 3, C.z1 - C.z0, S(0x8c877c));
    /* a stepped tower: base, shaft, two or three setbacks, and something on top */
    const tower = (x, z, w, d, H, c, t) => {
      let y = C.y + .3, k = 1; const n = H > 105 ? 4 : H > 58 ? 3 : 2, cuts = [.3 + r() * .16, .62 + r() * .12, .84 + r() * .06, 1], trim = shade(c, .16);
      for (let i = 0; i < n; i++) { const top = C.y + H * (i === n - 1 ? 1 : cuts[i] * (n < 4 ? .55 + .45 * (i + 1) / n + .1 : 1)), h = Math.max(4, top - y); b.box(x, y, z, w * k, h, d * k, c); b.box(x, y + h - .9, z, w * k + .9, 1.1, d * k + .9, trim); y += h; k *= .74 + r() * .08; }
      const W = w * k, D = d * k; if (t < .34) { b.add(GEO.cyl(4), made('brass', 0x7fae98), x, y + H * .06, z, Math.min(W, D) * .72, H * .12, Math.min(W, D) * .72, 0, Math.PI / 4); this.tops.push([x, y + H * .13 + 2, z]); b.cyl(x, y + H * .1, z, .5, H * .09, PAL.chrome, 5, .2); }
      else if (t < .68) { for (let i = 0; i < 4; i++) { const q = 1 - i * .23; b.box(x, y + i * 4.4, z, W * q, 4.6, D * q, i % 2 ? trim : c); } b.cyl(x, y + 17, z, .8, H * .2, PAL.steel, 6, .15); this.tops.push([x, y + 17 + H * .2, z]); }
      else { b.box(x, y, z, W * .8, 5, D * .8, trim); b.box(x, y + 5, z, W * .5, 4, D * .5, S(ROOF)); this.tops.push([x, y + 10, z]); }
    };
    const low = (x, z, w, d, H, c) => { b.box(x, C.y + .3, z, w, H, d, c); b.box(x, C.y + H - .5, z, w + .7, .9, d + .7, shade(c, .18)); if (r() < .5) b.box(x + (r() - .5) * w * .4, C.y + H, z + (r() - .5) * d * .4, 4, 3, 4, S(ROOF)); if (H > 18 && r() < .42) { const u = x + (r() - .5) * w * .5, v = z + (r() - .5) * d * .5, y = C.y + H; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([p, q]) => b.cyl(u + p * 1.2, y, v + q * 1.2, .14, 3, PAL.iron, 4)); b.cyl(u, y + 3, v, 1.9, 3.6, made('wood', 0x7a5a3e), 9); b.cyl(u, y + 6.6, v, 2, 1.3, made('iron', 0x59636a), 9, .05); } };
    const lots = (x, z, w, d, deep) => { if (deep && (w > 46 || (w > 24 && r() < .8)) && w >= d * .7) { const k = .4 + r() * .2; lots(x - w / 2 + w * k / 2, z, w * k, d, deep - 1); lots(x + w / 2 - w * (1 - k) / 2, z, w * (1 - k), d, deep - 1); return; } if (deep && d > 40) { const k = .42 + r() * .16; lots(x, z - d / 2 + d * k / 2, w, d * k, deep - 1); lots(x, z + d / 2 - d * (1 - k) / 2, w, d * (1 - k), deep - 1); return; }
      const m = Math.hypot(x - C.cx, (z - C.cz) * 1.1), core = Math.exp(-Math.pow(m / 235, 2)), mid = Math.exp(-Math.pow(m / 430, 2)), u = r(), H = 9 + 13 * r() + mid * 34 * r() + core * (34 + 148 * Math.pow(u, 1.5)), c = core > .25 && r() < .72 ? S(pick(r, LIME)) : B(pick(r, CLAY)); H > 46 && Math.min(w, d) > 15 ? tower(x, z, w - .6, d - .6, H, c, r()) : low(x, z, w - .4, d - .4, Math.min(H, 44), c); };
    for (let x = C.x0 + 14; x + C.bw < C.x1; x += C.bw + C.st) for (let z = C.z0 + 12; z + C.bd < C.z1; z += C.bd + C.st) {
      const u = x + C.bw / 2, v = z + C.bd / 2; this.blocks.push([u, v, C.bw, C.bd]); b.box(u, C.y, v, C.bw + 5, .3, C.bd + 5, S(0xbdb6a4)); if (Math.hypot(u - C.cx + 210, v - C.cz - 40) < 50) { this.park = [u, v]; b.box(u, C.y + .3, v, C.bw, .1, C.bd, PAL.moss); continue; } lots(u, v, C.bw, C.bd, 3);
    }
    /* the tallest one, where everybody meets */
    { const x = C.cx + 4, z = C.cz + 6, c = S(0xe4dac4), t = S(0xf0e8d6); let y = C.y; [[40, 34, 34], [32, 27, 62], [25, 21, 48], [17, 14, 26], [10, 9, 12]].forEach(([w, d, h]) => { b.box(x, y, z, w, h, d, c); b.box(x, y + h - 1.2, z, w + 1.2, 1.6, d + 1.2, t); [-1, 1].forEach(s => { b.box(x + s * w * .32, y, z, w * .1, h + 2.6, d + 1, t); b.box(x, y, z + s * d * .32, w + 1, h + 2.6, d * .1, t); }); y += h; }); b.add(GEO.cyl(8), made('brass', 0x8fbfa8), x, y + 9, z, 5, 18, 5); b.cyl(x, y + 16, z, .7, 26, PAL.chrome, 6, .1); this.tops.push([x, y + 42, z]); }
    /* the waterfront: a stone quay, piers with sheds, and a grain dock */
    for (let i = 0; i < 9; i++) { const z = C.z1 - 70 - i * 98, x = 1236 + 40 * Math.sin(z * .009 + .4); b.box(x + 38, LAKE_Y - 6, z, 8, 9.4, 98, S(0x9a9384)); if (i % 2) { const l = 74 + r() * 40; b.box(x + 34 - l / 2, LAKE_Y + 1.5, z, l, 1, 17, made('wood', 0x7a6248)); for (let k = 0; k < l; k += 9) [-7, 7].forEach(q => b.cyl(x + 34 - k, LAKE_Y - 8, z + q, .35, 9.6, made('wood', 0x4a3a2a), 5)); b.box(x + 38 - l / 2, LAKE_Y + 2.5, z, l * .72, 6.5, 12, B(pick(r, CLAY))); b.gable(x + 38 - l / 2, LAKE_Y + 9, z, l * .74, 3, 13, made('shingle', 0x59606a)); } }
    this.mat = pbr({ vertexColors: true, look: { key: 'city', common: `float cityWin, cityOn;`, color: `
      laid(vS.w, vO, oN, diffuseColor.rgb, rough, h); cityWin = cityOn = 0.;
      if (abs(oN.y) < .5 && vO.y > ${(CITY.y + .3).toFixed(1)} && (vS.w < 1.5 && vS.w > .5 || vS.w > 3.5 && vS.w < 4.5)) {
        float u = abs(oN.x) > abs(oN.z) ? vO.z : vO.x, y = vO.y - ${(CITY.y + .3).toFixed(1)}, street = step(y, 4.6); vec2 g = street > .5 ? vec2(u / 5.2, y / 4.6) : vec2(u / 3.05, (y - 4.6) / 3.7), id = floor(g), f = abs(fract(g) - .5); float px = max(fwidth(g.x), fwidth(g.y)), far = smoothstep(.3, 1., px);
        vec2 e = street > .5 ? vec2(.42, .33) : vec2(.25, .31), k = smoothstep(e + px * .7, e - px * .7, f); cityWin = mix(k.x * k.y, e.x * e.y * 4., far); vec2 bl = floor(vO.xz / 31.); float seed = h21(id + bl * 7.3), up = .08 + .52 * pow(h21(bl + floor(vO.y / 23.)), 1.6); cityOn = mix(step(1. - up, seed) * (.45 + 1. * fract(seed * 37.)), up * .8, far); /* some houses sit up late and some do not */
        diffuseColor.rgb *= mix(1., .8 + .2 * smoothstep(.5, .3, f.x), 1. - far); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.03, .045, .05), cityWin); rough = mix(rough, .1, cityWin); h *= 1. - cityWin;
      }`, lit: `if (uGlow > 0.) reflectedLight.indirectDiffuse += cityWin * cityOn * uGlow * vec3(1., .66, .33) * 2.3;` } });
    const m = b.mesh(this.mat, false); m.receiveShadow = false; scene.add(m); this.span(scene);
    this.tops.sort((a, b) => b[1] - a[1]).slice(0, 7).forEach(([x, y, z]) => Glow.lamp(x, y, z, 2.6, 0xff4a30)); /* a red lamp on the tallest, for airplanes */ for (let i = 0; i < 9; i++) Glow.lamp(1262 + 40 * Math.sin((C.z1 - 70 - i * 98) * .009 + .4), 6, C.z1 - 70 - i * 98, 5);
  },
  /* the bridge: from the landing to the foot of the city, hung from two towers */
  A: [738, -640], B: [1296, -762], LOW: ISLE.y + .02, DECK: 11,
  at(t, o = 0) { const [a, b] = this.A, [c, d] = this.B, l = Math.hypot(c - a, d - b), ux = (c - a) / l, uz = (d - b) / l; return { x: lerp(a, c, t) - uz * o, z: lerp(b, d, t) + ux * o, y: this.deck(t), l, yaw: Math.atan2(ux, uz) }; },
  deck(t) { return t < .5 ? lerp(this.LOW, this.DECK, smooth(0, .3, t)) + 2.2 * smooth(.2, .5, t) : lerp(CITY.y + .02, this.DECK, smooth(1, .72, t)) + 2.2 * smooth(.8, .5, t); },
  span(scene) {
    const b = new Batch(), G = made('paint', 0xa8432c), D = made('stone', 0xa7a294), n = 88, T = [.27, .73], W = 6.6, top = 58, L = this.at(0).l, yaw = this.at(0).yaw, len = L / n;
    for (let i = 0; i < n; i++) { const t = (i + .5) / n, p = this.at(t), q = this.deck((i + 1) / n) - this.deck(i / n), a = -Math.atan2(q, len); b.at(p.x, p.y, p.z, yaw); b.box(0, -.5, 0, W * 2, .5, len + .25, D, 0, a); b.box(0, -.01, 0, .16, .02, len * .5, made('paint', 0xe8dcae), 0, a); [-1, 1].forEach(s => { b.box(s * W, -1.9, 0, .5, 1.9, len + .3, G, 0, a); b.box(s * W, .95, 0, .14, .12, len + .3, G, 0, a); b.box(s * W, .45, 0, .08, .08, len + .3, G, 0, a); b.box(s * W, 0, 0, .12, 1, .12, G); }); b.end(); if (t < T[0] - .02 && i % 3 === 1 || t > T[1] + .02 && i % 3 === 1) { b.at(p.x, 0, p.z, yaw); const h = p.y - 1.8 - (LAKE_Y - 9); if (p.y > CITY.y + 1.4 || t < .5) [-1, 1].forEach(s => b.box(s * (W - 1.4), LAKE_Y - 9, 0, 1.6, h, 1.6, D)); b.end(); } }
    /* towers in the taste of the time: stepped legs, and three portals */
    T.forEach(t => { const p = this.at(t); b.at(p.x, 0, p.z, yaw); b.box(0, LAKE_Y - 9, 0, W * 2 + 11, 11.4, 11, D); [-1, 1].forEach(s => { b.box(s * (W + 1.6), LAKE_Y + 2, 0, 3, 30, 4.4, G); b.box(s * (W + 1.6), LAKE_Y + 32, 0, 2.5, 18, 3.6, G); b.box(s * (W + 1.6), LAKE_Y + 50, 0, 2, 14, 2.8, G); b.ball(s * (W + 1.6), LAKE_Y + 65, 0, 1.1, 1.4, 1.1, made('brass', 0xe0b860), 1); }); [[24, 5], [40, 4], [58, 3.4]].forEach(([y, h]) => { b.box(0, LAKE_Y + y, 0, W * 2 + 3.2, h, 2.2, G); b.box(0, LAKE_Y + y - .6, 0, W * 2 + 3.2, .7, 2.9, G); }); b.end(); Glow.lamp(p.x, LAKE_Y + 69, p.z, 2.4, 0xff4a30); });
    /* the cables, each a parabola between the tower tops, and the hangers that carry the road */
    const high = t => { const y0 = LAKE_Y + 63; if (t < T[0]) return lerp(this.deck(0) + 1, y0, Math.pow(t / T[0], 1.35)); if (t > T[1]) return lerp(this.deck(1) + 1, y0, Math.pow((1 - t) / (1 - T[1]), 1.35)); const u = (t - T[0]) / (T[1] - T[0]) * 2 - 1; return lerp(this.DECK + 6, y0, u * u); };
    [-1, 1].forEach(s => { const o = s * (W + 1.2); for (let i = 0; i < n; i++) { const a = this.at(i / n, o), c = this.at((i + 1) / n, o), y = high(i / n), e = high((i + 1) / n); b.bar(a.x, y, a.z, c.x, e, c.z, .32, G, 5); if (i && y > a.y + 2) b.bar(a.x, a.y, a.z, a.x, y, a.z, .07, G, 4); } });
    for (let i = 3; i < n; i += 6) [-1, 1].forEach(s => { const p = this.at(i / n, s * (W - .1)); b.cyl(p.x, p.y, p.z, .08, 5.2, PAL.iron, 6); b.ball(p.x, p.y + 5.4, p.z, .32, .32, .32, lit(2, 0xf6e6b8), 1); if (s > 0) Glow.lamp(p.x, p.y + 5.4, p.z, 3); });
    this.bridge = b.mesh(MAT.vc, true); scene.add(this.bridge);
  }
};
