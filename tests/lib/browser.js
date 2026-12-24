/* Opens Chromium with the 3D drawn by the processor, so the tests need no graphics card. */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const TESTS = path.join(__dirname, '..'); fs.mkdirSync(TESTS + '/shots', { recursive: true }); process.chdir(TESTS); /* screenshots go to tests/shots */
exports.open = async (w = 1280, h = 720, extra = {}) => {
  const proxy = process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } } : {};
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'], ...proxy });
  const c = await b.newContext(Object.assign({ ignoreHTTPSErrors: true, viewport: { width: w, height: h }, deviceScaleFactor: 1 }, extra));
  const p = await c.newPage(); p.errs = [];
  p.on('console', m => { if (!/GPU stall|GL Driver/.test(m.text())) { console.log('  [' + m.type() + ']', m.text().slice(0, 400)); if (m.type() === 'error') p.errs.push(m.text()); } });
  p.on('pageerror', e => { console.log('  [pageerror]', e.message, (e.stack || '').split('\n').slice(1, 4).join(' | ')); p.errs.push(e.message); });
  return { b, c, p };
};
