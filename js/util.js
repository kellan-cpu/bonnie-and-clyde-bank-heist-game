'use strict';
/* Shared helpers: maths, the poster palette, geometry batching, sign lettering.
   Every script is a plain script, so top-level names here are visible to the rest. */

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrapA = a => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };
const rng = seed => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = (r, a) => a[Math.floor(r() * a.length)];
const $ = id => document.getElementById(id);
const money = n => '$' + Math.round(n).toLocaleString('en-US');

/* ---------- poster palette ---------- */
const PAL = {
  ink: 0x17302f, bone: 0xf6f0dc, butter: 0xf4d98b, straw: 0xdcb65a, ochre: 0xc08a3e,
  barn: 0xb4371f, brick: 0xa4492f, brickDk: 0x823522, brickTan: 0xc58a5a, stone: 0xe6d8b4,
  grass: 0x8aa24f, moss: 0x5f7f45, tree: 0x4f7a45, treeDk: 0x2f5a42, soil: 0x7d5238,
  road: 0xe2cb97, slab: 0xcfc7ad, walk: 0xd9d0b8, glass: 0x2f5257, glassHi: 0x9fc4b8,
  iron: 0x2a3334, steel: 0x8f9a98, chrome: 0xdfe5df, rubber: 0x23282a,
  maroon: 0x7c1f25, cream: 0xf1e2b6, skin: 0xe9b48c, skinLt: 0xf3c8a4, white: 0xf7f3e6
};

/* a colour that shines after dark carries its kind above the red, where the lamp shader finds it and takes it off again:
   1 a window, 2 a lamp, 3 a red lamp, 4 and 6 theater bulbs taking turns, 5 a dimmer window, 7 stained glass */
const lit = (kind, h) => h | kind << 24;
const hexRGB = h => [(h >> 16 & 255) / 255 + (h >> 24) * 2, (h >> 8 & 255) / 255, (h & 255) / 255];
const css = h => '#' + h.toString(16).padStart(6, '0');
const mixHex = (a, b, t) => {
  const p = hexRGB(a), q = hexRGB(b);
  return (Math.round(lerp(p[0], q[0], t) * 255) << 16) | (Math.round(lerp(p[1], q[1], t) * 255) << 8) | Math.round(lerp(p[2], q[2], t) * 255);
};
const shade = (h, k) => (k < 0 ? mixHex(h, PAL.ink, -k) : mixHex(h, 0xfff6d8, k));

/* ---------- toon material: hard steps, like silkscreen ink ---------- */
const toonRamp = (() => {
  const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0, 138, 206, 255, 255]), 8, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();
/* ---------- lamplight, worked out in the paint itself, so a dark street costs no more lights than a sunny one ---------- */
const LAMPS = { glow: { value: 0 }, clock: { value: 0 }, tint: { value: new THREE.Vector3(1, 1, 1) }, beam: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, aim: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 1, 0, 50)) }, post: { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, -999, 0, 1)) }, n: { value: new THREE.Vector2() } };
const lampLit = sh => {
  Object.assign(sh.uniforms, { uGlow: LAMPS.glow, uClock: LAMPS.clock, uBeam: LAMPS.beam, uAim: LAMPS.aim, uPost: LAMPS.post, uN: LAMPS.n });
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <project_vertex>', `#include <project_vertex>
    { vec4 q = vec4(transformed, 1.);
    #ifdef USE_INSTANCING
      q = instanceMatrix * q;
    #endif
      vL = (modelMatrix * q).xyz; }`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
    varying vec3 vL; uniform float uGlow, uClock; uniform vec4 uBeam[4]; uniform vec4 uAim[4]; uniform vec4 uPost[10]; uniform vec2 uN;
    float pool(float d, float r) { return .34 * smoothstep(r, r * .95, d) + .3 * smoothstep(r * .72, r * .68, d) + .36 * smoothstep(r * .45, r * .42, d); }
    vec3 lampsOn(vec3 p, vec3 n) {
      vec3 s = vec3(0.);
      for (int i = 0; i < int(uN.x); i++) { /* headlamps: a flattened cone, bright in the middle */
        vec4 b = uBeam[i], a = uAim[i];
        vec3 q = p - b.xyz; float u = dot(q.xz, a.xy); if (u < .1 || u > a.w) continue;
        vec2 e = vec2(dot(q.xz, vec2(a.y, -a.x)) / (.9 + u * .3), (q.y - u * a.z) / (.7 + u * .12)); float r = dot(e, e); if (r > 1.) continue; r = sqrt(r);
        s += vec3(1.05, .9, .6) * b.w * (.46 * smoothstep(1., .95, r) + .54 * smoothstep(.62, .57, r)) * smoothstep(a.w, a.w * .3, u) * (.62 + .38 * clamp(dot(n, vec3(-a.x, .3, -a.y)), 0., 1.));
      }
      if (p.z > -310. && p.z < 60. && abs(p.x) < 240.) {
        if (abs(p.x) < 19.7 && p.y < 13.7) { /* the two rows of lamps on Division Street */
          float z = -16. - 21. * clamp(floor((-16. - p.z) / 21. + .5), 0., 7.); vec3 q = vec3(p.x < 0. ? -10.1 : 10.1, 4.1, z) - p; float d = dot(q, q); if (d < 92.16 && abs(z + 110.) > 13.) { d = sqrt(d); s += vec3(1., .82, .5) * pool(d, 9.6) * (.4 + .6 * clamp(dot(n, q) / d, 0., 1.)); } }
        for (int i = 0; i < int(uN.y); i++) { vec3 q = uPost[i].xyz - p; float d = dot(q, q), r = uPost[i].w; if (d < r * r) { d = sqrt(d); s += vec3(1., .82, .5) * pool(d, r) * (.4 + .6 * clamp(dot(n, q) / d, 0., 1.)); } }
      }
      return s;
    }`).replace('#include <color_fragment>', `float lk = 0.;
    #ifdef USE_COLOR
      lk = floor((vColor.r + .002) * .5); diffuseColor.rgb *= vec3(vColor.r - 2. * lk, vColor.gb);
    #endif`).replace('#include <emissivemap_fragment>', `if (uGlow > 0.) {
      vec3 c = lk < .5 ? vec3(0.) : lk < 1.5 ? vec3(1., .82, .47) : lk < 2.5 ? vec3(1., .95, .76) : lk < 3.5 ? vec3(1., .3, .18) : lk > 6.5 ? diffuseColor.rgb * 1.7 : lk > 4.5 && lk < 5.5 ? vec3(.86, .58, .28) : mix(vec3(.45, .3, .16), vec3(1., .9, .6), step(.5, fract(uClock * 1.1 + (lk > 5.5 ? .5 : 0.))));
      totalEmissiveRadiance += diffuseColor.rgb * lampsOn(vL, normalize((vec4(normal, 0.) * viewMatrix).xyz)) * uGlow;
      if (lk > .5) { totalEmissiveRadiance = c * uGlow; diffuseColor.rgb *= 1. - uGlow; }
    }`);
};
const toon = o => { const m = new THREE.MeshToonMaterial(Object.assign({ gradientMap: toonRamp }, o)); m.onBeforeCompile = lampLit; return m; };
const MAT = {
  vc: toon({ vertexColors: true }),
  vc2: toon({ vertexColors: true, side: THREE.DoubleSide }),
  road: toon({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })
};
/* pebbles on the gravel, courses on the brick; both fade out before they can shimmer */
MAT.road.onBeforeCompile = sh => {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
    varying vec3 vW;
    float rh(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }`)
    .replace('#include <color_fragment>', `#include <color_fragment>
    { vec2 q = vW.xz; float fw = max(fwidth(q.x), fwidth(q.y)), near = 1. - smoothstep(.05, .16, fw);
      if (abs(q.x) < 236. && q.y < -4.6 && q.y > -304.) {
        float r = floor(q.y/.3); vec2 b = vec2(q.x/.62 + mod(r,2.)*.5, q.y/.3), f = fract(b);
        float m = 1. - step(.07, f.x)*step(.12, f.y); diffuseColor.rgb *= 1. - near*(.16*m + .09*step(.72, rh(vec2(floor(b.x), r))));
      } else {
        vec2 c = floor(q/.26), f = fract(q/.26) - .5; float h = rh(c + 3.);
        float d = 1. - smoothstep(.13, .24, length(f - .5*(vec2(rh(c+9.), rh(c+17.)) - .5)));
        diffuseColor.rgb *= 1. + near*d*(h > .88 ? -.16 : h < .07 ? .08 : 0.);
      } }`);
  lampLit(sh);
};

/* ---------- primitive geometries, cached ---------- */
const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  quad: new THREE.PlaneGeometry(1, 1),
  _c: {},
  cyl(seg = 10, top = 1) {
    const k = seg + '|' + top;
    return this._c[k] || (this._c[k] = new THREE.CylinderGeometry(top, 1, 1, seg));
  },
  ball(d = 1) {
    const k = 'b' + d;
    if (!this._c[k]) {
      const seg = [6, 9, 14, 22][d];
      this._c[k] = new THREE.SphereGeometry(1, seg, Math.max(4, Math.round(seg * .66)));
    }
    return this._c[k];
  },
  /* gable roof: ridge runs along x, unit size, base at y = 0 */
  gable: (() => {
    const s = new THREE.Shape();
    s.moveTo(-.5, 0); s.lineTo(.5, 0); s.lineTo(0, 1); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
    g.translate(0, 0, -.5); g.rotateY(Math.PI / 2);
    return g;
  })()
};

/* Skin a run of cross-sections. Each: {t, a, b, cx, cy, p} where p squares off the ring. */
function loft(secs, seg = 14, axis = 'z') {
  const P = [], I = [], n = secs.length;
  const ring = s => {
    const e = 2 / (s.p || 2), out = [];
    for (let i = 0; i < seg; i++) {
      const th = (i + .5) / seg * TAU, c = Math.cos(th), q = Math.sin(th);
      const u = (s.cx || 0) + s.a * Math.sign(c) * Math.pow(Math.abs(c), e);
      const v = (s.cy || 0) + s.b * Math.sign(q) * Math.pow(Math.abs(q), e);
      out.push(axis === 'z' ? [u, v, s.t] : [u, s.t, v]);
    }
    return out;
  };
  secs.forEach(s => ring(s).forEach(v => P.push(...v)));
  for (let k = 0; k < n - 1; k++) for (let i = 0; i < seg; i++) {
    const a = k * seg + i, b = k * seg + (i + 1) % seg, c = a + seg, d = b + seg;
    I.push(a, b, d, a, d, c);
  }
  [0, n - 1].forEach((k, w) => {
    const s = secs[k], base = P.length / 3;
    ring(s).forEach(v => P.push(...v));
    P.push(...(axis === 'z' ? [s.cx || 0, s.cy || 0, s.t] : [s.cx || 0, s.t, s.cy || 0]));
    for (let i = 0; i < seg; i++) {
      const a = base + i, b = base + (i + 1) % seg, c = base + seg;
      w ? I.push(a, b, c) : I.push(b, a, c);
    }
  });
  return solid(P, I);
}

/* Sweep a flattened ring along a path in the z-y plane (fenders, handles, pipes). */
function sweep(path, a, b, seg = 8) {
  const P = [], I = [], n = path.length;
  path.forEach((q, k) => {
    const p0 = path[Math.max(0, k - 1)], p1 = path[Math.min(n - 1, k + 1)];
    let tz = p1[0] - p0[0], ty = p1[1] - p0[1];
    const l = Math.hypot(tz, ty) || 1; tz /= l; ty /= l;
    for (let i = 0; i < seg; i++) {
      const th = i / seg * TAU, c = Math.cos(th) * a, s = Math.sin(th) * b;
      P.push((q[2] || 0) + c, q[1] + tz * s, q[0] - ty * s);
    }
  });
  for (let k = 0; k < n - 1; k++) for (let i = 0; i < seg; i++) {
    const A = k * seg + i, B = k * seg + (i + 1) % seg, C = A + seg, D = B + seg;
    I.push(A, B, D, A, D, C);
  }
  for (let i = 1; i < seg - 1; i++) { I.push(0, i + 1, i); const o = (n - 1) * seg; I.push(o, o + i, o + i + 1); }
  return solid(P, I);
}

/* Build a geometry and make sure its faces point outwards. */
function solid(P, I) {
  let vol = 0;
  for (let i = 0; i < I.length; i += 3) {
    const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3;
    vol += P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) - P[a + 1] * (P[b] * P[c + 2] - P[b + 2] * P[c]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c]);
  }
  if (vol < 0) for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}

/* ---------- Batch: bake many coloured shapes into one mesh ---------- */
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _n3 = new THREE.Matrix3();
class Batch {
  constructor() { this.P = []; this.N = []; this.C = []; this.I = []; this.st = [new THREE.Matrix4()]; }
  get empty() { return !this.I.length; }
  /* push a local frame; pair with end() */
  at(x, y, z, ry = 0, s = 1) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s));
    this.st.push(this.st[this.st.length - 1].clone().multiply(m));
    return this;
  }
  end() { this.st.pop(); return this; }
  add(geo, col, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)).premultiply(this.st[this.st.length - 1]);
    _n3.getNormalMatrix(_m);
    const e = _m.elements, k = _n3.elements, p = geo.attributes.position.array, n = geo.attributes.normal.array;
    const base = this.P.length / 3, fn = typeof col === 'function', c0 = fn ? null : hexRGB(col), flip = sx * sy * sz < 0;
    for (let i = 0; i < p.length; i += 3) {
      const a = p[i], b = p[i + 1], c = p[i + 2], u = n[i], v = n[i + 1], w = n[i + 2];
      this.P.push(e[0] * a + e[4] * b + e[8] * c + e[12], e[1] * a + e[5] * b + e[9] * c + e[13], e[2] * a + e[6] * b + e[10] * c + e[14]);
      let nx = k[0] * u + k[3] * v + k[6] * w, ny = k[1] * u + k[4] * v + k[7] * w, nz = k[2] * u + k[5] * v + k[8] * w;
      const l = Math.hypot(nx, ny, nz) || 1;
      this.N.push(nx / l, ny / l, nz / l);
      const q = fn ? hexRGB(col(a, b, c, u, v, w)) : c0;
      this.C.push(q[0], q[1], q[2]);
    }
    if (geo.index) {
      const ix = geo.index.array;
      for (let i = 0; i < ix.length; i += 3) flip ? this.I.push(base + ix[i + 1], base + ix[i], base + ix[i + 2]) : this.I.push(base + ix[i], base + ix[i + 1], base + ix[i + 2]);
    } else for (let i = 0; i < p.length / 3; i += 3) flip ? this.I.push(base + i + 1, base + i, base + i + 2) : this.I.push(base + i, base + i + 1, base + i + 2);
    return this;
  }
  /* box: centred on x and z, resting on y */
  box(x, y, z, w, h, d, col, ry = 0, rx = 0, rz = 0) { return this.add(GEO.box, col, x, y + h / 2, z, w, h, d, rx, ry, rz); }
  cyl(x, y, z, r, h, col, seg = 10, top = 1, rx = 0, rz = 0) { return this.add(GEO.cyl(seg, top), col, x, y + h / 2, z, r, h, r, rx, 0, rz); }
  ball(x, y, z, rx, ry, rz, col, d = 1) { return this.add(GEO.ball(d), col, x, y, z, rx, ry, rz); }
  gable(x, y, z, w, h, d, col, ry = 0) { return this.add(GEO.gable, col, x, y, z, w, h, d, 0, ry, 0); }
  /* bar between two points */
  bar(ax, ay, az, bx, by, bz, r, col, seg = 6) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / l, dy / l, dz / l));
    const e = new THREE.Euler().setFromQuaternion(q);
    return this.add(GEO.cyl(seg), col, (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, r, l, r, e.x, e.y, e.z);
  }
  /* raw strip vertex access, used by roads */
  vert(x, y, z, nx, ny, nz, rgb) { this.P.push(x, y, z); this.N.push(nx, ny, nz); this.C.push(rgb[0], rgb[1], rgb[2]); return this.P.length / 3 - 1; }
  tri(a, b, c) { this.I.push(a, b, c); }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    g.setIndex(this.P.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.I, 1) : new THREE.Uint16BufferAttribute(this.I, 1));
    return g;
  }
  mesh(mat = MAT.vc, cast = true, receive = true) {
    const m = new THREE.Mesh(this.geometry(), mat);
    m.castShadow = cast; m.receiveShadow = receive;
    return m;
  }
}

/* ---------- painted signs: one shared atlas ---------- */
const Signs = {
  size: 2048, tall: 2560, x: 4, y: 4, row: 0,
  init() {
    this.cv = document.createElement('canvas');
    this.cv.width = this.size; this.cv.height = this.tall;
    this.g = this.cv.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.anisotropy = 4;
    this.mat = toon({ map: this.tex, side: THREE.DoubleSide, transparent: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    this.cut = toon({ map: this.tex, side: THREE.DoubleSide, alphaTest: .4 });
    this.plain = new THREE.MeshBasicMaterial({ map: this.tex, color: 0xefe9da, side: THREE.DoubleSide, alphaTest: .4, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  },
  /* reserve w×h pixels, let draw() paint them, return the uv rectangle */
  art(w, h, draw) {
    if (this.x + w + 4 > this.size) { this.x = 4; this.y += this.row + 6; this.row = 0; }
    const x = this.x, y = this.y, g = this.g;
    g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip();
    draw(g, w, h); g.restore();
    this.x += w + 6; this.row = Math.max(this.row, h);
    this.tex.needsUpdate = true;
    const S = this.size, T = this.tall, e = .75;
    return { u0: (x + e) / S, v0: 1 - (y + h - e) / T, u1: (x + w - e) / S, v1: 1 - (y + e) / T, r: w / h };
  },
  text(str, o = {}) {
    const w = o.w || 512, h = o.h || 72;
    return this.art(w, h, g => {
      if (o.bg !== null) { g.fillStyle = css(o.bg ?? PAL.ink); g.fillRect(0, 0, w, h); }
      if (o.line) { g.strokeStyle = css(o.line); g.lineWidth = Math.max(3, h * .05); g.strokeRect(h * .09, h * .09, w - h * .18, h - h * .18); }
      const lines = str.split('\n'), lh = h * (o.fit || .62) / lines.length;
      g.fillStyle = css(o.fg ?? PAL.butter); g.textAlign = 'center'; g.textBaseline = 'middle';
      lines.forEach((t, i) => {
        let s = lh * (lines.length > 1 ? .92 : 1);
        g.font = `${o.wt || 700} ${s}px ${o.font || 'Jost'}, Futura, "Trebuchet MS", sans-serif`;
        const mw = w - h * .3, tw = g.measureText(t).width;
        if (tw > mw) { s *= mw / tw; g.font = `${o.wt || 700} ${s}px ${o.font || 'Jost'}, Futura, "Trebuchet MS", sans-serif`; }
        g.fillText(t, w / 2, h / 2 + (i - (lines.length - 1) / 2) * lh * 1.12 + s * .05);
      });
    });
  }
};
class SignBatch {
  constructor() { this.P = []; this.N = []; this.U = []; this.I = []; }
  /* quad of w×h metres, centred at x,y,z, facing ry (0 = +z) */
  add(r, x, y, z, w, h, ry = 0, frame = null) {
    const b = this.P.length / 3, c = Math.cos(ry), s = Math.sin(ry), v = new THREE.Vector3();
    [[-.5, -.5, r.u0, r.v0], [.5, -.5, r.u1, r.v0], [.5, .5, r.u1, r.v1], [-.5, .5, r.u0, r.v1]].forEach(q => {
      v.set(x + q[0] * w * c, y + q[1] * h, z - q[0] * w * s);
      if (frame) v.applyMatrix4(frame);
      this.P.push(v.x, v.y, v.z);
      const n = new THREE.Vector3(s, 0, c);
      if (frame) n.transformDirection(frame);
      this.N.push(n.x, n.y, n.z);
      this.U.push(q[2], q[3]);
    });
    this.I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  mesh(mat = Signs.mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2));
    g.setIndex(this.I);
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    return m;
  }
}

/* ---------- Puffs: opaque blobs for dust, smoke and steam ---------- */
const puffMat = () => new THREE.ShaderMaterial({
  fog: true, uniforms: Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog), { tint: LAMPS.tint }),
  vertexShader: `attribute vec2 k; varying vec2 u; varying vec3 c; varying vec2 q;
#include <fog_pars_vertex>
void main(){ u = position.xy; c = instanceColor; q = k; vec4 mvPosition = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.); mvPosition.xy += position.xy * instanceMatrix[0][0]; gl_Position = projectionMatrix * mvPosition; vec4 w = projectionMatrix * vec4(mvPosition.xy, min(-.6, mvPosition.z + instanceMatrix[0][0] * 2.4), 1.); gl_Position.z = w.z / w.w * gl_Position.w; /* drawn a little nearer, so the road does not slice them */
#include <fog_vertex>
}`,
  /* seven lumps run together; as q.x climbs to 1 only their hearts are left */
  fragmentShader: `varying vec2 u; varying vec3 c; varying vec2 q; uniform vec3 tint;
#include <fog_pars_fragment>
float F(vec2 p){ float f = .15 / (dot(p, p) + .001); for (int i = 0; i < 6; i++) { float n = float(i), a = q.y * 6.28 + n * 1.05 + sin(q.y * 40. + n * 2.1) * .4, d = .42 + .13 * sin(q.y * 71. + n * 3.7), r = .23 + .06 * sin(q.y * 93. + n * 1.7); vec2 w = p - vec2(cos(a) * d * 1.15, sin(a) * d * .8); f += r * r / (dot(w, w) + .001); } return f; }
void main(){ float t = mix(1.55, 9., q.x * q.x); if (F(u) < t) discard; float s = F(u - vec2(.12, .2)); vec3 a = s < t * 1.05 && q.x < .4 ? c * vec3(.87, .84, .8) : F(u + vec2(.1, .17)) < t * 1.05 ? min(c * 1.07, vec3(1.)) : c; gl_FragColor = vec4(a * tint, 1.);
#include <fog_fragment>
}`
});
class Puffs {
  constructor(n, color) {
    this.n = n; this.i = 0; this.a = []; const g = new THREE.PlaneGeometry(2, 2); this.k = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); g.setAttribute('k', this.k);
    this.mesh = new THREE.InstancedMesh(g, puffMat(), n); this.mesh.frustumCulled = false; this.mesh.castShadow = false;
    const z = new THREE.Matrix4().makeScale(0, 0, 0), c = new THREE.Color(color);
    for (let i = 0; i < n; i++) { this.mesh.setMatrixAt(i, z); this.mesh.setColorAt(i, c); this.k.array[i * 2 + 1] = Math.random(); this.a.push({ t: 1, life: 0 }); }
    this.c = new THREE.Color();
  }
  emit(x, y, z, vx, vy, vz, r, life, color) {
    const p = this.a[this.i];
    p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.r = r; p.life = life; p.t = 0;
    if (color !== undefined) { this.mesh.setColorAt(this.i, this.c.setHex(color)); this.mesh.instanceColor.needsUpdate = true; }
    this.i = (this.i + 1) % this.n;
  }
  step(dt, cam = null) {
    const e = cam && cam.position; let live = false;
    for (let i = 0; i < this.n; i++) {
      const p = this.a[i];
      if (p.life <= 0) continue; live = true;
      p.t += dt / p.life;
      if (p.t >= 1) { p.life = 0; _m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, _m); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const k = 1 - Math.exp(-1.6 * dt); p.vx -= p.vx * k; p.vz -= p.vz * k; p.vy -= p.vy * k * .6;
      const s = p.r * (.7 + .95 * Math.sqrt(p.t)); let w = clamp((p.t - .22) / .78, 0, 1);
      if (e) w = Math.max(w, 1 - smooth(3, 8.5, Math.hypot(p.x - e.x, p.y - e.y, p.z - e.z))); /* never blind the driver */
      this.k.array[i * 2] = w; _m.makeScale(s, s, s).setPosition(p.x, p.y, p.z); this.mesh.setMatrixAt(i, _m);
    }
    if (live) { this.mesh.instanceMatrix.needsUpdate = true; this.k.needsUpdate = true; }
  }
  clear() { this.a.forEach((p, i) => { p.life = 0; _m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, _m); }); this.mesh.instanceMatrix.needsUpdate = true; }
}
