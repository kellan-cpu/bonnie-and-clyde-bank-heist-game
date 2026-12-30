'use strict';
/* Light, air and paint. Every surface in the game is one physically based material: a colour, how rough it is, how much
   metal is in it, and how it is laid (courses of brick, lapped boards, shingles, grain). What a thing is made of travels
   with its colour: see made() in util.js. Light is worked out in linear units and may be far brighter than the screen can
   show; film() turns it into what a camera would have kept, at the very end. */

/* ---------- what every shader has to know about the hour, the sky and the air. Day fills it in, Sky paints the picture of the sky ---------- */
const AIR = {
  out: { value: 0 }, /* 1 while a picture goes straight to the screen, so the paint has to develop itself */
  sky: { value: null }, lods: { value: 5 }, /* the whole sky as one picture: sharp at level 0, more and more blurred above it, which is what shiny and dull things reflect */
  ground: { value: new THREE.Vector3(.3, .26, .16) }, /* what a thing facing down reflects */
  at: { value: new THREE.Vector3(.86, .2, .47).normalize() }, sun: { value: new THREE.Vector3(3, 2.5, 1.7) }, amb: { value: new THREE.Vector3(.5, .55, .6) }, /* where the sun is seen, its light, and the light of the open sky */
  haze: { value: new THREE.Vector4(1 / 2600, 1.15, 0, 0) }, /* how soon the distance goes pale */
  room: { value: 0 }, expo: { value: .8 }, fine: { value: 1 }, time: { value: 0 },
  town: { value: null }, townK: { value: new THREE.Vector4(0, 0, 1, 0) } /* sun and shade in the streets of the city: see City.cast */,
  cars: { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, 1e5, 0, 2)) } /* the cars nearest the camera, x, z, heading and half the length: it is darker underneath them, sun or no sun */
};
const airUniforms = (own = {}) => Object.assign({ uOut: AIR.out, uSky: AIR.sky, uLods: AIR.lods, uGround: AIR.ground, uAt: AIR.at, uSun: AIR.sun, uAmb: AIR.amb, uHaze: AIR.haze, uRoom: AIR.room, uExpo: AIR.expo, uFine: AIR.fine, uTime: AIR.time, uTown: AIR.town, uTownK: AIR.townK, uCars: AIR.cars }, own);

const AIRLIB = `
  uniform float uOut, uLods, uRoom, uExpo, uFine, uTime; uniform sampler2D uSky, uTown; uniform vec4 uTownK, uCars[10]; uniform vec3 uGround, uAt, uSun, uAmb; uniform vec4 uHaze;
  float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float vn2(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
  /* the city (its numbers are CITY's, in city.js). Where a place is from the middle of its block, and which block that is */
  vec4 cellAt(vec2 p) { vec2 q = p - vec2(1295., -1597.), i = floor(q / vec2(106., 84.)); return vec4(q - i * vec2(106., 84.) - vec2(53., 42.), i); }
  /* the shop a place is in front of, as a number between 0 and 1. And how much light falls out of the ones that are open late, w metres away from the windows */
  float shopAt(vec3 p) { vec4 k = cellAt(p.xz); vec2 o = abs(k.xy) - vec2(43.7, 32.7); bool e = o.y > o.x; return h21(vec2(floor((e ? p.x : p.z) / 5.2) + (e ? 0. : 57.), dot(k.zw, vec2(13., 71.)) + (e ? sign(k.y) : sign(k.x)) * 5.)); }
  float shopsOn(vec3 p) {
    vec4 k = cellAt(p.xz); vec2 o = abs(k.xy) - vec2(43.7, 32.7); float w = max(o.x, o.y); if (w < .5 || w > 9.) return 0.; bool e = o.y > o.x; float b = (e ? p.x : p.z) / 5.2 - .5, i = floor(b), r = dot(k.zw, vec2(13., 71.)) + (e ? sign(k.y) : sign(k.x)) * 5., q = e ? 0. : 57.;
    vec2 on = step(vec2(.3), fract(vec2(h21(vec2(i + q, r)), h21(vec2(i + 1. + q, r))) * 91.7)); return mix(on.x, on.y, smoothstep(0., 1., b - i)) * exp(-w * .45);
  }
  /* how much of the sun, and how much of the open sky, gets down to a place between the buildings */
  vec2 townAt(vec3 p, vec3 n) {
    vec2 q = (p.xz + n.xz * 2.4 - uTownK.xy) * uTownK.z; if (uTownK.w < .5 || q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return vec2(1.);
    vec2 t = textureLod(uTown, q, 0.).rg; float y = p.y - 2.2 + n.y * .25, k = max(0., t.g * 1.4 - y) / 10.; return vec2(smoothstep(-1.5, 0., y - t.r), mix(.46, 1., 1. / sqrt(1. + k * k)));
  }
  float underCars(vec3 p) {
    float a = 1.; for (int i = 0; i < 10; i++) { vec4 c = uCars[i]; vec2 d = p.xz - c.xy; if (dot(d, d) > 18.) continue; float s = sin(c.z), k = cos(c.z); vec2 q = abs(vec2(d.x * k - d.y * s, d.x * s + d.y * k)) - vec2(.62, c.w - .55); a *= mix(.22, 1., smoothstep(-.45, .8, length(max(q, 0.)) + min(max(q.x, q.y), 0.))); } return a;
  }
  /* the simplest picture has no shadows from the sun. There each of the nearest cars is two boxes, a long low one and a short high one, and this asks whether either stands between here and the light */
  float pastCars(vec3 p, vec3 l) {
    float a = 0.; for (int i = 0; i < 5; i++) { vec4 c = uCars[i]; vec2 d = p.xz - c.xy; if (dot(d, d) > 50.) continue; float s = sin(c.z), k = cos(c.z); vec3 o = vec3(d.x * k - d.y * s, 0., d.x * s + d.y * k), v = 1. / (vec3(l.x * k - l.z * s, max(l.y, .05), l.x * s + l.z * k) + 1e-4);
      for (int j = 0; j < 2; j++) { vec3 h = j < 1 ? vec3(.86, .36, c.w) : vec3(.66, .42, 1.), m = j < 1 ? vec3(0., .6, 0.) : vec3(0., 1.25, -.35), q = (m - o) * v, e = h * abs(v), n = q - e, f = q + e; a = max(a, smoothstep(0., .5, min(f.x, min(f.y, f.z)) - max(n.x, max(n.y, n.z)))); } } return 1. - a;
  }
  vec2 skyUV(vec3 d) { return vec2(atan(d.z, d.x + 1e-5) * .15915494 + .5, sqrt(clamp(d.y, 0., 1.))); }
  /* inside the bank: plaster above, boards below, and daylight standing in the windows east and south */
  vec3 roomAt(vec3 d, float r) {
    float w = .06 + r * .8; vec3 c = mix(vec3(.13, .1, .07), vec3(.5, .47, .38), smoothstep(-w, w, d.y)); c = mix(c, vec3(.24, .27, .2), (1. - abs(d.y)) * (1. - r * .4));
    float e = smoothstep(.5 - w, .5 + w, d.x) + .7 * smoothstep(.62 - w, .62 + w, d.z), b = smoothstep(.62 + w, .25 - w * .4, abs(d.y - .18)); return c + vec3(2.7, 2.3, 1.55) * e * b * (1. - r * .72);
  }
  /* what a surface of this roughness sees of its surroundings that way */
  vec3 envAt(vec3 d, float r) { if (uRoom > .5) return roomAt(d, r); float w = .03 + r * .6; return mix(uGround, textureLod(uSky, skyUV(d), r * uLods).rgb, smoothstep(-w, w, d.y)); }
  /* how much standing water, or wax, throws back at this angle: 1 is straight down on it */
  float wetF(float c) { return uRoom > .5 ? .07 + .6 * pow(1. - c, 4.) : .025 + .975 * pow(1. - c, 5.); }
  float hazeOf(float d) { return 1. - exp(-pow(d * uHaze.x, uHaze.y)); }
  vec3 hazeCol(vec3 v) { vec3 c = textureLod(uSky, skyUV(vec3(v.x, max(v.y, 0.) + .015, v.z)), 2.5).rgb; return c / max(1., max(c.r, c.g) / 1.5); }
  /* the air between the eye and p */
  vec3 airOn(vec3 c, vec3 p) { if (uHaze.x <= 0. || uRoom > .5) return c; vec3 v = p - cameraPosition; float d = length(v); return mix(c, hazeCol(v / max(d, .001)), hazeOf(d)); }
  /* the film stock: strong light goes pale instead of clipping, shadows keep a little green, highlights a little straw */
  vec3 film(vec3 x) {
    x = max(x, 0.) * uExpo; x = vec3(dot(x, vec3(.905, .065, .03)), dot(x, vec3(.05, .9, .05)), dot(x, vec3(.035, .085, .88)));
    vec3 y = clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); y = pow(y, vec3(.4545));
    return y + (y - .42) * vec3(.022, .004, -.03) * (1. - y) * 2.4;
  }
  vec3 develop(vec3 c) { return uOut > .5 ? film(c) : min(c, vec3(90.)); }`;

/* ---------- what things are made of: how rough, how much metal, how strongly the bare face mirrors ---------- */
const STUFF_OF = { matte: [.86, 0, .04], brick: [.9, 0, .03], boards: [.6, 0, .04], shingle: [.9, 0, .035], stone: [.8, 0, .04], wood: [.66, 0, .04], cloth: [.95, 0, .025], skin: [.5, 0, .028], rubber: [.74, 0, .04], paint: [.5, 0, .04], chrome: [.12, 1, .04], iron: [.48, .7, .04], glass: [.045, 0, .1], brass: [.27, 1, .04], earth: [.96, 0, .02], polish: [.2, 0, .05] };
const STUFF_U = { value: STUFFS.map(n => new THREE.Vector4(...STUFF_OF[n], 0)) };

/* ---------- lamplight, worked out in the paint itself, so a dark street costs no more lights than a sunny one ---------- */
const LAMPS = { glow: { value: 0 }, clock: { value: 0 }, tint: { value: new THREE.Vector3(1, 1, 1) }, beam: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, aim: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 1, 0, 50)) }, post: { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, -999, 0, 1)) }, n: { value: new THREE.Vector2() } };
const lampUniforms = () => ({ uGlow: LAMPS.glow, uClock: LAMPS.clock, uBeam: LAMPS.beam, uAim: LAMPS.aim, uPost: LAMPS.post, uN: LAMPS.n });
const LAMPLIB = `
  uniform float uGlow, uClock; uniform vec4 uBeam[4]; uniform vec4 uAim[4]; uniform vec4 uPost[10]; uniform vec2 uN;
  float pool(float d2, float r) { float a = max(0., 1. - d2 / (r * r)); return 2.6 * a * a / (1. + d2 * .11); }
  vec3 lampsOn(vec3 p, vec3 n) {
    vec3 s = vec3(0.);
    for (int i = 0; i < int(uN.x); i++) { /* headlamps: a flattened cone, bright in the middle */
      vec4 b = uBeam[i], a = uAim[i]; vec3 q = p - b.xyz; float u = dot(q.xz, a.xy); if (u < .1 || u > a.w) continue;
      vec2 e = vec2(dot(q.xz, vec2(a.y, -a.x)) / (.9 + u * .3), (q.y - u * a.z) / (.7 + u * .12)); float r = dot(e, e); if (r > 1.) continue; r = 1. - r;
      s += vec3(1.2, .98, .62) * b.w * r * r * 2.6 * smoothstep(a.w, a.w * .15, u) * (.45 + .55 * clamp(dot(n, normalize(vec3(-a.x, .12, -a.y))), 0., 1.));
    }
    if (p.z > -310. && p.z < 60. && abs(p.x) < 240.) {
      if (abs(p.x) < 20.7 && p.y < 14.7) { /* the two rows of lamps on Division Street */
        float z = -16. - 21. * clamp(floor((-16. - p.z) / 21. + .5), 0., 7.); vec3 q = vec3(p.x < 0. ? -10.1 : 10.1, 4.1, z) - p; float d = dot(q, q); if (d < 112. && abs(z + 110.) > 13.) s += vec3(1., .72, .4) * pool(d, 10.6) * (.3 + .7 * clamp(dot(n, q) * inversesqrt(d), 0., 1.)); }
      for (int i = 0; i < int(uN.y); i++) { vec3 q = uPost[i].xyz - p; float d = dot(q, q), r = uPost[i].w * 1.1; if (d < r * r) s += vec3(1., .72, .4) * pool(d, r) * (.3 + .7 * clamp(dot(n, q) * inversesqrt(d), 0., 1.)); }
    }
    if (p.z < -640. && p.x > 1284. && p.x < 2262. && p.y < 14.) { /* the city: lamps round every block, and what spills out of the shops that are open late */
      vec4 k = cellAt(p.xz); vec2 a = abs(k.xy); float y = 6.6 - p.y, du = abs(mod(a.x, 28.) - 14.), dv = abs(a.y - 14.), up = .4 + .6 * clamp(n.y, 0., 1.); vec4 q = vec4(a.y - 34.9, 49.1 - a.y, a.x - 45.9, 60.1 - a.x), d = vec4(du * du, du * du, dv * dv, dv * dv) + q * q + y * y;
      s += vec3(1., .72, .4) * up * (pool(d.x, 11.) + pool(d.y, 11.) + pool(d.z, 11.) + pool(d.w, 11.)); if (p.y < 6.5) s += vec3(1., .7, .38) * 1.1 * shopsOn(p) * smoothstep(6.5, 5.5, p.y);
    }
    return s;
  }
  /* a thing that shines by itself after dark, by the kind packed above its colour */
  vec3 shineOf(float k, vec3 c, vec3 p) {
    if (k < 1.5) return vec3(1., .62, .27) * (1.1 + .9 * h21(floor(p.xz * .7 + p.y * .31))); if (k < 2.5) return vec3(1., .82, .52) * 9.; if (k < 3.5) return vec3(1., .07, .025) * 6.;
    if (k > 6.5) return c * 5.; if (k > 4.5 && k < 5.5) return vec3(.86, .44, .15) * (.35 + .4 * h21(floor(p.xz * .7 + p.y * .31))); return vec3(1., .72, .36) * mix(.7, 7., step(.5, fract(uClock * 1.1 + (k > 5.5 ? .5 : 0.))));
  }`;

/* ---------- how each stuff is laid. q runs along and up the face, h is how far it stands out, px how big a pixel is on it ---------- */
const LAIDLIB = `
  vec3 bumped(vec3 p, vec3 n, float h) {
    vec3 a = dFdx(p), b = dFdy(p), r1 = cross(b, n), r2 = cross(n, a); float d = dot(a, r1); vec3 g = sign(d) * (dFdx(h) * r1 + dFdy(h) * r2); g *= min(1., .75 * abs(d) / max(length(g), 1e-10)); return normalize(max(abs(d), 1e-10) * n - g);
  }
  void laid(float kind, vec3 p, vec3 n, inout vec3 c, inout float rough, inout float h) {
    bool flat_ = abs(n.y) > .92; vec2 q = flat_ ? p.xz : vec2(dot(p.xz, normalize(vec2(-n.z, n.x) + 1e-5)), p.y / sqrt(max(.05, 1. - n.y * n.y)));
    float px = max(length(dFdx(q)), length(dFdy(q))); if (uFine < .5) return;
    if (kind > .5 && kind < 1.5) { /* brick */
      vec2 s = flat_ ? vec2(.3, .13) : vec2(.36, .12), b = q / s; float row = floor(b.y); b.x += .5 * mod(row, 2.); vec2 id = vec2(floor(b.x), row), f = fract(b), e = min(f, 1. - f) * s;
      float m = smoothstep(.001, .008 + px, min(e.x, e.y)), near = 1. - smoothstep(.02, .075, px), t = h21(id), old = vn2(q * .55) * .6 + vn2(q * 2.1) * .4;
      vec3 one = c * (.78 + .42 * t) * mix(vec3(1.), vec3(.66, .62, .66), step(.91, t)); c = mix(c, mix(mix(vec3(.3, .25, .19), c, .45), one, m), near) * (.8 + .36 * old); h = .007 * m * near; rough = mix(.95, flat_ ? .7 : .86, m);
    } else if (kind > 1.5 && kind < 2.5) { /* boards that lap */
      if (!flat_) { float f = fract(q.y / .19), near = 1. - smoothstep(.02, .085, px), lip = clamp(px * 14., .04, .5); h = .014 * min(f / lip, (1. - f) / (1. - lip)) * near; /* the step from board to board is never thinner than the camera can see, or it comes out as a row of dashes */ c *= mix(1., .55 + .45 * smoothstep(0., .1 + px * 5., 1. - f), near); }
      c *= .88 + .2 * vn2(vec2(q.x * .9, q.y * .35)); rough += .1 * vn2(q * 3.);
    } else if (kind > 2.5 && kind < 3.5) { /* shingles */
      vec2 b = q / vec2(.26, .2); float row = floor(b.y); b.x += .37 * mod(row, 3.) + .2 * h21(vec2(row, 3.)); vec2 id = vec2(floor(b.x), row), f = fract(b); float near = 1. - smoothstep(.03, .11, px), t = h21(id), lip = clamp(px * 13., .05, .5);
      h = .012 * min(f.y / lip, (1. - f.y) / (1. - lip)) * near * smoothstep(0., clamp(px * 9., .06, .4), min(f.x, 1. - f.x)); c *= mix(1., (.72 + .5 * t) * (.6 + .4 * smoothstep(0., .18, 1. - f.y)) * mix(.6, 1., smoothstep(0., .06, f.x)), near) * (.84 + .3 * vn2(q * .5));
    } else if (kind > 3.5 && kind < 4.5) { /* cut stone and concrete */
      float a = vn2(q * 7.), b = vn2(q * 31.), near = 1. - smoothstep(.01, .05, px); c *= .86 + .14 * vn2(q * .7) + .1 * a + .1 * (b - .5) * near; h = .0022 * b * near; rough += .1 * (a - .5);
    } else if (kind > 4.5 && kind < 5.5) { /* bare wood: grain and weather */
      float near = 1. - smoothstep(.008, .04, px), g = vn2(vec2(q.x * 34., q.y * 1.7)); c *= .84 + .2 * vn2(q * vec2(5., .8)) + .22 * (g - .5) * near; h = .0016 * g * near;
    } else if (kind > 13.5 && kind < 14.5) { /* bare earth and grass */
      float a = vn2(p.xz * .8), b = vn2(p.xz * 6.3); c *= .82 + .22 * a + .16 * b; h = .02 * b * (1. - smoothstep(.03, .14, px));
    } else if (kind > 14.5) { /* waxed: a floor, a counter */
      float v = abs(vn2(q * 2.3 + 3. * vn2(q * .9)) - .5); c *= .9 + .16 * smoothstep(0., .09, v); rough += .06 * vn2(q * 5.);
    } else if (kind > 11.5 && kind < 12.5) h = .0016 * vn2(q * 1.5 + 7.); /* old glass is never quite flat */
    else if (kind < .5) c *= .93 + .14 * vn2(p.xz * 1.3 + p.y);
  }`;

const linOf = h => new THREE.Color(h).convertSRGBToLinear();
/* o.stuff: what it is made of when its vertices do not say. o.look: extra shader for one kind of ground, as {vertex, common, color} */
const pbr = (o = {}) => {
  const { stuff = 'matte', look = null, color, ...rest } = o, m = new THREE.MeshStandardMaterial(rest); if (color !== undefined) m.color.copy(linOf(color)); m.stuff = { value: STUFFS.indexOf(stuff) }; m.look = look; return pbrOn(m);
};
const pbrOn = m => {
  const k = m.look; m.customProgramCacheKey = () => 'pbr' + (k ? k.key : '');
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, airUniforms(), lampUniforms(), { uStuff: STUFF_U, uKind: m.stuff }, k && k.uniforms);
    const V = (a, b) => { sh.vertexShader = sh.vertexShader.replace(`#include <${a}>`, b); }, F = (a, b) => { sh.fragmentShader = sh.fragmentShader.replace(`#include <${a}>`, b); };
    V('common', `#include <common>
      varying vec3 vL, vO, vON; flat varying vec4 vS; flat varying float vLk; uniform vec4 uStuff[16]; uniform float uKind; ${k && k.vcommon || ''}`);
    V('color_vertex', `#include <color_vertex>
      { float a = 0., b = uKind;
      #ifdef USE_COLOR
        a = floor((color.r + .002) * .5); b = floor((color.g + .002) * .5); vColor = vec3(color.r - 2. * a, color.g - 2. * b, color.b);
      #endif
      #if defined(USE_COLOR) || defined(USE_INSTANCING_COLOR)
        vColor = pow(max(vColor, 0.), vec3(2.2));
      #endif
        vS = vec4(uStuff[int(b + .5)].xyz, b); vLk = a; }`);
    V('project_vertex', `${k && k.vertex || ''}
      vO = transformed; vON = objectNormal;
      #include <project_vertex>
      { vec4 q = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        q = instanceMatrix * q;
      #endif
        vL = (modelMatrix * q).xyz; }`);
    F('common', `#include <common>
      varying vec3 vL, vO, vON; flat varying vec4 vS; flat varying float vLk; ${AIRLIB} ${LAMPLIB} ${LAIDLIB} ${k && k.common || ''}`);
    F('color_fragment', `#include <color_fragment>
      float rough = vS.x, metal = vS.y, h = 0., wet = 0.; vec3 oN = normalize(vON); vec2 town = vec2(1.); if (vL.z < -600. && vL.x > 1200.) town = townAt(vL, normalize((vec4(normalize(vNormal), 0.) * viewMatrix).xyz)); ${k && k.color || 'laid(vS.w, vO, oN, diffuseColor.rgb, rough, h); if (vS.w > 14.5 && oN.y > .9) wet = .85;'}`);
    F('roughnessmap_fragment', 'float roughnessFactor = clamp(rough, .04, 1.);'); F('metalnessmap_fragment', 'float metalnessFactor = metal;');
    F('normal_fragment_maps', k && k.normal || 'if (uFine > .5) normal = bumped(-vViewPosition, normal, h);');
    F('emissivemap_fragment', `if (uGlow > 0.) {
        totalEmissiveRadiance += diffuseColor.rgb * lampsOn(vL, normalize((vec4(normal, 0.) * viewMatrix).xyz)) * uGlow;
        if (vLk > .5) { totalEmissiveRadiance = shineOf(vLk, diffuseColor.rgb, vO) * uGlow; diffuseColor.rgb *= 1. - uGlow; }
      }`);
    F('lights_physical_fragment', `#include <lights_physical_fragment>
      material.specularColor = mix(vec3(vS.z), diffuseColor.rgb, metalnessFactor);`);
    F('lights_fragment_begin', THREE.ShaderChunk.lights_fragment_begin.replace(/RE_Direct\( directLight, geometry, material, reflectedLight \);/g, m => 'directLight.color *= town.x; ' + m));
    F('lights_fragment_maps', `vec3 eW = normalize((vec4(geometry.viewDir, 0.) * viewMatrix).xyz), nW = normalize((vec4(geometry.normal, 0.) * viewMatrix).xyz), rW = reflect(-eW, nW);
      radiance += envAt(normalize(mix(rW, nW, material.roughness * material.roughness)), material.roughness);`);
    /* lacquer over the colour of a car: a second, smoother skin */
    F('aomap_fragment', `reflectedLight.indirectDiffuse *= town.y; reflectedLight.indirectSpecular *= town.y;
      if (uRoom < .5 && (uFine > .5 ? vS.w < 8.5 || vS.w > 9.5 : ${!!k && /^(road|land|city)$/.test(k.key)} || abs(vS.w - 4.) < .5) && dot(geometry.normal, viewMatrix[1].xyz) > .75) {
        float k = underCars(vL); reflectedLight.indirectDiffuse *= k; reflectedLight.indirectSpecular *= k;
      #if NUM_DIR_LIGHTS > 0
        if (uFine < .5) { k = pastCars(vL, normalize((vec4(directLight.direction, 0.) * viewMatrix).xyz)); reflectedLight.directDiffuse *= k; reflectedLight.directSpecular *= k; }
      #endif
      }
      if (vS.w > 8.5 && vS.w < 9.5) {
        float f = .04 + .96 * pow(1. - clamp(dot(geometry.viewDir, geometry.normal), 0., 1.), 5.); vec3 l = envAt(rW, .03) * f * town.y;
      #if NUM_DIR_LIGHTS > 0
        l += saturate(dot(geometry.normal, directLight.direction)) * directLight.color * min(BRDF_GGX(directLight.direction, geometry.viewDir, geometry.normal, vec3(.04), 1., .15), 1.1);
        reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(1.6)); /* a roof with the sun in it is bright, but it does not blind the camera */
      #endif
        reflectedLight.directDiffuse *= 1. - f; reflectedLight.indirectDiffuse *= 1. - f; reflectedLight.indirectSpecular = reflectedLight.indirectSpecular * (1. - f) + l;
      }
      /* water lying on it, or wax: a level mirror over whatever is below. How wet it is goes out in the alpha, and Film puts the real reflections in */
      if (wet > .01) { float f = wet * wetF(clamp(eW.y, 0., 1.)); vec3 r0 = reflect(-eW, vec3(0., 1., 0.)); reflectedLight.directDiffuse *= 1. - f; reflectedLight.indirectDiffuse *= 1. - f; reflectedLight.directSpecular *= 1. - wet; reflectedLight.indirectSpecular = reflectedLight.indirectSpecular * (1. - wet) + envAt(r0, .04) * f * town.y;
      #if NUM_DIR_LIGHTS > 0
        if (uRoom < .5) { vec3 up = (viewMatrix * vec4(0., 1., 0., 0.)).xyz; reflectedLight.directSpecular += wet * saturate(directLight.direction.y) * directLight.color * min(BRDF_GGX(directLight.direction, geometry.viewDir, up, vec3(.025), 1., .09), 60.); }
      #endif
      } ${k && k.lit || ''}`);
    F('output_fragment', `#ifdef OPAQUE
        diffuseColor.a = 1. - wet * (1. - uOut);
      #endif
      gl_FragColor = vec4(develop(airOn(outgoingLight, vL)), diffuseColor.a);`);
  };
  return m;
};
/* paint that shows its own colour, lit or not: rings on the floor, signs a driver has to read, wires. gain: how bright */
const plain = (o = {}, Kind = THREE.MeshBasicMaterial) => {
  const { color, gain = 1.3, clear = false, ...rest } = o, m = new Kind(Object.assign({ fog: false }, rest)); if (color !== undefined) m.color.copy(linOf(color)); const g = { value: gain };
  m.customProgramCacheKey = () => 'plain' + (clear ? 1 : 0);
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, airUniforms(), { uGain: g }); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <color_vertex>', `#include <color_vertex>
      #if defined(USE_COLOR) || defined(USE_INSTANCING_COLOR)
        vColor = pow(max(vColor, 0.), vec3(2.2));
      #endif`).replace('#include <project_vertex>', '#include <project_vertex>\nvL = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vL; uniform float uGain; ${AIRLIB}`).replace('#include <output_fragment>', `outgoingLight *= uGain; gl_FragColor = vec4(develop(${clear ? 'outgoingLight' : 'airOn(outgoingLight, vL)'}), diffuseColor.a);`);
  }; return m;
};

const MAT = {
  vc: pbr({ vertexColors: true }), vc2: pbr({ vertexColors: true, side: THREE.DoubleSide }),
  road: pbr({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, look: {
    key: 'road', common: `
      /* the four ways a road was made: brick on Division, a poured slab on the highway, gravel and dirt in the country */
      void paved(float kind, vec3 p, vec3 n, inout vec3 c, inout float rough, inout float h, inout float wet) {
        vec2 q = p.xz; float px = max(length(dFdx(q)), length(dFdy(q))); if (uFine < .5) return; float big = vn2(q * .21), mid = vn2(q * 1.3), near = 1. - smoothstep(.012, .07, px);
        if (kind < 2.) { laid(1., p, vec3(0., 1., 0.), c, rough, h); c *= .82 + .3 * big; }
        else if (kind < 5.) { float g = vn2(q * 23.); c *= .6 + .16 * big + .12 * mid + .12 * (g - .5) * near; h = .0016 * g * near; rough = .72 + .14 * mid;
          float k = abs(fract(q.x / 12.) - .5) * 12.; c *= 1. - .5 * smoothstep(.05 + px, .02, 6. - k) * step(abs(q.y), 4.4); /* joints, filled with tar */
          float w = vn2(vec2(q.x * .7, q.y * .7) + 9. * vn2(q * .13)); c *= 1. - .3 * near * smoothstep(.012 + px * .4, .0, abs(w - .5)) * smoothstep(.45, .7, big); }
        else { vec2 s = q / .11, i = floor(s), f = s - i; float a = h21(i), d = length(f - .5 - .3 * (vec2(h21(i + 7.), h21(i + 13.)) - .5)), st = smoothstep(.46, .2, d) * step(.45, a);
          c *= .76 + .26 * big + .2 * mid; c = mix(c, c * (.72 + .7 * h21(i + 3.)), st * near); h = (.013 * st + .01 * vn2(q * 5.)) * near; rough = .95; }
        /* it rained in the night: puddles where the road is level, and a damp rim round each */
        float low = vn2(q * .17 + 3.7) * .6 + vn2(q * .71) * .3 + vn2(q * 3.3) * .1 - .6 * h, level = smoothstep(.9988, .9998, n.y), damp = smoothstep(.55, .67, low) * level; wet = smoothstep(.665, .69, low) * level; c *= 1. - .45 * damp; rough = mix(rough, .3, damp * .7); h *= 1. - wet;
      }`, color: 'paved(vS.w, vO, oN, diffuseColor.rgb, rough, h, wet);' } })
};
