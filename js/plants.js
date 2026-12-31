'use strict';
/* Everything that grows. A tree starts as a cloud of points in the shape of its crown, spread out so that none crowds another. The trunk
   reaches for the middle of them all, splits, and every limb goes on toward its own share until there is a twig at each point, thinner
   at each fork by Leonardo's rule. Every twig carries a tuft of leaves, and every leaf is a small folded shape of its own. The grass is
   thousands of tufts that stay round the camera and ask the ground under them how high it is and what grows there. */

const Plants = {
  all: [], U: { uBreeze: { value: 1 } },
  /* what the world wants planted: where, how large, which kind, and its colour */
  add(x, y, z, k, kind, tint, turn) { this.all.push({ x, y, z, k, kind, tint: rgbOf(tint).map(v => Math.pow(v, 2.2)), turn }); },
  KINDS: {
    /* crown: how wide it is at each height, from its foot to its top. h: height of the foot, H: of the top, R: half its width, n: tufts, rc: size of a tuft */
    oak: { h: 1.75, H: 7.7, R: 3.35, n: 96, rc: .92, girth: .3, crown: t => Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t - .42) / .6, 2.4))) },
    elm: { h: 2.3, H: 8.6, R: 3.3, n: 90, rc: .9, girth: .27, crown: t => (t < .72 ? lerp(.34, 1, Math.pow(t / .72, .8)) : Math.sqrt(Math.max(0, 1 - Math.pow((t - .72) / .3, 2)))) },
    maple: { h: 1.5, H: 8, R: 2.85, n: 88, rc: .85, girth: .25, crown: t => Math.pow(Math.sin(Math.PI * Math.pow(clamp(t * .96 + .035, 0, 1), .78)), .62) },
    poplar: { h: .9, H: 10, R: 1.35, n: 74, rc: .68, girth: .2, up: .8, crown: t => Math.pow(Math.sin(Math.PI * Math.pow(clamp(t * .95 + .05, 0, 1), .7)), .7) },
    bloom: { h: 1.15, H: 4.1, R: 2.1, n: 58, rc: .56, girth: .15, petal: 1, crown: t => Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t - .45) / .6, 2.2))) }
  },
  /* the points, then the limbs that reach them */
  grow(seed, o) {
    const r = rng(seed), P = [], wood = [], V = THREE.Vector3, lump = Array.from({ length: 7 }, () => [r() * TAU, r(), .1 + r() * .16]);
    const one = () => { for (;;) { const t = r(), a = r() * TAU, q = Math.pow(r(), .36), w = o.crown(t) * (1 + lump.reduce((s, l) => s + l[2] * Math.max(0, Math.cos(a - l[0])) * Math.max(0, 1 - Math.abs(t - l[1]) * 3), -.12)); if (w > .05) return new V(Math.cos(a) * q * w * o.R, lerp(o.h, o.H, t), Math.sin(a) * q * w * o.R); } };
    for (let i = 0; i < o.n; i++) { let b = null, bd = -1; for (let k = 0; k < 14; k++) { const p = one(); let d = 1e9; for (const q of P) d = Math.min(d, p.distanceToSquared(q)); if (d > bd) { bd = d; b = p; } } P.push(b); }
    const limb = (a, dir, pts, rad, lv) => {
      const c = pts.reduce((s, p) => s.add(p), new V()).multiplyScalar(1 / pts.length), far = a.distanceTo(c), last = pts.length < 2, b = last ? pts[0].clone() : a.clone().lerp(c, lv ? .5 : .34); if (!last) b.add(new V(r() - .5, (o.up || .12) * (r() + .2), r() - .5).multiplyScalar(far * .22));
      /* it leaves the way its parent was going and bends toward its share */
      const m = a.clone().addScaledVector(dir, a.distanceTo(b) * .36).lerp(a.clone().lerp(b, .5), .45), end = last ? .012 : rad * .8; wood.push([a, m, rad, (rad + end) / 2, lv], [m, b, (rad + end) / 2, end, lv]); if (last) return;
      const d = b.clone().sub(m).normalize(), k = pts.length > 14 ? 3 : 2, seeds = [pts[r() * pts.length | 0]]; while (seeds.length < k) { let best = null, bd = -1; for (const p of pts) { const q = Math.min(...seeds.map(s => p.clone().sub(b).normalize().distanceToSquared(s.clone().sub(b).normalize()))); if (q > bd) { bd = q; best = p; } } seeds.push(best); }
      const sets = seeds.map(() => []); pts.forEach(p => { let j = 0, bd = 1e9; seeds.forEach((s, i) => { const q = p.distanceToSquared(s); if (q < bd) { bd = q; j = i; } }); sets[j].push(p); });
      sets.forEach(s => { if (s.length) limb(b, d, s, Math.max(.014, end * Math.pow(s.length / pts.length, 1 / 2.3)), lv + 1); });
    };
    const foot = new V(0, 0, 0), top = new V((r() - .5) * .3, o.h * .82, (r() - .5) * .3); wood.push([foot, top, o.girth * 1.25, o.girth, 0]); limb(top, new V(0, 1, 0), P, o.girth, 0); return { P, wood, r };
  },
  /* one level of detail: so many leaves to a tuft, so much larger, and limbs down to this thickness */
  build(o, T, leaves, big, thin, sides, tufts = 1, round = false) {
    const pos = [], nor = [], col = [], sway = [], idx = [], r = rng(77), bark = made('wood', 0x6a5038), mid = new THREE.Vector3(0, lerp(o.h, o.H, .42), 0), put = (p, n, c, s) => { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); col.push(...c); sway.push(...s); return pos.length / 3 - 1; };
    T.wood.forEach(([a, b, ra, rb, lv]) => {
      if (ra < thin) return; const d = b.clone().sub(a).normalize(), u = Math.abs(d.y) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), x = u.cross(d).normalize(), y = d.clone().cross(x), q = hexRGB(shade(bark, (r() - .5) * .1)), n0 = pos.length / 3, S = lv > 2 ? Math.max(3, sides - 2) : sides;
      for (let e = 0; e < 2; e++) for (let i = 0; i < S; i++) { const t = i / S * TAU, n = x.clone().multiplyScalar(Math.cos(t)).addScaledVector(y, Math.sin(t)), p = (e ? b : a).clone().addScaledVector(n, e ? rb : ra); put(p, n, q, [p.y / o.H, 0, 0]); } for (let i = 0; i < S; i++) { const j = (i + 1) % S; idx.push(n0 + i, n0 + j, n0 + S + i, n0 + j, n0 + S + j, n0 + S + i); }
    });
    const V = () => new THREE.Vector3(), n = V(), side = V(), along = V(), out = V(), nn = V(), G = hexRGB(0xffffff), young = hexRGB(0x7fa04a).map((v, i) => v);
    T.P.forEach((c, ci) => {
      if (tufts < 1 && (ci * .618) % 1 > tufts) return; const rc = o.rc * (tufts < 1 ? 1.25 : 1), ph = r();
      for (let i = 0; i < leaves; i++) {
        /* spread over a ball, more of them outside than in */
        const h = 1 - 2 * (i + .5) / leaves, a = i * 2.39996 + ph * TAU, q = Math.sqrt(1 - h * h), R = rc * (leaves < 3 ? .45 : .5 + .5 * Math.sqrt(r())); n.set(q * Math.cos(a), h * .8, q * Math.sin(a)); const p = c.clone().addScaledVector(n, R);
        out.copy(p).sub(mid); out.y *= .8; const deep = clamp(out.length() / o.R, 0, 1.15); out.normalize(); nn.copy(n).normalize().multiplyScalar(.62).addScaledVector(out, .62); nn.y += .16; nn.normalize();
        along.set(r() - .5, -.25 - r() * .5, r() - .5).addScaledVector(n, .9).normalize(); side.copy(along).cross(nn).normalize(); if (side.lengthSq() < .1) side.set(1, 0, 0); const f = V().copy(side).cross(along), green = o.petal && (i * 7 + ci) % 10 < 3, L = (o.petal && !green ? .2 : .3) * big * (.8 + r() * .45) * o.rc / .85, W = L * (o.petal && !green ? .44 : .33);
        const ao = clamp(.3 + .62 * deep * deep + .3 * (R / rc - .6) + .16 * n.y, .2, 1.12) * (.86 + .28 * r()), k = (green ? young : G).map(v => Math.min(1, v * Math.pow(ao, .4545))), s = [p.y / o.H, .5 + .5 * r(), green ? 0 : 1], lift = r() * .16 * L, at = (u, v, w) => p.clone().addScaledVector(along, L * u).addScaledVector(side, W * v).addScaledVector(f, lift * w), e = (round ? [at(0, 0, 0), at(.26, .86, 1), at(.66, .8, 1), at(1, 0, 0), at(.66, -.8, 1), at(.26, -.86, 1)] : [at(0, 0, 0), at(.45, 1, 1), at(1, 0, 0), at(.45, -1, 1)]).map(v => put(v, nn, k, s)); for (let j = 1; j < e.length - 1; j++) idx.push(e[0], e[j], e[j + 1]);
      }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('sway', new THREE.Float32BufferAttribute(sway, 3)); g.setIndex(idx); return g;
  },
  paint() {
    this.mat = pbr({ vertexColors: true, side: THREE.DoubleSide, look: { key: 'leaf', uniforms: this.U,
      vcommon: 'attribute vec3 tint, sway; uniform float uTime, uBreeze; varying vec2 vLf;', vertex: `
      vLf = vec2(step(.4, sway.y), sway.z); vColor *= mix(vec3(1.), tint, sway.z);
      { vec3 o = instanceMatrix[3].xyz; float g = .5 + .5 * sin(uTime * .61 + o.x * .019 + o.z * .013), a = sway.x * sway.x; transformed.x += uBreeze * a * (.05 + .11 * g) * sin(uTime * 1.25 + o.x * .31 + o.z * .23); transformed.z += uBreeze * a * (.03 + .06 * g) * sin(uTime * 1.6 + o.x * .17 - o.z * .29); transformed += uBreeze * vLf.x * (.012 + .04 * g) * sin(vec3(5.3, 6.1, 4.7) * uTime + sway.y * vec3(41., 67., 29.) + transformed.yzx * 1.7); }`,
      common: 'varying vec2 vLf;', color: 'if (vLf.x < .5) { laid(5., vO, oN, diffuseColor.rgb, rough, h); h = .012 * vn2(vec2(atan(vO.x, vO.z) * 5., vO.y * 2.2)); } else rough = .62;',
      normal: 'if (vLf.x > .5) normal = normalize(vNormal); else if (uFine > .5) normal = bumped(-vViewPosition, normal, h);',
      /* a leaf with the sun behind it glows, and a petal does a little. Where nothing casts a shadow every leaf would, so there it is held back */
      lit: `
      #if NUM_DIR_LIGHTS > 0
        if (vLf.x > .5) reflectedLight.directDiffuse += diffuseColor.rgb * mix(vec3(.4), vec3(1.25, 1.3, .55), vLf.y * step(diffuseColor.r, diffuseColor.g)) * directLight.color * (.16 + .75 * pow(max(dot(-eW, uAt), 0.), 4.)) * (uFine > .5 ? 1. : .4);
        if (vLf.x > .5) reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(.35));
      #endif` } });
  },
  init(scene) {
    const mat = this.mat; const LOD = [[38, .8, .018, 6, 1, true], [16, 1.25, .035, 5], [6, 2.05, .07, 4], [2, 3.6, .12, 3], [1, 6, .16, 3, .5]]; this.kinds = {}; let seed = 40;
    for (const id in this.KINDS) {
      const o = this.KINDS[id], T = this.grow(++seed, o), n = this.all.filter(t => t.kind === id).length; this.kinds[id] = LOD.map(([leaves, big, thin, sides, tufts, round], l) => {
        const g = this.build(o, T, leaves, big, thin, sides, tufts, round), m = new THREE.InstancedMesh(g, mat, Math.max(1, l === 0 ? Math.min(n, 120) : l === 1 ? Math.min(n, 420) : n)), t = new THREE.InstancedBufferAttribute(new Float32Array(m.count * 3), 3); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute('tint', t); m.max = m.count; m.count = 0; m.frustumCulled = false; m.receiveShadow = l < 3; m.visible = false; m.key = 0; if (l < 3) m.renderOrder = l - 5; /* and before the ground */ scene.add(m); return m;
      });
    }
    /* a coarser wood, for the car's mirror and to cast the shadows: the same trees in the same places, but the two finest kinds made of the leaves of the next one down */
    this.spare = Object.values(this.kinds).flatMap(a => [0, 1].map(l => { const g = new THREE.BufferGeometry(), from = a[l + 1].geometry; for (const k of ['position', 'normal', 'color', 'sway']) g.setAttribute(k, from.attributes[k]); g.setIndex(from.index); g.setAttribute('tint', a[l].geometry.attributes.tint); const m = new THREE.InstancedMesh(g, mat, 1); m.instanceMatrix = a[l].instanceMatrix; m.frustumCulled = m.visible = false; m.castShadow = m.receiveShadow = true; m.renderOrder = l - 5; m.fine = a[l]; scene.add(m); return m; }));
    const E = new THREE.Euler(), Q = new THREE.Quaternion(), A = new THREE.Vector3(), S = new THREE.Vector3(), M = new THREE.Matrix4(); this.all.forEach((t, i) => { M.compose(A.set(t.x, t.y, t.z), Q.setFromEuler(E.set(0, t.turn, 0)), S.set(t.k, t.k * (.94 + (i * .37 % 1) * .16), t.k)); t.m = new Float32Array(M.elements); t.top = this.KINDS[t.kind].H * t.k; t.i = i + 1; });
  },
  /* change over to the coarser wood, and back */
  small(on) { this.spare.forEach(m => { const f = m.fine; m.count = f.count; m.visible = on && f.count > 0; f.visible = !on && f.count > 0; }); },
  NEAR: [[0, 0, 24, 110], [0, 18, 58, 190], [12, 36, 100, 300], [22, 60, 160, 440]],
  /* before each picture: which trees this camera can see, and how finely each has to be drawn. around: those behind it as well, for the mirror */
  place(cam, around = 0) {
    if (!this.kinds) return; const p = cam.position, [n0, n1, n2, n3] = this.NEAR[Quality.level], reach = World.reach + 60; cam.updateMatrixWorld(); _view.setFromProjectionMatrix(_proj.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const L = this.lists || (this.lists = Object.fromEntries(Object.keys(this.kinds).map(k => [k, [[], [], [], [], []]]))); for (const k in L) L[k].forEach(a => { a.length = 0; });
    for (const t of this.all) { const dx = t.x - p.x, dz = t.z - p.z, d = Math.sqrt(dx * dx + dz * dz) / t.k; if (d > reach) continue; const l = d < n0 ? 0 : d < n1 ? 1 : d < n2 ? 2 : d < n3 ? 3 : 4; if (d > 85 && d > around) { _ball.center.set(t.x, t.y + t.top * .5, t.z); _ball.radius = t.top * .62; if (!_view.intersectsSphere(_ball)) continue; } t.far = Math.floor(d * t.k / 3); L[t.kind][l].push(t); }
    for (const k in L) L[k].forEach((a, l) => { if (l < 3) a.sort((x, y) => x.far - y.far); /* the nearest first: what stands behind it is then not painted at all */ const m = this.kinds[k][l], n = Math.min(a.length, m.max); let key = n; for (let i = 0; i < n; i++) key = (key * 31 + a[i].i) | 0; m.visible = n > 0; if (key === m.key) return; m.key = key; m.count = n; const M = m.instanceMatrix, T = m.geometry.attributes.tint; for (let i = 0; i < n; i++) { M.array.set(a[i].m, i * 16); T.array.set(a[i].tint, i * 3); } M.updateRange.count = n * 16; T.updateRange.count = n * 3; M.needsUpdate = T.needsUpdate = true; });
  }
};

/* ---------- the grass, the young wheat, the clover and last year's stubble ---------- */
const Meadow = {
  N: 256, B: 16, SPAN: 128, /* the map of the ground where the grass grows: 256 by 256 points half a metre apart, kept up a block of 16 at a time */
  COUNT: [0, 3200, 7600, 15000], SIZE: [0, 22, 44, 88], /* at each level: how many tufts, and how wide the patch is that grows a little ahead of the camera */
  paint() {
    this.U = { uTurf: { value: null }, uMid: { value: new THREE.Vector4() }, uWheel: { value: new THREE.Vector4(0, 1e5, 0, 1) }, uBreeze: Plants.U.uBreeze };
    this.mat = pbr({ side: THREE.DoubleSide, look: { key: 'grass', uniforms: this.U, vcommon: `attribute vec4 at; uniform sampler2D uTurf; uniform vec4 uMid, uWheel; uniform float uTime, uBreeze; varying vec4 vG; varying vec3 vF; ${FIELDLIB}`, vertex: `
      { float S = at.z, seed = at.w, s2 = fract(seed * 57.31), s3 = fract(seed * 131.7), b = position.z, t = position.y; vec2 eye = uMid.xy + uMid.zw * S * .34, p = at.xy * S; p += S * floor((eye - p) / S + .5); float far = length(p - eye) / (S * .5); vec4 g = textureLod(uTurf, p / ${this.SPAN}., 0.);
        float tall = .3 * g.g, wide = .017, lean = .5, flower = step(.93, s2) * step(.3, g.g); vec3 c0 = pow(vec3(.47, .585, .27), vec3(2.2)), c1 = pow(vec3(.66, .74, .36), vec3(2.2)), petal = s3 < .86 ? vec3(.9, .62, .02) : vec3(.8, .78, .7);
        if (g.b > .5) {
          vec2 f, d; float r, r2; fieldId(p, f, r, r2, d); float u = dot(p, vec2(-d.y, d.x)) + 5. * sin(dot(p, d) * .028 + r * 20.) + g.r * .9; vec2 e = min(f, vec2(124., 96.) - f); float m = min(e.x, e.y); flower = 0.;
          if (m < 1.7) { tall = .42; c0 = pow(vec3(.36, .48, .24), vec3(2.2)); c1 = pow(vec3(.6, .66, .34), vec3(2.2)); flower = step(.9, s2); petal = s3 < .5 ? vec3(.5, .22, .7) : vec3(.9, .88, .8); }
          else if (r < .27) { tall = .14 * step(.93, s2); c0 = pow(vec3(.4, .4, .2), vec3(2.2)); c1 = pow(vec3(.5, .56, .26), vec3(2.2)); }
          else if (r < .5) { float k = smoothstep(.4, .6, abs(fract(u / 2.3) - .5) * 2.); tall = .25; wide = .014; lean = .32; c0 = pow(mix(vec3(.36, .5, .21), vec3(.5, .62, .27), k), vec3(2.2)); c1 = c0 * 1.65; }
          else if (r < .7) { tall = .15; wide = .034; lean = .95; c0 = pow(vec3(.41, .54, .26), vec3(2.2)); c1 = pow(vec3(.55, .67, .36), vec3(2.2)); flower = step(.8, s2); petal = s3 < .6 ? vec3(.72, .3, .42) : vec3(.88, .86, .78); }
          else if (r < .87) { float k = floor(u / .9) * .9 + .45; p += vec2(-d.y, d.x) * (k - u) * .82; tall = .2; wide = .011; lean = .24; c0 = pow(vec3(.72, .56, .3), vec3(2.2)); c1 = pow(vec3(.9, .77, .48), vec3(2.2)); }
          else { tall = .34; c0 = pow(vec3(.52, .59, .29), vec3(2.2)); c1 = pow(vec3(.72, .74, .42), vec3(2.2)); flower = step(.95, s2); petal = vec3(.62, .3, .72); }
          tall *= g.g;
        }
        if (g.a > .5) { tall = 1.15 * g.g; wide = .02; lean = .22; flower = step(.7, s2); petal = vec3(.2, .11, .05); c0 = pow(vec3(.42, .46, .22), vec3(2.2)); c1 = pow(vec3(.72, .68, .38), vec3(2.2)); } /* reeds */
        tall *= (.62 + .76 * s3) * smoothstep(1., .66, far); wide *= (1. + far * S * .035) * min(1., .25 + 3.75 * tall); /* short grass is fine grass */
        /* the car presses it down */
        vec2 q = p - uWheel.xy; q = vec2(dot(q, vec2(uWheel.w, -uWheel.z)), dot(q, uWheel.zw)); float under = smoothstep(1.25, .75, abs(q.x)) * smoothstep(3., 2.2, abs(q.y)); tall *= 1. - .86 * under;
        float a = b * 1.047 + seed * 6.283, l = lean * (.45 + .8 * fract(seed * 17. + b * .37)); vec2 dir = vec2(cos(a), sin(a)), side = vec2(-dir.y, dir.x); vec3 o = vec3(p.x, g.r - .03, p.y); vec3 n;
        float gust = sin(uTime * 1.7 + p.x * .21 + p.y * .13) * .5 + sin(uTime * 2.9 + p.x * .53 - p.y * .47) * .28; vec2 blow = vec2(.8, -.45) * (gust + .35) * .3 * uBreeze * tall;
        if (b < 7.5) { float grow_ = tall * (.72 + .5 * fract(seed * 91. + b * .61)); vec2 r0 = dir * .07 * (1. + 2. * fract(seed * 7.7 + b * .23)); transformed = o + vec3(r0.x, 0., r0.y) + vec3(side.x, 0., side.y) * position.x * wide + vec3(dir.x, 0., dir.y) * l * grow_ * t * t + vec3(blow.x, 0., blow.y) * t * t; transformed.y += grow_ * t * (1. - .22 * l * t); n = normalize(vec3(dir.x * -.35, 1., dir.y * -.35)); vG = vec4(mix(c0 * (.42 + .3 * t), c1, t * t * .85 + .05), .35 + .65 * t); vF = vec3(0.); if (tall < .012) transformed = o - vec3(0., 9., 0.); }
        else { float z = (g.a > .5 ? .026 : .026 + .016 * s3) * flower * step(.05, tall) * (1. + far * S * .02), hh = tall * (1.02 + .3 * s3); vec3 e = normalize(cameraPosition - o), rt = normalize(vec3(e.z, 0., -e.x)), up = normalize(mix(cross(e, rt), vec3(0., 1., 0.), g.a)); transformed = o + vec3(blow.x, hh, blow.y) + (rt * position.x + up * position.y * (g.a > .5 ? 4.5 : .8)) * z; n = vec3(0., 1., 0.); vG = vec4(petal, .12); vF = vec3(position.xy, g.a > .5 ? 2. : 1.); if (z < .001) transformed = o - vec3(0., 9., 0.); }
        vNormal = normalize((viewMatrix * vec4(n, 0.)).xyz); }`,
      common: 'varying vec4 vG; varying vec3 vF;', color: 'diffuseColor.rgb = vG.rgb * (.86 + .28 * vn2(vL.xz * .16)); rough = .8; if (vF.z > .5 && vF.z < 1.5) { float r = length(vF.xy), a = atan(vF.y, vF.x); if (r > .56 + .42 * abs(cos(a * 2.5 + .6))) discard; diffuseColor.rgb = mix(vec3(.62, .4, .05), diffuseColor.rgb * (.72 + .3 * r), smoothstep(.2, .3, r)); }', normal: 'normal = normalize(vNormal);', lit: `
      #if NUM_DIR_LIGHTS > 0
        reflectedLight.directDiffuse += diffuseColor.rgb * directLight.color * vG.w * (.1 + .8 * pow(max(dot(-eW, uAt), 0.), 5.));
      #endif` } });
  },
  init(scene) {
    const n = this.N, M = n / this.B, tex = this.tex = new THREE.DataTexture(new Uint16Array(n * n * 4), n, n, THREE.RGBAFormat, THREE.HalfFloatType); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true; this.bit = new THREE.DataTexture(new Uint16Array(this.B * this.B * 4), this.B, this.B, THREE.RGBAFormat, THREE.HalfFloatType); this.slots = new Array(M * M).fill(null); this.fresh = []; this.order = []; for (let i = -M / 2; i < M / 2; i++) for (let j = -M / 2; j < M / 2; j++) this.order.push([i, j, Math.hypot(i, j) * 8]); this.order.sort((a, b) => a[2] - b[2]);
    /* one tuft: six blades and, now and then, a flower */
    const P = [], I = []; for (let b = 0; b < 6; b++) { const k = P.length / 3; P.push(-1, 0, b, 1, 0, b, -.72, .52, b, .72, .52, b, 0, 1, b); I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4); } { const k = P.length / 3; for (let q = 0; q < 6; q++) P.push(Math.cos(q * TAU / 6), Math.sin(q * TAU / 6), 8); for (let q = 1; q < 5; q++) I.push(k, k + q, k + q + 1); }
    const g = this.geo = new THREE.InstancedBufferGeometry(), r = rng(5), most = this.COUNT[3], at = new Float32Array(most * 4); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(I);
    for (let i = 0; i < most; i++) { at[i * 4] = r(); at[i * 4 + 1] = r(); at[i * 4 + 2] = i < 3200 ? 22 : i < 7600 ? 44 : 88; at[i * 4 + 3] = r(); } g.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4)); g.instanceCount = 0;
    this.U.uTurf.value = tex; this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.castShadow = false; scene.add(this.mesh);
  },
  /* on a road, or on the sand beside it */
  sand(x, z) { const n = World.nearRoad(x, z, null, true); return !!n && n.e < 1.3; },
  /* what stands at one spot: how high the ground is, how long the grass, whether it is a field, whether it is reeds */
  spot(x, z, o) {
    const g = World.ground(x, z, _turf); o[0] = g.y; o[1] = o[2] = o[3] = 0; const f = g.surf === 'field', t = Math.abs(z - TRACK_Z); if (!f && g.surf !== 'grass' || t < 5.4) return;
    let k = 1; if (z < -150 && x > -900 && x < 1500) { const L = World.lakeD(x, z); if (L > -24) { k = smooth(-15, -24, L); if (L > -9 && L < -1.5 && Math.sin(x * .061) + Math.sin(z * .053 + x * .02) > .55) { if (!this.sand(x, z)) o[1] = o[3] = 1; return; } } if (World.cityD(x, z) > -30) { if (g.surf !== 'grass') return; k = .42; } } else if (z > 560) { const d = World.creekD(x, z); if (d < 26) { k = smooth(12, 26, d); if (d < 10.5 && d > 7 && Math.sin(x * .09) + Math.sin(z * .07) > .3) { if (!this.sand(x, z)) { o[1] = .8; o[3] = 1; } return; } } }
    if (!f) { const n = World.nearRoad(x, z, null, true), town = World.inTown(x, z, 2); if (n && n.e < 9) { if (n.e < 1.3) return; /* sand */ k *= .25 + .6 * smooth(.5, 5, n.e); if (!town) o[0] += .03; /* the mown strip lies on top of the land */ } if (town) k *= .34; }
    const c = World.solids.get(Math.floor(x / 16) * 4096 + Math.floor(z / 16)); if (c) for (const s of c) { const dx = x - s.x, dz = z - s.z; if (s.r ? s.kind !== 'post' && s.kind !== 'cow' && dx * dx + dz * dz < s.r * s.r : Math.abs(dx * s.c - dz * s.s) < s.hx + .1 && Math.abs(dx * s.s + dz * s.c) < s.hz + .1) return; }
    o[1] = k; o[2] = f ? 1 : 0;
  },
  /* one block of the map: what grows there, or nothing. Nothing is a length far below zero, so that the tufts right beside it, which take half of their height from there, stay away as well */
  fill(bi, bj, blank) {
    const n = this.N, B = this.B, M = n / B, m = v => ((v % M) + M) % M, x = m(bi) * B, y = m(bj) * B, a = this.tex.image.data, H = THREE.DataUtils.toHalfFloat, o = _spot, s = this.SPAN / n; this.fresh.push([x, y]);
    for (let j = 0; j < B; j++) { let q = ((y + j) * n + x) * 4; if (blank) for (let i = 0; i < B; i++) { a[q++] = 0; a[q++] = NONE; a[q++] = 0; a[q++] = 0; } else for (let i = 0; i < B; i++) { this.spot((bi * B + i + .5) * s, (bj * B + j + .5) * s, o); for (let k = 0; k < 4; k++) a[q++] = H(o[k]); } }
  },
  /* what is new in the map goes to the graphics card: a few blocks one by one, many as one piece */
  send(gl) {
    const F = this.fresh, n = this.N, B = this.B, a = this.tex.image.data, b = this.bit.image.data; if (F.length > 12) this.tex.needsUpdate = true;
    else for (const [x, y] of F) { for (let j = 0; j < B; j++) { const q = ((y + j) * n + x) * 4; b.set(a.subarray(q, q + B * 4), j * B * 4); } gl.copyTextureToTexture(_at.set(x, y), this.bit, this.tex); } F.length = 0;
  },
  /* once a frame: bring the map up to date round the patch where grass can be seen, a few blocks at a time and more when the picture has jumped. First comes what is close to the camera, then the rest of the patch, then
     what lies round it, ready for when the camera turns. The map has its middle where the patch has: kept round the camera it would not reach the far end, and the grass there would stand as high as the land behind you.
     Where there was no time yet, nothing grows. still: this camera takes one picture only, so everything in it has to stand now */
  step(gl, cam, car, still) {
    const l = Quality.level, n = this.COUNT[l], S = this.SIZE[l]; this.mesh.visible = n > 0 && !Game.indoors; this.geo.instanceCount = n; if (!this.mesh.visible) return; const p = cam.position, d = cam.getWorldDirection(_dir), h = Math.hypot(d.x, d.z) || 1; this.U.uMid.value.set(p.x, p.z, d.x / h, d.z / h); if (car) this.U.uWheel.value.set(car.x, car.air ? 1e5 : car.z, Math.sin(car.yaw), Math.cos(car.yaw)); else this.U.uWheel.value.set(0, 1e5, 0, 1);
    const M = this.N / this.B, m = v => ((v % M) + M) % M, ex = p.x + d.x / h * S * .34, ez = p.z + d.z / h * S * .34, ci = Math.floor(ex / 8), cj = Math.floor(ez / 8), jump = !this.last || Math.hypot(ex - this.last[0], ez - this.last[1]) > 25; this.last = [ex, ez]; let left = still ? 1e3 : jump ? 16 : 6;
    for (let k = 0; k < (still ? 2 : 3); k++) for (const [i, j] of this.order) {
      const bi = ci + i, bj = cj + j, q = m(bi) * M + m(bj), key = bi * 8192 + bj; if (this.slots[q] === key) continue; const x = bi * 8 + 4, z = bj * 8 + 4; if (Math.hypot(x - ex, z - ez) > S / 2 + (k < 2 ? 6 : 20) || (!k && Math.hypot(x - p.x, z - p.z) > 20)) continue;
      if (left > 0) { left--; this.fill(bi, bj, false); this.slots[q] = key; } else if (k === 1 && this.slots[q] !== -1) { this.fill(bi, bj, true); this.slots[q] = -1; }
    }
    if (this.fresh.length) this.send(gl);
  }
};
const _turf = {}, _spot = [0, 0, 0, 0], _at = new THREE.Vector2(), NONE = THREE.DataUtils.toHalfFloat(-1000);
