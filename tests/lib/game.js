/* Drives the real page. The game's own frame loop is held, so a test can step time exactly; live = true lets it run. */
const { open } = require('./browser'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..'), HOME = 'http://127.0.0.1:8123', TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const CDN = { body: fs.readFileSync(ROOT + '/js/three.min.js'), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } };
/* the game's files come straight from the folder: no server is needed */
const serve = p => p.route(HOME + '/**', r => { const u = decodeURIComponent(new URL(r.request().url()).pathname); fs.readFile(path.join(ROOT, u === '/' ? 'index.html' : u), (e, d) => e ? r.fulfill({ status: 404, body: '' }) : r.fulfill({ body: d, contentType: TYPES[path.extname(u) || '.html'] || 'application/octet-stream' })); });
const game = async (w = 1280, h = 720, extra = {}, live = false) => {
  const o = await open(w, h, extra), { p } = o; p.setDefaultTimeout(30000); await serve(p);
  await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill(CDN));
  if (!live) await p.addInitScript(() => { const real = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => (/this\.frame\(/.test(f.toString()) ? 1 : real(f)); });
  await p.goto(HOME + '/');
  await p.waitForFunction(() => { try { return Game.state === 'title' || Game.state === 'broken'; } catch (e) { return false; } }, null, { timeout: 45000, polling: 200 });
  await p.evaluate(() => { Quality.lock = true; });
  o.shot = async n => { await p.evaluate(() => { World.tick = 0; Game.tick(1 / 60); Game.draw(); }); await p.screenshot({ path: 'shots/' + n + '.png' }); };
  o.run = (sec, fn) => p.evaluate(([sec, src]) => { const f = src ? eval('(' + src + ')') : null, n = Math.round(sec * 60); for (let i = 0; i < n; i++) { if (f && f(i) === false) break; Game.tick(1 / 60); } return Game.state; }, [sec, fn ? fn.toString() : null]);
  return o;
};
module.exports = { game, serve, HOME, CDN };
