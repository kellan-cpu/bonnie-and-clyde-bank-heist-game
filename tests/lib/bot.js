/* In-page bots that play through the same Input object a person uses. */
window.Bot = {
  path(pts) { return new Road('bot', 'x', 2, pts, { curve: 1 }); },
  follow(R, speed, o = {}) { /* o.skill: steering noise; o.car: which part's car */
    let hint = 0, nz = 0; Input.drive = c => {
      const k = PARTS[Game.part].car, n = R.near(k.x, k.z, hint, 20); hint = n.i; Bot.s = n.s; Bot.dev = n.d; const v = k.speed, p = R.at(n.s + 6 + v * .5), want = speed(n.s, R, k); nz = nz * .97 + (Math.random() - .5) * (o.noise || 0);
      const err = wrapA(Math.atan2(p.x - k.x, p.z - k.z) - k.yaw); let st = clamp(err * 2.6 - k.yr * .12 + nz, -1, 1); if (o.keys) st = Math.abs(st) < .18 ? 0 : Math.sign(st); c.steer = st;
      const a = R.at(n.s + 8 + v * .5).yaw, b = R.at(n.s + 26 + v * 1.25).yaw, lim = clamp(42 - Math.abs(wrapA(b - a)) * 27, 11, 60), g = Math.min(want, lim); c.gas = v < g ? 1 : 0; c.brake = v > g + 2 || (want === 0 && v > .1) ? 1 : 0; if (want === 0 && v < .4) c.brake = 0; c.hand = 0; return c; };
  }
};
/* Drives the getaway. o: speed cap, steering noise, keyboard-style steering, reaction lag, whether it uses nails and horn */
Bot.chase = o => {
  const C = Chase, R = C.route, H = C.H; let nz = 0, hist = [], stuck = 0, back = 0, bs = 0, off = 0; const st = { hits: [], min: 999, hs: 0 };
  const bump = C.bump; C.bump = (v, q, x, z) => { st.hits.push(`${q.kind}@${Math.round(C.s)}:${v.toFixed(0)}`); bump.call(C, v, q, x, z); };
  Input.drive = c => {
    const k = C.car, v = k.speed, s = C.s, i = C.hint; let want = o.vmax || 40; nz = nz * .96 + (Math.random() - .5) * (o.noise || 0);
    /* obstacles: pick a side */
    let goal = 0; const hs = C.crossed ? H.near(k.x, k.z).s : 0; if (C.crossed && C.wag.on && C.wag.s > hs && C.wag.s - hs < 70) { goal = 2.7; if (C.farmer.on && H.near(C.farmer.car.x, C.farmer.car.z).s - hs < 95 && H.near(C.farmer.car.x, C.farmer.car.z).s > hs) { goal = -1.2; want = Math.min(want, 5 + (C.wag.s - hs) * .2); } } else if (C.farmer.on) { const fs = H.near(C.farmer.car.x, C.farmer.car.z).s - hs; if (fs > 0 && fs < 60) goal = -1.4; }
    /* the highway: around the slow ones, back in time for the oncoming ones */
    if (!C.crossed && Others.live && Math.abs(k.z) < 9) { const see = o.see || 75, A = Others.list.filter(t => t.c.root.visible && t.c.x > k.x - 7).sort((a, b) => a.c.x - b.c.x), e = A.find(t => t.east && t.c.x - k.x < see && Math.abs(t.d.off + 2.2) < 1.6), w = A.find(t => !t.east && t.c.x > k.x - 3 && t.c.x - k.x < see * 1.9);
      if (e) { const te = (e.c.x - k.x + 9) / Math.max(4, v - 12), tw = w ? (w.c.x - k.x) / (v + 14) : 99; if (tw > te + .3 || e.c.x - k.x < 6) goal = 4.3; else { want = Math.min(want, 12 + Math.max(0, e.c.x - k.x - 13) * .5); if (o.horn !== 0 && !(C.horned > 0) && e.c.x - k.x < 60) Input.hits.horn = 1; } } }
    if (C.crossed && C.herd.on && C.herd.s - hs > 0 && C.herd.s - hs < 90) { if (o.horn !== 0) { if (C.herd.s - hs < 62 && !(C.horned > 0)) Input.hits.horn = 1; } want = Math.min(want, 12 + (C.herd.s - hs) * .18); }
    if (!C.crossed && o.wait && C.train.x > 700 && k.x > 900 && C.train.tail < CROSS_X + 8) want = Math.min(want, Math.max(0, (985 - k.x) * .3));
    off = lerp(off, goal, .05); const p = R.at(s + 6 + v * (o.look || .5), off), err = wrapA(Math.atan2(p.x - k.x, p.z - k.z) - k.yaw); hist.push(clamp(err * 2.7 - k.yr * .12 + nz, -1, 1)); while (hist.length > Math.max(1, (o.lag || 0) * 60)) hist.shift();
    let a = hist[0]; if (o.keys) a = Math.abs(a) < .2 ? 0 : Math.sign(a); const q0 = R.at(s + 8 + v * .5).yaw, q1 = R.at(s + 26 + v * (o.brakeLook || 1.25)).yaw, bend = Math.abs(wrapA(q1 - q0)), lim = clamp((o.corner || 42) - bend * (o.bend || 27), 10, 60); want = Math.min(want, lim); if (s > R.len - 80) want = Math.min(want, Math.max(0, (R.len - 17 - s) * .5)); if (Math.hypot(C.goal.x - k.x, C.goal.z - k.z) < 5) want = 0;
    if (v < 1.2 && want > 3) { if ((stuck += 1 / 60) > .8) { stuck = 0; back = 1.0; bs = err > 0 ? -1 : 1; } } else stuck = 0; if (back > 0) { back -= 1 / 60; c.steer = bs; c.gas = 0; c.brake = 1; c.hand = 0; return c; }
    c.steer = a; c.gas = v < want ? 1 : 0; c.brake = v > want + 2 || (want === 0 && v > .3) ? 1 : 0; c.hand = 0;
    if (o.nails && C.nails && C.gap < (o.nailGap || 22) && C.gap > 6 && Math.abs(k.yr) < .4) Input.hits.nails = 1; if (C.gap < st.min) st.min = C.gap; return c;
  };
  return st;
};
