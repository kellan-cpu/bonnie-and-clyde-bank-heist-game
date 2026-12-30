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

/* ---------- the palette, and what its colours are made of ---------- */
/* Every colour can carry two notes above its 24 bits: a kind of lamp, if it shines after dark, and a stuff, which tells the paint
   (paint.js) how rough it is, how much metal is in it and how it is laid. Both travel in the vertex colours and are taken off again in the shader. */
const STUFFS = ['matte', 'brick', 'boards', 'shingle', 'stone', 'wood', 'cloth', 'skin', 'rubber', 'paint', 'chrome', 'iron', 'glass', 'brass', 'earth', 'polish'];
const made = (stuff, h) => h & 0x7ffffff | STUFFS.indexOf(stuff) << 27;
const PAL = {
  ink: 0x17302f, bone: 0xf6f0dc, butter: made('brass', 0xf4d98b), straw: 0xdcb65a, ochre: 0xc08a3e,
  barn: 0xb4371f, brick: made('brick', 0xa4492f), brickDk: made('brick', 0x823522), brickTan: made('brick', 0xc58a5a), stone: made('stone', 0xe6d8b4),
  grass: made('earth', 0x8aa24f), moss: made('earth', 0x5f7f45), tree: 0x4f7a45, treeDk: 0x2f5a42, soil: made('earth', 0x7d5238),
  road: 0xe2cb97, slab: made('stone', 0xcfc7ad), walk: made('stone', 0xd9d0b8), glass: made('glass', 0x2f5257), glassHi: 0x9fc4b8,
  iron: made('iron', 0x2a3334), steel: made('iron', 0x8f9a98), chrome: made('chrome', 0xdfe5df), rubber: made('rubber', 0x23282a),
  maroon: 0x7c1f25, cream: 0xf1e2b6, skin: made('skin', 0xe9b48c), skinLt: made('skin', 0xf3c8a4), white: 0xf7f3e6
};
/* plain colours that always stand for the same thing, so that nobody has to say so each time: bare wood, straw, earth and lawns, concrete */
const RAW = new Map(); { const r = (stuff, ...l) => l.forEach(h => RAW.set(h, STUFFS.indexOf(stuff)));
  r('wood', 0x6a4c2e, 0x6a4c34, 0x8a6a44, 0x5c4630, 0x4a2a1c, 0x6a3f26, 0x9a6a3a, 0xa07c4e, 0x7a6248, 0x6a5238, 0x7a4a26, 0xb98a44, 0xc98a52, 0xc09a66, 0xa89a80, 0x8d8272, 0x3a2a22, 0xb59a6c, 0x9d8f70, 0x83522f, 0xb08a5a, 0x7a5434);
  r('earth', 0xe2bd68, 0xd2a850, 0xd0a34c, 0xc9a45c, 0xb9a468, 0x93a654, 0x7f9a4a, 0x8fa853, 0xbfa77a, 0xc6ab7c, 0xb39c6e, 0xe8c878, 0xd8b058, 0xcfa24a); r('stone', 0xb8a98a, 0xe2d8c0, 0xd8c8a4, 0xcdc4a9, 0xd3cbb2, 0xc8bea0, 0xb4ab92, 0xb8ad94, 0xcfc4a4); r('iron', 0x59636a, 0xaeb4ac, 0x4d5a50, 0x8f9a98, 0x2f4a46, 0x7a8684);
  r('shingle', 0x6a5a50, 0x5a5048, 0x4f6a5a, 0x7a4a34, 0x8a3526, 0x9a5a3e); }

/* 1 a window, 2 a lamp, 3 a red lamp, 4 and 6 theater bulbs taking turns, 5 a dimmer window, 7 stained glass */
const lit = (kind, h) => h | kind << 24;
const rgbOf = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
/* the same with its two notes on top, for a vertex colour */
const hexRGB = h => [(h >> 16 & 255) / 255 + (h >> 24 & 7) * 2, (h >> 8 & 255) / 255 + (h >> 27 & 15 || RAW.get(h & 0xffffff) || 0) * 2, (h & 255) / 255];
const css = h => '#' + (h & 0xffffff).toString(16).padStart(6, '0');
/* the mixture is made of whatever the first colour was */
const mixHex = (a, b, t) => { const m = k => Math.round(lerp(a >> k & 255, b >> k & 255, t)) << k; return a & 0x78000000 | m(16) | m(8) | m(0); };
const shade = (h, k) => (k < 0 ? mixHex(h, PAL.ink, -k) : mixHex(h, 0xfff6d8, k));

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
/* a thing that stands there once is drawn as a herd of one, so that it can share its shader with the things there are many of */
const _one = new THREE.InstancedBufferAttribute(new Float32Array(new THREE.Matrix4().elements), 16), lone = (g, m = MAT.vc) => { const q = new THREE.Mesh(g, m); return m.tint && !m.look ? Object.assign(q, { isInstancedMesh: true, instanceMatrix: _one, instanceColor: null, count: 1 }) : q; };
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
      const f = fn && col(a, b, c, u, v, w), q = fn ? (typeof f === 'number' ? hexRGB(f) : f) : c0;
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
    const m = lone(this.geometry(), mat);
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
    this.tex.anisotropy = 4; this.tex.encoding = THREE.sRGBEncoding;
    this.mat = this.paper({ map: this.tex, alphaTest: .02, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    this.cut = this.paper({ map: this.tex, alphaTest: .4 });
    this.plain = plain({ map: this.tex, color: 0xefe9da, side: THREE.DoubleSide, alphaTest: .4, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  },
  /* anything with letters on it. neon: they shine after dark */
  paper: (o, neon = 0) => pbr(Object.assign({ side: THREE.DoubleSide, look: { key: 'sign', dry: true, uniforms: { uNeon: { value: neon } }, common: 'uniform float uNeon;', color: 'if (uNeon > .5) rough = .45; else if (uFine > .5) diffuseColor.rgb *= .93 + .14 * vn2(vO.xz * 1.3 + vO.y);',
    lit: 'if (uGlow * uNeon > 0.) { float l = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)); reflectedLight.indirectDiffuse += diffuseColor.rgb * smoothstep(.1, .6, l) * uGlow * 2.6; }' } }, o)),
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

/* ---------- Puffs: dust, smoke and steam. Each is a ball of vapor, and the shader walks through it from front to back ---------- */
const puffMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  uniforms: Object.assign(airUniforms(), lampUniforms(), { uSoft: { value: 0 }, tMix: { value: null }, uSize: { value: new THREE.Vector2(1, 1) }, uVol: Noise.tex }),
  vertexShader: `attribute vec2 k; varying vec3 vP, vC, vA; varying vec4 vI; varying float vR;
    void main() { float r = instanceMatrix[0][0]; vec4 w = modelMatrix * vec4(instanceMatrix[3].xyz, 1.), c = viewMatrix * w; vP = c.xyz + vec3(position.xy * r * 1.12, 0.) ; vP.z += min(r * .6, max(0., -c.z - .8)); vC = c.xyz; vR = r; vA = pow(instanceColor, vec3(2.2)); vI = vec4(w.xyz, k.y * 9.); vI.w += floor(k.x * 100.) * 10.; gl_Position = r <= 0. ? vec4(2., 2., 2., 1.) : projectionMatrix * vec4(vP, 1.); }`,
  fragmentShader: `precision highp sampler3D; varying vec3 vP, vC, vA; varying vec4 vI; varying float vR; uniform float uSoft; uniform sampler2D tMix; uniform vec2 uSize; uniform sampler3D uVol; ${AIRLIB} ${LAMPLIB}
    void main() {
      float age = floor(vI.w * .1) * .01, seed = mod(vI.w, 10.); vec3 v = normalize(vP); float b = dot(v, vC), q = b * b - dot(vC, vC) + vR * vR; if (q <= 0.) discard; q = sqrt(q); float t0 = max(b - q, .3), t1 = b + q;
      if (uSoft > .5) t1 = min(t1, textureLod(tMix, gl_FragCoord.xy / uSize, 0.).a / -v.z); if (t1 <= t0) discard;
      float dt = (t1 - t0) / 5., T = 1., S = 0.; vec3 sun = (viewMatrix * vec4(uAt, 0.)).xyz; float j = h21(gl_FragCoord.xy + fract(uTime) * 61.);
      for (float i = 0.; i < 5.; i++) {
        vec3 p = v * (t0 + dt * (i + j)) - vC; float r = length(p) / vR; if (r > 1.) continue; vec3 w = (vec4(p, 0.) * viewMatrix).xyz;
        vec4 n = textureLod(uVol, w * (.16 / max(vR, .7) + .05) + seed * vec3(.37, .71, .13) + vec3(0., -uTime * .02, 0.), 0.); float d = smoothstep(.2 + age * .45, .95 + age * .4, (1. - r * r) * (.15 + n.r * 1.25));
        if (d > .002) { float e = 1. - exp(-d * dt * 3.4 / vR); S += T * e * (.35 + .65 * smoothstep(-.7, .9, dot(p / vR, sun) + (n.b - .5))); T *= 1. - e; }
      }
      float a = (1. - T) * .82 * smoothstep(1.5, 8., -vC.z) * (1. - age * age); if (a < .004) discard; S /= max(1. - T, .001);
      vec3 li = uSun * S * .5 + uAmb * .72; if (uGlow > 0.) li += lampsOn(vI.xyz, vec3(0., 1., 0.)) * uGlow * .8; vec3 c = vA * li; c = airOn(c, vI.xyz); gl_FragColor = vec4(develop(c) * a, a);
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
  step(dt) {
    let live = false;
    for (let i = 0; i < this.n; i++) {
      const p = this.a[i];
      if (p.life <= 0) continue; live = true;
      p.t += dt / p.life;
      if (p.t >= 1) { p.life = 0; _m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, _m); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const k = 1 - Math.exp(-1.6 * dt); p.vx -= p.vx * k; p.vz -= p.vz * k; p.vy -= p.vy * k * .6;
      const s = p.r * (.8 + 1.25 * Math.sqrt(p.t)), w = clamp((p.t - .1) / .9, 0, .99);
      this.k.array[i * 2] = w; _m.makeScale(s, s, s).setPosition(p.x, p.y, p.z); this.mesh.setMatrixAt(i, _m);
    }
    if (live) { this.mesh.instanceMatrix.needsUpdate = true; this.k.needsUpdate = true; }
  }
  clear() { this.a.forEach((p, i) => { p.life = 0; _m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, _m); }); this.mesh.instanceMatrix.needsUpdate = true; }
}
