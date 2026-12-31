/* Runs the tests three at a time and says which passed.
   node tests/run.js               all of them, in about six minutes
   node tests/run.js keys touch    only those */
const { spawn } = require('child_process'), path = require('path');
const ALL = ['keys ride', 'keys bank', 'touch touch', 'touch frame', 'whole-game full', 'whole-game misc', 'whole-game cdn', 'road-button 1', 'road-button 3', 'last-screen 1366 641', 'last-screen 390 844 touch', 'overlaps 1366 641', 'overlaps 390 844 touch', 'overlaps 844 390 touch',
  'free-drive 960 540', 'free-drive 390 844 touch', 'free-drive-overlaps 1366 641', 'free-drive-overlaps 390 844 touch', 'free-drive-overlaps 844 390 touch', 'controller 1366 641', 'album 1366 641', 'album 390 844 touch', 'jumps freight', 'jumps south', 'jumps creek', 'freight', 'marshal', 'random-player 1 5', 'random-player 2 5', 'one-file 1366 641', 'timed 640 360 try', 'timed 640 360 whole', 'city drive', 'city walls', 'city life', 'grass', 'pictures 0 1', 'pictures 2', 'pictures 3'];
const want = process.argv.slice(2), list = want.length ? ALL.filter(t => want.includes(t.split(' ')[0])) : ALL, failed = [], T0 = Date.now(); let next = 0;
const wrong = out => /^(FAIL|BAD|FAILED|TEST)\b/m.test(out) || /covers:|off the screen:/.test(out) || /^(errs|errors) \[(?!\])/m.test(out);
const one = t => new Promise(done => {
  const [name, ...args] = t.split(' '), at = Date.now(), q = spawn(process.execPath, [path.join(__dirname, name + '.js'), ...args]); let out = ''; q.stdout.on('data', d => { out += d; }); q.stderr.on('data', d => { out += d; }); const late = setTimeout(() => { out += '\nFAILED still running after three minutes'; q.kill(); }, 180000);
  q.on('close', code => { clearTimeout(late); const bad = code !== 0 || wrong(out); if (bad) failed.push(t); console.log(`${bad ? 'FAIL' : 'pass'}  ${t}  (${Math.round((Date.now() - at) / 1000)} s)`); if (bad) console.log(out.slice(-1800).replace(/^/gm, '      ')); done(); });
});
const lane = async () => { while (next < list.length) await one(list[next++]); };
Promise.all([lane(), lane(), lane()]).then(() => { console.log(!list.length ? 'No test has that name.' : failed.length ? `${failed.length} of ${list.length} failed: ${failed.join(', ')}` : `All ${list.length} passed in ${Math.round((Date.now() - T0) / 1000)} s.`); process.exit(failed.length || !list.length ? 1 : 0); });
