// The board's page (tools/board.js and the board/ folder): what it lets through, what it refuses, and that it only ever writes where it should.
// Run with   node tests/test-board.js
//
// Everything here happens in a copy of the project in a folder of its own. The real records are never touched, and the last check proves it.
// A save in the real page runs every rule test on a copy first. This test is one of those rule tests, so when it finds itself running inside such a
// copy it says ok and stops. Without that, a save would start a save that starts a save.
if (process.env.BOARD_INNER) { console.log('ok'); process.exit(0); }
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), crypto = require('crypto'), A = require('assert');
const ROOT = path.join(__dirname, '..'), B = require('../tools/board.js'), read = (root, f) => fs.readFileSync(path.join(root, f), 'utf8');
const print = root => crypto.createHash('sha256').update(B.WRITES.map(f => fs.existsSync(path.join(root, f)) ? read(root, f) : '').join('\0')).digest('hex');
const copy = o => JSON.parse(JSON.stringify(o));
// Everything in a project that a save has no business writing: every file but the ones in WRITES and the backups folder.
const rest = root => { const h = crypto.createHash('sha256'), walk = d => { for (const n of fs.readdirSync(d).sort()) { const f = path.join(d, n), rel = path.relative(root, f).split(path.sep).join('/'); if (rel === 'backups' || rel === 'node_modules') continue;
  if (fs.statSync(f).isDirectory()) walk(f); else if (!B.WRITES.includes(rel)) h.update(rel + '\0').update(fs.readFileSync(f)); } }; walk(root); return h.digest('hex'); };

// ---------- the page itself: the planner's colors, and nothing from any other site
{ const css = read(ROOT, 'board/board.css'), app = read(ROOT, 'app/style.css'), line = s => s.split('\n').find(l => l.startsWith(':root{color-scheme'));
  A.ok(line(app) && line(css) === line(app), 'board/board.css should carry the same :root line of colors as app/style.css, letter for letter.');
  for (const f of ['board/index.html', 'board/board.css']) A.ok(!/https?:\/\//.test(read(ROOT, f)), `${f} names another site. The board page loads nothing from anywhere else.`);
  const js = read(ROOT, 'board/board.js'); A.ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(/.test(js), 'board/board.js should put words on the page as text, never as markup.');
  A.ok(!/fetch\(\s*['"`]https?:/.test(js) && js.includes("fetch('/api/'"), 'board/board.js should only ever ask its own server.');
  for (const f of B.WRITES) A.ok(!path.isAbsolute(f) && !f.includes('..'), `${f}: a save may only write inside the project.`);
  A.ok(/"board": "node tools\/board\.js"/.test(read(ROOT, 'package.json')), 'npm run board should start the board page.'); }

// From here on this test has a temp folder of its own, and so does everything it starts. At the end it has to be empty: nothing left behind, and
// nothing written beside the project. It is made after the checks above, so a check that fails there leaves no folder behind.
const OWN = fs.mkdtempSync(path.join(os.tmpdir(), 'bme-board-own-')); process.env.TMPDIR = process.env.TEMP = process.env.TMP = OWN;
const before = print(ROOT), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bme-board-test-'));
const ask = (b, url, o = {}) => new Promise((done, fail) => { const body = o.body ? JSON.stringify(o.bare || 'seen' in o.body ? o.body : {...o.body, seen: b.seen()}) : null;
  // A connection of its own for every request. A kept one can be closed by the server while this test is busy running other tests in between.
  const q = http.request({agent: false, host: '127.0.0.1', port: b.port, path: url, method: o.method || (body ? 'POST' : 'GET'), headers: {host: `localhost:${b.port}`, ...(o.token === false ? {} : {'x-board': o.token || b.token}), ...(body ? {'content-type': 'application/json'} : {}), ...(o.headers || {})}}, r => { let s = ''; r.on('data', d => s += d); r.on('end', () => done({status: r.statusCode, text: s, head: r.headers, json: () => JSON.parse(s)})); });
  q.on('error', fail); q.end(body || undefined); });

(async () => {
  // The copy, with a made up rating and a made up note put in if the records have none that day (tests/board-copy.js says why).
  require('./board-copy.js')(ROOT, tmp);
  A.ok(!fs.existsSync(path.join(tmp, 'node_modules')) && !fs.existsSync(path.join(tmp, 'backups')), 'the copy a save is tried on should leave out node_modules and backups');
  A.deepStrictEqual(fs.readdirSync(tmp).filter(n => !B.PARTS.includes(n)), [], 'the copy should hold the parts of the project the tests read and nothing else');
  // A file somebody left in the folder is never copied anywhere. Tried in a made up folder, so nothing is put into the real one.
  { const from = path.join(OWN, 'from'), to = path.join(OWN, 'to'); fs.mkdirSync(path.join(from, 'app'), {recursive: true}); fs.mkdirSync(path.join(from, 'tests', 'test-results'), {recursive: true});
    for (const f of ['app/x.js', 'my-transcript.txt', '.env.local', 'tests/test-results/trace.zip', 'docs.pdf']) fs.writeFileSync(path.join(from, f), 'x'); fs.symlinkSync(path.join(from, 'my-transcript.txt'), path.join(from, 'app', 'link.js'));
    B.copyProject(from, to); const got = []; (function walk(d) { for (const n of fs.readdirSync(d)) { const f = path.join(d, n); if (fs.statSync(f).isDirectory()) walk(f); else got.push(path.relative(to, f)); } })(to);
    A.deepStrictEqual(got, [path.join('app', 'x.js')], 'only the files of the project should be copied: no stray file, no link, nothing the browser tests left'); fs.rmSync(from, {recursive: true}); fs.rmSync(to, {recursive: true}); }
  const others = rest(tmp), base = print(tmp);
  // A few quick rule tests stand in for all of them here, so this test stays short. The real page runs every one.
  const QUICK = ['test-catalog.js', 'test-data.js', 'test-live.js', 'test-old-plans.js', 'test-ratings.js'], b = await B.open(tmp, {port: 0, tests: QUICK});
  try {
    // ---------- only its own page is answered
    const page = await ask(b, '/', {token: false}); A.strictEqual(page.status, 200); A.ok(page.text.includes(`content="${b.token}"`) && !page.text.includes('{{token}}'), 'the page should be handed the word it has to send back');
    A.ok(/default-src 'none'/.test(page.head['content-security-policy']) && page.head['cache-control'] === 'no-store', 'the page should come with the rules that keep it to itself');
    A.strictEqual((await ask(b, '/api/state', {token: false})).status, 403, 'a request without the word should be refused');
    A.strictEqual((await ask(b, '/api/state', {token: 'x'.repeat(48)})).status, 403, 'a request with the wrong word should be refused');
    A.strictEqual((await ask(b, '/api/state', {token: b.token.slice(0, 6) + 'x'.repeat(b.token.length - 6)})).status, 403, 'a word that only starts right should be refused');
    A.ok(/^[0-9a-f]{48}$/.test(b.token), 'the word should be long and random');
    for (const u of ['/api/check', '/api/save', '/api/undo']) A.strictEqual((await ask(b, u, {body: {}, token: false})).status, 403, `${u} without the word should be refused`);
    for (const host of ['evil.example', `evil.example:${b.port}`, `localhost:${b.port}.evil.example`, `localhost:${b.port + 1}`]) A.strictEqual((await ask(b, '/api/state', {headers: {host}})).status, 403, `a request that names ${host} as the server should be refused`);
    for (const origin of ['https://evil.example', 'null', `http://localhost:${b.port}.evil.example`, `http://localhost:${b.port + 1}`, `https://localhost:${b.port}`]) A.strictEqual((await ask(b, '/api/check', {body: {}, headers: {origin}})).status, 403, `a request that says it came from ${origin} should be refused`);
    A.strictEqual((await ask(b, '/api/check', {body: {}, headers: {origin: `http://localhost:${b.port}`}})).status, 200, 'the page\'s own requests should be answered');
    A.strictEqual(b.server.address().address, '127.0.0.1', 'the page should listen on this computer\'s own address and no other');
    // Too much to be a record is cut off, and the page still answers afterwards.
    const big = await ask(b, '/api/check', {body: {notes: 'x'.repeat(3.2e6)}}).catch(e => ({status: 0})); A.notStrictEqual(big.status, 200, 'a body over the limit should not be read'); A.strictEqual((await ask(b, '/api/state')).status, 200);
    // No answer says another site may read it, and none carries the word.
    for (const q of [await ask(b, '/', {token: false}), await ask(b, '/api/state'), await ask(b, '/api/state', {token: false}), await ask(b, '/api/check', {body: {bme: null}})]) { A.ok(!('access-control-allow-origin' in q.head), 'no answer should say another site may read it'); if (q.head['content-type'].includes('json')) A.ok(!q.text.includes(b.token), 'the word should not be in an answer'); }
    A.strictEqual(page.head['content-security-policy'], "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'", 'the rules sent with the page should be these and no looser');
    A.deepStrictEqual([page.head['x-frame-options'], page.head['x-content-type-options'], page.head['referrer-policy']], ['DENY', 'nosniff', 'no-referrer']);
    { const b3 = await B.open(tmp, {port: 0, tests: []}); try { A.notStrictEqual(b3.token, b.token, 'every start should hand out a new word'); } finally { await b3.close(); } }
    A.strictEqual((await ask(b, '/api/save', {method: 'POST', headers: {'content-type': 'text/plain'}})).status, 405, 'a save that is not sent the way the page sends it should be refused');
    for (const u of ['/package.json', '/../package.json', '/..%2fpackage.json', '/board/board.js', '/tools/board.js', '/data/2026/bme.json', '/vendor/../style.css', '/vendor/three.min.js']) A.strictEqual((await ask(b, u, {token: false})).status, 404, `${u} should not be handed out`);
    A.strictEqual((await ask(b, '/vendor/archivo-latin.woff2', {token: false})).status, 200, 'the font should load');
    A.strictEqual(print(tmp), base, 'none of that should have changed a file'); A.strictEqual(rest(tmp), others);

    // ---------- what is in the folder
    const s = (await ask(b, '/api/state')).json(), R = JSON.parse(read(tmp, 'data/2026/bme.json'));
    const M = JSON.parse(read(tmp, 'data/2026/minors.json')); A.deepStrictEqual(s.bme, R); A.deepStrictEqual([s.minors.detailed, s.minors.names], [M.detailed.length, M.names.length]);
    A.ok(s.ratings.rows.length && Object.keys(s.codes).length >= R.required.filter(c => c.title).length && /^\d{4}-\d{2}-\d{2}$/.test(s.today) && s.canUndo === false && s.last === null);
    // A change that is true to the catalog as it stands, so no test of the rules has a reason to object: a class is told to need something that one of the
    // classes before it already needs. BMED 3310 needs BMED 2110, which needs MATH 1552, so BMED 3310 needing MATH 1552 changes no plan.
    const req = code => s.bme.required.find(c => c.code === code), far = c => c.before.flatMap(x => (req(x) || {before: []}).before).find(x => !c.before.includes(x) && !c.with.includes(x));
    const cls = s.bme.required.find(c => c.title && far(c)), other = cls && req(far(cls));
    A.ok(cls && other, 'the records should have a class that could name one more class it already needs by way of another');
    const edit = f => { const bme = copy(s.bme); f(bme.required.find(c => c.code === cls.code), bme); return {bme}; };

    // ---------- review: the change said back, and what it asks for
    let r = (await ask(b, '/api/check', {body: {}})).json(); A.deepStrictEqual([r.problems, r.changes, r.needs], [[], [], []], 'with nothing changed, review should have nothing to say');
    r = (await ask(b, '/api/check', {body: edit(c => c.before.push(other.code))})).json();
    A.deepStrictEqual(r.changes.map(x => [x.kind, x.text]), [['fact', `${cls.code} now needs ${other.code} first.`]], 'the change should be said back in the catalog check\'s own words');
    A.ok(r.needs.length === 1 && r.needs[0].startsWith(cls.code) && r.needs[0].includes('https://'), 'a fact of the degree should ask for the official page it was read on');
    A.ok(r.plans && r.plans.ok, 'the old saved plans should be tried against the change');
    const LINK = 'https://bme.gatech.edu/current-students-faculty/undergrad-resources/prerequisite-charts', fact = (source, checked) => edit(c => { c.before.push(other.code); if (source !== undefined) c.source = source; if (checked !== undefined) c.checked = checked; });
    for (const link of ['http://catalog.gatech.edu/', 'https://user:word@catalog.gatech.edu/', 'https://catalog.gatech.edu:8443/', 'https://example.com/', 'https://gatech.edu.evil.example/', 'https://evilgatech.edu/', 'https://x', 'javascript:alert(1)', 'https://catalog.gatech.edu/ a', 'hello']) {
      r = (await ask(b, '/api/check', {body: fact(link, s.today)})).json(); A.ok(r.problems.some(x => x.startsWith(cls.code) && x.includes('gatech.edu')), `${link} is not a link to an official page, and should be refused with the class named`); }
    r = (await ask(b, '/api/check', {body: fact(LINK)})).json(); A.ok(r.needs.some(x => x.startsWith(cls.code) && x.includes('the day')) && !r.problems.length, 'a link with no day should ask for the day');
    r = (await ask(b, '/api/check', {body: fact(LINK, '2099-01-01')})).json(); A.ok(r.problems.some(x => x.startsWith(cls.code) && x.includes('after today')), 'a day that has not come yet should be refused');
    r = (await ask(b, '/api/check', {body: fact(undefined, s.today)})).json(); A.ok(r.needs.length + r.problems.length, 'a day with no link is not enough');
    r = (await ask(b, '/api/check', {body: fact(LINK, s.today)})).json(); A.deepStrictEqual([r.problems, r.needs], [[], []], 'an official link and today should be enough');
    // A link typed with nothing else is said back as a change of its own, so it cannot ride along unseen.
    r = (await ask(b, '/api/check', {body: edit(c => { c.source = LINK; c.checked = s.today; })})).json(); A.deepStrictEqual(r.changes.map(x => x.kind), ['source']); A.ok(r.changes[0].text.includes(cls.code) && r.changes[0].text.includes(LINK));
    r = (await ask(b, '/api/check', {body: edit(c => { c.title += ' II'; c.source = 'https://example.org/not-official'; c.checked = s.today; })})).json(); A.ok(r.problems.length, 'a link that is not official should be refused on a change of wording too');
    // What no form on the page can change.
    r = (await ask(b, '/api/check', {body: edit(c => { c.fam = c.fam === 'chem' ? 'math' : 'chem'; })})).json(); A.ok(r.problems.some(x => x.includes('"fam"') && x.includes(cls.code)), 'the group a class is drawn with should not change from here');
    r = (await ask(b, '/api/check', {body: edit(c => { c.before.push(c.before[0]); c.title += ' II'; })})).json(); A.ok(r.problems.some(x => x.includes(cls.code) && x.includes('twice') && x.includes('Has to be finished first') && !x.includes('"before"')), 'a class named twice in what comes first should be refused, in the form\'s own words: ' + JSON.stringify(r.problems));
    { const n = copy(s.notes), k = Object.keys(n.classes); delete n.classes[k[0]]; r = (await ask(b, '/api/check', {body: {notes: n}})).json(); A.ok(r.problems.some(x => x.includes('notes')), 'taking a class out of the notes should be refused');
      const n2 = copy(s.notes); n2.about = {'': ['Somebody else wrote this']}; n2.classes[k[0]].h = n2.classes[k[0]].h === 1 ? 2 : 1; r = (await ask(b, '/api/check', {body: {notes: n2}})).json(); A.ok(r.problems.some(x => x.includes('top of the notes')), 'the lines at the top of the notes should not change from here');
      const n3 = copy(s.notes); n3.classes[k[0]].source = LINK; n3.classes[k[0]].checked = s.today; r = (await ask(b, '/api/check', {body: {notes: n3}})).json(); A.ok(r.problems.some(x => x.includes('"source"') && x.includes(k[0])), 'a note has no link on any form'); }
    // The word for the state of the records has to come with every request, whole. Without it an old page could put its copy over a newer one.
    for (const [what, body] of [['no word', {notes: s.notes}], ['a word cut short', {notes: s.notes, seen: s.seen.slice(0, 8)}], ['a word with a letter more', {notes: s.notes, seen: s.seen + '0'}]]) {
      r = (await ask(b, '/api/check', {body, bare: true})).json(); A.ok(r.problems.length === 1 && r.problems[0].includes('Load the page again'), `${what} for the state of the records should be refused`); }
    // The order of what has to come first is not a change, alone or beside one. A class taken out and put back is where it was.
    { const two = s.bme.required.find(c => c.before.length > 1), bme = copy(s.bme); bme.required.find(c => c.code === two.code).before.reverse();
      r = (await ask(b, '/api/check', {body: {bme}})).json(); A.deepStrictEqual([r.problems, r.changes, r.needs], [[], [], []], 'the same classes in another order should not be a change'); }
    // The minors are never taken from the page.
    r = (await ask(b, '/api/check', {body: {minors: {detailed: [], names: [], courses: {}}}})).json(); A.deepStrictEqual([r.problems, r.changes], [[], []], 'minors sent by a page should be left alone');
    r = (await ask(b, '/api/check', {body: edit(c => { c.title += ' II'; })})).json(); A.deepStrictEqual(r.changes.map(x => x.kind), ['words']); A.ok(r.needs.length === 1 && r.needs[0].startsWith(cls.code), 'the name of a class is read by students as fact, so a new name needs its link too');
    r = (await ask(b, '/api/check', {body: edit(c => { c.note = 'Take only one'; })})).json(); A.ok(r.changes[0].kind === 'words' && r.needs.length === 1, 'and so does the note under a class');
    r = (await ask(b, '/api/check', {body: edit(c => c.before.push(other.code + ' '))})).json(); A.ok(r.problems.some(x => x.includes(cls.code) && x.includes('space')) && !r.changes.length, 'a space after a class code should be refused, with the class named');
    r = (await ask(b, '/api/check', {body: edit(c => { c.hrs += 1; c.source = 'https://catalog.gatech.edu/'; c.checked = s.today; })})).json();
    A.ok(r.changes.some(x => x.text === `The degree adds up to ${R.hours + 1} hours. It was ${R.hours}.`) && r.hours === R.hours + 1, 'a change to hours should say the new total of the degree as a line of its own');
    A.ok(r.changes[0].text.startsWith(cls.code), 'the class should be said before the total it changed');
    // Hours are not changed on this page. It shows them and has no box. If the server is asked anyway, as here, the old saved plans stop it: every
    // one of them would show the new hours, a finished class too. The owner, December 29, 2026: a corrected hour should "only be accounted for in
    // new plans and new semesters". For one day, in version 78, this went through and the review said what students would see.
    A.ok(r.plans && r.plans.ok === false && r.plans.text.includes('already saved') && r.plans.lines.some(x => x.includes(`${cls.code} shows ${cls.hrs + 1} hours where it showed ${cls.hrs}, because the record gives the class other hours now`) && x.includes('only in new plans and new semesters')) && r.plans.lines.filter(x => x.startsWith('Total hours')).length <= 1,
      'a change of hours should be stopped by the old saved plans, and say what is asked for: ' + JSON.stringify(r.plans));
    A.ok(r.live && r.live.ok === true && !r.problems.length && !r.needs.length, 'and the rules the site needs should have been asked: ' + JSON.stringify(r.live));
    { const body = edit(c => { c.hrs += 1; c.source = 'https://catalog.gatech.edu/'; c.checked = s.today; }); r = (await ask(b, '/api/save', {body})).json(); A.ok(r.ok === false && !r.written && !r.failed, 'and save should refuse it before any test is run'); A.strictEqual(print(tmp), base); }
    // Without the list of the hours of the day the plans were saved, the old plans test cannot say why, and says the plain thing. The page still says no.
    { const f = path.join(tmp, 'tests/old-plans/hours.json'), body = edit(c => { c.hrs += 1; c.source = 'https://catalog.gatech.edu/'; c.checked = s.today; });
      const THEN = JSON.parse(fs.readFileSync(f, 'utf8')).hours, NOWH = Object.fromEntries(s.bme.required.map(c => [c.code, c.hrs])); fs.renameSync(f, f + '.away');
      try { r = (await ask(b, '/api/check', {body})).json();
        A.ok(r.plans && r.plans.ok === false && r.plans.text.includes('already saved') && r.plans.lines.some(x => / went from \d+ hours? to \d+$/.test(x)) && r.plans.lines.filter(x => x.startsWith('Total hours')).length <= 1, 'a plan that opens differently for no reason the record gives should stop the change, and say why once: ' + JSON.stringify(r.plans));
        // Which class is named first depends on what the board has truly changed before, so no class is asked for by name. With nothing changed before, it is this one.
        if (Object.keys(THEN).every(k => !(k in NOWH) || THEN[k] === NOWH[k])) A.ok(r.plans.lines[0].startsWith(`${cls.code} went from ${cls.hrs} ${cls.hrs === 1 ? 'hour' : 'hours'} to ${cls.hrs + 1}`), JSON.stringify(r.plans.lines));
        r = (await ask(b, '/api/save', {body})).json(); A.ok(r.ok === false && !r.written, 'and save should refuse it'); A.ok(!fs.existsSync(path.join(tmp, 'backups')));
      } finally { fs.renameSync(f + '.away', f); } A.strictEqual(print(tmp), base); }
    // The rules the site needs from any catalog. Elective spots are moved into the fullest semester until it is over the hour limit: every class is
    // still in order, so the record makes sense, and the site would greet a new student with a red semester.
    { const bme = copy(s.bme), load = {}; for (const c of bme.required) load[c.std] = (load[c.std] || 0) + c.hrs; const full = +Object.keys(load).sort((a, b) => load[b] - load[a])[0];
      for (const c of bme.required.filter(c => !c.title && c.std !== full)) { if (load[full] > 21) break; load[full] += c.hrs; c.std = full; c.source = 'https://catalog.gatech.edu/'; c.checked = s.today; }
      A.ok(load[full] > 21, 'this test needs enough elective spots to overfill a semester');
      r = (await ask(b, '/api/check', {body: {bme}})).json(); A.deepStrictEqual([r.problems, r.needs], [[], []], 'the record itself should make sense: ' + JSON.stringify(r.problems));
      A.ok(r.live && r.live.ok === false && r.live.lines.some(x => x.includes('the plan a new student opens with') && x.includes(`semester ${full} has ${load[full]} hours, and the limit is 21`)), 'a semester over the limit in the plan a new student opens with should stop the change, in plain words: ' + JSON.stringify(r.live));
      r = (await ask(b, '/api/save', {body: {bme}})).json(); A.ok(r.ok === false && !r.written && !r.failed && r.live && r.live.ok === false, 'and save should refuse it before any test is run: ' + JSON.stringify(r.failed || '')); A.strictEqual(print(tmp), base); }
    // A spot's hours are not a class's hours. The class a student puts in the spot shows them, so a spot given 4 hours would show 4 for a 3 hour class.
    { const bme = copy(s.bme), spot = bme.required.find(c => !c.title); spot.hrs += 1; spot.source = 'https://catalog.gatech.edu/'; spot.checked = s.today;
      r = (await ask(b, '/api/check', {body: {bme}})).json(); A.ok(r.problems.some(x => x.startsWith(spot.code) && x.includes('cannot change the hours of a spot')) && !r.changes.length, 'the hours of an elective spot should be refused: ' + JSON.stringify(r.problems));
      r = (await ask(b, '/api/save', {body: {bme}})).json(); A.ok(r.ok === false && !r.written && !r.failed, 'and not saved'); A.strictEqual(print(tmp), base); }
    // One hour is written "1 hour".
    { const big = s.bme.required.find(c => c.title && c.hrs > 1), bme = copy(s.bme), c = bme.required.find(x => x.code === big.code); c.hrs = 1; c.source = 'https://catalog.gatech.edu/'; c.checked = s.today;
      r = (await ask(b, '/api/check', {body: {bme}})).json(); A.ok(r.changes.some(x => x.text === `${big.code} is 1 hour. It was ${big.hrs}.`), 'one hour should be said as 1 hour: ' + JSON.stringify(r.changes.map(x => x.text))); }
    // A check that was cut off or ran out of time has not said yes. Here each check is given a thousandth of a second.
    { const slow = await B.open(tmp, {port: 0, tests: [], wait: 1}), body = edit(c => { c.hrs += 1; c.source = 'https://catalog.gatech.edu/'; c.checked = s.today; });
      try { r = (await ask(slow, '/api/check', {body})).json();
        A.ok(r.plans && r.plans.ok === false && r.plans.text.includes('did not finish') && r.live && r.live.ok === false && r.live.text.includes('did not finish'), 'a check that did not finish should not count as passed, and should not be blamed on the change: ' + JSON.stringify([r.plans, r.live]));
        r = (await ask(slow, '/api/save', {body})).json(); A.ok(r.ok === false && !r.written && !r.failed, 'and nothing is saved on it'); A.strictEqual(print(tmp), base); } finally { await slow.close(); } }
    // Save says no to each thing review says no to, and writes nothing.
    for (const [what, body] of [['a fact has no link', edit(c => c.before.push(other.code))], ['review found a slip', edit(c => { c.before.push(other.code + ' '); c.source = 'https://catalog.gatech.edu/'; c.checked = s.today; })]]) {
      r = (await ask(b, '/api/save', {body})).json(); A.ok(r.ok === false && !r.written, `save should refuse when ${what}`); A.strictEqual(print(tmp), base, `and write nothing when ${what}`); A.ok(!fs.existsSync(path.join(tmp, 'backups')), 'not even a backup'); }
    r = (await ask(b, '/api/check', {body: edit((c, bme) => bme.required.push({...copy(c), code: 'BMED 2999'}))})).json(); A.ok(r.problems.some(x => x.includes('cannot add a class')), 'adding a class should be refused for now');
    r = (await ask(b, '/api/check', {body: edit((c, bme) => { bme.social = bme.social.slice(1); })})).json(); A.ok(r.problems.length, 'changing a list should be refused for now');
    r = (await ask(b, '/api/check', {body: {bme: null}})).json(); A.ok(r.problems.length, 'nonsense should be refused, not crash');
    r = (await ask(b, '/api/check', {body: {notes: {classes: []}}})).json(); A.ok(r.problems.length || r.error, 'nonsense in the notes should be refused, not crash');
    A.strictEqual(print(tmp), base, 'review should never change a file');

    { const b6 = await B.open(tmp, {port: 0, tests: []});
      try { r = (await ask(b6, '/api/save', {body: edit(c => { c.hrs += 1; c.source = 'https://catalog.gatech.edu/'; c.checked = s.today; })})).json();
        A.ok(r.ok === false && r.plans && r.plans.ok === false && !r.failed, 'a change the old plans stop should be refused before any test is run'); A.strictEqual(print(tmp), base);
        // What a save runs on the copy when nobody picks: every rule test but the one of this page.
        const b7 = await B.open(tmp, {port: 0}); try { const all = fs.readdirSync(path.join(tmp, 'tests')).filter(f => /^test-.*\.js$/.test(f)).sort(); A.deepStrictEqual(b7.tests(), all.filter(f => f !== 'test-board.js')); A.ok(all.includes('test-board.js') && b7.tests().length > 20); } finally { await b7.close(); }
      } finally { await b6.close(); } }

    // ---------- save: a note, then undo
    const code = Object.keys(s.notes.classes).find(c => s.notes.classes[c].d), notes = copy(s.notes); notes.classes[code].d[0] = 'A quiz every week, and homework too';
    const was = {rec: read(tmp, 'data/2026/notes.json'), app: read(tmp, 'app/notes.js')};
    r = (await ask(b, '/api/save', {body: {notes}})).json();
    A.ok(r.ok && !r.nothing, 'a changed bullet should save: ' + JSON.stringify(r.failed || r.problems || r.error || ''));
    A.deepStrictEqual(r.written, ['data/2026/notes.json', 'app/notes.js']); A.strictEqual(r.ran, QUICK.length); A.strictEqual(rest(tmp), others, 'a save should write nothing but the files it may');
    A.ok(r.changes[0].text.includes(code) && r.changes[0].text.includes('A quiz every week, and homework too'));
    A.ok(read(tmp, 'data/2026/notes.json').includes('A quiz every week, and homework too') && read(tmp, 'app/notes.js').includes('A quiz every week, and homework too'), 'the record and the page\'s file should both hold the new bullet');
    const kept = fs.readdirSync(path.join(tmp, 'backups')).filter(n => n.startsWith('board-')); A.strictEqual(kept.length, 1); A.strictEqual(read(tmp, `backups/${kept[0]}/data/2026/notes.json`), was.rec, 'what a save replaces should be kept first');
    { const st = (await ask(b, '/api/state')).json(); A.strictEqual(st.canUndo, true); A.ok(st.last && st.last.changes.length === 1 && st.last.changes[0].includes('A quiz every week, and homework too') && !isNaN(new Date(st.last.when)), 'the page should be able to say what the last save was before it is undone'); }
    r = (await ask(b, '/api/undo', {body: {}})).json(); A.ok(r.ok); A.deepStrictEqual(r.restored, ['data/2026/notes.json', 'app/notes.js']);
    A.deepStrictEqual([read(tmp, 'data/2026/notes.json'), read(tmp, 'app/notes.js')], [was.rec, was.app], 'undo should put both files back to the letter');
    A.strictEqual((await ask(b, '/api/undo', {body: {}})).json().ok, false, 'there is nothing left to undo');

    // ---------- save: a fact of the degree, with its link. The recorded copy follows, because the person just read the list.
    r = (await ask(b, '/api/save', {body: edit(c => { c.before.push(other.code); c.source = 'https://bme.gatech.edu/current-students-faculty/undergrad-resources/prerequisite-charts'; c.checked = s.today; })})).json();
    A.ok(r.ok, 'a prerequisite with its link should save: ' + JSON.stringify(r.failed || r.problems || r.needs || r.error || ''));
    A.deepStrictEqual(r.written, ['data/2026/bme.json', 'app/data.js', 'tests/catalog.lock.json']);
    const now = JSON.parse(read(tmp, 'data/2026/bme.json')).required.find(c => c.code === cls.code); A.ok(now.before.includes(other.code) && now.source.startsWith('https://') && now.checked === s.today, 'the record should hold the change, where it was read and when');
    A.strictEqual(rest(tmp), others, 'a save of a fact should write nothing but the files it may');
    A.ok(!read(tmp, 'app/data.js').includes('prerequisite-charts'), 'where a fact was read does not go into the file the page loads');
    A.ok(JSON.parse(read(tmp, 'tests/catalog.lock.json')).required[cls.code].before.includes(other.code), 'the recorded copy should hold the new fact');
    r = (await ask(b, '/api/save', {body: {}})).json(); A.ok(r.ok && r.nothing, 'saving again with nothing new should do nothing');
    A.ok((await ask(b, '/api/undo', {body: {}})).json().ok); A.strictEqual(print(tmp), base, 'undo should leave the copy exactly as the project is');

    // ---------- save: a rating
    const ratings = copy(s.ratings), row = ratings.rows.find(x => x.time !== ''), up = row.time === '5' ? '4' : String(+row.time + 1); row.time = up;
    r = (await ask(b, '/api/check', {body: {ratings: {...ratings, rows: ratings.rows.map(x => x === row ? {...x, time: '9'} : x)}}})).json(); A.ok(r.problems.some(x => x.includes(row.code)), 'a rating of 9 should be refused, with the class named');
    const sheetWas = read(tmp, 'docs/class-ratings.csv');
    r = (await ask(b, '/api/save', {body: {ratings}})).json(); A.ok(r.ok, 'a rating should save: ' + JSON.stringify(r.failed || r.problems || r.error || ''));
    A.deepStrictEqual(r.written, ['app/ratings.js', 'docs/class-ratings.csv']); A.ok(r.changes[0].text.startsWith(`${row.code}: Time is now ${up}.`));
    const sheetNow = read(tmp, 'docs/class-ratings.csv'); A.strictEqual(/\r\n/.test(sheetNow), /\r\n/.test(sheetWas), 'the sheet should keep the line ends it had'); A.strictEqual(sheetNow.split(/\r?\n/).length, sheetWas.split(/\r?\n/).length, 'the sheet should keep every row');
    A.strictEqual(sheetNow.split(/\r?\n/).filter((l, i) => l !== sheetWas.split(/\r?\n/)[i]).length, 1, 'only the row of that class should differ');
    A.ok((await ask(b, '/api/undo', {body: {}})).json().ok); A.strictEqual(read(tmp, 'docs/class-ratings.csv'), sheetWas);

    // ---------- undo does not run over a change somebody made after the save
    r = (await ask(b, '/api/save', {body: {notes}})).json(); A.ok(r.ok);
    const byHand = read(tmp, 'app/notes.js') + '// typed by hand after the save\n'; fs.writeFileSync(path.join(tmp, 'app/notes.js'), byHand);
    r = (await ask(b, '/api/undo', {body: {}})).json(); A.ok(r.ok === false && r.why.includes('app/notes.js') && r.why.includes('Nothing was put back'), 'undo should stop when a file has changed since the save, and name the file');
    A.strictEqual(read(tmp, 'app/notes.js'), byHand, 'the change made by hand should still be there'); A.ok(read(tmp, 'data/2026/notes.json').includes('A quiz every week, and homework too'), 'and the record should not have been put back either');
    fs.writeFileSync(path.join(tmp, 'app/notes.js'), byHand.replace('// typed by hand after the save\n', ''));
    A.ok((await ask(b, '/api/undo', {body: {}})).json().ok, 'with the file back the way the save left it, undo should work'); A.strictEqual(print(tmp), base);

    // ---------- a save that was cut off half way can still be undone. The record was replaced and the page's file was not, as if the computer stopped between the two.
    r = (await ask(b, '/api/save', {body: {notes}})).json(); A.ok(r.ok);
    const cut = fs.readdirSync(path.join(tmp, 'backups')).filter(n => fs.existsSync(path.join(tmp, 'backups', n, 'saved.json')))[0], note = JSON.parse(read(tmp, `backups/${cut}/saved.json`));
    A.deepStrictEqual([Object.keys(note.before), Object.keys(note.after)], [note.files, note.files], 'the note about a save should hold what each file was and what it became');
    fs.copyFileSync(path.join(tmp, 'backups', cut, 'app/notes.js'), path.join(tmp, 'app/notes.js'));
    r = (await ask(b, '/api/undo', {body: {}})).json(); A.ok(r.ok, 'a save cut off half way should still be undone: ' + (r.why || '')); A.strictEqual(print(tmp), base, 'and the folder should be as it was before that save');

    // ---------- a note about a save that cannot be read stops Undo in plain words, and nothing is put back
    r = (await ask(b, '/api/save', {body: {notes}})).json(); A.ok(r.ok);
    const last = fs.readdirSync(path.join(tmp, 'backups')).filter(n => fs.existsSync(path.join(tmp, 'backups', n, 'saved.json')))[0], good = read(tmp, `backups/${last}/saved.json`), held = print(tmp);
    for (const bad of ['', '{"files": 5}', 'null', good.slice(0, 40)]) { fs.writeFileSync(path.join(tmp, 'backups', last, 'saved.json'), bad);
      const u = await ask(b, '/api/undo', {body: {}}); r = u.json(); A.ok(u.status === 200 && r.ok === false && r.why.includes('cannot be read') && r.why.includes(last), 'a damaged note should be said in plain words: ' + u.text.slice(0, 120)); A.strictEqual(print(tmp), held); }
    fs.writeFileSync(path.join(tmp, 'backups', last, 'saved.json'), good); A.ok((await ask(b, '/api/undo', {body: {}})).json().ok); A.strictEqual(print(tmp), base);

    // ---------- two tabs. The second was loaded before the first saved, so its copy is the older one and it is told to load again.
    { const tabB = (await ask(b, '/api/state')).json(); r = (await ask(b, '/api/save', {body: {notes, seen: tabB.seen}})).json(); A.ok(r.ok, 'a page that is up to date should save');
      const mine = copy(tabB.ratings); mine.rows.find(q => q.code === row.code).time = up;
      r = (await ask(b, '/api/check', {body: {ratings: mine, notes: tabB.notes, seen: tabB.seen}})).json(); A.ok(r.problems.length === 1 && r.problems[0].includes('Load the page again') && !r.changes.length, 'a page loaded before another save should be told to load again, and should not offer to put the old note back');
      const held = print(tmp); r = (await ask(b, '/api/save', {body: {ratings: mine, notes: tabB.notes, seen: tabB.seen}})).json(); A.ok(r.ok === false); A.strictEqual(print(tmp), held, 'and its save should write nothing');
      A.notStrictEqual((await ask(b, '/api/state')).json().seen, tabB.seen); A.ok((await ask(b, '/api/undo', {body: {}})).json().ok); A.strictEqual((await ask(b, '/api/state')).json().seen, tabB.seen, 'the word for the records should follow the records'); A.strictEqual(print(tmp), base); }

    // ---------- what was locked until December 28, 2026. Each is said back and saved, and the tests of how the planner works still pass in the
    // folder afterwards, because they read the kept copy of the records (tests/kept.js) and not the ones that were just changed.
    { const {spawnSync} = require('child_process'), GT = 'https://catalog.gatech.edu/programs/biomedical-engineering-bs/';
      // Four quick tests of the planner that each failed on a true change of the records before the kept copy: plan, masters, left, work.
      const program = () => ['test-plan.js', 'test-masters.js', 'test-left.js', 'test-work.js'].filter(t => spawnSync(process.execPath, [path.join(tmp, 'tests', t)], {cwd: tmp}).status !== 0);
      const through = async (what, body, said, files) => { r = (await ask(b, '/api/save', {body})).json(); A.ok(r.ok, `${what} should save: ` + JSON.stringify(r.problems || r.needs || r.failed || r.plans || r.live || ''));
        for (const x of said) A.ok(r.changes.some(c => c.text.includes(x)), `${what} should be said back with "${x}": ` + JSON.stringify(r.changes.map(c => c.text))); A.deepStrictEqual(r.written, files, `${what} should write these files`); };
      const back = async (n = 1) => { for (let i = 0; i < n; i++) A.ok((await ask(b, '/api/undo', {body: {}})).json().ok); A.strictEqual(print(tmp), base); }, FACT = ['data/2026/bme.json', 'app/data.js', 'tests/catalog.lock.json'], NOTE = ['data/2026/notes.json', 'app/notes.js'];
      const note = f => { const n = copy(s.notes); f(n.classes); return {notes: n}; }, bare = Object.keys(s.notes.classes).find(c => !s.notes.classes[c].d);
      // The semester of the official plan (two elective spots of the same size trade places, so no semester gets fuller), then a work mark. Both
      // stay saved while the tests of the planner are run on the folder, and then each is undone.
      { const bme = copy((await ask(b, '/api/state')).json().bme), spots = bme.required.filter(c => !c.title), a = spots.find(x => spots.some(y => y.std !== x.std && y.hrs === x.hrs)), z = spots.find(y => y.std !== a.std && y.hrs === a.hrs);
        [a.std, z.std] = [z.std, a.std]; for (const c of [a, z]) { c.source = GT; c.checked = s.today; }
        await through('two spots trading semesters', {bme}, [a.code, z.code], FACT); }
      await through('another work mark', note(c => { c[code].h = (c[code].h + 1) % 3; }), [`The work ${code} takes outside class is now marked`], NOTE);
      A.deepStrictEqual(program(), [], 'the tests of the planner should not mind a spot in another semester or another work mark'); await back(2);
      // The rest of the board's own notes: the guide's year, a note taken away, a note written.
      // A guide the board could have: 2024-2025 is the oldest, and one for a school year that has not started cannot be out.
      const Y = +s.today.slice(0, 4), next = [...Array(Y - 2023).keys()].map(i => `${2024 + i}-${2025 + i}`).find(g => g !== s.notes.classes[code].g);
      await through('another guide', note(c => { c[code].g = next; }), [`The note on ${code} is now from the ${next} guide.`], NOTE); await back();
      for (const [g, why] of [['1999-2000', 'oldest guide'], [`${Y + 1}-${Y + 2}`, 'cannot be out yet'], [`${Y + 5}-${Y + 6}`, 'cannot be out yet']]) {
        r = (await ask(b, '/api/check', {body: note(c => { c[code].g = g; })})).json(); A.ok(r.problems.some(x => x.includes(code) && x.includes(g) && x.includes(why)) && !r.changes.length, `a note credited to the ${g} guide should be refused: ` + JSON.stringify(r.problems)); }
      await through('a note taken away', note(c => { delete c[code].d; delete c[code].g; }), [`${code} has no note any more.`], NOTE); await back();
      if (bare) { await through('a note written', note(c => { c[bare].d = ['A made up bullet about the homework', 'A second made up bullet about the exams']; c[bare].g = '2026-2027'; }), [`${bare} has a note now`], NOTE); await back();
        // A note with no guide named is not saved. The card would credit it to a guide, and nobody said which.
        r = (await ask(b, '/api/check', {body: note(c => { c[bare].d = ['A made up bullet about the homework', 'A second made up bullet about the exams']; })})).json(); A.ok(r.problems.some(x => x.includes(bare) && x.includes('which guide')), 'a new note that names no guide should be refused'); }
      r = (await ask(b, '/api/check', {body: note(c => { c[code].g = '2027-2026'; })})).json(); A.ok(r.problems.some(x => x.includes(code) && x.includes('which guide')), 'a guide whose years are not one after the other should be refused'); }

    // ---------- the link and the day of an earlier change do not stand for a new one
    r = (await ask(b, '/api/save', {body: fact(LINK, '2026-01-05')})).json(); A.ok(r.ok, 'a fact read on an earlier day should save: ' + JSON.stringify(r.problems || r.needs || r.failed || ''));
    { const s2 = (await ask(b, '/api/state')).json(), c2 = s2.bme.required.find(c => c.code === cls.code), bme = copy(s2.bme), c3 = bme.required.find(c => c.code === cls.code); A.strictEqual(c2.checked, '2026-01-05');
      c3.before = c3.before.filter(x => x !== other.code);
      r = (await ask(b, '/api/check', {body: {bme}})).json(); A.ok(r.needs.some(x => x.startsWith(cls.code) && x.includes('earlier change') && x.includes('2026-01-05')), 'a new fact should not ride on the link and day of an old one');
      c3.checked = s.today; r = (await ask(b, '/api/check', {body: {bme}})).json(); A.deepStrictEqual(r.needs, [], 'with the day set again it should go through'); }
    A.ok((await ask(b, '/api/undo', {body: {}})).json().ok); A.strictEqual(print(tmp), base);

    // ---------- the minors are not taken from the page on a save either, and Undo puts back nothing the save did not write
    r = (await ask(b, '/api/save', {body: {notes, minors: {detailed: [], names: [], courses: {}}}})).json(); A.ok(r.ok); A.deepStrictEqual(r.written, ['data/2026/notes.json', 'app/notes.js'], 'minors sent with a save should change nothing');
    { const dir = fs.readdirSync(path.join(tmp, 'backups')).filter(n => fs.existsSync(path.join(tmp, 'backups', n, 'saved.json')))[0], f = path.join(tmp, 'backups', dir, 'saved.json'), note = JSON.parse(fs.readFileSync(f, 'utf8'));
      // Somebody writes two more paths into the note about the save, one in the project and one outside it, with files planted to put "back".
      note.files.push('README.md', '../outside.txt'); fs.writeFileSync(f, JSON.stringify(note)); fs.writeFileSync(path.join(tmp, 'backups', dir, 'README.md'), 'planted'); fs.writeFileSync(path.join(tmp, 'backups', 'outside.txt'), 'planted');
      r = (await ask(b, '/api/undo', {body: {}})).json(); A.ok(r.ok); A.deepStrictEqual(r.restored, ['data/2026/notes.json', 'app/notes.js'], 'Undo should only ever put back the files a save may write');
      A.strictEqual(rest(tmp), others, 'README.md should be untouched'); A.ok(!fs.existsSync(path.join(tmp, '..', 'outside.txt')), 'and nothing should be written outside the project'); A.strictEqual(print(tmp), base); }

    // ---------- a fact changed by hand and never read back is not waved through by saving something else from the page
    { const {spawnSync} = require('child_process'), rec = path.join(tmp, 'data/2026/bme.json'), keepRec = read(tmp, 'data/2026/bme.json'), keepApp = read(tmp, 'app/data.js');
      const j = JSON.parse(keepRec); j.required.find(c => c.code === cls.code).before.push(other.code); fs.writeFileSync(rec, require(path.join(tmp, 'tools/data.js')).text(j));
      A.strictEqual(spawnSync(process.execPath, ['tools/data.js'], {cwd: tmp}).status, 0); const held = print(tmp);
      r = (await ask(b, '/api/save', {body: {notes}})).json(); A.ok(r.ok === false && r.failed.some(x => x.name === 'test-catalog.js'), 'a note saved from the page should not record a fact somebody changed by hand: ' + JSON.stringify(r.failed || r.written));
      A.strictEqual(print(tmp), held, 'and nothing should be written'); fs.writeFileSync(rec, keepRec); fs.writeFileSync(path.join(tmp, 'app/data.js'), keepApp); A.strictEqual(print(tmp), base); }

    // ---------- the ratings: exact numbers, a name that is safe to show, and a sheet that keeps every byte it was not asked to change
    const rate = f => { const x = copy(s.ratings); f(x, x.rows.find(q => q.code === row.code)); return {ratings: x}; };
    for (const [what, f, word] of [['a number written 1e0', (x, q) => { q.time = '1e0'; }, row.code], ['a number with a point', (x, q) => { q.use = '3.0'; }, row.code], ['a line break in who rated', x => { x.by = 'bmedSAB\nand friends'; }, 'Rated by'], ['markup in who rated', x => { x.by = '<b>bmedSAB</b>'; }, 'Rated by'],
      ['who rated starting with =', x => { x.by = '=SUM(A1)'; }, 'formula'], ['a mark nobody can see in when', x => { x.when = 'December\u200b 2026'; }, 'When'], ['who rated running on', x => { x.by = 'b'.repeat(200); }, 'Keep it to 60']]) {
      r = (await ask(b, '/api/check', {body: rate(f)})).json(); A.ok(r.problems.some(x => x.startsWith('Ratings') && x.includes(word)) && !r.changes.length, `${what} should be refused in plain words: ${JSON.stringify(r.problems)}`); }
    r = (await ask(b, '/api/check', {body: rate((x, q) => { q.time = ' ' + up + ' '; })})).json(); A.deepStrictEqual(r.changes.map(x => x.text), [`${row.code}: Time is now ${up}. It was ${s.ratings.rows.find(q => q.code === row.code).time}.`], 'a space around a number is not a mistake');
    { const f = path.join(tmp, 'docs/class-ratings.csv'), plain = sheetWas, eol = /\r\n/.test(plain) ? '\r\n' : '\n', L = plain.split(eol), at = L.findIndex(l => l.startsWith(row.code + ','));
      // The same sheet the way Excel can leave it: a mark at the very start, a column of comments, a note in a spare cell, a blank line in the middle and two at the end.
      const quoted = l => { const c = l.split(','); c[1] = '"' + c[1] + '"'; return c.join(','); };
      const odd = '\uFEFF' + L.map((l, i) => i === 0 ? l.replace(/,,,$/, ',asked the whole board,,') : i === at || i === at + 1 ? l + ',"hard to call, this one"' : i === at + 3 ? quoted(l) : l).join(eol).replace(eol + L[at + 2], eol + eol + L[at + 2]) + eol + eol;
      fs.writeFileSync(f, odd); A.deepStrictEqual((await ask(b, '/api/check', {body: {}})).json().changes, [], 'the odd sheet should read as the same ratings');
      r = (await ask(b, '/api/save', {body: rate((x, q) => { q.time = up; })})).json(); A.ok(r.ok, 'a rating should save into an odd sheet: ' + JSON.stringify(r.problems || r.failed || ''));
      const got = read(tmp, 'docs/class-ratings.csv'), a = odd.split(eol), g = got.split(eol); A.strictEqual(g.length, a.length, 'no line of the sheet should come or go');
      A.deepStrictEqual(g.map((l, i) => l === a[i] ? null : i).filter(i => i !== null), [at], 'only the line of that class should differ, down to the mark at the start, the comments, the blank lines and a name somebody put in quotes');
      { const cells = require(path.join(tmp, 'tools', 'ratings.js')).cells, want = cells(a[at]); want[2] = up; A.deepStrictEqual(cells(g[at]), want, 'and on that line only the one number, with the comment beside it kept'); }
      A.ok((await ask(b, '/api/undo', {body: {}})).json().ok); A.strictEqual(read(tmp, 'docs/class-ratings.csv'), odd); fs.writeFileSync(f, plain); A.strictEqual(print(tmp), base); }
    A.strictEqual(rest(tmp), others, 'none of the saves and undos above should have written anything but the files a save may write');

    // ---------- Undo stops when a file the save kept is gone, and says which
    r = (await ask(b, '/api/save', {body: {notes}})).json(); A.ok(r.ok);
    { const dir = fs.readdirSync(path.join(tmp, 'backups')).filter(n => fs.existsSync(path.join(tmp, 'backups', n, 'saved.json')))[0], k = path.join(tmp, 'backups', dir, 'app/notes.js'), kept = fs.readFileSync(k), held = print(tmp);
      fs.renameSync(k, k + '.away'); r = (await ask(b, '/api/undo', {body: {}})).json(); A.ok(r.ok === false && r.why.includes('app/notes.js') && r.why.includes('missing'), 'Undo should not say it put back a file it had no copy of: ' + JSON.stringify(r)); A.strictEqual(print(tmp), held);
      fs.renameSync(k + '.away', k); A.ok((await ask(b, '/api/undo', {body: {}})).json().ok); A.strictEqual(print(tmp), base); }

    // ---------- a file of the page that is a link to somewhere else: nothing is checked and nothing is written, so nothing can land outside the project
    { const f = path.join(tmp, 'app/notes.js'), out = path.join(OWN, 'outside-notes.js'), real = fs.readFileSync(f); fs.writeFileSync(out, real); fs.rmSync(f); fs.symlinkSync(out, f);
      r = (await ask(b, '/api/check', {body: {notes}})).json(); A.ok(r.problems.some(x => x.includes('app/notes.js') && x.includes('link')) && !r.changes.length, 'a linked file should stop the review, with the file named');
      r = (await ask(b, '/api/save', {body: {notes}})).json(); A.ok(r.ok === false); A.ok(fs.readFileSync(out).equals(real), 'and nothing should have been written through the link');
      fs.rmSync(f); fs.writeFileSync(f, real); fs.rmSync(out); A.strictEqual(print(tmp), base); }

    // ---------- a ratings sheet that is not a comma separated file is said so, not shown as an empty table that fails later
    { const f = path.join(tmp, 'docs/class-ratings.csv'), good = fs.readFileSync(f); fs.writeFileSync(f, good.toString('utf8').replace(/,/g, ';'));
      r = (await ask(b, '/api/check', {body: {notes}})).json(); A.ok(r.problems.some(x => x.startsWith('Ratings') && x.includes('commas')), 'a sheet saved with semicolons should be named as the problem: ' + JSON.stringify(r.problems)); fs.writeFileSync(f, good); A.strictEqual(print(tmp), base); }

    // ---------- Undo does not write through a link either
    r = (await ask(b, '/api/save', {body: {notes}})).json(); A.ok(r.ok);
    { const f = path.join(tmp, 'app/notes.js'), out = path.join(OWN, 'outside-notes.js'), now = fs.readFileSync(f); fs.writeFileSync(out, now); fs.rmSync(f); fs.symlinkSync(out, f);
      r = (await ask(b, '/api/undo', {body: {}})).json(); A.ok(r.ok === false && r.why.includes('link'), 'Undo should stop at a file that is a link: ' + JSON.stringify(r)); A.ok(fs.readFileSync(out).equals(now), 'and write nothing through it');
      fs.rmSync(f); fs.writeFileSync(f, now); fs.rmSync(out); A.ok((await ask(b, '/api/undo', {body: {}})).json().ok); A.strictEqual(print(tmp), base); }

    // ---------- two saves in the same second each keep their own copies. The clock is held still for the two of them.
    { const Real = Date, still = Date.now(); global.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(still); } static now() { return still; } };
      try { r = (await ask(b, '/api/save', {body: {notes}})).json(); A.ok(r.ok); r = (await ask(b, '/api/save', {body: rate((x, q) => { q.time = up; })})).json(); A.ok(r.ok); } finally { global.Date = Real; }
      A.strictEqual(fs.readdirSync(path.join(tmp, 'backups')).filter(n => fs.existsSync(path.join(tmp, 'backups', n, 'saved.json'))).length, 2, 'two saves in one second should not share a folder of kept files');
      A.ok((await ask(b, '/api/undo', {body: {}})).json().ok); A.ok(read(tmp, 'app/notes.js').includes('A quiz every week, and homework too'), 'the first undo should take back the second save only'); A.ok((await ask(b, '/api/undo', {body: {}})).json().ok); A.strictEqual(print(tmp), base); }

    // ---------- a record nobody changed keeps every byte, even one saved with the other kind of line ends
    { const f = path.join(tmp, 'data/2026/bme.json'), lf = fs.readFileSync(f), crlf = Buffer.from(lf.toString('utf8').replace(/\n/g, '\r\n'));
      fs.writeFileSync(f, crlf); r = (await ask(b, '/api/save', {body: {notes}})).json(); A.ok(r.ok, 'a note should save beside a record with other line ends: ' + JSON.stringify(r.failed || r.problems || ''));
      A.deepStrictEqual(r.written, ['data/2026/notes.json', 'app/notes.js']); A.ok(fs.readFileSync(f).equals(crlf), 'the record nobody changed should not have been written again');
      A.ok((await ask(b, '/api/undo', {body: {}})).json().ok); fs.writeFileSync(f, lf); A.strictEqual(print(tmp), base); }

    // ---------- a slip that is already in the sheet is called that, and a sheet with no When row can be mended from the page
    { const f = path.join(tmp, 'docs/class-ratings.csv'), good = fs.readFileSync(f, 'utf8'), eol = /\r\n/.test(good) ? '\r\n' : '\n'; fs.writeFileSync(f, good.split(eol).filter(l => !/^when,/i.test(l)).join(eol));
      r = (await ask(b, '/api/check', {body: {notes}})).json(); A.ok(r.problems.length && r.problems.every(x => x.startsWith('Already in the folder')) && r.problems.some(x => x.includes('When')), 'a slip nobody on the page made should be called already there: ' + JSON.stringify(r.problems));
      const st = (await ask(b, '/api/state')).json(); r = (await ask(b, '/api/save', {body: {ratings: {...st.ratings, when: 'A made up day'}}})).json(); A.ok(r.ok, 'typing When on the page should mend a sheet that has no row for it: ' + JSON.stringify(r.problems || r.failed || ''));
      A.ok(read(tmp, 'docs/class-ratings.csv').split(eol).includes('When,A made up day,,,')); A.ok((await ask(b, '/api/undo', {body: {}})).json().ok); fs.writeFileSync(f, good); A.strictEqual(print(tmp), base); }

    // ---------- a test that fails on the copy stops the save, and nothing is written
    await b.close();
    fs.writeFileSync(path.join(tmp, 'tests', 'test-zz-made-up.js'), "console.error('This made up test always fails.'); process.exit(1);\n");
    const b2 = await B.open(tmp, {port: 0, tests: [...QUICK, 'test-zz-made-up.js']}), mark = print(tmp);
    try { r = (await ask(b2, '/api/save', {body: {notes}})).json();
      A.ok(r.ok === false && r.failed.length === 1 && r.failed[0].name === 'test-zz-made-up.js' && r.failed[0].lines[0].includes('always fails'), 'a failing test should stop the save and be named');
      A.strictEqual(print(tmp), mark, 'a save that was stopped should not have written anything'); A.strictEqual((await ask(b2, '/api/state')).json().canUndo, false);
    } finally { await b2.close(); }
    // What a person reads about a failed test is its own words, not where in the code it was.
    fs.writeFileSync(path.join(tmp, 'tests', 'test-zz-made-up.js'), "require('assert').ok(false, 'BMED 9999 is not in the plan any more.');\n");
    const b4 = await B.open(tmp, {port: 0, tests: ['test-zz-made-up.js']});
    try { r = (await ask(b4, '/api/save', {body: {notes}})).json(); A.ok(r.ok === false && r.failed[0].lines[0] === 'BMED 9999 is not in the plan any more.' && !r.failed[0].lines.some(l => /node:|^\s*at |throw /.test(l)), 'a failed test should be said in its own words: ' + JSON.stringify(r.failed[0].lines)); } finally { await b4.close(); }
    // A test that fails without a sentence of its own is not shown as a line of code.
    fs.writeFileSync(path.join(tmp, 'tests', 'test-zz-made-up.js'), "const A = require('assert'), lv = () => 1; A(lv('BMED 2110,X') >= 4);\n");
    const b8 = await B.open(tmp, {port: 0, tests: ['test-zz-made-up.js']});
    try { r = (await ask(b8, '/api/save', {body: {notes}})).json(); A.ok(r.ok === false && r.failed[0].lines.length === 1 && r.failed[0].lines[0].startsWith('It did not say why'), 'a test with no sentence should not be shown as code: ' + JSON.stringify(r.failed[0].lines)); } finally { await b8.close(); }
    // A test that stops on an error of its own is said to be that, and its line of code is not shown.
    fs.writeFileSync(path.join(tmp, 'tests', 'test-zz-made-up.js'), "const notes = {}; slip('a note with one bullet', notes.classes['BMED 2110'].d);\nfunction slip() {}\n");
    { const b9 = await B.open(tmp, {port: 0, tests: ['test-zz-made-up.js']});
      try { r = (await ask(b9, '/api/save', {body: {notes}})).json(); A.ok(r.ok === false && r.failed[0].lines.length === 1 && r.failed[0].lines[0].startsWith('The test stopped on an error of its own') && r.failed[0].lines[0].includes('TypeError') && !/slip\(|test-zz-made-up\.js:\d/.test(r.failed[0].lines[0]), 'a test that stops on its own error should say so, not show its code: ' + JSON.stringify(r.failed[0].lines)); } finally { await b9.close(); } }
    // Ctrl and C in Terminal stops the test that is running. The save stops there, writes nothing, and leaves no copy behind (the last line of this test looks).
    fs.writeFileSync(path.join(tmp, 'tests', 'test-zz-made-up.js'), "process.kill(process.pid, 'SIGINT'); setTimeout(() => {}, 5000);\n");
    fs.writeFileSync(path.join(tmp, 'tests', 'test-zzz-after.js'), "require('fs').writeFileSync(require('path').join(__dirname, 'ran-after.txt'), 'x');\n");
    const b5 = await B.open(tmp, {port: 0, tests: ['test-zz-made-up.js', 'test-zzz-after.js']});
    try { r = (await ask(b5, '/api/save', {body: {notes}})).json(); A.ok(r.ok === false && r.stopped === true, 'a save whose test was stopped should say it was stopped: ' + JSON.stringify(r).slice(0, 200)); A.strictEqual(print(tmp), mark, 'and write nothing'); } finally { await b5.close(); }
  } finally { await b.close().catch(() => {}); fs.rmSync(tmp, {recursive: true, force: true}); }
  A.strictEqual(print(ROOT), before, 'this test changed a file of the real project');
  A.deepStrictEqual(fs.readdirSync(OWN), [], 'a look or a save left something behind in the temp folder, or wrote beside the project');
  fs.rmSync(OWN, {recursive: true, force: true}); console.log('ok');
})().catch(e => { fs.rmSync(OWN, {recursive: true, force: true}); console.error(e.stack || e); process.exit(1); });
