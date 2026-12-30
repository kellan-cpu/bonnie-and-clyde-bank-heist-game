'use strict';
/* The sky: ten colours from the horizon to the top, a sun or a moon that is far brighter than anything it lights, and volumetric
   clouds. The clouds are a real layer of vapor between 1,000 and 3,000 metres: the graphics card walks through it a little at a time,
   measures how much sun reaches each spot, and paints what it finds into a picture of the whole sky. While one picture is on show the
   next is being made, a tile or two in every frame, so the clouds go on growing and drifting and cost next to nothing. */

/* ---------- whole pictures drawn by the graphics card ---------- */
const Blit = {
  init() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.tri = g; this.mesh = new THREE.Mesh(g); this.mesh.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.mesh); this.cam = new THREE.Camera(); },
  mat(frag, uniforms = {}, o = {}) { return new THREE.ShaderMaterial(Object.assign({ uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: 'varying vec2 u; void main() { u = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'precision highp sampler3D; varying vec2 u;\n' + frag }, o)); },
  run(gl, mat, rt = null, layer = 0) { this.mesh.material = mat; gl.setRenderTarget(rt, layer); gl.render(this.sc, this.cam); },
  target(w, h, o = {}) { const t = new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), Object.assign({ depthBuffer: false, type: Blit.half ? THREE.HalfFloatType : THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }, o)); t.texture.generateMipmaps = !!o.mips; return t; },
  half: true
};

/* ---------- a block of noise that repeats: billows, cells, smoke and slow weather, one in each channel ---------- */
const Noise = {
  N: 64, tex: { value: null },
  paint() {
    this.z = { value: 0 }; this.mat = Blit.mat(`uniform float z;
      vec3 h33(ivec3 p, int n) { p = ((p % n) + n) % n; uvec3 v = uvec3(p + n * 7) * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return vec3(v) * (1. / 4294967295.); }
      float cells(vec3 p, int n) { p *= float(n); ivec3 i = ivec3(floor(p)); vec3 f = fract(p); float d = 9.; for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) for (int w = -1; w < 2; w++) { ivec3 o = ivec3(x, y, w); vec3 r = vec3(o) + h33(i + o, n) - f; d = min(d, dot(r, r)); } return clamp(1. - sqrt(d), 0., 1.); }
      float grad(ivec3 i, vec3 f, int n) { return dot(h33(i, n) * 2. - 1., f); }
      float smoke(vec3 p, int n) { p *= float(n); ivec3 i = ivec3(floor(p)); vec3 f = fract(p), w = f * f * f * (f * (f * 6. - 15.) + 10.); ivec2 o = ivec2(0, 1);
        return mix(mix(mix(grad(i, f, n), grad(i + o.yxx, f - vec3(1, 0, 0), n), w.x), mix(grad(i + o.xyx, f - vec3(0, 1, 0), n), grad(i + o.yyx, f - vec3(1, 1, 0), n), w.x), w.y), mix(mix(grad(i + o.xxy, f - vec3(0, 0, 1), n), grad(i + o.yxy, f - vec3(1, 0, 1), n), w.x), mix(grad(i + o.xyy, f - vec3(0, 1, 1), n), grad(i + o.yyy, f - 1., n), w.x), w.y), w.z); }
      float fbm(vec3 p, int n) { return smoke(p, n) + .5 * smoke(p, n * 2) + .25 * smoke(p, n * 4) + .125 * smoke(p, n * 8); }
      void main() { vec3 p = vec3(u, z); float s = .5 + .75 * fbm(p, 4), a = cells(p, 4), b = cells(p, 8), c = cells(p, 16), w = a * .625 + b * .25 + c * .125;
        gl_FragColor = clamp(vec4(mix(s, 1., w) - .55 * (1. - w), w * 1.25, s, .5 + .85 * (smoke(p, 2) + .5 * smoke(p, 5) + .25 * smoke(p, 9))), 0., 1.); }`, { z: this.z });
  },
  bake(gl) {
    const n = this.N, rt = this.rt = new THREE.WebGL3DRenderTarget(n, n, n), t = rt.texture; rt.depthBuffer = false; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false;
    for (let i = 0; i < n; i++) { this.z.value = (i + .5) / n; Blit.run(gl, this.mat, rt, i); } gl.setRenderTarget(null); this.tex.value = t; this.mat.dispose();
  }
};

const Sky = {
  U: {
    uC: { value: Array.from({ length: 10 }, () => new THREE.Vector3(.5, .5, .4)) }, uHalo: { value: new THREE.Vector3(1, .9, .6) }, uFace: { value: new THREE.Vector3(1, .98, .9) }, uDisc: { value: new THREE.Vector3(.0125, 60, 0) }, uMoon: { value: 0 },
    uCloudS: { value: new THREE.Vector3(1, 1, 1) }, uCloudA: { value: new THREE.Vector3(.4, .4, .4) }, uCa: { value: null }, uCb: { value: null }, uCt: { value: new THREE.Vector4(0, 0, 0, 0) }, uWind: { value: new THREE.Vector2(9, -5) }
  },
  /* what a ray going that way meets, once it is past everything on the ground */
  LIB: `
    uniform vec3 uC[10]; uniform vec3 uHalo, uCloudS, uCloudA; uniform sampler2D uCa, uCb; uniform vec4 uCt; uniform vec2 uWind;
    vec3 skyBare(vec3 v) { float e = max(v.y, 0.), k = clamp(dot(v, uAt), -1., 1.), t = clamp(.8 * pow(e, .72) + .23 * min(acos(k), 1.7) - .05, 0., 1.) * 9.; int i = int(t); vec3 c = mix(uC[i], uC[min(i + 1, 9)], t - float(i)); k = max(k, 0.); return c + uHalo * (.16 * pow(k, 5.) + .5 * pow(k, 48.) + 1.6 * pow(k, 700.)); }
    vec2 cloudUV(vec3 v, float ago) { float y = v.y * 9e5, t = sqrt(y * y + 2. * 9e5 * 1700. + 2.89e6) - y; vec3 p = v * t; p.xz -= uWind * ago; return skyUV(normalize(p)); }
    /* rgb: sunlight caught, skylight caught, how much of it the distance took back; a: how much sky it hides */
    vec4 cloudsAt(vec3 v) { if (uCt.w < .5 || v.y < .004) return vec4(0.); vec4 a = textureLod(uCa, cloudUV(v, uCt.y), 0.), b = textureLod(uCb, cloudUV(v, uCt.z), 0.); return mix(a, b, uCt.x) * smoothstep(.004, .03, v.y); }
    vec3 skyAt(vec3 v, out float open) { vec3 c = skyBare(v); vec4 k = cloudsAt(v); open = 1. - k.a; return c * (1. - k.a + k.b) + uCloudS * k.r * 2. + uCloudA * k.g; }`,

  build(gl, scene) {
    /* the dome: one triangle at the very back of the picture */
    const m = new THREE.ShaderMaterial({ uniforms: airUniforms(this.U), depthWrite: false, depthFunc: THREE.LessEqualDepth,
      vertexShader: 'varying vec3 d; void main() { vec4 q = inverse(projectionMatrix) * vec4(position.xy, 1., 1.); d = (inverse(viewMatrix) * vec4(q.xyz / q.w, 0.)).xyz; gl_Position = vec4(position.xy, 1., 1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 uFace, uDisc; uniform float uMoon; ${AIRLIB} ${this.LIB}
        float hs(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
        void main() {
          vec3 v = normalize(d); float open; vec3 c = skyAt(v, open); float a = acos(clamp(dot(v, uAt), -1., 1.)), s = max(fwidth(a), 1e-5);
          if (uMoon > 0.) { vec3 g = v * 90., k = floor(g); float h = hs(k), z = length(fwidth(g)); if (h > .82) { float r = .07 + .1 * fract(h * 57.), q = length(g - k - .3 - .4 * vec3(hs(k + 11.), hs(k + 23.), hs(k + 37.))); c += open * uMoon * vec3(.8, .9, 1.) * smoothstep(max(r, z) , 0., q) * smoothstep(.01, .3, v.y) * (.08 + 1.5 * pow(fract(h * 91.), 6.)) * (.8 + .2 * sin(uTime * 3. + h * 900.)); } }
          vec3 x = normalize(cross(uAt, vec3(0., 1., 0.))), y = cross(x, uAt); vec2 m = vec2(dot(v, x), dot(v, y)) / uDisc.x; float marks = min(min(length(m - vec2(-.3, .32)) - .3, length(m - vec2(.28, .02)) - .24), min(length(m - vec2(-.1, -.42)) - .2, length(m - vec2(.42, .5)) - .13));
          c += uFace * uDisc.y * smoothstep(uDisc.x + s, uDisc.x - s, a) * open * mix(1., .72 + .28 * smoothstep(-.12, .12, marks), uMoon);
          float grain = (h21(gl_FragCoord.xy + fract(uTime) * 91.) - .5) / 255.; gl_FragColor = vec4(develop(c) + grain * uOut, 1.);
        }` });
    this.dome = new THREE.Mesh(Blit.tri, m); this.dome.frustumCulled = false; this.dome.renderOrder = 1; scene.add(this.dome);
    /* the same sky, small and blurred step by step, for everything that shines */
    this.env = Blit.target(256, 64, { minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, mips: 1 }); this.env.texture.generateMipmaps = true; AIR.sky.value = this.env.texture;
    this.envMat = Blit.mat(`${AIRLIB} ${this.LIB} void main() { float a = (u.x - .5) * 6.2831853, y = u.y * u.y, r = sqrt(max(0., 1. - y * y)), o; vec3 c = skyAt(vec3(cos(a) * r, y, sin(a) * r), o); gl_FragColor = vec4(min(c, vec3(24.)), 1.); }`, airUniforms(this.U));
    /* the walk through the cloud layer */
    this.march = Blit.mat(`uniform sampler3D uN; uniform vec2 uOff; uniform vec3 uTo; uniform vec4 uHow; ${AIRLIB}
      const float R = 9e5, H0 = 1000., H1 = 3000.;
      float shell(float y, float h) { float q = y * R; return sqrt(q * q + 2. * R * h + h * h) - q; }
      float thick(vec3 p, float h, bool fine) {
        vec3 q = vec3(p.x + uOff.x, p.y, p.z + uOff.y); float w = textureLod(uN, vec3(q.x / 36000., .31, q.z / 36000.), 0.).a, w2 = textureLod(uN, vec3(q.z / 11000., .77, q.x / 11000.), 0.).a;
        float cover = clamp((w - .5) * 1.5 + (w2 - .5) * 1.7 + uHow.x, 0., .94), top = .3 + .7 * cover, f = h / top; if (cover < .02 || f > 1.) return 0.;
        float shape = smoothstep(0., .09, f) * (1. - f * f * f), s = textureLod(uN, vec3(q.x, h * 2600., q.z) / 6400., 0.).r, d = s * shape - (1. - cover * .86) * .92;
        if (d <= -.06) return 0.; if (fine) d -= (1. - textureLod(uN, vec3(q.x, h * 2400., q.z) / 1500. + .37, 0.).g) * mix(.2, .1, f) - .03; return clamp(d * 5.5, 0., 1.);
      }
      float hg(float c, float g) { return (1. - g * g) / pow(1. + g * g - 2. * g * c, 1.5); }
      void main() {
        float a = (u.x - .5) * 6.2831853, y = u.y * u.y, r = sqrt(max(0., 1. - y * y)); vec3 v = vec3(cos(a) * r, y, sin(a) * r);
        float t0 = shell(y, H0), t1 = shell(y, H1), len = min(t1 - t0, 16000.), n = uHow.y, dt = len / n, t = t0 + dt * h21(gl_FragCoord.xy), T = 1., S = 0., A = 0., F = 0.;
        float c = dot(v, uTo), ph = min(.42 * hg(c, .55) + .36 * hg(c, -.2) + .3, 2.3);
        for (float i = 0.; i < n; i++) {
          vec3 p = v * t; float alt = t * y + t * t * r * r / (2. * R), h = (alt - H0) / (H1 - H0), d = h < 0. || h > 1. ? 0. : thick(p, h, true);
          if (d > .004) {
            float l = 0., s = 70., q = 0.; for (float k = 0.; k < uHow.z; k++) { q += s; float hh = h + uTo.y * q / (H1 - H0); if (hh > 1.) break; l += thick(p + uTo * q, hh, false) * s; s *= 1.75; }
            float e = 1. - exp(-d * dt * .011), sun = (exp(-l * .0085) * .72 + .28 * exp(-l * .0014)) * (1. - .55 * exp(-d * 2.4) * (1. - max(c, 0.))) * ph, w = T * e, far = 1. - exp(-pow(t / 26000., 1.4));
            S += w * sun * (1. - far); A += w * (.42 + .75 * h + .5 * (1. - d)) * (1. - far); F += w * far; T *= 1. - e; if (T < .015) { T = 0.; break; }
          }
          t += dt;
        }
        gl_FragColor = vec4(S * .5, A, F, 1. - T);
      }`, airUniforms({ uN: Noise.tex, uOff: { value: new THREE.Vector2(5200, 900) }, uTo: { value: new THREE.Vector3(0, 1, 0) }, uHow: { value: new THREE.Vector4(.5, 40, 5, 0) } }));
    this.maps = [null, null]; this.now = 0; this.fresh = true; this.size(1024, 256, 40);
  },
  /* how large the picture of the clouds is, and how many steps each ray takes */
  size(w, h, steps) {
    this.march.uniforms.uHow.value.y = steps; if (this.w === w) return; this.w = w; this.h = h;
    if (!this.fresh && this.tile < this.tiles) this.begin(1 - this.now); /* the one on show stays up until the next, of the new size, is finished: painting all of it at once would hold up the game */
  },
  tiles: 96, t: 0, cover: .5, off: new THREE.Vector2(5200, 900),
  /* all of it at once: behind the loading bar, and when the hour is changed at a stroke */
  whole(gl) { if (!this.march) return; const U = this.U; this.begin(0); this.paint(gl, 0, 0, this.tiles); U.uCa.value = U.uCb.value = this.maps[0].texture; this.born = [this.t, this.t]; this.now = 0; U.uCt.value.set(0, 0, 0, 1); this.fresh = false; this.begin(1); this.compose(gl); },
  begin(i) { let m = this.maps[i]; if (!m || m.width !== this.w) { if (m) m.dispose(); m = this.maps[i] = Blit.target(this.w, this.h, { type: THREE.UnsignedByteType, wrapS: THREE.RepeatWrapping }); m.scissorTest = true; } this.on = i; this.tile = 0; this.march.uniforms.uHow.value.x = this.cover; this.march.uniforms.uTo.value.copy(AIR.at.value).setY(Math.max(.16, AIR.at.value.y)).normalize(); this.march.uniforms.uOff.value.copy(this.off).addScaledVector(this.U.uWind.value, -this.t); this.start = this.t; },
  paint(gl, i, a, b) {
    const m = this.maps[i], N = 16, M = this.tiles / N, auto = gl.autoClear, sh = gl.shadowMap.autoUpdate; gl.autoClear = false; gl.shadowMap.autoUpdate = false;
    for (let k = a; k < b; k++) { const x = k % N, y = k / N | 0, x0 = Math.round(x * this.w / N), y0 = Math.round(y * this.h / M); m.scissor.set(x0, y0, Math.round((x + 1) * this.w / N) - x0, Math.round((y + 1) * this.h / M) - y0); Blit.run(gl, this.march, m); }
    gl.setRenderTarget(null); gl.autoClear = auto; gl.shadowMap.autoUpdate = sh;
  },
  compose(gl) { const sh = gl.shadowMap.autoUpdate; gl.shadowMap.autoUpdate = false; Blit.run(gl, this.envMat, this.env); gl.setRenderTarget(null); gl.shadowMap.autoUpdate = sh; },
  /* another hour, another sun: throw away what is half done */
  turn() { this.dirty = true; if (this.march) { this.hurry = 1; if (!this.fresh && this.tile <= this.tiles && !(this.fade > 0 && this.tile >= this.tiles)) this.begin(1 - this.now); } },
  /* once a frame: a few tiles of the next picture; when it is finished the two change places, slowly */
  step(gl, dt, per = 1) {
    if (!this.march) return; if (this.fresh) return this.whole(gl); const c = this.U.uCt.value; this.t += dt; this.count = (this.count || 0) + 1; const from = this.now, to = 1 - from;
    if (this.hurry > 0) per = Math.max(per, 6); /* the sun has moved: catch up */
    if (this.tile < this.tiles) { this.paint(gl, to, this.tile, Math.min(this.tiles, this.tile + per)); this.tile += per; if (this.tile >= this.tiles) { this.born[to] = this.start; this.fade = 0; } }
    else { this.fade = Math.min(1, this.fade + dt / (this.hurry > 0 ? .8 : 4)); if (this.fade >= 1) this.hurry = 0; if (this.fade >= 1) { this.now = to; this.begin(from); } }
    /* map 0 is always a, map 1 always b */
    const k = this.tile < this.tiles ? 0 : this.fade * this.fade * (3 - 2 * this.fade); this.U.uCa.value = this.maps[0].texture; this.U.uCb.value = this.maps[1].texture; c.set(this.now === 0 ? k : 1 - k, this.t - this.born[0], this.t - this.born[1], 1);
    if (this.dirty || this.count % 24 === 0) { this.dirty = false; this.compose(gl); }
  }
};
