'use strict';
/* Twelve places to stop for a picture, and the album they go in. Bonnie and Clyde really did take
   snapshots of each other beside their cars. The note under each picture is true.

   at: where to pull up. shot.cam: where the camera stands (x, z), the way it looks (0 south, 90 east,
   180 north), its lens, its height, and how far it tilts up over twenty yards or so. Then where
   things stand: steps ahead of the camera, steps to its right, turn, and for people a pose and the
   set of the head. A turn of 0 faces the camera for people, and faces away from it for the car. */
const SPOTS = [
  { id: 'bank', t: 'First National Bank', near: 'the bank', at: [-6.7, -128.6], hint: 'Where Division Street meets Second, north of the highway.',
    fact: 'More than 9,000 American banks failed in the four years before 1934. On January 1, 1934, the government began to insure deposits, up to $2,500 for each depositor. That year only nine insured banks failed.', src: ['FDIC: 1930 to 1939', 'https://www.fdic.gov/history/1930-1939'],
    shot: { cam: [3.4, -102.6, 222, 47, 1.5, 2.2], car: [9.6, 2.1, -62], bonnie: [5.2, -1.15, 8, 'hips', [.02, .14, .08]], clyde: [5.6, -.3, -6, 'fold', [0, -.12, -.03]] } },
  { id: 'palace', t: 'The Palace', near: 'the Palace', at: [2.9, -66], hint: 'On Division Street, under the brightest sign in town.',
    fact: 'The big picture of 1934 was It Happened One Night. It was the first film to win all five top Academy Awards: best picture, director, actor, actress and screenplay.', src: ['The Academy Awards presented in 1935', 'https://www.oscars.org/oscars/ceremonies/1935'],
    shot: { cam: [6.4, -53, 238, 52, 1.55, 2.4], car: [9, 1.4, -70], bonnie: [5, -1.15, 20, 'point', [-.12, -.5, .06]], clyde: [5.5, .1, -8, 'pockets', [0, -.2, 0]] } },
  { id: 'station', t: 'Filling station', near: 'the filling station', at: [-82, -7.9], hint: 'Where every drive begins.',
    fact: 'Gasoline averaged about 19 cents a gallon across the country in 1934. Ten gallons came to $1.90.', src: ['U.S. Department of Energy: gas prices by year', 'https://www.energy.gov/cmei/vehicles/fact-888-august-31-2015-historical-gas-prices'],
    shot: { cam: [-74.4, .6, 214, 44, 1.5, 1], car: [9.6, .4, -74], bonnie: [5.4, -1.2, 14, 'hips', [.02, .1, .08]], clyde: [5.9, -2.15, 16, 'tip', [.04, 0, 0]] } },
  { id: 'depot', t: 'Rock Island depot', near: 'the depot', at: [38, 6.6], hint: 'Beside the tracks, across from the hotel.',
    fact: 'The Rock Island railroad ran through Stuart, and in 1934 it was broke. It had filed for bankruptcy on June 7, 1933. The trains kept running.', src: ['Cornell Law School: the Rock Island case', 'https://www.law.cornell.edu/supremecourt/text/294/648'],
    shot: { cam: [55, -1.4, 306, 44, 1.5, 1.6], car: [11, 1.7, 66], bonnie: [5.2, -1, 16, 'hips', [.02, .12, .06]], clyde: [5.7, -.1, 2, 'pockets', [0, -.1, 0]] } },
  { id: 'saints', t: 'All Saints', near: 'All Saints', at: [-74, -150], hint: 'On the lawn north of Second Street, under the biggest dome for miles.',
    fact: 'All Saints Church was begun in 1908. An arsonist burned it in August 1995. The people of Stuart restored it, and it has been open as a cultural center since 2009.', src: ['Saints Center for Culture and the Arts', 'https://saintscenter.com/history'],
    shot: { cam: [-38, -140, 219, 46, 1.4, 2.7], car: [9.8, 2.2, 60], bonnie: [5.4, -1.1, 8, 'stand', [-.02, .1, .06]], clyde: [5.8, -.2, 0, 'pockets', [0, -.1, 0]] } },
  { id: 'elevator', t: 'Grain elevator', near: 'the grain elevator', at: [-46, 9.4], hint: 'The tallest thing beside the tracks.',
    fact: 'Corn fell to as little as 8 to 10 cents a bushel in the early 1930s. Some farm families burned it in their stoves, because it cost less than coal.', src: ['Iowa PBS: the Depression on Iowa farms', 'https://www.iowapbs.org/iowapathways/mypath/2591/great-depression-hits-farms-and-cities-1930s'],
    shot: { cam: [-29, 1.6, 325, 47, 1.4, 2.6], car: [9.4, 2.2, 58], bonnie: [5.4, -1.1, 150, 'look', [-.3, 0, 0]], clyde: [5.9, -.1, -4, 'fold', [0, -.1, 0]] } },
  { id: 'gothic', t: 'A farmhouse', near: 'a farmhouse', at: [430, -96], hint: 'Up a farm lane north of the highway, east of town.',
    fact: 'Grant Wood painted American Gothic in 1930. The house with the pointed window stands in Eldon, Iowa. He posed his sister and his dentist as the couple in front of it.', src: ['Art Institute of Chicago: American Gothic', 'https://www.artic.edu/artworks/6565/american-gothic'],
    shot: { cam: [359.4, -74, 180, 40, 1.5, .4], bonnie: [2.75, -.4, 8, 'stand', [.02, .2, 0]], clyde: [2.6, .3, -2, 'fork', [0, 0, 0]] } },
  { id: 'freight', t: 'The freight', near: 'the crossing', at: [1000, 12.4], hint: 'Where the hill road leaves the highway and crosses the rails.',
    fact: 'During the Depression more than 250,000 teenagers were living on the road. Many of them traveled by hopping freight trains.', src: ['PBS American Experience: Riding the Rails', 'https://www.pbs.org/wgbh/americanexperience/features/rails-introduction/'],
    shot: { cam: [990, 7, 28, 46, 1.5, 1.4], train: 1004, car: [9.4, 1.4, 60], bonnie: [6, -1.6, 150, 'wave', [0, 0, 0]], clyde: [6.4, -.6, 8, 'stand', [0, -.1, 0]] } },
  { id: 'windmill', t: 'Windmill farm', near: 'a windmill', at: [1318, 243.6], hint: 'East of the hill road, at the end of a farm lane.',
    fact: 'Only about one American farm in ten had electricity in 1935. On most of the others, lamps burned kerosene, and a windmill often pumped the water.', src: ['History.com: how the New Deal lit up farms', 'https://www.history.com/articles/new-deal-great-depression-rural-electrification'],
    shot: { cam: [1376, 238, 200, 48, 1.4, 1.5], car: [10.4, 3.3, 60], bonnie: [5.8, -.3, 8, 'hips', [.02, .1, .08]], clyde: [6.3, .6, 0, 'tip', [.04, -.1, 0]] } },
  { id: 'poles', t: 'The White Pole Road', near: 'the white poles', at: [-430, 2.2], hint: 'On the highway, west of town.',
    fact: 'White paint on the poles marked this road through Stuart and gave it its old name, the Great White Way. In 1931 it became part of US 6. Stuart and its neighbors now call it the White Pole Road.', src: ['The White Pole Road', 'https://www.whitepoleroad.com/about-us'],
    shot: { cam: [-440, 1.2, 92, 34, 1.5, .3], car: [13, 1.5, 12], bonnie: [7.2, -1.3, 8, 'hips', [.02, .14, .08]], clyde: [7.7, -.4, 0, 'tip', [.04, -.1, 0]] } },
  { id: 'barn', t: 'The open barn', near: 'the open barn', at: [1203, 1279.4], hint: 'On the farm lane beyond the creek. The doors are open at both ends.',
    fact: 'In 1933, when a farm was sold off for debt, neighbors sometimes packed the auction, bid only a few cents, and gave everything back to the owner. People called them penny auctions.', src: ['Iowa State University: the Farm Holiday movement', 'https://exhibits.lib.iastate.edu/activist-agriculture/holiday-movement'],
    shot: { cam: [1194, 1273, 54, 48, 1.4, 2.6], car: [10, 1.2, 40], bonnie: [5.4, -1.3, 8, 'hips', [.02, .12, .08]], clyde: [5.9, -.3, 0, 'fold', [0, -.1, 0]] } },
  { id: 'timber', t: 'The timber', near: 'the timber', at: [1006.4, 1986.8], hint: 'At the far end of the hill road.',
    fact: 'On July 24, 1933, a posse of about fifty surrounded the Barrow gang in Dexfield Park, near Dexter, the next town east of Stuart. Bonnie, Clyde and one other got away. Buck Barrow, badly wounded, and his wife Blanche were captured.', src: ['Teaching Iowa History: the Dexfield Park shootout', 'https://teachingiowahistory.org/iowa-stories/1933-shootout-dexfield-park-barrow-gang-bonnie-clyde'],
    shot: { cam: [1003, 1979, 24, 44, 1.4, 1.4], car: [10, 1.5, 62], bonnie: [5.2, -1, 8, 'stand', [.02, -.25, 0]], clyde: [5.5, -.32, 6, 'pockets', [.05, .3, 0]] } }
];

const Album = {
  marks: [], kept: {},
  count() { return SPOTS.filter(s => Game.album[s.id]).length; },
  /* a ring at every place: the ones still to do have a pin over them */
  rings() { Markers.clear(); this.marks = SPOTS.map(s => { const got = !!Game.album[s.id], m = Markers.make(s.at[0], s.at[1], 4.4, got ? 0xf6f0dc : 0xf4d98b); m.pin.visible = !got; return [s, m, got]; }); },
  /* the ring this car is standing in, if any */
  at(c, eye) { let on = null; for (const [s, m, got] of this.marks) { const d = Math.hypot(c.x - s.at[0], c.z - s.at[1]); m.on = d < (got ? 70 : 640); m.pin.visible = !got && Math.hypot(eye.x - s.at[0], eye.z - s.at[1]) > 22; if (d < 4.6) on = s; } return on; },

  /* ================= taking one: the couple get out and stand still, in this car, at this hour ================= */
  develop(s, [ride, hour], cv) {
    const gl = Game.gl, D = Math.PI / 180, W = innerWidth, H = innerHeight, S = s.shot, [X, Z, look, fov, h, up] = S.cam, Y = World.ground(X, Z).y, T = Chase.train, span = World.span, day = Day.name, q = RIDES.find(r => r.id === ride) || RIDES[0];
    const car = S.car && Cast.car('snap-' + q.id, q.kind, [], q.over), folk = ['bonnie', 'clyde'].filter(n => S[n]).map(n => { const fork = S[n][3] === 'fork'; return [Cast.person('snap-' + n + (fork ? '-fork' : ''), LOOKS[n], fork ? ['fork'] : []), S[n]]; });
    const all = [...Object.values(Cast.cars), ...Object.values(Cast.people)].map(o => o.root).concat(Markers.list.map(m => m.g), Puff.mesh, Debris.mesh, T.root), was = all.map(o => o.visible), at = (f, r) => [X + Math.sin(look * D) * f - Math.cos(look * D) * r, Z + Math.cos(look * D) * f + Math.sin(look * D) * r]; all.forEach(o => { o.visible = false; });
    const lens = Rig.cam, first = [lens.near]; World.shadowSpan(S.span || 34); if (day !== hour || Day.k < 1) Day.set(hour);
    if (car) { const [x, z] = at(S.car[0], S.car[1]); car.place(x, z, (look + S.car[2]) * D); car.root.visible = true; }
    folk.forEach(([p, [f, r, turn, pose, head]]) => { const [x, z] = at(f, r); Cast.put(p, x, z, (look + 180 + turn) * D); p.root.visible = true; for (let i = 0; i < 60; i++) p.pose(pose, 1 / 30, 0); p.head.rotation.set(...head); });
    if (S.train) { T.root.visible = true; T.root.position.set(S.train + T.riders, TRACK_Y, TRACK_Z); }
    /* after sundown: the car's own lamps, and a flashbulb beside the camera */
    Glow.begin(); if (Day.dark) { if (car) Glow.car(car); Day.beams([...(car ? [{ x: car.x, y: car.y, z: car.z, yaw: car.yaw, pitch: 0 }] : []), { x: X - Math.sin(look * D) * 1.9, y: Y, z: Z - Math.cos(look * D) * 1.9, yaw: look * D, pitch: .085, h: h + .4, reach: 17, on: .62 }]); } else Day.beams([]); Glow.end();
    const asp = cv.width / cv.height, cam = new THREE.PerspectiveCamera(fov, asp, .2, 2400), [lx, lz] = at(20, 0), [sx, sz] = at(S.span ? S.span * .5 : 12, 0); cam.position.set(X, Y + h, Z); cam.lookAt(lx, Y + h + up, lz); World.tick = 0; World.follow(sx, World.ground(sx, sz).y, sz, 0, cam);
    const w = Math.min(W, H * asp), k = gl.domElement.width / W; gl.setViewport(0, 0, w, w / asp); gl.render(Game.world, cam); cv.getContext('2d').drawImage(gl.domElement, 0, gl.domElement.height - w / asp * k, w * k, w / asp * k, 0, 0, cv.width, cv.height); gl.setViewport(0, 0, W, H);
    if (car) car.root.visible = false; folk.forEach(([p]) => { p.root.visible = false; }); all.forEach((o, i) => { o.visible = was[i]; }); T.root.position.set(T.x, TRACK_Y, TRACK_Z); if (Day.name !== day) Day.set(day); Day.beams([]); Glow.begin(); Glow.end(); World.shadowSpan(span); World.tick = 0; lens.near = first[0]; return cv;
  },
  /* one print of each picture is kept; a new one is made only when the car or the hour is different */
  sheet(s) { const got = Game.album[s.id], key = got.join(), old = this.kept[s.id]; if (old && old.key === key) return old; const cv = document.createElement('canvas'); cv.width = 960; cv.height = 640; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', `Bonnie and Clyde: ${s.t}`); return this.kept[s.id] = { key, cv, done: false }; },
  finish(s, k) { if (!k.done) { this.develop(s, Game.album[s.id], k.cv); k.done = true; } return k.cv; },

  /* ================= the print in your hand ================= */
  print(s) { const k = this.sheet(s), box = $('pr-pic'); box.textContent = ''; box.append(this.finish(s, k)); $('pr-h').textContent = s.t; $('pr-p').textContent = s.fact; const a = $('pr-a'); a.href = s.src[1]; a.textContent = s.src[0]; $('pr-n').textContent = `Picture ${this.count()} of ${SPOTS.length}`; },

  /* ================= the album ================= */
  open(from) {
    this.from = from; const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; }, g = $('al-grid'), n = this.count(), r = Game.roam; g.textContent = ''; this.todo = [];
    $('al-p').textContent = n === SPOTS.length ? 'All twelve pictures. The marshal’s car is in the garage, and nobody is looking.' : n ? `${n} of ${SPOTS.length} pictures so far. Find all twelve and you can borrow the marshal’s car.` : 'No pictures yet. Take a free drive and stop in the yellow rings. Find all twelve and you can borrow the marshal’s car.';
    SPOTS.forEach(s => { const li = el('li'), pic = el('div', '', 'pic'), txt = el('div'); if (Game.album[s.id]) { const k = this.sheet(s); pic.append(k.cv); if (!k.done) this.todo.push([s, k]); const a = el('a', s.src[0]); a.href = s.src[1]; a.target = '_blank'; a.rel = 'noopener'; const p = el('p', 'Source: ', 'src'); p.append(a); txt.append(el('h3', s.t), el('p', s.fact), p); } else { li.className = 'none'; pic.append(el('span', 'Not found yet')); txt.append(el('h3', s.t), el('p', s.hint)); } li.append(pic, txt); g.append(li); });
    const d = $('al-rec'); d.textContent = ''; [['Top speed', r.top ? `${r.top} mph` : 'none yet'], ['Longest jump', r.jump ? `${r.jump} feet` : 'none yet'], ['Closest call with a freight', r.close ? `${r.close.toFixed(1)} s` : 'none yet'], ['Freights jumped', r.hop || 0], ['Marshal lost', r.lost ? `${r.lost} ${r.lost === 1 ? 'time' : 'times'}` : 'not yet'], ['Tickets paid', `$${(r.tickets || 0) * 2}`]].forEach(([a, b]) => { const e = el('div'); e.append(el('dt', a), el('dd', String(b))); d.append(e); });
    $('b-aback').textContent = from === 'pause' ? 'Back to the drive' : 'Back'; Game.screen('album'); this.next();
  },
  next() { const q = this.todo[0]; if (!q) return; requestAnimationFrame(() => { if ($('album').hidden || this.todo[0] !== q) return; this.finish(...q); this.todo.shift(); this.next(); }); }
};
