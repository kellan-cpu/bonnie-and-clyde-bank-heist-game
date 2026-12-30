'use strict';
/* Morning, evening and night, and the first light the title is seen in, with the sun coming up behind the city. The job itself always happens in the morning, as it did;
   free driving can be done at any of the three.
   sky: ten colours from the horizon by the sun to the far side. at: where the sun or moon is seen. dir: where its light comes from, a little steeper, so that roads do not lie in shadow.
   The rest are amounts of light, and 1 is about what a sheet of paper gives back in shade. */
const DAYS = {
  dawn: {
    sky: [0xffd07a, 0xffb866, 0xf99f66, 0xe88c76, 0xc88893, 0x9c87a6, 0x7488ad, 0x5585a9, 0x3f779b, 0x2e648a], gain: .95, at: [.87, .115, -.47], disc: [.0135, 46], face: [1, .8, .5], halo: [.8, .44, .18],
    cloud: [2.6, 1.55, .78], shade: [.4, .4, .5], cover: .24, off: [9000, -4000], ground: [.2, .17, .12], hemi: [[.6, .62, .72], [.34, .27, .18]], sun: [2.9, 1.82, .9], dir: [.85, .3, -.44], haze: [1 / 6500, 1.2], mist: [.0006, 14, -6, 1600], amb: [.39, .41, .52], sign: 0xefe0c4, glow: 0, moon: 0, expo: .69
  },
  morning: {
    sky: [0xfff0bd, 0xfae2a6, 0xefd8a4, 0xd8d6b4, 0xb6d0c2, 0x93c5c8, 0x74b4c4, 0x59a0b9, 0x448ba9, 0x337697], gain: 1.12, at: [.86, .235, .47], disc: [.0125, 60], face: [1, .93, .74], halo: [.8, .64, .38],
    cloud: [3.1, 2.75, 2.15], shade: [.8, .87, .94], cover: .2, ground: [.27, .24, .15], hemi: [[.68, .74, .78], [.42, .35, .22]], sun: [2.75, 2.28, 1.58], dir: [.74, .5, .42], haze: [1 / 6000, 1.25], mist: [.00018, 12, -4, 900], amb: [.54, .6, .64], sign: 0xefe9da, glow: 0, moon: 0, expo: .62
  },
  evening: {
    sky: [0xffd07a, 0xfdb35f, 0xf6955a, 0xe87d5f, 0xd06d6c, 0xad667a, 0x866486, 0x64618a, 0x4b5b86, 0x374f7a], gain: 1, at: [-.955, .105, .28], disc: [.0145, 38], face: [1, .62, .26], halo: [1.6, .7, .24],
    cloud: [3.2, 1.5, .62], shade: [.42, .32, .42], cover: .54, ground: [.2, .12, .1], hemi: [[.56, .42, .52], [.3, .19, .16]], sun: [2.7, 1.25, .46], dir: [-.84, .34, .42], haze: [1 / 2500, 1.2], mist: [.0007, 13, -4, 900], amb: [.42, .31, .36], sign: 0xf2c9a4, glow: .72, moon: 0, expo: .8
  },
  night: {
    sky: [0x54728a, 0x44637f, 0x385774, 0x2e4b69, 0x26405e, 0x1f3754, 0x192e4a, 0x142641, 0x101f38, 0x0c192f], gain: .8, at: [.5, .4, .77], disc: [.0195, 5.5], face: [.95, .97, 1], halo: [.16, .22, .32],
    cloud: [.2, .27, .4], shade: [.022, .035, .062], cover: .46, ground: [.016, .02, .032], hemi: [[.07, .11, .2], [.035, .045, .07]], sun: [.24, .34, .58], dir: [.42, .68, .6], haze: [1 / 2700, 1.2], mist: [.0016, 14, -4, 700], amb: [.032, .05, .085], sign: 0x9fb2bd, glow: 1, moon: 1, expo: 1.15
  }
};

const Day = {
  name: 'morning', k: 1, now: null,
  flat(d) { const c = (h, g = 1) => rgbOf(h).map(v => Math.pow(v, 2.2) * g); return [...d.sky.flatMap(h => c(h, d.gain)), ...d.at, ...d.disc, ...d.face, ...d.halo, ...d.cloud, ...d.shade, d.cover, ...d.ground, ...d.hemi[0], ...d.hemi[1], ...d.sun, ...d.dir, ...d.haze, ...d.mist, ...d.amb, ...c(d.sign), d.glow, d.moon, d.expo]; },
  /* at once, or over so many seconds */
  set(name, sec = 0) { if (!DAYS[name]) name = 'morning'; const same = this.name === name && this.k >= 1; this.name = name; this.to = this.flat(DAYS[name]); if (!sec || !this.now) { this.k = 1; Sky.off.set(...(DAYS[name].off || [5200, 900])); this.apply(this.to); if (!same) Sky.fresh = true; } else { this.from = this.now.slice(); this.k = 0; this.rate = 1 / sec; } },
  step(dt) { LAMPS.clock.value = (LAMPS.clock.value + dt) % 600; if (this.k >= 1) return; this.k = Math.min(1, this.k + dt * this.rate); const t = this.k * this.k * (3 - 2 * this.k); this.apply(this.to.map((v, i) => lerp(this.from[i], v, t))); Sky.dirty = true; if (this.k >= 1) Sky.turn(); },
  apply(a) {
    this.now = a; let i = 0; const n = () => a[i++], v3 = v => v.set(n(), n(), n()), S = Sky.U, W = World, light = (l, x, y, z) => { const m = Math.max(x, y, z, 1e-6); l.color.setRGB(x / m, y / m, z / m); l.intensity = m; };
    S.uC.value.forEach(v3); v3(AIR.at.value).normalize(); S.uDisc.value.set(n(), n(), 0); v3(S.uFace.value); v3(S.uHalo.value); v3(S.uCloudS.value); v3(S.uCloudA.value); Sky.cover = n(); v3(AIR.ground.value);
    W.hemi.color.setRGB(n(), n(), n()); W.hemi.groundColor.setRGB(n(), n(), n()); W.hemi.intensity = 1; const s = v3(AIR.sun.value); light(W.sun, s.x, s.y, s.z); v3(W.dir).normalize(); AIR.haze.value.set(n(), n(), 0, 0); Film.U.uMist.value.set(n(), n(), n(), n()); v3(AIR.amb.value); Signs.plain.color.setRGB(n(), n(), n());
    if (this.k >= 1 || (this.casts = (this.casts || 0) + 1) % 5 === 0) City.cast(W.dir);
    { const q = AIR.amb.value, k = Math.min(1, (q.x + q.y + q.z) / 1.6); (W.wires || []).forEach(([m, c]) => m.color.copy(c).multiplyScalar(k)); } LAMPS.glow.value = n(); S.uMoon.value = n(); AIR.expo.value = this.expo = n(); Glow.mesh.visible = LAMPS.glow.value > .01;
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
const _view = new THREE.Frustum(), _proj = new THREE.Matrix4(), _ball = new THREE.Sphere();

/* ---------- halos round the lamps: the light a lamp leaves in damp air ---------- */
const Glow = {
  fixed: [], moving: 26, i: 0,
  /* a lamp that never moves; called while the town is being built */
  lamp(x, y, z, r, c = 0xffd58a) { this.fixed.push([x, y, z, r, c]); },
  init(scene) {
    const n = this.fixed.length + this.moving, g = new THREE.PlaneGeometry(2, 2), at = this.at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), tint = this.tint = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    g.setAttribute('at', at); g.setAttribute('tint', tint);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { glow: LAMPS.glow, uOut: AIR.out },
      vertexShader: 'attribute vec4 at; attribute vec3 tint; varying vec2 u; varying vec3 c; void main() { u = position.xy; vec4 p = viewMatrix * vec4(at.xyz, 1.); float d = -p.z; c = tint * smoothstep(1500., 500., d); p.xyz *= 1. - min(.5, .6 / max(d, 1.)); p.xy += position.xy * at.w * (1.3 + d * .006); gl_Position = projectionMatrix * p; if (at.w <= 0.) gl_Position = vec4(2., 2., 2., 1.); }',
      fragmentShader: 'varying vec2 u; varying vec3 c; uniform float glow, uOut; void main() { float d = min(1., length(u)), k = (1. - d) * (1. - d); gl_FragColor = vec4(c * (.34 * k * k + .09 * k) * glow * (uOut > .5 ? 1. : 1.25), 1.); }' });
    this.mesh = new THREE.InstancedMesh(g, m, n); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.visible = false; scene.add(this.mesh);
    this.fixed.forEach((q, i) => this.put(i, ...q));
  },
  put(i, x, y, z, r, c) { const q = rgbOf(c), a = this.at.array, t = this.tint.array; a[i * 4] = x; a[i * 4 + 1] = y; a[i * 4 + 2] = z; a[i * 4 + 3] = r; for (let k = 0; k < 3; k++) t[i * 3 + k] = Math.pow(q[k], 2.2); },
  /* lamps on things that move are laid down afresh every frame: begin, add, end */
  begin() { this.i = 0; },
  add(x, y, z, r, c = 0xffe2a0) { if (this.i < this.moving) this.put(this.fixed.length + this.i++, x, y, z, r, c); },
  end() { for (let i = this.i; i < this.moving; i++) this.at.array[(this.fixed.length + i) * 4 + 3] = 0; const o = this.fixed.length, n = this.moving; Object.assign(this.at.updateRange, { offset: o * 4, count: n * 4 }); Object.assign(this.tint.updateRange, { offset: o * 3, count: n * 3 }); this.at.needsUpdate = this.tint.needsUpdate = true; },
  /* both ends of a car: headlamps in front, two red ones behind */
  car(c, u = 1) { const b = CARLAMPS[c.v.k.shape], s = Math.sin(c.yaw), k = Math.cos(c.yaw), p = Math.tan(c.pitch || 0), at = (x, y, z, r, q) => this.add(c.x + s * z + k * x, c.y + y - p * z, c.z + k * z - s * x, r, q); [1, -1].forEach(e => { at(e * b[0], b[1], b[2], .62 * u); at(e * b[3], b[4], b[5], .3 * u, 0xff5a3a); }); }
};
const CARLAMPS = { sedan: [.47, .98, 1.98, .62, .8, -2.2], boxy: [.48, 1, 1.72, .5, .7, -2.12], truck: [.48, 1, 2.02, .8, .7, -3.16] };
