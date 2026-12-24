/* loaded into the page by overlaps.js: plays the whole game and, all the way, looks for parts of the overlay covering each other, falling off the screen, and for ground cut off along the bottom edge */
window.Watch = { over: {}, off: {}, cut: { n: 0, bad: 0, worst: 0, at: [] }, T: 0, since: 0, last: '', stage: 0,
  ids: ['goal', 'm1', 'm2', 'count', 'inside', 'b-pause', 'map', 'dial', 'say', 'prompt', 'stick', 'flash', 'mirror', 'strip', 'skip'],
  boxes() { const v = this.ids.map(i => ['#' + i, $(i)]).concat([...document.querySelectorAll('#pads button')].map(e => [e.dataset.act, e])).filter(([, e]) => e && e.offsetWidth && e.offsetParent).filter(([, e]) => { const s = getComputedStyle(e); return s.visibility !== 'hidden' && +s.opacity > .05; }).map(([n, e]) => [n, e.getBoundingClientRect()]);
    const add = (o, k, size) => { const q = o[k] || (o[k] = { frames: 0, first: +this.T.toFixed(2), most: '' }); q.frames += this.since < 90 ? 1 : 6; q.most = size; };
    v.forEach(([n, r]) => { if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) add(this.off, 'part ' + Game.part + ' ' + n, [r.left, r.top, r.right, r.bottom].map(Math.round).join(',')); });
    for (let a = 0; a < v.length; a++) for (let c = a + 1; c < v.length; c++) { const A = v[a][1], B = v[c][1], w = Math.min(A.right, B.right) - Math.max(A.left, B.left), h = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top); if (w > 1 && h > 1) add(this.over, 'part ' + Game.part + ' ' + v[a][0] + ' x ' + v[c][0], Math.round(w) + 'x' + Math.round(h)); } },
  edge() { const V = this.V || (this.V = new THREE.Vector3()), g = {}, c = Rig.cam, t = Math.tan(c.fov * Math.PI / 360); c.updateMatrixWorld(); const lost = ny => { V.set(0, ny * t, -1).applyQuaternion(c.quaternion); for (let d = .25; d < c.near; d += .08) if (c.position.y + V.y * d <= World.ground(c.position.x + V.x * d, c.position.z + V.z * d, g).y) return true; return false; }; let k = 0; while (k < 20 && lost(-1 + k * .02)) k++; const C = this.cut; C.n++; if (k) { C.bad++; if (k > C.worst) { C.worst = k; C.at = [Game.part, Math.round(this.T), 'near ' + c.near.toFixed(2)]; } } },
  look() { const m = Game.part + Game.state + document.body.dataset.mode + Cut.on; if (m !== this.last) { this.last = m; this.since = 0; } else this.since++; if (Game.state !== 'play') return; if (this.since < 90 || this.since % 6 === 0) this.boxes(); if (this.since % 6 === 0 && Game.part !== 2 && !Cut.on) this.edge(); },
  /* up to sec seconds of play; true once the front page is up */
  go(sec, touch) {
    for (let i = 0; i < sec * 60; i++) {
      if (this.stage === 0) { Quality.lock = true; if (touch) Input.touchMode(true); Game.resize(); Game.fresh(1); Game.begin(); if (touch) Input.touchMode(true); this.real = Input.drive; Bot.follow(Bot.path([[-452, 2.1], [-200, 2.1], [-40, 2.1], [-8, 1.6], [2.6, -10], [2.7, -40], [2.7, -90], [1, -112], [-4, -122], [-6.7, -128.6]]), (s, R, k) => { const left = R.len - s; return left < 1.6 ? 0 : Math.min(left * .8 + 1.2, World.inTown(k.x, k.z) ? 8.6 : 15); }); this.stage = 1; }
      if (this.stage === 1 && Game.part === 2) { Input.drive = this.real; Game.begin(); if (touch) Input.touchMode(true); this.S = BankBot({ events: 1, think: .6, shoot: 1, look: 80, settle: 40 }); this.stage = 2; }
      if (this.stage === 2 && Game.part === 3) { this.S = null; Bot.chase({ nails: 1, vmax: 32, noise: .1 }); this.stage = 3; }
      if (['results', 'fail'].includes(Game.state)) return true;
      if (this.S && !Cut.on) this.S.step(1 / 60); Game.tick(1 / 60); this.T += 1 / 60; UI.settle(); this.look();
    } return false;
  },
  report() { const C = this.cut; return { state: Game.state, T: Math.round(this.T), ground: (C.bad / Math.max(1, C.n) * 100).toFixed(1) + '% of ' + C.n + ' moments cut off' + (C.bad ? ', up to ' + C.worst + '% of the screen at ' + C.at : ''), over: this.over, off: this.off }; } };
