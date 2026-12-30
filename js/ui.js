'use strict';
/* Keys, touch, gamepad, and everything drawn over the picture. */

const KEYS = {
  left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'],
  hand: ['Space'], use: ['KeyE', 'KeyF'], nails: ['KeyQ', 'KeyN'], horn: ['KeyH'], reset: ['KeyR'], back: ['KeyC'], pause: ['Escape', 'KeyP'], mute: ['KeyM']
};
const CODE = {}; for (const a in KEYS) KEYS[a].forEach(c => { CODE[c] = a; });

const Input = {
  held: {}, hits: {}, touch: false, stick: { x: 0, y: 0, id: null }, mouse: { x: 0, y: 0, t: -99, down: false }, pad: null, playing: false,
  init() {
    addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const a = CODE[e.code]; if (!a) return;
      if (a === 'mute' && !e.repeat) { Game.mute(); return; }
      if (this.playing) { if (e.target.closest && e.target.closest('button') && e.code === 'Space') e.target.blur(); e.preventDefault(); }
      if (!e.repeat) { this.hits[a] = 1; if (a === 'pause') Game.togglePause(); }
      this.held[a] = 1; this.touchMode(false);
    });
    addEventListener('keyup', e => { const a = CODE[e.code]; if (a) this.held[a] = 0; });
    addEventListener('blur', () => { this.clear(); Game.autoPause(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.clear(); Game.autoPause(); } });
    const v = $('view');
    addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const m = this.mouse; if (Math.abs(e.movementX) + Math.abs(e.movementY) < 1) return; m.x = e.clientX / innerWidth * 2 - 1; m.y = 1 - e.clientY / innerHeight * 2; m.t = performance.now() / 1000; });
    v.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { if (e.button === 0) this.mouse.down = true; } else this.touchMode(true); });
    addEventListener('pointerup', e => { if (e.pointerType === 'mouse') this.mouse.down = false; });
    addEventListener('touchstart', () => this.touchMode(true), { passive: true });
    v.addEventListener('contextmenu', e => e.preventDefault());
    /* on-screen buttons: each keeps its own finger */
    document.querySelectorAll('[data-act]').forEach(b => {
      const a = b.dataset.act, on = e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) { /* synthetic pointer */ } this.held[a] = 1; this.hits[a] = 1; b.classList.add('on'); }, off = () => { this.held[a] = 0; b.classList.remove('on'); };
      b.addEventListener('pointerdown', on); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => b.addEventListener(n, off)); b.addEventListener('contextmenu', e => e.preventDefault());
    });
    const s = $('stick'), k = $('stick-knob'), move = e => { const r = s.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / (R * .72), y = (e.clientY - r.top - R) / (R * .72); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this.stick.x = x; this.stick.y = y; k.style.transform = `translate(${x * R * .5}px,${y * R * .5}px)`; };
    s.addEventListener('pointerdown', e => { e.preventDefault(); try { s.setPointerCapture(e.pointerId); } catch (x) { /* synthetic pointer */ } this.stick.id = e.pointerId; move(e); });
    s.addEventListener('pointermove', e => { if (this.stick.id === e.pointerId) move(e); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => s.addEventListener(n, () => { this.stick.id = null; this.stick.x = this.stick.y = 0; k.style.transform = ''; }));
    if (matchMedia('(hover: none) and (pointer: coarse)').matches) this.touchMode(true);
  },
  touchMode(on) { if (this.touch === on) return; this.touch = on; document.body.classList.toggle('touch', on); UI.keyHints(); },
  clear() { this.held = {}; this.hits = {}; this.mouse.down = false; this.stick.x = this.stick.y = 0; document.querySelectorAll('[data-act].on').forEach(b => b.classList.remove('on')); },
  hit(a) { const h = this.hits[a]; this.hits[a] = 0; return !!h; },
  endFrame() { this.hits = {}; },
  poll() {
    let p = null; try { p = navigator.getGamepads && [...navigator.getGamepads()].find(g => g && g.connected && g.mapping === 'standard'); } catch (e) { /* blocked by the page host */ }
    if (!p) { this.pad = null; return; }
    const b = i => p.buttons[i] ? p.buttons[i].value : 0, dz = v => (Math.abs(v) < .16 ? 0 : v), was = this.pad || { b: [] };
    const now = { x: dz(p.axes[0]), y: dz(p.axes[1]), rx: dz(p.axes[2]), ry: dz(p.axes[3]), gas: b(7), brake: b(6), b: p.buttons.map(q => q.pressed) }; now.hit = now.b.map((q, i) => q && !was.b[i]);
    [[0, 'hand'], [2, 'use'], [1, 'nails'], [3, 'horn'], [9, 'pause'], [8, 'reset']].forEach(([i, a]) => { if (now.b[i] && !was.b[i]) { this.hits[a] = 1; if (a === 'pause') Game.togglePause(); } });
    this.pad = now;
  },
  /* a menu by controller: the stick or the cross moves from button to button, A presses, B goes back, the right stick turns the page */
  aim(e) { document.querySelectorAll('.aim').forEach(q => q.classList.remove('aim')); if (!e) return; e.classList.add('aim'); this.focus(e); },
  /* inside somebody else's page, wait to be clicked before taking the keyboard */
  focus(e) { if (window === window.parent || document.hasFocus()) e.focus({ preventScroll: true }); },
  menu(dt) {
    const p = this.pad, s = document.querySelector('.screen:not([hidden])'); if (!p || !s) return; const box = e => (e.type === 'radio' ? e.parentNode : e).getBoundingClientRect(), all = [...s.querySelectorAll('button, input')].filter(e => box(e).width), at = all.includes(document.activeElement) ? document.activeElement : null;
    if (p.hit[1]) { const b = $({ help: 'b-back', garage: 'b-gback', album: 'b-aback', story: 'b-back3', print: 'b-print', pause: 'b-resume' }[s.id]); if (b) return b.click(); } if (p.hit[0] && all.length) return (at || all[0]).click();
    s.scrollTop += p.ry * 1100 * dt; const y = (p.b[13] || p.y > .6 ? 1 : 0) - (p.b[12] || p.y < -.6 ? 1 : 0), x = y ? 0 : (p.b[15] || p.x > .6 ? 1 : 0) - (p.b[14] || p.x < -.6 ? 1 : 0); if (!x && !y) { this.nav = 0; return; } if (!at) return this.aim(all[0]);
    const r = box(at); let to = null, best = 1e9; for (const e of all) { const q = box(e), dx = q.left + q.width / 2 - r.left - r.width / 2, dy = q.top + q.height / 2 - r.top - r.height / 2, on = dx * x + dy * y, off = Math.abs(dx * y) + Math.abs(dy * x); if (e === at || on < 6 || (x && off > r.height)) continue; const c = on + off * (x ? 3 : .6); if (c < best) { best = c; to = e; } }
    const q = to && box(to); if (y && (!q || q.top < 4 || q.bottom > innerHeight - 4)) { s.scrollTop += y * 1000 * dt; return; } if (!to || (this.nav || 0) > 0) { this.nav -= dt; return; } this.nav = document.querySelector('.aim') === at && this.nav < 0 ? .14 : .36; this.aim(to);
  },
  is(a) { const i = { hand: 0, use: 2, nails: 1, horn: 3 }[a]; return !!(this.held[a] || (this.pad && i !== undefined && this.pad.b[i])); },
  drive(o) {
    const h = this.held, p = this.pad;
    o.steer = (h.left ? 1 : 0) - (h.right ? 1 : 0); o.gas = h.up ? 1 : 0; o.brake = h.down ? 1 : 0; o.hand = this.is('hand') ? 1 : 0;
    if (p) { if (p.x) o.steer = -p.x; if (p.gas > .05) o.gas = p.gas; if (p.brake > .05) o.brake = p.brake; }
    return o;
  },
  walk(o) {
    const h = this.held, p = this.pad; let x = (h.right ? 1 : 0) - (h.left ? 1 : 0) + this.stick.x, z = (h.down ? 1 : 0) - (h.up ? 1 : 0) + this.stick.y;
    if (p) { x += p.x; z += p.y; } const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } o.x = x; o.z = z; return o;
  }
};

/* ================= the overlay ================= */
const UI = {
  sayQ: [], sayT: 0, flashT: 0, last: {},
  init() {
    this.dialCv = $('dial'); this.mapCv = $('map'); this.sizeCanvases();
    addEventListener('resize', () => this.sizeCanvases());
  },
  sizeCanvases() { const d = Math.min(2, devicePixelRatio || 1); [this.dialCv, this.mapCv].forEach(c => { const w = c.clientWidth || 120; c.width = c.height = Math.round(w * d); }); this.face = null; },
  set(id, t) { if (this.last[id] !== t) { this.last[id] = t; $(id).textContent = t; } },
  show(id, on) { const k = '#' + id; if (this.last[k] !== on) { this.last[k] = on; $(id).hidden = !on; if (on && (id === 'dial' || id === 'map')) this.sizeCanvases(); if (id === 'count' || id === 'clock') this.placeT = 0; } },
  mode(m) { document.body.dataset.mode = m; this.sizeCanvases(); this.place(); this.place(); },
  /* tell the stylesheet where the goal box and the readouts end, so narrow windows can stack them; whatever changed is put right before the frame is drawn */
  settle() { if (this.placeT <= 0) this.place(); },
  place() { this.placeT = .25; const g = $('goal'), m = $('meters'), a = g.offsetHeight ? g.offsetTop + g.offsetHeight : 0, s = $('hud').style; if (this.pg !== a) { this.pg = a; s.setProperty('--g', a + 'px'); } const q = $('b-pause'), b = Math.max(a, m.offsetHeight ? m.offsetTop + m.offsetHeight : 0, q.offsetTop + q.offsetHeight); if (this.pm !== b) { this.pm = b; s.setProperty('--m', b + 'px'); } },

  goal(t, list = []) {
    if (this.last['goal-now'] !== t) { this.placeT = 0; $('goal').hidden = !t; } this.set('goal-now', t); const key = JSON.stringify(list); if (this.last.list === key) return; this.last.list = key; this.placeT = 0;
    const ul = $('goal-list'); ul.textContent = ''; list.forEach(i => { const li = document.createElement('li'); li.textContent = i.t; if (i.done) { li.className = 'done'; const s = document.createElement('span'); s.className = 'sr'; s.textContent = ' (done)'; li.append(s); } ul.append(li); });
  },
  meter(n, label, frac, note = '', tone = '') {
    const e = $('m' + n), on = label !== null; if (this.last['mm' + n] !== on) { this.last['mm' + n] = on; e.hidden = !on; this.placeT = 0; } if (!on) return;
    this.set('m' + n + '-l', label); this.set('m' + n + '-v', note);
    const w = Math.round(clamp(frac, 0, 1) * 200) / 2; if (this.last['w' + n] !== w) { this.last['w' + n] = w; $('m' + n + '-b').style.width = w + '%'; } if (e.dataset.tone !== tone) e.dataset.tone = tone;
  },
  count(t) { this.show('count', t !== null); if (t !== null) this.set('count', t); },
  prompt(t, frac = 0) { this.show('prompt', !!t); if (!t) return; this.set('prompt-t', t); const w = Math.round(clamp(frac, 0, 1) * 100); if (this.last.pf !== w) { this.last.pf = w; $('prompt-b').style.width = w + '%'; } },
  useKey(verb) { return this.touchName ? `Hold the hand button to ${verb}` : `Hold E to ${verb}`; },
  /* a strip of keys for the first seconds of a part that starts without its card */
  keys(part, sec) {
    this.keysT = Input.touch ? 0 : sec; const e = $('strip'); e.textContent = ''; const b = document.createElement('b'); b.textContent = part === 3 ? 'You are Bonnie, at the wheel' : part === 4 ? 'Go anywhere' : 'You are Clyde'; e.append(b);
    CARDS[part].keys.forEach(([a, k]) => { const s = document.createElement('span'), q = document.createElement('kbd'); q.textContent = k.replace('Arrows or W A S D', 'Arrows, WASD'); s.append(q, ' ' + a.replace('Drop roofing nails', 'Nails').replace('Slide the back end', 'Slide')); e.append(s); });
  },
  keyHints() { this.touchName = Input.touch; document.querySelectorAll('[data-keys]').forEach(e => { e.hidden = Input.touch; }); document.querySelectorAll('[data-touch]').forEach(e => { e.hidden = !Input.touch; }); },

  say(who, text, sec) { this.sayQ.push({ who, text, sec: sec || clamp(1.3 + text.length * .052, 1.9, 5.2) }); if (this.sayQ.length > 4) this.sayQ.splice(1, 1); },
  now(who, text, sec) { this.sayQ.length = 0; this.sayT = 0; this.say(who, text, sec); },
  hush() { this.sayQ.length = 0; this.sayT = 0; this.show('say', false); },
  flash(t, sub = '', sec = 2.4) { this.set('flash-t', t); this.set('flash-s', sub); const e = $('flash'); e.hidden = false; this.last['#flash'] = true; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); this.flashT = sec; },
  step(dt) {
    if ((this.placeT = (this.placeT || 0) - dt) <= 0) this.place();
    if (this.sayT > 0) { this.sayT -= dt; if (this.sayT <= 0 && !this.sayQ.length) this.show('say', false); }
    if (this.sayT <= 0 && this.sayQ.length) { const q = this.sayQ.shift(); this.set('say-w', q.who); this.set('say-t', q.text); this.show('say', true); this.sayT = q.sec; }
    if (this.flashT > 0 && (this.flashT -= dt) <= 0) this.show('flash', false);
    if (this.keysT > 0) { this.keysT -= dt; this.show('strip', this.keysT > 0 && !Input.touch); }
  },
  reset() { this.hush(); this.flashT = 0; this.show('flash', false); this.prompt(null); this.meter(1, null); this.meter(2, null); this.count(null); this.goal(''); this.clearTags(); this.show('dial', false); this.show('map', false); this.show('clock', false); this.show('strip', false); this.keysT = 0; Hurt.k = 0; },

  /* a dashboard dial: cream face, one red needle */
  dial(mph, limit = 0) {
    const c = this.dialCv, g = c.getContext('2d'), S = c.width, R = S / 2, A = v => (.75 + clamp(v, 0, 82) / 80 * 1.5) * Math.PI;
    if (!this.face || this.faceLim !== limit) {
      const f = this.face = document.createElement('canvas'); this.faceLim = limit; f.width = f.height = S; const q = f.getContext('2d'); q.translate(R, R);
      q.fillStyle = '#17302f'; q.beginPath(); q.arc(0, 0, R, 0, TAU); q.fill(); q.fillStyle = '#f6f0dc'; q.beginPath(); q.arc(0, 0, R * .91, 0, TAU); q.fill();
      if (limit) { q.strokeStyle = '#b4371f'; q.lineWidth = R * .07; q.beginPath(); q.arc(0, 0, R * .82, A(limit + 5), A(80)); q.stroke(); }
      q.strokeStyle = q.fillStyle = '#17302f'; q.textAlign = 'center'; q.textBaseline = 'middle';
      for (let v = 0; v <= 80; v += 5) { const a = A(v), big = v % 20 === 0; q.lineWidth = R * (big ? .045 : .022); q.beginPath(); q.moveTo(Math.cos(a) * R * .86, Math.sin(a) * R * .86); q.lineTo(Math.cos(a) * R * (big ? .7 : .77), Math.sin(a) * R * (big ? .7 : .77)); q.stroke(); if (big) { q.font = `600 ${R * .24}px Jost, sans-serif`; q.fillText(v, Math.cos(a) * R * .5, Math.sin(a) * R * .5); } }
      q.font = `500 ${R * .2}px Jost, sans-serif`; q.fillText('mph', 0, R * .66);
    }
    this.needle = damp(this.needle || 0, mph, 12, 1 / 60); const a = A(this.needle);
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, S, S); g.drawImage(this.face, 0, 0); g.translate(R, R); g.strokeStyle = '#b4371f'; g.lineCap = 'round'; g.lineWidth = R * .055; g.beginPath(); g.moveTo(-Math.cos(a) * R * .16, -Math.sin(a) * R * .16); g.lineTo(Math.cos(a) * R * .78, Math.sin(a) * R * .78); g.stroke(); g.fillStyle = '#17302f'; g.beginPath(); g.arc(0, 0, R * .09, 0, TAU); g.fill();
  },

  roadPaths() {
    if (!this.paths) this.paths = World.roads.map(r => { const p = new Path2D(); for (let i = 0; i < r.n; i++) i ? p.lineTo(r.X[i], r.Z[i]) : p.moveTo(r.X[i], r.Z[i]); return { p, r }; });
    if (!this.creek) { const w = World.creek, p = this.creek = new Path2D(); for (let i = 0; i < w.n; i++) i ? p.lineTo(w.X[i], w.Z[i]) : p.moveTo(w.X[i], w.Z[i]); }
    if (!this.lake) { /* the shore, felt out from the middle of the lake */ const p = this.lake = new Path2D(), n = 150; for (let i = 0; i < n; i++) { const s = Math.sin(i / n * TAU), c = Math.cos(i / n * TAU); let a = 0, b = 1500; for (let k = 0; k < 14; k++) { const m = (a + b) / 2; if (World.lakeD(300 + s * m, -900 + c * m, true) > 0) a = m; else b = m; } p.lineTo(300 + s * a, -900 + c * a); } p.closePath(); const q = this.blocks = new Path2D(); City.blocks.forEach(([x, z]) => q.rect(x - 46, z - 35, 92, 70)); }
  },
  /* the lake, the bridge and the city, under everything else on both maps. w: how wide to draw the bridge */
  beyond(g, w) {
    const C = CITY; g.fillStyle = '#7fb3ad'; g.fill(this.lake); g.fillStyle = '#c9a873'; g.beginPath(); g.arc(ISLE.x, ISLE.z, ISLE.r, 0, TAU); g.fill(); g.fillStyle = '#f1e2b6'; g.fillRect(C.x0, C.z0, C.x1 - C.x0, C.z1 - C.z0); g.fillStyle = '#a3957c'; g.fill(this.blocks); g.fillStyle = '#7f9f55'; g.fillRect(C.park[0] - 46, C.park[1] - 35, 92, 70);
    const [a, b] = City.A, [c, d] = City.B; g.lineCap = 'butt'; g.beginPath(); g.moveTo(ISLE.x, ISLE.z); g.lineTo(a, b); g.lineTo(c, d); g.strokeStyle = '#b4472e'; g.lineWidth = w * 1.5; g.stroke(); g.strokeStyle = '#f1e2b6'; g.lineWidth = w * .8; g.stroke(); g.lineCap = 'round';
  },
  /* the whole county on one sheet, north at the top, for the pause menu */
  county(c) {
    this.roadPaths(); const d = Math.min(2, devicePixelRatio || 1), W = c.clientWidth || 420, x0 = -960, x1 = 2460, z0 = -1660, z1 = 2170, k = W / (x1 - x0), H = Math.round(k * (z1 - z0)); c.width = W * d; c.height = H * d; c.style.height = H + 'px'; const g = c.getContext('2d'), X = x => (x - x0) * k, Z = z => (z - z0) * k, me = Roam.car, T = Chase.train;
    g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = '#5f7f45'; g.fillRect(0, 0, W, H); g.save(); g.scale(k, k); g.translate(-x0, -z0); g.lineJoin = g.lineCap = 'round'; this.beyond(g, 4 / k); g.fillStyle = '#b9ab7d'; g.fillRect(-236, -304, 472, 396);
    g.strokeStyle = '#7fb3ad'; g.lineWidth = 3 / k; g.stroke(this.creek); g.strokeStyle = '#17302f'; g.lineWidth = 1.4 / k; g.setLineDash([5 / k, 3 / k]); g.beginPath(); g.moveTo(-960, TRACK_Z); g.lineTo(2460, TRACK_Z); g.stroke(); g.setLineDash([]);
    this.paths.forEach(({ p, r }) => { g.strokeStyle = r.type === 'dirt' ? '#d9bd85' : '#f6ecc4'; g.lineWidth = (r.type === 'slab' ? 3.4 : r.half > 3.5 ? 2.5 : 1.8) / k; g.stroke(p); }); if (T.root.visible) { g.strokeStyle = '#17302f'; g.lineCap = 'butt'; g.lineWidth = 5 / k; g.beginPath(); g.moveTo(T.tail, TRACK_Z); g.lineTo(T.x, TRACK_Z); g.stroke(); } g.restore();
    g.lineJoin = 'round'; g.lineWidth = 1.8; g.strokeStyle = '#17302f'; const star = (x, y, r) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, q = i % 2 ? r * .45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); };
    JUMPS.forEach(j => { star(X(j.x), Z(j.z), 7.5); g.fillStyle = '#f6f0dc'; g.stroke(); g.fill(); });
    SPOTS.forEach(s => { g.beginPath(); g.arc(X(s.at[0]), Z(s.at[1]), 4.6, 0, TAU); g.fillStyle = Game.album[s.id] ? '#8fae8b' : '#f4d98b'; g.stroke(); g.fill(); });
    g.save(); g.translate(X(clamp(me.x, x0 + 40, x1 - 40)), Z(clamp(me.z, z0 + 40, z1 - 40))); g.rotate(Math.PI - me.yaw); g.beginPath(); g.moveTo(0, -11); g.lineTo(7.5, 8.5); g.lineTo(0, 4.2); g.lineTo(-7.5, 8.5); g.closePath(); g.fillStyle = '#b4371f'; g.strokeStyle = '#f6f0dc'; g.lineWidth = 2; g.stroke(); g.fill(); g.restore();
    g.font = `700 ${Math.max(14, W * .036)}px Jost, sans-serif`; g.textAlign = 'center'; g.fillStyle = '#f6f0dc'; g.strokeStyle = '#17302f'; g.lineWidth = 4; [['Stuart', 0, 180], ['Rock Island R.R.', 1640, 150], ['US 6', 1640, -60], ['The lake', 200, -900], ['The city', 1772, -1080]].forEach(([t, x, z]) => { g.strokeText(t, X(x), Z(z)); g.fillText(t, X(x), Z(z)); });
  },

  /* heading-up map with the road ahead */
  map(o) {
    const c = this.mapCv, g = c.getContext('2d'), S = c.width, R = S / 2, k = S / (o.span || 300); this.roadPaths();
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, S, S); g.save(); g.beginPath(); g.arc(R, R, R - 1, 0, TAU); g.clip(); g.fillStyle = '#5f7f45'; g.fillRect(0, 0, S, S);
    g.translate(R, S * .64); g.scale(k, k); g.rotate(o.yaw - Math.PI); g.translate(-o.x, -o.z); g.lineJoin = g.lineCap = 'round';
    g.strokeStyle = '#7fb3ad'; g.lineWidth = 12; g.stroke(this.creek); if (o.z < -20) this.beyond(g, 13);
    g.strokeStyle = '#17302f'; g.lineWidth = Math.max(2.2, 1.6 / k); g.setLineDash([5, 4]); g.beginPath(); g.moveTo(-900, TRACK_Z); g.lineTo(2500, TRACK_Z); g.stroke(); g.setLineDash([]);
    this.paths.forEach(({ p, r }) => { g.strokeStyle = r.type === 'dirt' ? '#c9a873' : '#f1e2b6'; g.lineWidth = Math.max(r.half * 1.7, 3.2 / k); g.stroke(p); });
    if (o.train) { g.strokeStyle = '#17302f'; g.lineWidth = Math.max(4.4, 4.5 / k); g.lineCap = 'butt'; g.beginPath(); g.moveTo(o.train[0], TRACK_Z); g.lineTo(o.train[1], TRACK_Z); g.stroke(); }
    g.restore(); g.save(); g.beginPath(); g.arc(R, R, R - 1, 0, TAU); g.clip();
    /* from here on in screen space: goals past the rim turn into arrows that point the way */
    const ca = Math.cos(o.yaw - Math.PI), sa = Math.sin(o.yaw - Math.PI), cy = S * .64, dpr = S / (c.clientWidth || 120); g.lineJoin = 'round'; g.strokeStyle = '#17302f'; g.lineWidth = 1.6 * dpr;
    (o.dots || []).forEach(d => {
      const dx = (d.x - o.x) * k, dz = (d.z - o.z) * k; let x = R + dx * ca - dz * sa, y = cy + dx * sa + dz * ca; const far = Math.hypot(x - R, y - R) > R - d.r * 1.6; g.fillStyle = d.c; g.beginPath();
      if (far) {
        if (!d.pin) return; const l = Math.hypot(x - R, y - cy), ux = (x - R) / l, uy = (y - cy) / l, B = uy * (cy - R), q = -B + Math.sqrt(Math.max(0, B * B - (cy - R) * (cy - R) + (R - d.r * 1.9) ** 2)), a = Math.atan2(uy, ux); x = R + ux * q; y = cy + uy * q;
        for (const [p, w] of [[1.7, 0], [-.9, 1.25], [-.35, 0], [-.9, -1.25]]) g.lineTo(x + (Math.cos(a) * p - Math.sin(a) * w) * d.r, y + (Math.sin(a) * p + Math.cos(a) * w) * d.r); g.closePath();
      } else if (d.star) { for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, q = i % 2 ? d.r * .6 : d.r * 1.5; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); } else g.arc(x, y, d.r, 0, TAU);
      g.fill(); g.stroke();
      if (d.t && !far) { g.save(); g.font = `600 ${13 * dpr}px Jost, sans-serif`; const w = g.measureText(d.t).width + d.r * 2.1 + 5 * dpr, half = Math.sqrt(Math.max(0, R * R - (y - R) ** 2)), east = x >= R ? x + w < R + half : x - w < R - half; /* beside the star, clear of the car if there is room */ g.textAlign = east ? 'left' : 'right'; g.textBaseline = 'middle'; g.lineWidth = 3.5 * dpr; const tx = x + (east ? 1 : -1) * d.r * 2.1; g.strokeText(d.t, tx, y); g.fillText(d.t, tx, y); g.restore(); }
    });
    g.restore(); g.save(); g.translate(R, S * .64); const q = S / 150; g.scale(q, q); g.fillStyle = '#b4371f'; g.strokeStyle = '#f6f0dc'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(0, -8.5); g.lineTo(6, 7); g.lineTo(0, 3.6); g.lineTo(-6, 7); g.closePath(); g.fill(); g.stroke(); g.restore();
    g.strokeStyle = '#17302f'; g.lineWidth = S * .026; g.beginPath(); g.arc(R, R, R - S * .013, 0, TAU); g.stroke();
  },

  /* nerve bars that ride over people's heads */
  tags: {},
  tag(id, pos, cam, v, text = '', hot = false) {
    let t = this.tags[id]; if (!t) { const e = document.createElement('div'); e.className = 'tag'; e.innerHTML = '<span></span><i><b></b></i>'; $('tags').append(e); t = this.tags[id] = { e, s: e.firstChild, b: e.querySelector('b'), k: '' }; }
    _p.copy(pos).project(cam); const x = (_p.x + 1) / 2 * innerWidth, y = (1 - _p.y) / 2 * innerHeight, k = Math.round(v) + text + hot;
    t.e.hidden = _p.z > 1; t.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
    if (t.k !== k) { t.k = k; t.s.textContent = text; t.b.style.width = clamp(v, 0, 100) + '%'; t.e.dataset.tone = hot ? 'hot' : v > 66 ? 'high' : v > 33 ? 'mid' : ''; }
  },
  dropTag(id) { const t = this.tags[id]; if (t) { t.e.remove(); delete this.tags[id]; } },
  clearTags() { Object.keys(this.tags).forEach(k => this.dropTag(k)); }
};
