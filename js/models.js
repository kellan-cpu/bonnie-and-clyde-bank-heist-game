'use strict';
/* Everything that moves: people, cars, farm vehicles, cattle and the Rock Island freight.
   Models face +z. All sizes are metres. */

/* ================= PEOPLE ================= */
const LOOKS = {
  bonnie: { style: 'dress', top: 0xd2452f, skirt: 0xd2452f, skin: PAL.skinLt, hair: 0xb0622a, bob: 1, hat: 'beret', hatCol: 0xf6f0dc, lips: 1, scarf: 0xf6f0dc, tall: .93 },
  clyde: { style: 'suit', coat: 0x4a5148, pants: 0x3c423b, tie: 0xb4371f, skin: PAL.skin, hair: 0x4a2f1d, hat: 'fedora', hatCol: 0x8b8468, tall: .98 },
  henry: { style: 'suit', coat: 0x7a5434, pants: 0x4d3a2a, tie: 0x2f5257, skin: PAL.skin, hair: 0x2b1d14, hat: 'cap', hatCol: 0x5c4630, tall: 1.03 },
  cashier: { style: 'vest', coat: 0x38474a, pants: 0x38474a, tie: 0x2a3334, skin: PAL.skinLt, hair: 0x7a5a3a, hat: 'visor', hatCol: 0x4f7a45, glasses: 1 },
  bookkeeper: { style: 'dress', top: 0x5c7f86, skirt: 0x38505a, skin: PAL.skinLt, hair: 0x3a2618, bun: 1, hat: 'none', lips: 1, glasses: 1, tall: .95 },
  farmer: { style: 'overalls', shirt: 0xb85a3a, pants: 0x3f6076, skin: PAL.skin, hair: 0x9a9080, hat: 'straw', hatCol: 0xe0bd6a },
  lady: { style: 'dress', top: 0x9c5a78, skirt: 0x9c5a78, skin: PAL.skinLt, hair: 0x6a4326, bun: 1, hat: 'cloche', hatCol: 0x5a3046, lips: 1, tall: .94, bag: 1 },
  depositor: { style: 'suit', coat: 0x59606a, pants: 0x444a52, tie: 0xdcb65a, skin: PAL.skin, hair: 0x8f8a80, hat: 'fedora', hatCol: 0x3c4146, tache: 1, wide: 1.12 },
  marshal: { style: 'suit', coat: 0x2f3f4d, pants: 0x2a3640, tie: 0x17302f, skin: PAL.skin, hair: 0x57504a, hat: 'stetson', hatCol: 0xd8c190, tache: 1, star: 1, wide: 1.08 }
};
const dressed = o => { ['top', 'skirt', 'coat', 'pants', 'tie', 'shirt', 'hatCol', 'scarf'].forEach(k => { if (o[k] !== undefined) o[k] = made('cloth', o[k]); }); return o; }; Object.values(LOOKS).forEach(dressed);
const townLook = r => {
  const f = r() < .45;
  return dressed(f
    ? { style: 'dress', top: pick(r, [0x9c5a78, 0x5c7f86, 0xb85a3a, 0x7d8a4a, 0xd9a93a]), skirt: pick(r, [0x5a3046, 0x38505a, 0x4d3a2a, 0x5f7f45]), skin: PAL.skinLt, hair: pick(r, [0x3a2618, 0x6a4326, 0xb0622a, 0x9a9080]), hat: pick(r, ['cloche', 'none', 'cloche']), hatCol: pick(r, [0x5a3046, 0x38505a, 0xb4371f]), lips: 1, bun: 1, tall: .94 }
    : { style: pick(r, ['suit', 'overalls', 'suit', 'vest']), coat: pick(r, [0x59606a, 0x7a5434, 0x4a5148, 0x38474a]), pants: pick(r, [0x444a52, 0x4d3a2a, 0x3f6076]), shirt: pick(r, [0xb85a3a, 0xe6d8b4, 0x7d8a4a]), tie: pick(r, [0xb4371f, 0x2f5257, 0xdcb65a]), skin: PAL.skin, hair: pick(r, [0x4a2f1d, 0x9a9080, 0x2b1d14]), hat: pick(r, ['fedora', 'cap', 'straw', 'fedora']), hatCol: pick(r, [0x8b8468, 0x5c4630, 0xe0bd6a, 0x3c4146]), tache: r() < .3 });
};

const HEAD = loft([{ t: -.13, a: .035, b: .04, cy: .02 }, { t: -.1, a: .072, b: .078, cy: .012 }, { t: -.03, a: .1, b: .106 }, { t: .05, a: .108, b: .118 }, { t: .11, a: .09, b: .1, cy: -.005 }, { t: .145, a: .04, b: .05, cy: -.01 }], 12, 'y');

function drawHead(b, o) {
  const s = o.skin, h = o.hair;
  b.cyl(0, -.24, -.01, .05, .14, shade(s, -.12), 8);
  b.add(HEAD, s);
  /* hair sits behind the face so the skin shows in front */
  b.ball(0, .035, -.028, .116, .125, .116, h, 2);
  if (o.bob) { b.ball(.092, -.03, .0, .042, .085, .07, h, 1); b.ball(-.092, -.03, .0, .042, .085, .07, h, 1); b.ball(0, -.05, -.075, .095, .075, .05, h, 1); b.ball(.03, .088, .07, .08, .035, .045, h, 1); }
  if (o.bun) { b.ball(0, -.03, -.125, .052, .052, .05, h, 1); b.ball(0, .095, .05, .09, .04, .06, h, 1); }
  b.ball(.04, .012, .104, .0135, .017, .01, PAL.ink, 0); b.ball(-.04, .012, .104, .0135, .017, .01, PAL.ink, 0);
  b.box(.041, .036, .106, .036, .009, .012, h, 0, 0, -.1); b.box(-.041, .036, .106, .036, .009, .012, h, 0, 0, .1);
  b.ball(0, -.018, .116, .017, .024, .02, shade(s, -.1), 0);
  b.box(0, -.071, .096, o.lips ? .044 : .038, .011, .012, o.lips ? 0xb4371f : shade(s, -.35));
  if (o.tache) b.box(0, -.052, .108, .07, .016, .014, h);
  if (o.glasses) { [.04, -.04].forEach(x => { b.box(x, .031, .116, .05, .005, .006, PAL.ink); b.box(x, -.008, .116, .05, .005, .006, PAL.ink); }); b.box(0, .014, .118, .03, .005, .006, PAL.ink); }
  const c = o.hatCol, band = shade(c, -.45);
  if (o.hat === 'fedora') {
    b.add(loft([{ t: .072, a: .2, b: .215, cy: .01 }, { t: .088, a: .198, b: .212, cy: .01 }], 16, 'y'), c, 0, 0, 0, 1, 1, 1, .07);
    b.add(loft([{ t: .08, a: .124, b: .136 }, { t: .115, a: .122, b: .134 }], 14, 'y'), band, 0, 0, 0, 1, 1, 1, .07);
    b.add(loft([{ t: .113, a: .121, b: .133 }, { t: .19, a: .105, b: .125 }, { t: .218, a: .06, b: .105 }], 14, 'y'), c, 0, 0, 0, 1, 1, 1, .07);
  } else if (o.hat === 'stetson') {
    b.add(loft([{ t: .075, a: .23, b: .22, cy: .0 }, { t: .09, a: .235, b: .22 }], 16, 'y'), c);
    b.add(loft([{ t: .085, a: .124, b: .135 }, { t: .112, a: .122, b: .133 }], 14, 'y'), PAL.barn);
    b.add(loft([{ t: .11, a: .121, b: .133 }, { t: .22, a: .1, b: .122 }, { t: .25, a: .05, b: .095 }], 14, 'y'), c);
  } else if (o.hat === 'straw') {
    b.add(loft([{ t: .072, a: .24, b: .245 }, { t: .086, a: .236, b: .24 }], 16, 'y'), c, 0, 0, 0, 1, 1, 1, .05);
    b.add(loft([{ t: .08, a: .125, b: .135 }, { t: .17, a: .1, b: .11 }, { t: .19, a: .05, b: .06 }], 12, 'y'), shade(c, .15));
  } else if (o.hat === 'cap') {
    b.add(loft([{ t: .06, a: .124, b: .13, cy: -.01 }, { t: .11, a: .145, b: .155, cy: -.005 }, { t: .145, a: .11, b: .12, cy: -.01 }], 14, 'y'), c, 0, 0, 0, 1, 1, 1, .12);
    b.add(loft([{ t: .062, a: .1, b: .075, cy: .125 }, { t: .076, a: .1, b: .075, cy: .125 }], 12, 'y'), shade(c, -.2), 0, 0, 0, 1, 1, 1, .1);
  } else if (o.hat === 'beret') {
    b.add(GEO.ball(2), c, .035, .125, -.015, .152, .05, .15, 0, 0, -.24);
    b.add(loft([{ t: .072, a: .119, b: .124, cy: -.012 }, { t: .1, a: .119, b: .124, cy: -.012 }], 14, 'y'), shade(c, -.25));
    b.ball(.05, .172, -.015, .014, .018, .014, shade(c, -.25), 0);
  } else if (o.hat === 'cloche') {
    b.add(loft([{ t: .02, a: .15, b: .15, cy: -.005 }, { t: .055, a: .126, b: .135, cy: -.01 }, { t: .13, a: .11, b: .12, cy: -.015 }, { t: .175, a: .05, b: .06, cy: -.02 }], 14, 'y'), c);
    b.add(loft([{ t: .055, a: .129, b: .138, cy: -.01 }, { t: .08, a: .125, b: .134, cy: -.01 }], 14, 'y'), shade(c, .45));
  } else if (o.hat === 'visor') {
    b.add(loft([{ t: .055, a: .12, b: .125, cy: -.005 }, { t: .08, a: .12, b: .125, cy: -.005 }], 14, 'y'), shade(c, -.3));
    b.add(loft([{ t: .058, a: .1, b: .095, cy: .13 }, { t: .068, a: .1, b: .095, cy: .13 }], 12, 'y'), c, 0, 0, 0, 1, 1, 1, .16);
  }
}

function drawTorso(b, o) {
  const w = o.wide || 1;
  if (o.style === 'dress') {
    b.add(loft([{ t: .88, a: .155, b: .115 }, { t: .99, a: .142, b: .108 }, { t: 1.18, a: .178, b: .14, cy: .012 }, { t: 1.32, a: .19, b: .115 }, { t: 1.4, a: .13, b: .085 }, { t: 1.45, a: .055, b: .055 }], 12, 'y'), o.top);
    b.add(loft([{ t: .36, a: .235, b: .2 }, { t: .4, a: .23, b: .196 }, { t: .7, a: .2, b: .165 }, { t: .88, a: .175, b: .135 }, { t: .97, a: .147, b: .112 }], 14, 'y'), (x, y) => (y < .41 ? shade(o.skirt, -.25) : o.skirt));
    b.add(loft([{ t: .955, a: .15, b: .115 }, { t: 1.0, a: .148, b: .113 }], 12, 'y'), PAL.ink);
    if (o.scarf) { b.add(GEO.ball(1), o.scarf, 0, 1.4, .055, .1, .04, .06); b.box(.03, 1.25, .13, .05, .14, .02, o.scarf, 0, -.1, .15); }
    else b.add(GEO.ball(1), shade(o.top, .5), 0, 1.4, .05, .09, .03, .055);
    return;
  }
  const coat = o.style === 'overalls' ? o.shirt : o.style === 'vest' ? PAL.white : o.coat;
  const lap = o.style === 'suit';
  b.add(loft([{ t: lap ? .7 : .86, a: .2 * w, b: .145 * w, p: 2.5 }, { t: .9, a: .194 * w, b: .143 * w, p: 2.5 }, { t: 1.0, a: .184 * w, b: .138 * w, p: 2.4 }, { t: 1.2, a: .215 * w, b: .15 * w, p: 2.4 }, { t: 1.34, a: .23 * w, b: .135, p: 2.4 }, { t: 1.4, a: .165, b: .1 }, { t: 1.45, a: .06, b: .06 }], 20, 'y'), coat);
  if (lap || o.style === 'vest') {
    b.add(loft([{ t: 1.1, a: .008, b: .02, cy: .134 * w }, { t: 1.26, a: .05, b: .03, cy: .127 * w }, { t: 1.42, a: .065, b: .045, cy: .06 }], 8, 'y'), PAL.white);
    b.box(0, 1.12, .15 * w, .036, .2, .02, o.tie, 0, -.06);
    b.ball(0, 1.345, .125 * w, .025, .022, .02, o.tie, 0);
  }
  if (o.style === 'vest') b.add(loft([{ t: .92, a: .206, b: .156, p: 2.5 }, { t: 1.02, a: .2, b: .154, p: 2.4 }, { t: 1.2, a: .226, b: .16, p: 2.4 }, { t: 1.27, a: .229, b: .155, p: 2.4 }], 20, 'y'), o.coat);
  if (o.style === 'overalls') {
    b.box(0, .98, .125, .24, .28, .05, o.pants); b.box(0, 1.1, .152, .12, .09, .01, shade(o.pants, .15));
    b.box(.085, 1.24, .105, .035, .18, .03, o.pants, 0, -.35); b.box(-.085, 1.24, .105, .035, .18, .03, o.pants, 0, -.35);
  }
  if (!lap) b.add(loft([{ t: .76, a: .175, b: .135 }, { t: .84, a: .2, b: .15, p: 2.4 }, { t: .97, a: .2, b: .15, p: 2.4 }, { t: 1.0, a: .19, b: .143, p: 2.4 }], 16, 'y'), o.pants);
  if (lap) { b.box(.0, .82, .149 * w, .012, .2, .01, shade(o.coat, -.4)); b.box(.12 * w, 1.24, .13 * w, .05, .02, .02, o.star ? PAL.butter : PAL.white); }
  if (o.star) b.ball(.11, 1.2, .15, .035, .035, .012, PAL.butter, 0);
}

/* arms for the camera: left upper, left lower, right upper, right lower. Worked out from where the hands should be. */
const POSES = {
  tip: [[0, 0, .07], [-.18, 0, 0], [-2.19, 0, -.56], [-1.72, 0, .9]], look: [[.25, 0, .75], [-1.35, 0, -.6], [-2.28, 0, -.58], [-1.86, 0, .99]],
  fold: [[-.45, 0, -.1], [-1, 0, -1.25], [-.59, 0, .2], [-1.06, 0, 1.17]], point: [[.25, 0, .75], [-1.35, 0, -.6], [-2.23, 0, -1.19], [-.58, 0, .29]],
  pockets: [[.12, 0, .44], [-.67, 0, -.83], [.12, 0, -.44], [-.67, 0, .83]], fork: [[.02, 0, .08], [-.12, 0, 0], [-.24, 0, -.49], [-1.77, 0, .47]], wave: [[0, 0, .07], [-.18, 0, 0], [-.1, 0, -2.55], [-.35, 0, 0]]
};
/* A jointed figure. pose() eases toward a named stance. */
class Person {
  constructor(o) {
    this.o = o; this.t = Math.random() * 9;
    const root = this.root = new THREE.Group(), hips = this.hips = new THREE.Group();
    root.add(hips); root.scale.setScalar(o.tall || 1);
    const part = (fn, parent, x = 0, y = 0, z = 0) => {
      const g = new THREE.Group(), b = new Batch();
      fn(b); g.add(b.mesh()); g.position.set(x, y, z); parent.add(g); return g;
    };
    const arm = o.style === 'dress' ? o.top : o.style === 'overalls' ? o.shirt : o.style === 'vest' ? PAL.white : o.coat;
    part(b => drawTorso(b, o), hips);
    this.head = part(b => drawHead(b, o), hips, 0, 1.595, .01);
    this.head.children[0].receiveShadow = false; /* keep faces readable under a hat brim */
    const w = (o.style === 'dress' ? .176 : .208) * (o.wide || 1);
    const mkArm = s => {
      const a = part(b => { b.ball(0, .0, 0, .058, .05, .058, arm, 2); b.cyl(0, -.28, 0, .049, .28, arm, 10, 1.18); if (o.style === 'vest') b.cyl(0, -.2, 0, .062, .03, PAL.ink, 8); }, hips, s * w, 1.335, 0);
      const f = part(b => { b.ball(0, 0, 0, .05, .05, .05, arm, 1); b.cyl(0, -.22, 0, .04, .22, arm, 8, 1.2); b.cyl(0, -.245, 0, .043, .035, o.style === 'dress' ? arm : PAL.white, 8); b.ball(0, -.29, .005, .04, .052, .034, o.skin, 1); if (o.bag && s > 0) { b.box(0, -.52, 0, .05, .17, .22, PAL.ink); b.bar(0, -.35, .07, 0, -.29, 0, .008, PAL.ink); b.bar(0, -.35, -.07, 0, -.29, 0, .008, PAL.ink); } }, a, 0, -.28, 0);
      return [a, f];
    };
    [this.aL, this.fL] = mkArm(1); [this.aR, this.fR] = mkArm(-1);
    const leg = s => part(b => {
      if (o.style === 'dress') { b.cyl(0, -.8, 0, .036, .5, shade(o.skin, -.08), 8, 1.4); b.ball(0, -.82, .035, .045, .04, .095, PAL.ink, 1); }
      else { b.cyl(0, -.79, 0, .078, .8, o.pants, 8, 1.26); b.ball(0, -.82, .04, .055, .045, .125, PAL.ink, 1); }
    }, hips, s * .092, .86, 0);
    this.lL = leg(1); this.lR = leg(-1);
    this.parts = [this.aL, this.fL, this.aR, this.fR, this.head, this.lL, this.lR];
    this.goal = this.parts.map(() => [0, 0, 0]);
    this.walk = 0;
  }
  give(kind) {
    const b = new Batch();
    if (kind === 'gun') { b.cyl(0, -.62, .0, .016, .46, PAL.iron, 8); b.cyl(.0, -.62, .034, .016, .44, PAL.iron, 8); b.box(0, -.3, .02, .036, .14, .075, PAL.iron); b.box(0, -.4, .035, .046, .16, .055, 0x7a4a26); b.box(0, -.14, -.03, .04, .2, .07, 0x7a4a26, 0, .35); }
    if (kind === 'bag') { /* striped red and white, as the town remembers it */
      const q = [[-.72, .15, .12], [-.6, .19, .16], [-.44, .14, .12], [-.36, .04, .04], [-.31, .06, .06]], n = 12;
      for (let i = 0; i < n; i++) for (let k = 0; k < q.length - 1; k++) { const c = hexRGB(i % 2 ? PAL.barn : PAL.white), v = [[k, i], [k + 1, i], [k + 1, i + 1], [k, i + 1]].map(([r, j]) => { const a = j / n * TAU; return b.vert(Math.cos(a) * q[r][1], q[r][0], Math.sin(a) * q[r][2], Math.cos(a), 0, Math.sin(a), c); }); b.tri(v[0], v[1], v[2]); b.tri(v[0], v[2], v[3]); }
      b.ball(0, -.715, 0, .15, .025, .12, PAL.white, 1); b.cyl(0, -.312, 0, .058, .008, PAL.white, 12);
    }
    if (kind === 'fork') { /* stands on the ground, in front of the right hand */ const x = -.2, z = .31; b.cyl(x, .02, z, .015, 1.24, 0xc09a66, 8); b.cyl(x, 1.14, z, .019, .12, PAL.iron, 8); b.bar(x - .1, 1.27, z, x + .1, 1.27, z, .011, PAL.iron, 6); [-.1, 0, .1].forEach(u => b.bar(x + u, 1.27, z, x + u, 1.62, z, .0085, PAL.iron, 6)); }
    const m = b.mesh(); (kind === 'fork' ? this.hips : kind === 'bag' ? this.fL : this.fR).add(m); this[kind] = m; return m;
  }
  /* stances: stand, up, aim, reach, walk is layered on from speed */
  pose(name, dt, speed = 0, jitter = 0) {
    this.t += dt;
    const t = this.t, g = this.goal, br = Math.sin(t * 2.1) * .03;
    const set = (i, x, y = 0, z = 0) => { g[i][0] = x; g[i][1] = y; g[i][2] = z; };
    set(4, br * .5, 0, 0);
    if (name === 'up') { const j = Math.sin(t * 23) * jitter * .09; set(0, -2.72 + j, 0, .34); set(1, -.42, 0, 0); set(2, -2.72 - j, 0, -.34); set(3, -.42, 0, 0); }
    else if (name === 'aim') { set(0, -1.18, 0, -.52); set(1, -.5, 0, 0); set(2, -1.36, 0, .16); set(3, -.16, 0, 0); set(4, .05, 0, 0); }
    else if (name === 'reach') { const k = Math.sin(t * 9) * .16; set(0, -1.05 + k, 0, -.1); set(1, -.45 - k, 0, 0); set(2, -1.36, 0, .1); set(3, -.16, 0, 0); set(4, .28, 0, 0); }
    else if (name === 'work') { const k = Math.sin(t * 6) * .1; set(0, -.75 + k, 0, -.1); set(1, -.8, 0, 0); set(2, -.75 - k, 0, .1); set(3, -.8, 0, 0); set(4, .3, 0, 0); }
    else if (name === 'lean') { set(0, .35, 0, .35); set(1, -.5, 0, 0); set(2, -.35, 0, -.25); set(3, -1.1, 0, 0); set(4, 0, .3, 0); }
    else if (POSES[name]) POSES[name].forEach((a, i) => set(i, a[0], a[1], a[2]));
    else if (name === 'hips') { set(0, .25, 0, .75); set(1, -1.35, 0, -.6); set(2, -.1, 0, -.1); set(3, -.25, 0, 0); }
    else { set(0, br, 0, .07); set(1, -.18, 0, 0); set(2, -br, 0, -.07); set(3, -.18, 0, 0); }
    if (speed > .15) {
      this.walk += dt * (4.2 + speed * 1.9);
      const s = Math.sin(this.walk), k = clamp(speed / 3, .35, 1) * .72;
      set(5, s * k); set(6, -s * k);
      if (name === 'stand') { set(0, -s * k * .8, 0, .07); set(2, s * k * .8, 0, -.07); g[1][0] = -.35; g[3][0] = -.35; }
      this.hips.position.y = Math.abs(Math.cos(this.walk)) * .035;
      this.hips.rotation.x = clamp(speed * .025, 0, .12);
    } else { set(5, 0); set(6, 0); this.hips.position.y = damp(this.hips.position.y, 0, 8, dt); this.hips.rotation.x = damp(this.hips.rotation.x, 0, 8, dt); }
    this.parts.forEach((p, i) => { const k = i > 4 ? 18 : 11; p.rotation.x = damp(p.rotation.x, g[i][0], k, dt); p.rotation.y = damp(p.rotation.y, g[i][1], k, dt); p.rotation.z = damp(p.rotation.z, g[i][2], k, dt); });
  }
}

/* head and shoulders, baked into a car */
function bust(b, x, y, z, o) {
  b.at(x, y, z);
  const c = o.style === 'dress' ? o.top : o.coat || o.shirt;
  b.add(loft([{ t: -.42, a: .2, b: .14 }, { t: -.12, a: .225, b: .13 }, { t: -.03, a: .16, b: .1 }, { t: .02, a: .06, b: .06 }], 10, 'y'), c);
  b.at(0, .16, .01); drawHead(b, o); b.end();
  if (o.drive) { b.bar(.2, -.1, 0, .13, -.12, .4, .042, c); b.bar(-.2, -.1, 0, -.13, -.12, .4, .042, c); b.ball(.13, -.12, .42, .04, .04, .04, o.skin); b.ball(-.13, -.12, .42, .04, .04, .04, o.skin); }
  b.end();
}

/* ================= CARS ================= */
const CARS = {
  olds: { shape: 'sedan', plate: '13-1234', paint: PAL.maroon, trim: PAL.cream, wheel: PAL.cream, r: .38, w: .17, wf: 1.5, wr: -1.42, track: .7 },
  ford: { shape: 'sedan', paint: 0xb9a57c, trim: 0x7c1f25, wheel: 0x7c1f25, r: .38, w: .17, wf: 1.5, wr: -1.42, track: .7 },
  marshal: { shape: 'sedan', paint: 0x25373c, trim: PAL.butter, wheel: 0x25373c, r: .38, w: .17, wf: 1.5, wr: -1.42, track: .7, light: 1 },
  modelA: { shape: 'boxy', paint: 0x2b3231, trim: 0x4f7a45, wheel: 0xd9b45a, r: .4, w: .12, wf: 1.32, wr: -1.3, track: .68 },
  coupe: { shape: 'boxy', paint: 0x3d5a4a, trim: PAL.cream, wheel: PAL.cream, r: .4, w: .12, wf: 1.32, wr: -1.3, track: .68 },
  truck: { shape: 'truck', paint: 0x3f6076, trim: PAL.cream, wheel: 0xb4371f, r: .44, w: .17, wf: 1.75, wr: -1.75, track: .78 }
};

/* lacquer on the body, the wheels and the coach line */
const lacquer = k => { ['paint', 'wheel', 'trim'].forEach(n => { k[n] = made('paint', k[n]); }); return k; };
function fenders(b, k, col) {
  const x = k.track + .06, r = k.r + .13, y = k.r + .02;
  [1, -1].forEach(s => {
    const f = [], q = [];
    for (let i = 0; i <= 9; i++) { const a = lerp(-.12, 2.5, i / 9); f.push([k.wf + Math.cos(a) * r * 1.06, y + Math.sin(a) * r, s * x]); }
    f.push([k.wf - r * 1.45, .36, s * x]);
    b.add(sweep(f, .185, .035, 10), col);
    q.push([k.wr + r * 1.45, .36, s * x]);
    for (let i = 0; i <= 9; i++) { const a = lerp(.64, 3.2, i / 9); q.push([k.wr + Math.cos(a) * r * 1.06, y + Math.sin(a) * r, s * x]); }
    b.add(sweep(q, .185, .035, 10), col);
    const z0 = k.wr + r * 1.4, z1 = k.wf - r * 1.4;
    b.box(s * x, .33, (z0 + z1) / 2, .32, .045, z1 - z0 + .1, PAL.iron);
  });
}
function lamps(b, k, y, z, x) {
  [x, -x].forEach(s => { b.ball(s, y, z, .125, .125, .16, PAL.chrome, 2); b.add(GEO.cyl(14), k.parked ? 0xfff0b8 : lit(2, 0xfff0b8), s, y, z + .1, .108, .05, .108, Math.PI / 2); b.cyl(s, y - .26, z - .02, .02, .18, PAL.steel, 6); });
}
function wheelGeo(k) {
  const b = new Batch(), H = Math.PI / 2;
  b.add(GEO.cyl(18), PAL.rubber, 0, 0, 0, k.r, k.w, k.r, 0, 0, H);
  [1, -1].forEach(s => {
    b.add(GEO.cyl(16), k.wheel, s * k.w * .3, 0, 0, k.r * .68, k.w * .45, k.r * .68, 0, 0, H);
    b.add(GEO.cyl(10), PAL.chrome, s * k.w * .52, 0, 0, k.r * .24, k.w * .14, k.r * .24, 0, 0, H);
    for (let i = 0; i < 6; i++) b.add(GEO.box, shade(k.wheel, -.5), s * k.w * .53, 0, 0, .012, k.r * 1.24, .028, i * Math.PI / 6, 0, 0);
  });
  return b.geometry();
}

function carBody(b, k, crew = []) {
  const P = k.paint, D = shade(P, -.3), G = PAL.glass;
  const mirror = (f) => { f(1); f(-1); };
  if (k.shape === 'sedan') {
    b.add(loft([{ t: -2.22, a: .34, b: .14, cy: .74 }, { t: -2.08, a: .54, b: .3, cy: .78, p: 2.5 }, { t: -1.7, a: .69, b: .4, cy: .82, p: 3 }, { t: -.9, a: .76, b: .43, cy: .83, p: 3.6 }, { t: .1, a: .77, b: .43, cy: .83, p: 3.6 }, { t: .72, a: .68, b: .42, cy: .83, p: 3.2 }, { t: .82, a: .6, b: .38, cy: .84, p: 3 }], 18), P);
    b.add(loft([{ t: .74, a: .6, b: .37, cy: .86, p: 2.8 }, { t: 1.3, a: .46, b: .33, cy: .86, p: 2.8 }, { t: 1.86, a: .34, b: .31, cy: .84, p: 2.8 }, { t: 1.97, a: .3, b: .29, cy: .83, p: 2.8 }], 16), P);
    /* rear quarter and roof */
    b.add(loft([{ t: -2.1, a: .34, b: .06, cy: 1.08 }, { t: -1.98, a: .5, b: .2, cy: 1.22, p: 2.6 }, { t: -1.72, a: .61, b: .29, cy: 1.37, p: 2.8 }, { t: -1.42, a: .655, b: .31, cy: 1.42, p: 3 }, { t: -1.2, a: .67, b: .315, cy: 1.42, p: 3.2 }], 18), P);
    b.add(loft([{ t: -1.24, a: .67, b: .09, cy: 1.65, p: 2.6 }, { t: -.5, a: .69, b: .095, cy: 1.67, p: 2.6 }, { t: .28, a: .66, b: .085, cy: 1.645, p: 2.6 }, { t: .58, a: .56, b: .035, cy: 1.6 }], 18), P);
    b.add(loft([{ t: .5, a: .56, b: .015, cy: 1.6 }, { t: .72, a: .54, b: .012, cy: 1.565 }], 12), D);
    mirror(s => {
      b.bar(s * .6, 1.22, .72, s * .57, 1.6, .5, .035, P); b.bar(s * .72, 1.22, -.32, s * .665, 1.62, -.32, .04, P);
      b.box(s * .745, 1.235, -.24, .025, .03, 1.95, k.trim);
      [.6, -.32, -1.12].forEach(z => b.box(s * .762, .5, z, .02, .72, .014, D));
      b.box(s * .775, 1.1, -.18, .03, .03, .13, PAL.chrome); b.box(s * .775, 1.1, -.98, .03, .03, .13, PAL.chrome);
      for (let i = 0; i < 7; i++) b.box(s * (.545 - i * .022), .8, .98 + i * .1, .03, .26, .022, D, 0, 0, 0);
      b.add(GEO.ball(2), G, s * .63, 1.42, -1.42, .035, .13, .15, 0, s * .16);
      b.cyl(s * .62, .66, -2.12, .02, .1, PAL.steel, 6); b.ball(s * .62, .8, -2.14, .06, .06, .05, k.parked ? 0xd8412a : lit(3, 0xd8412a), 1);
    });
    /* oval rear window, trunk rack, spare */
    b.add(GEO.ball(3), D, 0, 1.53, -1.845, .37, .145, .045, .8);
    b.add(GEO.ball(3), G, 0, 1.537, -1.853, .33, .115, .045, .8);
    b.add(GEO.ball(2), PAL.glassHi, .14, 1.55, -1.868, .1, .03, .042, .8, 0, .5);
    b.box(0, 1.02, -2.155, .74, .012, .02, D);
    b.add(GEO.cyl(18), PAL.rubber, 0, .86, -2.3, .36, .16, .36, Math.PI / 2 - .12);
    b.add(GEO.cyl(16), k.wheel, 0, .855, -2.38, .23, .04, .23, Math.PI / 2 - .12);
    b.add(GEO.cyl(10), PAL.chrome, 0, .85, -2.41, .09, .03, .09, Math.PI / 2 - .12);
    /* grille */
    b.add(loft([{ t: 1.93, a: .29, b: .31, cy: .84, p: 2.5 }, { t: 2.05, a: .25, b: .3, cy: .83, p: 2.4 }, { t: 2.09, a: .18, b: .25, cy: .83, p: 2.3 }], 16), PAL.chrome);
    for (let i = -3; i <= 3; i++) b.box(i * .058, .6 + Math.abs(i) * .02, 2.085, .018, .46 - Math.abs(i) * .045, .025, PAL.iron);
    b.ball(0, 1.2, 1.95, .025, .05, .07, PAL.chrome, 1);
    lamps(b, k, .98, 1.82, .47);
    b.box(0, .44, 2.3, 1.56, .07, .05, PAL.chrome); b.box(0, .34, 2.3, 1.46, .05, .04, PAL.steel);
    b.box(0, .46, -2.52, 1.56, .08, .05, PAL.chrome); b.box(-.52, .56, -2.5, .34, .17, .02, PAL.bone); b.box(-.52, .6, -2.512, .26, .08, .01, PAL.ink); mirror(s => { b.box(s * .4, .44, 2.2, .05, .05, .42, PAL.iron); b.box(s * .4, .46, -2.35, .05, .05, .36, PAL.iron); });
    /* windscreen */
    b.box(0, 1.225, .72, 1.18, .02, .04, D); b.bar(0, 1.23, .72, 0, 1.6, .5, .018, P);
    if (k.light) { b.ball(.52, 1.15, .95, .1, .1, .12, lit(3, PAL.barn), 1); }
    /* cabin floor and seats */
    b.box(0, .95, -.35, 1.36, .28, 1.9, 0x3a2a22); [-.32, -1.2].forEach(z => b.box(0, 1.0, z, 1.3, .42, .18, made('rubber', 0x6a4a34)));
    crew.forEach((o, i) => o && bust(b, [.33, -.33, .3, -.3][i], i < 2 ? 1.25 : 1.23, i < 2 ? -.12 : -1.02, Object.assign({ drive: i === 0 }, o)));
    if (crew[0]) b.add(GEO.cyl(12), PAL.iron, .33, 1.13, .33, .19, .02, .19, 1.0);
  } else {
    const truck = k.shape === 'truck';
    b.add(loft([{ t: truck ? -.55 : -1.72, a: .66, b: .36, cy: .84, p: 6 }, { t: truck ? -.4 : -1.4, a: .7, b: .4, cy: .85, p: 7 }, { t: .5, a: .7, b: .4, cy: .85, p: 7 }, { t: .72, a: .58, b: .38, cy: .85, p: 5 }], 18), P);
    const nz = truck ? 1.92 : 1.62;
    b.add(loft([{ t: .66, a: .52, b: .34, cy: .88, p: 4 }, { t: nz, a: .36, b: .32, cy: .86, p: 4 }], 16), P);
    b.add(loft([{ t: nz - .02, a: .37, b: .35, cy: .87, p: 4 }, { t: nz + .06, a: .35, b: .33, cy: .87, p: 4 }], 16), PAL.chrome);
    b.box(0, .6, nz + .06, .58, .52, .03, PAL.iron); b.ball(0, 1.24, nz + .02, .03, .05, .03, PAL.chrome, 0);
    const z0 = truck ? -.5 : -1.66;
    b.box(0, 1.62, (z0 + .62) / 2, 1.36, .12, .62 - z0 + .12, D); b.box(0, 1.72, (z0 + .5) / 2, 1.2, .05, .5 - z0, D);
    b.box(0, 1.2, z0 + .02, 1.36, .46, .06, P); b.add(GEO.box, G, 0, 1.45, z0 - .02, .6, .2, .03);
    [1, -1].forEach(s => {
      b.box(s * .64, 1.22, .6, .06, .42, .06, P); b.box(s * .66, 1.22, -.25, .05, .42, .07, P); b.box(s * .66, 1.22, z0 + .08, .05, .42, .16, P);
      b.box(s * .705, 1.22, (z0 + .6) / 2, .02, .035, .6 - z0, k.trim);
      [.45, -.25].concat(truck ? [] : [-1.0]).forEach(z => b.box(s * .702, .54, z, .015, .7, .014, D));
    });
    lamps(b, k, 1.0, nz - .06, .48);
    b.box(0, .46, nz + .45, 1.5, .06, .04, PAL.chrome); b.box(0, .36, nz + .45, 1.5, .04, .04, PAL.chrome);
    [1, -1].forEach(s => b.box(s * .36, .42, nz + .22, .05, .05, .46, PAL.iron));
    b.box(0, .95, (z0 + .5) / 2, 1.26, .28, .4 - z0, 0x3a2a22); b.box(0, 1.0, -.38, 1.2, .4, .14, 0x4a3a2c);
    if (truck) {
      b.box(0, .78, -1.85, 1.9, .1, 2.6, 0x8a6a44);
      for (let i = 0; i < 6; i++) [1, -1].forEach(s => b.box(s * .92, .88, -.65 - i * .48, .05, .72, .07, 0x6a4c2e));
      [1.0, 1.25, 1.48].forEach(y => { [1, -1].forEach(s => b.box(s * .92, y, -1.85, .035, .11, 2.56, 0xa07c4e)); b.box(0, y, -3.12, 1.86, .11, .035, 0xa07c4e); b.box(0, y, -.6, 1.86, .11, .035, 0xa07c4e); });
    } else {
      b.add(GEO.cyl(16), PAL.rubber, 0, .88, -1.84, .38, .13, .38, Math.PI / 2); b.add(GEO.cyl(14), k.wheel, 0, .88, -1.9, .25, .04, .25, Math.PI / 2);
      b.box(0, .46, -2.08, 1.4, .06, .04, PAL.chrome);
    }
    crew.forEach((o, i) => o && bust(b, [.3, -.3, .3, -.3][i], 1.23, i < 2 ? -.12 : -1.1, Object.assign({ drive: i === 0 }, o)));
  }
  fenders(b, k, k.shape === 'sedan' ? D : made('paint', 0x20282a));
}

/* A car you can move: body mesh plus four turning wheels. */
const PLATES = {};
function makeCar(kind, crew = [], over = {}) {
  const k = lacquer(Object.assign({}, CARS[kind], over)), root = new THREE.Group(), body = new THREE.Group(), b = new Batch();
  carBody(b, k, crew);
  body.add(b.mesh()); root.add(body);
  if (k.plate) { const s = new SignBatch(), r = PLATES[k.plate] || (PLATES[k.plate] = Signs.text(k.plate, { w: 168, h: 84, bg: PAL.bone, fg: PAL.ink, fit: .66 })); s.add(r, -.52, .645, -2.524, .34, .17, Math.PI); body.add(s.mesh()); }
  const g = wheelGeo(k), wheels = [[1, k.wf], [-1, k.wf], [1, k.wr], [-1, k.wr]].map(([s, z]) => {
    const piv = new THREE.Group(), m = new THREE.Mesh(g, MAT.vc); m.castShadow = true; m.receiveShadow = true;
    piv.position.set(s * k.track, k.r, z); piv.add(m); root.add(piv); return { piv, m };
  });
  return { root, body, wheels, k, kind };
}
/* A parked car, baked into scenery. */
function parkCar(b, kind, x, y, z, ry, over = {}) {
  const k = lacquer(Object.assign({ parked: 1 }, CARS[kind], over));
  b.at(x, y, z, ry); carBody(b, k);
  const g = wheelGeo(k);
  [[1, k.wf], [-1, k.wf], [1, k.wr], [-1, k.wr]].forEach(([s, wz]) => b.add(g, (() => { const c = g.attributes.color.array; let i = -1; return () => { i++; return [c[i * 3], c[i * 3 + 1], c[i * 3 + 2]]; }; })(), s * k.track, k.r, wz));
  b.end();
}

/* ================= FARM ================= */
function hayWagon() {
  const root = new THREE.Group(), b = new Batch(), R = made('paint', 0xb4371f), W = made('paint', 0xd9b45a);
  /* tractor */
  b.at(0, 0, 3.3);
  b.box(0, .75, .35, .5, .5, 2.1, R); b.box(0, 1.2, .8, .44, .16, 1.1, shade(R, .12)); b.box(0, .7, 1.42, .52, .62, .08, PAL.iron);
  b.cyl(.0, 1.3, .7, .04, .55, PAL.iron, 8); b.box(0, 1.0, -.95, .5, .08, .4, PAL.iron); b.bar(0, 1.2, -.2, 0, 1.45, -.5, .025, PAL.iron); b.add(GEO.cyl(12), PAL.iron, 0, 1.47, -.52, .2, .025, .2, .9);
  [1, -1].forEach(s => { b.add(GEO.cyl(18), PAL.rubber, s * .78, .72, -.6, .72, .26, .72, 0, 0, Math.PI / 2); b.add(GEO.cyl(12), R, s * .8, .72, -.6, .44, .28, .44, 0, 0, Math.PI / 2); b.add(GEO.cyl(12), PAL.rubber, s * .14, .34, 1.25, .34, .16, .34, 0, 0, Math.PI / 2); b.box(s * .14, .5, 1.25, .05, .4, .05, R); });
  bust(b, 0, 1.6, -.9, LOOKS.farmer); b.box(0, 1.05, -.72, .34, .16, .5, LOOKS.farmer.pants);
  b.end();
  b.bar(0, .55, 2.4, 0, .6, 1.4, .04, PAL.iron);
  /* wagon and load */
  b.box(0, .78, -1.1, 2.3, .12, 5, 0x8a6a44);
  const r = rng(11);
  b.add(loft([{ t: .88, a: 1.15, b: 2.45, p: 3.4, cy: -1.1 }, { t: 1.5, a: 1.3, b: 2.6, p: 3, cy: -1.1 }, { t: 2.2, a: 1.05, b: 2.2, p: 2.6, cy: -1.1 }], 20, 'y'), 0xd2a850);
  for (let i = 0; i < 26; i++) { const q = r(), u = r() * TAU, k = 1 - q * .62; b.add(GEO.ball(1), pick(r, [0xe8c878, 0xd8b058, 0xe2bd68, 0xcfa24a]), Math.cos(u) * 1.0 * k, 1.25 + q * 1.25, -1.1 + Math.sin(u) * 2.2 * k, .5 + r() * .25, .34 + r() * .2, .6 + r() * .3, 0, r() * 3); }
  [[1, .7], [-1, .7], [1, -2.9], [-1, -2.9]].forEach(([s, z]) => { b.add(GEO.cyl(14), 0x6a4c2e, s * 1.05, .45, z, .45, .1, .45, 0, 0, Math.PI / 2); b.add(GEO.cyl(12), W, s * 1.05, .45, z, .34, .12, .34, 0, 0, Math.PI / 2); });
  root.add(b.mesh());
  return { root, len: 8.6, wid: 2.6 };
}

function cowGeo(r) {
  const b = new Batch(), c = r() < .7 ? 0x8f4526 : 0x3a3230, w = PAL.white;
  b.add(loft([{ t: -.82, a: .18, b: .2, cy: 1.02 }, { t: -.68, a: .3, b: .34, cy: 1.0 }, { t: -.1, a: .36, b: .38, cy: .96 }, { t: .5, a: .32, b: .36, cy: .98 }, { t: .78, a: .2, b: .26, cy: 1.05 }], 12), (x, y) => (y < .72 ? w : c));
  b.add(loft([{ t: .66, a: .18, b: .22, cy: 1.1 }, { t: .95, a: .13, b: .16, cy: 1.2 }], 10), w);
  b.add(loft([{ t: .88, a: .13, b: .15, cy: 1.24 }, { t: 1.08, a: .11, b: .12, cy: 1.16 }, { t: 1.27, a: .075, b: .075, cy: 1.05 }], 10), w);
  b.ball(0, 1.04, 1.29, .07, .055, .03, 0xd89a88, 1); [1, -1].forEach(s => { b.ball(s * .19, 1.28, .92, .085, .035, .045, c, 0); b.ball(s * .1, 1.24, 1.05, .018, .018, .018, PAL.ink, 0); });
  [[.2, .5], [-.2, .5], [.2, -.58], [-.2, -.58]].forEach(([x, z]) => { b.cyl(x, .08, z, .055, .64, c, 7, 1.35); b.cyl(x, 0, z, .06, .1, PAL.ink, 7); });
  b.bar(0, 1.12, -.82, 0, .5, -.92, .02, c); b.ball(0, .46, -.92, .04, .08, .04, w, 0);
  return b.geometry();
}

/* ================= THE FREIGHT ================= */
function buildTrain() {
  const root = new THREE.Group(), K = made('iron', 0x263133), R = made('paint', 0xb4371f), H = Math.PI / 2, wheels = [];
  const wheel = (g, x, y, z, r, c, spokes) => {
    const b = new Batch(); b.add(GEO.cyl(18), K, 0, 0, 0, r, .12, r, H); b.add(GEO.cyl(18), c, 0, 0, 0, r * .8, .13, r * .8, H);
    if (spokes) for (let i = 0; i < 6; i++) b.add(GEO.box, K, 0, 0, 0, .07, r * 1.6, .15, 0, 0, i * Math.PI / 6);
    b.add(GEO.cyl(10), K, 0, 0, 0, r * .24, .16, r * .24, H);
    const m = b.mesh(); m.position.set(x, y, z); g.add(m); wheels.push({ m, r }); return m;
  };
  /* engine: nose toward +x, front coupler at x = 0 */
  const eng = new THREE.Group(), b = new Batch();
  const along = (x0, x1, r0, r1, y, c, seg = 18) => b.add(GEO.cyl(seg, r1 / r0), c, (x0 + x1) / 2, y, 0, r0, x1 - x0, r0, 0, 0, -H);
  along(-9.6, -1.5, 1.05, .95, 2.45, K); along(-1.62, -1.2, .98, .98, 2.45, shade(K, .14)); along(-1.22, -1.1, .8, .8, 2.45, PAL.steel);
  [-3, -5, -7, -8.8].forEach(x => along(x - .06, x + .06, 1.05, 1.05, 2.45, shade(K, .3)));
  b.cyl(-2.1, 3.2, 0, .3, .85, K, 14, 1.2); b.cyl(-2.1, 4.0, 0, .4, .1, shade(K, .2), 14);
  b.ball(-4.4, 3.42, 0, .5, .42, .45, K, 2); b.ball(-6.4, 3.45, 0, .55, .42, .45, K, 2); b.ball(-5.4, 3.6, 0, .14, .24, .14, PAL.butter, 1);
  b.ball(-1.25, 3.35, 0, .28, .28, .28, PAL.steel, 2); b.add(GEO.cyl(12), lit(2, 0xfff0b8), -1.02, 3.35, 0, .22, .06, .22, 0, 0, H);
  b.box(-10.7, 1.6, 0, 2.6, 2.5, 2.7, K); b.box(-10.7, 4.08, 0, 3.2, .16, 3.1, shade(K, -.2)); b.box(-10.6, 2.95, 1.36, 1.3, .7, .02, lit(1, PAL.butter)); b.box(-10.6, 2.95, -1.36, 1.3, .7, .02, lit(1, PAL.butter));
  b.box(-5.8, 1.0, 0, 9.6, .28, 1.7, K); b.box(-5.6, 1.5, 1.25, 8.2, .08, .4, R); b.box(-5.6, 1.5, -1.25, 8.2, .08, .4, R);
  b.box(-.75, .8, 0, .3, .36, 2.6, R);
  for (let i = -4; i <= 4; i++) b.bar(-.6, 1.05, i * .27, .25, .14, i * .1, .045, i % 2 ? PAL.steel : K);
  b.box(-2.3, .75, 1.15, 1.3, .7, .5, K); b.box(-2.3, .75, -1.15, 1.3, .7, .5, K);
  [1, -1].forEach(s => { b.box(-6, .72, s * 1.16, 6.2, .1, .06, PAL.chrome); b.bar(-3, 1.05, s * 1.2, -5.2, .72, s * 1.2, .06, PAL.chrome); });
  eng.add(b.mesh()); root.add(eng);
  /* the engineer, out of his window on the highway side */
  const cab = new Batch(); cab.box(-10.45, 2.75, -1.5, .5, .62, .34, 0x4f6c86); cab.bar(-10.25, 3.2, -1.62, -9.95, 2.98, -1.7, .075, 0x4f6c86); cab.ball(-10.4, 3.56, -1.66, .17, .2, .17, PAL.skin, 2); cab.cyl(-10.4, 3.66, -1.66, .18, .14, 0x6f8fa8, 10); cab.box(-10.22, 3.66, -1.66, .2, .03, .26, 0x6f8fa8); cab.box(-10.4, 3.32, -1.64, .24, .1, .22, 0xb4371f); eng.add(cab.mesh());
  [-4.0, -5.75, -7.5, -9.2].forEach(x => [1, -1].forEach(s => wheel(eng, x, .82, s * .98, .82, R, 1)));
  [-1.3, -2.5].forEach(x => [1, -1].forEach(s => wheel(eng, x, .42, s * .95, .42, R)));
  /* cars behind */
  const signs = new SignBatch(), ri = Signs.text('ROCK ISLAND', { w: 460, h: 74, bg: 0x8f3a24, fg: PAL.bone, wt: 700 }), rt = Signs.text('ROCK ISLAND', { w: 460, h: 74, bg: K, fg: PAL.bone, wt: 700 });
  const body = new Batch();
  let x = -12.3;
  const truck = cx => { body.box(cx, .5, 0, 2.1, .3, 1.7, K); [.72, -.72].forEach(dx => [.9, -.9].forEach(z => body.add(GEO.cyl(12), PAL.iron, cx + dx, .42, z, .42, .14, .42, H))); };
  body.box(x - 3.6, .95, 0, 7, 2.1, 2.7, K); body.box(x - 3.6, 3.0, 0, 6.6, .25, 2.3, 0x1b2324); truck(x - 1.6); truck(x - 5.6);
  signs.add(rt, x - 3.6, 2.05, 1.37, 5.4, .86); signs.add(rt, x - 3.6, 2.05, -1.37, 5.4, .86, Math.PI);
  x -= 7.7;
  const paints = [0x8f3a24, 0x8f3a24, 0x6d4a2c, 0x8f3a24, 0x4a5a52, 0x8f3a24, 0x8f3a24, 0x6d4a2c, 0x8f3a24, 0x8f3a24, 0x4a5a52, 0x8f3a24, 0x6d4a2c, 0x8f3a24, 0x8f3a24, 0x4a5a52, 0x8f3a24, 0x6d4a2c]; let wave = null, riders = 0;
  paints.forEach((raw, i) => {
    const c = made('wood', raw);
    const L = 11.6, cx = x - L / 2;
    body.box(cx, .98, 0, L, 2.7, 2.8, c); body.gable(cx, 3.66, 0, L + .2, .42, 3, shade(c, -.3)); body.box(cx, 4.02, 0, L, .06, .5, 0x8a6a44);
    body.box(cx, 1.15, 1.42, 2.1, 2.3, .06, shade(c, -.18));
    if (i !== 7) body.box(cx, 1.15, -1.42, 2.1, 2.3, .06, shade(c, -.18));
    else { /* two men riding for free, with the door slid back */
      riders = cx; body.box(cx, 1.15, -1.41, 2.1, 2.3, .06, 0x141c1c); body.box(cx + 2.3, 1.15, -1.5, 2.1, 2.3, .06, shade(c, -.18));
      [[-.5, 0x59606a, 0x3c4146], [.45, 0x7a5434, 0x8b8468]].forEach(([d, coat, hat]) => { const q = cx + d; body.box(q, 1.2, -1.42, .46, .66, .3, coat); body.ball(q, 2.06, -1.46, .16, .19, .16, PAL.skin, 2); body.cyl(q, 2.16, -1.46, .27, .04, hat, 10); body.cyl(q, 2.18, -1.46, .16, .15, hat, 10); [-.12, .12].forEach(e => { body.bar(q + e, 1.27, -1.5, q + e, 1.24, -1.86, .085, 0x3a3f42); body.bar(q + e, 1.24, -1.86, q + e, .74, -1.9, .075, 0x3a3f42); body.box(q + e, .64, -1.96, .13, .1, .27, 0x2b1d14); }); });
      const g = new Batch(); g.bar(0, 0, 0, .05, .62, -.06, .06, 0x59606a); g.ball(.05, .7, -.06, .085, .1, .085, PAL.skin, 1); wave = g.mesh(); wave.position.set(cx - .76, 1.78, -1.48);
    }
    for (let q = -5; q <= 5; q += 2) if (Math.abs(q) > 1.5) { body.box(cx + q, 1.0, 1.42, .1, 2.6, .05, shade(c, -.25)); body.box(cx + q, 1.0, -1.42, .1, 2.6, .05, shade(c, -.25)); }
    truck(cx + 4); truck(cx - 4);
    if (raw === 0x8f3a24) { signs.add(ri, cx - 3.3, 2.7, 1.46, 3.9, .62); signs.add(ri, cx + 3.3, 2.7, -1.46, 3.9, .62, Math.PI); }
    x -= L + .7;
  });
  const cx = x - 4.2; body.box(cx, 1.0, 0, 8, 2.3, 2.6, R); body.box(cx, 3.3, 0, 8.6, .18, 2.9, K); body.box(cx - .6, 3.4, 0, 2.2, 1.0, 2.1, R); body.box(cx - .6, 4.4, 0, 2.6, .14, 2.4, K); [-2.6, 2.4].forEach(d => { body.box(cx + d, 2.0, 1.31, .9, .7, .03, lit(1, PAL.butter)); body.box(cx + d, 2.0, -1.31, .9, .7, .03, lit(1, PAL.butter)); }); truck(cx + 2.6); truck(cx - 2.6);
  x -= 8.6;
  root.add(body.mesh()); root.add(signs.mesh()); root.add(wave);
  root.traverse(o => { if (o.isMesh) o.frustumCulled = true; });
  let k = 0; return { root, len: -x, riders: -riders, wheels, step(dx) { k += Math.abs(dx); wave.rotation.z = -.15 + Math.sin(k * .42) * .5; wheels.forEach(w => { w.m.rotation.z -= dx / w.r; }); } };
}
