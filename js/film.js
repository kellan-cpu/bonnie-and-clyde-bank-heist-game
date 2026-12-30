'use strict';
/* The camera and the darkroom. The world is drawn into a picture with room for light far brighter than white, together with how far
   away everything is. From those two come the reflections in wet and polished things (rays walked through the picture itself), the mist and
   the shafts of light in it (rays walked through the air), the glow and the long flat streaks of an anamorphic lens, and at the end the print. */

const Film = {
  on: false, W: 0, H: 0,
  /* what each picture level gets: samples per pixel, steps for reflections, for mist, and how coarse the mist is */
  LEVELS: [null, { msaa: 0, ssr: 12, mist: 9, k: 4 }, { msaa: 2, ssr: 18, mist: 13, k: 3 }, { msaa: 4, ssr: 26, mist: 20, k: 2 }],
  init(gl) {
    const g = this.g = gl.getContext(); this.can = gl.capabilities.isWebGL2 && !!(g.getExtension('EXT_color_buffer_float') || g.getExtension('EXT_color_buffer_half_float')); Blit.half = this.can;
    if (this.can) { const s = g.getInternalformatParameter(g.RENDERBUFFER, g.RGBA16F, g.SAMPLES); this.most = s && s.length ? Math.max(...s) : 0; } Blit.init(); this.make();
  },
  make() {
    const T = () => ({ value: null }), U = this.U = { tHdr: T(), tDepth: T(), tMix: T(), tSsr: T(), tMist: T(), tGlow: T(), tShade: T(), tNoise: Noise.tex, uRange: { value: new THREE.Vector2(.4, 9000) }, uPx: { value: new THREE.Vector4() }, uInv: { value: new THREE.Matrix4() }, uProj: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Matrix4() }, uView: { value: new THREE.Matrix4() }, uShade: { value: new THREE.Matrix4() }, uShadeOn: { value: 0 }, uFrame: { value: 0 }, uMist: { value: new THREE.Vector4(0, 12, -6, 300) }, uDrift: { value: new THREE.Vector3() }, uSunC: AIR.sun, uTo: { value: new THREE.Vector3(0, 1, 0) }, uSpot: { value: new THREE.Vector4(.5, .5, 0, 0) }, uLens: { value: new THREE.Vector4(1, 1, 1, 0) }, uWalk: { value: new THREE.Vector4(18, 1.3, 13, 24) }, uWays: { value: new THREE.Vector2(0, 1) } }; /* the last two, how many steps to take and what to leave out, are numbers and not parts of the shaders, so that a change of level or of scene has nothing to build */ Object.assign(U, Water.U);
    const VIEW = `uniform vec2 uRange; uniform vec4 uPx; uniform mat4 uInv, uProj, uCam, uView; uniform float uFrame;
      vec3 eyeAt(vec2 q, float d) { vec4 p = uInv * vec4(q * 2. - 1., 1., 1.); vec3 r = p.xyz / p.w; return r * (d / -r.z); }`;
    /* half the size: the picture, and how many metres away it is */
    this.mMix = Blit.mat(`uniform sampler2D tHdr, tDepth; ${VIEW} void main() { float z = texelFetch(tDepth, ivec2(gl_FragCoord.xy) * 2, 0).r; gl_FragColor = vec4(min(textureLod(tHdr, u, 0.).rgb, vec3(40.)), uRange.x * uRange.y / (uRange.y - z * (uRange.y - uRange.x))); }`, U);
    /* reflections: only where the paint said, in the alpha it left behind, that a thing is wet or polished */
    this.mSsr = Blit.mat(`uniform sampler2D tHdr, tMix; uniform vec4 uWalk; ${AIRLIB} ${VIEW}
      void main() {
        float wet = 1. - textureLod(tHdr, u, 0.).a, d = textureLod(tMix, u, 0.).a; if (wet < .03 || d > uRange.y * .9) { gl_FragColor = vec4(0.); return; } if (d > 1500.) { gl_FragColor = vec4(0., 0., 0., 1.); return; }
        vec3 P = eyeAt(u, d), w = (uCam * vec4(P, 1.)).xyz, V = normalize(P); vec2 slope = uRoom > .5 ? vec2(0.) : slopeAt(w, length(P));
        vec3 nW = normalize(vec3(-slope.x, 1., -slope.y)), N = normalize(mat3(uView) * nW); float c = clamp(-dot(V, N), 0., 1.); vec3 R = reflect(V, N), rW = normalize(mat3(uCam) * R); if (rW.y < .003) { rW.y = .003; rW = normalize(rW); R = mat3(uView) * rW; }
        float F = wetF(c), t0 = 0., s = max(.12, d * .012), t = s * (.6 + .8 * h21(gl_FragCoord.xy + uFrame * 7.13)), ok = 0., open = 0.; vec2 q = u;
        for (int i = 0; i < int(uWalk.x); i++) {
          vec3 p = P + R * t; if (p.z > -uRange.x) break; vec4 k = uProj * vec4(p, 1.); vec2 at = k.xy / k.w * .5 + .5; if (at.x < 0. || at.x > 1. || at.y < 0. || at.y > 1.) break;
          float z = textureLod(tMix, at, 0.).a, b = -p.z - z; open = step(uRange.y * .9, z);
          if (b > 0. && b < (t - t0) * 1.5 + .35) { float lo = t0, hi = t; for (int j = 0; j < 5; j++) { float m = (lo + hi) * .5; p = P + R * m; k = uProj * vec4(p, 1.); vec2 a2 = k.xy / k.w * .5 + .5; float z2 = textureLod(tMix, a2, 0.).a; if (-p.z > z2) { hi = m; at = a2; } else lo = m; } q = at; ok = 1.; break; }
          t0 = t; t += s; s *= uWalk.y;
        }
        vec2 e = min(q, 1. - q); ok *= smoothstep(0., .07, e.x) * smoothstep(0., .07, e.y); vec4 m = textureLod(tMix, q, 0.); if (m.a > uRange.y * .9) ok = 0.;
        /* between tall buildings the paint has held most of the sky back: where this ray got out to it after all, put the rest in */
        vec3 sky = envAt(rW, .04); float held = w.z < -600. && w.x > 1200. ? townAt(w, vec3(0., 1., 0.)).y : 1.; if (ok < .01 && open > .5) { m.rgb = sky; ok = 1.; }
        float fog = hazeOf(d); if (uHaze.x <= 0. || uRoom > .5) fog = 0.;
        /* seen flat and from far off, one dot holds a hundred waves, each with a picture of its own: together they come to the sky, which is there already */
        float many = clamp(log2(max(1., d * .0019 / sqrt(clamp(-dot(normalize(w - cameraPosition), vec3(0., 1., 0.)), .012, 1.)))) / 2.6, 0., 1.);
        gl_FragColor = vec4((m.rgb - sky * held) * F * ok * (1. - fog) * (1. - many), 1.);
      }`.replace('void main', 'SLOPE\nvoid main'), airUniforms(U));
    this.mSsr.fragmentShader = this.mSsr.fragmentShader.replace('SLOPE', Water.LIB);
    /* the air: a walk from the eye to whatever stops it, asking at every step how thick the mist is and whether the sun gets there */
    this.mMist = Blit.mat(`#include <packing>
      uniform sampler2D tMix, tShade; uniform sampler3D tNoise; uniform mat4 uShade; uniform float uShadeOn; uniform vec4 uMist, uWalk; uniform vec3 uDrift, uSunC, uTo; ${AIRLIB} ${LAMPLIB} ${VIEW}
      float hg(float c, float g) { return (1. - g * g) / pow(1. + g * g - 2. * g * c, 1.5); }
      void main() {
        float d = textureLod(tMix, u, 0.).a; vec3 P = eyeAt(u, 1.), o = cameraPosition, v = mat3(uCam) * P; float l = length(v); v /= l; float far = min(d * l, uMist.w), T = 1., c = dot(v, uTo), ph = .2 * hg(c, .62) + .75 * hg(c, .1), j = h21(gl_FragCoord.xy + uFrame * 5.7); vec3 L = vec3(0.); float t0 = 0.;
        for (int i = 0; i < int(uWalk.z); i++) {
          float x = (float(i) + j) / uWalk.z, t = far * x * x, dt = max(t - t0, .01); t0 = t; vec3 p = o + v * t;
          vec4 n = textureLod(tNoise, (p + uDrift) * vec3(.0061, .02, .0061), 0.); float k = uMist.x * (.05 + exp(-max(p.y - uMist.z, 0.) / uMist.y)) * (.12 + 3.2 * smoothstep(.42, .95, n.b * .55 + n.a * .5)), s = 1.; /* it lies in banks, thick by the ground and thin above */
          if (uRoom > .5) k = uMist.x * (.6 + .8 * n.b);
          if (uShadeOn > .5) { vec4 q = uShade * vec4(p, 1.); q.xyz /= q.w; if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1. && q.z < 1.) s = step(q.z - .0015, unpackRGBAToDepth(textureLod(tShade, q.xy, 0.))); else if (uRoom > .5) s = 0.; } if (p.z < -600. && p.x > 1200.) s *= townAt(p, vec3(0.)).x;
          vec3 li = uSunC * ph * s * .34 + uAmb * .9; if (uGlow > 0.) li += lampsOn(p, vec3(0., 1., 0.)) * uGlow * 1.4;
          float e = 1. - exp(-k * dt); L += T * e * li; T *= 1. - e;
        }
        gl_FragColor = vec4(L, T);
      }`, Object.assign(airUniforms(U), lampUniforms()));
    /* only what is brighter than paper; then smaller and smaller, once round and once drawn out sideways */
    this.mBright = Blit.mat(`uniform sampler2D tMix; uniform vec4 uPx; void main() { vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec3 q = min(textureLod(tMix, u + (vec2(i & 1, i >> 1) - .5) * uPx.xy * 4., 0.).rgb, vec3(18.)); float l = max(q.r, max(q.g, q.b)); c += q * smoothstep(1.9, 5.5, l) / (1. + l * .07); } gl_FragColor = vec4(c * .25, 1.); }`, U);
    this.mDown = Blit.mat(`uniform sampler2D t; uniform vec2 s; void main() { vec3 c = textureLod(t, u, 0.).rgb * .4; c += (textureLod(t, u + s * vec2(1.4, 1.4), 0.).rgb + textureLod(t, u + s * vec2(-1.4, 1.4), 0.).rgb + textureLod(t, u + s * vec2(1.4, -1.4), 0.).rgb + textureLod(t, u - s * vec2(1.4, 1.4), 0.).rgb) * .15; gl_FragColor = vec4(c, 1.); }`, { t: T(), s: { value: new THREE.Vector2() } });
    this.mWide = Blit.mat(`uniform sampler2D t; uniform vec2 s; void main() { vec3 c = vec3(0.); for (int i = -3; i < 4; i++) c += textureLod(t, u + vec2(float(i) * 1.25 * s.x, 0.), 0.).rgb * (4. - abs(float(i))) / 16.; gl_FragColor = vec4(c, 1.); }`, { t: T(), s: { value: new THREE.Vector2() } });
    /* sun rays: from every spot, look along the line to the sun and count how much open sky there is on the way */
    this.mRays = Blit.mat(`uniform sampler2D tMix; uniform vec2 uRange; uniform vec4 uSpot, uWalk; uniform float uFrame; ${AIRLIB}
      void main() { vec2 q = u, s = (uSpot.xy - u) / uWalk.w * .92; q += s * h21(gl_FragCoord.xy + uFrame * 3.1); float a = 0., w = 1., n = 0.; for (int i = 0; i < int(uWalk.w); i++) { vec4 m = textureLod(tMix, clamp(q, .002, .998), 0.); float l = max(m.r, max(m.g, m.b)); a += w * step(uRange.y * .9, m.a) * smoothstep(1., 7., l) * (1. + min(l, 10.) * .12); n += w; w *= .965; q += s; } a /= n; gl_FragColor = vec4(vec3(a * smoothstep(.05, .8, a)), 1.); }`, airUniforms(U));
    /* everything the lens adds, put together at a quarter of the size */
    this.B = [T(), T(), T(), T()]; this.S = [T(), T(), T(), T()]; this.tRays = T();
    this.mGlow = Blit.mat(`uniform sampler2D b0, b1, b2, b3, s0, s1, s2, s3, tRays; uniform vec4 uSpot, uPx, uLens; uniform vec3 uSunC;
      vec3 soft(sampler2D t, vec2 s) { return (textureLod(t, u + s, 0.).rgb + textureLod(t, u - s, 0.).rgb + textureLod(t, u + vec2(s.x, -s.y), 0.).rgb + textureLod(t, u + vec2(-s.x, s.y), 0.).rgb) * .25; }
      void main() {
        vec2 p = uPx.xy; vec3 c = textureLod(b0, u, 0.).rgb * .3 + soft(b1, p * 5.) * .34 + soft(b2, p * 10.) * .36 + soft(b3, p * 20.) * .42;
        vec3 s = textureLod(s0, u, 0.).rgb * .22 + soft(s1, p * vec2(10., 2.)) * .36 + soft(s2, p * vec2(24., 3.)) * .5 + soft(s3, p * vec2(50., 4.)) * .62; float l = dot(s, vec3(.3, .55, .15)); s = mix(s, l * vec3(.42, .72, 1.25), .72); /* the blue of the coating */
        vec2 m = 1. - u; vec3 g = vec3(0.); for (int i = 0; i < 4; i++) { float k = i == 0 ? .34 : i == 1 ? -.42 : i == 2 ? .82 : -1.25; vec2 q = .5 + (m - .5) * k; q = mix(q, vec2(q.x, .5 + (q.y - .5)), 1.); vec2 e = abs(q - .5); float f = smoothstep(.5, .28, max(e.x, e.y)); g += max(textureLod(b2, q, 0.).rgb - 1.5, 0.) * f * (i == 0 ? vec3(.5, .8, 1.2) : i == 1 ? vec3(1.1, .7, .4) : i == 2 ? vec3(.4, .9, .8) : vec3(.9, .6, 1.)); }
        gl_FragColor = vec4(c * .62 * uLens.x + s * .8 * uLens.y + g * .05 * uLens.z + textureLod(tRays, u, 0.).r * uSpot.z * uSunC * .13, 1.);
      }`, Object.assign({ b0: this.B[0], b1: this.B[1], b2: this.B[2], b3: this.B[3], s0: this.S[0], s1: this.S[1], s2: this.S[2], s3: this.S[3], tRays: this.tRays }, U));
    /* the print */
    this.mPrint = Blit.mat(`uniform sampler2D tHdr, tDepth, tMix, tSsr, tMist, tGlow; uniform vec4 uLens; uniform vec2 uWays; ${AIRLIB} ${VIEW}
      vec3 scene(vec2 q) { return textureLod(tHdr, q, 0.).rgb; }
      float lum(vec3 c) { c = c / (1. + c); return dot(c, vec3(.35, .5, .15)); }
      /* no samples to spare at the lower levels, so jagged edges are found by eye and smoothed along their length */
      vec3 ironed(vec2 q) { vec3 m = scene(q); if (uWays.x < .5) return m;
        vec2 p = uPx.xy; float M = lum(m), a = lum(scene(q + p * vec2(-1., -1.))), b = lum(scene(q + p * vec2(1., -1.))), c = lum(scene(q + p * vec2(-1., 1.))), d = lum(scene(q + p)), lo = min(M, min(min(a, b), min(c, d))), hi = max(M, max(max(a, b), max(c, d))); if (hi - lo < max(.03, hi * .1)) return m;
        vec2 r = vec2((c + d) - (a + b), (a + c) - (b + d)); r = clamp(r / (min(abs(r.x), abs(r.y)) + max((a + b + c + d) * .03, .008)), -8., 8.) * p; vec3 A = .5 * (scene(q - r * .1667) + scene(q + r * .1667)), B = A * .5 + .25 * (scene(q - r * .5) + scene(q + r * .5)); float l = lum(B); return l < lo || l > hi ? A : B;
      }
      void main() {
        vec2 q = u - .5; float wide = uPx.z / uPx.w, r2 = q.x * q.x * 1.25 + q.y * q.y * .55; q *= 1. - uLens.w * .035 * (.36 - r2); q += .5; vec2 f = (q - .5) * r2 * .0042 * uLens.w; /* a barrel bend and a little colour at the edges, wider than tall */
        vec3 c = ironed(q); if (uLens.w > 0. && r2 > .05) { c.r = mix(c.r, scene(q + f).r, .85); c.b = mix(c.b, scene(q - f).b, .85); }
        float wet = uWays.y * (1. - textureLod(tHdr, q, 0.).a); if (wet > .02) { float p = uPx.y * 2.; vec4 s = textureLod(tSsr, q, 0.) * 1.5; for (int i = 1; i < 4; i++) { float o = p * (float(i) * 1.6 - .4), k = 1. - float(i) * .22; s += (textureLod(tSsr, q + vec2(0., o), 0.) + textureLod(tSsr, q - vec2(0., o), 0.)) * k; } c = max(c + s.rgb / max(s.a, .01) * wet, 0.); } /* ripples draw a reflection out up and down. How wet it is comes from this very spot, or the rim of a puddle goes black */
        { /* the mist was worked out small: take it from whichever small spots lie at the same distance */
          float z = texture(tDepth, q).r, d = uRange.x * uRange.y / (uRange.y - z * (uRange.y - uRange.x)); vec2 n = vec2(textureSize(tMist, 0)), g = q * n - .5, b = floor(g), e = g - b; vec4 s = vec4(0.); float w = 0.;
          for (int i = 0; i < 4; i++) { vec2 o = vec2(i & 1, i >> 1), at = (b + o + .5) / n; float k = (o.x > .5 ? e.x : 1. - e.x) * (o.y > .5 ? e.y : 1. - e.y) + .002; float dz = abs(textureLod(tMix, at, 0.).a - d) / d; k = k / (1. + dz * dz * 900.) + 1e-6; s += textureLod(tMist, at, 0.) * k; w += k; } s /= w; c = c * s.a + s.rgb; }
        c += textureLod(tGlow, q, 0.).rgb;
        float v = 1. - uLens.w * .62 * smoothstep(.1, .62, r2); c *= v; /* an oval dark edge */
        c = film(c); float l = dot(c, vec3(.3, .55, .15)); c += (h21(gl_FragCoord.xy + fract(uFrame * .137) * 617.) - .5) * (.012 + .022 * uLens.w * (1. - l) * smoothstep(0., .2, l));
        gl_FragColor = vec4(c, 1.);
      }`, airUniforms(U));
  },
  /* its shaders */
  shaders() { return [this.mMix, this.mSsr, this.mMist, this.mBright, this.mDown, this.mWide, this.mRays, this.mGlow, this.mPrint]; },
  /* throw the old pictures away and set up new ones for this size and level */
  fit(w, h, level) {
    w = Math.max(16, w | 0); h = Math.max(16, h | 0); const L = this.LEVELS[level]; this.on = !!(this.can && L); if (!this.on || (this.W === w && this.H === h && this.level === level)) return; this.drop(); this.W = w; this.H = h; this.level = level;
    const N = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }, dt = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); dt.minFilter = dt.magFilter = THREE.NearestFilter; const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2);
    this.hdr = Blit.target(w, h, { depthBuffer: true, depthTexture: dt, samples: Math.min(L.msaa, this.most) }); this.mix = Blit.target(hw, hh); this.ssr = Blit.target(hw, hh); this.mist = Blit.target(w / L.k, h / L.k); this.rays = Blit.target(w / 4, h / 4); this.glow = Blit.target(w / 4, h / 4);
    this.bl = [4, 8, 16, 32].map(k => Blit.target(w / k, h / k)); this.st = [8, 24, 64, 160].map(k => Blit.target(w / k, h / 8)); this.all = [this.hdr, this.mix, this.ssr, this.mist, this.rays, this.glow, ...this.bl, ...this.st];
    const U = this.U; U.tHdr.value = this.hdr.texture; U.tDepth.value = dt; U.tMix.value = this.mix.texture; U.tSsr.value = this.ssr.texture; U.tMist.value = this.mist.texture; U.tGlow.value = this.glow.texture; this.tRays.value = this.rays.texture; this.bl.forEach((t, i) => { this.B[i].value = t.texture; }); this.st.forEach((t, i) => { this.S[i].value = t.texture; }); U.uPx.value.set(1 / w, 1 / h, w, h);
    U.uWalk.value.set(L.ssr, L.ssr > 20 ? 1.27 : L.ssr > 14 ? 1.4 : 1.62, L.mist, level > 2 ? 30 : level > 1 ? 22 : 16); U.uWays.value.x = L.msaa ? 0 : 1;
  },
  drop() { if (this.all) this.all.forEach(t => t.dispose()); if (this.U.tDepth.value) this.U.tDepth.value.dispose(); this.all = null; this.W = this.H = 0; },

  /* one picture of a scene, onto the page. air: the scene that holds smoke and dust. o: {sun: the light that casts shadows, room, mist, view: [x, y, w, h] on the page} */
  draw(gl, scene, cam, air, o = {}) {
    const n = AIR; const R = o.room, was = R && [n.at.value, n.sun.value, n.amb.value, this.U.uMist.value]; n.room.value = R ? 1 : 0; if (R) { n.at.value = R.at; n.sun.value = R.sun; n.amb.value = R.amb; this.U.uMist.value = R.mist; if (R.back !== undefined) scene.background.set(R.back); if (R.back !== undefined && this.on) scene.background.convertSRGBToLinear(); } this.U.uFrame.value = (this.U.uFrame.value + 1) % 512;
    if (!this.on) { n.out.value = 1; gl.setRenderTarget(null); if (o.view) gl.setViewport(...o.view); gl.render(scene, cam); if (air) { air.traverse(q => { if (q.material && q.material.uniforms && q.material.uniforms.uSoft) { q.material.uniforms.uSoft.value = 0; q.material.blendSrcAlpha = THREE.OneFactor; } }); gl.autoClear = false; gl.render(air, cam); gl.autoClear = true; } if (R) [n.at.value, n.sun.value, n.amb.value, this.U.uMist.value] = was; return; }
    const U = this.U, sh = gl.shadowMap, tm = AIR.time.value; U.uDrift.value.set(tm * 1.5, tm * -.05, tm * -.9); n.out.value = 0; gl.setRenderTarget(this.hdr); gl.render(scene, cam); sh.autoUpdate = false; const auto = gl.autoClear;
    U.uRange.value.set(cam.near, cam.far); U.uInv.value.copy(cam.projectionMatrixInverse); U.uProj.value.copy(cam.projectionMatrix); U.uCam.value.copy(cam.matrixWorld); U.uView.value.copy(cam.matrixWorldInverse); Blit.cam.position.copy(cam.position); Blit.cam.updateMatrixWorld();
    Blit.run(gl, this.mMix, this.mix); gl.autoClear = false; const wet = o.wet !== false; if (wet) Blit.run(gl, this.mSsr, this.ssr); U.uWays.value.y = wet ? 1 : 0;
    const s = o.sun; U.uShadeOn.value = s && s.castShadow && s.shadow.map ? 1 : 0; if (U.uShadeOn.value) { U.tShade.value = s.shadow.map.texture; U.uShade.value.copy(s.shadow.matrix); }
    U.uTo.value.copy(n.at.value); Blit.run(gl, this.mMist, this.mist);
    if (air) { air.traverse(q => { const m = q.material; if (m && m.uniforms && m.uniforms.uSoft) { m.uniforms.uSoft.value = 1; m.blendSrcAlpha = THREE.ZeroFactor; m.uniforms.tMix.value = this.mix.texture; m.uniforms.uSize.value.set(this.mist.width, this.mist.height); } }); gl.setRenderTarget(this.mist); gl.render(air, cam); }
    /* where the sun stands in the picture, and how much of it to spread */
    const p = _film.copy(AIR.at.value).multiplyScalar(1000).add(cam.position).project(cam), f = _film2.set(0, 0, -1).transformDirection(cam.matrixWorld).dot(AIR.at.value), off = Math.max(Math.abs(p.x), Math.abs(p.y)); U.uSpot.value.set(p.x * .5 + .5, p.y * .5 + .5, o.room || f < .15 ? 0 : (o.rays === undefined ? 1 : o.rays) * smooth(.15, .5, f) * (1 - smooth(1, 2.1, off)), 0);
    U.uLens.value.w = Cut.on && !o.view ? 1 : 0; U.uLens.value.z = U.uSpot.value.z * smooth(.8, 2, n.sun.value.x); /* only the sun is strong enough to leave spots in the glass */
    if (U.uSpot.value.z > .01) Blit.run(gl, this.mRays, this.rays);
    Blit.run(gl, this.mBright, this.bl[0]); const go = (m, a, b) => { m.uniforms.t.value = a.texture; m.uniforms.s.value.set(1 / a.width, 1 / a.height); Blit.run(gl, m, b); }; for (let i = 1; i < 4; i++) go(this.mDown, this.bl[i - 1], this.bl[i]); go(this.mWide, this.bl[0], this.st[0]); for (let i = 1; i < 4; i++) go(this.mWide, this.st[i - 1], this.st[i]);
    Blit.run(gl, this.mGlow, this.glow); gl.setRenderTarget(null); if (o.view) gl.setViewport(...o.view); Blit.run(gl, this.mPrint, null); gl.autoClear = auto; sh.autoUpdate = true; if (R) [n.at.value, n.sun.value, n.amb.value, this.U.uMist.value] = was;
  }
};
const _film = new THREE.Vector3(), _film2 = new THREE.Vector3();
