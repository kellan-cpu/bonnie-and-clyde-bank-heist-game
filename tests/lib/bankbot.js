/* Plays the bank through Input, with a reaction delay and a skill setting. */
window.BankBot = o => {
  const B = Bank, G = .24, nx = 62, nz = 56, x0 = -7.4, z0 = -7.9, st = { wait: 0, plan: [], goal: null, log: [], acts: {}, bolts: 0 };
  const blocked = (x, z) => { if (x + z > 8.6 || x < -6.9 || x > 6.9 || z > 5.1) return true; if (B.vopen < 1 && z < -5 && x > -4.3 && x < -1.3) return true; return B.blocks.some(([a, b, c, d]) => x > a - .33 && x < b + .33 && z > c - .33 && z < d + .33); };
  const path = (sx, sz, tx, tz, r) => { const id = (i, j) => j * nx + i, q = [], prev = new Int32Array(nx * nz).fill(-2), si = Math.round((sx - x0) / G), sj = Math.round((sz - z0) / G); q.push(id(si, sj)); prev[id(si, sj)] = -1; let h = 0, end = -1; while (h < q.length) { const c = q[h++], i = c % nx, j = (c / nx) | 0, x = x0 + i * G, z = z0 + j * G; if (Math.hypot(x - tx, z - tz) < r) { end = c; break; } for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= nx || v >= nz) continue; const k = id(u, v); if (prev[k] !== -2 || blocked(x0 + u * G, z0 + v * G)) continue; if (a && b && (blocked(x0 + u * G, z) || blocked(x, z0 + v * G))) continue; prev[k] = c; q.push(k); } } if (end < 0) return null; const out = []; for (let c = end; c >= 0; c = prev[c]) out.push([x0 + (c % nx) * G, z0 + ((c / nx) | 0) * G]); return out.reverse(); };
  let mv = { x: 0, z: 0 }, re = 0;
  Input.walk = w => { w.x = mv.x; w.z = mv.z; return w; };
  st.step = dt => {
    const L = B.spots(), D = B.done, me = B.me; st.wait -= dt; mv = { x: 0, z: 0 }; Input.held.use = 0;
    const bolt = B.folk.find(f => f.state === 'bolt'); if (bolt && !st.wasBolt) st.bolts++; st.wasBolt = !!bolt;
    if (bolt && !B.covered(bolt) && B.shotsLeft && o.shoot && bolt.wind < (o.shootAt || .1)) { Input.hits.hand = 1; }
    if (st.wait > 0) return;
    /* looks up, and walks over if need be, when somebody is close to running */
    const live = B.folk.filter(f => !['in', 'away', 'gone', 'work'].includes(f.state)), edgy = live.filter(f => f.nerve > (o.look || 999)).sort((a, b) => b.nerve - a.nerve)[0]; if (edgy && !st.up) { st.up = edgy; st.upT = 0; }
    if (st.up) { const f = st.up; st.upT += dt; if (f.nerve < (o.settle || 40) || st.upT > 6 || !live.includes(f)) st.up = null; else { if (Math.hypot(f.x - me.x, f.z - me.z) > 6.2) { re -= dt; if (re <= 0 || st.goal !== f.id) { re = .4; st.goal = f.id; st.plan = path(me.x, me.z, f.x, f.z, 5.6) || []; } while (st.plan.length > 1 && Math.hypot(st.plan[0][0] - me.x, st.plan[0][1] - me.z) < .3) st.plan.shift(); const q = st.plan[0]; if (q) { const ex = q[0] - me.x, ez = q[1] - me.z, l = Math.hypot(ex, ez) || 1; mv = { x: ex / l, z: ez / l }; } } return; } }
    const pick = id => L.find(s => s.id === id), pri = [o.events && pick('phone'), o.events && pick('shade'), pick('order'), pick('stack'), pick('d0'), pick('d1'), o.skipHerd ? null : pick('herd'), pick('shut')].filter(Boolean);
    let g = pri[0]; if (B.vopen >= 1 && B.stackN < 5) g = pick('stack') || g; if (o.events && pick('phone') && B.stackN < 5) g = pick('phone');
    if (o.order === 'greedy' && !D.order) g = pick('order') || g;
    if (B.stackN === 5 && D.d0 && D.d1 && (o.skipHerd || D.shut)) g = pick('exit'); if (o.panicExit && B.panic) g = pick('exit'); if (B.stackN === 5 && !D.d0 && o.lazy) g = pick(o.skipHerd || D.shut ? 'exit' : D.herd ? 'shut' : 'herd') || g;
    if (!g) return; const d = Math.hypot(g.x - me.x, g.z - me.z), rr = g.id === 'phone' || g.id === 'shade' ? g.r + .4 : g.r - .15;
    if (B.near && B.near.id === g.id) { Input.held.use = 1; if (st.cur !== g.id + B.stackN) { st.cur = g.id + B.stackN; st.log.push([g.id, +B.t.toFixed(1), Math.round(B.heat)]); st.done = 1; } if (o.think && B.holdK + dt >= g.t) st.wait = o.think * (.5 + Math.random()); return; }
    re -= dt; if (re <= 0 || st.goal !== g.id) { re = .4; st.goal = g.id; st.plan = path(me.x, me.z, g.x, g.z, Math.max(.4, rr)) || []; } while (st.plan.length > 1 && Math.hypot(st.plan[0][0] - me.x, st.plan[0][1] - me.z) < .3) st.plan.shift();
    const q = st.plan[0] || [g.x, g.z], ex = q[0] - me.x, ez = q[1] - me.z, l = Math.hypot(ex, ez) || 1; mv = { x: ex / l, z: ez / l };
  };
  return st;
};
