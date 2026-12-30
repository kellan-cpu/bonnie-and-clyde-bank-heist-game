'use strict';
/* Part 2: inside the First National Bank. You are Clyde. The gun is only ever pointed
   to keep people still, and the only thing it can shoot is the ceiling. */

const Chips = makeDebris(() => 0);
const ROOM = { x: 7.2, z: 5.4, h: 3.5 };

const Bank = {
  title: 'Hold the bank', mode: 'bank',

  /* ================= the room ================= */
  build() {
    const sc = this.scene = new THREE.Scene(); sc.background = new THREE.Color(0x14292a);
    const S = this.signs = Object.assign(Object.create(Signs), { size: 1024, tall: 1024, x: 4, y: 4, row: 0 }); S.init();
    const b = new Batch(), sg = new SignBatch(), X = ROOM.x, Z = ROOM.z, H = ROOM.h, W = 0xe8dcb8, WN = made('wood', 0x6a3f26), WN2 = made('wood', 0x7d4c2e), SAGE = 0xa9bda0, BR = made('brass', 0xc9993c), ST = PAL.steel, IR = h => made('iron', h), PO = h => made('polish', h), LQ = h => made('paint', h);
    /* floors */
    for (let i = 0; i < 16; i++) for (let j = 0; j < 12; j++) { const x = -X + .45 + i * .9, z = -Z + .45 + j * .9; if (z < -1.2) continue; if (x + z > 10.1) continue; b.box(x, -.12, z, .9, .12, .9, PO((i + j) % 2 ? 0xefe4c6 : 0x7f9a82)); }
    for (let i = 0; i < 18; i++) b.box(-X + .4 + i * .8, -.12, -3.3, .79, .12, 4.24, made('wood', i % 3 ? (i % 2 ? 0xa8764a : 0x9c6b42) : 0xb07e50));
    b.add(prismGeo([[X + .3, 2.1], [X + 3, 2.1], [X + 3, Z + 3], [3.9, Z + 3], [3.9, Z + .3]]), 0xcfc4a4, 0, -.16, 0, 1, .12, 1);
    b.box(0, -.4, 0, 60, .1, 60, 0x14292a);
    /* walls: sage above a walnut wainscot, cut away on the near side */
    const wall = (x, z, w, d, y0, y1, c) => b.box(x, y0, z, w, y1 - y0, d, c), T = .3;
    const run = (x0, x1) => { const c = (x0 + x1) / 2, w = x1 - x0; wall(c, -Z - T / 2, w, T, 0, H, SAGE); wall(c, -Z + .03, w, .06, 0, 1.15, WN); b.box(c, 1.15, -Z + .05, w, .08, .12, WN2); b.box(c, H - .28, -Z + .05, w, .28, .14, W); b.box(c, H, -Z - T / 2, w, .05, T, PAL.ink); };
    run(-X - T, -4.05); run(-1.55, X + T); wall(-2.8, -Z - T / 2, 2.5, T, 2.62, H, SAGE); b.box(-2.8, H, -Z - T / 2, 2.5, .05, T, PAL.ink); b.box(-2.8, H - .28, -Z + .05, 2.5, .28, .14, W);
    wall(-X - T / 2, 0, T, Z * 2, 0, H, 0xb7c8ab); wall(-X + .03, 0, .06, Z * 2, 0, 1.15, WN); b.box(-X + .05, 1.15, 0, .12, .08, Z * 2, WN2); b.box(-X + .05, H - .28, 0, .14, .28, Z * 2, W); b.box(-X - T / 2, H, 0, T, .05, Z * 2 + T * 2, PAL.ink);
    /* east wall with three windows on Division Street */
    const wz = this.winZ = [-3.9, -1.35, 1.2], ww = 1.5, east = (z0, z1) => { const c = (z0 + z1) / 2, d = z1 - z0; wall(X + T / 2, c, T, d, 0, H, 0x93aa8d); };
    let p = -Z - T; wz.forEach(z => { east(p, z - ww / 2); wall(X + T / 2, z, T, ww, 0, .95, 0x93aa8d); wall(X + T / 2, z, T, ww, 2.85, H, 0x93aa8d); p = z + ww / 2; [z - ww / 2, z + ww / 2].forEach(q => b.box(X - .02, .95, q, .1, 1.95, .12, W)); b.box(X - .02, 2.85, z, .1, .16, ww + .24, W); b.box(X - .06, .87, z, .24, .1, ww + .3, W); b.box(X + .12, .95, z, .05, 1.9, .06, W); b.box(X + .12, 1.9, z, .05, .06, ww, W); }); east(p, 2.4);
    wall(X - .03, (-Z + 2.4) / 2, .06, Z + 2.4, 0, .86, WN); b.box(X + T / 2, H, (-Z - T + 2.4) / 2, T, .05, Z + T + 2.4, PAL.ink);
    /* near wall and corner entry, cut at knee height */
    const lw = (4.2 + X + T); b.box(-X - T + lw / 2, 0, Z + T / 2, lw, .42, T, W); b.box(-X - T + lw / 2, .42, Z + T / 2, lw, .05, T, PAL.ink);
    b.at(5.8, 0, 4.0, -Math.PI / 4 * -1); const cw = 4.2;
    [-1, 1].forEach(s => { b.box(s * 1.65, 0, .1, .95, .42, T, W); b.box(s * 1.65, .42, .1, .95, .05, T, PAL.ink); b.box(s * 1.12, 0, .1, .16, 2.7, .3, WN); }); b.box(0, 2.62, .1, 2.4, .2, .32, WN); b.box(0, -.02, .1, 2.2, .05, .6, 0xb8ad94);
    b.end();
    [-1, 1].forEach(s => { b.at(5.8 + s * 1.04 * Math.SQRT1_2, 0, 4.0 - s * 1.04 * Math.SQRT1_2, Math.PI / 4 + s * 1.9); b.box(-s * .5, .08, 0, 1.0, 2.4, .06, WN2); b.box(-s * .5, .9, 0, .64, 1.4, .075, PAL.glass); b.end(); });
    /* teller line */
    const cx0 = -X, cx1 = 2.5, cl = cx1 - cx0, cc = (cx0 + cx1) / 2, cz = -1.1;
    b.box(cc, 0, cz, cl, 1.05, .56, WN); b.box(cc, 0, cz + .3, cl, .14, .06, 0x4a2a1c); b.box(cc, 1.05, cz, cl + .06, .08, .84, PO(0xf1ead6)); b.box(cc, 1.02, cz + .36, cl, .06, .06, BR);
    for (let i = 0; i < 10; i++) b.box(cx0 + .5 + i * .97, .24, cz + .29, .72, .66, .05, i % 2 ? WN2 : 0x83522f);
    const cage = new Batch(); cage.box(cc, 2.22, cz, cl, .13, .16, BR); b.box(cc, 1.14, cz, cl, .05, .08, BR); this.tills = [-4.6, -1.6, 1.3];
    for (let x = cx0 + .1; x < cx1; x += .22) if (!this.tills.some(t => Math.abs(t - x) < .46)) cage.box(x, 1.15, cz, .035, 1.08, .035, BR);
    this.tills.forEach(t => { [-.48, .48].forEach(s => cage.box(t + s, 1.13, cz, .08, 1.12, .1, BR)); cage.box(t, 1.86, cz, .96, .07, .1, BR); for (let k = -3; k <= 3; k++) cage.box(t + k * .13, 1.9, cz, .03, .32, .035, BR); b.box(t, 1.135, cz + .12, .62, .02, .34, 0x4f7a45); }); b.box(cx1, 0, cz, .16, 2.5, .62, WN2); b.ball(cx1, 2.6, cz, .13, .13, .13, BR, 1);
    /* the signs hang on the counter front: over the windows they hid whoever stood behind */
    ['PAYING', 'RECEIVING', 'LOANS'].forEach((t, i) => { b.box(this.tills[i], .44, cz + .33, 1.5, .4, .05, PAL.ink); sg.add(S.text(t, { w: 220, h: 56, bg: PAL.ink, fg: PAL.butter, fit: .74 }), this.tills[i], .64, cz + .36, 1.44, .366); });
    this.cageMat = pbr({ vertexColors: true, transparent: true }); sc.add(cage.mesh(this.cageMat));
    /* gate and railing */
    b.box(3.75, 0, cz, .14, 1.1, .16, WN2); b.ball(3.75, 1.16, cz, .1, .1, .1, BR, 1); b.at(3.7, 0, cz, 1.25); b.box(-.52, .2, 0, 1, .72, .06, WN2); b.end();
    b.box(5.5, .92, cz, 3.4, .08, .16, WN2); for (let x = 3.95; x < X; x += .28) b.cyl(x, .08, cz, .035, .84, WN, 6); b.box(5.5, 0, cz, 3.4, .08, .16, WN);
    /* office: desk, chair, telephone, files */
    b.box(5.0, .72, -3.3, 1.9, .07, .95, WN2); [-.65, .65].forEach(s => b.box(5.0 + s, 0, -3.3, .5, .72, .82, WN)); b.box(5.3, .79, -3.25, .62, .05, .44, PAL.white); b.box(5.3, .8, -3.25, .02, .06, .44, PAL.barn); b.box(4.72, .79, -3.5, .36, .04, .26, 0x8f3f2a); b.cyl(5.75, .79, -3.55, .07, .03, 0x3f6a5c, 10); b.cyl(5.75, .82, -3.55, .015, .32, BR, 6); b.cyl(5.75, 1.1, -3.55, .16, .1, 0x3f6a5c, 12, .55);
    b.cyl(5.0, 0, -4.35, .05, .45, PAL.iron, 6); b.box(5, .45, -4.35, .46, .06, .46, WN2); b.box(5, .5, -4.58, .46, .52, .05, WN2);
    [2.3, 2.95, 3.6].forEach((x, i) => { b.box(x, 0, -5.02, .6, 1.42, .66, LQ(i % 2 ? 0x4f6a5a : 0x59766a)); for (let k = 0; k < 4; k++) { b.box(x, .08 + k * .34, -4.68, .52, .28, .02, LQ(i % 2 ? 0x5f7d6c : 0x6b8a7c)); b.box(x, .22 + k * .34, -4.66, .14, .03, .03, BR); } });
    b.box(-6.55, 0, -3.6, .9, .95, 1.7, WN2); b.box(-6.55, .95, -3.6, .8, .32, .5, 0x59606a); b.box(-6.5, .95, -4.2, .5, .1, .36, PAL.white); /* adding machine */
    b.box(-6.72, .98, -1.75, .34, .06, .2, PAL.barn); b.ball(-6.72, 1.06, -1.75, .06, .05, .06, 0xe9d2b0, 1); /* the alarm button */
    /* lobby: check stand, bench, fern, radiator, spittoon, rug */
    b.cyl(-1.9, 0, 2.2, .32, .1, WN, 14); b.cyl(-1.9, .1, 2.2, .09, .92, WN2, 8); b.box(-1.9, 1.0, 2.2, 1.6, .07, .72, WN2); b.box(-1.9, 1.07, 2.2, 1.4, .02, .5, 0x4f7a45); b.cyl(-1.9, 1.08, 2.2, .06, .1, PAL.ink, 8); b.box(-2.35, 1.09, 2.2, .26, .01, .16, PAL.white); b.box(-1.45, 1.09, 2.25, .26, .01, .16, PAL.white);
    b.box(-6.62, .4, 2.5, .62, .08, 2.6, WN2); [-1.1, 1.1].forEach(s => b.box(-6.62, 0, 2.5 + s, .5, .4, .1, WN)); b.box(-6.94, .48, 2.5, .06, .6, 2.6, WN2);
    b.cyl(-6.6, 0, 4.7, .3, .5, 0xa4492f, 12, 1.25); for (let i = 0; i < 13; i++) { const a = i / 13 * TAU, r = .34 + (i % 3) * .1; b.add(GEO.ball(1), i % 2 ? 0x5f8a48 : 0x4f7a45, -6.6 + Math.cos(a) * r, .86 + (i % 3) * .16, 4.7 + Math.sin(a) * r, .3, .06, .1, 0, -a, .5); }
    b.cyl(-3.4, 0, 1.5, .15, .16, BR, 12, .7); b.cyl(-3.4, .16, 1.5, .12, .08, BR, 12, 1.5);
    for (let i = 0; i < 9; i++) b.box(-6.98, .1, -.1 - i * .0 + (i - 4) * .0, .001, .001, .001, ST);
    b.box(4.4, .005, 2.3, 2.5, .012, 1.7, made('cloth', 0x9c4a30), Math.PI / 4); b.box(4.4, .012, 2.3, 2.1, .012, 1.3, made('cloth', 0xd9a93a), Math.PI / 4); b.box(4.4, .018, 2.3, 1.9, .012, 1.1, made('cloth', 0x9c4a30), Math.PI / 4);
    /* wall pieces */
    sg.add(S.art(210, 250, (g, w, h) => { g.fillStyle = '#f7f3e6'; g.fillRect(0, 0, w, h); g.fillStyle = '#b4371f'; g.fillRect(0, 0, w, 62); g.fillStyle = '#f7f3e6'; g.textAlign = 'center'; g.font = '700 40px Jost, sans-serif'; g.fillText('APRIL', w / 2, 46); g.fillStyle = '#17302f'; g.font = '800 128px Jost, sans-serif'; g.fillText('16', w / 2, 180); g.font = '600 30px Jost, sans-serif'; g.fillText('Monday 1934', w / 2, 228); }), 1.5, 2.25, -Z + .09, .72, .86);
    sg.add(S.art(320, 210, (g, w, h) => { g.fillStyle = '#d9b45a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#6a3f26'; g.lineWidth = 14; g.strokeRect(7, 7, w - 14, h - 14); g.fillStyle = '#8aa24f'; g.beginPath(); g.moveTo(40, 46); g.lineTo(258, 42); g.quadraticCurveTo(292, 92, 262, 124); g.quadraticCurveTo(262, 164, 236, 172); g.lineTo(66, 168); g.quadraticCurveTo(58, 110, 40, 46); g.fill(); g.fillStyle = '#17302f'; g.font = '700 38px Jost, sans-serif'; g.textAlign = 'center'; g.fillText('IOWA', 150, 120); }), 5.2, 2.32, -Z + .09, 1.5, .98);
    sg.add(S.text('FIRST NATIONAL BANK', { w: 460, h: 52, bg: 0xe8dcb8, fg: PAL.ink, font: 'Limelight', wt: 400, fit: .78 }), -2.8, 2.98, -Z + .13, 3.0, .34);
    /* clock */
    b.add(GEO.cyl(28), WN, -5.6, 2.45, -Z + .1, .46, .12, .46, Math.PI / 2); b.add(GEO.cyl(28), PAL.white, -5.6, 2.45, -Z + .15, .38, .08, .38, Math.PI / 2); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; b.box(-5.6 + Math.sin(a) * .31, 2.45 + Math.cos(a) * .31 - .02, -Z + .2, .03, .04, .01, PAL.ink); }
    /* the vault room */
    b.box(-2.8, -.12, -6.7, 3, .12, 2.6, 0x59636a); wall(-4.35, -6.75, .3, 2.6, 0, 2.62, IR(0x74807e)); wall(-1.25, -6.75, .3, 2.6, 0, 2.62, IR(0x74807e)); wall(-2.8, -8.0, 3.4, .3, 0, 2.62, IR(0x828d8a)); [[-4.35, -6.75, .3, 2.6], [-1.25, -6.75, .3, 2.6], [-2.8, -8.0, 3.4, .3]].forEach(q => b.box(q[0], 2.62, q[1], q[2], .05, q[3], PAL.ink));
    [-4.02, -1.58].forEach(x => b.box(x, 0, -Z + .02, .2, 2.7, .34, ST)); b.box(-2.8, 2.6, -Z + .02, 2.64, .18, .34, ST);
    b.box(-2.8, .82, -7.55, 2.7, .06, .6, IR(0xa9b3b0)); b.box(-2.8, 1.5, -7.6, 2.7, .05, .5, IR(0xa9b3b0)); for (let i = 0; i < 6; i++) for (let k = 0; k < 2; k++) b.box(-3.95 + i * .46, .08 + k * .36, -7.62, .42, .32, .46, IR((i + k) % 2 ? 0x6d7a78 : 0x7d8a87)); [-3.6, -2.2].forEach(x => b.box(x, 1.55, -7.6, .7, .3, .36, 0x59606a));
    const m = b.mesh(); m.castShadow = true; sc.add(m); sc.add(sg.mesh(S.mat));
    /* a lid, so tall windows do not look over the wall into the vault */
    { const lid = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 8.3 - Z), plain({ color: 0x14292a })); lid.rotation.x = -Math.PI / 2; lid.position.set(-2.8, 2.72, -(8.3 + Z) / 2); sc.add(lid); }

    /* vault door on its hinge */
    const d = new Batch(); d.box(1.16, .04, 0, 2.3, 2.5, .26, IR(0x9aa5a2)); d.box(1.16, .16, .14, 2.02, 2.26, .05, IR(0xb4beba)); [.3, 1.25, 2.2].forEach(y => d.box(.03, y, .0, .16, .3, .34, PAL.iron)); [.42, .92, 1.42, 1.92].forEach(y => d.add(GEO.cyl(10), PAL.chrome, 2.36, y, -.02, .055, .16, .055, 0, 0, Math.PI / 2)); d.add(GEO.cyl(20), PAL.iron, 1.55, 1.35, .2, .16, .06, .16, Math.PI / 2); d.add(GEO.cyl(20), BR, 1.55, 1.35, .24, .1, .06, .1, Math.PI / 2);
    const door = this.vdoor = new THREE.Group(); door.add(d.mesh()); const wb = new Batch(); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; wb.bar(0, 0, 0, Math.cos(a) * .3, Math.sin(a) * .3, 0, .028, PAL.chrome); wb.ball(Math.cos(a) * .3, Math.sin(a) * .3, 0, .045, .045, .045, PAL.chrome, 1); } wb.ball(0, 0, .02, .08, .08, .06, PAL.chrome, 1); const wheel = this.vwheel = new THREE.Group(); wheel.add(wb.mesh()); wheel.position.set(.92, 1.35, .3); door.add(wheel); door.position.set(-3.95, 0, -Z + .1); sc.add(door);
    /* the money: five stacks in the vault, two drawers */
    const cash = (n, g) => { for (let i = 0; i < n; i++) { g.box((i % 3 - 1) * .16, Math.floor(i / 3) * .07, 0, .14, .06, .3, i % 2 ? 0x6f9a6a : 0x7fa878); g.box((i % 3 - 1) * .16, Math.floor(i / 3) * .07 + .001, 0, .145, .062, .06, 0xf1e2b6); } };
    this.stacks = [0, 1, 2, 3, 4].map(i => { const g = new Batch(); cash(9, g); const q = g.mesh(); q.position.set(-3.8 + i * .5, .88, -7.42); sc.add(q); return q; });
    this.drawers = [0, 1].map(i => { const g = new THREE.Group(), q = new Batch(); q.box(0, 0, 0, .8, .16, .5, WN2); q.box(0, .05, 0, .7, .12, .42, 0x4a2a1c); q.box(0, .04, -.26, .84, .18, .04, 0x83522f); q.ball(0, .12, -.3, .04, .04, .04, BR, 1); g.add(q.mesh()); const c = new Batch(); [-.22, 0, .22].forEach((x, k) => { c.box(x, .06, 0, .17, .14, .32, k % 2 ? 0x6f9a6a : 0x7fa878); c.box(x, .061, 0, .175, .141, .07, 0xf1e2b6); }); const n = c.mesh(); g.add(n); g.position.set(this.tills[i], .8, -1.12); sc.add(g); g.cash = n; return g; });
    /* telephone: its own piece so it can shake */
    { const q = new Batch(); q.cyl(0, 0, 0, .1, .04, PAL.ink, 12); q.cyl(0, .04, 0, .025, .22, PAL.ink, 8); q.ball(0, .3, .03, .05, .05, .07, PAL.ink, 1); q.cyl(.09, .08, 0, .028, .2, PAL.ink, 8, .7); const g = this.phone = q.mesh(); g.position.set(4.35, .79, -3.1); sc.add(g); }
    /* clock hands */
    this.hands = [[.03, .19], [.02, .29]].map(([w, l]) => { const g = new THREE.Group(), q = new Batch(); q.box(0, -.03, 0, w, l, .012, PAL.ink); g.add(q.mesh(MAT.vc, false)); g.position.set(-5.6, 2.45, -Z + .205); sc.add(g); return g; });
    /* daylight outside the windows, the passer-by, and the shade you can pull */
    { const o = new Batch(); o.box(X + 1.5, -.2, -1.6, 2.4, .1, 9.4, 0xf3e6bd); for (let i = 0; i < 6; i++) o.box(X + 1.5, -.1, -5.6 + i * 1.6, 2.4, .012, .05, 0xd9c893); o.box(X + 2.76, -.24, -1.6, .16, .14, 9.4, 0xd9c893); const m = o.mesh(plain({ vertexColors: true, gain: 2.6 })); m.castShadow = m.receiveShadow = false; sc.add(m); }
    this.shade = new THREE.Mesh(new THREE.BoxGeometry(.04, 1.9, 1.48), pbr({ stuff: 'cloth', color: 0x4f7a45 })); this.shade.position.set(X + .02, 2.85, 1.2); sc.add(this.shade);
    this.peeper = new Person(LOOKS.farmer); sc.add(this.peeper.root);

    /* light: sun through real window openings, so the patches on the floor are true */
    const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }), o = new Batch(); o.box(0, H + .05, 0, 40, .1, 40, 0); let q0 = -X - 12; [-5.4, -2.9, -.4, 2.1].forEach(x => { o.box((q0 + x - .75) / 2, 0, Z + .15, x - .75 - q0, H, .1, 0); o.box(x, 0, Z + .15, 1.5, .8, .1, 0); o.box(x, 2.95, Z + .15, 1.5, .7, .1, 0); q0 = x + .75; }); o.box((q0 + 4.2) / 2, 0, Z + .15, 4.2 - q0, H, .1, 0); o.box(5.8, 2.6, 4, 4.3, 1.1, .1, 0, Math.PI / 4); [-1, 1].forEach(s => o.box(5.8 + s * 1.6 * Math.SQRT1_2, 0, 4 - s * 1.6 * Math.SQRT1_2, 1.1, H, .1, 0, Math.PI / 4)); o.box(X + 14, 0, -Z - 6, 28, H, .1, 0);
    const gm = o.mesh(ghost); gm.castShadow = true; gm.receiveShadow = false; sc.add(gm);
    sc.add(new THREE.HemisphereLight(linOf(0xfff2dc), linOf(0xb89a74), .8)); const fill = new THREE.DirectionalLight(linOf(0xfff0d8), .3); fill.position.set(-3, 9, 8); sc.add(fill);
    const sun = this.sun = new THREE.DirectionalLight(linOf(0xffeccc), 3.1); sun.position.set(11, 10, 13.4); sun.target.position.set(0, 0, 0); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 44 }); sc.add(sun, sun.target);

    /* the cone of attention on the floor */
    const cg = new THREE.CircleGeometry(7.2, 28, Math.PI / 2 - .47, .94); cg.rotateX(-Math.PI / 2); cg.scale(1, 1, -1); this.cone = new THREE.Mesh(cg, plain({ color: 0xffe08a, transparent: true, opacity: .26, side: THREE.DoubleSide, depthWrite: false })); this.cone.position.y = .035; sc.add(this.cone);
    this.halo = new THREE.Mesh(new THREE.RingGeometry(.5, .6, 32), plain({ color: 0xb4371f, side: THREE.DoubleSide })); this.halo.rotation.x = -Math.PI / 2; this.halo.position.y = .04; sc.add(this.halo);
    this.spotRing = new THREE.Mesh(new THREE.RingGeometry(.42, .54, 28), plain({ color: 0xf4d98b, side: THREE.DoubleSide, depthTest: false })); this.spotRing.rotation.x = -Math.PI / 2; this.spotRing.position.y = .05; this.spotRing.renderOrder = 5; sc.add(this.spotRing);
    this.flashM = new THREE.Mesh(GEO.ball(1), plain({ color: 0xfff6d0, gain: 30 })); this.flashM.scale.setScalar(0); sc.add(this.flashM);
    Chips.init(sc); this.air = new THREE.Scene(); this.dust = new Puffs(40, 0xf1ead6); this.air.add(this.dust.mesh); this.swarm = new Swarm(420, () => 0); this.swarm.still = true; sc.add(this.swarm.mesh);
    this.cam = new THREE.PerspectiveCamera(34, 1, .5, 90);
    const mk = (l, gear) => { const q = new Person(l); (gear || []).forEach(k => q.give(k)); sc.add(q.root); return q; };
    this.me = mk(LOOKS.clyde, ['gun', 'bag']); this.henry = mk(LOOKS.henry, ['gun']);
    this.folk = [
      { id: 'cashier', look: LOOKS.cashier, at: [-4.6, -2.05, 0], rate: 6.4, to: [-6.6, -2.2], cry: 'Going for the alarm!', worst: 'alarm' },
      { id: 'books', look: LOOKS.bookkeeper, at: [5.0, -4.25, 0], rate: 7.2, to: [4.0, -2.5], cry: 'Going for the telephone!', worst: 'phone' },
      { id: 'farmer', look: LOOKS.farmer, at: [-4.5, .15, Math.PI], rate: 10.5, to: [5.3, 3.5], cry: 'Running for the door!', worst: 'door' },
      { id: 'lady', look: LOOKS.lady, at: [-1.0, 2.5, -1.5], rate: 9, to: [5.3, 3.5], cry: 'Running for the door!', worst: 'door' },
      { id: 'depositor', look: LOOKS.depositor, at: [5.7, 4.0, -2.36], rate: 9, to: [5.7, 4.0], cry: 'Backing out the door!', worst: 'door' }
    ]; this.folk.forEach(f => { f.p = mk(f.look); });
    /* what blocks a walk, as [x0, x1, z0, z1] */
    this.blocks = [[-X - 1, 2.6, -1.42, -.7], [3.66, X + 1, -1.24, -.96], [4.0, 6.0, -3.82, -2.8], [4.7, 5.3, -4.7, -4.1], [1.95, 3.95, -9, -4.62], [-X - 1, -6.05, -4.5, -2.7], [-2.75, -1.05, 1.82, 2.58], [-X - 1, -6.28, 1.1, 4.1], [-7, -6.2, 4.3, 5.4], [-X - 1, -4.02, -9, -Z + .2], [-1.58, X + 1, -9, -Z + .2], [-4.2, -1.4, -9, -7.2]];
  },

  /* the light the camera sees in here: the morning sun through the windows, and dust hanging in it */
  mood: { at: new THREE.Vector3(11, 10, 13.4).normalize(), sun: new THREE.Vector3(3.4, 2.75, 1.85), amb: new THREE.Vector3(.36, .33, .27), mist: new THREE.Vector4(.004, 6, 0, 60), back: 0x14292a },
  /* dust that shows only where the sun comes in: pick a window, pick a spot in it, and follow the light down into the room */
  specks(dt) {
    const w = this.swarm, r = Math.random, a = this.mood.at; let n = w.first ? 6 : 260; w.first = true; while (w.count < 230 && n-- > 0) {
      const east = r() < .45, y = .95 + r() * 1.9, u = (r() - .5) * 1.4, x = east ? ROOM.x : [-5.4, -2.9, -.4, 2.1][r() * 4 | 0] + u, z = east ? this.winZ[r() * 3 | 0] + u : ROOM.z, s = r() * y / a.y; w.put(MOTE.dust, x - a.x * s, y - a.y * s, z - a.z * s, 0, 0, 0, .005 + r() * .007, 3 + r() * 5, 0xffffff, 1);
    } w.step(dt);
  },
  picture(gl) { Film.draw(gl, this.scene, this.cam, this.air, { sun: this.sun, room: this.mood }); },

  /* ================= starting the job ================= */
  enter(carry) {
    if (!this.scene) this.build(); this.carry = carry; Object.assign(carry, { take: 0, secs: 0, shots: 0, vaulted: false, alarm: false });
    this.t = 0; this.heat = carry.heat; this.panic = 0; this.shotsLeft = 3; this.vault = 0; this.vopen = 0; this.stackN = 0; this.done = {}; this.holdK = 0; this.held = null; this.near = null; this.honked = false; this.muzzle = 0; this.kick = 0; this.shadeK = 0; this.peep = 0; this.ring = 0; this.ringK = 0; this.over = false; this.said = {}; this.doorK = 0; this.mouseOn = false; this.closing = 0; this.lull = 0;
    Object.assign(this.me, { x: 4.7, z: 2.5, yaw: -2.5, vx: 0, vz: 0 }); this.aim = -2.5; Object.assign(this.henry, { x: 3.15, z: 4.35, yaw: -2.2 });
    this.folk.forEach(f => { f.x = f.at[0]; f.z = f.at[1]; f.yaw = f.at[2]; f.nerve = 12 + Math.random() * 10; f.state = f.id === 'depositor' ? 'away' : 'still'; f.path = null; f.calm = 0; f.p.root.visible = f.state !== 'away'; f.p.root.position.set(f.x, 0, f.z); f.p.root.rotation.y = f.yaw; f.wind = 0; f.p.parts.forEach(q => q.rotation.set(0, 0, 0)); });
    this.stacks.forEach(s => { s.visible = true; }); this.drawers.forEach(d => { d.cash.visible = true; d.position.z = -1.12; }); this.vdoor.rotation.y = 0; this.peeper.root.visible = false; this.shade.scale.y = .04; this.shade.position.y = 2.8;
    this.flashM.scale.setScalar(0); this.camX = 1.4; this.cageK = 1; this.resize(); UI.reset(); UI.mode('bank'); UI.show('clock', true); UI.count('$0'); Sound.music('bank'); Sound.heat = this.heat;
    UI.now('Clyde', 'This is a holdup. Hands up, and nobody gets hurt.', 3); UI.say('Clyde', 'And never mind changing that twenty.', 2.2); UI.say('Clyde', "It's the bank's money, folks. Not yours.", 2.4);
  },
  leave() { UI.clearTags(); Sound.heat = 0; },
  resize() { this.cam.aspect = innerWidth / innerHeight; this.cam.updateProjectionMatrix(); },
  once(k, fn) { if (!this.said[k]) { this.said[k] = 1; fn(); } },
  add(n) { this.heat = clamp(this.heat + n * (1 - this.carry.ease * .1), 0, 100); },

  /* ================= things to do, and where ================= */
  spots() {
    const L = [], D = this.done, c = this.folk[0], f = this.folk;
    if (this.ring > 0) L.push({ id: 'phone', x: 4.35, z: -2.45, r: 1.25, t: 1.5, say: 'answer the telephone' });
    if (this.peep > 0 && this.shadeK < 1) L.push({ id: 'shade', x: 6.6, z: 1.2, r: 1.35, t: .9, say: 'pull the shade' });
    if (c.state === 'still' && !D.order) L.push({ id: 'order', x: -3.75, z: -.2, r: 2.3, t: .6, say: 'send the cashier to the vault' });
    if (!D.d0) L.push({ id: 'd0', x: this.tills[0], z: -1.95, r: 1.15, t: 2.4, say: 'empty the drawer' });
    if (!D.d1) L.push({ id: 'd1', x: this.tills[1], z: -1.95, r: 1.15, t: 2.4, say: 'empty the drawer' });
    if (this.vopen >= 1 && this.stackN < 5) L.push({ id: 'stack', x: -3.4 + this.stackN * .3, z: -6.75, r: 2, t: 1.0, say: 'bag the money' });
    if (this.vopen >= 1 && this.stackN === 5 && !D.shut && f.some(q => q.state === 'still' || q.state === 'back')) L.push({ id: 'herd', x: -2.4, z: -4.6, r: 2.3, t: .6, say: D.herd ? 'send in the rest' : 'order everyone into the vault' });
    if (D.herd && !D.shut && f.every(q => q.state === 'in' || q.state === 'away' || q.state === 'gone')) L.push({ id: 'shut', x: -2.6, z: -4.5, r: 2.2, t: .9, say: 'shut the vault' });
    if (D.herd && !D.shut && !L.some(s => s.id === 'herd' || s.id === 'shut')) L.push({ id: 'wait', x: -2.6, z: -4.5, r: 2.2, say: 'Let them all get inside' });
    if (this.carry.take > 0 && this.t > 8) L.push({ id: 'exit', x: 5.3, z: 3.5, r: 1.3, t: .55, say: D.shut ? 'walk out' : 'leave now' });
    return L;
  },
  act(id) {
    const D = this.done, C = this.carry;
    if (id === 'd0' || id === 'd1') { D[id] = 1; const i = +id[1]; this.drawers[i].cash.visible = false; this.bank(i ? 165 : 210); }
    else if (id === 'stack') { this.stacks[this.stackN++].visible = false; this.bank(225); if (this.stackN === 5) { UI.now('Clyde', "That's the lot. Now everybody in the vault."); } else this.once('st', () => UI.say('Clyde', 'Is that all of it?')); }
    else if (id === 'order') { D.order = 1; const c = this.folk[0]; c.state = 'walk'; c.path = [[-3.2, -2.4], [-2.4, -4.75]]; c.then = 'work'; UI.now('Clyde', 'You. The vault. Take me to it.'); UI.say('Cashier', 'It takes a minute. The dial sticks.'); }
    else if (id === 'phone') { this.ring = 0; D.phone = 1; UI.now('Clyde', "First National. No, ma'am. We're clean out.", 3); Sound.clunk(); this.folk.forEach(f => { f.nerve = Math.max(0, f.nerve - 10); }); }
    else if (id === 'shade') { this.shadeK = .01; Sound.shade(); UI.now('Henry', 'He got an eyeful of nothing.'); }
    else if (id === 'herd') {
      UI.now('Clyde', D.herd ? 'You too, friend. In you go.' : 'Into the vault, all of you. Mind the step.'); D.herd = 1; const slot = [[-3.75, -6.1], [-3.0, -6.8], [-2.2, -6.2], [-1.85, -6.85], [-2.95, -6.05]];
      this.folk.forEach((f, i) => { if (['away', 'gone', 'in'].includes(f.state) || f.then === 'in' && f.state === 'walk') return; const lobby = f.z > -.9; f.path = (lobby ? [[3.1, -.1], [3.1, -2.1]] : []).concat([[-1.9, -4.2], [-2.7, -5.2], slot[i]]); f.state = 'walk'; f.then = 'in'; });
    }
    else if (id === 'shut') { D.shut = D.dep = 1; C.vaulted = true; this.closing = .01; Sound.clunk(); UI.now('Henry', 'Somebody will let them out before noon.'); }
    else if (id === 'exit') this.finish();
  },
  bank(n) { Motes.bills(this.me.x + Math.sin(this.aim) * .5, 1.05, this.me.z + Math.cos(this.aim) * .5, 0, 0, 4, this.swarm); this.carry.take += n; UI.count(money(this.carry.take)); Sound.cash(this.carry.take >= 1500 ? 2 : 1); },
  shoot() {
    if (this.shotsLeft <= 0) { Sound.tick(); return; } this.shotsLeft--; this.carry.shots++; this.muzzle = .5; this.kick = 1; Sound.shot(); Sound.plaster(); this.add(11);
    this.folk.forEach(f => { if (f.state === 'bolt') this.freeze(f); f.nerve = Math.max(0, f.nerve - 70); f.calm = 3.5; });
    const x = this.me.x + Math.sin(this.aim) * .3, z = this.me.z + Math.cos(this.aim) * .3; Chips.burst(x, 3.3, z, 0, 0, 16, 0xf1ead6, .55); for (let i = 0; i < 70; i++) this.swarm.put(MOTE.grain, x + (Math.random() - .5) * .5, 3.3, z + (Math.random() - .5) * .5, (Math.random() - .5) * 2.6, -Math.random() * 2, (Math.random() - .5) * 2.6, .008 + Math.random() * .02, 1.2 + Math.random() * 1.6, 0xf1ead6); for (let i = 0; i < 12; i++) this.dust.emit(x + (Math.random() - .5) * .6, 3.2, z + (Math.random() - .5) * .6, (Math.random() - .5) * 1.4, -1 - Math.random(), (Math.random() - .5) * 1.4, .12 + Math.random() * .2, .8 + Math.random() * .7, 0xf1ead6);
    UI.now('Clyde', ['Next one won\'t be the ceiling.', 'I said hands up!', 'That was the last polite one.'][this.carry.shots - 1] || 'Quiet!');
  },
  freeze(f) { f.state = 'back'; f.nerve = 46; f.calm = 1.5; f.path = [[f.home ? f.home[0] : f.at[0], f.home ? f.home[1] : f.at[1]]]; if (f.id === 'depositor') f.path = [[3.1, -.1], [3.1, -2.1], [.9, -2.9]]; this.add(3); Sound.good(); },
  finish() {
    if (this.over) return; this.over = true; const C = this.carry; if (!C.vaulted) this.add(14); C.heat = this.heat; C.secs = this.t; Sound.music(null); this.leave(); Scenes.run(this.heat, () => Game.go(3, true));
  },

  /* ================= every frame ================= */
  step(dt) {
    if (this.over) return; const me = this.me, w = Input.walk(this._w || (this._w = {})), folk = this.folk, C = this.carry; this.t += dt; C.secs = this.t; this.lull = Math.max(0, this.lull - dt);

    /* walk */
    const v = 3.35, ac = 1 - Math.exp(-13 * dt); me.vx += (w.x * v - me.vx) * ac; me.vz += (w.z * v - me.vz) * ac; me.x += me.vx * dt; me.z += me.vz * dt; this.push(me, .3); const sp = Math.hypot(me.vx, me.vz);
    if (sp > 1) { this.foot = (this.foot || 0) + dt * sp; if (this.foot > 1.5) { this.foot = 0; Sound.step(); } }

    /* aim: mouse or right stick if they are in use, otherwise watch whoever is closest to running */
    let want = this.aim, rate = this.held ? 3.2 : 6; const ms = Input.mouse, now = performance.now() / 1000, pad = Input.pad; this.mouseOn = !Input.touch && now - ms.t < 3.2;
    if (pad && (pad.rx || pad.ry)) { want = Math.atan2(pad.rx, pad.ry); rate = 12; } else if (this.mouseOn) { const r = this.ray || (this.ray = new THREE.Raycaster()); r.setFromCamera(ms, this.cam); const o = r.ray.origin, d = r.ray.direction, k = (1 - o.y) / d.y, x = o.x + d.x * k - me.x, z = o.z + d.z * k - me.z; if (Math.hypot(x, z) > .25) want = Math.atan2(x, z); rate = 16; }
    else { let best = null, bs = -1; folk.forEach(f => { if (['away', 'gone', 'in'].includes(f.state)) return; const d = Math.hypot(f.x - me.x, f.z - me.z); if (d > 7.8) return; const s = f.nerve + (f.state === 'bolt' ? 200 : 0) + (f === this.watch ? 14 : 0) - d; if (s > bs) { bs = s; best = f; } }); this.watch = best; if (best) want = Math.atan2(best.x - me.x, best.z - me.z); else if (sp > .5) want = Math.atan2(me.vx, me.vz); }
    const da = wrapA(want - this.aim); this.aim += clamp(da * (1 - Math.exp(-rate * 1.6 * dt)), -rate * dt, rate * dt); me.yaw = this.aim;

    /* shoot the ceiling */
    if (Input.hit('hand')) this.shoot(); this.muzzle = Math.max(0, this.muzzle - dt);

    this.people(dt); this.events(dt);

    /* hold to act */
    const L = this.spots(); let near = null, nd = 9; L.forEach(s => { const d = Math.hypot(s.x - me.x, s.z - me.z) - (s.id === 'phone' || s.id === 'shade' ? .6 : 0); if (d < s.r && d < nd) { nd = d; near = s; } });
    if (!near || !this.near || near.id !== this.near.id) this.holdK = 0; this.near = near; const press = Input.is('use') || ms.down, using = near && near.t && press; this.held = using ? near.id : null;
    if (using) { this.holdK += dt; if (Math.floor(this.holdK * 5) !== Math.floor((this.holdK - dt) * 5) && /^(d|st)/.test(near.id)) Sound.tick(); if (this.holdK >= near.t) { this.holdK = 0; this.act(near.id); if (this.over) return; } } else this.holdK = Math.max(0, this.holdK - dt * 2);
    /* the ring marks whatever comes next; the way out only when it is time to go */
    const exit = L.find(s => s.id === 'exit'), show = near || (this.panic || this.done.shut ? exit : null) || L.find(s => s.id === 'phone' || s.id === 'shade') || L.find(s => ['order', 'stack', 'herd', 'shut', 'wait'].includes(s.id)) || L.filter(s => s.id[0] === 'd').sort((a, b) => Math.abs(a.x - me.x) - Math.abs(b.x - me.x))[0]; const via = show && show !== near && (show.z < -1.1) !== (me.z < -1.1); /* the way round is through the gate */ if (press && !near) this.eager = 1.2; else this.eager = Math.max(0, (this.eager || 0) - dt);
    UI.prompt(near ? (near.t ? (Input.touch ? 'Hold the hand to ' : 'Hold E to ') : '') + near.say : show && this.eager > 0 ? (show.t ? (via ? 'Go through the gate to ' : 'Stand in the ring to ') : '') + show.say : !show && this.eager > 0 ? 'Wait for the vault to open' : null, near && near.t ? this.holdK / near.t : 0); this.spotRing.visible = !!show; if (show) { this.spotRing.position.x = via ? 3.1 : show.x; this.spotRing.position.z = via ? -1.1 : show.z; this.spotRing.scale.setScalar(1 + Math.sin(this.t * 5) * .08); }

    /* heat */
    this.add((this.honked ? 1 : .4) * dt); if (this.busy() && folk.some(f => f.nerve > 72 && f.state !== 'in')) this.once('eyes', () => UI.now('Henry', 'Look up! Somebody is about to run.')); Sound.heat = this.heat; if (this.shadeK > 0) this.shadeK = Math.min(1, this.shadeK + dt * 3.4);
    if (this.heat >= 100 && !this.panic) { this.panic = 20; Sound.alarm(); UI.flash('The town knows', 'Get out of the door'); UI.now('Henry', "They're coming out of the stores with rifles!"); }
    if (this.panic) { this.panic -= dt; if (this.panic <= 0) { C.retries++; this.over = true; UI.clearTags(); return Game.fail('The door was covered', 'The town turned out before you did. Fewer shots, and nobody loose, buys time.'); } }
    this.draw(dt, sp); this.hud();
  },
  push(o, r) {
    for (const [a, b, c, d] of this.blocks) { const x = clamp(o.x, a, b), z = clamp(o.z, c, d), dx = o.x - x, dz = o.z - z, l = dx * dx + dz * dz; if (l >= r * r) continue; if (l > 1e-6) { const q = Math.sqrt(l); o.x = x + dx / q * r; o.z = z + dz / q * r; } else { const m = [o.x - a, b - o.x, o.z - c, d - o.z], i = m.indexOf(Math.min(...m)); i === 0 ? o.x = a - r : i === 1 ? o.x = b + r : i === 2 ? o.z = c - r : o.z = d + r; } }
    if (this.vopen < 1 && o.z < -Z0 + r + .1 && o.x > -4.2 && o.x < -1.4) o.z = -Z0 + r + .1;
    o.x = clamp(o.x, -ROOM.x + r, ROOM.x - r); o.z = Math.min(o.z, ROOM.z - r); const k = o.x + o.z - 9.0; if (k > 0) { o.x -= k / 2; o.z -= k / 2; }
  },
  busy() { return !!this.held && /^(d|st)/.test(this.held); },
  covered(f) { if (this.busy()) return Math.hypot(f.x - this.me.x, f.z - this.me.z) < 1.3; const dx = f.x - this.me.x, dz = f.z - this.me.z, d = Math.hypot(dx, dz); return d < 7.4 && (d < 1 || Math.abs(wrapA(Math.atan2(dx, dz) - this.aim)) < .44 + .3 / d); },

  people(dt) {
    const boil = (1 + this.heat / 160) * (this.t < 4 ? .3 : 1);
    this.folk.forEach(f => {
      if (f.state === 'away' || f.state === 'gone') return; const cov = f.cov = this.covered(f), p = f.p; let pose = 'up', sp = 0;
      const go = v => { const q = f.path && f.path[0]; if (!q) return true; const dx = q[0] - f.x, dz = q[1] - f.z, d = Math.hypot(dx, dz), m = Math.min(d, v * dt); if (d < .08) { f.path.shift(); return !f.path.length; } f.x += dx / d * m; f.z += dz / d * m; f.yaw += wrapA(Math.atan2(dx, dz) - f.yaw) * (1 - Math.exp(-11 * dt)); sp = v; return false; };
      const face = (x, z) => { f.yaw += wrapA(Math.atan2(x - f.x, z - f.z) - f.yaw) * (1 - Math.exp(-5 * dt)); };
      f.calm = Math.max(0, f.calm - dt);
      if (f.state === 'in') { pose = 'stand'; f.nerve = 0; face(-2.8, 0); }
      else if (f.state === 'work') { /* turning the dial; he slows down when nobody is watching */
        pose = 'work'; face(-2.6, -9); f.nerve = clamp(f.nerve + (cov ? -14 : 2.2) * dt, 0, 60); const k = cov || f.calm > 0 ? 1 : .5; if (cov) f.calm = 3; const was = this.vault; this.vault = Math.min(1, this.vault + dt / 11.5 * k); this.vwheel.rotation.z -= dt * 1.6 * k; if (Math.floor(was * 40) !== Math.floor(this.vault * 40)) Sound.dial();
        if (this.vault >= 1) { this.vopen = .001; Sound.clunk(); f.state = 'back'; f.home = [-.4, -3.4]; f.path = [[-1.2, -3.9], [-.4, -3.4]]; UI.now('Cashier', "It's open. Please, mister."); }
      }
      else if (f.state === 'bolt') {
        f.wind -= dt; if (f.wind <= 0) { pose = 'stand'; if (go(2.7)) { this.bolted(f); return; } } else pose = 'up';
        if (cov && f.wind <= .75) { this.freeze(f); UI.now('Clyde', ['Hold it right there.', "Don't.", 'Back where you were.'][Math.floor(Math.random() * 3)]); }
      }
      else {
        if (f.state === 'walk') { if (go(1.75)) { f.state = f.then || 'still'; if (f.state === 'still') f.home = [f.x, f.z]; } }
        else if (f.state === 'back') { if (go(2.2)) { f.state = 'still'; } }
        else face(this.me.x, this.me.z);
        const guard = f.z > -.9 ? .55 : 1; /* Henry has the lobby */
        if (cov) f.nerve = Math.max(0, f.nerve - 34 * dt); else if (!f.calm) f.nerve += f.rate * (1 - this.carry.ease * .1) * guard * boil * dt * (f.state === 'walk' ? .5 : 1);
        if (f.nerve >= 100 && f.state !== 'walk') { f.state = 'bolt'; f.wind = 1.15; f.path = f.z > -.9 && f.to[1] < -1 ? [[3.1, -.1], [3.1, -2.1], f.to.slice()] : f.z < -1.4 && f.to[1] > 0 ? [[3.1, -2.1], [3.1, -.1], f.to.slice()] : [f.to.slice()]; Sound.bad(); }
        if (f.nerve >= 100) f.nerve = 100;
      }
      if (f.state !== 'work') this.push(f, f.state === 'walk' || f.state === 'in' ? .01 : .2); p.root.position.set(f.x, 0, f.z); p.root.rotation.y = f.yaw; p.pose(pose, dt, sp, f.nerve / 60);
    });
  },
  bolted(f) {
    if (f.worst === 'door' && !this.done.henry) { this.done.henry = 1; this.freeze(f); this.add(5); f.path = [[f.at[0], f.at[1]]]; if (f.id === 'depositor') f.path = [[3.1, -.1], [3.1, -2.1], [.9, -2.9]]; UI.now('Henry', "Whoa, now. Back inside. I can't do that twice."); return; }
    this.carry.alarm = true; this.add(f.worst === 'door' ? 26 : 32); f.nerve = 30; f.calm = 5; Sound.alarm();
    if (f.worst === 'door') { f.state = 'gone'; f.p.root.visible = false; UI.dropTag(f.id); UI.flash('One got out', 'The street will hear about it'); }
    else { f.state = 'back'; f.path = [f.home ? f.home.slice() : [f.at[0], f.at[1]]]; UI.flash(f.worst === 'alarm' ? 'The alarm is ringing' : 'The operator heard', 'Heat is climbing'); }
  },

  /* the clock keeps throwing things at you */
  events(dt) {
    const t = this.t, D = this.done, late = 1;
    if (t > 26 * late && !D.ring) { D.ring = 1; this.ring = 11; UI.say('Henry', "Telephone. Somebody get that, or they'll wonder."); }
    if (this.ring > 0) { this.ring -= dt; this.ringK -= dt; if (this.ringK <= 0) { this.ringK = 2.2; Sound.phone(); } if (this.ring <= 0) { this.add(10); UI.now('Bookkeeper', "They'll send somebody over to look."); } }
    const dep = this.folk[4];
    if (t > 42 && !D.dep) { D.dep = 1; dep.state = 'walk'; dep.path = [[5.0, 3.1], [3.1, .1], [3.1, -2.1], [.9, -2.9]]; dep.then = 'still'; dep.home = [.9, -2.9]; dep.nerve = 35; dep.p.root.visible = true; dep.x = 6.0; dep.z = 4.2; Sound.door(); UI.now('Man at the door', "I'd like to make a— oh."); UI.say('Henry', 'Come on in. Round behind the counter.'); }
    if (D.dep && !D.book && dep.state === 'still') { D.book = 1; UI.say('Henry', "He's hiding something under that blotter."); UI.say('Clyde', "It's his bank book. Let him keep it."); }
    if (t > 60 && !D.peep) { D.peep = 1; this.peep = 12; const q = this.peeper; q.root.visible = true; q.root.position.set(ROOM.x + .75, 0, 2.6); q.root.rotation.y = Math.PI; UI.say('Henry', 'Somebody at the window. Get the shade.'); }
    if (this.peep > 0) { this.peep -= dt; const q = this.peeper, r = q.root; if (r.position.z > 1.25 && this.peep > 1.5) { r.position.z -= dt * 1.2; q.pose('stand', dt, 1.2); } else { r.rotation.y += (-Math.PI / 2 - r.rotation.y) * Math.min(1, dt * 5) + 0; q.pose('hips', dt, 0); } if (this.shadeK >= 1) { this.peep = 0; r.visible = false; } else if (this.peep <= 0) { this.add(14); r.visible = false; Sound.bad(); UI.now('Henry', "He saw. He's running up the street!"); } }
    if (t > 92 && !this.honked) { this.honked = true; Sound.horn(); setTimeout(() => Game.part === 2 && Sound.horn(), 900); UI.flash('Bonnie is honking', 'Heat climbs faster from here'); UI.say('Henry', "That's Bonnie. Time to go."); }
  },

  draw(dt, sp) {
    const me = this.me, h = this.henry, p = me.root; p.position.set(me.x, 0, me.z); p.rotation.y = this.aim; me.pose(this.held ? 'reach' : 'aim', dt, sp);
    if (this.muzzle > .22) { me.aR.rotation.x = -2.95; me.fR.rotation.x = -.05; } this.kick = damp(this.kick, 0, 7, dt);
    this.flashM.scale.setScalar(this.muzzle > .44 ? .2 : 0); this.flashM.position.set(me.x + Math.sin(this.aim) * .1 - Math.cos(this.aim) * .3, 2.55, me.z);
    const lob = this.folk.filter(f => f.z > -.9 && !['away', 'gone', 'in'].includes(f.state)).sort((a, b) => b.nerve - a.nerve)[0]; h.yaw += wrapA((lob ? Math.atan2(lob.x - h.x, lob.z - h.z) : -2.4) - h.yaw) * (1 - Math.exp(-4 * dt)); h.root.position.set(h.x, 0, h.z); h.root.rotation.y = h.yaw; h.pose('aim', dt, 0);
    this.cone.position.set(me.x, .035, me.z); this.cone.rotation.y = this.aim; this.coneK = damp(this.coneK || 0, this.busy() ? 0 : .27 + (this.watch && this.watch.nerve > 60 ? .1 : 0), 12, dt); this.cone.material.opacity = this.coneK; this.cone.visible = this.coneK > .01; this.halo.position.set(me.x, .045, me.z);
    if (this.vopen > 0 && this.vopen < 1) this.vopen = Math.min(1, this.vopen + dt / 1.3); if (this.closing > 0 && this.closing < 1) this.closing = Math.min(1, this.closing + dt / .8); const op = smooth(0, 1, this.vopen) * (1 - smooth(0, 1, this.closing)); this.vdoor.rotation.y = -op * 1.92;
    this.drawers.forEach((d, i) => { const want = this.held === 'd' + i ? -1.52 : d.cash.visible ? -1.12 : -1.36; d.position.z = damp(d.position.z, want, 7, dt); });
    this.cageK = damp(this.cageK, me.z < -1 && me.x < 3 ? .14 : 1, 8, dt); this.cageMat.opacity = this.cageK;
    this.phone.rotation.z = this.ring > 0 && this.ringK > .9 ? Math.sin(this.t * 70) * .09 : 0; this.shade.scale.y = lerp(.04, 1, this.shadeK); this.shade.position.y = 2.85 - .95 * lerp(.04, 1, this.shadeK);
    const mins = 10 + this.t / 60; this.hands[1].rotation.z = -(mins / 60) * TAU; this.hands[0].rotation.z = -((9 + mins / 60) / 12) * TAU; /* ten past nine, by the town's account */
    Chips.step(dt); this.dust.step(dt); this.specks(dt); this.aimCam(dt);
  },
  /* wide screens see the whole room; tall ones follow Clyde */
  aimCam(dt) {
    const c = this.cam, a = c.aspect, W = a > 1.55 ? 17.6 : a > 1 ? 14 : 9.6, D = W / 2 / Math.tan(c.fov * Math.PI / 360) / a, k = clamp(D, 14.5, 27), room = clamp((16.6 - 2 * k * Math.tan(c.fov * Math.PI / 360) * a) / 2, 0, 5);
    this.camX = damp(this.camX, clamp(this.me.x, -room, room) + (a > 1.55 ? this.me.x * .06 : 0), 4, dt); const pitch = .82; this.camZ = damp(this.camZ || 0, a < 1 ? 0 : -1.05 * clamp((-1 - this.me.z) / 1.2, 0, 1), 2.6, dt); /* behind the counter, bring the vault into view */ const tz = (a < 1 ? -1.3 : -1.05) + this.camZ; const j = this.kick * .09 * (Game.calm ? 0 : 1);
    c.position.set(this.camX + (Math.random() - .5) * j, Math.sin(pitch) * k + (Math.random() - .5) * j, tz + Math.cos(pitch) * k); c.lookAt(this.camX, .35, tz); c.updateMatrixWorld();
  },
  hud() {
    const D = this.done, C = this.carry, s = Math.floor(this.t), hv = this.vault > 0 && this.vault < 1;
    const goal = this.panic ? 'Get out. The town knows.' : !D.order ? 'Get the cashier to the vault' : this.vault < 1 ? (hv ? 'Keep watch while he works the dial' : 'Take the cashier to the vault') : this.stackN < 5 ? 'Empty the vault' : !D.herd ? 'Put everyone in the vault, or run' : !D.shut ? (this.folk.some(f => f.state === 'walk' || f.state === 'still' || f.state === 'back') ? 'Get them all inside' : 'Shut the vault') : 'Walk out the front door';
    UI.goal(goal, [{ t: 'Drawers', done: D.d0 && D.d1 }, { t: this.vault >= 1 ? `Vault: ${this.stackN} of 5` : hv ? `Vault dial: ${Math.round(this.vault * 100)}%` : 'Vault', done: this.stackN === 5 }, { t: 'Everyone shut in', done: D.shut }]);
    UI.meter(1, 'Heat', this.heat / 100, this.panic ? `${Math.ceil(this.panic)} s left` : '', this.heat > 70 ? 'hot' : this.heat > 40 ? 'mid' : ''); UI.set('clock', `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`); UI.set('shots', `${innerWidth < 1000 ? 'Shots' : 'Warning shots'}: ${this.shotsLeft}`);
    this.folk.forEach(f => { if (['away', 'gone', 'in'].includes(f.state) || (f.state === 'work')) return UI.dropTag(f.id); _p2.set(f.x, 1.98, f.z); UI.tag(f.id, _p2, this.cam, f.nerve, f.state === 'bolt' ? f.cry : '', f.state === 'bolt'); });
  }
};
const _p2 = new THREE.Vector3(), Z0 = ROOM.z;
