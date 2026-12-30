'use strict';
/* Buildings and landmarks. Each builder draws with its front on local +z,
   then the town and country plans below put them on the map. */

/* upright prism from a convex [x, z] outline, unit height */
function prismGeo(pts) {
  const P = [], N = [], n = pts.length;
  let area = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; });
  if (area > 0) pts = pts.slice().reverse();
  const f = (a, b, c, nx, ny, nz) => { P.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) N.push(nx, ny, nz); };
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % n], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l;
    f([p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], 1, q[1]], nx, 0, nz); f([p[0], 0, p[1]], [q[0], 1, q[1]], [p[0], 1, p[1]], nx, 0, nz);
    if (i > 0 && i < n - 1) f([pts[0][0], 1, pts[0][1]], [p[0], 1, p[1]], [q[0], 1, q[1]], 0, 1, 0);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  return g;
}
/* extrude a [x, y] outline along z, centred, unit depth */
function profileGeo(pts) {
  const s = new THREE.Shape(); pts.forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]))); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -.5); return g;
}
/* hip roof, unit base, ridge fraction k along x */
function hipGeo(k) {
  const a = [-.5, 0, .5], b = [.5, 0, .5], c = [.5, 0, -.5], d = [-.5, 0, -.5], e = [-k / 2, 1, 0], f = [k / 2, 1, 0], P = [], N = [];
  const t = (p, q, r) => { const u = q.map((v, i) => v - p[i]), w = r.map((v, i) => v - p[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n); P.push(...p, ...q, ...r); for (let i = 0; i < 3; i++) N.push(n[0] / l, n[1] / l, n[2] / l); };
  t(a, b, f); t(a, f, e); t(c, d, e); t(c, e, f); t(b, c, f); t(d, a, e); t(d, c, b); t(d, b, a);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return g;
}
const HIP = hipGeo(.62), HIP0 = hipGeo(.02);
const GAMBREL = profileGeo([[-.5, 0], [.5, 0], [.5, .5], [.36, .8], [0, 1], [-.36, .8], [-.5, .5]]);
const GAMBREL_ROOF = profileGeo([[-.54, .47], [-.5, .5], [-.36, .8], [0, 1], [.36, .8], [.5, .5], [.54, .47], [.56, .5], [.39, .84], [0, 1.05], [-.39, .84], [-.56, .5]]);

const frame = b => b.st[b.st.length - 1];
const paint = (b, r, x, y, z, w, h, ry = 0) => World.signs.add(r, x, y, z, w, h, ry, frame(b));

/* who still has a lamp burning after dark: p of the windows do. It has its own dice, so the town is laid out the same as ever */
const dusk = rng(1881), pane = p => { const q = dusk(); return q < p * .62 ? lit(1, PAL.glass) : q < p ? lit(5, PAL.glass) : PAL.glass; };
/* a globe that burns after dark, with a halo of radius R */
const burner = (b, x, y, z, r = .13, R = 1.3) => { b.ball(x, y, z, r, r * 1.1, r, lit(2, 0xfff3cc), 1); const v = new THREE.Vector3(x, y, z).applyMatrix4(frame(b)); Glow.lamp(v.x, v.y, v.z, R); };
const POSTS = [[-82, 3, -13, 12], [39, 3.5, 8.2, 11], [39, 3.5, 18.8, 11], [29, 3.2, -6.2, 11.5], [-10.4, 4.1, -59.1, 12.5], [58, 3.2, -118.8, 8], [11.6, 3.2, -139.7, 8.5], [-78, 4.8, -166.4, 10], [-11.4, 2.7, -28.6, 7], [-11.4, 2.7, -37.1, 6.5]];

function windowAt(b, x, y, w, h, t, arch, z = 0, p = .5) {
  const G = pane(p);
  if (arch) { b.add(GEO.cyl(16), t, x, y + h, z + .04, w / 2 + .17, .1, w / 2 + .17, Math.PI / 2); b.add(GEO.cyl(16), G, x, y + h, z + .07, w / 2, .1, w / 2, Math.PI / 2); b.box(x, y + h + w / 2 + .02, z + .1, .24, .32, .12, t); }
  else b.box(x, y + h, z + .07, w + .34, .24, .18, t);
  b.box(x, y, z + .05, w, h, .1, G);
  b.box(x, y - .16, z + .11, w + .34, .16, .24, t);
  b.box(x, y + h * .5, z + .1, w, .06, .04, t); b.box(x, y, z + .1, .05, h + (arch ? w * .4 : 0), .04, t);
}

const Build = {
  shop(b, o) {
    const w = o.w, d = o.d || 17, h = o.h || 8.2, c = made('brick', o.c || PAL.brick), t = made('stone', o.t || PAL.stone), k = made('paint', o.door || 0x38505a), n = o.n || Math.max(2, Math.round(w / 2.7)), G = o.late ? lit(1, PAL.glass) : PAL.glass;
    b.box(0, 0, -d / 2, w - .03, h, d, c);
    b.box(0, h, -.4, w - .03, .75, .8, shade(c, -.08)); b.box(0, h + .62, -.12, w + .06, .26, 1.05, t); b.box(0, h - .3, .08, w - .05, .3, .32, t);
    for (let x = -w / 2 + .5; x < w / 2 - .2; x += .72) b.box(x, h - .58, .08, .2, .28, .24, t);
    if (o.crest) { b.box(0, h + .8, -.2, w * .34, .9, .4, c); b.gable(0, h + 1.7, -.2, w * .38, .6, .6, t); }
    if (o.big) { b.box(-w * .16, 0, .05, w * .5, 3.3, .1, 0x3a3230); b.box(w * .32, .7, .05, w * .24, 1.9, .1, G); }
    else {
      b.box(0, 0, .06, w - .5, .55, .16, k); b.box(0, .55, .04, w - .6, 2.35, .1, G);
      const m = Math.max(3, Math.round(w / 2.2)); for (let i = 0; i <= m; i++) b.box(lerp(-w / 2 + .3, w / 2 - .3, i / m), 0, .1, .13, 3, .14, k);
      b.box(0, 0, .1, 1.15, 2.6, .12, shade(k, .18)); b.box(0, 1.0, .165, .75, 1.35, .02, G); b.ball(.42, 1.02, .2, .05, .05, .05, PAL.butter, 0);
      b.box(0, 2.9, .1, w - .3, .2, .24, k);
    }
    const sb = o.sbg ?? PAL.ink; b.box(0, 3.35, .08, w - .5, .95, .16, sb);
    paint(b, Signs.text(o.text, { w: Math.round(clamp((w - .7) * 46, 220, 640)), h: 62, bg: sb, fg: o.sfg ?? PAL.butter, font: o.font, wt: o.font === 'Limelight' ? 400 : 700, fit: .7 }), 0, 3.825, .175, w - .7, .84);
    if (o.awn) {
      const L = w - .8, q = Math.round(L / .7), a = .5;
      for (let i = 0; i < q; i++) { const x = -L / 2 + (i + .5) * L / q, col = made('cloth', o.awn[i % 2]); b.add(GEO.box, col, x, 2.88, .92, L / q + .005, .05, 1.8, a); b.box(x, 2.2, 1.7, L / q + .005, .28, .04, col); }
      [-L / 2, L / 2].forEach(x => b.bar(x, 2.48, 1.7, x, 2.5, .1, .025, PAL.iron));
    }
    for (let i = 0; i < n; i++) windowAt(b, (i + .5) / n * (w - .9) - (w - .9) / 2, 5.1, Math.min(1.15, w / n * .5), h - 7.0 - (o.arch ? .1 : 0), t, o.arch, 0, o.late ? .5 : .3);
    b.box(w * .28, h, -d * .55, .8, 1.5, .8, shade(c, -.25)); b.box(w * .28, h + 1.5, -d * .55, 1, .16, 1, t);
    if (o.marquee) {
      b.box(0, 4.45, 1.3, w * .8, 1.15, 2.7, PAL.barn); b.box(0, 4.35, 1.3, w * .82, .1, 2.8, PAL.butter); b.box(0, 5.6, 1.3, w * .82, .1, 2.8, PAL.butter);
      /* bulbs round the edge that take turns after dark */
      const X = w * .41, bulb = (x, y, z, i) => b.ball(x, y, z, .07, .07, .07, lit(i % 2 ? 4 : 6, 0xfff3cc), 0); [4.4, 5.65].forEach(y => { for (let i = 0; i <= 20; i++) bulb(lerp(-X, X, i / 20), y, 2.72, i); [-1, 1].forEach(s => { for (let i = 1; i < 5; i++) bulb(s * (X + .02), y, 2.72 - i * .53, i + (s > 0 ? 0 : 0)); }); }); for (let i = 0; i < 9; i++) [-.42, .42].forEach(x => bulb(x, 6.25 + i * .49, 1.13, i));
      { const v = new THREE.Vector3(0, 4.9, 2.9).applyMatrix4(frame(b)); Glow.lamp(v.x, v.y, v.z, 4.2, 0x8a6a3a); }
      const r = Signs.text('IT HAPPENED ONE NIGHT\nCLARK GABLE', { w: 420, h: 100, bg: PAL.white, fg: PAL.ink, fit: .74 });
      paint(b, r, 0, 5.02, 2.67, w * .74, .98); b.box(0, 6, .9, 1.1, 4.4, .4, PAL.barn);
      paint(b, Signs.art(90, 380, (g, W, H) => { g.fillStyle = css(PAL.barn); g.fillRect(0, 0, W, H); g.fillStyle = css(PAL.butter); g.font = '52px Limelight, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; 'PALACE'.split('').forEach((q, i) => g.fillText(q, W / 2, 34 + i * 62)); }), .57, 8.2, .9, .4, 4.2, Math.PI / 2);
      paint(b, Signs._pal || (Signs._pal = Signs.art(90, 380, (g, W, H) => { g.fillStyle = css(PAL.barn); g.fillRect(0, 0, W, H); g.fillStyle = css(PAL.butter); g.font = '52px Limelight, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; 'PALACE'.split('').forEach((q, i) => g.fillText(q, W / 2, 34 + i * 62)); })), -.57, 8.2, .9, .4, 4.2, -Math.PI / 2);
    }
    if (o.pole) { b.cyl(w / 2 - .5, .9, .5, .13, 1.5, PAL.white, 10); for (let i = 0; i < 5; i++) b.add(GEO.cyl(10), i % 2 ? 0x2f6a8a : PAL.barn, w / 2 - .5, 1.06 + i * .3, .5, .135, .1, .135, .35); b.ball(w / 2 - .5, 2.5, .5, .15, .15, .15, PAL.chrome, 1); }
  },

  /* The First National Bank: corner entrance facing the crossing. Drawn in map axes. */
  bank(b) {
    const x1 = -13.2, z1 = -120.2, W = 17.5, D = 14, H = 9.2, cut = 3.6, c = made('brick', 0xa8452c), t = PAL.stone;
    const foot = e => [[x1 - W - e, z1 - D - e], [x1 + e, z1 - D - e], [x1 + e, z1 - cut - e * .4], [x1 - cut - e * .4, z1 + e], [x1 - W - e, z1 + e]];
    const slab = (e, y, h, col) => b.add(prismGeo(foot(e)), col, 0, y, 0, 1, h, 1);
    slab(0, .1, H, c); slab(.12, .1, .75, t); slab(.1, 4.35, .3, t); slab(.18, H - .35, .3, t); slab(.42, H + .1, .3, t); slab(.05, H + .4, .8, shade(c, -.06)); slab(.2, H + 1.2, .22, t);
    /* south and east fronts */
    b.at(x1 - cut - (W - cut) / 2, .13, z1, 0);
    const w1 = W - cut; for (let i = 0; i < 4; i++) { const x = (i + .5) / 4 * w1 - w1 / 2; windowAt(b, x, 1.15, 1.75, 1.75, t, 1, 0, 0); windowAt(b, x, 5.4, 1.15, 1.75, t, 1, 0, .2); }
    for (let i = 0; i <= 4; i++) b.box(i / 4 * w1 - w1 / 2, .7, .06, .5, H - 1.2, .2, shade(c, -.1)); b.end();
    const gold = Signs.text('FIRST NATIONAL BANK', { w: 640, h: 62, bg: PAL.ink, fg: 0xf4d98b, fit: .74, font: 'Limelight', wt: 400 });
    paint(b, gold, x1 - cut - w1 / 2, 4.62, z1 + .2, w1 * .72, .64);
    const d1 = D - cut; b.at(x1, .13, z1 - cut - d1 / 2, Math.PI / 2);
    for (let i = 0; i < 3; i++) { const x = (i + .5) / 3 * d1 - d1 / 2; windowAt(b, x, 1.15, 1.75, 1.75, t, 1, 0, 0); windowAt(b, x, 5.4, 1.15, 1.75, t, 1, 0, .2); }
    for (let i = 0; i <= 3; i++) b.box(i / 3 * d1 - d1 / 2, .7, .06, .5, H - 1.2, .2, shade(c, -.1)); b.end();
    paint(b, gold, x1 + .2, 4.62, z1 - cut - d1 / 2, d1 * .86, .6, Math.PI / 2);
    /* the corner door */
    b.at(x1 - cut / 2, .13, z1 - cut / 2, Math.PI / 4); const cw = cut * Math.SQRT2;
    b.box(0, 0, .5, 3.4, .16, 1.3, t); b.box(0, .16, .3, 2.9, .16, .9, t);
    b.box(-1.25, .3, .12, .42, 3.2, .42, t); b.box(1.25, .3, .12, .42, 3.2, .42, t);
    b.add(GEO.cyl(24), t, 0, 3.35, .02, 1.5, .3, 1.5, Math.PI / 2); b.add(GEO.cyl(24), PAL.glass, 0, 3.35, .06, 1.05, .3, 1.05, Math.PI / 2); [-.8, 0, .8].forEach(a => b.add(GEO.box, t, Math.sin(a) * .5, 3.35 + Math.cos(a) * .5, .22, .07, 1, .03, 0, 0, -a)); b.box(0, 3.27, .24, 2.3, .16, .12, t);
    b.box(0, .3, .14, 2.1, 3.0, .2, 0x4a2a1c); [-.5, .5].forEach(x => { b.box(x, .4, .24, .86, 2.7, .06, 0x6a3f26); b.box(x, 1.3, .28, .56, 1.55, .02, PAL.glass); }); b.ball(.12, 1.45, .32, .05, .05, .05, PAL.butter, 0); b.ball(-.12, 1.45, .32, .05, .05, .05, PAL.butter, 0);
    windowAt(b, 0, 5.4, 1.3, 1.75, t, 1, 0, 0);
    b.box(0, H + .2, .05, cw * .92, 1.5, .5, c); b.box(0, H + 1.7, .1, cw, .24, .7, t); b.gable(0, H + 1.94, .1, cw, 1.1, .6, t);
    paint(b, Signs.text('1882', { w: 220, h: 80, bg: t, fg: PAL.ink, font: 'Limelight', wt: 400, fit: .8 }), 0, H + 1.05, .32, 2.3, .84);
    b.end();
    /* bracket clock over the walk */
    const f = Signs.art(128, 128, (g) => { g.fillStyle = css(PAL.white); g.beginPath(); g.arc(64, 64, 60, 0, TAU); g.fill(); g.strokeStyle = css(PAL.ink); g.lineWidth = 7; g.stroke(); g.lineWidth = 5; for (let i = 0; i < 12; i++) { const a = i * TAU / 12; g.beginPath(); g.moveTo(64 + Math.cos(a) * 44, 64 + Math.sin(a) * 44); g.lineTo(64 + Math.cos(a) * 52, 64 + Math.sin(a) * 52); g.stroke(); } g.lineWidth = 8; g.beginPath(); g.moveTo(64, 64); g.lineTo(36, 62); g.stroke(); g.lineWidth = 5; g.beginPath(); g.moveTo(64, 64); g.lineTo(91, 40); g.stroke(); /* 9:08 */ });
    const cz = z1 - D + .5; b.bar(x1, 6.9, cz, x1 + 1.7, 6.9, cz, .06, PAL.iron); b.bar(x1 + 1.7, 6.9, cz, x1 + 1.7, 6.5, cz, .04, PAL.iron); b.add(GEO.cyl(18), PAL.ink, x1 + 1.7, 5.85, cz, .72, .34, .72, Math.PI / 2);
    World.cuts.add(f, x1 + 1.7, 5.85, cz + .18, 1.3, 1.3, 0); World.cuts.add(f, x1 + 1.7, 5.85, cz - .18, 1.3, 1.3, Math.PI);
    World.wall(x1 - W / 2 - cut / 2, z1 - D / 2, W - cut, D); World.wall(x1 - W / 2, z1 - D / 2 - cut / 2, W, D - cut); World.wall(x1 - cut * .62, z1 - cut * .62, cut * 1.1, cut * .9, Math.PI / 4);
  },

  house(b, o) {
    const w = o.w || 8, d = o.d || 9, h = o.h || 5.2, c = made('boards', o.c || PAL.white), rf = made('shingle', o.roof || 0x6a5a50), t = o.t || 0xfaf4e0, r = o.r;
    b.box(0, 0, 0, w, h, d, c); b.box(0, 0, 0, w + .1, .5, d + .1, 0xb8a98a);
    const side = o.side;
    b.gable(0, h, 0, side ? w + .9 : d + .9, 3 + (side ? 0 : .2), side ? d + .9 : w + .9, rf, side ? 0 : Math.PI / 2);
    if (!side) b.add(GEO.gable, c, 0, h - .02, 0, d + .06, 2.85, w - .1, 0, Math.PI / 2, 0);
    else b.add(GEO.gable, c, 0, h - .02, 0, w + .06, 2.7, d - .1);
    b.box(w * .25, h + 1.4, -d * .1, .7, 2.6, .7, PAL.brick);
    /* porch */
    b.box(0, 0, d / 2 + 1.1, w * .92, .4, 2.2, 0xa89a80); b.add(GEO.box, rf, 0, 2.95, d / 2 + 1.15, w * .98, .14, 2.6, .16);
    [-.42, -.14, .14, .42].forEach(q => b.box(q * w, .4, d / 2 + 2.05, .15, 2.4, .15, t));
    b.box(w * .1, .4, d / 2 + .03, .95, 2.1, .08, o.door || 0x7c3a28); windowAt(b, -w * .24, .95, 1.15, 1.35, t, 0, d / 2); windowAt(b, w * .34, .95, .85, 1.35, t, 0, d / 2);
    windowAt(b, -w * .24, 3.4, .9, 1.25, t, 0, d / 2); windowAt(b, w * .24, 3.4, .9, 1.25, t, 0, d / 2);
    [1, -1].forEach(s => { b.at(s * w / 2, 0, 0, s * Math.PI / 2); windowAt(b, -d * .22, 1, .9, 1.35, t, 0); windowAt(b, d * .22, 1, .9, 1.35, t, 0); windowAt(b, 0, 3.4, .9, 1.25, t, 0); b.end(); });
  },
  barn(b, o = {}) {
    const w = o.w || 11, d = o.d || 16, h = o.h || 9.5, c = made('boards', o.c || PAL.barn), t = PAL.white, rf = 0x5a5048;
    if (o.thru) {
      /* open at both ends so a car can pass */
      const g = 3.3; [1, -1].forEach(s => { b.box(s * (w / 2 - .15), 0, 0, .3, h * .5, d, c); b.box(s * (w / 2 + .02), .0, 0, .1, .5, d, t); [-.5, .5].forEach(e => { b.box(s * (w / 4 + g / 2 - .0), 0, e * (d - .3), w / 2 - g, h * .5, .3, c); b.box(s * (g + .14), 0, e * (d - .1), .28, h * .52, .5, t); }); });
      const e = profileGeo([[-.5, .5], [.5, .5], [.36, .8], [0, 1], [-.36, .8]]); [-.5, .5].forEach(k => { b.add(e, c, 0, 0, k * (d - .3), w, h, .3); b.box(0, h * .5 - .05, k * (d - .05), g * 2 + .6, .35, .5, t); b.box(0, h * .66, k * (d + .1), 1.5, 1.5, .1, 0x3a2a22); [-.95, .95].forEach(x => b.box(x, h * .64, k * (d + .14), .2, 1.9, .12, t)); });
      b.add(GAMBREL_ROOF, rf, 0, 0, 0, w, h, d + 1); b.box(0, .01, 0, w - .4, .04, d, 0xc9a45c);
      for (let i = 0; i < 9; i++) [1, -1].forEach(s => b.box(s * (w / 2 - 1.15), i % 2 * 0, -d / 2 + 1.6 + i * (d - 3.2) / 8, 1.4, 1.1 + (i % 3) * .55, 1.5, i % 2 ? 0xe2bd68 : 0xd2a850));
      [-.25, .25].forEach(k => b.box(0, h * .48, k * d, w - .5, .3, .3, 0x6a4c2e));
      return;
    }
    b.add(GAMBREL, c, 0, 0, 0, w, h, d); b.add(GAMBREL_ROOF, rf, 0, 0, 0, w, h, d + .8);
    const z = d / 2; b.box(0, 0, z, 4.2, 4, .14, shade(c, -.22)); [-2.1, 2.1].forEach(x => b.box(x, 0, z + .05, .25, 4.1, .16, t)); b.box(0, 4, z + .05, 4.45, .25, .16, t);
    [1, -1].forEach(s => b.add(GEO.box, t, 0, 2, z + .08, .2, 5.4, .08, 0, 0, s * .79)); b.box(0, h * .62, z, 1.5, 1.6, .16, 0x3a2a22); b.box(0, h * .6, z + .04, 1.8, .16, .16, t); b.box(0, h * .79, z + .04, 1.8, .16, .16, t);
    [1, -1].forEach(s => { for (let i = 0; i < 4; i++) b.box(s * w / 2, 1.5, (i - 1.5) * d / 4.6, .12, .9, .8, 0x3a2a22); });
  },
  silo(b, x, z, h = 11) { b.cyl(x, 0, z, 2, h, 0xd8c8a4, 14); for (let y = 1.4; y < h; y += 1.5) b.cyl(x, y, z, 2.04, .1, 0xa89a7a, 14); b.ball(x, h, z, 2.1, 1.5, 2.1, 0x8a3526, 2); },
  windmill(b, x, z) {
    const H = 11; [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([p, q]) => b.bar(x + p * 1.2, 0, z + q * 1.2, x + p * .15, H, z + q * .15, .06, PAL.steel));
    [3, 6, 8.6].forEach(y => { const k = lerp(1.2, .15, y / H); [[1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1], [-1, 1, 1, 1]].forEach(e => b.bar(x + e[0] * k, y, z + e[1] * k, x + e[2] * k, y, z + e[3] * k, .04, PAL.steel)); });
    b.at(x, H + .2, z, .6); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; b.add(GEO.box, made('iron', i % 2 ? PAL.white : 0xd6dcd2), Math.cos(a) * 1.05, Math.sin(a) * 1.05, .4, .34, 1.3, .04, 0, .35, a - Math.PI / 2); } b.ball(0, 0, .4, .2, .2, .2, PAL.barn, 1); b.box(0, -.05, -.9, .08, .1, 2.4, PAL.steel); b.box(0, -.4, -2, .05, .9, 1, PAL.barn); b.end();
  },
  farm(x, z, ry, o = {}) {
    const y = World.ground(x, z).y, b = World.region(x, z), c = Math.cos(ry), s = Math.sin(ry), at = (u, v) => [x + u * c + v * s, z - u * s + v * c];
    const put = (u, v, r, w, d, fn) => { const p = at(u, v), q = World.region(p[0], p[1]), gy = World.ground(p[0], p[1]).y - .25; q.at(p[0], gy, p[1], ry + r); fn(q); q.end(); if (w) World.wall(p[0], p[1], w, d, ry + r); };
    put(0, 0, 0, 8.4, 10, q => Build.house(q, { c: o.c || PAL.white, roof: o.roof || 0x4f6a5a, w: 8.4, d: 9.4 }));
    put(-22, -12, o.br || .0, 11, 16, q => Build.barn(q)); put(-13.5, -21, 0, 0, 0, q => Build.silo(q, 0, 0)); { const p = at(-13.5, -21); World.circle(p[0], p[1], 2.1, 'wall'); }
    put(11, -13, 0, 0, 0, q => Build.windmill(q, 0, 0)); { const p = at(11, -13); World.circle(p[0], p[1], 1.2, 'wall'); }
    put(15, -2, Math.PI / 2, 4, 7, q => { q.box(0, 0, 0, 4, 2.7, 7, 0xc98a52); q.gable(0, 2.7, 0, 4.7, 1.6, 7.6, 0x6a5a50); q.box(0, 0, 3.52, 1.2, 2, .08, 0x3a2a22); });
    (World.keep || (World.keep = [])).push([x, z, 13], [...at(-22, -12), 14], [...at(-13.5, -21), 5], [...at(11, -13), 5], [...at(15, -2), 7]);
    [[-9, 6, 'round'], [9, 7, 'round'], [-10, -8, 'round'], [3, -11, 'bloom'], [7, -8, 'bloom'], [1, -15.5, 'bloom'], [8.5, 1.5, 'bloom']].forEach(([u, v, k]) => { const p = at(u, v); if (World.clear2(p[0], p[1], 3)) World.tree(p[0], p[1], k === 'bloom' ? 1 : .95, k); });
  },
  haystack(x, z, k = 1) { const y = World.ground(x, z).y - .2, b = World.region(x, z); b.add(loft([{ t: 0, a: 1.9, b: 1.9 }, { t: 1.1, a: 2.15, b: 2.15 }, { t: 2.4, a: 1.5, b: 1.5 }, { t: 3.3, a: .35, b: .35 }], 14, 'y'), (q, h) => (h > 1 && h < 2 ? 0xe2bd68 : 0xd0a34c), x, y, z, k, k, k); World.circle(x, z, 1.9 * k, 'hay'); },
  board(x, z, ry, rect, w, h, y0 = 1.3, post = 0x6a4c2e, back = 0x4d5a50, lit = 0) {
    const y = World.ground(x, z).y, b = World.region(x, z); b.at(x, y, z, ry);
    const n = w > 4 ? [-w * .36, 0, w * .36] : w > 1.8 ? [-w * .32, w * .32] : [0]; n.forEach(q => b.box(q, -.3, -.12, .14, y0 + h + .3, .14, post));
    b.box(0, y0, -.03, w + .12, h + .12, .06, back); World[lit ? 'lit' : 'signs'].add(rect, 0, y0 + h / 2 + .06, .02, w, h, 0, frame(b)); b.end();
  }
};

Object.assign(World, {
  /* 0: strung from the exchange roof to the pole; past 0 it is cut and swinging */
  setTrunk(t) { const down = -Math.PI / 2; this.trunk.children[0].rotation.z = t <= 0 ? -this.trunkUp : down + (-this.trunkUp - down) * Math.exp(-t * 1.5) * Math.cos(t * 3.6); },
  clear2(x, z, m) { const n = this.nearRoad(x, z); return !(n && n.e < m); },

  buildTown() {
    const r = this.rnd, base = this.region(-1, -1);
    this.apron = [-99, -65]; /* the filling station's concrete, west to east */
    /* ground plane, then raised blocks with walks and lawns */
    base.box(0, -.75, -106, 474, .75, 398, 0xc6ab7c);
    const cols = [[-231, -125], [-115, -9], [9, 115], [125, 231]], rows = [[-104, -4.6], [-209.8, -116], [-299, -220.2]];
    cols.forEach(([x0, x1], i) => rows.forEach(([z0, z1], j) => {
      this.blocks.push([x0, x1, z0, z1]);
      const b = this.region((x0 + x1) / 2, (z0 + z1) / 2), core = (i === 1 || i === 2) && j < 2, w = 2.2;
      /* the walk is dropped where the filling station's drive crosses it */
      const [c0, c1] = this.apron, gap = x0 < c0 && x1 > c1 && z1 > -5, zb = gap ? z1 - w : z1; b.box((x0 + x1) / 2, -.3, (z0 + zb) / 2, x1 - x0, .43, zb - z0, PAL.walk); if (gap) [[x0, c0], [c1, x1]].forEach(([u, v]) => b.box((u + v) / 2, -.3, z1 - w / 2, v - u, .43, w, PAL.walk));
      let a0 = x0 + w, a1 = x1 - w; if (core && i === 1) a1 = -36; if (core && i === 2) a0 = 36;
      b.box((a0 + a1) / 2, -.3, (z0 + z1) / 2, a1 - a0, .45, z1 - z0 - w * 2, 0x8fa853);
      if (core) { const c = i === 1 ? -24.6 : 24.6; b.box(c, -.3, (z0 + z1) / 2, 22.6, .446, z1 - z0 - 8.4, 0xbfa77a); }
    }));
    [[-150, 62, 166, 56], [-24, 74, 38, 30], [30, 74, 46, 30], [160, 62, 146, 56], [-190, 13, 84, 14], [176, 13, 112, 14]].forEach(([x, z, w, d]) => this.region(x, z).box(x, -.2, z, w, .22, d, 0x8fa853));
    base.box(-58, -.2, 60, 46, .25, 44, 0xa89a80); base.box(76, -.2, 60, 40, .25, 44, 0x8d8272);
    /* stone crosswalks */
    [[0, -100.8, 18, 1.8], [0, -119.2, 18, 1.8], [0, -7, 18, 1.8]].forEach(([x, z, w, d]) => { for (let k = -4; k <= 4; k++) base.box(x + k * 2, .02, z, 1.3, .06, d, 0xe2d8c0); });

    /* ---- Division Street ---- */
    const W = [
      { w: 16, text: 'DIVISION ST. GARAGE', c: 0xb98a5e, t: 0xe8dcc0, big: 1, sbg: PAL.barn, sfg: PAL.white },
      { w: 8, text: 'CAFE', late: 1, c: 0x8f3f2a, awn: [0x3f7a6a, PAL.white], font: 'Limelight', sbg: 0x1f4a48 },
      { w: 9, text: 'CITY DRUG STORE', late: 1, c: 0xc99a6a, arch: 1, sbg: 0x4f7a45, sfg: PAL.white, awn: [0x4f7a45, PAL.cream] },
      { w: 11, text: 'HARDWARE & TIN SHOP', c: 0x9c4a30, h: 8.8, crest: 1, sbg: 0xd9a93a, sfg: PAL.ink },
      { w: 13, text: 'PALACE', late: 1, c: 0xd8b888, t: PAL.barn, h: 9.4, marquee: 1, font: 'Limelight', sbg: PAL.barn, door: 0x7c1f25 },
      { w: 7, text: 'BARBER', late: 1, c: 0x7d3a26, pole: 1, sbg: PAL.white, sfg: PAL.barn },
      { w: 12, text: 'DRY GOODS & NOTIONS', c: 0xb06a44, arch: 1, awn: [PAL.barn, PAL.cream] },
      { w: 8, text: 'MEATS', c: 0x94422c, sbg: PAL.white, sfg: PAL.barn, awn: [0x2f5257, PAL.white] },
      { w: 7.2, text: 'SHOES', c: 0xc58a5a, h: 8.6 }
    ], E = [
      { w: 8, text: 'BAKERY', c: 0xd2a878, awn: [0xd9a93a, PAL.white], sbg: 0x7c4a26 },
      { w: 13, text: 'FURNITURE', c: 0x8f3f2a, h: 8.9, crest: 1, arch: 1 },
      { w: 12, text: '5-10-25 CENT STORE', c: 0xb4623c, sbg: PAL.barn, sfg: PAL.butter, awn: [PAL.barn, PAL.white] },
      { w: 7, text: 'JEWELER', c: 0xc99a6a, font: 'Limelight', sbg: 0x1f4a48 },
      { w: 11, text: 'CLOTHIERS', c: 0x9c4a30, arch: 1, awn: [0x38505a, PAL.cream] },
      { w: 14.8, text: 'FARM IMPLEMENTS', c: 0xb98a5e, big: 1, sbg: 0x4f7a45, sfg: PAL.white }
    ], W2 = [
      { w: 8, text: 'LAND & INSURANCE', c: 0xc99a6a, h: 7.8 }, { w: 9, text: 'PRINTING', c: 0x8f3f2a, arch: 1, sbg: PAL.white, sfg: PAL.ink }, { w: 11, text: 'FEED & SEED', c: 0xb4623c, sbg: 0xd9a93a, sfg: PAL.ink }
    ], E2 = [
      { w: 14, text: 'STUART MERCANTILE', c: 0x94422c, h: 9, arch: 1, crest: 1, awn: [0x3f7a6a, PAL.cream] }, { w: 11, text: 'TOWN HALL · MARSHAL', late: 1, c: 0xd2b088, t: 0xf2e8cc, crest: 1, sbg: 0x25373c }, { w: 8, text: 'LAUNDRY', c: 0x9c4a30 }, { w: 9, text: 'CREAMERY', c: 0xc58a5a, sbg: PAL.white, sfg: 0x2f5257 }
    ];
    const row = (list, z, x, ry) => list.forEach(o => {
      const zc = z - o.w / 2, b = this.region(x, zc); b.at(x, .13, zc, ry); Build.shop(b, o); b.end();
      this.wall(x - Math.sin(ry) * 8.5, zc, 17, o.w); z -= o.w;
    });
    row(W, -8.6, -13.2, Math.PI / 2); row(E, -34, 13.2, -Math.PI / 2); row(W2, -134.4, -13.2, Math.PI / 2); row(E2, -120.2, 13.2, -Math.PI / 2);
    Build.bank(this.region(-13, -121));
    /* painted wall on the garage's Front Street side */
    { const b = this.region(-20, -8); const t = Signs.art(620, 250, (g, w, h) => { g.fillStyle = '#1f4a48'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f4d98b'; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, h - 28); g.fillStyle = '#f4d98b'; g.textAlign = 'center'; g.font = '96px Limelight, serif'; g.fillText('Mill Pond', w / 2, 116); g.font = '700 54px Jost, sans-serif'; g.fillText('FLOUR  ·  IT RISES', w / 2, 200); }); this.signs.add(t, -21.7, 5.6, -8.52, 12.4, 5); }

    /* ---- Hotel Stuart, across from the depot ---- */
    { const b = this.region(30, -14), c = made('brick', 0x9c4a30), t = PAL.stone;
      b.box(29, .1, -14.6, 31.6, 8.4, 12, c); b.box(19.2, .1, -27.2, 12, 8.4, 13.4, c); b.box(29, 8.5, -14.6, 32.2, .5, 12.6, t); b.box(19.2, 8.5, -27.2, 12.6, .5, 13.6, t);
      b.at(29, .13, -8.6, 0); for (let i = 0; i < 9; i++) { const x = (i - 4) * 3.4; windowAt(b, x, 5.3, 1.1, 1.8, t, 0, 0, .45); if (i !== 4) windowAt(b, x, 1.1, 1.3, 1.9, t, 0, 0, 1); }
      [-7.2, 0, 7.2].forEach(x => { b.bar(x, 3.05, 2.4, x, 3.4, 2.4, .02, PAL.iron); burner(b, x, 2.95, 2.4); });
      b.box(0, 0, 1.6, 26, .12, 3, 0xb8a98a); b.add(GEO.box, 0x3f6a5c, 0, 3.55, 1.7, 27, .16, 3.6, .1); for (let i = 0; i < 8; i++) b.cyl((i - 3.5) * 3.6, .1, 3.0, .11, 3.3, PAL.white, 8); b.box(0, 0, .08, 1.7, 2.7, .1, 0x4a2a1c);
      b.box(0, 9.0, .0, 15, 1.7, .3, PAL.ink); paint(b, Signs.text('HOTEL STUART', { w: 620, h: 78, bg: PAL.ink, fg: PAL.butter, font: 'Limelight', wt: 400, fit: .8 }), 0, 9.85, .17, 14.6, 1.5); b.end();
      b.at(13.2, .13, -21, -Math.PI / 2); for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 4; windowAt(b, x, 5.3, 1.1, 1.8, t, 0); windowAt(b, x, 1.1, 1.3, 1.9, t, 0); } b.end();
      this.wall(29, -14.6, 31.6, 12); this.wall(19.2, -27.2, 12, 13.4); }

    /* ---- the Rock Island depot ---- */
    { const b = this.region(38, 14); b.at(39, 0, 13.4, 0); const c = PAL.brick, t = PAL.stone;
      b.box(0, -.1, 1.6, 46, .5, 12.2, 0xb8a98a); b.box(0, .3, 0, 27, 3.7, 6.6, c); b.box(0, .3, 0, 27.2, .9, 6.8, t); b.add(HIP, 0x4f6a5a, 0, 3.8, 0, 32, 3.3, 11.6); b.box(0, 3.72, 0, 31.6, .16, 11.2, 0x6a4c34);
      [-1, 1].forEach(s => { for (let i = 0; i < 6; i++) { b.at((i - 2.5) * 4.3, .3, s * 3.3, s > 0 ? 0 : Math.PI); i === 2 || i === 4 ? (b.box(0, .02, .09, 1.7, 2.8, .14, t), b.box(0, .02, .13, 1.3, 2.6, .14, 0x3f6a5c), b.box(0, 1.3, .2, .9, .95, .03, PAL.glass)) : windowAt(b, 0, 1.0, 1.2, 1.7, t, 1, 0, .8); b.end(); } for (let i = 0; i < 6; i++) b.bar((i - 2.5) * 5, 2.6, s * 3.4, (i - 2.5) * 5, 3.75, s * 5, .07, 0x6a4c34); });
      b.box(0, .3, 3.6, 3, 3.6, 1.4, c); b.add(GEO.box, lit(1, PAL.glass), 0, 2.3, 4.32, 2.4, 1.5, .06); [-1, 1].forEach(s => [-8.6, 8.6].forEach(x => { b.bar(x, 3.72, s * 4.4, x, 3.3, s * 4.4, .02, PAL.iron); burner(b, x, 3.2, s * 4.4); })); b.box(4, 5.6, 0, .8, 2.4, .8, c);
      const t1 = Signs.text('STUART', { w: 360, h: 78, bg: PAL.white, fg: PAL.ink, wt: 800, line: PAL.ink, fit: .66 }), t2 = Signs.text('ROCK ISLAND', { w: 420, h: 78, bg: 0x25373c, fg: PAL.white, fit: .66 });
      [1, -1].forEach(s => { b.box(s * 16.05, 2.7, 0, .12, 1.1, 5, PAL.white); paint(b, t1, s * 16.13, 3.25, 0, 4.8, 1.0, s * Math.PI / 2); }); paint(b, t2, 0, 4.7, -5.0, 6.4, 1.15, Math.PI); paint(b, t1, 0, 4.7, 5.05, 5.6, 1.15);
      [-17, -19.4].forEach(x => { b.box(x, .3, 3, 1.5, .5, 2.4, 0x7a5434); b.box(x, .8, 2.6, 1, .8, .8, 0x9a6a3a); b.box(x + .2, .8, 3.5, .9, .6, .7, 0xb98a5e); }); b.end(); this.wall(39, 15, 46, 12.2); this.pads.push([16, 62, 8.9, 21.1, .4, 'walk']); }

    /* ---- filling station and exchange ---- */
    { const b = this.region(-82, -20); b.at(-82, .13, -21, 0); b.box(0, 0, 0, 9, 3.3, 6, PAL.white); b.box(0, 0, 0, 9.1, .8, 6.1, PAL.barn); b.add(HIP0, PAL.barn, 0, 3.3, 0, 10.4, 2.4, 7.4); b.box(0, 2.9, 5.4, 9.6, .3, 6, PAL.white); b.box(0, 3.2, 5.4, 9.8, .16, 6.2, PAL.barn); [-4, 4].forEach(x => b.box(x, 0, 7.8, .36, 2.95, .36, PAL.white));
      b.box(0, 0, 3.05, 1.1, 2.3, .08, 0x2f5257); windowAt(b, -2.8, 1, 1.8, 1.4, PAL.white, 0, 3, 1); windowAt(b, 2.8, 1, 1.8, 1.4, PAL.white, 0, 3, 1);
      [-1.6, 1.6].forEach(x => { b.box(x, 0, 9.4, .5, 1.5, .5, made('paint', PAL.barn)); b.cyl(x, 1.5, 9.4, .2, 1.3, made('glass', 0xcfe0d6), 12); b.cyl(x, 2.8, 9.4, .28, .14, made('paint', PAL.barn), 12); b.ball(x, 3.2, 9.4, .3, .32, .3, lit(2, PAL.white), 2); { const v = new THREE.Vector3(x, 3.2, 9.4).applyMatrix4(frame(b)); Glow.lamp(v.x, v.y, v.z, 1.5); } b.bar(x + .28, 1.3, 9.4, x + .42, .5, 9.6, .035, PAL.ink); });
      paint(b, Signs.text('GASOLINE  ·  FREE AIR', { w: 520, h: 60, bg: PAL.barn, fg: PAL.white, fit: .74 }), 0, 3.72, 8.0, 7.4, .84); b.box(0, 3.3, 7.9, 7.6, .9, .1, PAL.barn); b.end(); this.wall(-82, -21, 9, 6); [-1.6, 1.6].forEach(x => this.circle(-82 + x, -11.6, .4, 'pole')); [-4, 4].forEach(x => this.circle(-82 + x, -13.2, .3, 'pole'));
      /* the drive in from the road, wide enough to miss nothing: a slope up from the highway, then a slab standing clear of the lawn, with a white curb where it meets the grass */
      { const [x0, x1] = this.apron, X = (x0 + x1) / 2, W = x1 - x0, T = .2, zr = -4.3, zt = -7.1, zs = -11.3, zb = -18.2, hw = 6.5, a = Math.atan2(T - .035, zr - zt), L = Math.hypot(T - .035, zr - zt), slope = (x, w, up, h, c) => b.box(x, (T + .035) / 2 + up - h, (zr + zt) / 2, w, h, L, c, 0, a);
        this.pads.push([x0, x1, zt, zr, T, 'slab', 0], [x0, x1, zs, zt, T, 'slab'], [X - hw, X + hw, zb, zs, T, 'slab'], [x0, x1, zb, zs, .15, 'street']);
        slope(X, W, 0, .2, 0xcdc4a9); b.box(X, -.05, (zt + zs) / 2, W, .05 + T, zt - zs, 0xd3cbb2); b.box(X, -.05, (zs + zb) / 2, hw * 2, .05 + T, zs - zb, 0xc8bea0);
        for (let x = -92.6; x < -70; x += 6.8) { slope(x, .1, .006, .006, 0xb4ab92); b.box(x, T, (zt + zs) / 2, .1, .006, zt - zs, 0xb4ab92); }
        const curb = (x, z, w, d) => b.box(x, 0, z, w, T + .07, d, PAL.white), e = .24; [x0, x1].forEach(x => curb(x, (zt + zs) / 2, e, zt - zs + e)); [[x0, X - hw], [X + hw, x1]].forEach(([u, v]) => curb((u + v) / 2, zs, v - u + e, e)); [X - hw, X + hw].forEach(x => curb(x, (zs + zb) / 2, e, zs - zb));
        b.box(X, T, -11.6, 5.2, .12, 1.1, PAL.white); }
      const g = new Batch(); g.cyl(0, 0, 0, .24, 1.28, 0xd98a3a, 12); const gm = g.geometry(); this.gas = [-1.6, 1.6].map(x => { const m = new THREE.Mesh(gm, MAT.vc); m.position.set(-82 + x, 1.64, -11.6); this.scene.add(m); return m; });
      const disc = Signs.art(210, 210, (q, w, h) => { q.fillStyle = css(PAL.ink); q.beginPath(); q.arc(105, 105, 103, 0, TAU); q.fill(); q.fillStyle = css(PAL.white); q.beginPath(); q.arc(105, 105, 94, 0, TAU); q.fill(); q.fillStyle = css(PAL.barn); q.beginPath(); q.arc(105, 105, 80, 0, TAU); q.fill(); q.fillStyle = css(PAL.white); q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = '800 74px Jost, sans-serif'; q.fillText('GAS', w / 2, h / 2 + 5); });
      b.cyl(-66.5, .1, -7, .09, 5.2, PAL.white, 8); b.cyl(-97.5, .1, -7, .09, 5.2, PAL.white, 8); [[-97.5, -Math.PI / 2], [-66.5, Math.PI / 2]].forEach(([x, ry]) => { b.add(GEO.cyl(24), PAL.ink, x, 5.9, -7, 1.18, .12, 1.18, 0, 0, Math.PI / 2); [0, Math.PI].forEach(q => this.lit.add(disc, x + Math.sin(ry + q) * .08, 5.9, -7, 2.3, 2.3, ry + q)); this.circle(x, -7, .18, 'pole'); }); }
    { const b = this.region(58, -124); b.at(58, .13, -121, 0); Build.shop(b, { w: 14, d: 12, h: 8, c: 0xc99a6a, arch: 1, late: 1, text: 'TELEPHONE EXCHANGE', sbg: 0x25373c, sfg: PAL.white, door: 0x3f6a5c }); burner(b, 1.1, 2.75, .32); b.box(-5, 8, -2, .3, 5, .3, 0x6a4c34); [10.6, 11.4, 12.2].forEach(y => b.box(-5, y, -2, 3, .14, .14, 0x6a4c34)); b.end(); this.wall(58, -127, 14, 12);
      const X = this.trunkAt = { x: 53, z: -117.3 }; b.cyl(X.x, 0, X.z, .16, 8.4, 0x7a6248, 8, .75); b.box(X.x, 7.5, X.z, .14, .14, 2.2, 0x6a5238); b.box(X.x, 1.05, X.z + .2, .5, .85, .24, 0x8f9a98); b.box(X.x, 1.9, X.z + .2, .56, .07, .3, 0x59636a); b.cyl(X.x, 1.9, X.z + .2, .045, 5.6, 0x59636a, 6); this.circle(X.x, X.z, .3, 'pole');
      /* the cable hangs from the roof end, so it can drop when Henry cuts it */
      const P = [58.5, 9.3, -120.4], dx = X.x - P[0], dz = X.z - P[2], h = Math.hypot(dx, dz), l = Math.hypot(h, 1.75), cb = new Batch(); b.box(P[0], P[1] - .05, P[2] - .3, .1, .1, .7, PAL.iron); b.ball(P[0], P[1] + .1, P[2], .1, .13, .1, 0xa8cdbf, 1); for (let i = 0; i < 8; i++) { const s = q => [q * l / 8, -Math.sin(q / 8 * Math.PI) * .55], p = s(i), q = s(i + 1); cb.bar(p[0], p[1], 0, q[0], q[1], 0, .055, PAL.iron, 6); } this.trunk = new THREE.Group(); this.trunk.add(cb.mesh()); this.trunk.position.set(...P); this.trunk.rotation.y = Math.atan2(-dz, dx); this.scene.add(this.trunk); this.trunkUp = Math.atan2(1.75, h); this.setTrunk(0); }

    /* ---- All Saints on the skyline ---- */
    { const b = this.region(-78, -186), c = made('brick', 0xc99468), t = made('stone', 0xf0e4c6), g = made('paint', 0x86b39c); b.at(-78, .13, -184, 0);
      b.box(0, 0, 0, 14, 10, 30, c); b.box(0, 0, -3, 27, 10, 12, c); b.gable(0, 10, 0, 15, 4, 31, 0x9a5a3e); b.add(GEO.gable, 0x9a5a3e, 0, 10, -3, 13, 4, 28, 0, Math.PI / 2, 0);
      b.cyl(0, 11, -3, 6.2, 4.4, t, 20); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; b.box(Math.cos(a) * 6.1, 11.9, -3 + Math.sin(a) * 6.1, .8, 2.4, .8, lit(5, PAL.glass), -a); } b.cyl(0, 15.4, -3, 6.7, .5, t, 20); b.ball(0, 15.8, -3, 6.3, 6.4, 6.3, g, 3); b.cyl(0, 21.8, -3, 1, 1.8, t, 10); b.ball(0, 23.6, -3, 1.1, 1.2, 1.1, g, 2); b.box(0, 24.6, -3, .18, 2.2, .18, PAL.butter); b.box(0, 25.7, -3, 1.1, .18, .18, PAL.butter);
      [-1, 1].forEach(s => { b.box(s * 7.4, 0, 14, 5, 14.5, 5, c); b.box(s * 7.4, 14.4, 14, 5.5, .5, 5.5, t); b.cyl(s * 7.4, 14.9, 14, 2.2, 2, t, 12); b.ball(s * 7.4, 17, 14, 2.4, 2.6, 2.4, g, 2); b.box(s * 7.4, 19.4, 14, .14, 1.5, .14, PAL.butter); windowAt(b, s * 7.4, 9.4, 1.4, 2.4, t, 1, 16.5, 0); windowAt(b, s * 7.4, 3, 1.2, 2.2, t, 1, 16.5, 0); });
      b.add(GEO.cyl(20), t, 0, 9, 15.05, 2.4, .3, 2.4, Math.PI / 2); b.add(GEO.cyl(20), lit(7, 0x3f7a8a), 0, 9, 15.15, 1.9, .3, 1.9, Math.PI / 2); burner(b, 0, 6.5, 15.5, .16, 1.6); b.box(0, 0, 15.1, 3, 4.4, .3, 0x4a2a1c); b.add(GEO.cyl(16), 0x4a2a1c, 0, 4.4, 15.1, 1.5, .3, 1.5, Math.PI / 2); b.box(0, 0, 17, 8, .5, 4, t); b.end(); this.wall(-78, -184, 28, 32); (this.keep || (this.keep = [])).push([-78, -184, 22]); }

    /* ---- water tower, elevator, lumber ---- */
    { const b = this.region(158, -58); b.at(158, .1, -58, 0); [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([p, q]) => b.bar(p * 5, 0, q * 5, p * 2.9, 23, q * 2.9, .22, 0x8f9a98)); [7, 15].forEach(y => { const k = lerp(5, 2.9, y / 23); [[1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1], [-1, 1, 1, 1]].forEach(e => b.bar(e[0] * k, y, e[1] * k, e[2] * k, y, e[3] * k, .12, 0x8f9a98)); }); b.cyl(0, 0, 0, .5, 21, 0x8f9a98, 10);
      b.ball(0, 23, 0, 4.4, 2.6, 4.4, made('paint', 0xb9c4bd), 2); b.cyl(0, 23, 0, 4.4, 5.6, made('paint', 0xc9d2ca), 20); b.cyl(0, 23, 0, 5, .3, 0x7a8684, 20); b.cyl(0, 28.6, 0, 4.8, 2.9, PAL.barn, 20, .04); b.end(); const t = Signs.text('STUART', { w: 420, h: 100, bg: 0xc9d2ca, fg: PAL.ink, wt: 800, fit: .8 }); [0, 1, 2, 3].forEach(i => { const a = i * Math.PI / 2 - Math.PI / 4; for (let k = 0; k < 6; k++) { const q = a + ((k + .5) / 6 - .5) * 1.15; this.signs.add({ u0: lerp(t.u0, t.u1, k / 6), u1: lerp(t.u0, t.u1, (k + 1) / 6), v0: t.v0, v1: t.v1 }, 158 + Math.sin(q) * 4.44, 26.1, -58 + Math.cos(q) * 4.44, .87, 1.5, q); } }); this.circle(158, -58, 3, 'wall'); this.keep.push([158, -58, 9]); }
    { const b = this.region(-60, 46); b.at(-58, 0, 46, 0); const c = made('boards', 0xcdb98e); b.box(0, 0, 0, 10, 17, 11, c); b.gable(0, 17, 0, 10.8, 3.4, 11.8, 0x7a4a34); b.box(0, 18.6, 0, 4, 5.4, 9, c); b.gable(0, 24, 0, 4.8, 1.9, 9.8, 0x7a4a34); b.box(9, 0, 0, 8, 7, 11, shade(c, -.08)); b.add(GEO.box, 0x7a4a34, 9.2, 7.7, 0, 9, .3, 12, 0, 0, -.22); b.box(0, 0, -8.5, 5, 4.4, 6, shade(c, -.1)); b.gable(0, 4.4, -8.5, 5.8, 1.6, 6.6, 0x7a4a34); for (let y = 2; y < 17; y += 1.5) { b.box(0, y, 0, 10.06, .07, 11.06, shade(c, -.18)); }
      const t = Signs.text('FARMERS\nGRAIN CO.', { w: 440, h: 190, bg: c, fg: PAL.barn, wt: 800, fit: .84 }); paint(b, t, 0, 12.6, -5.56, 8.6, 3.7, Math.PI); paint(b, t, -5.06, 12.6, 0, 8.6, 3.7, -Math.PI / 2); b.end(); this.wall(-58, 46, 10, 11); this.wall(-49, 46, 8, 11); }
    { const b = this.region(80, 48); b.at(74, 0, 48, 0); b.box(0, 0, 0, 24, 5, 10, made('boards', 0xb98a5e)); b.gable(0, 5, 0, 1, 1, 1, 0x7a4a34); b.add(GEO.gable, 0x6a5a50, 0, 5, 0, 11, 2.4, 25, 0, Math.PI / 2, 0); paint(b, Signs.text('LUMBER & COAL', { w: 520, h: 74, bg: 0x25373c, fg: PAL.butter }), 0, 3.7, -5.06, 12, 1.7, Math.PI); b.end(); this.wall(74, 48, 24, 10); }
    /* stock pens and a barricade where Division runs out */
    { const b = this.region(0, 80); [-3, 0, 3].forEach(x => b.box(x, 0, 80, .16, 1.5, .16, 0x6a4c2e)); [.5, 1.05].forEach(y => b.box(0, y, 79.9, 8.4, .3, .07, PAL.white)); this.wall(0, 80, 9, .5).tall = 2.3; const t = Signs.text('ROAD OUT', { w: 300, h: 70, bg: PAL.white, fg: PAL.barn, wt: 800 }); this.signs.add(t, 0, 2.05, 79.8, 3.4, .8, Math.PI); b.box(0, 1.6, 79.9, 3.6, .9, .06, PAL.barn); }

    /* ---- houses ---- */
    const hc = [PAL.white, 0xf3e3b4, 0xd6dfc8, PAL.white, 0xe9d2b0, 0xc9d8d4, 0xf0c9a8], rc = [0x4f6a5a, 0x6a5a50, 0x7a4a34, 0x59606a, 0x8a3526];
    const homes = (x0, x1, z, ry) => { for (let x = x0 + 7; x < x1 - 5; x += 16.5 + r() * 3) { if (this.blocked(x, z, 6)) continue; const b = this.region(x, z); b.at(x, .15, z, ry); Build.house(b, { c: pick(r, hc), roof: pick(r, rc), side: r() < .4, w: 7.6 + r() * 1.6, d: 8.6 }); b.end(); this.wall(x, z, 8.8, 9.4, ry); } };
    [[-228, -128], [-112, -38], [70, 113], [128, 228]].forEach(([a, c]) => homes(a, c, -129, 0));
    [[-228, -128], [-112, -38], [38, 113], [128, 146], [172, 228]].forEach(([a, c]) => homes(a, c, -91, Math.PI));
    [[-228, -128], [38, 113], [128, 228]].forEach(([a, c]) => homes(a, c, -197, Math.PI));
    [[-228, -128], [-112, -12], [12, 113], [128, 228]].forEach(([a, c]) => homes(a, c, -233, 0));
    [[-228, -128], [50, 113], [128, 228]].forEach(([a, c]) => homes(a, c, -20, 0));
    [[-22, -176, Math.PI / 2], [-22, -193, Math.PI / 2], [22, -176, -Math.PI / 2], [22, -193, -Math.PI / 2]].forEach(([x, z, ry]) => { const b = this.region(x, z); b.at(x, .15, z, ry); Build.house(b, { c: pick(r, hc), roof: pick(r, rc) }); b.end(); this.wall(x, z, 9.4, 8.8); });

    /* ---- street furniture and angle parking ---- */
    for (let z = -16; z > -166; z -= 21) [1, -1].forEach(s => { if (Math.abs(z + 110) < 13) return; const x = s * 10.1, b = this.region(x, z); b.cyl(x, .13, z, .16, .5, 0x2f4a46, 8); b.cyl(x, .5, z, .075, 3.4, 0x2f4a46, 8); [[0, .5], [.42, 0], [-.42, 0]].forEach(q => b.ball(x, 3.9 + q[1], z + q[0], .19, .21, .19, lit(2, 0xfff3cc), 1)); Glow.lamp(x, 4.1, z, 1.9); b.box(x, 3.76, z, .06, .06, .9, 0x2f4a46); this.circle(x, z, .2, 'pole'); });
    [[-10, -98], [10, -122.5], [-10, -22]].forEach(([x, z]) => { const b = this.region(x, z); const R = made('paint', PAL.barn); b.cyl(x, .13, z, .17, .65, R, 10); b.ball(x, .8, z, .18, .16, .18, R, 1); b.add(GEO.cyl(8), R, x, .55, z, .09, .5, .09, 0, 0, Math.PI / 2); this.circle(x, z, .22, 'pole'); });
    const pk = ['modelA', 'coupe', 'truck', 'modelA', 'coupe', 'ford', 'modelA'], tint = [0x2b3231, 0x3d6a52, 0x59606a, 0x8a7a55, 0x2f5f68, 0x4a5a78, 0xb08a4a];
    const park = (x, z, s) => { const kind = pick(r, pk), a = s > 0 ? Math.PI * .5 + .75 : -Math.PI * .5 - .75 + Math.PI * 0, ry = s > 0 ? 2.32 : -2.32; parkCar(this.region(x, z), kind, x, .03, z, ry, kind === 'ford' ? { paint: 0x59606a } : { paint: pick(r, tint) }); this.wall(x, z, 1.7, 4.5, ry, 'car'); };
    [-20, -24.4, -37, -50, -54.4, -58.8, -76, -86].forEach(z => park(-6.9, z, -1)); [-42, -46.4, -60, -73, -77.4, -90, -141, -145.4, -158].forEach(z => park(6.9, z, 1)); [-150, -154.4, -160].forEach(z => park(-6.9, z, -1));

    this.scene.onBeforeRender = (gl, scene, cam) => Day.cull(cam);
    /* ---- signs at the edge of town ---- */
    const lim = Signs.art(360, 210, (g, w, h) => { g.fillStyle = '#f7f3e6'; g.fillRect(0, 0, w, h); g.strokeStyle = '#17302f'; g.lineWidth = 9; g.strokeRect(12, 12, w - 24, h - 24); g.fillStyle = '#17302f'; g.textAlign = 'center'; [['STUART', 800, 92, 106], ['SPEED LIMIT 20', 700, 46, 170]].forEach(([t, wt, s, y]) => { g.font = `${wt} ${s}px Jost, sans-serif`; const m = g.measureText(t).width; if (m > w - 64) g.font = `${wt} ${s * (w - 64) / m}px Jost, sans-serif`; g.fillText(t, w / 2, y); }); });
    Build.board(-246, 7.4, -Math.PI / 2, lim, 4.6, 2.68, 1.5, 0x6a4c2e, 0x4d5a50, 1); Build.board(246, -7.4, Math.PI / 2, lim, 4.6, 2.68, 1.5, 0x6a4c2e, 0x4d5a50, 1);
    const us6 = Signs.art(150, 170, g => { g.fillStyle = '#f7f3e6'; g.beginPath(); g.moveTo(10, 30); g.quadraticCurveTo(40, 34, 75, 8); g.quadraticCurveTo(110, 34, 140, 30); g.quadraticCurveTo(150, 120, 75, 164); g.quadraticCurveTo(0, 120, 10, 30); g.fill(); g.strokeStyle = '#17302f'; g.lineWidth = 6; g.stroke(); g.fillStyle = '#17302f'; g.textAlign = 'center'; g.font = '700 24px Jost, sans-serif'; g.fillText('IOWA  US', 75, 58); g.font = '800 84px Jost, sans-serif'; g.fillText('6', 75, 134); });
    [[-330, 6.4, -Math.PI / 2], [262, 6.4, -Math.PI / 2], [880, 6.4, -Math.PI / 2], [330, -6.4, Math.PI / 2]].forEach(([x, z, ry]) => { const b = this.region(x, z); b.box(x, 0, z, .12, 2.9, .12, 0x6a4c2e); this.cuts.add(us6, x + Math.sin(ry) * .1, 2.35, z, .95, 1.08, ry); });
    this.scene.add(this.cuts.mesh(Signs.cut));
  },

  buildCountry() {
    const H = this.byId.hill, L = this.byId.lane, r = this.rnd;
    /* farms within sight of the road */
    [[360, -92, 0, {}], [610, -74, 0, { c: 0xf3e3b4, roof: 0x7a4a34 }], [840, -96, 0, { roof: 0x8a3526 }], [-420, -80, 0, {}], [-640, -100, 0, { c: 0xd6dfc8 }], [500, 116, Math.PI, { roof: 0x7a4a34 }], [250, 150, Math.PI, {}], [-330, 130, Math.PI, { c: 0xf3e3b4 }],
      [1346, 214, -.9, { roof: 0x8a3526 }], [1420, 470, -1.4, {}], [1140, 560, 1.2, { c: 0xf3e3b4 }], [860, 760, 1.9, { roof: 0x7a4a34 }], [860, 1070, 1.5, {}], [1500, 1310, -1.3, { c: 0xd6dfc8 }], [1040, 1480, 1.2, {}], [1180, 100, .6, { roof: 0x4f6a5a }], [820, 330, 1.4, {}], [1210, 1510, 2.6, { c: 0xf3e3b4 }]
    ].forEach(a => Build.farm(...a));

    /* the open barn on the farm lane */
    const n = L.near(1224, 1294), p = L.at(n.s); this.barnS = n.s; this.barn = p;
    { const b = this.region(p.x, p.z), D = 24, W = 12.4; b.at(p.x, p.y - .02, p.z, p.yaw); Build.barn(b, { thru: 1, w: W, d: D, h: 11 }); b.end();
      const c = Math.cos(p.yaw), s = Math.sin(p.yaw), w = (u, v, a, d) => this.wall(p.x + u * c + v * s, p.z - u * s + v * c, a, d, p.yaw, 'wall');
      [1, -1].forEach(k => { w(k * (W / 2 - 1.1), 0, 2.2, D); [1, -1].forEach(e => w(k * (W / 4 + 1.65), e * (D / 2 - .2), W / 2 - 3.3, .6)); });
      this.keep.push([p.x, p.z, 17]); const f = L.at(n.s - 46, 26); Build.farm(f.x, f.z, f.yaw - 1.9, { roof: 0x4f6a5a }); }

    /* the bridge */
    { const s0 = H.bridge[0], s1 = H.bridge[1], G = made('iron', 0x7a4a34);
      for (let s = s0 - 1; s < s1 + 1; s += .62) { const q = H.at(s), b = this.region(q.x, q.z); b.at(q.x, q.y, q.z, q.yaw); b.box(0, -.12, 0, 8.6, .2, .54, Math.round(s / .62) % 2 ? 0xb08a5a : 0xa07c4e); b.end(); }
      for (const side of [1, -1]) {
        const at = (s, y) => { const q = H.at(s, side * 4.3); return [q.x, q.y + y, q.z]; }, m = 6, gap = (s1 - s0) / m, b = this.region(at(s0, 0)[0], at(s0, 0)[2]);
        for (let i = 0; i <= m; i++) { const s = s0 + i * gap; if (i > 0 && i < m) b.bar(...at(s, -.4), ...at(s, 3.1), .1, G); if (i < m) { b.bar(...at(s, -.35), ...at(s + gap, -.35), .16, G); b.bar(...at(s, .95), ...at(s + gap, .95), .07, G); if (i > 0 && i < m - 1) b.bar(...at(s, 3.1), ...at(s + gap, 3.1), .14, G); if (i === 0) b.bar(...at(s, 0), ...at(s + gap, 3.1), .14, G); else if (i === m - 1) b.bar(...at(s, 3.1), ...at(s + gap, 0), .14, G); else b.bar(...(i % 2 ? at(s, 3.1) : at(s, 0)), ...(i % 2 ? at(s + gap, 0) : at(s + gap, 3.1)), .07, G); } }
        for (let i = 0; i < 8; i++) { const s = lerp(s0, s1, (i + .5) / 8), q = H.at(s, side * 4.35); this.wall(q.x, q.z, .4, (s1 - s0) / 8 + .3, q.yaw, 'rail'); }
        [s0, s1].forEach(s => { const q = H.at(s, side * 4.4); const c = this.region(q.x, q.z); c.at(q.x, q.y, q.z, q.yaw); c.box(0, -6, 0, 1.5, 7, 1.5, 0xb8ad94); c.end(); this.circle(q.x, q.z, .7, 'pole'); });
      }
      [s0 + 8, s1 - 8].forEach(s => { const q = H.at(s), b = this.region(q.x, q.z); b.at(q.x, q.y, q.z, q.yaw); b.box(0, -7, 0, 9, 6.6, 1.2, 0xb8ad94); b.end(); }); }

    /* fences */
    const side = (R, s0, s1, off, gap) => { const pts = []; for (let s = s0; s <= s1; s += 24) { const q = R.at(s, off); pts.push([q.x, q.z]); } this.fence(pts, gap); };
    [1, -1].forEach(k => { side(H, 62, H.bridge[0] - 26, k * 13.8, 5); side(H, H.bridge[1] + 26, H.stop - 250, k * 13.8, 5); side(L, 14, n.s - 16, k * 7.5, 4.6); side(L, n.s + 16, L.len - 14, k * 7.5, 4.6); });
    this.fence([[250, -14.4], [990, -14.4]], 5.5); this.fence([[-820, -14.4], [-250, -14.4]], 5.5); this.fence([[-820, 38], [-250, 38]], 5.5); this.fence([[250, 38], [986, 38]], 5.5); this.fence([[1014, 38], [1700, 38]], 5.5); this.fence([[1012, -14.4], [1700, -14.4]], 5.5);

    /* roadside rhyme, read one board at a time heading east */
    ['THE ROCK ISLAND', "HAULS A MILE OF FREIGHT", "IT WON'T SLOW DOWN", "AND IT WON'T WAIT", 'Prairie Soap'].forEach((t, i) => Build.board(330 + i * 74, 7.6, -Math.PI / 2, Signs.text(t, { w: 440, h: 100, bg: PAL.barn, fg: PAL.white, font: i === 4 ? 'Limelight' : 'Jost', wt: i === 4 ? 400 : 700, fit: .56 }), 4.2, .96, 1.25));
    /* billboards */
    const bill = (bg, fg, a, b2, c) => Signs.art(620, 270, (g, w, h) => { g.fillStyle = css(bg); g.fillRect(0, 0, w, h); g.fillStyle = css(shade(bg, .22)); g.beginPath(); g.arc(w * .84, h * .95, h * .8, 0, TAU); g.fill(); g.fillStyle = css(fg); g.font = '86px Limelight, serif'; g.fillText(a, 34, 112); g.font = '600 46px Jost, sans-serif'; g.fillText(b2, 36, 176); g.font = '600 34px Jost, sans-serif'; g.fillText(c, 36, 228); });
    Build.board(-560, -20, -Math.PI / 2 + .3, bill(0x1f4a48, PAL.butter, 'Hotel Stuart', 'Clean beds, hot suppers', 'Across from the depot'), 9.2, 4, 1.3);
    Build.board(228 + 60, -19, -Math.PI / 2 + .3, bill(PAL.barn, PAL.white, 'Prairie Soap', 'Gets the dust out', '5 cents a cake'), 9.2, 4, 1.3);
    Build.board(766, -20, -Math.PI / 2 + .3, bill(0xd9a93a, PAL.ink, 'Mill Pond', 'The flour that rises', 'Ask your grocer'), 9.2, 4, 1.3);
    Build.board(914, 7.6, -Math.PI / 2, Signs.text('R.R. CROSSING\nTURN RIGHT', { w: 330, h: 150, bg: 0xd9a93a, fg: PAL.ink, wt: 800, fit: .72, line: PAL.ink }), 3.0, 1.36, 1.3);

    /* haystacks and grazing cattle */
    [[1060, 150], [1072, 160], [1230, 470], [1240, 484], [1180, 700], [1000, 740], [1010, 752], [1120, 1040], [1290, 1130], [1304, 1138], [1460, 1400], [1240, 1440], [1090, 1560], [420, -60], [432, -66], [700, 90], [712, 98], [-500, -60], [-512, -52]].forEach(([x, z]) => { if (this.clear(x, z, 6)) Build.haystack(x, z, .9 + r() * .35); });
    const cg = [cowGeo(r), cowGeo(r), cowGeo(r)];
    [[1120, 230, 5], [1390, 560, 6], [1110, 860, 5], [880, 900, 4], [1130, 1200, 4], [1480, 1210, 5], [480, -50, 5], [780, 70, 4], [-380, -46, 5]].forEach(([x, z, n]) => { for (let i = 0; i < n; i++) { const a = x + (r() - .5) * 34, b = z + (r() - .5) * 26; if (!this.clear(a, b, 11)) continue; const g = cg[i % 3], q = this.region(a, b); q.at(a, this.ground(a, b).y, b, r() * TAU); const C = g.attributes.color.array; let k = -1; q.add(g, () => { k++; return [C[k * 3], C[k * 3 + 1], C[k * 3 + 2]]; }); q.end(); this.circle(a, b, .8, 'cow'); } });
  }
});
