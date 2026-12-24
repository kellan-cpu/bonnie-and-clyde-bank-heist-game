'use strict';
/* Morning, evening and night. The job itself always happens in the morning, as it did;
   free driving can be done at any of the three. */

const DAYS = {
  morning: {
    sky: [0xfdf0c4, 0xf9e4ab, 0xf3d899, 0xe6d69b, 0xcfd3a6, 0xb0cbb0, 0x90bdb2, 0x74adad, 0x5b99a2, 0x478593], at: [.86, .2, .47], disc: [.062, .1], face: [1, .985, .9], ring: [1, .95, .78],
    cloud: [[.93, .86, .7], [1, .98, .92], [.86, .76, .58]], fog: 0xf0dca4, near: 170, hemi: [0xdce6dc, 0xb8a47c, .64], sun: [0xffefca, .5], dir: [.62, .66, .5], tint: 0xffffff, sign: 0xefe9da, glow: 0, moon: 0
  },
  evening: {
    sky: [0xffd07a, 0xfdb35f, 0xf6955a, 0xe87d5f, 0xd06d6c, 0xad667a, 0x866486, 0x64618a, 0x4b5b86, 0x374f7a], at: [-.955, .105, .28], disc: [.075, .125], face: [1, .93, .7], ring: [1, .84, .5],
    cloud: [[.72, .47, .5], [1, .76, .54], [.86, .52, .42]], fog: 0xe39a6a, near: 150, hemi: [0xd9a9a0, 0x94656a, .6], sun: [0xffb877, .6], dir: [-.8, .37, .47], tint: 0xf0b49a, sign: 0xf2c9a4, glow: .72, moon: 0
  },
  night: {
    sky: [0x8fb3c4, 0x6f9ab4, 0x55809f, 0x426a8c, 0x34577a, 0x29476a, 0x213a5b, 0x1b304e, 0x162843, 0x122139], at: [.5, .4, .77], disc: [.05, .078], face: [.98, .95, .84], ring: [.68, .8, .85],
    cloud: [[.17, .26, .39], [.33, .45, .58], [.14, .21, .33]], fog: 0x2c4a68, near: 90, hemi: [0x5f83ad, 0x34486a, .62], sun: [0xa9c8f2, .34], dir: [.42, .68, .6], tint: 0x5a7596, sign: 0x9fb2bd, glow: 1, moon: 1
  }
};

const Day = {
  name: 'morning', k: 1, now: null,
  flat(d) { const c = h => hexRGB(h); return [...d.sky.flatMap(c), ...d.at, ...d.disc, ...d.face, ...d.ring, ...d.cloud.flat(), ...c(d.fog), d.near, ...c(d.hemi[0]), ...c(d.hemi[1]), d.hemi[2], ...c(d.sun[0]), d.sun[1], ...d.dir, ...c(d.tint), ...c(d.sign), d.glow, d.moon]; },
  /* at once, or over so many seconds */
  set(name, sec = 0) { if (!DAYS[name]) name = 'morning'; this.name = name; this.to = this.flat(DAYS[name]); if (!sec || !this.now) { this.k = 1; this.apply(this.to); } else { this.from = this.now.slice(); this.k = 0; this.rate = 1 / sec; } },
  step(dt) { LAMPS.clock.value = (LAMPS.clock.value + dt) % 600; if (this.k >= 1) return; this.k = Math.min(1, this.k + dt * this.rate); const t = this.k * this.k * (3 - 2 * this.k); this.apply(this.to.map((v, i) => lerp(this.from[i], v, t))); },
  apply(a) {
    this.now = a; let i = 0; const n = () => a[i++], v3 = v => v.set(n(), n(), n()), col = c => c.setRGB(n(), n(), n()), S = World.sky.material.uniforms, C = World.clouds.material.uniforms, W = World;
    S.C.value.forEach(v3); v3(S.sun.value).normalize(); C.sun.value.copy(S.sun.value); S.disc.value.set(n(), n()); v3(S.face.value); v3(S.ring.value); v3(C.a.value); v3(C.b.value); v3(C.c.value);
    col(W.scene.fog.color); W.scene.fog.near = n(); col(W.hemi.color); col(W.hemi.groundColor); W.hemi.intensity = n(); col(W.sun.color); W.sun.intensity = n(); v3(W.dir).normalize(); v3(LAMPS.tint.value); col(Signs.plain.color); LAMPS.glow.value = n(); S.moon.value = n();
    Glow.mesh.visible = LAMPS.glow.value > .01; W.wires.forEach(([m, c]) => m.color.copy(c).multiply(_tint.setRGB(LAMPS.tint.value.x, LAMPS.tint.value.y, LAMPS.tint.value.z)));
  },
  get dark() { return LAMPS.glow.value > .3; },
  /* headlamps that really light the road: the driver's own car first, then up to three more. Each: {x, y, z, yaw, pitch, reach, on} */
  beams(list) {
    let n = 0; if (this.dark) for (const c of list) { if (n > 3) break; const s = Math.sin(c.yaw), k = Math.cos(c.yaw); LAMPS.beam.value[n].set(c.x + s * 1.9, c.y + (c.h || 1), c.z + k * 1.9, c.on ?? 1); LAMPS.aim.value[n++].set(s, k, -Math.tan(c.pitch || 0) - .03, c.reach || 52); } LAMPS.n.value.x = n;
  },
  /* before each picture is drawn: only the street lamps this camera can see are worth working out */
  cull(cam) {
    let n = 0; if (LAMPS.glow.value > 0) { _view.setFromProjectionMatrix(_proj.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (const p of POSTS) { _ball.center.set(p[0], p[1], p[2]); _ball.radius = p[3]; if (_view.intersectsSphere(_ball)) LAMPS.post.value[n++].set(p[0], p[1], p[2], p[3]); } } LAMPS.n.value.y = n;
  }
};
const _tint = new THREE.Color(), _view = new THREE.Frustum(), _proj = new THREE.Matrix4(), _ball = new THREE.Sphere();

/* ---------- halos round the lamps: flat rings of light, like the ones on a railroad poster ---------- */
const Glow = {
  fixed: [], moving: 26, i: 0,
  /* a lamp that never moves; called while the town is being built */
  lamp(x, y, z, r, c = 0xffd58a) { this.fixed.push([x, y, z, r, c]); },
  init(scene) {
    const n = this.fixed.length + this.moving, g = new THREE.PlaneGeometry(2, 2), at = this.at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), tint = this.tint = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    g.setAttribute('at', at); g.setAttribute('tint', tint);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { glow: LAMPS.glow },
      vertexShader: 'attribute vec4 at; attribute vec3 tint; varying vec2 u; varying vec3 c; void main() { u = position.xy; vec4 p = viewMatrix * vec4(at.xyz, 1.); float d = -p.z; c = tint * smoothstep(760., 240., d); p.xyz *= 1. - min(.5, .6 / max(d, 1.)); p.xy += position.xy * at.w * (1. + d * .006); gl_Position = projectionMatrix * p; if (at.w <= 0.) gl_Position = vec4(2., 2., 2., 1.); }',
      fragmentShader: 'varying vec2 u; varying vec3 c; uniform float glow; void main() { float d = length(u), w = fwidth(d), k = .16 * smoothstep(1., 1. - w * 1.5, d) + .2 * smoothstep(.66, .66 - w * 1.5, d) + .34 * smoothstep(.34, .34 - w * 1.5, d); gl_FragColor = vec4(c * k * glow, 1.); }' });
    this.mesh = new THREE.InstancedMesh(g, m, n); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.visible = false; scene.add(this.mesh);
    this.fixed.forEach((q, i) => this.put(i, ...q));
  },
  put(i, x, y, z, r, c) { const q = hexRGB(c), a = this.at.array, t = this.tint.array; a[i * 4] = x; a[i * 4 + 1] = y; a[i * 4 + 2] = z; a[i * 4 + 3] = r; t[i * 3] = q[0]; t[i * 3 + 1] = q[1]; t[i * 3 + 2] = q[2]; },
  /* lamps on things that move are laid down afresh every frame: begin, add, end */
  begin() { this.i = 0; },
  add(x, y, z, r, c = 0xffe2a0) { if (this.i < this.moving) this.put(this.fixed.length + this.i++, x, y, z, r, c); },
  end() { for (let i = this.i; i < this.moving; i++) this.at.array[(this.fixed.length + i) * 4 + 3] = 0; this.at.needsUpdate = this.tint.needsUpdate = true; },
  /* both ends of a car: headlamps in front, two red ones behind */
  car(c, u = 1) { const b = CARLAMPS[c.v.k.shape], s = Math.sin(c.yaw), k = Math.cos(c.yaw), p = Math.tan(c.pitch || 0), at = (x, y, z, r, q) => this.add(c.x + s * z + k * x, c.y + y - p * z, c.z + k * z - s * x, r, q); [1, -1].forEach(e => { at(e * b[0], b[1], b[2], .62 * u); at(e * b[3], b[4], b[5], .3 * u, 0xff5a3a); }); }
};
const CARLAMPS = { sedan: [.47, .98, 1.98, .62, .8, -2.2], boxy: [.48, 1, 1.72, .5, .7, -2.12], truck: [.48, 1, 2.02, .8, .7, -3.16] };
