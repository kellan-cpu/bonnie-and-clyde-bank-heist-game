'use strict';
/* All sound is synthesized. The banjo is a plucked-string model playing an original
   roll in G; the rest is shaped noise and a few oscillators. */

const Sound = {
  ctx: null, muted: false, mode: null, loops: {},

  start() {
    /* 'suspended' before the first tap; phones also say 'interrupted' after a call or a switch to another app */
    if (this.ctx) { if (this.ctx.state !== 'running') { const q = this.ctx.resume(); if (q && q.catch) q.catch(() => {}); } return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    let c; try { c = this.ctx = new AC(); } catch (e) { return; }
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.connect(c.destination);
    this.master = this.gain(this.muted ? 0 : 1.15, comp); this.fx = this.gain(.9, this.master); this.mus = this.gain(.0, this.master);
    /* a small room for the music */
    const d = c.createDelay(.5), fb = this.gain(.26), lp = c.createBiquadFilter(); d.delayTime.value = .17; lp.type = 'lowpass'; lp.frequency.value = 2100;
    this.mus.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(this.gain(.32, this.master));
    this.white = this.buffer(2, (i, sr, n) => Math.random() * 2 - 1);
    this.engineSetup(); this.strings();
    this.next = c.currentTime + .1; this.beat = 0;
    this.timer = setInterval(() => this.schedule(), 60);
    if (this.mode) { const m = this.mode; this.mode = null; this.music(m); }
  },
  gain(v, to) { const g = this.ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; },
  buffer(sec, fn) { const c = this.ctx, n = Math.round(sec * c.sampleRate), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = fn(i, c.sampleRate, n); return b; },
  setMute(m) { this.muted = m; if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 1.15, this.ctx.currentTime, .05); },
  hush(k) { if (this.master && !this.muted) this.master.gain.setTargetAtTime(k ? .16 : 1.15, this.ctx.currentTime, .12); },

  /* ---------- running loops: engine, road, train ---------- */
  loop(buf, type, f, q = .8) { const c = this.ctx, s = c.createBufferSource(), l = c.createBiquadFilter(), g = this.gain(0, this.fx); s.buffer = buf; s.loop = true; l.type = type; l.frequency.value = f; l.Q.value = q; s.connect(l); l.connect(g); s.start(); return { s, l, g }; },
  engineSetup() {
    let y = 0;
    const chug = this.buffer(.5, (i, sr, n) => { const t = i / sr, p = 8, u = (t * 2 * p) % 1, k = Math.floor(t * 2 * p), a = [1, .8, .94, .62, 1, .74, .9, .8][k % 8]; const e = Math.exp(-u * 5.2); y = y * .82 + (Math.random() * 2 - 1) * .18; return a * e * (Math.sin(u * 7.2) * .9 + y * 1.6); });
    this.loops.eng = this.loop(chug, 'lowpass', 500, 1.1); this.loops.road = this.loop(this.white, 'bandpass', 800, .5); this.loops.skid = this.loop(this.white, 'bandpass', 1500, 5); this.loops.wind = this.loop(this.white, 'lowpass', 420, .3);
    const chuff = this.buffer(1, (i, sr) => { const u = (i / sr * 4) % 1, k = Math.floor(i / sr * 4); return (Math.random() * 2 - 1) * Math.exp(-u * 6) * (u < .04 ? u / .04 : 1) * [1, .7, .85, .7][k]; });
    this.loops.train = this.loop(chuff, 'bandpass', 620, .5); this.loops.rumble = this.loop(this.white, 'lowpass', 130, .7); this.loops.city = this.loop(this.white, 'lowpass', 260, .4);
  },
  set(l, v, tc = .07) { if (this.ctx) l.g.gain.setTargetAtTime(v, this.ctx.currentTime, tc); },
  drive(car, on = true) {
    if (!this.ctx) return; const L = this.loops, t = this.ctx.currentTime;
    if (!on || !car) { ['eng', 'road', 'skid', 'wind'].forEach(k => this.set(L[k], 0, .15)); return; }
    const v = Math.abs(car.vf || 0), g = car.gas || 0, gear = v < 8 ? v / 8 : v < 18 ? .55 + (v - 8) / 22 : .62 + (v - 18) / 36, r = .62 + gear * 1.5 + g * .16 + (car.air ? .35 : 0);
    L.eng.s.playbackRate.setTargetAtTime(r, t, .08); L.eng.l.frequency.setTargetAtTime(330 + r * 330 + g * 420, t, .08); this.set(L.eng, .34 + g * .2);
    const s = SURF[car.g.surf] || SURF.field, rough = s.dust;
    L.road.l.frequency.setTargetAtTime(rough > .5 ? 1250 : 520, t, .1); this.set(L.road, car.air ? 0 : clamp(v / 32, 0, 1) * (.05 + rough * .12));
    this.set(L.skid, car.air ? 0 : clamp((Math.abs(car.vl) - 1.8) / 7, 0, 1) * (rough > .5 ? .1 : .3)); this.set(L.wind, clamp((v - 9) / 26, 0, 1) * .16);
  },
  train(dist, v, on = true) { if (!this.ctx) return; const k = on ? clamp(1 - dist / 340, 0, 1) : 0; this.loops.train.s.playbackRate.setTargetAtTime(clamp(v / 13, .3, 2.4), this.ctx.currentTime, .3); this.set(this.loops.train, k * k * .75, .15); this.set(this.loops.rumble, k * k * .9, .15); },

  /* a whole city at a distance: motors, wheels, voices */
  city(k) { if (this.ctx) this.set(this.loops.city, k * .085, .6); },

  /* ---------- one-shots ---------- */
  tone(f, dur, o = {}) {
    if (!this.ctx) return; const c = this.ctx, t = (o.at || c.currentTime) + (o.wait || 0), s = c.createOscillator(), g = c.createGain();
    s.type = o.type || 'sine'; s.frequency.setValueAtTime(f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + (o.bend || dur));
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.v ?? .2, t + (o.a ?? .005)); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    s.connect(g); g.connect(o.bus || this.fx); s.start(t); s.stop(t + dur + .05);
  },
  noise(dur, o = {}) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime + (o.wait || 0), s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.white; s.loop = true; l.type = o.type || 'lowpass'; l.frequency.setValueAtTime(o.f || 1200, t); if (o.to) l.frequency.exponentialRampToValueAtTime(o.to, t + dur); l.Q.value = o.q || .7;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.v ?? .3, t + (o.a ?? .004)); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    s.connect(l); l.connect(g); g.connect(o.bus || this.fx); s.start(t, Math.random()); s.stop(t + dur + .05);
  },
  hit(k) { k = clamp(k, .15, 1); this.noise(.28 + k * .2, { f: 1700, to: 140, v: .85 * k }); this.tone(96, .3, { to: 38, v: .7 * k }); if (k > .4) for (let i = 0; i < 4; i++) this.tone(900 + Math.random() * 1700, .16, { v: .06, type: 'triangle', wait: .03 + i * .05 }); },
  thud(k = 1) { this.tone(84, .22, { to: 40, v: .7 * k }); this.noise(.14, { f: 520, v: .5 * k }); },
  /* up a curb: the thud, and a knock in the middle notes, because a phone's speaker plays nothing as low as the thud */
  curb(k = 1) { this.thud(.1 + k * .38); this.noise(.08, { type: 'bandpass', f: 1150, q: 1, v: .45 + k * .6 }); this.tone(330, .08, { to: 160, v: .1 + k * .18, type: 'triangle' }); },
  wood() { this.noise(.16, { type: 'bandpass', f: 900, q: 1.1, v: 1.5 }); this.tone(210, .14, { to: 90, v: .6, type: 'triangle' }); },
  horn(k = 1) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, s = c.createOscillator(), b = c.createBiquadFilter(), g = c.createGain();
    s.type = 'sawtooth'; s.frequency.setValueAtTime(170, t); s.frequency.linearRampToValueAtTime(365, t + .2); s.frequency.setValueAtTime(365, t + .42); s.frequency.linearRampToValueAtTime(185, t + .7);
    b.type = 'bandpass'; b.frequency.value = 950; b.Q.value = 1.1; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.55 * k, t + .05); g.gain.setValueAtTime(.55 * k, t + .55); g.gain.linearRampToValueAtTime(0, t + .74);
    s.connect(b); b.connect(g); g.connect(this.fx); s.start(t); s.stop(t + .8);
  },
  shot(d = 0) { const k = clamp(1 - d / 160, .12, 1); this.noise(.07, { type: 'highpass', f: 700, v: 1.6 * k, a: .0008 }); this.noise(.55, { f: 7000, to: 220, v: 1.9 * k, a: .001 }); this.tone(170, .28, { to: 42, v: 1.5 * k, a: .001 }); this.noise(1.4, { f: 900, to: 110, v: .4 * k, wait: .04 }); },
  ping() { this.tone(2300 + Math.random() * 900, .3, { to: 900, v: .22, type: 'triangle' }); },
  whistle(k = 1) { if (!this.ctx) return; [311, 370, 466, 554, 622].forEach((f, i) => { [[0, .8], [1.05, 1.7]].forEach(([w, d]) => { this.tone(f * .96, d, { v: .062 * k, a: .09, type: 'triangle', to: f, bend: .16, wait: w }); }); }); this.noise(.9, { type: 'bandpass', f: 1500, v: .07 * k, a: .06 }); this.noise(1.8, { type: 'bandpass', f: 1500, v: .07 * k, a: .06, wait: 1.05 }); },
  bell(f = 620, v = .16) { [1, 2.02, 2.74, 4.1].forEach((m, i) => this.tone(f * m, 1.3 / (1 + i * .5), { v: v / (1 + i), a: .002 })); },
  phone() { if (!this.ctx) return; for (let i = 0; i < 26; i++) this.tone(i % 2 ? 1180 : 1420, .06, { v: .11, wait: i * .05, type: 'triangle' }); },
  alarm() { for (let i = 0; i < 16; i++) this.tone(940 + (i % 2) * 22, .16, { v: .15, wait: i * .075, type: 'square' }); },
  cash(n = 1) { for (let i = 0; i < 5; i++) this.noise(.05, { type: 'highpass', f: 2600, v: .16, wait: i * .045 }); if (n > 1) { this.tone(1568, .5, { v: .12, wait: .16 }); this.tone(2093, .7, { v: .12, wait: .24 }); } },
  tick() { this.tone(1900, .03, { v: .1, type: 'square' }); }, dial() { this.tone(2600, .03, { v: .17, type: 'square' }); },
  clunk() { this.tone(70, .5, { to: 34, v: .8 }); this.noise(.3, { f: 900, to: 90, v: .5 }); this.tone(410, .5, { v: .1, type: 'triangle', wait: .04 }); },
  door() { this.noise(.2, { type: 'bandpass', f: 500, v: .25 }); this.tone(120, .16, { to: 70, v: .3, wait: .12 }); }, shade() { for (let i = 0; i < 7; i++) this.noise(.04, { type: 'bandpass', f: 1500, v: .16, wait: i * .03 }); },
  step() { this.noise(.07, { f: 900, v: .34 }); }, plaster() { this.noise(.7, { type: 'highpass', f: 1800, v: .13, wait: .15, a: .1 }); },
  moo() { if (!this.ctx) return; const f = 130 + Math.random() * 40; this.tone(f * .9, 1.2, { to: f * 1.18, v: .16, type: 'sawtooth', a: .15, bend: .5 }); }, cluck() { for (let i = 0; i < 7; i++) this.tone(700 + Math.random() * 500, .08, { to: 1200, v: .08, type: 'triangle', wait: i * .09 + Math.random() * .05 }); },
  bird() { const f = 2300 + Math.random() * 500; [0, .12, .26, .36, .48].forEach((w, i) => this.tone(f * [1, 1.22, .9, 1.1, .82][i], .12, { v: .034, wait: w, to: f * [1.1, 1, 1, .9, .8][i] })); },
  ui() { this.tone(520, .07, { v: .12, type: 'triangle' }); this.tone(780, .1, { v: .1, type: 'triangle', wait: .05 }); }, good() { [523, 659, 784].forEach((f, i) => this.tone(f, .3, { v: .1, type: 'triangle', wait: i * .08 })); }, bad() { [330, 262, 196].forEach((f, i) => this.tone(f, .4, { v: .12, type: 'triangle', wait: i * .13 })); }, flat() { this.noise(.6, { type: 'highpass', f: 3200, to: 900, v: .3 }); this.tone(190, .12, { v: .5, to: 60, a: .001 }); },
  chips() { this.noise(.18, { type: 'highpass', f: 4200, v: .16 }); for (let i = 0; i < 6; i++) this.tone(3000 + Math.random() * 2500, .05, { v: .035, wait: .06 + i * .04 }); },

  /* ---------- out in the county ---------- */
  siren(k = 1) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime, s = c.createOscillator(), b = c.createBiquadFilter(), g = c.createGain(); /* a hand-cranked one: up, hold, and down again */ s.type = 'sawtooth'; s.frequency.setValueAtTime(260, t); s.frequency.exponentialRampToValueAtTime(790, t + 1.2); s.frequency.setValueAtTime(790, t + 1.7); s.frequency.exponentialRampToValueAtTime(300, t + 3.1); b.type = 'bandpass'; b.frequency.value = 900; b.Q.value = .9; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.17 * clamp(k, .08, 1), t + .7); g.gain.setValueAtTime(.17 * clamp(k, .08, 1), t + 1.8); g.gain.linearRampToValueAtTime(0, t + 3.2); s.connect(b); b.connect(g); g.connect(this.fx); s.start(t); s.stop(t + 3.3); },
  splash() { this.noise(.7, { type: 'bandpass', f: 900, to: 300, q: .5, v: 1.1, a: .02 }); this.noise(1.3, { type: 'highpass', f: 2400, v: .16, wait: .12, a: .05 }); this.thud(.6); },
  shutter() { this.noise(.05, { type: 'highpass', f: 2400, v: .5, a: .001 }); this.tone(1300, .03, { v: .16, type: 'square' }); this.noise(.06, { type: 'highpass', f: 1800, v: .4, wait: .09, a: .001 }); this.noise(.5, { type: 'bandpass', f: 3200, v: .1, wait: .12, a: .02 }); },
  cricket() { const f = 4100 + Math.random() * 500; for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) this.tone(f, .035, { v: .016, wait: j * .22 + i * .042, a: .006 }); },
  owl() { [0, .34, .92].forEach((w, i) => this.tone(i === 2 ? 330 : 350, i === 2 ? .6 : .2, { to: i === 2 ? 290 : 340, v: .05, a: .05, wait: w })); },

  /* ---------- the band ---------- */
  strings() {
    this.note = {};
    const c = this.ctx, pluck = (midi, dur, damp, bright) => {
      const f = 440 * Math.pow(2, (midi - 69) / 12), sr = c.sampleRate, N = Math.max(2, Math.round(sr / f)), n = Math.round(dur * sr), b = c.createBuffer(1, n, sr), d = b.getChannelData(0), z = new Float32Array(N); let p = 0;
      for (let i = 0; i < N; i++) { const w = Math.random() * 2 - 1; p = p * (1 - bright) + w * bright; z[i] = p * (i / N < .14 ? 1 : .8); }
      for (let i = 0; i < n; i++) { const k = i % N, a = z[k], q = z[(k + 1) % N]; d[i] = a; z[k] = (a * .52 + q * .48) * damp; }
      for (let i = 0; i < 300 && i < n; i++) d[n - 1 - i] *= i / 300; b.rate = f * (N - .48) / sr; /* true pitch: the averaging above shortens the string a little */ return b;
    };
    for (let m = 50; m <= 76; m++) this.note[m] = pluck(m, 1.0, .9925, .92);
    for (let m = 28; m <= 47; m++) this.note[m] = pluck(m, 1.1, .996, .22);
  },
  pluck(m, t, v) { const b = this.note[m]; if (!b) return; const s = this.ctx.createBufferSource(), g = this.gain(v, this.mus); s.buffer = b; s.playbackRate.value = b.rate; s.connect(g); s.start(t); },
  music(mode) {
    if (this.mode === mode) return; this.mode = mode; if (!this.ctx) return;
    this.mus.gain.cancelScheduledValues(this.ctx.currentTime); this.mus.gain.setTargetAtTime(mode ? { title: .5, ride: .4, bank: .55, chase: .5, end: .5 }[mode] || .4 : 0, this.ctx.currentTime, .4); this.beat = 0; this.next = Math.max(this.next || 0, this.ctx.currentTime + .15);
  },
  heat: 0,
  schedule() {
    if (!this.ctx || !this.mode || this.ctx.state !== 'running') { if (this.ctx) this.next = Math.max(this.next, this.ctx.currentTime + .1); return; }
    const until = this.ctx.currentTime + .22; if (this.next < this.ctx.currentTime - .5) this.next = this.ctx.currentTime + .05;
    while (this.next < until) { this.playStep(this.beat, this.next); const m = this.mode, bpm = m === 'chase' ? 152 : m === 'ride' ? 108 : m === 'bank' ? 84 + this.heat * .5 : 82; this.next += 60 / bpm / 2 * (m === 'ride' ? (this.beat % 2 ? .92 : 1.08) : 1); this.beat++; }
  },
  playStep(b, t) {
    const G = [50, 55, 59, 62], C = [52, 55, 60, 64], D = [54, 57, 62, 66], E = [52, 55, 59, 64], A = [52, 57, 61, 64], F = [53, 57, 60, 65], bar = Math.floor(b / 8), i = b % 8, m = this.mode, h = () => .85 + Math.random() * .3;
    if (m === 'bank') { /* a clock, a bass line and not much else */
      if (i % 2 === 0) this.tone(i % 4 ? 1500 : 1900, .03, { at: t, v: .035, type: 'square', bus: this.mus });
      const line = [40, null, null, 40, null, 43, null, 38, 40, null, null, 47, null, 46, 43, null]; const n = line[b % 16]; if (n) this.pluck(n, t, .85 * h());
      if (this.heat > 45 && i % 4 === 2) [52, 55, 59].forEach(q => this.pluck(q, t, .16)); if (this.heat > 75 && i % 2) this.pluck(64 + (i % 4), t, .16); return;
    }
    const song = m === 'chase' ? [G, G, C, G, G, E, D, D, G, G, C, C, G, D, G, G, F, F, C, G, F, F, D, D] : [G, G, C, G, E, C, D, D, G, G, C, A, G, D, G, G], root = new Map([[G, 43], [C, 36], [D, 38], [E, 40], [A, 45], [F, 41]]), ch = song[bar % song.length], r = root.get(ch);
    const rolls = [[2, 3, 5, 4, 2, 3, 5, 4], [2, 3, 4, 5, 2, 3, 4, 5], [1, 3, 5, 4, 2, 3, 5, 4], [4, 3, 5, 4, 3, 5, 4, 2]], roll = rolls[(bar * 7 + (bar >> 2)) % 4];
    const v = s => (s === 5 ? 67 : ch[s - 1]);
    if (m === 'title' || m === 'end') { const pat = [2, null, 3, 4, null, 3, 5, null]; if (pat[i]) this.pluck(v(pat[i]), t, .5 * h()); if (i === 0) this.pluck(r, t, .8); if (i === 4 && bar % 2) this.pluck(r + 7 > 47 ? r - 5 : r + 7, t, .5); if (i === 0 && bar % 4 === 0) this.pluck(74, t + .03, .22); return; }
    this.pluck(v(roll[i]), t, (i % 4 === 0 ? .62 : .42) * h());
    if (m === 'chase' && i === 0 && bar % 2) this.pluck(ch[3] + (ch === G ? 5 : 3), t + .02, .34);
    if (i % 4 === 0) this.pluck(i ? (r + 7 > 47 ? r - 5 : r + 7) : r, t, .95);
    if (i % 4 === 2) { const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.gain(0, this.mus); s.buffer = this.white; f.type = 'highpass'; f.frequency.value = 2600; g.gain.setValueAtTime(m === 'chase' ? .13 : .07, t); g.gain.exponentialRampToValueAtTime(.001, t + .07); s.connect(f); f.connect(g); s.start(t, Math.random(), .1); }
  }
};
