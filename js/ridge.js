'use strict';
/* The far country: ridged fractal hills. Each octave of noise is folded at zero, which turns its soft waves into sharp crests, then
   squared, and the next, finer octave is allowed to speak only where the last one was high. So the crests are rough and the valleys
   smooth, as if water had cut them. They start beyond the last field and stand higher the farther out they are. */
const Ridge = {
  init() { const r = rng(1868), p = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } this.p = new Uint8Array(512); for (let i = 0; i < 512; i++) this.p[i] = p[i & 255]; this.g = Array.from({ length: 16 }, (_, i) => [Math.cos(i / 16 * TAU), Math.sin(i / 16 * TAU)]); },
  noise(x, y) {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = i & 255, b = j & 255, P = this.p, G = this.g, f = t => t * t * t * (t * (t * 6 - 15) + 10), d = (m, n) => { const q = G[P[P[a + m] + b + n] & 15]; return q[0] * (u - m) + q[1] * (v - n); };
    const s = f(u), t = f(v); return 1.42 * lerp(lerp(d(0, 0), d(1, 0), s), lerp(d(0, 1), d(1, 1), s), t);
  },
  fractal(x, z, octaves = 8) {
    const a = x + 460 * this.noise(x * .00029 + 5.3, z * .00029), b = z + 460 * this.noise(x * .00029, z * .00029 + 9.7); let f = 1 / 2100, k = 1, w = 1, s = 0;
    for (let o = 0; o < octaves; o++) { let n = 1 - Math.abs(this.noise(a * f + o * 17.31, b * f - o * 9.17)); n *= n * w; s += n * k; w = clamp(n * 2, 0, 1); f *= 2.03; k *= .5; } return s;
  },
  /* how much of a hill there is here: none where anybody drives */
  rise(x, z) { const d = Math.hypot(Math.max(-900 - x, x - 2500, 0), Math.max(-1640 - z, z - 2350, 0)); return d <= 60 ? 0 : smooth(60, 2300, d); },
  high(x, z, o) { const e = this.rise(x, z); return e ? e * (14 + 470 * Math.pow(Math.max(0, this.fractal(x, z, o) - .42) / 1.1, 1.55)) : 0; },
  build(scene) {
    this.init(); const X = 800, Z = 350, NA = 384, RR = [], P = [], N = [], H = []; for (let r = 900; r < 9300; r += r < 2600 ? 58 : r * .056) RR.push(r); const nr = RR.length, tile = new Set(World.tiles), on = (x, z) => tile.has(Math.floor(x / 100) * 1e4 + Math.floor(z / 100));
    const y = new Float32Array((NA + 1) * nr), inside = new Uint8Array((NA + 1) * nr);
    for (let j = 0; j < nr; j++) for (let i = 0; i <= NA; i++) { const a = i / NA * TAU, x = X + Math.cos(a) * RR[j], z = Z + Math.sin(a) * RR[j], h = this.high(x, z), q = j * (NA + 1) + i; inside[q] = on(x, z) ? 1 : 0; y[q] = World.land(x, z) + h - (inside[q] ? 7 : 0); P.push(x, y[q], z); H.push(h); }
    for (let j = 0; j < nr; j++) for (let i = 0; i <= NA; i++) {
      const q = j * (NA + 1) + i, a = i / NA * TAU, c = Math.cos(a), s = Math.sin(a), l = j * (NA + 1) + (i + 1) % NA, k = j * (NA + 1) + (i + NA - 1) % NA, o = Math.min(nr - 1, j + 1), m = Math.max(0, j - 1), dr = (y[o * (NA + 1) + i] - y[m * (NA + 1) + i]) / (RR[o] - RR[m]), dt = (y[l] - y[k]) / (RR[j] * TAU / NA * 2), n = [-(dr * c - dt * s), 1, -(dr * s + dt * c)], L = Math.hypot(...n); N.push(n[0] / L, 1 / L, n[2] / L);
    }
    const mat = pbr({ look: { key: 'ridge', vcommon: 'attribute float high; varying float vH;', vertex: 'vH = high;', common: 'varying float vH; ' + LANDLIB, color: `
      vec3 w = vL, fc = vec3(0.); fieldOn(w, 0., fc, rough, h); float ft = max(length(dFdx(w.xz)), length(dFdy(w.xz))), big = vn2(w.xz * .0061), mid = mix(.5, vn2(w.xz * .027), smoothstep(30., 9., ft)), sm = mix(.5, vn2(w.xz * .13), smoothstep(6., 1.8, ft)), steep = 1. - oN.y, at = vH + 34. * (big - .5); /* whatever is finer than a dot of the picture is left out */
      vec3 wood = mix(vec3(.028, .043, .016), vec3(.085, .1, .035), mid) * (.62 + .76 * sm), rock = mix(vec3(.17, .135, .1), vec3(.33, .285, .22), vn2(vec2(w.y * .07 + 3. * big, 4.))) * (.7 + .5 * sm);
      vec3 c = mix(fc, wood, smoothstep(5., 38., at)); c = mix(c, rock, smoothstep(.13, .3, steep + .12 * (mid - .5)) * smoothstep(70., 190., at)); c = mix(c, vec3(.62, .66, .72), smoothstep(300., 420., at + 70. * (mid - .5)) * smoothstep(.42, .2, steep));
      diffuseColor.rgb = c; h = 0.; if (uFine > .5) h = 2.6 * sm * smoothstep(10., 60., vH) + 6. * (1. - abs(vn2(w.xz * .035) * 2. - 1.)) * smoothstep(90., 220., vH) * smoothstep(14., 4., ft);` } });
    const part = NA / 8; for (let k = 0; k < 8; k++) {
      const I = [], ids = new Map(), p = [], n = [], hh = [], v = q => { let e = ids.get(q); if (e === undefined) { e = p.length / 3; ids.set(q, e); p.push(P[q * 3], P[q * 3 + 1], P[q * 3 + 2]); n.push(N[q * 3], N[q * 3 + 1], N[q * 3 + 2]); hh.push(H[q]); } return e; };
      for (let j = 0; j < nr - 1; j++) for (let i = k * part; i < (k + 1) * part; i++) { const a = j * (NA + 1) + i, b = a + 1, c = a + NA + 1, d = c + 1; if (inside[a] && inside[b] && inside[c] && inside[d]) continue; I.push(v(a), v(b), v(c), v(b), v(d), v(c)); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('high', new THREE.Float32BufferAttribute(hh, 1)); g.setIndex(I); const m = new THREE.Mesh(g, mat); scene.add(m);
    }
  }
};
