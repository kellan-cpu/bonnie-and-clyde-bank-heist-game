'use strict';
/* What stands and moves in the streets of the city: lamps, awnings, signs, a park, a wall round it all, cars at the curb and people on the
   walks. There are far too many of them to draw at once, so before each picture the ones that can be seen are picked out.
   The people are moved by the graphics card alone: each keeps going round one block, and steps back when a car comes too near. */

/* a great many of one thing. Every item: {x, z, yaw, tint}, and y if it does not stand on the street */
class Herd {
  constructor(geo, mat, max, high = 2, shadow = false) {
    const m = this.mesh = new THREE.InstancedMesh(geo, mat, max), t = this.tint = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); geo.setAttribute('tint', t); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); t.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.visible = false; m.castShadow = shadow; m.receiveShadow = true; this.max = max; this.high = high; this.key = -1;
  }
  /* those between this near and this far */
  place(list, p, near, far) {
    const L = []; for (const q of list) { const dx = q.x - p.x, dz = q.z - p.z, d = dx * dx + dz * dz; if (d < near * near || d >= far * far) continue; if (d > 400) { _ball.center.set(q.x, (q.y || CITY.y) + this.high * .5, q.z); _ball.radius = this.high * .75; if (!_view.intersectsSphere(_ball)) continue; } L.push([d, q]); }
    if (L.length > this.max) { L.sort((a, b) => a[0] - b[0]); L.length = this.max; } const m = this.mesh; let key = L.length; for (const q of L) key = key * 31 + q[1].i | 0; m.visible = L.length > 0; if (key === this.key) return; this.key = key; m.count = L.length;
    L.forEach(([, q], k) => { const M = m.instanceMatrix.array, o = k * 16, s = Math.sin(q.yaw), c = Math.cos(q.yaw); M[o] = c; M[o + 1] = 0; M[o + 2] = -s; M[o + 3] = 0; M[o + 4] = 0; M[o + 5] = 1; M[o + 6] = 0; M[o + 7] = 0; M[o + 8] = s; M[o + 9] = 0; M[o + 10] = c; M[o + 11] = 0; M[o + 12] = q.x; M[o + 13] = q.y || CITY.y; M[o + 14] = q.z; M[o + 15] = 1; this.tint.array.set(q.tint || _white, k * 3); }); m.instanceMatrix.needsUpdate = this.tint.needsUpdate = true;
  }
}
const _white = [1, 1, 1], linear = h => rgbOf(h).map(v => Math.pow(v, 2.2));

const Streets = {
  lamps: [], cars: [], folk: [], steam: [],
  /* the walks across the park */
  path: (u, v) => u < 1.9 || v < 1.9 || u * u + v * v < 121,
  /* before anything is planted: the trees of the park, and a loose row outside the wall */
  plan() {
    const r = rng(1936), C = CITY, [px, pz] = C.park, y = C.y + C.kerb, G = [0x6f9a4a, 0x7ea552, 0x5f8c48, 0x86a850];
    for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) { const u = (i - 3.5) * 11 + (r() - .5) * 5, v = (j - 2) * 12.6 + (r() - .5) * 5; if (this.path(Math.abs(u), Math.abs(v)) || Math.hypot(u, v) < 15 || r() < .16) continue; const b = r() < .24; Plants.add(px + u, y, pz + v, b ? 1.05 + r() * .3 : .82 + r() * .34, b ? 'bloom' : r() < .5 ? 'elm' : 'maple', b ? pick(r, [0xf6d3c8, 0xfdf0e6, 0xf2c0ba]) : pick(r, G), r() * TAU); World.circle(px + u, pz + v, .42); }
    const row = (x, z) => { if (r() < .2) return; const k = .9 + r() * .5, a = x + (r() - .5) * 4, b = z + (r() - .5) * 4; Plants.add(a, World.land(a, b) - .1, b, k, r() < .8 ? 'poplar' : 'maple', pick(r, G), r() * TAU); };
    for (let x = C.x0 + 20; x < C.x1; x += 15) { row(x, C.z1 + 8); row(x, C.z0 - 8); } for (let z = C.z0; z < C.z1; z += 15) row(C.x1 + 8, z);
  },

  build(scene) {
    const r = rng(1935), C = CITY, K = C.y + C.kerb, b = new Batch(), S = h => made('stone', h), all = this.all = new THREE.Group(); scene.add(all); let id = 0;
    /* a lamp every few steps, on both sides of every street: LAMPLIB (paint.js) knows where they are, and throws their light */
    for (let i = -1; i <= C.nx; i++) for (let j = -1; j <= C.nz; j++) [[-42, 34.9], [-14, 34.9], [14, 34.9], [42, 34.9], [45.9, -14], [45.9, 14]].forEach(([u, v], k) => [1, -1].forEach(s => { const x = C.gx + i * C.px + (k < 4 ? u : u * s), z = C.gz + j * C.pz + (k < 4 ? v * s : v); if (World.cityD(x, z) < .3) return; if (x < 1290 && Math.abs(z - City.sz(10)) < 9) return; const on = i < 0 || j < 0 || i >= C.nx || j >= C.nz ? C.y : K; this.lamps.push({ x, z, y: on, yaw: 0, i: ++id }); World.solid({ x, z, r: .14, kind: 'pole' }); Glow.lamp(x, on + 4.45, z, 1.9); }));
    { const g = new Batch(); g.cyl(0, 0, 0, .15, .5, PAL.iron, 6); g.cyl(0, .5, 0, .07, 3.5, PAL.iron, 5, .75); g.cyl(0, 3.95, 0, .17, .12, PAL.iron, 6); g.ball(0, 4.34, 0, .3, .33, .3, lit(2, 0xf6e6b8), 1); g.cyl(0, 4.62, 0, .13, .12, PAL.iron, 6, .3); this.post = new Herd(g.geometry(), MAT.vc, 260, 5, true); all.add(this.post.mesh); }

    /* the wall round the city, open where the bridge comes in */
    const wall = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / 40)), e = Math.abs(x1 - x0) > 1; b.box((x0 + x1) / 2, C.y, (z0 + z1) / 2, e ? l : .55, .92, e ? .55 : l, S(0xa79d88)); b.box((x0 + x1) / 2, C.y + .92, (z0 + z1) / 2, e ? l + .2 : .8, .16, e ? .8 : l + .2, S(0xc9bfa6)); for (let i = 0; i < n; i++) { const t = (i + .5) / n; World.wall(lerp(x0, x1, t), lerp(z0, z1, t), e ? l / n + .1 : .7, e ? .7 : l / n + .1, 0, 'rail').tall = 1.1; } }, gate = City.sz(10), a = C.x0 + .4, c = C.x1 - .4, d = C.z0 + .4, e = C.z1 - .4;
    wall(a, d, c, d); wall(a, e, c, e); wall(c, d, c, e); wall(a, d, a, gate - 7.6); wall(a, gate + 7.6, a, e); [-7.6, 7.6].forEach(q => { b.box(a, C.y, gate + q, 1.5, 3.1, 1.5, S(0xc9bfa6)); b.box(a, C.y + 3.1, gate + q, 1.9, .3, 1.9, S(0xe0d6c0)); b.ball(a, C.y + 3.9, gate + q, .5, .5, .5, lit(2, 0xf6e6b8), 1); World.circle(a, gate + q, .9, 'wall'); Glow.lamp(a, C.y + 3.9, gate + q, 3); });

    /* the park: walks, a fountain, benches */
    { const [x, z] = C.park, y = K + .05, sand = made('earth', 0xc9b288), stone = S(0xd8cfb8); b.box(x, y, z, 88, .03, 3.8, sand); b.box(x, y, z, 3.8, .035, 66, sand); b.cyl(x, y, z, 11, .04, sand, 28); b.cyl(x, y, z, 4.6, .55, stone, 20); b.cyl(x, y + .5, z, 4.2, .08, PAL.glass, 20); b.cyl(x, y, z, .7, 1.7, stone, 10, .7); b.cyl(x, y + 1.7, z, 1.7, .28, stone, 16, 1.15); b.cyl(x, y + 1.95, z, .3, .7, stone, 8, .6); World.circle(x, z, 4.7, 'wall'); this.jet = [x, y + 2.7, z];
      for (let i = 0; i < 8; i++) { const t = (i + .5) / 8 * TAU, u = Math.sin(t) * 9.6, v = Math.cos(t) * 9.6; b.at(x + u, y, z + v, t + Math.PI); b.box(0, .42, 0, 1.7, .06, .45, 0x8a6a44); b.box(0, .5, -.24, 1.7, .4, .05, 0x8a6a44, 0, -.15); [-.7, .7].forEach(q => b.box(q, 0, 0, .06, .42, .4, PAL.iron)); b.end(); World.circle(x + u, z + v, .6, 'wall'); } }
    /* flags and young trees before the tallest tower */
    { const [x, z] = C.heart; [-15, -5, 5, 15].forEach((u, i) => { b.cyl(x + u, K, z + 27, .09, 11, PAL.chrome, 6, .5); b.box(x + u + 1.3, K + 8.9, z + 27, 2.5, 1.7, .05, made('wood', [0xb4371f, 0x2f5f68, 0xd9a93a, 0x2f5f68][i])); World.circle(x + u, z + 27, .2, 'pole'); }); }

    /* shops: awnings, names, signs that hang out over the walk, and three theaters */
    const A = this.letters(), sg = new SignBatch(), hues = [0x2f6a4a, 0xb4371f, 0x2f4f7a, 0xc08a3e, 0x7c1f25, 0x3f6076].map(h => made('cloth', h)), out = [[1560, -757 - 9], [1772, -1009 - 9], [1401 - 9, -1100]].map(q => q.slice());
    const near = (x, z) => City.fronts.filter(f => f.len > 26 && !f.great).map(f => [Math.hypot(f.x - x, f.z - z), f]).sort((p, q) => p[0] - q[0])[0][1], shows = [[1700, -841, 'RIALTO'], [1507, -1000, 'ORPHEUM'], [1825, -760, 'LYRIC']].map(([x, z, t]) => { const f = near(x, z); f.show = t; return f; });
    City.fronts.forEach(f => {
      const ry = f.q ? (f.q > 0 ? 0 : Math.PI) : f.p > 0 ? Math.PI / 2 : -Math.PI / 2, m = f.q ? f.x : f.z, i0 = Math.ceil((m - f.len / 2 + .2) / 5.2), i1 = Math.floor((m + f.len / 2 - .2) / 5.2), at = (u, o) => f.q ? [u, f.z + f.q * o] : [f.x + f.p * o, u]; if (f.great) return;
      for (let i = i0; i < i1; i++) {
        const u = (i + .5) * 5.2, q = r(), name = r(), hang = r(), hue = pick(r, hues); if (f.show && Math.abs(u - m) < 7) continue;
        if (q < .36) { const [x, z] = at(u, .85); b.at(x, K, z, ry); b.box(0, 3.02, .02, 4.7, .06, 1.75, hue, 0, .36); b.box(0, 2.5, .83, 4.7, .3, .04, hue); b.end(); }
        if (name < .55) { const [x, z] = at(u, .3), t = A.name[Math.floor(name / .55 * A.name.length)]; sg.add(t, x, K + 3.87, z, 3.9, .6, ry); }
        if (hang < .1 && f.H > 12) { const t = pick(r, A.hang), h = 4.6, w = h * t.r, [x, z] = at(u + 2.55, .55 + w / 2), y = K + 5.4 + r() * 2.5; b.at(x, y, z, ry); b.box(0, -.1, 0, .16, h + .2, w + .16, made('paint', 0x17302f)); b.box(0, h * .5, -w / 2 - .2, .06, .06, .5, PAL.iron); b.end(); [1, -1].forEach(s => sg.add(t, x + (f.q ? s * .1 : 0), y + h / 2, z + (f.q ? 0 : s * .1), w, h, f.q ? s * Math.PI / 2 : s > 0 ? 0 : Math.PI)); const g = at(u + 2.55, .55 + w / 2); Glow.lamp(g[0], y + h / 2, g[1], 3.4, t.c); }
      }
      if (f.show) { const [x, z] = at(m, 0), t = A.show[f.show]; b.at(x, K, z, ry); b.box(0, 4.4, 1.6, 12, 1.35, 3.4, made('paint', 0x7c1f25)); b.box(0, 4.3, 1.6, 12.2, .12, 3.6, PAL.butter); b.box(0, 5.75, 1.6, 12.2, .12, 3.6, PAL.butter); for (let i = 0; i <= 24; i++) b.ball(-6 + i * .5, 4.24, 3.34, .09, .09, .09, lit(i % 2 ? 4 : 6, 0xffe9b0), 0); for (let i = 0; i < 24; i++) for (let j = 0; j < 4; j++) b.box(-5.75 + i * .5, 4.27, .4 + j * .8, .14, .05, .14, lit((i + j) % 2 ? 4 : 6, 0xffe9b0)); b.box(-5.2, 6.4, 1.1, .4, 12.4, 2.1, made('paint', 0x17302f)); b.end();
        const s = Math.sin(ry), k = Math.cos(ry), W = (a, o) => [x + k * a + s * o, z - s * a + k * o]; { const [p, q] = W(0, 3.36); sg.add(A.now, p, K + 5.08, q, 11.4, 1.1, ry); } [1, -1].forEach(e => { const [p, q] = W(-5.2 + e * .23, 1.1); sg.add(t, p, K + 12.6, q, 1.9, 11.9, ry + e * Math.PI / 2); }); const g = W(-5.2, 1.2); Glow.lamp(g[0], K + 12, g[1], 9, 0xff8a5a); const h = W(0, 3); Glow.lamp(h[0], K + 4.6, h[1], 6); }
    });
    /* something at most corners, and gratings that steam */
    for (let i = 0; i < C.nx; i++) for (let j = 0; j < C.nz; j++) { const x = C.gx + i * C.px, z = C.gz + j * C.pz; b.cyl(x + 39, K, z + 35, .13, .55, PAL.barn, 6); b.ball(x + 39, K + .56, z + 35, .13, .12, .13, PAL.barn, 0); World.solid({ x: x + 39, z: z + 35, r: .15, kind: 'pole' }); if (r() < .5) { b.box(x - 45.6, K, z + 28, .5, 1.15, .45, made('iron', 0x2f4a46)); World.circle(x - 45.6, z + 28, .3, 'pole'); } if (r() < .5) this.steam.push([x + (r() < .5 ? -1 : 1) * (18 + r() * 14), C.y, z + 36.6 * (r() < .5 ? -1 : 1)]); } this.steam.forEach(([x, y, z]) => b.box(x, y, z, 1.3, .015, .7, PAL.iron));
    this.low = b.mesh(City.mat, true); this.low.receiveShadow = true; all.add(this.low); this.signs = sg.mesh(this.board); all.add(this.signs);
    this.curb(r, all); this.crowd(r, all); this.all.visible = false;
  },

  /* ================= lettering: names for shops, signs to hang out, three theaters ================= */
  letters() {
    const W = 1024, H = 768, cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = W; cv.height = H; const css3 = h => css(h), uv = (x, y, w, h) => ({ u0: (x + 1) / W, u1: (x + w - 1) / W, v0: 1 - (y + h - 1) / H, v1: 1 - (y + 1) / H, r: w / h });
    const write = (t, x, y, w, h, bg, fg, font = 'Jost', wt = 800, fit = .74) => { g.fillStyle = css3(bg); g.fillRect(x, y, w, h); g.fillStyle = css3(fg); g.textAlign = 'center'; g.textBaseline = 'middle'; const L = t.split('\n'), lh = h * .94 / L.length; let s = Math.min(lh * fit * (L.length > 1 ? 1.25 : 1), 200); g.font = `${wt} ${s}px ${font}, sans-serif`; const m = Math.max(...L.map(q => g.measureText(q).width)); if (m > w * .86) { s *= w * .86 / m; g.font = `${wt} ${s}px ${font}, sans-serif`; } L.forEach((q, i) => g.fillText(q, x + w / 2, y + h / 2 + (i - (L.length - 1) / 2) * lh + s * .05)); return uv(x, y, w, h); };
    const inks = [[0x17302f, 0xf4d98b], [0x5a1418, 0xf6f0dc], [0x1d2320, 0xf6f0dc], [0xe6d8b4, 0x17302f], [0x1b2b46, 0xf4d98b], [0x24452f, 0xf6f0dc]], names = 'DRUGS,CAFE,SHOES,HATS,BAKERY,CIGARS,RADIOS,LUNCH,FURS,BOOKS,TOYS,MUSIC,BARBER,LAUNDRY,GROCER,FLOWERS,JEWELER,TAILOR,HARDWARE,DELICATESSEN,LOANS,TEA ROOM,DRY GOODS,LUGGAGE,PIANOS,GLOVES,STATIONER,NOTIONS,OPTICIAN,FISH MARKET,PAINTS,CAMERAS'.split(',');
    const name = names.map((t, i) => { const [bg, fg] = inks[i * 5 % inks.length]; return write(t, i % 4 * 256, (i >> 2) * 40, 256, 40, bg, fg, i % 3 ? 'Jost' : 'Limelight', i % 3 ? 800 : 400, .72); });
    const hang = [['HOTEL', 0xff6a4a], ['DRUGS', 0x7af0a8], ['RADIO', 0xffc85a], ['DANCE', 0xff7ab0], ['LOANS', 0xffd27a], ['CAFE', 0xff8a4a], ['MUSIC', 0x7ad8ff], ['HATS', 0xffe0a0], ['EATS', 0xff5a4a], ['CIGARS', 0x9af0c0]].map(([t, c], i) => Object.assign(write([...t].join('\n'), i * 62, 324, 60, 232, 0x14201f, c, 'Jost', 800, .86), { c }));
    const show = {}; ['RIALTO', 'ORPHEUM', 'LYRIC'].forEach((t, i) => { show[t] = write([...t].join('\n'), 634 + i * 66, 324, 62, 388, 0x3a1014, [0xffd27a, 0xff8a5a, 0x9ae8ff][i], 'Limelight', 400, .9); }); const now = write('NOW SHOWING   TWO BIG PICTURES', 0, 562, 620, 60, 0xf6ecd0, 0x17302f, 'Jost', 800, .7);
    const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; this.board = pbr({ map: t, stuff: 'paint', look: { key: 'board', color: 'rough = .45;', lit: 'if (uGlow > 0.) { float l = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)); reflectedLight.indirectDiffuse += diffuseColor.rgb * smoothstep(.1, .6, l) * uGlow * 2.6; }' } }); return { name, hang, show, now };
  },

  /* ================= cars at the curb ================= */
  curb(r, all) {
    const C = CITY, hues = [0x2b3231, 0x3d5a4a, 0x59606a, 0x7a5434, 0x3f6076, 0x6a2a2c, 0x8a7a55, 0x4a5a78, 0x23282a, 0xb9a57c].map(linear), cab = linear(0xe0a52c), gate = City.sz(10); let id = 0;
    const put = (x, z, yaw) => { const taxi = r() < .13, q = { x, z, yaw, i: ++id, box: r() < .5 && !taxi, tint: taxi ? cab : pick(r, hues) }; this.cars.push(q); World.wall(x, z, 1.75, 4.4, yaw, 'car'); };
    for (let i = 0; i < C.nx; i++) for (let j = 0; j < C.nz; j++) { const x = C.gx + i * C.px, z = C.gz + j * C.pz; [1, -1].forEach(s => { const way = s > 0 ? Math.PI / 2 : -Math.PI / 2; if (i === 0 && Math.abs(z + s * 42 - gate) < 3) return; for (let u = -34; u <= 34; u += 6.2) if (r() < .42) put(x + u, z + s * 36.7, way + (r() - .5) * .04); }); for (let v = -22; v <= 22; v += 6.2) if (i % 2 && r() < .36) put(x + 47.7, z + v, 0); }
    const mat = pbr({ vertexColors: true, look: { key: 'curb', vcommon: 'attribute vec3 tint;', vertex: 'if (vS.w > 8.5 && vS.w < 9.5) vColor *= tint;', color: 'laid(vS.w, vO, oN, diffuseColor.rgb, rough, h);' } }), P = made('paint', 0xffffff), full = kind => { const b = new Batch(); parkCar(b, kind, 0, 0, 0, 0, { paint: 0xffffff }); return b.geometry(); };
    /* seen from across the street, a few hundred triangles will do */
    const rough = box => {
      const b = new Batch(), k = box ? { r: .4, w: .12, wf: 1.32, wr: -1.3, t: .68 } : { r: .38, w: .17, wf: 1.5, wr: -1.42, t: .7 };
      b.add(loft(box ? [{ t: -1.75, a: .62, b: .5, cy: 1.02, p: 5 }, { t: -1.7, a: .66, b: .7, cy: 1.16, p: 6 }, { t: .28, a: .66, b: .7, cy: 1.16, p: 6 }, { t: .34, a: .62, b: .4, cy: .88, p: 5 }, { t: .5, a: .42, b: .32, cy: .86, p: 5 }, { t: 1.55, a: .33, b: .32, cy: .86, p: 5 }] : [{ t: -2.12, a: .46, b: .2, cy: .72, p: 3 }, { t: -1.9, a: .62, b: .44, cy: .92, p: 3 }, { t: -1.25, a: .7, b: .62, cy: 1.08, p: 4 }, { t: .05, a: .7, b: .62, cy: 1.08, p: 4 }, { t: .55, a: .62, b: .44, cy: .92, p: 4 }, { t: .75, a: .46, b: .34, cy: .84, p: 4 }, { t: 1.85, a: .3, b: .32, cy: .82, p: 4 }], 10), P);
      [1, -1].forEach(s => { (box ? [[-.1, .66], [-.98, .72]] : [[-.12, .62], [-.92, .6]]).forEach(([z, l]) => b.box(s * (box ? .665 : .69), box ? 1.32 : 1.24, z, .03, box ? .36 : .27, l, PAL.glass)); [[k.wf, .34], [k.wr, .34]].forEach(([z]) => { b.ball(s * (k.t + .05), k.r + .12, z, .17, .34, .58, P, 0); b.add(GEO.cyl(9), PAL.rubber, s * k.t, k.r, z, k.r, k.w, k.r, 0, 0, Math.PI / 2); b.add(GEO.cyl(7), made('paint', 0xe6dcc0), s * (k.t + .012), k.r, z, k.r * .56, k.w, k.r * .56, 0, 0, Math.PI / 2); }); b.box(s * (k.t + .06), .34, .06, .26, .05, 1.75, PAL.rubber); b.ball(s * .47, .98, box ? 1.6 : 1.82, .13, .13, .14, PAL.chrome, 0); });
      b.box(0, box ? 1.4 : 1.3, box ? .33 : .36, box ? 1.1 : 1, box ? .34 : .26, .04, PAL.glass, 0, box ? 0 : -.5); b.box(0, box ? 1.4 : 1.32, box ? -1.76 : -1.62, .7, .24, .04, PAL.glass, 0, box ? 0 : .45); b.box(0, .44, box ? 1.95 : 2.12, 1.5, .09, .06, PAL.chrome); b.box(0, .44, box ? -2.1 : -2.3, 1.5, .09, .06, PAL.chrome); b.add(GEO.cyl(9), PAL.rubber, 0, .86, box ? -1.95 : -2.16, .36, .16, .36, Math.PI / 2); return b.geometry();
    };
    this.parked = [[full('ford'), full('modelA'), 14], [rough(0), rough(1), 150]].map(([a, b, n], i) => [a, b].map(g => { const h = new Herd(g, mat, n, 2.4, true); all.add(h.mesh); return h; })); this.kinds = [this.cars.filter(q => !q.box), this.cars.filter(q => q.box)];
  },

  /* ================= people on the walks ================= */
  U: { uCarAt: { value: new THREE.Vector4(0, 0, 0, 0) } }, EACH: 18,
  /* a man or a woman in a coat, in pieces: which limb a point belongs to (1, 2 legs, 3, 4 arms), what it turns about, and whether the color of the coat is its own */
  figure(lady) {
    const b = new Batch(), L = [], part = (limb, pivot, tint, fn) => { const n = b.P.length / 3; fn(); for (let i = n; i < b.P.length / 3; i++) L.push(limb, pivot, tint); }, W = made('cloth', 0xffffff), dark = made('cloth', 0x2a2622), skin = PAL.skin;
    [1, -1].forEach(s => { part(s > 0 ? 1 : 2, .86, 0, () => { if (lady) b.cyl(s * .08, .1, 0, .04, .5, shade(skin, -.12), 5, 1.4); else b.cyl(s * .09, .1, 0, .07, .78, made('cloth', 0x3a3a3c), 5, 1.25); b.box(s * .09, 0, .045, .09, .1, .26, dark); }); part(s > 0 ? 3 : 4, 1.38, 1, () => b.cyl(s * (lady ? .2 : .24), .84, 0, .045, .56, W, 5, 1.2)); part(s > 0 ? 3 : 4, 1.38, 0, () => b.ball(s * (lady ? .2 : .24), .8, 0, .045, .06, .045, skin, 0)); });
    part(0, 0, 1, () => b.add(loft(lady ? [{ t: .5, a: .25, b: .2 }, { t: .95, a: .19, b: .15 }, { t: 1.12, a: .155, b: .12 }, { t: 1.36, a: .19, b: .125 }, { t: 1.48, a: .07, b: .07 }] : [{ t: .62, a: .22, b: .17 }, { t: 1, a: .2, b: .155 }, { t: 1.36, a: .235, b: .15 }, { t: 1.5, a: .08, b: .08 }], 8, 'y'), W));
    part(0, 0, 0, () => { b.ball(0, 1.62, .01, .1, .13, .115, skin, 1); if (lady) { b.ball(0, 1.68, -.01, .122, .12, .135, dark, 1); b.cyl(0, 1.64, 0, .15, .02, dark, 8); } else { b.cyl(0, 1.69, 0, .19, .02, dark, 9); b.cyl(0, 1.7, 0, .115, .12, dark, 7, .85); } if (lady) b.box(.26, .62, .04, .06, .18, .22, made('polish', 0x4a2a1c)); });
    const g = b.geometry(); g.setAttribute('limb', new THREE.Float32BufferAttribute(L, 3)); return g;
  },
  crowd(r, all) {
    const C = CITY, coats = [0x4a4038, 0x5a5a60, 0x3a4a44, 0x7a6248, 0x2f3a4a, 0x6a4a3a, 0x8a8272], frocks = [0x8a3030, 0x3f6a72, 0xb08a4a, 0x5a4a6a, 0x4a6a4a, 0xc9b49a, 0x7a3a50];
    this.walks = []; for (let i = 0; i < C.nx; i++) for (let j = 0; j < C.nz; j++) { const x = C.gx + i * C.px, z = C.gz + j * C.pz, busy = Math.exp(-Math.pow(Math.hypot(x - 1570, z + 900) / 420, 2)), q = { x, z, i: i * C.nz + j, men: [], women: [] }; for (let k = 0; k < this.EACH * (.35 + .65 * busy); k++) { const lady = r() < .46, still = r() < .14; q[lady ? 'women' : 'men'].push({ way: [r() * 320, still ? 0 : (r() < .5 ? -1 : 1) * (1.05 + r() * .55), r() * .85, r() * TAU], tint: linear(pick(r, lady ? frocks : coats)) }); } this.walks.push(q); }
    const mat = pbr({ vertexColors: true, look: { key: 'walker', uniforms: this.U, vcommon: `attribute vec3 tint, limb; attribute vec4 way; attribute vec2 home; uniform float uTime; uniform vec4 uCarAt;
      vec4 roundAt(float s, vec2 h) { float L = 4. * (h.x + h.y); s = mod(s, L); if (s < 2. * h.x) return vec4(s - h.x, -h.y, 1., 0.); s -= 2. * h.x; if (s < 2. * h.y) return vec4(h.x, s - h.y, 0., 1.); s -= 2. * h.y; if (s < 2. * h.x) return vec4(h.x - s, h.y, -1., 0.); return vec4(-h.x, h.y - s + 2. * h.x, 0., -1.); }`,
      vertex: `vColor *= mix(vec3(1.), tint, limb.z);
      { float v = way.y, still = step(abs(v), .01), s = way.x + v * uTime; vec4 q = roundAt(s, vec2(44.75, 33.75) + way.z); vec2 f = q.zw * (v < 0. ? -1. : 1.), in_ = vec2(-q.w, q.z); if (still > .5) f = in_;
        float t = s * 4.3 + way.w, a = sin(t) * .52 * (1. - still); if (limb.x > .5) { float k = limb.x < 1.5 || limb.x > 3.5 ? a : -a, y = transformed.y - limb.y, c = cos(k), e = sin(k); transformed = vec3(transformed.x, limb.y + y * c - transformed.z * e, y * e + transformed.z * c); objectNormal = vec3(objectNormal.x, objectNormal.y * c - objectNormal.z * e, objectNormal.y * e + objectNormal.z * c); }
        transformed.y += abs(cos(t)) * .035 * (1. - still); transformed *= .94 + .1 * fract(way.w * 7.3); vec2 at = home + q.xy, away = at - uCarAt.xy; float fear = uCarAt.w * smoothstep(4.2, 1.8, length(away)); at += in_ * min(way.z, .8) * fear; transformed.y += .14 * fear * abs(sin(uTime * 9. + way.w)); if (limb.x > 2.5) transformed.y += .3 * fear * (1.4 - transformed.y);
        vec2 e = vec2(f.y, -f.x); transformed = vec3(at.x + e.x * transformed.x + f.x * transformed.z, ${(CITY.y + CITY.kerb).toFixed(2)} + transformed.y, at.y + e.y * transformed.x + f.y * transformed.z); objectNormal = vec3(e.x * objectNormal.x + f.x * objectNormal.z, objectNormal.y, e.y * objectNormal.x + f.y * objectNormal.z); vNormal = normalize((viewMatrix * vec4(objectNormal, 0.)).xyz); }` , color: 'laid(vS.w, vL, oN, diffuseColor.rgb, rough, h);' } });
    this.people = ['men', 'women'].map(k => { const g = this.figure(k === 'women'), n = 240, m = new THREE.InstancedMesh(g, mat, n), at = (name, q) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * q), q); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; }, one = new THREE.Matrix4(); for (let i = 0; i < n; i++) m.setMatrixAt(i, one); const o = { m, k, n, tint: at('tint', 3), way: at('way', 4), home: at('home', 2) }; m.frustumCulled = false; m.receiveShadow = false; m.castShadow = false; m.count = 0; all.add(m); return o; });
  },

  /* ================= before each picture ================= */
  place(cam) {
    if (!this.all) return; const p = cam.position, D = Math.hypot(Math.max(CITY.x0 - p.x, p.x - CITY.x1, 0), Math.max(CITY.z0 - p.z, p.z - CITY.z1, 0)), l = Quality.level, on = this.all.visible = D < [260, 420, 640, 800][l]; if (!on) return;
    cam.updateMatrixWorld(); _view.setFromProjectionMatrix(_proj.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); this.signs.visible = D < 420; const n = [0, 12, 22, 30][l], f = [140, 190, 260, 320][l];
    this.post.place(this.lamps, p, 0, [120, 190, 280, 360][l]); this.kinds.forEach((list, i) => { this.parked[0][i].place(list, p, 0, n); this.parked[1][i].place(list, p, n, f); });
    /* a crowd is brought out block by block */
    const far = [60, 105, 150, 190][l], W = this.walks.filter(q => { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d > far + 50) return false; if (d < 62) return true; _ball.center.set(q.x, CITY.y + 1, q.z); _ball.radius = 58; return _view.intersectsSphere(_ball); }).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)), key = W.map(q => q.i).join() + l; if (key === this.shown) return; this.shown = key;
    this.people.forEach(o => { let i = 0; for (const q of W) for (const w of q[o.k]) { if (i >= o.n) break; o.way.array.set(w.way, i * 4); o.tint.array.set(w.tint, i * 3); o.home.array[i * 2] = q.x; o.home.array[i * 2 + 1] = q.z; i++; } o.m.count = i; o.m.visible = i > 0; o.way.needsUpdate = o.tint.needsUpdate = o.home.needsUpdate = true; });
  },
  /* while somebody drives here: steam from the gratings, the fountain, and people minding the car */
  step(dt, car) {
    const p = Rig.cam.position; this.U.uCarAt.value.set(car.x, car.z, 0, car.speed > 1 ? 1 : 0); if (World.cityD(p.x, p.z) < -120) return;
    this.puff = (this.puff || 0) - dt; if (this.puff <= 0) { this.puff = .13; const near = this.steam.filter(q => Math.hypot(q[0] - p.x, q[2] - p.z) < 95); if (near.length) { const q = pick(Math.random, near); Puff.emit(q[0] + (Math.random() - .5) * .6, q[1] + .2, q[2] + (Math.random() - .5) * .4, .25 + Math.random() * .3, 1.1 + Math.random() * .7, (Math.random() - .5) * .3, .35 + Math.random() * .25, 2.2, 0xf2efe6); } }
    const j = this.jet, d = Math.hypot(j[0] - p.x, j[2] - p.z); if (d < 110) { this.spray = (this.spray || 0) + dt * 60; while (this.spray > 1) { this.spray--; const a = Math.random() * TAU, v = .7 + Math.random() * .7; Motes.w.put(MOTE.drop, j[0], j[1], j[2], Math.cos(a) * v, 4.4 + Math.random() * .8, Math.sin(a) * v, .008 + Math.random() * .012, 1.5); } }
  },

  /* ================= the rounds that traffic makes ================= */
  tours() {
    const X = City.sx, Z = City.sz, N = World.byId.sect, go = nodes => { /* along the middle of the streets, with each corner rounded off */ const P = []; for (let k = 0; k < nodes.length; k++) { const [i, j] = nodes[k], x = X(i), z = Z(j), a = nodes[k - 1], b = nodes[k + 1], u = a ? [Math.sign(i - a[0]), Math.sign(j - a[1])] : null, v = b ? [Math.sign(b[0] - i), Math.sign(b[1] - j)] : null; if (u && v && (u[0] !== v[0] || u[1] !== v[1])) P.push([x - u[0] * 9, z - u[1] * 9], [x - u[0] * 2.6 + v[0] * 2.6, z - u[1] * 2.6 + v[1] * 2.6], [x + v[0] * 9, z + v[1] * 9]); else P.push([x, z]); if (b) { const l = Math.abs(b[0] - i) * CITY.px + Math.abs(b[1] - j) * CITY.pz, n = Math.floor((l - 30) / 21); for (let q = 1; q <= n; q++) { const t = 15 + (l - 30) * q / (n + 1); P.push([x + v[0] * t, z + v[1] * t]); } } } return P; };
    const over = []; for (let s = 30; s < N.len - 22; s += 20) { const p = N.at(s); over.push([p.x, p.z]); } over.push([701, -617], [706, -628.5], [719, -636]); for (let i = 0; i <= 26; i++) { const p = City.at(i / 26); over.push([p.x, p.z]); } over.push([1312, -757], [1334, -757]);
    const inward = [...over, ...go([[1, 10], [3, 10], [3, 7], [6, 7], [6, 4], [2, 4], [2, 9], [5, 9], [5, 2], [8, 2]]).slice(1)], back = p => p.slice().reverse(), loop = go([[1, 1], [1, 8], [4, 8], [4, 11], [7, 11], [7, 5], [3, 5], [3, 1], [8, 1], [8, 9], [1, 9], [1, 3], [6, 3], [6, 10], [2, 10], [2, 2], [5, 2]]), round = go([[0, 11], [0, 0], [9, 0], [9, 11], [0, 11]]);
    return [inward, back(inward), loop, back(loop), round, back(round)];
  }
};
