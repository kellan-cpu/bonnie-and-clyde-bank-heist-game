'use strict';
/* Stuart, Iowa and the country south-east of it. x runs east, z runs south, metres.
   Division Street is x = 0, Front Street (US 6, the White Pole Road) is z = 0,
   and the Rock Island tracks run along z = 26. */

const TRACK_Z = 26, TRACK_Y = .8, CROSS_X = 1000, CREEK_Y = -4;
const LOOK = { x: -392, z: 236, y: 34 }; /* the overlook */
const HIDE = { x: 1008.5, z: 1991, y: -16.8 }; /* the hollow in the timber where the Ford waits */
const LEDGE = { x: -346.5, z: 236.6, y: 29.1 }; /* below the overlook, where the title finds them */
const BANK = 3; /* how wide the banks are where a town street climbs over the tracks */
const FLATS = [[HIDE, 26, 54], [LEDGE, 9, 25]]; /* ground made level so parked cars stand level: flat to the first radius, back to the hill by the second */

/* the fields: strips and squares of plowed soil, young grass, clover, last year's stubble and pasture, with mown edges between them */
const FIELDLIB = `
  float h1(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  /* which field this is: f metres into it, r says what grows there, d the way it was worked */
  void fieldId(vec2 w, out vec2 f, out float r, out float r2, out vec2 d) {
    vec2 q = w + 14. * vec2(sin(w.y * .011), sin(w.x * .013)); float row = floor(q.y / 96.); q.x += mod(row, 2.) * 52.;
    vec2 id = vec2(floor(q.x / 124.), row); f = vec2(fract(q.x / 124.) * 124., fract(q.y / 96.) * 96.); r = h1(id + 7.3); r2 = h1(id * 1.7 + 3.1); float ang = (r2 < .5 ? 0. : 1.5708) + (r2 - .5) * .5; d = vec2(cos(ang), sin(ang));
  }`;
const LANDLIB = FIELDLIB + `
  float rows(float u, float duty) { float w = fwidth(u), s = abs(fract(u) - .5) * 2.; return mix(smoothstep(duty - w * 1.6, duty + w * 1.6, s), 1. - duty, smoothstep(.35, .9, w)); }
  void fieldOn(vec3 w, float bank, inout vec3 c, inout float rough, inout float h) {
    vec2 f, d; float r, r2; fieldId(w.xz, f, r, r2, d); vec2 n = vec2(-d.y, d.x); float u = dot(w.xz, n) + 5. * sin(dot(w.xz, d) * .028 + r * 20.) + w.y * .9, px = max(fwidth(w.x), fwidth(w.z)), near = uFine < .5 ? 0. : 1. - smoothstep(.05, .5, px), k = 0.;
    float big = vn2(w.xz * .018), mid = vn2(w.xz * .16), fine = vn2(w.xz * 1.7), tiny = vn2(w.xz * 7.3);
    if (r < .27) { k = rows(u / 9.3, .5); float v = u + .22 * (fine - .5), g = (.5 + .5 * sin(v * 9.4)) * (1. - smoothstep(.12, .4, px)), clod = vn2(w.xz * 4.1 + 9.); c = mix(vec3(.4, .27, .185), vec3(.475, .33, .23), k) * (.8 + .2 * mid + .2 * g + .16 * (clod - .5) * near); h = (.07 * g + .05 * clod + .02 * tiny) * near; } /* plowed */
    else if (r < .5) { k = rows(u / 2.3, .5); c = mix(vec3(.38, .52, .22), vec3(.53, .65, .28), k); h = .05 * tiny * near; } /* winter wheat */
    else if (r < .7) { k = step(.5, h1(floor(w.xz / 7. + 3. * sin(w.zx * .05)))); c = mix(vec3(.4, .53, .25), vec3(.47, .59, .28), mix(k, mid, .6)); h = .05 * tiny * near; } /* clover */
    else if (r < .87) { k = rows(u / 2.7, .45); float g = (.5 + .5 * cos(u / .9 * 6.2832)) * (1. - smoothstep(.15, .5, px)); c = mix(vec3(.69, .53, .28), vec3(.8, .66, .39), k) * (.84 + .2 * g); h = (.03 * g + .03 * tiny) * near; } /* stubble */
    else { k = rows(u / 9., .5); c = mix(vec3(.56, .62, .31), vec3(.64, .68, .35), k); h = .05 * tiny * near; } /* pasture */
    vec2 e = min(f, vec2(124., 96.) - f); float m = min(e.x, e.y); c = mix(vec3(.33, .45, .23), c, smoothstep(1.4 - px, 1.4 + px, m + 1.2 * (fine - .5)));
    if (bank > .3) c = mix(vec3(.4, .5, .27), vec3(.66, .54, .35), smoothstep(.56, .68, bank + .1 * (fine - .5))); h = mix(h, (.012 * fine + .01 * tiny) * near, smoothstep(.3, .6, bank));
    c *= .8 + .26 * big + .12 * mid; c *= 1. + (.3 * (fine - .5) + .34 * (tiny - .5)) * near; c = pow(c, vec3(2.2)); rough = .97;
  }`;

/* ================= ROADS ================= */
class Road {
  constructor(id, type, half, pts, o = {}) {
    Object.assign(this, { id, type, half, X: [], Z: [], Y: [], S: [], DX: [], DZ: [] }, o);
    let P;
    if (o.curve) {
      const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], 0, p[1])), false, 'centripetal');
      const n = Math.round(c.getLength() / 6); c.arcLengthDivisions = n * 4; c.updateArcLengths();
      P = c.getSpacedPoints(n).map(v => [v.x, v.z]);
    } else {
      P = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 12));
        for (let k = 0; k < n; k++) P.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]);
      }
      P.push(pts[pts.length - 1]);
    }
    let s = 0;
    P.forEach((p, i) => { if (i) s += Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]); this.X.push(p[0]); this.Z.push(p[1]); this.S.push(s); });
    this.n = P.length; this.len = s;
    for (let i = 0; i < this.n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(this.n - 1, i + 1), dx = this.X[b] - this.X[a], dz = this.Z[b] - this.Z[a], l = Math.hypot(dx, dz);
      this.DX.push(dx / l); this.DZ.push(dz / l);
    }
  }
  /* position at distance s along the road, offset to the left by o */
  at(s, o = 0, out = {}) {
    s = clamp(s, 0, this.len);
    let i = Math.min(this.n - 2, Math.floor(s / this.len * (this.n - 1)));
    while (i > 0 && this.S[i] > s) i--;
    while (i < this.n - 2 && this.S[i + 1] < s) i++;
    const t = (s - this.S[i]) / (this.S[i + 1] - this.S[i]);
    let dx = lerp(this.DX[i], this.DX[i + 1], t), dz = lerp(this.DZ[i], this.DZ[i + 1], t);
    const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    out.x = lerp(this.X[i], this.X[i + 1], t) + dz * o; out.z = lerp(this.Z[i], this.Z[i + 1], t) - dx * o;
    out.y = this.Y.length ? lerp(this.Y[i], this.Y[i + 1], t) : 0; out.dx = dx; out.dz = dz; out.yaw = Math.atan2(dx, dz); out.i = i;
    return out;
  }
  /* nearest point; hint keeps the search local and cheap */
  near(x, z, hint = -1, span = 14) {
    let best = 1e9, bs = 0, bi = 0, side = 0;
    const a = hint < 0 ? 0 : Math.max(0, hint - span), b = hint < 0 ? this.n - 1 : Math.min(this.n - 1, hint + span);
    for (let i = a; i < b; i++) {
      const ax = this.X[i], az = this.Z[i], ex = this.X[i + 1] - ax, ez = this.Z[i + 1] - az, l2 = ex * ex + ez * ez;
      const t = clamp(((x - ax) * ex + (z - az) * ez) / l2, 0, 1), px = x - ax - ex * t, pz = z - az - ez * t, d = px * px + pz * pz;
      if (d < best) { best = d; bs = lerp(this.S[i], this.S[i + 1], t); bi = i; side = px * ez - pz * ex; }
    }
    return { s: bs, d: Math.sqrt(best), i: bi, off: Math.sign(side) * Math.sqrt(best) };
  }
  /* from a place to one piece of the road, squared */
  gap(i, x, z) { const ax = this.X[i], az = this.Z[i], ex = this.X[i + 1] - ax, ez = this.Z[i + 1] - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez), 0, 1), px = x - ax - ex * t, pz = z - az - ez * t; return px * px + pz * pz; }
  /* only the distance, exactly as near() gives it, for whoever asks thousands of times: each square of 16 m keeps the few pieces that can be nearest to anything inside it.
     `most` (always the same for one road): whoever asks does not care how far it is beyond that, and gets a very large number */
  dist(x, z, most = 1e9) {
    const a = Math.floor(x / 16), b = Math.floor(z / 16), k = a * 4096 + b, D = this.squares || (this.squares = new Map()); let L = D.get(k), best = 1e9;
    if (!L) { const m = Array.from({ length: this.n - 1 }, (_, i) => Math.sqrt(this.gap(i, a * 16 + 8, b * 16 + 8))), near = Math.min(...m), far = near + 22.7; /* the diagonal of a square */ D.set(k, L = near - 11.4 > most ? [] : [...m.keys()].filter(i => m[i] < far)); }
    for (const i of L) { const d = this.gap(i, x, z); if (d < best) best = d; } return Math.sqrt(best);
  }
}

/* ================= THE WORLD ================= */
const World = {
  roads: [], byId: {}, segs: new Map(), solids: new Map(), regions: new Map(), blocks: [], pads: [], bucks: [], stood: [], posts: [], lines: [], trees: 0,

  init(scene) {
    this.scene = scene; this.rnd = rng(1934);
    this.signs = new SignBatch(); this.cuts = new SignBatch(); this.lit = new SignBatch(); /* lit: signs a driver has to read, shade or no shade */
    this.layRoads();
  },
  /* staged so the title can show progress */
  *build() {
    yield ['Grading the roads', .05];
    City.plan(); this.profileRoads();
    yield ['Plowing the fields', .15];
    this.buildTerrain();
    yield ['Raising Division Street', .5];
    this.buildTown();
    yield ['Setting out the farms', .65];
    this.buildCountry();
    yield ['Planting the timber', .75];
    this.plantTrees();
    yield ['Painting the poles white', .88];
    this.buildRail(); this.buildPoles(); this.finish();
    yield ['Letting it all grow', .9];
    Streets.plan(); Plants.init(this.scene); Meadow.init(this.scene);
    yield ['Building the city', .92];
    Ridge.build(this.scene); City.build(this.scene);
    yield ['Hanging the sky', .96];
    this.buildSky();
  },

  /* ---------- road network ---------- */
  layRoads() {
    const add = (...a) => { const r = new Road(...a); r.k = this.roads.length; this.roads.push(r); this.byId[r.id] = r; return r; };
    add('us6', 'slab', 4.4, [[-900, 0], [2500, 0]]);
    add('division', 'brick', 9, [[0, -300], [0, -4.2]]);
    add('divs', 'gravel', 4, [[0, 4.2], [0, 88]]);
    add('second', 'brick', 6, [[-232, -110], [232, -110]]);
    add('north', 'dirt', 5, [[-232, -215], [232, -215]]);
    add('west', 'dirt', 5, [[-120, -300], [-120, -4.2]]);
    add('east', 'dirt', 5, [[120, -300], [120, -4.2]]);
    add('hill', 'gravel', 4, [[1000, 0], [1000, 60], [1002, 130], [1050, 240], [1165, 325], [1285, 415], [1330, 550], [1255, 680], [1090, 745], [968, 830], [940, 925], [962, 1020], [1070, 1112], [1225, 1150], [1365, 1240], [1405, 1385], [1320, 1530], [1160, 1600], [1025, 1690], [985, 1830], [990, 1930], [1016, 2005], [1080, 2070], [1160, 2110]], { curve: 1 });
    add('lane', 'dirt', 2.8, [[1072, 1113], [1100, 1140], [1128, 1205], [1186, 1266], [1262, 1322], [1330, 1370], [1378, 1420], [1392, 1450]], { curve: 1 });
    add('farmA', 'dirt', 2.6, [[430, 0], [430, -120]]);
    add('farmB', 'dirt', 2.6, [[1165, 325], [1245, 262], [1330, 240]], { curve: 1 });
    add('sect', 'gravel', 3.6, [[700, 0], [704, -120], [680, -280], [700, -620]], { curve: 1 });
    add('sectS', 'gravel', 3.6, [[1330, 550], [1470, 566], [1640, 540], [1900, 560]], { curve: 1 });
    this.creek = new Road('creek', 'water', 5, [[300, 720], [520, 800], [700, 905], [820, 900], [943, 935], [1100, 905], [1300, 960], [1520, 915], [1760, 960], [2100, 900], [2500, 940]], { curve: 1 });
    const h = this.byId.hill, c = h.near(943, 935);
    h.bridge = [c.s - 17, c.s + 17]; h.bridgeS = c.s; h.stop = h.near(1014, 2002).s; /* where the Ford waits */
    this.roads.forEach(r => { r.last = r.n; this.indexRoad(r); });
    { const l = this.byId.lane; while (h.near(l.X[l.last - 1], l.Z[l.last - 1]).d > h.half || h.near(l.X[l.last - 2], l.Z[l.last - 2]).d < h.near(l.X[l.last - 1], l.Z[l.last - 1]).d) l.last--; l.last--; }
  },
  indexRoad(r) {
    const R = 30;
    for (let i = 0; i < r.n - 1; i++) {
      const x0 = Math.min(r.X[i], r.X[i + 1]) - R, x1 = Math.max(r.X[i], r.X[i + 1]) + R, z0 = Math.min(r.Z[i], r.Z[i + 1]) - R, z1 = Math.max(r.Z[i], r.Z[i + 1]) + R;
      for (let a = Math.floor(x0 / 40); a <= Math.floor(x1 / 40); a++) for (let b = Math.floor(z0 / 40); b <= Math.floor(z1 / 40); b++) {
        const k = a * 4096 + b; let c = this.segs.get(k); if (!c) this.segs.set(k, c = []); c.push(r, i);
      }
    }
  },
  /* closest road by distance to its edge, and the next closest. `driven` leaves out any stub that runs on under another road */
  nearRoad(x, z, skip = null, driven = false) {
    const c = this.segs.get(Math.floor(x / 40) * 4096 + Math.floor(z / 40));
    if (!c) return null;
    let be = 1e9, br = null, bi = 0, bt = 0, bd = 0, se = 1e9, sr = null, si = 0, st = 0;
    for (let q = 0; q < c.length; q += 2) {
      const r = c[q], i = c[q + 1];
      if (r === skip || (driven && i >= r.last)) continue;
      const ax = r.X[i], az = r.Z[i], ex = r.X[i + 1] - ax, ez = r.Z[i + 1] - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez), 0, 1);
      const d = Math.hypot(x - ax - ex * t, z - az - ez * t), e = d - r.half;
      if (e < be) { if (r !== br) { se = be; sr = br; si = bi; st = bt; } be = e; br = r; bi = i; bt = t; bd = d; }
      else if (r !== br && e < se) { se = e; sr = r; si = i; st = t; }
    }
    const o = this._nr || (this._nr = {});
    if (!br) return null;
    o.r = br; o.e = be; o.d = bd; o.i = bi; o.s = lerp(br.S[bi], br.S[bi + 1], bt);
    o.y = br.Y.length ? lerp(br.Y[bi], br.Y[bi + 1], bt) : 0;
    o.r2 = sr; o.e2 = se; o.y2 = sr && sr.Y.length ? lerp(sr.Y[si], sr.Y[si + 1], st) : 0;
    return o;
  },
  inTown(x, z, m = 0) { return x > -236 - m && x < 236 + m && z > -304 - m && z < 92 + m; },

  /* ---------- the land ---------- */
  mask(x, z) {
    const dz = z < -26 ? -26 - z : z > 62 ? z - 62 : 0;
    const tx = Math.max(-250 - x, x - 250, 0), tz = Math.max(-315 - z, z - 95, 0);
    return smooth(0, 190, Math.min(dz, Math.hypot(tx, tz)));
  },
  hills(x, z) {
    const m = this.mask(x, z);
    if (m <= 0) return 0;
    const low = z < 0 ? 1 - .72 * smooth(225, 330, x) * smooth(1120, 1010, x) * smooth(-470, -400, z) : 1; /* gentler north of the highway, so that the lake shows */
    const h = 15 * Math.sin(x * .0104 + 1.3) * Math.cos(z * .0094 - .4) + 9.5 * Math.sin(x * .0058 - z * .0079 + 2.1) + 4.6 * Math.sin(x * .0205 + z * .0171) + 5 * Math.sin(z * .0046 + x * .0021 + .6) + 8;
    const o = Math.hypot(x - LOOK.x, z - LOOK.z);
    let y = h * m * low * smooth(40, 170, o) + (o < 170 ? LOOK.y * (1 - smooth(6, 170, o)) : 0);
    for (const [p, a, b] of FLATS) { const q = Math.hypot(x - p.x, z - p.z); if (q < b) y = lerp(p.y, y, smooth(a, b, q)); }
    return y;
  },
  creekD(x, z) {
    if (z < 560 || z > 1200 || x < 200) return 1e3;
    return this.creek.dist(x, z, 110); /* nothing asks for more than land() below */
  },
  /* open country, before roads are cut in */
  land(x, z, forRoad = false) {
    let h = this.hills(x, z);
    const d = this.creekD(x, z);
    if (d < 110) h = forRoad ? lerp(-1.1, h, smooth(8, 110, d)) : lerp(CREEK_Y - 1.6, h, Math.pow(smooth(3, 105, d), .62));
    if (z < -150 && x > -880 && x < 1500) {
      const L = this.lakeD(x, z, forRoad); /* the road goes out over it on a bank of its own */
      if (L > -190) h = forRoad ? lerp(ISLE.y, h, smooth(0, 150, -L)) : L > 0 ? LAKE_Y - .05 - 8 * (1 - Math.exp(-L / 38)) : lerp(LAKE_Y - .05 + 3.4 * (1 - Math.exp(L / 26)), Math.max(h, LAKE_Y + 3.6), smooth(10, 190, -L));
      const o = Math.hypot(x - ISLE.x, z - ISLE.z); if (o < ISLE.r + 2) h = lerp(ISLE.y, h, smooth(ISLE.r - 12, ISLE.r + 2, o));
    }
    if (z < -420 && x > 1100) h = lerp(h, CITY.y, smooth(-150, 0, this.cityD(x, z))); /* the city stands on level ground */
    return h;
  },
  /* how many metres out in the lake a place is; less than 0 on the shore. open: as it was before the causeway was built */
  lakeD(x, z, open = false) {
    if (z > -60 || x < -1100 || x > 1700 || z < -1950) return -400;
    const both = (a, b) => { const h = Math.max(70 - Math.abs(a - b), 0) / 70; return Math.min(a, b) - h * h * 17.5; };
    const south = lerp(-436, -262, smooth(230, 440, x)) + 15 * Math.sin(x * .013 + 1) + 7 * Math.sin(x * .037) - z, west = x + 640 + 50 * Math.sin(z * .008), east = 1235 + 40 * Math.sin(z * .009 + .4) - 190 * smooth(-480, -240, z) - x, north = z + 1520 + 45 * Math.sin(x * .006), d = both(both(south, north), both(west, east));
    if (open || d < -30) return d; return Math.min(d, Math.abs(x - 700) < 90 && z > -640 ? this.byId.sect.dist(x, z) - 10 : 1e3, Math.hypot(x - ISLE.x, z - ISLE.z) - ISLE.r);
  },
  /* how high the water stands at a place, or far below everything where there is none */
  water(x, z) { return z < -150 ? (x > -720 && x < 1420 && this.lakeD(x, z) > 0 ? LAKE_Y : -99) : z > 560 && this.creekD(x, z) < 8.5 ? CREEK_Y : -99; },
  /* how far inside the city a place is */
  cityD(x, z) { return Math.min(x - CITY.x0, CITY.x1 - x, z - CITY.z0, CITY.z1 - z); },
  profileRoads() {
    this.roads.forEach(r => {
      let y = r.X.map((x, i) => this.land(x, r.Z[i], true));
      const p0 = r.id === 'lane' || r.id === 'farmB' ? this.byId.hill : r.id === 'sectS' ? this.byId.hill : null;
      const pin = (i, v) => { y[i] = v; };
      const h0 = p0 ? this.roadY(p0, r.X[0], r.Z[0]) : null, h1 = r.id === 'lane' ? this.roadY(p0, r.X[r.n - 1], r.Z[r.n - 1]) : null;
      for (let k = 0; k < 7; k++) {
        const q = y.slice();
        for (let i = 1; i < r.n - 1; i++) q[i] = (y[i - 1] + y[i] * 2 + y[i + 1]) / 4;
        y = q; if (h0 !== null) pin(0, h0); if (h1 !== null) pin(r.n - 1, h1);
      }
      /* a side road leaves level with the road it joins, then goes its own way */
      if (p0) (h1 !== null ? [0, 1] : [0]).forEach(end => {
        const at = j => end ? r.n - 1 - j : j, m = Math.min(r.n - 2, 20); let k = 0;
        for (; k < m; k++) { const i = at(k), q = p0.near(r.X[i], r.Z[i]); if (q.d > p0.half + r.half + 1.5 && i <= r.last) break; y[i] = p0.at(q.s).y; }
        for (let t = 0; t < 40; t++) { const q = y.slice(); for (let j = k; j < m; j++) { const i = at(j); q[i] = (y[i - 1] + y[i] * 2 + y[i + 1]) / 4; } y = q; }
      });
      r.Y = y;
      if (r.id === 'hill' || r.id === 'divs') r.Y = r.Y.map((v, i) => v + TRACK_Y * Math.exp(-Math.pow((r.Z[i] - TRACK_Z) / 6.5, 2)));
    });
  },
  roadY(r, x, z) { const n = r.near(x, z); return r.at(n.s).y; },

  /* Everything that rolls or stands asks this for its footing: o.y is the height, and o.step how much of it is built on the land
     (a walk, a slab, the railroad bed). A car climbs that part on its springs; only the land can throw it. */
  ground(x, z, o = {}) {
    this.footing(x, z, o); if (!this.extra) return o;
    for (const t of this.extra.tracks) { const dx = x - t.x, dz = z - t.z; if (Math.abs(dx * t.c - dz * t.s) < t.w && Math.abs(dx * t.s + dz * t.c) < t.l && o.surf !== 'gravel') { o.y += .09; o.surf = 'dirt'; } }
    for (const r of this.extra.ramps) { const dx = x - r.x, dz = z - r.z, v = dx * r.s + dz * r.c; if (Math.abs(v) < r.l && Math.abs(dx * r.c - dz * r.s) < r.w) { const y = r.y + r.h * (v + r.l) / (2 * r.l); if (y > o.y) { o.y = y; o.step = 0; o.surf = 'slab'; } } }
    return o;
  },
  extra: null, /* {ramps, tracks}: wooden ramps are land, so they throw a car the way a hill does */
  footing(x, z, o) {
    if (z < -600 && x > 734 && City.foot(x, z, o)) return o;
    if (z < -580 && Math.hypot(x - ISLE.x, z - ISLE.z) < ISLE.r - 6) { const n = this.nearRoad(x, z, null, true); o.on = n && n.e <= 0 ? n.r : null; o.step = 0; o.surf = 'gravel'; o.y = o.on ? n.y : ISLE.y; return o; } /* the landing at the end of the causeway */
    const n = this.nearRoad(x, z, null, true), tz = Math.abs(z - TRACK_Z), bed = tz < 4.2 ? TRACK_Y * (1 - smooth(1.9, 4.2, tz)) : 0;
    o.on = null; o.surf = 'field'; o.step = 0;
    if (this.inTown(x, z)) {
      o.y = 0; o.surf = 'street';
      if (n && n.e <= 0) { o.on = n.r; o.y = n.y; return o; }
      const p = this.pads.find(b => x > b[0] && x < b[1] && z > b[2] && z < b[3]);
      if (p) { o.step = p.length > 6 ? lerp(p[4], p[6], (z - p[2]) / (p[3] - p[2])) : p[4]; o.surf = p[5]; }
      else for (const b of this.blocks) if (x > b[0] && x < b[1] && z > b[2] && z < b[3]) { o.step = .13; o.surf = 'walk'; break; }
      if (n && n.y > .01 && n.e < BANK) o.step = Math.max(o.step, n.y * (1 - smooth(0, BANK, n.e))); /* the banks that carry a street over the tracks */
      if (bed) { o.step = Math.max(o.step, bed); o.surf = 'grass'; }
      o.y = o.step; return o;
    }
    if (n) {
      /* how far the next road has a say: half where the two are as near as each other */
      const two = n.r2 && n.e2 < 26, even = two ? .5 * (1 - smooth(0, 1.6, n.e2 - n.e)) : 0;
      if (n.e <= 0) { o.y = lerp(n.y, n.y2, even); o.on = n.r; o.surf = n.r.type; return o; }
      if (n.e < 26) {
        const land = this.land(x, z), h = land + bed, br = n.r.bridge, open = br ? smooth(br[0] - 1, br[0] - 11, n.s) + smooth(br[1] + 1, br[1] + 11, n.s) : 1;
        /* no ditches round the hideout, nor where the country meets the town, nor across the corner where two roads meet */
        const dig = smooth(24, 44, Math.hypot(x - HIDE.x, z - HIDE.z)) * smooth(0, 14, Math.hypot(Math.max(-236 - x, x - 236, 0), Math.max(-304 - z, z - 92, 0)));
        const side = (e, y, type, k, far) => lerp(y, h, k) - (type === 'dirt' ? .12 : .5) * dig * smooth(8, 24, far) * smooth(.6, 2.6, e) * (1 - smooth(4, 8, e));
        let k = smooth(1, 26, n.e), q = side(n.e, n.y, n.r.type, k, two ? n.e2 : 99);
        if (two) { const k2 = smooth(1, 26, n.e2), a = n.e2 * (1 - k), b = n.e * (1 - k2), w = Math.max(even, b / (a + b)); q = lerp(q, side(n.e2, n.y2, n.r2.type, k2, n.e), w); k = lerp(k, k2, w); }
        if (n.e < 9) o.surf = 'grass';
        o.y = lerp(h, q, open); o.step = bed * lerp(1, k, open); return o;
      }
    }
    o.y = this.land(x, z) + bed; o.step = bed;
    return o;
  },

  region(x, z) {
    const k = Math.floor(x / 240) + '|' + Math.floor(z / 240);
    let b = this.regions.get(k); if (!b) this.regions.set(k, b = new Batch());
    return b;
  },

  /* ---------- colliders ---------- */
  solid(o) {
    const R = o.r || Math.hypot(o.hx, o.hz);
    for (let a = Math.floor((o.x - R) / 16); a <= Math.floor((o.x + R) / 16); a++) for (let b = Math.floor((o.z - R) / 16); b <= Math.floor((o.z + R) / 16); b++) {
      const k = a * 4096 + b; let c = this.solids.get(k); if (!c) this.solids.set(k, c = []); c.push(o);
    }
    return o;
  },
  circle(x, z, r, kind = 'tree') { return this.solid({ x, z, r, kind }); },
  wall(x, z, w, d, ry = 0, kind = 'wall') { return this.solid({ x, z, hx: w / 2, hz: d / 2, c: Math.cos(ry), s: Math.sin(ry), kind }); },
  /* call fn(solid) for each one near a point */
  /* a sign going over: away from the car, about its foot */
  tip(dt) { this.bucks.forEach(o => { if (!o.off || o.t >= 1) return; o.t = Math.min(1, o.t + dt * 3.2); o.fly.rotation.set(1.52 * o.t * o.t, o.yaw, 0); o.fly.children.forEach(m => { m.rotation.y = -o.yaw; }); }); },
  hits(x, z, fn) { const c = this.solids.get(Math.floor(x / 16) * 4096 + Math.floor(z / 16)); if (c) for (const o of c) if (!o.off) fn(o); if (this.dyn) for (const o of this.dyn) if (!o.off && Math.abs(o.x - x) < 9 && Math.abs(o.z - z) < 9) fn(o); },

  /* ---------- terrain mesh ---------- */
  paint() { this.landMat = pbr({ look: { key: 'land', vcommon: 'attribute vec2 bank; varying vec2 vB;', vertex: 'vB = bank;', common: 'varying vec2 vB; ' + LANDLIB + Ridge.LIB, color: 'fieldOn(vL, vB.x, diffuseColor.rgb, rough, h); float ft = max(length(dFdx(vL.xz)), length(dFdy(vL.xz))); if (vB.y > 0.) ridgeOn(vL, oN, vB.y, ft, diffuseColor.rgb, h);' } }); /* how much of a bank it is, and how much of a hill */ },
  buildTerrain() {
    const S = 200, g = {}, mat = this.landMat; this.tiles = [];
    const yAt = (x, z) => {
      if (this.inTown(x, z, 6)) return this.inTown(x, z, -9) ? -.6 : -.06; /* under the town, but level with it round the edge */
      if (z < -600 && x > 734) return this.cityD(x, z) > 3 ? CITY.y - 2 : this.land(x, z); /* under the bridge, and under the streets of the city */
      const y = this.ground(x, z, g).y, n = this.nearRoad(x, z);
      if (Math.abs(z - TRACK_Z) < 7) return y - .9;
      if (n) { const br = n.r.bridge; if (br && n.s > br[0] - 2 && n.s < br[1] + 2) return n.e <= 1 ? this.land(x, z) : y; if (n.e < 9) return y - .55; }
      return y;
    };
    for (let cx = -900; cx < 2500; cx += S) for (let cz = -900; cz < 2500; cz += S) {
      const mx = cx + 100, mz = cz + 100;
      if (cx > -200 && cx + S < 230 && cz > -300 && cz + S < 60) { for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) this.tiles.push(Math.floor((cx + a * 100) / 100) * 1e4 + Math.floor((cz + b * 100) / 100)); continue; }
      let near = 1e9; this.roads.forEach(r => { if (r.id !== 'us6') { for (let i = 0; i < r.n; i += 4) near = Math.min(near, Math.hypot(r.X[i] - mx, r.Z[i] - mz)); } });
      near = Math.min(near, Math.abs(mz) + 40);
      if (near > 1000) continue; for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) this.tiles.push(Math.floor((cx + a * 100) / 100) * 1e4 + Math.floor((cz + b * 100) / 100));
      const step = near < 135 ? 5 : near < 260 ? 10 : near < 520 ? 20 : 40, n = S / step, w = n + 1, P = [], N = [], I = [], B = [], hs = {};
      const H = (i, j) => { const k = i * 1000 + j; return hs[k] !== undefined ? hs[k] : (hs[k] = yAt(cx + i * step, cz + j * step)); };
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
        P.push(cx + i * step, H(i, j), cz + j * step); B.push(Math.max(1 - smooth(9, 24, this.creekD(cx + i * step, cz + j * step)), this.beach(cx + i * step, cz + j * step)));
        const sx = (this.smoothY(cx + (i + .5) * step, cz + j * step) - this.smoothY(cx + (i - .5) * step, cz + j * step)) / step, sz = (this.smoothY(cx + i * step, cz + (j + .5) * step) - this.smoothY(cx + i * step, cz + (j - .5) * step)) / step, l = Math.hypot(sx, 1, sz);
        N.push(-sx / l, 1 / l, -sz / l);
      }
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * w + i; I.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
      /* skirt hides seams where detail changes */
      const edge = []; for (let i = 0; i <= n; i++) edge.push(i); for (let j = 1; j <= n; j++) edge.push(j * w + n); for (let i = n - 1; i >= 0; i--) edge.push(n * w + i); for (let j = n - 1; j >= 0; j--) edge.push(j * w);
      const b0 = P.length / 3; edge.forEach(v => { P.push(P[v * 3], P[v * 3 + 1] - 5, P[v * 3 + 2]); N.push(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]); B.push(B[v]); });
      for (let k = 0; k < edge.length - 1; k++) { const a = edge[k], b = edge[k + 1], c = b0 + k, d = b0 + k + 1; I.push(a, b, c, b, d, c); }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('bank', new THREE.Float32BufferAttribute(B.flatMap(v => [v, 0]), 2)); geo.setIndex(I);
      const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; this.scene.add(m);
    }
    this.roads.forEach(r => this.paveRoad(r));
    { const b = new Batch(), n = 40, q = hexRGB(made('earth', 0xcdb27c)), e = hexRGB(made('earth', 0xb9a468)), y = ISLE.y + .02, R = ISLE.r - 6, m = b.vert(ISLE.x, y, ISLE.z, 0, 1, 0, q); let a = 0; for (let i = 0; i <= n; i++) { const t = i / n * TAU, k = b.vert(ISLE.x + Math.cos(t) * (R - 5), y, ISLE.z + Math.sin(t) * (R - 5), 0, 1, 0, q), o = b.vert(ISLE.x + Math.cos(t) * R, y - .08, ISLE.z + Math.sin(t) * R, 0, 1, 0, e); if (i) { b.tri(m, k, a); b.tri(a, k, a + 1); b.tri(a + 1, k, o); } a = k; } const d = b.mesh(MAT.road, false); d.renderOrder = -1; this.scene.add(d); }
    /* water */
    Water.init(); Water.creek(this.scene); Water.lake(this.scene);
  },
  /* how sandy the ground is: all of it at the edge of the lake and under it */
  beach(x, z) { return z < -150 && x < 1500 ? smooth(-20, -3, this.lakeD(x, z)) : 0; },
  smoothY(x, z) { return this.inTown(x, z, 6) ? 0 : this.land(x, z); },

  /* bands of flat colour along each road, plus mown verges */
  paveRoad(r) {
    const h = r.half, bands = {
      slab: [[-h, -.09, 0xd3cbb2], [-.09, .09, 0x8d8a78], [.09, h, 0xd3cbb2]],
      gravel: [[-h, -h * .76, 0xcdb27c], [-h * .76, -h * .3, 0xead6a4], [-h * .3, h * .3 - .2, 0xd6bd88], [h * .3 - .2, h * .76, 0xead6a4], [h * .76, h, 0xcdb27c]],
      dirt: [[-h, -h * .72, 0xb08a58], [-h * .72, -h * .26, 0xcfae78], [-h * .26, h * .26, 0x9a9a52], [h * .26, h * .72, 0xcfae78], [h * .72, h, 0xb08a58]],
      brick: [[-h, h, 0xc6a183]]
    }[r.type];
    if (r.type === 'dirt' && r.half > 4) bands[2][2] = 0xc2a06a;
    const stuff = r.type === 'slab' ? 'stone' : r.type === 'brick' ? 'brick' : 'earth';
    const lift = .03 + r.k * .003;
    let b = null, last = null;
    /* where another road is near the strip is cut fine: the lesser road slips under the greater one at its edge, and the verges stop at the pavement */
    const part = (i, t) => { const j = i + 1, dx = lerp(r.DX[i], r.DX[j], t), dz = lerp(r.DZ[i], r.DZ[j], t), l = Math.hypot(dx, dz); return { x: lerp(r.X[i], r.X[j], t), z: lerp(r.Z[i], r.Z[j], t), y: lerp(r.Y[i], r.Y[j], t), dx: dx / l, dz: dz / l }; };
    for (let i = 0; i < Math.min(r.n - 1, r.last); i++) {
      const mx = (r.X[i] + r.X[i + 1]) / 2, mz = (r.Z[i] + r.Z[i + 1]) / 2, key = Math.floor(mx / 240) + '|' + Math.floor(mz / 240);
      const sg = r.S[i + 1] - r.S[i], nr = this.nearRoad(mx, mz, r, true), cut = nr && nr.e < sg / 2 + h + 10 ? Math.ceil(sg / 1.5) : 1, cs = Array.from({ length: cut + 1 }, (_, j) => part(i, j / cut));
      if (key !== last) { last = key; b = this.paved || (this.paved = new Map()); if (!b.has(key)) b.set(key, new Batch()); b = b.get(key); }
      const pt = (c, o) => { const x = c.x + c.dz * o, z = c.z - c.dx * o; let y = c.y + lift; if (cut > 1) { const n = this.nearRoad(x, z, r, true); if (n && n.r.k < r.k && n.e < 3) y = lerp(n.y + lift, y, smooth(0, 3, n.e)) - .1 * smooth(0, 1, -n.e); } return [x, y, z]; };
      const sl = (r.Y[i + 1] - r.Y[i]) / (r.S[i + 1] - r.S[i]), nl = Math.hypot(sl, 1), nx = -sl * r.DX[i] / nl, ny = 1 / nl, nz = -sl * r.DZ[i] / nl;
      bands.forEach(([o0, o1, c]) => {
        if (r.type === 'slab' && o1 - o0 > 1) c = shade(c, i % 2 ? -.05 : .05);
        if (r.type === 'brick') c = shade(c, i % 2 ? -.035 : .02);
        const q = hexRGB(made(stuff, c));
        for (let j = 0; j < cut; j++) {
          const a = b.vert(...pt(cs[j], o0), nx, ny, nz, q), bb = b.vert(...pt(cs[j], o1), nx, ny, nz, q), cc = b.vert(...pt(cs[j + 1], o0), nx, ny, nz, q), d = b.vert(...pt(cs[j + 1], o1), nx, ny, nz, q);
          b.tri(a, cc, bb); b.tri(bb, cc, d);
        }
      });
      if (this.inTown(mx, mz, -4) || (r.type === 'brick')) continue;
      /* verge */
      const vb = this.region(mx, mz), g = {}, br = r.bridge;
      if (br && r.S[i + 1] > br[0] - 1 && r.S[i] < br[1] + 1) continue;
      const O = [h, h + 1.2, h + 2.8, h + 5.5, h + 9.6], cols = [0xb9a468, 0x93a654, 0x7f9a4a, 0x93a654];
      [1, -1].forEach(s => {
        const vy = (c, o) => {
          const x = c.x + c.dz * o * s, z = c.z - c.dx * o * s, gy = this.ground(x, z, g).y, n = this.nearRoad(x, z, r, true); let y = gy + (o === h ? lift - .012 : .03);
          if (n) { if (n.r.k < r.k) y -= .12 * (1 - smooth(8.4, 9.6, n.e)); if (n.e < .8) y -= .025 + .5 * smooth(0, .8, -n.e); }
          if (Math.abs(z - TRACK_Z) < 4 && o > h) y -= .5; return [x, y, z];
        };
        for (let j = 0; j < cut; j++) for (let k = 0; k < 4; k++) {
          const A = vy(cs[j], O[k]), B = vy(cs[j], O[k + 1]), C = vy(cs[j + 1], O[k]), D = vy(cs[j + 1], O[k + 1]);
          const ux = C[0] - A[0], uy = C[1] - A[1], uz = C[2] - A[2], wx = B[0] - A[0], wy = B[1] - A[1], wz = B[2] - A[2];
          let X = uy * wz - uz * wy, Y = uz * wx - ux * wz, Z = ux * wy - uy * wx; const l = Math.hypot(X, Y, Z) * (Y < 0 ? -1 : 1) || 1; X /= l; Y /= l; Z /= l;
          const q = hexRGB(cols[k]), e = [A, B, C, D].map(p => vb.vert(...p, X, Y, Z, q));
          if (s > 0) { vb.tri(e[0], e[2], e[1]); vb.tri(e[1], e[2], e[3]); } else { vb.tri(e[0], e[1], e[2]); vb.tri(e[1], e[3], e[2]); }
        }
      });
    }
  },

  /* ---------- the railroad ---------- */
  buildRail() {
    for (let x0 = -900; x0 < 2500; x0 += 240) {
      const b = new Batch(), L = 240, c = x0 + 120, Y = TRACK_Y;
      const bed = hexRGB(0xb8a98a), side = hexRGB(0x9d8f70);
      const q = (z0, y0, z1, y1, col, ny, nz) => { const a = b.vert(x0, y0, z0, 0, ny, nz, col), d = b.vert(x0 + L, y0, z0, 0, ny, nz, col), e = b.vert(x0, y1, z1, 0, ny, nz, col), f = b.vert(x0 + L, y1, z1, 0, ny, nz, col); b.tri(a, e, d); b.tri(d, e, f); };
      q(TRACK_Z - 4.2, -.02, TRACK_Z - 1.9, Y - .12, side, .8, -.6); q(TRACK_Z - 1.9, Y - .12, TRACK_Z + 1.9, Y - .12, bed, 1, 0); q(TRACK_Z + 1.9, Y - .12, TRACK_Z + 4.2, -.02, side, .8, .6);
      for (let x = x0 + .4; x < x0 + L; x += .8) { const a = hexRGB(0x5c4630), v = [[-.13, -1.25], [.13, -1.25], [-.13, 1.25], [.13, 1.25]].map(p => b.vert(x + p[0], Y - .08, TRACK_Z + p[1], 0, 1, 0, a)); b.tri(v[0], v[2], v[1]); b.tri(v[1], v[2], v[3]); }
      [-.72, .72].forEach(z => b.box(c, Y - .1, TRACK_Z + z, L, .14, .09, 0xaeb4ac));
      this.scene.add(b.mesh(MAT.vc, false));
    }
    /* the banks that carry Division Street over the tracks */
    { const d = this.byId.divs, b = this.region(0, TRACK_Z), col = hexRGB(0xb39c6e), Y = (z, e) => this.roadY(d, 0, z) * (1 - smooth(0, BANK, e)) + .034 - e * .02;
      for (let z = TRACK_Z - 16; z < TRACK_Z + 16; z += 2) for (let e = 0; e < BANK; e += .75) [1, -1].forEach(s => {
        const p = [[z, e], [z, e + .75], [z + 2, e], [z + 2, e + .75]].map(([u, v]) => [s * (d.half + v), Y(u, v), u]), sx = (p[1][1] - p[0][1]) / .75, sz = (p[2][1] - p[0][1]) / 2, l = Math.hypot(sx, 1, sz), q = p.map(v => b.vert(...v, -sx * s / l, 1 / l, -sz / l, col));
        if (s > 0) { b.tri(q[0], q[2], q[1]); b.tri(q[1], q[2], q[3]); } else { b.tri(q[0], q[1], q[2]); b.tri(q[1], q[3], q[2]); }
      }); }
    /* plank crossings and crossbucks */
    [[0, 4], [CROSS_X, 4]].forEach(([x, h]) => {
      const b = this.region(x, TRACK_Z);
      [-1.5, 0, 1.5].forEach(z => b.box(x, TRACK_Y - .06, TRACK_Z + z, h * 2, .13, z ? .8 : 1.1, 0x8a6a44));
      [[x + h + 1.6, TRACK_Z - 7, 0], [x - h - 1.6, TRACK_Z + 7, Math.PI]].forEach(([px, pz]) => {
        /* a signpost gives way when a car hits it, so it is a thing of its own */
        const g = new THREE.Group(), k = new Batch(), s = new SignBatch(), y = this.ground(px, pz).y; k.cyl(0, 0, 0, .09, 3.9, PAL.white, 8); k.at(0, 3.3, 0);
        [Math.PI / 4, -Math.PI / 4].forEach(a => [.1, -.1].forEach(z => k.add(GEO.box, PAL.white, 0, 0, z, 2, .3, .05, 0, 0, a))); k.end();
        const t = this.xbuck || (this.xbuck = Signs.text('RAILROAD CROSSING', { w: 420, h: 56, bg: PAL.white, fg: PAL.ink, fit: .8, wt: 800 }));
        s.add(t, 0, 2.75, -.12, 1.7, .24, Math.PI); s.add(t, 0, 2.75, .12, 1.7, .24, 0); g.add(k.mesh(), s.mesh()); g.position.set(px, y, pz); this.scene.add(g); this.bucks.push(this.solid({ x: px, z: pz, r: .2, kind: 'post', y, fly: g, t: 0 }));
      });
    });
  },

  /* ---------- the white poles ---------- */
  buildPoles() {
    const tops = { n: [], s: [], h: [] };
    const pole = (x, z, ry, list, white = true) => {
      if (this.inTown(x, z, -30) && Math.abs(z) < 12 && Math.abs(x) < 140 && list === tops.s) return;
      const n = this.nearRoad(x, z); if (n && n.e < .6) { list.push(null); return; }
      const y = this.ground(x, z).y, b = this.region(x, z);
      b.cyl(x, y - .3, z, .15, 8.2, 0x7a6248, 7, .72); if (white) b.cyl(x, y - .3, z, .175, 3.5, PAL.white, 8, .95);
      b.at(x, y + 7.1, z, ry); b.box(0, 0, 0, 2.1, .13, .13, 0x6a5238); [-.9, -.45, .45, .9].forEach(q => b.cyl(q, .13, 0, .045, .14, 0xa8cdbf, 6)); b.end();
      this.circle(x, z, .22, 'pole');
      const c = Math.cos(ry), s = Math.sin(ry); list.push([x, y + 7.38, z, c, s]);
    };
    for (let x = -880; x < 2480; x += 46) { pole(x === -98 ? -106 : x, -7.4, Math.PI / 2, tops.n); if (x < -100 || x > 100) pole(x + 23, 8.4, Math.PI / 2, tops.s); else tops.s.push(null); }
    const H = this.byId.hill; for (let s = 90; s < H.stop - 260; s += 52) { const p = H.at(s, -7.2); if (Math.abs(s - H.bridgeS) < 24) { tops.h.push(null); continue; } pole(p.x, p.z, p.yaw, tops.h, false); }
    const L = [];
    Object.values(tops).forEach(t => { for (let i = 0; i < t.length - 1; i++) { const a = t[i], b = t[i + 1]; if (!a || !b) continue; [-.9, -.45, .45, .9].forEach(q => { let px, py, pz; for (let k = 0; k <= 5; k++) { const u = k / 5, x = lerp(a[0] + a[3] * q, b[0] + b[3] * q, u), z = lerp(a[2] - a[4] * q, b[2] - b[4] * q, u), y = lerp(a[1], b[1], u) - 1.1 * 4 * u * (1 - u); if (k) L.push(px, py, pz, x, y, z); px = x; py = y; pz = z; } }); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(L, 3));
    const m = plain({ color: 0x4d5a50, transparent: true, depthWrite: false, opacity: .7, gain: 1 }, THREE.LineBasicMaterial); this.wires = [[m, m.color.clone()]]; this.scene.add(new THREE.LineSegments(g, m));
  },

  finish() {
    this.far = []; const keep = m => { m.geometry.computeBoundingSphere(); this.far.push(m); this.scene.add(m); };
    this.regions.forEach(b => { if (!b.empty) keep(b.mesh()); });
    this.paved.forEach(b => { const m = b.mesh(MAT.road, false); m.renderOrder = -1; keep(m); });
    this.scene.add(this.signs.mesh()); this.scene.add(this.lit.mesh(Signs.plain));
    /* fence posts can be knocked down, so they are instances */
    const pm = this.postMesh = new THREE.InstancedMesh(GEO.box, pbr({ stuff: 'wood', color: 0xb59a6c }), this.posts.length);
    this.posts.forEach((p, i) => { _m.compose(_p.set(p.x, p.y + .55, p.z), _q.setFromEuler(_e.set(p.tx, p.ry, p.tz)), _s.set(.13, 1.25, .13)); pm.setMatrixAt(i, _m); });
    pm.frustumCulled = false; pm.castShadow = true; this.scene.add(pm);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.lines, 3));
    this.wire = new THREE.LineSegments(g, plain({ color: 0x6a5c40, transparent: true, depthWrite: false, opacity: .8, gain: 1 }, THREE.LineBasicMaterial)); this.wires.push([this.wire.material, this.wire.material.color.clone()]); this.scene.add(this.wire);
    this.regions = new Map(); this.paved = null;
  },
  dropPost(o, vx = 0, vz = 1) {
    if (o.fly) { o.off = true; o.t = .001; o.fly.rotation.order = 'YXZ'; o.yaw = Math.atan2(vx, vz); return; }
    o.off = true; _m.makeScale(0, 0, 0); this.postMesh.setMatrixAt(o.i, _m); this.postMesh.instanceMatrix.needsUpdate = true;
    const a = this.wire.geometry.attributes.position; (o.w || []).forEach(k => { for (let q = 0; q < 6; q++) a.array[k + q] = a.array[k + q % 3]; }); a.needsUpdate = true;
  },
  restorePosts() {
    this.bucks.forEach(o => { o.off = false; o.t = 0; o.fly.children.forEach(m => m.rotation.set(0, 0, 0)); o.fly.rotation.set(0, 0, 0); });
    this.posts.forEach((o, i) => { if (!o.off) return; o.off = false; _m.compose(_p.set(o.x, o.y + .55, o.z), _q.setFromEuler(_e.set(o.tx, o.ry, o.tz)), _s.set(.13, 1.25, .13)); this.postMesh.setMatrixAt(i, _m); });
    this.postMesh.instanceMatrix.needsUpdate = true;
    const a = this.wire.geometry.attributes.position; a.array.set(this.lines); a.needsUpdate = true;
  },
  fence(pts, gap = 5) {
    let prev = null;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / gap));
      for (let k = i ? 1 : 0; k <= n; k++) {
        const x = lerp(x0, x1, k / n), z = lerp(z0, z1, k / n), nr = this.nearRoad(x, z);
        if ((nr && nr.e < 2.2) || this.inTown(x, z, 4) || Math.abs(z - TRACK_Z) < 7 || this.creekD(x, z) < 12) { prev = null; continue; }
        const y = this.ground(x, z).y, o = this.solid({ x, z, r: .16, kind: 'post', y, i: this.posts.length, ry: this.rnd() * 3, tx: (this.rnd() - .5) * .14, tz: (this.rnd() - .5) * .14, w: [] });
        this.posts.push(o);
        if (prev && Math.hypot(prev.x - x, prev.z - z) < gap * 1.7) [.5, .82, 1.1].forEach(h => { const at = this.lines.length; this.lines.push(prev.x, prev.y + h, prev.z, x, y + h, z); prev.w.push(at); o.w.push(at); });
        prev = o;
      }
    }
  },

  /* ---------- trees ---------- */
  tree(x, z, k = 1, kind = null) {
    const r = this.rnd, y = this.ground(x, z).y - .15, q = kind || (r() < .82 ? 'round' : 'poplar');
    const G = pick(r, [0x5f8a48, 0x6f9a4c, 0x4f7a45, 0x7ba350, 0x557f50, 0x8aa84f]);
    this.trees++; if (this.watched(x, z) || (z < -150 && (this.lakeD(x, z) > -9 || this.cityD(x, z) > -40))) { if (q !== 'poplar') { r(); if (q !== 'bloom') { r(); r(); } } return; } /* in the way, or under water now: roll the same dice, so that every other tree stays where it was */
    const turn = (x * 12.9898 + z * 78.233) % TAU;
    if (q === 'poplar') Plants.add(x, y, z, k, 'poplar', G, turn);
    else if (q === 'bloom') Plants.add(x, y, z, k, 'bloom', pick(r, [0xf6d3c8, 0xfdf0e6, 0xf2c0ba]), turn);
    else { const R = (2.5 + r() * 1.1) / 3.05, h = r(), a = r() * TAU; Plants.add(x, y, z, k * R, h < .4 ? 'oak' : h < .7 ? 'maple' : 'elm', G, a); }
    this.circle(x, z, q === 'round' ? .42 * k : .34 * k, 'tree');
  },
  /* between one of the jumps and the camera that watches it, from the foot of the ramp to where the car comes down: a tree here would hide the car */
  watched(x, z) { return JUMPS.some(j => { const T = [j.cam, [j.x, j.z - j.l], [j.x, j.z + 45]], k = T.map(([a, b], i) => { const [c, d] = T[(i + 1) % 3]; return Math.sign((c - a) * (z - b) - (d - b) * (x - a)); }); return k[0] === k[1] && k[1] === k[2]; }); },
  clear(x, z, m) { const n = this.nearRoad(x, z); return !(n && n.e < m) && Math.abs(z - TRACK_Z) > 9 && !(this.keep || []).some(k => Math.hypot(x - k[0], z - k[1]) < k[2]); },
  plantTrees() {
    const r = this.rnd, H = this.byId.hill;
    /* along field edges, the way Grant Wood lined them up */
    for (let row = -9; row < 26; row++) for (let col = -8; col < 21; col++) {
      if (r() < .52) continue;
      const vert = r() < .5, n = 2 + Math.floor(r() * 6), off = r() * 60;
      for (let k = 0; k < n; k++) {
        let qx = col * 124 - (((row % 2) + 2) % 2) * 52, qz = row * 96;
        if (vert) qz += off + k * 9; else qx += off + k * 10;
        let x = qx, z = qz; for (let t = 0; t < 4; t++) { x = qx - 14 * Math.sin(z * .011); z = qz - 14 * Math.sin(x * .013); }
        x += (r() - .5) * 1.6; z += (r() - .5) * 1.6;
        if (x < -860 || x > 2300 || z < -860 || z > 2300 || this.inTown(x, z, 12) || !this.clear(x, z, 7.5) || this.creekD(x, z) < 11) continue;
        const nr = Math.min(H.near(x, z).d, Math.abs(z) * .8 + 60); if (nr > 470) continue;
        this.tree(x, z, .8 + r() * .5);
      }
    }
    /* creek bottoms */
    const c = this.creek; for (let s = 60; s < c.len - 200; s += 13) { const o = (r() < .5 ? 1 : -1) * (13 + r() * 14), p = c.at(s, o); if (this.clear(p.x, p.z, 7) && r() < .75) this.tree(p.x, p.z, .75 + r() * .55, r() < .25 ? 'poplar' : 'round'); }
    /* the timber where the Ford is hidden */
    for (let s = H.stop - 330; s < H.len - 6; s += 5.5) for (const side of [1, -1]) for (let k = 0; k < 4; k++) {
      const p = H.at(s, side * (8.6 + k * 7.5 + r() * 5)), x = p.x, z = p.z;
      if (k > 1 && r() < .3) continue; if (this.clear(x, z, 3.2)) this.tree(x, z, .95 + r() * .55, r() < .2 ? 'poplar' : 'round');
    }
    /* shade trees in town */
    [[-230, -125], [-115, -36], [36, 115], [125, 230]].forEach(([a, b]) => [-101.5, -118.5, -207.5, -222.5].forEach(z => { for (let x = a + 6; x < b - 4; x += 13 + r() * 5) if (!this.blocked(x, z, 1.6) && !(z === -118.5 && x > 46 && x < 69)) this.tree(x, z, .62 + r() * .22); }));
    [-117, -123, 117, 123].forEach(x => { for (let z = -292; z < -14; z += 14 + r() * 5) if (Math.abs(z + 110) > 12 && Math.abs(z + 215) > 11 && !this.blocked(x + Math.sign(x) * (Math.abs(x) > 120 ? 4.2 : -4.2), z, 1.4)) this.tree(x + Math.sign(x) * (Math.abs(x) > 120 ? 4.2 : -4.2), z, .6 + r() * .22); });
  },
  /* the road nearest a lost car, however far into the corn it got */
  nearest(x, z) { const n = this.nearRoad(x, z); if (n) return { r: n.r, s: n.s }; let b = null; this.roads.forEach(r => { const q = r.near(x, z), e = q.d - r.half; if (!b || e < b.e) b = { r, s: q.s, e }; }); return b; },
  /* a clear place to set it down again, as near as can be to where it left */
  berth(r, s, off, ok) { let p; for (const d of [0, 7, -7, 14, -14, 21, -21, 28, -28, 0]) { p = r.at(clamp(s + d, 5, r.len - 5), off); if (!this.blocked(p.x, p.z, 1.5) && ok(p)) break; } return p; },
  blocked(x, z, m) { let hit = false; this.hits(x, z, o => { if (hit) return; if (o.r) hit = Math.hypot(o.x - x, o.z - z) < o.r + m + .6; else { const dx = x - o.x, dz = z - o.z, u = Math.abs(dx * o.c - dz * o.s), v = Math.abs(dx * o.s + dz * o.c); hit = u < o.hx + m && v < o.hz + m; } }); return hit; },

  /* ---------- the sun, the light of the sky, and the halos round the lamps ---------- */
  buildSky() {
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); this.scene.add(this.hemi); const s = this.sun = new THREE.DirectionalLight(0xffffff, 1);
    s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -.0004; s.shadow.normalBias = .09;
    this.scene.add(s, s.target); this.shadowSpan(75); this.dir = new THREE.Vector3(.74, .5, .42).normalize(); Glow.init(this.scene); Day.set('morning');
  },
  reach: 1900, /* how far away scenery is still drawn */
  shadowSpan(r) { const c = this.sun.shadow.camera; Object.assign(c, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 420 }); c.updateProjectionMatrix(); this.span = r; },
  follow(x, y, z, dt, cam) {
    /* snap to shadow texels so edges hold still */
    const t = this.span * 2 / this.sun.shadow.mapSize.x * 4; x = Math.round(x / t) * t; z = Math.round(z / t) * t;
    this.sun.target.position.set(x, y, z); this.sun.position.set(x + this.dir.x * 200, y + this.dir.y * 200, z + this.dir.z * 200);
    if ((this.tick = (this.tick || 0) + 1) % 12 === 1) for (const m of this.far) { const c = m.geometry.boundingSphere; m.visible = Math.hypot(c.center.x - cam.position.x, c.center.z - cam.position.z) < this.reach + c.radius * .6; }
  }
};
