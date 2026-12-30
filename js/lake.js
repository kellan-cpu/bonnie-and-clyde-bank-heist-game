'use strict';
/* Water. The waves on the lake are the ones a wind of eight metres a second would raise over eight kilometres of open water: their
   heights come from the JONSWAP spectrum, which oceanographers measured in the North Sea, and an inverse Fourier transform turns the
   4,096 separate waves into one moving surface many times a second. The creek uses the same water, smaller and quieter. */

const LAKE_Y = -6, ISLE = { x: 700, z: -632, r: 42, y: -2.6 }; /* the landing at the end of the causeway */

const Waves = {
  N: 64, L: 58, WIND: 8, FETCH: 8000, HIGH: .46, CHOP: 1.15, /* points and metres to a side, wind, the open water behind it, height of the bigger waves, how sharp the crests are */
  init() {
    const n = this.N, M = n * n, r = rng(1811), G = 9.81, dk = TAU / this.L, wp = 22 * Math.cbrt(G * G / (this.WIND * this.FETCH)), gauss = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(TAU * r());
    const f = k => new Float32Array(M * (k || 1)); Object.assign(this, { h0: f(4), w: f(), kx: f(), kz: f(), ik: f(), A: [0, 1, 2].map(() => f(2)), foam: f(), T: f(2) });
    const amp = (kx, kz) => { const k = Math.hypot(kx, kz); if (k < 1e-6) return 0; const w = Math.sqrt(G * k), s = w < wp ? .07 : .09, S = Math.pow(w, -5) * Math.exp(-1.25 * Math.pow(wp / w, 4)) * Math.pow(3.3, Math.exp(-Math.pow((w - wp) / (s * wp), 2) / 2)), c = (kx * .87 + kz * -.49) / k; return Math.sqrt(S * G / (2 * w * k) * (c > 0 ? Math.pow(c, 2.6) : .03 * c * c)) * Math.exp(-Math.pow(k * .22, 2)); };
    let v = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const p = j * n + i, x = (i < n / 2 ? i : i - n) * dk, z = (j < n / 2 ? j : j - n) * dk, a = i === n / 2 || j === n / 2 ? 0 : amp(x, z), k = Math.hypot(x, z); this.kx[p] = x; this.kz[p] = z; this.ik[p] = k > 0 ? 1 / k : 0; this.w[p] = Math.sqrt(G * k); this.h0[p * 4] = gauss() * a; this.h0[p * 4 + 1] = gauss() * a; v += 2 * (this.h0[p * 4] ** 2 + this.h0[p * 4 + 1] ** 2); }
    const s = this.HIGH / 4 / Math.sqrt(v); for (let i = 0; i < M * 4; i++) this.h0[i] *= s;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const p = (j * n + i) * 4, q = ((n - j) % n * n + (n - i) % n) * 4; this.h0[p + 2] = this.h0[q]; this.h0[p + 3] = -this.h0[q + 1]; }
    this.rev = new Uint8Array(n); for (let i = 0; i < n; i++) { let b = 0; for (let k = 1, q = n >> 1; k < n; k <<= 1, q >>= 1) if (i & k) b |= q; this.rev[i] = b; } this.tw = new Float32Array(n); for (let i = 0; i < n / 2; i++) { this.tw[i * 2] = Math.cos(TAU * i / n); this.tw[i * 2 + 1] = Math.sin(TAU * i / n); }
    const tex = mips => { const t = new THREE.DataTexture(new Uint16Array(M * 4), n, n, THREE.RGBAFormat, THREE.HalfFloatType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = mips; return t; };
    this.sets = [0, 1].map(() => ({ d: tex(false), s: tex(Blit.half) })); this.now = 1; this.c = f(); this.s = f(); this.dc = this.w.map(w => Math.cos(w * this.STEP)); this.ds = this.w.map(w => Math.sin(w * this.STEP)); this.at(40); this.run(this.sets[0]); this.on(); this.run(this.sets[1]);
  },
  STEP: 1 / 24,
  /* the turn of every wave: worked out once, then moved on a step at a time */
  at(t) { this.t = t; this.turns = 0; for (let p = 0; p < this.w.length; p++) { this.c[p] = Math.cos(this.w[p] * t); this.s[p] = Math.sin(this.w[p] * t); } },
  on() { if (++this.turns > 2000) return this.at(this.t + this.STEP); this.t += this.STEP; const { c, s, dc, ds } = this; for (let p = 0; p < c.length; p++) { const a = c[p]; c[p] = a * dc[p] - s[p] * ds[p]; s[p] = a * ds[p] + s[p] * dc[p]; } },
  /* rows, then columns; each pass is the usual butterfly */
  fft(a) {
    const n = this.N, rev = this.rev, tw = this.tw;
    for (let pass = 0; pass < 2; pass++) { const st = pass ? n : 1, ln = pass ? 1 : n;
      for (let q = 0; q < n; q++) { const o = q * ln;
        for (let i = 0; i < n; i++) { const j = rev[i]; if (j > i) { const x = (o + i * st) * 2, y = (o + j * st) * 2; let t = a[x]; a[x] = a[y]; a[y] = t; t = a[x + 1]; a[x + 1] = a[y + 1]; a[y + 1] = t; } }
        for (let m = 1; m < n; m <<= 1) { const e = n / (m * 2) | 0; for (let i = 0; i < n; i += m * 2) for (let k = 0; k < m; k++) { const c = tw[k * e * 2], s = tw[k * e * 2 + 1], x = (o + (i + k) * st) * 2, y = (o + (i + k + m) * st) * 2, u = a[y] * c - a[y + 1] * s, v = a[y] * s + a[y + 1] * c; a[y] = a[x] - u; a[y + 1] = a[x + 1] - v; a[x] += u; a[x + 1] += v; } }
      } }
  },
  /* the surface at this moment: height, sideways push, slopes and foam, two real fields in each transform */
  run(set) {
    const n = this.N, M = n * n, [A, B, C] = this.A, h0 = this.h0;
    for (let p = 0; p < M; p++) {
      const c = this.c[p], s = this.s[p], q = p * 4, a = h0[q], b = h0[q + 1], d = h0[q + 2], e = h0[q + 3], x = a * c - b * s + d * c + e * s, y = a * s + b * c - d * s + e * c, kx = this.kx[p], kz = this.kz[p], ux = kx * this.ik[p], uz = kz * this.ik[p], i = p * 2;
      /* A = height + i times push east; B = push south + i times slope east; C = slope south */
      A[i] = x + ux * x; A[i + 1] = y + ux * y; B[i] = uz * y - kx * x; B[i + 1] = -uz * x - kx * y; C[i] = -kz * y; C[i + 1] = kz * x;
    }
    this.fft(A); this.fft(B); this.fft(C); const D = set.d.image.data, S = set.s.image.data, H = THREE.DataUtils.toHalfFloat, L = this.CHOP, w = n / this.L / 2, m = n - 1;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const p = j * n + i, q = p * 2, o = p * 4, e = (j * n + (i + 1 & m)) * 2, f = (j * n + (i - 1 & m)) * 2, g = ((j + 1 & m) * n + i) * 2, h = ((j - 1 & m) * n + i) * 2;
      const xx = (A[e + 1] - A[f + 1]) * w * L, zz = (B[g] - B[h]) * w * L, xz = (A[g + 1] - A[h + 1]) * w * L, J = (1 + xx) * (1 + zz) - xz * xz, k = this.foam[p] = Math.max(this.foam[p] * .965, clamp((.62 - J) * 2.6, 0, 1));
      D[o] = H(A[q + 1] * L); D[o + 1] = H(A[q]); D[o + 2] = H(B[q] * L); D[o + 3] = H(k); S[o] = H(B[q + 1] / Math.max(.4, 1 + xx)); S[o + 1] = H(C[q] / Math.max(.4, 1 + zz)); S[o + 2] = H(k); S[o + 3] = H(A[q]);
    }
    set.d.needsUpdate = set.s.needsUpdate = true;
  }
};

const Water = {
  U: { uWave0: { value: null }, uWave1: { value: null }, uSlope0: { value: null }, uSlope1: { value: null }, uWaveK: { value: new THREE.Vector4(0, 1, 0, 0) } },
  /* the slope of the water at a place, seen from so far away. The reflections ask the same question, so they bend the same way */
  LIB: `uniform sampler2D uSlope0, uSlope1; uniform vec4 uWaveK;
    vec4 slopes(vec2 q, float l) { return mix(textureLod(uSlope0, q, l), textureLod(uSlope1, q, l), uWaveK.x); }
    vec2 slopeAt(vec3 w, float d) {
      if (w.y > -3.2) return vec2(0.); float px = d * .0017 / sqrt(clamp((cameraPosition.y - w.y) / d, .012, 1.)); vec2 p = w.xz; /* seen flat, one dot of the picture covers a long strip of water */
      if (w.z > 0.) { p *= 7.; px *= 7.; vec2 a = slopes(p / 58., log2(max(1., px / .9))).xy, b = slopes(vec2(p.y, -p.x) / 23. + .3, log2(max(1., px / .36))).yx; return (a + b * .6) * .3; }
      vec2 q = vec2(p.x * .8 - p.y * .6, p.x * .6 + p.y * .8), a = slopes(p / 58., log2(max(1., px / .9))).xy, b = slopes(q / 17.3 + .37, log2(max(1., px / .27))).xy, c = slopes(p.yx / 5.1 + .11, log2(max(1., px / .08))).yx;
      return a + vec2(b.x * .8 + b.y * .6, b.y * .8 - b.x * .6) * .5 + c * .3;
    }`,
  init() { Waves.init(); this.show(1); },
  paint() {
    const U = this.U; this.mat = new THREE.ShaderMaterial({ uniforms: Object.assign(airUniforms(U), lampUniforms()),
      vertexShader: `attribute vec2 k; uniform sampler2D uWave0, uWave1; uniform vec4 uWaveK; varying vec3 w; varying vec3 s; void main() { vec3 p = position; vec4 d = mix(textureLod(uWave0, p.xz / 58., 0.), textureLod(uWave1, p.xz / 58., 0.), uWaveK.x) * k.y; s = vec3(k.x + d.y, d.y, k.y); p += d.xyz; w = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader: `varying vec3 w; varying vec3 s; ${AIRLIB} ${LAMPLIB} ${this.LIB}
        void main() {
          vec3 e = cameraPosition - w; float d = length(e); e /= d; bool creek = w.z > 0.; vec2 g = slopeAt(w, d); vec3 n = normalize(vec3(-g.x, 1., -g.y)); float c = clamp(dot(e, n), 0., 1.), F = wetF(c);
          float lod = creek ? 0. : clamp(log2(max(1., d * .0017 / sqrt(clamp(e.y, .012, 1.)) / .9)) / 4., 0., 1.); F = mix(F, wetF(c + .17), lod); vec3 r = reflect(-e, n); r.y = max(r.y, .003) + .2 * lod; r = normalize(r); /* far off, the sides of the waves that face you are most of what you see: they mirror the sky higher up, and less of it */
          /* what comes back up out of it: green over the sand, dark where it is deep, and light through the crests */
          vec3 sky = uAmb + uSun * max(uAt.y, .06) * .5, bed = creek ? vec3(.16, .125, .07) : vec3(.22, .19, .12), deep = creek ? vec3(.022, .035, .024) : vec3(.009, .052, .06), t = exp(-max(s.x, 0.) * vec3(1.1, .5, .62));
          vec3 body = mix(deep, bed, t) * sky + vec3(.02, .1, .085) * uSun * smoothstep(-.05, .5, s.y) * s.z * (.25 + .75 * pow(max(0., dot(-e, uAt)), 3.));
          vec3 col = body * (1. - F) + envAt(r, .04 + lod * .1) * F;
          /* the sun on the water: thousands of small mirrors near by, one long path far away */
          vec3 h = normalize(e + uAt); float a = mix(.045, .2, lod); a *= a; float nh = max(dot(n, h), 0.), q = nh * nh * (a * a - 1.) + 1., spec = a * a / (3.14159 * q * q) * (.02 + .98 * pow(1. - max(dot(h, e), 0.), 5.)) * .25 / max(.12, dot(n, e)); col += uSun * min(spec, mix(40., 3., lod)) * smoothstep(0., .04, uAt.y);
          if (uGlow > 0.) col += lampsOn(w, vec3(0., 1., 0.)) * uGlow * .08;
          /* foam: where crests fold over, and along the edge */
          float f = creek ? 0. : slopes(w.xz / 58., 0.).z * s.z, lace = vn2(w.xz * 2.3 + g * 2.) * .6 + vn2(w.xz * 7.1 - g * 3.) * .4, edge = smoothstep(creek ? .22 : .6, .0, s.x - .12 * sin(uTime * .9 + vn2(w.xz * .12) * 9.)); f = max(f * smoothstep(.3, .7, lace), edge * smoothstep(.42, .62, lace + edge * .22)) * (1. - lod); col = mix(col, vec3(.72, .74, .7) * (uAmb + uSun * max(uAt.y, .05) * .8), f * .8);
          gl_FragColor = vec4(develop(airOn(col, w)), mix(f * .8, 1., uOut));
        }` });
  },
  /* which two moments are on show, and how far between them */
  show(k) { const a = Waves.sets[1 - Waves.now], b = Waves.sets[Waves.now], U = this.U; U.uWave0.value = a.d; U.uWave1.value = b.d; U.uSlope0.value = a.s; U.uSlope1.value = b.s; U.uWaveK.value.x = k; },
  seen: 0, k: 1,
  step(dt) { if (this.seen <= 0) return; this.seen--; this.k += dt / Waves.STEP; if (this.k >= 1) { this.k = Math.min(this.k - 1, 1); Waves.on(); Waves.now = 1 - Waves.now; Waves.run(Waves.sets[Waves.now]); } this.show(this.k); },
  add(scene, P, K, I) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(K, 2)); g.setIndex(I); const m = new THREE.Mesh(g, this.mat); m.onBeforeRender = () => { this.seen = 8; }; g.computeBoundingSphere(); g.boundingSphere.radius += 3; scene.add(m); return m;
  },
  creek(scene) {
    const c = World.creek, P = [], K = [], I = [], across = [-8, -6, -4, -2, 0, 2, 4, 6, 8], n = Math.floor(c.len / 5), g = {}; for (let i = 0; i <= n; i++) { const q = c.at(i * c.len / n); across.forEach(o => { const x = q.x + q.dz * o, z = q.z - q.dx * o; P.push(x, CREEK_Y, z); K.push(CREEK_Y - World.land(x, z), 0); }); if (i) for (let j = 0; j < 8; j++) { const a = (i - 1) * 9 + j, b = a + 9; I.push(a, b, a + 1, a + 1, b, b + 1); } }
    this.add(scene, P, K, I);
  },
  /* squares of water, small beside the causeway, where they really rise and fall, and large farther out */
  lake(scene) {
    const P = [], K = [], I = [], S = World.byId.sect, ids = new Map(), out = (x, z) => Math.max(0, Math.min(z < -230 ? S.near(x, z).d - 4 : 1e3, Math.hypot(x - ISLE.x, z - ISLE.z) - ISLE.r + 8));
    const v = (x, z) => { const k = x + ',' + z; let i = ids.get(k); if (i === undefined) { i = P.length / 3; ids.set(k, i); const deep = LAKE_Y - World.ground(x, z).y; P.push(x, LAKE_Y, z); K.push(deep, smooth(74, 50, out(x, z)) * clamp(deep / 1.4, 0, 1)); } return i; };
    const cell = (x, z, s) => {
      if (World.lakeD(x + s / 2, z + s / 2, true) < -s * .75 - 20) return; const d = out(x + s / 2, z + s / 2) - s * .7;
      if (s > 64 || (s > 2 && d < (s > 32 ? 420 : s > 16 ? 260 : s > 8 ? 170 : s > 4 ? 110 : 78))) { const h = s / 2; cell(x, z, h); cell(x + h, z, h); cell(x, z + h, h); cell(x + h, z + h, h); return; }
      const a = v(x, z), b = v(x + s, z), c = v(x, z + s), e = v(x + s, z + s); if (Math.max(K[a * 2], K[b * 2], K[c * 2], K[e * 2]) < -.7) return; I.push(a, c, b, b, c, e);
    };
    for (let x = -768; x < 1408; x += 128) for (let z = -1664; z < -128; z += 128) cell(x, z, 128); this.mesh = this.add(scene, P, K, I);
  }
};
