/* Runs inside the game's own page, for tests/real.html: jumps ahead to a moment of the game, then lets the game's own loop play it, and times every frame. */
window.Real = {
  S: null, on: false, ms: 0, cpu: [], gpu: [], wait: [],
  begin() {
    const gl = this.gl = Game.gl.getContext(), d = gl.getExtension('WEBGL_debug_renderer_info'), tick = Game.tick, draw = Game.draw; this.tq = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.hands = Input.drive;
    Game.tick = dt => { if (this.S && !Cut.on && Game.part === 2 && Game.state === 'play') this.S.step(dt); const a = performance.now(); tick.call(Game, dt); this.ms = performance.now() - a; };
    Game.draw = () => {
      const q = this.on && this.tq && this.wait.length < 8 ? gl.createQuery() : null; if (q) gl.beginQuery(this.tq.TIME_ELAPSED_EXT, q); const a = performance.now(); draw.call(Game); if (this.on) this.cpu.push(this.ms + performance.now() - a); if (q) { gl.endQuery(this.tq.TIME_ELAPSED_EXT); this.wait.push(q); }
      while (this.wait.length && gl.getQueryParameter(this.wait[0], gl.QUERY_RESULT_AVAILABLE)) { const k = this.wait.shift(); if (!gl.getParameter(this.tq.GPU_DISJOINT_EXT)) this.gpu.push(gl.getQueryParameter(k, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(k); }
    };
    return { card: d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : '?', page: innerWidth + 'x' + innerHeight, ratio: devicePixelRatio, drawn: gl.drawingBufferWidth + 'x' + gl.drawingBufferHeight, screen: screen.width + 'x' + screen.height, level: Quality.level, timer: !!this.tq };
  },
  /* average, 99th of a hundred, and longest */
  of(a) { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? [s.reduce((x, y) => x + y, 0) / n, s[Math.min(n - 1, Math.floor(n * .99))], s[n - 1]].map(v => v.toFixed(1)).join(' / ') : '-'; },
  sum(name, f) { return `${name.padEnd(24)} ${(1000 * f.length / f.reduce((x, y) => x + y, 0)).toFixed(1).padStart(6)} fps  frame ${this.of(f).padEnd(19)} work ${this.of(this.cpu).padEnd(19)} card ${this.of(this.gpu).padEnd(19)} over 34 ms: ${f.filter(v => v > 34).length}  level ${Quality.level}`; },
  /* so many seconds as a player sees them */
  live(name, sec) { return new Promise(ok => { this.cpu = []; this.gpu = []; const f = []; let t0 = 0, last = 0; const go = t => { if (!t0) { t0 = last = t; this.on = true; } else { f.push(t - last); last = t; } if (t - t0 < sec * 1000) requestAnimationFrame(go); else { this.on = false; ok(this.sum(name, f)); } }; requestAnimationFrame(go); }); },
  ff(until, max = 300) { let i = 0; for (; i < max * 60 && !until(i / 60); i++) { Game.tick(1 / 60); if (Game.wantPhoto) Game.draw(); } World.tick = 0; return i / 60; },
  ride() { Bot.follow(Bot.path([[-452, 2.1], [-200, 2.1], [-40, 2.1], [-8, 1.6], [2.6, -10], [2.7, -40], [2.7, -90], [1, -112], [-4, -122], [-6.7, -128.6]]), (s, R, k) => { const left = R.len - s; return left < 1.6 ? 0 : Math.min(left * .8 + 1.2, World.inTown(k.x, k.z) ? 8.6 : 15); }); },
  rob() { this.S = BankBot({ events: 1, think: .6, shoot: 1, look: 80, settle: 40 }); },
  flee() { this.S = null; Bot.chase({ nails: 1, vmax: 32, noise: .1 }); },
  /* the moments, in the order a player meets them */
  go: {
    'title'() {}, 'road to Stuart'() { Game.fresh(1); Game.begin(); Real.ride(); Real.ff(t => t > 6); }, 'Division Street'() { Real.ff(() => PARTS[1].car.z < -24); }, 'inside the bank'() { Real.ff(() => Game.part === 2); Game.begin(); Real.rob(); Real.ff(t => t > 14); },
    'out of the bank'() { Real.ff(() => Game.part === 2 && Cut.on); Real.ff(() => Game.part === 3); Real.flee(); }, 'beside the train'() { Real.ff(() => Chase.car.x > 560 && Math.abs(Chase.car.z) < 14); }, 'over the crossing'() { Real.ff(() => Chase.car.x > 900); }, 'hill road'() { Real.ff(() => Chase.s > Chase.sCross + 330); },
    'through the barn'() { Real.ff(() => Chase.s > Chase.sBarn - 95); }, 'the timber'() { Real.ff(() => Chase.s > Chase.route.len - 230); }, 'the last scene'() { Real.ff(() => Cut.on || Game.state === 'results'); }, 'front page'() { Real.ff(() => Game.state === 'results'); }
  },
  async scene(name, sec) { this.go[name](); return this.live(name, sec); },
  /* a place in the free drive, with the car already rolling and the gas held down */
  free(hour, at, v) { Input.drive = this.hands; this.S = null; Game.garage(); Roam.clock(hour); Game.drive(); Day.set(hour); const [x, z, yaw] = this.places[at]; Roam.car.place(x, z, yaw, v); Rig.snap(Roam.car); Roam.from = null; Input.held.up = true; for (let i = 0; i < 90; i++) Game.tick(1 / 60); World.tick = 0; },
  get places() { const H = World.byId.hill, p = H.at(H.stop - 90, 2), E = Math.PI / 2; return { lake: [701, -330, Math.PI], bridge: [980, -690, 1.7785], street: [1440, -754.5, E], avenue: [1509.5, -880, Math.PI], timber: [p.x, p.z, p.yaw], creek: [1070, 880, 0], west: [-180, -2.2, -E], country: [420, 2.2, E], division: [2.7, -20, Math.PI] }; },
  /* another picture level: how long until its first picture is there */
  level(l) { const g = this.gl, a = performance.now(); Quality.lock = true; Quality.set(l); World.tick = 0; Game.draw(); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); return Math.round(performance.now() - a); },
  shaders() { const g = this.gl, P = Game.gl.info.programs, bad = P.filter(p => !g.getProgramParameter(p.program, g.LINK_STATUS)).map(p => p.name + ' ' + (g.getProgramInfoLog(p.program) || '').trim().slice(0, 200)); return `${P.length} shaders, broken: ${bad.length}${bad.length ? ' ' + bad.join(' | ') : ''}`; },
  where() { const c = Game.part === 3 ? Chase.car : PARTS[1].car; return { part: Game.part, state: Cut.on ? 'scene' : Game.state, x: c ? Math.round(c.x) : 0, z: c ? Math.round(c.z) : 0, level: Quality.level }; },
  done() { const g = this.gl; return `graphics errors: ${g.getError()}, lost: ${g.isContextLost()}, ${this.shaders()}, sound: ${Sound.ctx ? Sound.ctx.state : 'not started'}, memory: ${performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) + ' MB' : '?'}`; }
};
