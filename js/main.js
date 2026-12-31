'use strict';
/* The game itself: boot, screens, the loop, saving, picture quality, the mirror, the press photo. */

let Puff = null;

const CARDS = {
  1: { h: 'Ride into Stuart', p: ['You are Clyde. Drive in without being noticed and park by the First National Bank, at Division and Second.', 'In town the gas pedal holds you near 20. Stay off the walks and mind the marshal. The three errands are optional: each one helps later, and each one gets you looked at.'],
    keys: [['Drive', 'Arrows or W A S D'], ['Hurry through town', 'Hold Space'], ['Look back', 'C'], ['Put the car on the road', 'R']], touch: 'Steer with your left thumb. Gas and brake are on the right.', go: 'Drive in' },
  2: { h: 'Hold the bank', p: ['You are Clyde. Look away from people and their nerves climb. Anyone who snaps runs for the alarm, the telephone or the door.', 'The light on the floor is where you are looking. You look down to bag money, so look up between handfuls. Less heat means a longer head start.'],
    keys: [['Walk', 'Arrows or W A S D'], ['Watch people', 'Mouse, or leave it to Clyde'], ['Do things', 'Hold E or the mouse button'], ['Shoot the ceiling', 'Space']], touch: 'Walk with the stick. Clyde watches whoever is closest to running. Hold the hand to do things.', go: 'Go in' },
  3: { h: 'The getaway', p: ['You are Bonnie, at the wheel. Take Division south, turn left on the highway, and beat the Rock Island freight to the crossing. If you do, the train shuts the road behind you.', 'Then lose whoever is left in the hills and reach the Ford hidden in the timber.'],
    keys: [['Drive', 'Arrows or W A S D'], ['Drop roofing nails', 'Q'], ['Slide the back end', 'Space'], ['Horn', 'H'], ['Look back', 'C']], touch: 'Steer on the left, gas and brake on the right. Nails and horn sit above the pedals.', go: 'Drive' },
  4: { keys: [['Drive', 'Arrows or W A S D'], ['Take a picture', 'E'], ['Slide', 'Space'], ['Horn', 'H'], ['Look back', 'C'], ['Back to the road', 'R'], ['Map', 'P']] } /* free drive has no card, only the strip of keys */
};

const Game = {
  part: 0, cp: 0, state: 'boot', carry: freshCarry(), saved: {}, muted: false, calm: false, slowT: 0, slowK: 1, best: {}, open: 1, album: {}, roam: {}, picture: 'auto',

  /* ================= boot ================= */
  async boot(hot = {}) {
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; Plants.U.uBreeze.value = this.calm ? .22 : 1; this.load(); if (hot.open) this.open = Math.max(this.open, hot.open); this.tidy(Object.assign({}, hot.album, this.album), Object.assign({}, hot.roam, this.roam));
    const bar = (t, f) => { $('load-t').textContent = t; $('load-b').style.width = Math.round(f * 100) + '%'; }, rest = () => new Promise(r => setTimeout(r, 0));
    let gl = null; try { gl = this.gl = new THREE.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' }); if (!gl.capabilities.isWebGL2) throw 0; } catch (e) { return this.broken('This game needs WebGL 2, and the browser would not start it. Try another browser, or turn on hardware acceleration in its settings.'); }
    gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; const w = this.world = new THREE.Scene(), air = this.air = new THREE.Scene(), sh = gl.shadowMap, cast = sh.render;
    /* by the time this is called, what goes into the picture itself has been chosen */ sh.render = (l, s, c) => { const wood = s === w && sh.autoUpdate; if (wood) Plants.small(true); cast.call(sh, l, s, c); if (wood) Plants.small(false); };
    Film.init(gl); Sky.build(gl, w); Shaders.early(gl);
    $('view').addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = 'The graphics driver stopped. Reload the page to carry on; finished parts are saved.'; if (!this.covered) this.broken(this.lost); /* never over a page someone is reading */ });
    await Promise.race([Promise.all(['700 20px Jost', '400 20px Limelight', '800 20px Jost', '600 20px Jost', '400 20px "League Gothic"'].map(f => document.fonts.load(f))).catch(() => {}), new Promise(r => setTimeout(r, 4500))]);
    Signs.init(); World.init(w); Rig.cam = new THREE.PerspectiveCamera(58, 1, .4, 9000);
    for (const [t, f] of World.build()) { bar(t, f * .8); await rest(); }
    bar('Counting the drawers', .84); await rest(); Puff = new Puffs(260, 0xe9d6a6); air.add(Puff.mesh); Debris.init(w); Motes.init(w); Chase.setup(); await rest(); Roam.setup(); await rest(); bar('Dialing the vault', .92); await rest(); Bank.build(); bar('Starting the Oldsmobile', .94); await rest();
    Input.init(); UI.init(); Mirror.init(); this.wire(); Quality.start(); this.resize(); addEventListener('resize', () => this.resize()); await this.warm(f => bar('Starting the Oldsmobile', .94 + .06 * f));
    $('loading').hidden = true; this.title(); this.last = performance.now(); requestAnimationFrame(t => this.frame(t));
    window.claude?.hot?.snapshot?.(() => ({ open: this.open, album: this.album, roam: this.roam }));
  },
  /* behind the loading bar: wait for the last shaders, find the picture level that fits, and draw what the game would otherwise stop to prepare in the middle of play: the inside of the bank, the red
     edge of a hit, and one throwaway press photo */
  async warm(tell) {
    const gl = this.gl; Title.enter(); Hurt.init(); Shaders.ask(gl, [this.world, Rig.cam], [this.air, Rig.cam], [Bank.scene, Bank.cam], [Bank.air, Bank.cam], [Mirror.sc, Mirror.o], [Hurt.sc, Hurt.cam]);
    for (let i = 0; i < 1500; i++) { const k = Shaders.ready(gl); tell(k); if (k === 1) break; await new Promise(r => setTimeout(r, 15)); } Shaders.fill(gl);
    Noise.bake(gl); Quality.gauge(() => { Sky.step(gl, 0); this.look(Rig.cam); }); Bank.picture(gl); Hurt.k = .01; Hurt.draw(gl); Hurt.k = 0; this.crop().getContext('2d').getImageData(0, 0, 1, 1);
  },
  broken(t) { $('loading').hidden = false; $('load-t').textContent = t; $('load-bar').hidden = true; this.state = 'broken'; },
  resize() { const w = innerWidth, h = innerHeight; if (!this.gl) return; Quality.fit(); this.gl.setSize(w, h, false); Film.fit(this.gl.domElement.width, this.gl.domElement.height, Quality.level); Rig.cam.aspect = w / h; Rig.cam.updateProjectionMatrix(); Rig.fov = 0; if (Bank.scene) Bank.resize(); Mirror.place(); UI.place(); this.lifted = -1; if (this.state === 'title') Title.frame(0); if (this.state === 'garage') Roam.preview(0); if (this.state === 'pause' && this.part === 4 && !$('pause').hidden) UI.county($('county')); },
  /* short phones: slide the picture up so the thumbs and the talk do not cover the car */
  lift() { if (this.state === 'garage' || (this.part === 4 && Roam.from)) return; /* the garage frames its own picture */ const on = (this.part === 1 || this.part > 2) && !Cut.on && !(this.part === 4 && Roam.shot) && Input.touch && innerHeight > innerWidth && innerWidth < 761, k = on ? clamp(276 / innerHeight - .33, 0, .14) : 0; if (k === this.lifted) return; this.lifted = k; if (k) Rig.cam.setViewOffset(innerWidth, innerHeight, 0, innerHeight * k, innerWidth, innerHeight); else { Rig.cam.clearViewOffset(); Rig.cam.aspect = innerWidth / innerHeight; Rig.cam.updateProjectionMatrix(); } },

  /* ================= saving (this browser only) ================= */
  load() { try { const s = JSON.parse(localStorage.getItem('stuart-1934') || '{}'); this.best = s.best || {}; this.open = clamp(s.open || 1, 1, 3); this.muted = !!s.muted; this.picture = s.picture === 'best' || s.picture === 'fast' ? s.picture : 'auto'; this.tidy(s.album, s.roam); } catch (e) { /* storage is off; play on */ } },
  /* only what the free drive knows: which pictures were taken, in what car, at what hour, and a few records */
  tidy(a, r) { this.album = {}; this.roam = {}; SPOTS.forEach(({ id }) => { const v = a && a[id]; if (Array.isArray(v) && RIDES.some(q => q.id === v[0]) && HOURS.some(q => q[0] === v[1])) this.album[id] = [v[0], v[1]]; }); if (r) { ['top', 'jump', 'close', 'hop', 'beat', 'lost', 'tickets', 'runs'].forEach(k => { if (r[k] > 0 && r[k] < 1e6) this.roam[k] = +r[k]; }); ['car', 'hour'].forEach(k => { if (typeof r[k] === 'string') this.roam[k] = r[k]; }); } },
  save() { try { localStorage.setItem('stuart-1934', JSON.stringify({ best: this.best, open: this.open, muted: this.muted, picture: this.picture, album: this.album, roam: this.roam })); } catch (e) { /* same */ } },

  /* ================= screens ================= */
  screen(id) { this.covered = id === 'paper' || id === 'story' || id === 'album'; if (this.lost && !this.covered && this.state !== 'broken') this.broken(this.lost); document.querySelectorAll('.screen').forEach(s => { s.hidden = s.id !== id; }); document.body.classList.toggle('menu', !!id); Input.playing = !id; Input.aim(null); if (id) { const e = $(id); e.scrollTop = 0; const b = e.querySelector('[data-first]') || e.querySelector('button'); if (b) Input.pad ? Input.aim(b) : Input.focus(b); } },
  wire() {
    const on = (id, fn) => $(id).addEventListener('click', () => { Sound.start(); Sound.ui(); fn(); });
    on('b-start', () => this.fresh(1)); on('b-help', () => { this.helpFrom = 'title'; this.screen('help'); }); on('b-help2', () => { this.helpFrom = 'pause'; this.screen('help'); }); on('b-back', () => this.screen(this.helpFrom)); on('b-card', () => this.begin());
    on('b-resume', () => this.togglePause()); on('b-restart', () => this.retry(true)); on('b-check', () => this.retry()); on('b-road', () => { this.togglePause(); Input.hits.reset = 1; }); on('b-quit', () => this.title()); on('b-retry', () => this.retry()); on('b-fquit', () => this.title()); ['b-again', 'b-again2'].forEach(id => on(id, () => this.fresh(1))); ['b-title', 'b-title2'].forEach(id => on(id, () => this.title())); ['b-next', 'b-next2'].forEach(id => on(id, () => Story.open('paper'))); on('b-story', () => Story.open('title')); on('b-back2', () => this.screen('paper')); on('b-back3', () => Story.from === 'paper' ? this.screen('paper') : this.title()); on('b-pause', () => this.togglePause());
    ['b-free', 'b-free2', 'b-garage'].forEach(id => on(id, () => this.garage())); on('b-drive', () => this.drive()); on('b-gback', () => this.title()); on('b-galbum', () => Album.open('garage')); on('b-album', () => Album.open('pause')); on('b-aback', () => this.screen(Album.from)); on('b-print', () => this.keep());
    document.querySelectorAll('[data-hour]').forEach(b => b.addEventListener('click', () => { Sound.ui(); Roam.clock(b.dataset.hour); Roam.lights(); this.ambient(0); this.hours(); }));
    on('skip', () => { Cut.skip = true; }); document.querySelectorAll('[data-sound]').forEach(b => b.addEventListener('click', () => { Sound.start(); this.mute(); })); document.querySelectorAll('#parts [data-part]').forEach(b => b.addEventListener('click', () => { Sound.start(); Sound.ui(); this.fresh(+b.dataset.part); })); this.soundLabel();
    on('b-look', () => { this.picture = { auto: 'best', best: 'fast', fast: 'auto' }[this.picture]; this.save(); this.lookLabel(); Quality.choose(); this.draw(); }); this.lookLabel();
  },
  mute() { this.muted = !this.muted; Sound.setMute(this.muted); this.soundLabel(); this.save(); },
  lookLabel() { $('b-look').textContent = 'Picture: ' + { auto: 'automatic', best: 'best', fast: 'fastest' }[this.picture]; },
  soundLabel() { document.querySelectorAll('[data-sound]').forEach(b => { b.textContent = this.muted ? 'Sound: off' : 'Sound: on'; b.setAttribute('aria-pressed', String(!this.muted)); }); },
  title() {
    this.leavePart(); this.part = 0; this.state = 'title'; Cut.on = false; UI.reset(); UI.mode('title'); Title.enter(); this.screen('title'); Sound.hush(false); Sound.music('title');
    $('parts').hidden = this.open < 2; document.querySelectorAll('#parts [data-part]').forEach(b => { b.hidden = +b.dataset.part > this.open; }); const b = this.best; $('best').textContent = b.secs ? `Best clean run: ${clockText(b.secs)}` : ''; $('best').hidden = !b.secs;
  },
  leavePart() { const p = PARTS[this.part]; if (p && p.leave) p.leave(); Cut.on = false; UI.show('skip', false); if (this.part === 3) Chase.idle(); Sound.drive(null, false); Sound.train(999, 10, false); this.slowT = 0; },

  /* ================= free drive ================= */
  garage() { this.leavePart(); this.part = 4; this.cp = 0; document.body.dataset.part = 4; UI.reset(); UI.mode('title'); Roam.show(); this.state = 'garage'; this.screen('garage'); Roam.preview(0); Sound.hush(false); Sound.music('title'); },
  drive() { Quality.again(); this.screen(null); Roam.enter(); this.state = 'play'; Input.clear(); $('b-drive').blur(); World.tick = 0; this.step(1 / 60); },
  /* a white flash, then the print in your hand */
  snap(s) { this.album[s.id] = [Roam.ride.id, Roam.hour]; this.save(); this.state = 'print'; this.clear = performance.now() + 700; Input.clear(); UI.prompt(null); Sound.drive(null, false); Sound.train(999, 10, false); Sound.shutter(); Album.print(s); this.screen('print'); },
  keep() { if (this.state !== 'print') return; this.state = 'play'; this.screen(null); Input.clear(); $('b-print').blur(); Album.rings(); if (Album.count() === SPOTS.length) Roam.once('all', () => { Sound.good(); UI.flash('The album is full', 'You can borrow the marshal’s car now', 4); }); },
  hours() { document.querySelectorAll('[data-hour]').forEach(b => { b.setAttribute('aria-pressed', String(b.dataset.hour === Roam.hour)); }); },

  /* ================= playing ================= */
  fresh(part) { this.leavePart(); this.carry = freshCarry(); if (part > 1) this.carry.heat = 20; if (part > 2) { this.carry.take = 1500; this.carry.vaulted = true; this.carry.heat = 45; this.carry.partial = true; } if (part === 2) this.carry.partial = true; this.go(part); },
  go(part, straight) { if (this.part && this.part !== part) this.leavePart(); Quality.again(); this.part = part; this.cp = 0; this.carry.ease = 0; this.saved[part] = Object.assign({}, this.carry); if (part > this.open) { this.open = part; this.save(); } this.enter(0); if (straight) UI.keys(part, 11); else this.card(part); },
  enter(cp) { Cut.on = false; document.body.dataset.part = this.part; if (this.part < 4) Day.set('morning'); PARTS[this.part].enter(this.carry, cp); this.state = 'play'; Input.clear(); World.tick = 0; /* pick out the scenery for this place, not the last one */ this.step(1 / 60); },
  card(n) {
    const c = CARDS[n]; this.state = 'card'; UI.sayT = Math.max(UI.sayT, 0); $('card-h').textContent = c.h; const p = $('card-p'); p.textContent = ''; c.p.forEach(t => { const e = document.createElement('p'); e.textContent = t; p.append(e); });
    const k = $('card-k'); k.textContent = ''; c.keys.forEach(([a, b]) => { const r = document.createElement('div'), x = document.createElement('dt'), y = document.createElement('dd'); x.textContent = a; y.textContent = b; r.append(x, y); k.append(r); }); $('card-t').textContent = c.touch; UI.keyHints(); $('b-card').textContent = c.go; this.screen('card'); Sound.drive(null, false);
  },
  begin() { this.screen(null); this.state = 'play'; Input.clear(); $('b-card').blur(); },
  retry(whole) { this.screen(null); if (whole) this.cp = 0; const cp = this.part === 2 ? 0 : this.cp, keep = this.carry; this.leavePart(); this.carry = Object.assign({}, this.saved[this.part], { retries: keep.retries, chaseSecs: cp ? keep.chaseSecs : 0, train: cp ? keep.train : null, bare: !!cp && !!keep.bare, nailed: cp ? keep.nailed || 0 : 0, stopped: cp ? keep.stopped : 0, bestJump: keep.bestJump, ease: keep.ease }); Sound.hush(false); this.enter(cp); },
  /* each failed try at the same spot makes the next one a little easier */
  fail(h, p) { this.state = 'fail'; const e = this.carry.ease = Math.min(4, this.carry.ease + 1); if (e > 1) p += ' The next try gives you a little more room.'; Sound.drive(null, false); Sound.train(999, 10, false); Sound.music(null); Sound.bad(); $('fail-h').textContent = h; $('fail-p').textContent = p; $('b-retry').textContent = this.back() || 'Try again'; setTimeout(() => { if (this.state === 'fail') this.screen('fail'); }, 700); },
  togglePause() {
    if (this.state === 'play') { this.state = 'pause'; $('pause-h').textContent = PARTS[this.part].title; const free = this.part === 4; document.querySelectorAll('.free').forEach(e => { e.hidden = !free; }); $('b-restart').hidden = free; if (free) { this.hours(); $('b-album').textContent = `Album: ${Album.count()} of ${SPOTS.length}`; } $('b-road').hidden = this.part === 2 || Cut.on; $('b-check').hidden = !this.back() || Cut.on; $('b-check').textContent = this.part === 1 ? 'Back to the town sign' : 'Back to the last checkpoint'; this.screen('pause'); if (free) UI.county($('county')); Sound.hush(true); Sound.drive(null, false); Sound.train(999, 10, false); }
    else if (this.state === 'pause') { this.state = 'play'; this.screen(null); Input.clear(); Sound.hush(false); }
  },
  /* where another try would start, when that is not the beginning */
  back() { return !this.cp || this.part === 2 ? '' : this.part === 1 ? 'Try again from the town sign' : 'Try again from the last checkpoint'; },
  autoPause() { if (this.state === 'play') this.togglePause(); },
  slow(t, k) { if (!this.calm) { this.slowT = t; this.slowK = k; } },
  photo() { this.wantPhoto = 3; },
  finish() {
    const c = this.carry; this.leavePart(); /* takes the roadblocks down, or the next game could not get into town */ this.state = 'results'; this.part = 0; const secs = c.secs + c.chaseSecs; if (!c.partial && c.take >= 1500 && (!this.best.secs || secs < this.best.secs)) { this.best.secs = Math.round(secs); c.record = true; } this.save(); UI.reset(); UI.mode('title'); Sound.music('end'); Press.print(c); this.screen('paper');
  },

  /* ================= the loop ================= */
  frame(t) {
    requestAnimationFrame(q => this.frame(q)); let dt = (t - this.last) / 1000; this.last = t; if (this.state === 'broken') return; if (this.covered) { Input.poll(); Input.menu(clamp(dt, .001, .05)); return Input.endFrame(); } /* a page of print hides the whole picture */ Quality.watch(dt); dt = clamp(dt, .001, .05); this.tick(dt); this.draw();
  },
  tick(dt) {
    this.aged = (this.aged || 0) + dt; AIR.time.value = (AIR.time.value + dt) % 3600; Input.poll(); if (!Input.playing) Input.menu(dt); if (this.slowT > 0) { this.slowT -= dt; dt *= this.slowK; }
    if (this.state === 'play') this.step(dt); else if (this.state === 'title') Title.frame(dt); else if (this.state === 'garage') Roam.preview(dt); else if (this.state === 'print' && performance.now() > this.clear && Input.hit('use')) this.keep(); else if (this.state === 'pause' && this.part === 4 && Day.k < 1) { Day.step(dt); Roam.lights(); this.ambient(0); } /* the hour changes behind the map */ else if (this.state === 'fail' && this.part !== 2) this.ambient(dt);
    Input.endFrame();
  },
  step(dt) {
    UI.step(dt); this.clock = (this.clock || 0) + dt; const p = PARTS[this.part]; if (Cut.on) Cut.step(dt); else if (p) p.step(dt); if (this.part !== 2 || Cut.on) this.ambient(dt);
  },
  ambient(dt) { World.tip(dt); Puff.step(dt, Rig.cam); Motes.step(dt, Rig.cam, this.movers()); Debris.step(dt); Markers.step(this.clock || 0); const c = Rig.cam.position, d = Rig.cam.getWorldDirection(_dir), k = 42; World.follow(c.x + d.x * k, World.ground(c.x, c.z).y, c.z + d.z * k, dt, Rig.cam); },
  /* everything near enough to stir the leaves */
  movers() { const L = [], c = Rig.cam.position, p = PARTS[this.part], add = q => { if (q && q.vx !== undefined && Math.abs(q.x - c.x) < 60 && Math.abs(q.z - c.z) < 60) L.push(q); }; if (p) { add(p.car); if (p.pack) p.pack.forEach(h => add(h.car)); if (p === Roam) add(Law.car); } const T = Chase.train; if (T && T.root.visible) for (let k = 0; k < 3; k++) add({ x: T.x - 4 - k * 9, y: TRACK_Y, z: TRACK_Z, vx: T.v, vz: 0 }); return L; },
  draw() {
    UI.settle(); const gl = this.gl, indoors = this.part === 2 && !Cut.on; if (this.wantPhoto && --this.wantPhoto === 0) this.shoot(); this.lift();
    Sky.step(gl, this.aged || 0); Water.step(this.aged || 0); this.aged = 0; if (indoors) Bank.picture(gl); else { this.look(Rig.cam); if (this.state === 'play' && !Cut.on && (this.part === 3 || (this.part === 4 && Law.state === 'chase' && !Roam.shot && !Roam.from))) Mirror.draw(gl); else Mirror.hide(); if (this.part === 3 && !Cut.on) Hurt.draw(gl); }
  },
  /* one picture of the country, on the whole page or on a part of it. still: a single one, not one of many in a row. The photo at the crossing is taken in the middle of the race and makes do with the grass that stands there already */
  look(cam, view, still = cam !== Rig.cam) { const p = PARTS[this.part], c = p && p.car; Plants.place(cam, Mirror.shown ? 420 : 0); Streets.place(cam); this.under(cam); if (cam !== this.pcam) Meadow.step(this.gl, cam, c && c.x !== undefined ? c : null, still); const q = cam.position; AIR.expo.value = Day.expo * (1 + .36 * (1 - Sky.U.uMoon.value) * smooth(4, 70, World.cityD(q.x, q.z)) * smooth(70, 25, q.y)); /* between tall buildings the eye opens up a little */ Film.draw(this.gl, this.world, cam, this.air, { sun: World.sun, view }); AIR.expo.value = Day.expo; },
  /* the ten cars nearest the camera, for the dark patch that each of them has under it */
  under(cam) {
    const p = cam.position, L = [], add = (x, z, yaw, l) => { const d = (x - p.x) ** 2 + (z - p.z) ** 2; if (d < 4900) L.push([d, x, z, yaw, l]); }; Object.values(Cast.cars).forEach(c => { if (c.root.visible && !(c.air && c.y - c.g.y > .5)) add(c.x, c.z, c.yaw, c.kind === 'truck' ? 3 : 2.2); });
    World.stood.forEach(q => add(...q)); if (Streets.all && Streets.all.visible) Streets.cars.forEach(q => add(q.x, q.z, q.yaw, 2.2)); L.sort((a, b) => a[0] - b[0]); AIR.cars.value.forEach((v, i) => { const q = L[i]; q ? v.set(q[1], q[2], q[3], q[4]) : v.set(0, 1e5, 0, 2); });
  },
  /* one frame from a camera set down beside the crossing, wide enough for both the car and the engine */
  shoot() {
    const gl = this.gl, cam = this.pcam || (this.pcam = new THREE.PerspectiveCamera(44, 1.5, .4, 9000)), c = Chase.car, T = Chase.train, at = Chase.hop && !Chase.crossed ? c.x : CROSS_X, x = at + 15, z = TRACK_Z + 17, a = Math.atan2(c.x - x, c.z - z), b = Math.atan2(Math.max(T.x, at - 90) - x, TRACK_Z - z), d = wrapA(b - a), m = a + d * .5, h = clamp(Math.abs(d) + .34, .62, 1.2);
    cam.aspect = innerWidth / innerHeight; cam.fov = 2 * Math.atan(Math.tan(h / 2) / Math.min(cam.aspect, 4 / 3)) * 180 / Math.PI; cam.position.set(x, World.ground(x, z).y + 1.7, z); cam.lookAt(x + Math.sin(m) * 40, cam.position.y + 2.6, z + Math.cos(m) * 40); cam.updateProjectionMatrix();
    const v = Markers.list.map(q => q.g.visible); Markers.list.forEach(q => { q.g.visible = false; }); this.look(cam); Markers.list.forEach((q, i) => { q.g.visible = v[i]; }); this.carry.photo = this.crop();
  },
  crop() { const s = this.gl.domElement, o = document.createElement('canvas'), r = 4 / 3, w = Math.min(s.width, s.height * r), h = w / r; o.width = 800; o.height = 600; o.getContext('2d').drawImage(s, (s.width - w) / 2, (s.height - h) / 2, w, h, 0, 0, 800, 600); return o; }
};
const PARTS = [null, Town, Bank, Chase, Roam], _dir = new THREE.Vector3(), clockText = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/* ================= the overlook ================= */
const Title = {
  enter() {
    Cast.hide(); World.restorePosts(); World.shadowSpan(46); Puff.clear(); Debris.a.forEach(p => { p.t = Math.min(p.t, .01); });
    Day.set('dawn'); this.car = Cast.car('show', 'olds', [], {}); this.b = Cast.person('bonnieT', LOOKS.bonnie); this.c = Cast.person('clydeT', LOOKS.clyde); World.tick = 0; this.t = 0; this.stage(); this.frame(.016);
  },
  /* set the car and the couple down where this window has room for them */
  stage() {
    const a = this.asp = Rig.cam.aspect, tall = this.tall = a < .95; this.fov = tall ? 50 : 40; this.x = -358; this.z = 246; this.y = LEDGE.y + 4;
    const fx = .615, fz = -.788, rx = .788, rz = .615, hw = Math.tan(this.fov * Math.PI / 360) * a, d = tall ? 13.6 : 15, n = tall ? .1 : clamp(1 - 3.4 / (hw * d), .1, .52), at = (f, r) => [this.x + fx * f + rx * r, this.z + fz * f + rz * r], r0 = n * hw * d;
    const [cx, cz] = at(d, r0); this.car.place(cx, cz, Math.atan2(rx * .82 - fx * .57, rz * .82 - fz * .57)); const face = (p, f, r, turn) => { const [x, z] = at(f, r); Cast.put(p, x, z, Math.atan2(this.x - x, this.z - z) + turn); }; face(this.b, d - 2.5, r0 - .1, .3); face(this.c, d - 1.35, r0 - 1.75, .42);
  },
  frame(dt) {
    if (!this.car) return; if (this.asp !== Rig.cam.aspect) this.stage(); this.t += dt; const cam = Rig.cam, k = Game.calm ? 0 : Math.sin(this.t * .16) * .5; this.b.pose('hips', dt || .016, 0); this.c.pose('lean', dt || .016, 0);
    Rig.clip(.4); cam.position.set(this.x + .788 * k, this.y, this.z + .615 * k); cam.lookAt(this.x + .615 * 50, this.y + (this.tall ? 4.6 : 1.2), this.z - .788 * 50); Rig.fov = 0; if (cam.fov !== this.fov) { cam.fov = this.fov; cam.updateProjectionMatrix(); } World.follow(this.car.x, this.car.y, this.car.z, dt, cam); if (dt) Motes.step(dt, cam, []); UI.step(dt);
  }
};

/* ================= shaders ================= */
/* The driver builds these, and on some computers the large ones take it the best part of a second each. So it is asked for all of them first thing, works on as many at a time as it likes, and the world
   is put together meanwhile. three.js would wait for every single one, because it wants to know what numbers a shader takes: while asking, it hears "none", and gets the right answer when they are finished. */
const Shaders = {
  mats: new Set(),
  ask(gl, ...sets) {
    const g = gl.getContext(), get = g.getProgramParameter; gl.debug.checkShaderErrors = false; g.getProgramParameter = (p, k) => (k === g.ACTIVE_UNIFORMS ? 0 : get.call(g, p, k));
    try { sets.forEach(([scene, cam]) => { scene.traverse(o => { if (o.material) this.mats.add(o.material); }); gl.compile(scene, cam); }); } finally { delete g.getProgramParameter; } g.flush();
  },
  /* the ones that take longest, on a stage of their own with the same lights as the country and the bank. Whatever is drawn with the same shader later finds it there */
  early(gl) {
    const lit = new THREE.Scene(), bare = new THREE.Scene(), sun = new THREE.DirectionalLight(), herd = { isInstancedMesh: true, instanceMatrix: _one, instanceColor: null }, put = (to, m, o) => to.add(Object.assign(new THREE.Mesh(Blit.tri, m), o)); sun.castShadow = true; lit.add(sun, new THREE.HemisphereLight());
    [City, World, Plants, Meadow, Water, Noise].forEach(q => q.paint()); [City.mat, City.pave, MAT.road].forEach(m => put(lit, m)); put(lit, MAT.vc, herd); put(lit, World.landMat); put(lit, Plants.mat, herd); [Meadow.mat, Signs.paper({ map: new THREE.Texture(), alphaTest: .4 }), Water.mat, moteMat(), Sky.dome.material].forEach(m => put(lit, m));
    [THREE.BackSide, THREE.DoubleSide].forEach(side => { [{}, herd].forEach(o => put(lit, new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side }), o)); put(lit, plain({ clear: true, side })); }); /* what casts a shadow, and markers */
    put(bare, puffMat(), Object.assign({}, herd, { instanceColor: _one })); [Noise.mat, Sky.march, Sky.envMat, ...Film.shaders()].forEach(m => put(bare, m)); this.ask(gl, [lit, Blit.cam], [bare, Blit.cam]);
  },
  /* how many are finished, from 0 to 1 */
  ready(gl) { const g = gl.getContext(), x = g.getExtension('KHR_parallel_shader_compile'), all = gl.info.programs; return x ? all.filter(p => g.getProgramParameter(p.program, x.COMPLETION_STATUS_KHR)).length / all.length : 1; },
  fill(gl) {
    const g = gl.getContext(); let U; gl.info.programs.forEach(p => { const u = p.getUniforms(); U = u.constructor; if (!u.seq.length) Object.assign(u, new U(g, p.program)); });
    this.mats.forEach(m => { const k = gl.properties.get(m); if (k.currentProgram) k.uniformsList = U.seqWithValue(k.currentProgram.getUniforms().seq, k.uniforms); }); this.mats.clear();
  }
};

/* ================= picture quality: starts high, steps down if frames run long ================= */
const Quality = {
  level: 3, best: 3, from: 3, goal: 1 / 43, lock: false, sum: 0, n: 0, worst: 0, slow: 0, was: 0, rest: 2, st: '', fine: false, fails: [0, 0, 0, 0],
  /* how many dots a picture may have at each level, and how fine they may be */
  DOTS: [.5e6, 1.05e6, 1.7e6, 2.7e6], FINE: [.8, 1, 1.4, 2],
  start() { if (matchMedia('(pointer: coarse)').matches) this.level = this.best = 2; this.choose(); },
  /* what the player asked for in the pause menu: all of it, as little as possible, or whatever this machine can carry */
  choose() { const p = Game.picture; if (p !== 'auto' && !this.lock) this.own = this.level; this.lock = p !== 'auto'; this.set(p === 'best' ? this.best : p === 'fast' ? 0 : this.own ?? this.level); },
  /* behind the loading bar: draw the first view at the second lowest level, over and over for up to half a second, wait for the graphics card to finish each one, and begin at the level that fits.
     The quickest one counts: a card that was asleep is three times as slow at first. The best level draws more dots, on a large screen up to two and a half times as many. A card that needs 6 ms here has shown 60 and more
     pictures a second there, and to go up later costs a short stop, with the first picture at the new level */
  gauge(draw) {
    if (this.lock) { draw(); return; } const g = Game.gl.getContext(), dot = new Uint8Array(4), time = () => { const t = performance.now(); World.tick = 0; draw(); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, dot); return performance.now() - t; };
    this.level = 1; this.apply(); time(); let ms = 1e4, all = 0; for (let i = 0; i < 50 && all < 500 && ms > 4 && !(i > 2 && ms > 60); i++) { const t = time(); all += t; ms = Math.min(ms, t); } this.took = ms; const more = (this.ratio(3) / this.ratio(1)) ** 2, l = Math.min(this.best, ms < 7 && ms * more < 12.5 ? 3 : ms < 10 ? 2 : ms < 45 ? 1 : 0); if (l !== 1) { this.level = l; this.apply(); time(); }
  },
  set(l) { this.level = clamp(l, 0, this.best); this.sum = this.n = this.worst = this.slow = 0; this.fine = false; this.rest = 1.5; this.apply(); },
  apply() {
    const gl = Game.gl, l = this.level; this.fit(); gl.setSize(innerWidth, innerHeight, false); const size = [1024, 1024, 2048, 2048][l];
    [World.sun, Bank.sun].forEach(s => { if (!s) return; if (s.shadow.mapSize.x !== size) { s.shadow.mapSize.set(size, size); if (s.shadow.map) { s.shadow.map.dispose(); s.shadow.map = null; } } }); World.reach = [800, 1200, 1700, 2300][l]; Motes.size(l); AIR.fine.value = l > 0 ? 1 : 0; Film.fit(gl.domElement.width, gl.domElement.height, l); Sky.size(...[[256, 64, 16], [768, 192, 26], [1024, 256, 36], [1536, 384, 48]][l]); World.sun.shadow.autoUpdate = l > 0; World.tick = 0; Mirror.on = l >= 2; Mirror.place();
  },
  ratio(l) { return Math.min(devicePixelRatio || 1, this.FINE[l], Math.sqrt(this.DOTS[l] / Math.max(1, innerWidth * innerHeight))); },
  fit() { Game.gl.setPixelRatio(this.ratio(this.level)); },
  /* average the frame time without its longest frame, so one hitch costs nothing, and step down if it runs long */
  watch(dt) {
    const st = Game.state, play = st === 'play'; if (st !== this.st) { this.st = st; this.sum = this.n = this.worst = this.slow = 0; }
    if (this.lock || document.hidden || !(play || st === 'title' || st === 'card' || st === 'garage')) return;
    /* one very long frame is a hitch or a hidden tab; four in a row are a machine that cannot keep up */
    if (dt > .4) { if (++this.slow > 3 && this.level > 0) { this.fails[this.level]++; this.was = 0; this.set(0); } return; }
    this.slow = 0; if (this.rest > 0) { this.rest -= dt; return; } this.sum += dt; this.worst = Math.max(this.worst, dt); if (++this.n < 50 && (this.sum < 1.4 || this.n < 6)) return;
    const avg = (this.sum - this.worst) / (this.n - 1), goal = Math.max(this.goal, [0, 1 / 27, 1 / 36, 1 / 43][this.level]); this.sum = this.n = this.worst = 0; /* the lower the level, the less there is left to give up, and the slower it may run */ this.fine = avg < 1 / 48;
    /* the last step down made no difference and the picture holds at 30: undo it, and aim for 30 from here on */
    if (this.was && avg > this.was * .93 && Math.abs(avg - 1 / 30) < .0016) { this.fails[this.from]--; this.was = 0; this.goal = 1 / 26; this.set(this.from); return; }
    /* some browsers hold a page at 30 until the first click, so outside play only a really slow picture counts */
    if (avg > (play ? goal : 1 / 20) && this.level > 0) { this.from = this.level; this.was = avg; this.fails[this.level]++; this.set(this.level - (avg > 1 / 8 ? 3 : avg > 1 / 20 ? 2 : 1)); } else this.was = 0;
  },
  /* between parts, win back one level if the last stretch ran at full speed; a level that failed twice stays shut */
  again() { if (!this.lock && this.fine && this.level < this.best && this.fails[this.level + 1] < 2) { this.was = 0; this.set(this.level + 1); } }
};

/* ================= rear-view mirror ================= */
const Mirror = {
  on: true, shown: false,
  init() { this.rt = new THREE.WebGLRenderTarget(640, 160, { samples: 2 }); this.cam = new THREE.PerspectiveCamera(17, 4, .5, 420); const g = new THREE.PlaneGeometry(2, 2), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setX(i, 1 - u.getX(i)); this.sc = new THREE.Scene(); this.sc.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: this.rt.texture, depthTest: false, depthWrite: false, fog: false }))); this.o = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); },
  place() { if (!this.rt) return; const e = $('mirror'), was = e.hidden; e.hidden = false; const r = e.getBoundingClientRect(); this.r = [r.left + 4, innerHeight - r.bottom + 4, r.width - 8, r.height - 8]; e.hidden = was; this.fits = innerWidth >= 860 && innerHeight >= 520 && !Input.touch; },
  hide() { if (this.shown) { this.shown = false; $('mirror').hidden = true; } },
  draw(gl) {
    if (!this.on || !this.fits || Input.held.back || (Game.part === 3 && Chase.beat === 2)) return this.hide(); if (!this.shown) { this.shown = true; $('mirror').hidden = false; this.place(); }
    const c = PARTS[Game.part].car, s = Math.sin(c.yaw), k = Math.cos(c.yaw), m = this.cam; m.position.set(c.x - s * 2.6, c.y + 2.3, c.z - k * 2.6); m.lookAt(c.x - s * 40, c.y + .4 + Math.sin(c.pitch) * 30, c.z - k * 40);
    if ((this.n = (this.n || 0) + 1) % 2) { const turf = Meadow.mesh.visible; Meadow.mesh.visible = false; /* it only grows ahead of the camera */ gl.shadowMap.autoUpdate = false; AIR.out.value = 1; Plants.small(true); gl.setRenderTarget(this.rt); gl.render(Game.world, m); gl.setRenderTarget(null); Plants.small(false); gl.shadowMap.autoUpdate = true; Meadow.mesh.visible = turf; }
    gl.autoClear = false; gl.setViewport(...this.r); gl.render(this.sc, this.o); gl.setViewport(0, 0, innerWidth, innerHeight); gl.autoClear = true;
  }
};

/* ================= the red edge when the car takes a hit ================= */
const Hurt = {
  k: 0,
  /* part of the picture and not of the page: as a page layer, its first showing held up the chase for a tenth of a second */
  init() {
    this.m = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { k: { value: 0 }, c: { value: new THREE.Color(PAL.barn) } }, vertexShader: 'varying vec2 v; void main() { v = position.xy; gl_Position = vec4(v, 0., 1.); }', fragmentShader: 'varying vec2 v; uniform float k; uniform vec3 c; void main() { gl_FragColor = vec4(c, k * clamp((length(v) * .70711 - .52) / .78, 0., 1.)); }' });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m); q.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(q); this.cam = new THREE.Camera();
  },
  draw(gl) {
    if (this.k <= 0) return; this.m.uniforms.k.value = this.k; gl.autoClear = false; gl.render(this.sc, this.cam); gl.autoClear = true;
  }
};

/* ================= the front page ================= */
const Press = {
  print(c) {
    const all = c.take >= 1500, won = c.train !== null && c.train > 0, t = (id, s) => { $(id).textContent = s; };
    t('np-h', all ? (won ? (c.bare ? 'Bandits rob Stuart bank, cut in front of train' : 'Bandits rob Stuart bank, beat train to crossing') : 'Bandits rob Stuart bank, vanish in the hills') : 'Bandits leave Stuart bank in a hurry');
    t('np-s', `Two men take ${money(c.take)} while a woman waits at the wheel`);
    const inside = c.secs ? `They were inside ${clockText(c.secs)} by the bank's own clock. ` : '', shots = c.shots ? `${['', 'One shot was', 'Two shots were', 'Three shots were'][c.shots]} fired into the ceiling, which will need a plasterer. ` : 'Not a shot was fired. ';
    t('np-1', `STUART, April 16. Two armed men held up the First National Bank on Monday and drove off in an Oldsmobile with ${money(c.take)}. ${inside}${shots}${c.vaulted ? 'Everyone in the building was shut in the vault and walked out of it unhurt.' : 'Those in the bank were left standing and gave the alarm at once.'}`);
    t('np-2', `${won ? `The car went over the ${c.bare ? 'bare Rock Island rails, nowhere near a crossing,' : 'Rock Island crossing'} ${c.train.toFixed(1)} seconds ahead of an eastbound freight, and the train closed the ${c.bare ? 'way' : 'road'} behind it. ` : 'A posse of townsmen followed the car east along the highway. '}${c.stopped > 0 ? `${c.stopped === 1 ? 'One pursuing car was' : c.stopped + ' pursuing cars were'} put out of the chase${!c.nailed ? '' : c.nailed < c.stopped ? ', some by roofing nails' : ', with roofing nails in the road'}.` : 'The pursuers kept their cars but lost the dust.'} The Oldsmobile was found in timber south of town with its doors open.`);
    const rows = [['The take', money(c.take)], c.secs ? ['Time in the bank', clockText(c.secs)] : null, ['Warning shots', String(c.shots)], ['Beat the freight', won ? `by ${c.train.toFixed(1)} s` : 'no'], ['Posse cars lost', String(c.stopped)], ['Bank door to the Ford', clockText(c.chaseSecs)], ['Retries', String(c.retries)]].filter(Boolean), dl = $('np-r'); dl.textContent = '';
    rows.forEach(([a, b]) => { const r = document.createElement('div'), x = document.createElement('dt'), y = document.createElement('dd'); x.textContent = a; y.textContent = b; r.append(x, y); dl.append(r); }); $('np-best').hidden = !c.record; this.halftone(c.photo || this.stock()); t('np-c', c.photo ? 'The bandit car at the Rock Island crossing.' : 'The timber south of Stuart where the car was found.');
  },
  /* no crossing picture: use the last view of the timber */
  stock() { World.tick = 0; Game.look(Rig.cam, null, true); return Game.crop(); },
  /* newsprint: stretch the greys, then one row of dots at an angle */
  halftone(src) {
    const o = $('np-photo'), W = o.width = 1080, H = o.height = 810, g = o.getContext('2d'), step = 5.6, d = src.getContext('2d').getImageData(0, 0, src.width, src.height).data, k = src.width / W, n = src.width * src.height, L = new Float32Array(n), hist = new Uint32Array(256);
    for (let i = 0; i < n; i++) { L[i] = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255; hist[L[i] * 255 | 0]++; } let lo = 0, hi = 255; for (let c = 0; c < n * .03; lo++) c += hist[lo]; for (let c = 0; c < n * .12; hi--) c += hist[hi]; lo /= 255; hi = Math.max(lo + .2, hi / 255);
    g.fillStyle = '#dedad0'; g.fillRect(0, 0, W, H); g.fillStyle = '#1b1a18'; g.beginPath(); const a = .7, ca = Math.cos(a), sa = Math.sin(a), R = Math.hypot(W, H) / 2;
    for (let v = -R; v < R; v += step) for (let u = -R; u < R; u += step) { const x = W / 2 + u * ca - v * sa, y = H / 2 + u * sa + v * ca; if (x < -4 || y < -4 || x > W + 4 || y > H + 4) continue; const l = clamp((L[clamp(y * k | 0, 0, src.height - 1) * src.width + clamp(x * k | 0, 0, src.width - 1)] - lo) / (hi - lo), 0, 1), c = 1 - Math.pow(l, .82), r = step * (.564 * Math.sqrt(c) + .3 * Math.max(0, c - .5)); if (r > .45) { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); } } g.fill();
  }
};

/* ================= the last screen: who they were ================= */
const Story = {
  /* three snapshots, taken with the game's own models behind the barn. For each: the canvas, the way the camera looks, its lens, height and tilt, then where things stand: steps ahead, steps right, turn */
  SHOTS: [
    ['st-1', 232, 31, 1.3, 1.5, { car: [9.6, 1.9, 60], bonnie: [6.6, -.25, 2, 'hips', [.02, .2, .08]], clyde: [6.8, -1.02, 6, 'stand', [0, -.12, -.03]] }],
    ['st-2', 232, 30, 1.42, -1.1, { car: [6.4, 1.6, 60], bonnie: [3.3, -.02, 10, 'hips', [.02, .1, .12]] }],
    ['st-3', 214, 30, 1.5, -.8, { car: [6.6, -1.2, -62], clyde: [3.45, .1, -8, 'stand', [.02, -.12, -.05]] }]
  ],
  open(from) { if (!this.done) { this.done = true; this.develop(); } this.from = from; $('b-back2').hidden = from !== 'paper'; $('b-back3').textContent = from === 'paper' ? 'Back to the front page' : 'Back to title'; Game.screen('story'); },
  develop() {
    const gl = Game.gl, D = Math.PI / 180, X = 1262, Z = 1322, Y = World.ground(X, Z).y, W = innerWidth, H = innerHeight, span = World.span, all = [...Object.values(Cast.cars), ...Object.values(Cast.people)].map(q => q.root).concat(Markers.list.map(q => q.g), Puff.mesh), was = all.map(q => q.visible);
    World.shadowSpan(14);
    this.SHOTS.forEach(([id, look, fov, h, up, who]) => {
      const cv = $(id), asp = cv.width / cv.height, fx = Math.sin(look * D), fz = Math.cos(look * D), at = (f, r) => [X + fx * f - fz * r, Z + fz * f + fx * r]; all.forEach(q => { q.visible = false; });
      const cars = who.car ? [Cast.car('snapCar', 'ford', [], { paint: 0x5d6f63 })] : [], folk = ['bonnie', 'clyde'].filter(n => who[n]).map(n => [Cast.person('snap-' + n, LOOKS[n]), who[n]]); Object.values(Cast.people).forEach(q => { q.root.visible = false; });
      cars.forEach(c => { const [x, z] = at(who.car[0], who.car[1]); c.place(x, z, (look + who.car[2]) * D); c.root.visible = true; });
      folk.forEach(([p, [f, r, turn, pose, head]]) => { const [x, z] = at(f, r); Cast.put(p, x, z, (look + 180 + turn) * D); p.root.visible = true; for (let i = 0; i < 60; i++) p.pose(pose, 1 / 30, 0); p.head.rotation.set(...head); });
      const cam = new THREE.PerspectiveCamera(fov, asp, .2, 9000), [lx, lz] = at(20, 0), [sx, sz] = at(6, 0); cam.position.set(X, Y + h, Z); cam.lookAt(lx, Y + h + up, lz); World.tick = 0; World.follow(sx, World.ground(sx, sz).y, sz, 0, cam);
      const w = Math.min(W, H * asp), k = gl.domElement.width / W; Game.look(cam, [0, 0, w, w / asp]); cv.getContext('2d').drawImage(gl.domElement, 0, gl.domElement.height - w / asp * k, w * k, w / asp * k, 0, 0, cv.width, cv.height);
    });
    gl.setViewport(0, 0, W, H); Object.values(Cast.cars).concat(Object.values(Cast.people)).forEach(q => { q.root.visible = false; }); all.forEach((q, i) => { q.visible = was[i]; }); World.shadowSpan(span); World.tick = 0;
  }
};

{ const go = d => Game.boot(d || {}).catch(e => { console.error(e); Game.broken('Something went wrong while building the town. Reload the page to try again.'); }); const h = window.claude && window.claude.hot; h && h.ready ? h.ready(go) : go((h && h.data) || {}); }
