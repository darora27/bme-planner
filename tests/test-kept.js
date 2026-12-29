// The kept copy of the records, and who reads it. Run with node tests/test-kept.js. tests/kept.js says what the copy is for.
const A = require('assert'), fs = require('fs'), path = require('path'), {execFileSync} = require('child_process');
const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8'), APP = path.join(__dirname, '..', 'app');

// 1. The copy is whole: both files load, and the day it was taken is written down.
const D = require('./kept/data.js'), N = require('./kept/notes.js');
A.ok(Array.isArray(D.required) && D.required.length > 20 && Array.isArray(D.depth), 'tests/kept/data.js should hold the classes of the degree');
A.ok(N && Object.keys(N).length > 5, 'tests/kept/notes.js should hold the notes');
A.ok(/^\d{4}-\d{2}-\d{2}\s*$/.test(read('kept/when.txt')), 'tests/kept/when.txt should hold the day the copy was taken');

// 2. A test that asks for it gets the kept records from the planner. Tried in a folder of its own with a made up kept copy that carries a mark, so
// the answer does not hang on today's records and the kept ones happening to differ, and in a program of its own, so this file is not changed by
// what it tests. It also has to get a fresh copy after the app's files are cleared and loaded again, which one test does (test-audit.js, 1.51), the
// way it would with the real file.
const os = require('os'), T = fs.mkdtempSync(path.join(os.tmpdir(), 'bme-kept-'));
try {
  fs.cpSync(APP, path.join(T, 'app'), {recursive: true, filter: f => !f.includes(path.sep + 'vendor')}); fs.mkdirSync(path.join(T, 'tests', 'kept'), {recursive: true});
  fs.copyFileSync(path.join(__dirname, 'kept.js'), path.join(T, 'tests', 'kept.js'));
  for (const [f, v] of [['data.js', 'BME_DATA'], ['notes.js', 'CLASS_NOTES'], ['ratings.js', 'RATINGS']]) fs.writeFileSync(path.join(T, 'tests', 'kept', f), read('kept/' + f) + `\n${v}.madeUp = 'kept';\n`);
  const ask = (first, more = '') => JSON.parse(execFileSync(process.execPath, ['-e', `${first}
    const path = require('path'), APP = ${JSON.stringify(path.join(T, 'app'))}, mark = () => [require(path.join(APP, 'plan.js')).PROGS.bme.DATA.madeUp, require(path.join(APP, 'guide.js')).LIKE.madeUp, require(path.join(APP, 'ratings.js')).madeUp];
    const one = mark(), was = require(path.join(APP, 'plan.js')).PROGS.bme.DATA; was.required[0].hrs = 99;
    for (const k of Object.keys(require.cache)) if (k.startsWith(APP + path.sep)) delete require.cache[k];
    const now = require(path.join(APP, 'plan.js')).PROGS.bme.DATA;
    console.log(JSON.stringify({one, two: mark(), fresh: now !== was && now.required[0].hrs !== 99, under: Object.keys(require.cache).some(k => k === path.join(APP, 'data.js'))${more}}));`], {encoding: 'utf8'}));
  A.deepStrictEqual(ask(`require(${JSON.stringify(path.join(T, 'tests', 'kept.js'))});`), {one: ['kept', 'kept', 'kept'], two: ['kept', 'kept', 'kept'], fresh: true, under: true},
    'a test that begins with kept.js should be handed the kept classes, notes and ratings, under the app\'s own file names, and a fresh copy once the app is loaded a second time');
  // And a test that does not ask reads today's records.
  A.deepStrictEqual(ask('').one, [null, null, null], 'a test without kept.js should read the records of the day, which carry no mark');
  // On a Mac a file's name is found whatever its capitals. The swap has to find it too.
  if (process.platform !== 'linux') A.deepStrictEqual(ask(`require(${JSON.stringify(path.join(T, 'tests', 'kept.js'))}); require(${JSON.stringify(path.join(T, 'app', 'DATA.js'))});`).one[0], 'kept');
} finally { fs.rmSync(T, {recursive: true, force: true}); }
A.strictEqual(require(path.join(APP, 'plan.js')).PROGS.bme.DATA, require(path.join(APP, 'data.js')), 'this file does not begin with kept.js, so it reads the records of the day');

// 3. Every rule test is on one side or the other, on purpose. A test of the planner that read today's records by accident would fail the first
// time the board changed a class, and a test of the records that read the kept copy would check nothing.
const LIVE = ['test-board.js', 'test-catalog.js', 'test-data.js', 'test-kept.js', 'test-live.js', 'test-old-plans.js', 'test-ratings.js', 'test-recent.js'];
// These read files of app/ as text, today's, and run no planner: how a note in the code is written, which addresses the page names, what the server hands out.
const TEXT = ['test-comments.js', 'test-online.js', 'test-serve.js'];
// Anything a test loads from app/, however the path is put together: '../app/plan.js', path.join(__dirname, '..', 'app', f), path.join(APP, f).
const usesApp = s => /require\([^)\n]*\bapp\b/i.test(s), viaTools = s => /audit-rule-tools|strict-check/.test(s), kept = s => /^require\('\.\/kept\.js'\);/.test(s), three = s => /\b(data|notes|ratings)\.js\b/.test(s);
for (const f of fs.readdirSync(__dirname).filter(f => /^test-.*\.js$/.test(f))) { const s = read(f);
  if (LIVE.includes(f)) A.ok(!kept(s), `${f} is a test of today's records and should not begin with kept.js`);
  else if (TEXT.includes(f)) A.ok(!kept(s) && !usesApp(s) && !viaTools(s), `${f} is on the list of tests that only read files as text, and it loads the planner`);
  else if (kept(s)) continue;
  else if (viaTools(s)) A.ok(kept(read(/audit-rule-tools/.test(s) ? 'audit-rule-tools.js' : 'strict-check.js')), `${f} loads the planner through a helper, and the helper should begin with kept.js`);
  else A.ok(!usesApp(s) && !three(s), `${f} loads the planner or reads one of the three record files. Its first line should be  require('./kept.js');  or it belongs on one of the two lists in tests/test-kept.js`); }
// The helpers load the planner themselves, and the browser tests' own helper does too.
for (const f of ['audit-rule-tools.js', 'strict-check.js']) A.ok(kept(read(f)), `tests/${f} should begin with kept.js`);
A.ok(/^require\('\.\.\/kept\.js'\);/m.test(read('paths/app.js')), 'tests/paths/app.js should load kept.js, so a browser test that works something out with the planner gets the records the page was handed');
console.log('kept copy tests passed');
