// The board's page, on your own computer. Run it with `npm run board`, then open http://localhost:8001 in a browser.
//
// What it is for. Someone on the board who does not code changes a class, a note about a class or a rating in a form. The page says the change back
// in plain words, runs the checks, and saves it into this folder. It was asked for on December 27, 2026: "a locked mode only available to the SAB
// that allows for us to easily change things", and "it has to be easier to change things if you are not familiar with code".
//
// What it is not, yet. It does not sign anyone in and it does not put anything online. It only answers a browser on this computer, and what it saves
// goes into this folder and nowhere else. A change is live when it is pushed, the same as any other change. The sign in and a Publish button need a
// small server and an account that belongs to the board, and the owner has to say yes to both first.
//
// How a save works, and why it is slow on purpose.
//   1. The page sends the records as the form left them.
//   2. This checks them with the same tool `npm run data` uses (tools/data.js) and the same catalog check `npm test` uses (tools/catalog.js).
//   3. It copies the parts of the project the tests read to a folder of its own, makes the change there, and runs every rule test but the one of
//      this page there. That takes a minute or two.
//   4. Only if every test passes are the changed files copied into this folder. The files they replace are kept in backups/ first, so Undo can put them back.
// So a change that breaks a rule never lands in the folder, not even for a moment.
//
// Keeping it to this computer. It listens on 127.0.0.1 only. Every request has to come from its own page: the page is handed a long random word when
// it loads and has to send it back with each request, and a request that names another site as where it came from is refused. Without that, any web
// page open in another tab could ask this server to change the records.
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), {spawnSync} = require('child_process');

// What a save may write, and nothing else. Every path is inside the project.
const WRITES = ['data/2026/bme.json', 'data/2026/notes.json', 'app/data.js', 'app/minors.js', 'app/notes.js', 'app/ratings.js', 'docs/class-ratings.csv', 'tests/catalog.lock.json'];
// The parts of the project the rule tests read. The copy a save is tried on holds these and nothing else, so a file somebody left lying in the folder,
// a transcript say, is never copied anywhere.
const PARTS = ['app', 'board', 'data', 'docs', 'tests', 'tools', '.github', 'package.json', 'package-lock.json', 'playwright.config.js', 'CLAUDE.md', 'README.md', 'LICENSE', '.gitignore'];
// The files of the page. A request for anything else gets "not found".
const PAGE = {'/': ['board', 'index.html', 'text/html'], '/board.css': ['board', 'board.css', 'text/css'], '/board.js': ['board', 'board.js', 'text/javascript'], '/icon.svg': ['app', 'icon.svg', 'image/svg+xml']};

const today = () => new Intl.DateTimeFormat('en-CA', {timeZone: 'America/New_York'}).format(new Date());
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), copy = o => JSON.parse(JSON.stringify(o));
const mark = f => fs.existsSync(f) ? crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex') : '';

// The parts in PARTS, without pictures and archives outside app/ and without what the browser tests leave behind. A link is not followed and not copied,
// so nothing in the copy points back at the folder.
function copyProject(root, to) {
  fs.cpSync(root, to, {recursive: true, filter: src => { const rel = path.relative(root, src); if (!rel) return true; const parts = rel.split(path.sep);
    return PARTS.includes(parts[0]) && !['node_modules', 'test-results', '__pycache__'].includes(parts[parts.length - 1]) && !(parts[0] !== 'app' && /\.(zip|png|jpe?g|pdf|mov|mp4)$/i.test(rel)) && !fs.lstatSync(src).isSymbolicLink(); }});
}

// One board page for one project folder. Returns the server once it is listening, with its address and the word its page has to send back.
function open(root, opt = {}) {
  root = path.resolve(root);
  const T = require(path.join(root, 'tools', 'data.js')), C = require(path.join(root, 'tools', 'catalog.js')), RT = require(path.join(root, 'tools', 'ratings.js'));
  const token = crypto.randomBytes(24).toString('hex'), at = f => path.join(root, ...f.split('/'));
  // How long a check on the review screen may take before it is given up on. A test passes a short one to see what is said then.
  const WAIT = opt.wait || 60000;
  const SHEET = at('docs/class-ratings.csv');

  // ---------- the ratings sheet. It is a table somebody may have saved from Excel, so its line ends and its header row are kept as they are.
  const sheet = text => { const rows = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim()).map(RT.cells), out = {by: '', when: '', head: null, rows: []};
    for (const r of rows) { const a = r[0]; if (/^rated by$/i.test(a)) out.by = r[1] || ''; else if (/^when$/i.test(a)) out.when = r[1] || ''; else if (/^class$/i.test(a)) out.head = r.slice(0, 5); else out.rows.push({code: a, name: r[1] || '', time: r[2] || '', ideas: r[3] || '', use: r[4] || ''}); }
    return out; };
  const cell = s => /[",\n\r]/.test(String(s)) ? '"' + String(s).replace(/"/g, '""') + '"' : String(s);
  // The sheet with the new numbers in it. Only a line that holds a changed cell is written again. Every other line stays as it was to the letter:
  // its line end, a mark Excel puts at the very start, blank lines, a column of comments somebody added.
  const sheetText = (text, now) => { const mark = text.startsWith('\uFEFF') ? '\uFEFF' : '', parts = text.slice(mark.length).split(/(\r\n|\n)/), by = Object.fromEntries(now.rows.map(r => [r.code, r]));
    for (let i = 0; i < parts.length; i += 2) { if (!parts[i].trim()) continue;
      const c = RT.cells(parts[i]), a = (c[0] || '').trim(), set = (j, v) => { if ((c[j] || '').trim() === v) return false; while (c.length <= j) c.push(''); c[j] = v; return true; };
      const hit = /^rated by$/i.test(a) ? set(1, now.by) : /^when$/i.test(a) ? set(1, now.when) : !/^class$/i.test(a) && by[a] ? [set(2, by[a].time), set(3, by[a].ideas), set(4, by[a].use)].some(Boolean) : false;
      if (hit) parts[i] = c.map(cell).join(','); }
    // A sheet with no row for who rated or when gets one at the top, so the page can mend it.
    const has = name => parts.some((l, i) => i % 2 === 0 && new RegExp('^' + name + '$', 'i').test((RT.cells(l)[0] || '').trim())), eol = parts[1] || '\n';
    const top = [!has('rated by') && now.by ? `Rated by,${cell(now.by)},,,` + eol : '', !has('when') && now.when ? `When,${cell(now.when)},,,` + eol : ''].join('');
    return mark + top + parts.join(''); };
  const known = code => { const P = require(path.join(root, 'app', 'plan.js')).PROGS.bme; return !!P.info(code) || P.DATA.required.some(c => c.code === code); };

  // ---------- what is in the folder now
  const disk = () => { const r = T.read(), text = fs.readFileSync(SHEET, 'utf8'); return {bme: r.bme, minors: r.minors, notes: r.notes, sheet: sheet(text), sheetWas: text}; };
  // What the records in the folder look like right now, as one short word. The page sends back the one it was given, so a page that was loaded before
  // another tab saved, or before somebody changed a record by hand, cannot put its older copy over the newer one.
  const seen = () => crypto.createHash('sha256').update(['data/2026/bme.json', 'data/2026/minors.json', 'data/2026/notes.json', 'docs/class-ratings.csv'].map(f => mark(at(f))).join(' ')).digest('hex').slice(0, 16);
  const pageOf = d => ({required: d.required, depth: d.depth, humanities: d.humanities, social: d.social});
  const rated = s => { const c = {}; for (const r of s.rows) if (r.time !== '' || r.ideas !== '' || r.use !== '') c[r.code] = {time: +r.time, ideas: +r.ideas, use: +r.use}; return {by: s.by, when: s.when, c}; };

  function state() {
    const d = disk(), P = require(path.join(root, 'app', 'plan.js')).PROGS.bme, codes = {};
    for (const [code, l] of Object.entries(P.LIST.c)) if (l && l.t) codes[code] = l.t;
    for (const [code, v] of Object.entries(d.minors.courses)) codes[code] = v[0];
    for (const c of [...d.bme.required, ...d.bme.depth]) if (c.title) codes[c.code] = c.title;
    return {bme: d.bme, notes: d.notes, ratings: {by: d.sheet.by, when: d.sheet.when, rows: d.sheet.rows}, minors: {detailed: d.minors.detailed.length, names: d.minors.names.length}, codes,
      read: {times: P.LIST.saved, grades: P.ccRead}, today: today(), canUndo: !!lastSave(), last: last(), seen: seen()};
  }

  // What the page sent, laid over what is in the folder. Only the degree, the notes and the ratings can be sent. The minors are never taken from the page.
  function candidate(body) {
    const d = disk(), c = {bme: d.bme, minors: d.minors, notes: d.notes, sheet: d.sheet, was: d, stale: !body || body.seen !== seen()};
    if (body && body.bme !== undefined) { c.bme = body.bme;
      for (const part of ['required', 'depth']) if (c.bme && Array.isArray(c.bme[part])) c.bme[part].forEach((x, i) => { const w = d.bme[part][i]; if (x && w && x.code === w.code) for (const k of ['before', 'with']) if (Array.isArray(x[k]) && same([...x[k]].sort(), [...w[k]].sort())) x[k] = w[k]; });
      // The file says what the degree adds up to, so that a slip in one class's hours is caught. No form on the page changes hours. If the server is
      // sent other hours all the same, the total follows the classes, so the review can say the new total as a line of its own beside the class.
      const L = c.bme && Array.isArray(c.bme.required) ? c.bme.required : null; if (L && L.every(x => x && Number.isInteger(x.hrs))) c.bme.hours = L.reduce((a, x) => a + x.hrs, 0); }
    if (body && body.notes !== undefined) c.notes = body.notes;
    if (body && body.ratings !== undefined) { const r = body.ratings || {}, rows = Array.isArray(r.rows) ? r.rows : [];
      const word = v => String(v ?? '').trim();
      c.sheet = {by: word(r.by), when: word(r.when), head: d.sheet.head, rows: d.sheet.rows.map(o => { const n = rows.find(x => x && x.code === o.code) || o; return {code: o.code, name: o.name, time: word(n.time), ideas: word(n.ideas), use: word(n.use)}; })}; }
    return c;
  }

  // What only this page has to watch for in the ratings. A number is 1 to 5 or nothing. Who rated and when are shown to students, so they are short,
  // on one line, and do not start with a sign a spreadsheet would read as a formula.
  const ODD = /[^\P{Z} ]|\p{C}|[<>]/u;
  const sheetSlips = s => { const bad = [];
    for (const r of s.rows) for (const [k, name] of [['time', 'Time'], ['ideas', 'Complexity'], ['use', 'Useful']]) if (!/^[1-5]?$/.test(r[k])) bad.push(`Ratings, ${r.code}: ${name} is a whole number from 1 to 5, or nothing.`);
    for (const [k, name] of [['by', 'Rated by'], ['when', 'When']]) { const v = s[k];
      if (ODD.test(v)) bad.push(`Ratings: "${name}" has a line break, a < or a >, or a character that cannot be seen in it. Type it again by hand, on one line.`);
      else if (v.length > 60) bad.push(`Ratings: "${name}" is ${v.length} letters long. Keep it to 60.`);
      else if (/^[=+\-@]/.test(v)) bad.push(`Ratings: "${name}" starts with ${v[0]}, which a spreadsheet reads as a formula. Start it with a letter or a number.`); }
    return bad; };
  // A link to an official page: https, on gatech.edu, nothing odd in it. The facts of this degree are Georgia Tech's to state.
  const official = s => { try { const u = new URL(s); return u.protocol === 'https:' && /(^|\.)gatech\.edu$/.test(u.hostname) && !u.username && !u.password && !u.port && !/\s/.test(s); } catch (e) { return false; } };
  // The fields of a class and of a note that a form on the page can change. Anything else that differs was not typed by a person on the page.
  const CLASS = ['title', 'hrs', 'std', 'before', 'with', 'note', 'source', 'checked'], NOTE = ['d', 'g', 'h', 'k'];
  const strays = (was, now, ok) => [...new Set([...Object.keys(was || {}), ...Object.keys(now || {})])].filter(k => !ok.includes(k) && !same((was || {})[k], (now || {})[k]));

  // A file the page writes, or the backups folder, that is a link to somewhere else. Writing to it would change a file outside the project.
  const linked = () => [...WRITES, 'backups', 'app', 'data', 'data/2026', 'docs', 'tests'].filter(f => { try { return fs.lstatSync(at(f)).isSymbolicLink(); } catch (e) { return false; } });
  // What a test printed when it failed, without the lines only a coder can use: where in the code it was, and the code itself.
  const plain = r => { const noise = l => /^(at |node:|throw |\^|Node\.js v|generatedMessage|code: '|actual: |expected: |operator: |diff: |\+ actual|ok\b)/.test(l) || /^[\s\d,\[\]{}+\-'"]*$/.test(l) || /^[+-]\s/.test(l);
    // A test says what is wrong on its error line. What it printed on the way there is progress, and is used only when there is nothing else.
    const lines = t => t.split('\n').map(l => l.trim().replace(/^(AssertionError \[ERR_ASSERTION\]|Error): /, '')).filter(l => l && !noise(l));
    // A test that stops on an error of its own (it reached for something that is not there, say) has not checked the change at all. Node prints where
    // it stopped and the line of code first. Until December 29, 2026 that line of code is what the person read.
    const crash = (r.stderr || '').split('\n').map(l => l.trim()).find(l => /^(TypeError|ReferenceError|RangeError|SyntaxError)\b/.test(l));
    if (crash) return [`The test stopped on an error of its own before it could check the change (${crash}). It takes someone who codes to see why.`];
    const said = lines(r.stderr || ''); if (said[0] && said[0].startsWith('The expression evaluated to a falsy value')) return ['It did not say why. Someone who codes can run it to see.'];
    return (said.length ? said : lines(r.stdout || '').slice(-4)).slice(0, 6); };

  // What the old plans test said went wrong, without the name of each made up plan: "BMED 3310 went from 3 hours to 4". Each thing once, four at most.
  const why = text => { const all = [...new Set(text.split('\n').filter(l => /^FAIL /.test(l)).map(l => l.replace(/^FAIL [^:]*:\s*/, '')).filter(Boolean).map(s => s[0].toUpperCase() + s.slice(1)))], total = all.find(s => s.startsWith('Total hours'));
    // Every plan has its own total, so the totals are said once, by the first one.
    return all.filter(s => !s.startsWith('Total hours') || s === total).slice(0, 4); };

  // Every check that takes no time, and the change said back in plain words. Nothing is written anywhere but a folder of its own that is thrown away.
  function look(c) {
    const out = {problems: [], changes: [], needs: [], plans: null, hours: null};
    for (const f of linked()) out.problems.push(`${f} is a link to somewhere else. This page only writes real files inside the project, so it cannot check or save while that is so.`);
    if (out.problems.length) return out;
    if (c.stale) { out.problems.push('The records in the folder have changed since this page was loaded, in another tab or by hand. Load the page again, then make your change again.'); return out; }
    // A class cannot be added, taken out or given a new code here yet. Saved plans hold the codes, and a new class sets off checks this page cannot settle.
    for (const part of ['required', 'depth']) { const a = c.was.bme[part].map(x => x.code), b = Array.isArray(c.bme && c.bme[part]) ? c.bme[part].map(x => x && x.code) : null;
      if (!b || !same(a, b)) out.problems.push(`This page cannot add a class, take one out or change its code yet. The classes under "${part}" have to stay the ones that are there, in the same order.`); }
    if (!same(Object.keys(c.was.notes.classes), Object.keys((c.notes && c.notes.classes) || {}))) out.problems.push('This page cannot add or take out a class in the notes yet.');
    if (c.bme && !(same(c.bme.humanities, c.was.bme.humanities) && same(c.bme.social, c.was.bme.social))) out.problems.push('This page cannot change the humanities list or the social science list yet.');
    if (c.bme && !same(c.bme.about, c.was.bme.about)) out.problems.push('This page cannot change the lines at the top of the degree file.');
    if (c.notes && !same(c.notes.about, c.was.notes.about)) out.problems.push('This page cannot change the lines at the top of the notes file.');
    if (out.problems.length) return out;
    // Only what a form on the page can change. The group a class is drawn with, for one, is not on any form.
    for (const part of ['required', 'depth']) c.was.bme[part].forEach((w, i) => { for (const k of strays(w, c.bme[part][i], ['code', ...CLASS])) out.problems.push(`This page cannot change "${k}" of ${w.code}.`); });
    for (const [code, w] of Object.entries(c.was.notes.classes)) for (const k of strays(w, c.notes.classes[code], NOTE)) out.problems.push(`This page cannot change "${k}" in the note for ${code}.`);
    // An elective spot's hours are how much of the degree the spot stands for, and the class a student puts in it shows the spot's hours
    // (every() in app/plan.js). So a spot given 4 hours would show 4 for a 3 hour class. That is not a class's hours to correct in a form.
    c.was.bme.required.forEach((w, i) => { if (!w.title && c.bme.required[i].hrs !== w.hrs) out.problems.push(`${w.code} is an elective spot, and the class a student puts in it shows the spot's hours. This page cannot change the hours of a spot. That takes someone who codes.`); });
    if (out.problems.length) return out;
    // The records tool names a list the way the file does. The form has its own names for the two lists of a class, so its words are used here.
    out.problems.push(...T.problems(c.bme, c.minors, c.notes, T.listed).map(x => x.replace('in "before",', 'under "Has to be finished first",').replace('in "with",', 'under "First, or in the same semester",').replace('under "before" or under "with"', 'under "Has to be finished first" or under "First, or in the same semester"')));
    // A slip in the ratings that this change did not make is already in the folder. It still stops a save, since the tests would stop it later, and it is called what it is.
    const mine = !same(c.sheet, c.was.sheet), ours = x => mine ? x : 'Already in the folder, and nothing can be saved until it is mended under Ratings. ' + x;
    if (!c.was.sheet.head) out.problems.push('Ratings: docs/class-ratings.csv has no row that starts with Class, so it cannot be read. Save it from the spreadsheet as a CSV file with commas.');
    out.problems.push(...sheetSlips(c.sheet).map(ours));
    let rate = null; try { rate = RT.read(sheetText(c.was.sheetWas, c.sheet), known); } catch (e) { out.problems.push(...e.message.split('\n').slice(1).map(s => s.trim()).filter(Boolean).map(s => ours('Ratings, ' + s))); }
    if (out.problems.length) return out;
    const now = pageOf(c.bme), was = pageOf(c.was.bme);
    out.problems.push(...C.mistakes(now));
    out.hours = c.bme.required.reduce((a, x) => a + x.hrs, 0);
    // The change, in the order a person would read it: facts of the degree, then wording, then the board's own notes and ratings.
    const by = code => [...c.bme.required, ...c.bme.depth].find(x => x.code === code) || {}, facts = C.touched(was, now);
    // A line about the whole degree ("The degree adds up to 129 hours") comes after the class that caused it.
    const said = C.differences(C.record(was), C.record(now)).map(text => { const code = facts.find(k => text.startsWith(k + ' ')) || ''; return {kind: 'fact', code, text, source: by(code).source || '', checked: by(code).checked || ''}; });
    out.changes.push(...said.filter(x => x.code), ...said.filter(x => !x.code));
    // The name of a class and the note under it are read by students as fact, so they carry where they were read too.
    const words = C.wording(was, now), cited = [...new Set([...facts, ...words.map(x => x.code)])];
    for (const x of words) out.changes.push({kind: 'words', ...x, source: by(x.code).source || '', checked: by(x.code).checked || ''});
    for (const x of C.noteChanges(c.was.notes.classes, c.notes.classes)) out.changes.push({kind: 'note', ...x});
    for (const x of C.ratingChanges(rated(c.was.sheet), rate)) out.changes.push({kind: 'rating', ...x});
    // Anything changed on a class of the degree needs the official page it was read on, and the day. An opinion (a note from the guide, a rating) does not.
    const old = code => [...c.was.bme.required, ...c.was.bme.depth].find(x => x.code === code) || {}, day = today();
    for (const r of [...c.bme.required, ...c.bme.depth]) { const w = old(r.code), fact = cited.includes(r.code), moved = r.source !== w.source || r.checked !== w.checked;
      if (!fact && !moved) continue;
      if (fact && !r.source) out.needs.push(`${r.code}: give the link to the official page you read this on. It starts with https://.`);
      else if (r.source && !official(r.source)) out.problems.push(`${r.code}: the link has to be to a page on gatech.edu, and start with https://.`);
      else if (r.source && !r.checked) out.needs.push(`${r.code}: say the day you read it.`);
      else if (!r.source && r.checked) out.problems.push(`${r.code}: there is a day it was read and no link.`);
      else if (r.checked > day) out.problems.push(`${r.code}: the day it was read, ${r.checked}, is after today.`);
      // The link and the day of an earlier change do not stand for this one. Read today, the day is today's and this is quiet.
      else if (fact && !moved && r.checked < day) out.needs.push(`${r.code}: the link and the day are from an earlier change, read on ${r.checked}. Read the page again and set the day.`);
      // A link put on a class with no fact changed is said back as a change of its own, so nothing rides along unseen.
      if (!fact && moved) out.changes.push({kind: 'source', code: r.code, text: r.source ? `${r.code}: where it was read is now ${r.source}, on ${r.checked || 'no day'}.` : `${r.code} no longer says where it was read.`}); }
    // Every old saved plan has to open the way it did. The page's files are written into a copy of app/ and the old plans test is pointed at the copy.
    if (!out.problems.length && out.changes.length) {
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bme-board-look-'));
      try { fs.cpSync(at('app'), path.join(tmp, 'app'), {recursive: true, dereference: true});
        fs.writeFileSync(path.join(tmp, 'app', 'data.js'), T.bmeJs(c.bme)); fs.writeFileSync(path.join(tmp, 'app', 'notes.js'), T.notesJs(c.notes)); fs.writeFileSync(path.join(tmp, 'app', 'ratings.js'), RT.write(rate));
        const r = spawnSync(process.execPath, [at('tests/test-old-plans.js')], {cwd: root, encoding: 'utf8', env: {...process.env, APP: path.join(tmp, 'app'), BOARD_INNER: '1'}, timeout: WAIT});
        // A plan a student saved holds each class with its hours. A change that makes one open differently is not this page's to decide. That is
        // how a change of hours is stopped: the page shows hours and has no box for them, and if the server is asked anyway the old plans test says no.
        // The owner, December 29, 2026: a corrected hour should "only be accounted for in new plans and new semesters". The planner cannot do that yet.
        // A check that was cut off, or ran out of time, has not said yes. It is not counted as a yes, and it is not blamed on the change either.
        const cutOff = x => x.status === null, again = what => ({ok: false, text: `The check of ${what} did not finish. Press Back, then Review again. If it happens again, it takes someone who codes.`, lines: []});
        out.plans = r.status === 0 ? {ok: true, text: 'Every old saved plan still opens the way it did'} : cutOff(r) ? again('the old saved plans') : {ok: false, text: 'Plans that students already saved would open differently. What happens to those plans has to be decided by someone who codes, so this page cannot save this change yet.', lines: why((r.stdout || '') + '\n' + (r.stderr || ''))};
        // The rules the site needs from any catalog: BME's own plan and the plan Optimize makes have nothing wrong with them (tests/test-live.js).
        const l = spawnSync(process.execPath, [at('tests/test-live.js')], {cwd: root, encoding: 'utf8', env: {...process.env, APP: path.join(tmp, 'app'), BOARD_INNER: '1'}, timeout: WAIT});
        out.live = l.status === 0 ? {ok: true, text: 'The plan a new student opens with, and the one Optimize makes, have nothing the site would mark'} : cutOff(l) ? again('the plan a new student opens with') : {ok: false, text: 'The site is not ready for this change. The record may be right, and it still takes someone who codes.', lines: (l.stderr || '').split('\n').map(x => x.trim()).filter(x => /^(In the plan|Optimize)/.test(x)).slice(0, 4)};
      } finally { try { fs.rmSync(tmp, {recursive: true, force: true}); } catch (e) {} }
    }
    return out;
  }

  // The last save that has not been undone, if there is one.
  function lastSave() { const dir = at('backups'); if (!fs.existsSync(dir)) return null;
    const L = fs.readdirSync(dir).filter(n => /^board-\d{8}-\d{6}(-\d+)?$/.test(n) && fs.existsSync(path.join(dir, n, 'saved.json'))).sort(); return L.length ? path.join(dir, L[L.length - 1]) : null; }
  // What the last save was, for the screen that asks before putting it back.
  const last = () => { const keep = lastSave(); if (!keep) return null; try { const i = JSON.parse(fs.readFileSync(path.join(keep, 'saved.json'), 'utf8')); return {when: String(i.when || ''), changes: Array.isArray(i.changes) ? i.changes.map(String) : []}; } catch (e) { return {when: '', changes: []}; } };

  // The tests a save runs on the copy: every rule test but the one of this page itself. That one tries the page on a copy of its own, which a change
  // to a record cannot break, and run from in here it would start a save that starts a save.
  const inner = dir => (opt.tests || fs.readdirSync(dir).filter(f => /^test-.*\.js$/.test(f) && f !== 'test-board.js')).sort();

  // Try the change on a copy of the whole project, run the tests there, and only then write into the folder.
  function save(c) {
    const seen = look(c);
    if (seen.problems.length || seen.needs.length || (seen.plans && !seen.plans.ok) || (seen.live && !seen.live.ok)) return {ok: false, ...seen};
    if (!seen.changes.length) return {ok: true, nothing: true, ...seen};
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bme-board-save-')), run = (args, cwd) => spawnSync(process.execPath, args, {cwd, encoding: 'utf8', env: {...process.env, BOARD_INNER: '1'}, timeout: 240000});
    // Ctrl and C in Terminal, or closing its window, stops the test that is running. The save stops with it, and the copy is cleared away on the way out.
    const cut = r => ['SIGINT', 'SIGTERM', 'SIGHUP'].includes(r.signal);
    try {
      copyProject(root, tmp);
      const t = f => path.join(tmp, ...f.split('/'));
      // Only a record that was changed is written again, so a file nobody touched keeps every byte it had.
      if (!same(c.bme, c.was.bme)) fs.writeFileSync(t('data/2026/bme.json'), T.text(c.bme));
      if (!same(c.notes, c.was.notes)) fs.writeFileSync(t('data/2026/notes.json'), T.text(c.notes));
      fs.writeFileSync(t('docs/class-ratings.csv'), sheetText(c.was.sheetWas, c.sheet));
      const steps = [[['tools/data.js'], 'npm run data'], [['tools/ratings.js'], 'npm run ratings']];
      // The person has just read the list of changed facts on the review screen. Recording the new copy is what saying yes to that list means.
      if (seen.changes.some(x => x.kind === 'fact')) steps.push([['tests/test-catalog.js', '--accept'], 'recording the changed facts']);
      for (const [args, name] of steps) { const r = run(args, tmp); if (r.status !== 0) return {ok: false, ...seen, stopped: cut(r), failed: [{name, lines: plain(r)}]}; }
      const tests = inner(t('tests')), failed = [];
      for (const f of tests) { const r = run([path.join('tests', f)], tmp); if (cut(r)) return {ok: false, ...seen, stopped: true, failed: [], ran: tests.length}; if (r.status !== 0) failed.push({name: f, lines: plain(r)}); }
      if (failed.length) return {ok: false, ...seen, failed, ran: tests.length};
      // Everything passed on the copy. Keep what is about to be replaced, then bring the changed files over.
      const changed = WRITES.filter(f => fs.existsSync(t(f)) && (!fs.existsSync(at(f)) || fs.readFileSync(t(f), 'utf8') !== fs.readFileSync(at(f), 'utf8')));
      const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15); let keep = path.join(root, 'backups', 'board-' + stamp);
      // Two saves in one second would share a folder, and the second would write over what the first kept.
      for (let n = 2; fs.existsSync(keep); n++) keep = path.join(root, 'backups', `board-${stamp}-${n}`);
      for (const f of changed) { const k = path.join(keep, ...f.split('/')); fs.mkdirSync(path.dirname(k), {recursive: true}); if (fs.existsSync(at(f))) fs.copyFileSync(at(f), k); }
      // The note about the save goes down before the first file is replaced. So if the computer stops half way through the next line, Undo still
      // knows what was being done and can put back the files that did change. The note holds what each file looked like before and what it looks like
      // after, so Undo can also tell whether somebody has changed one since.
      const prints = from => Object.fromEntries(changed.map(f => [f, mark(from(f))]));
      fs.writeFileSync(path.join(keep, 'saved.json'), JSON.stringify({when: new Date().toISOString(), files: changed, before: prints(at), after: prints(t), changes: seen.changes.map(x => x.text)}, null, 2) + '\n');
      for (const f of changed) fs.copyFileSync(t(f), at(f));
      return {ok: true, ...seen, written: changed, ran: tests.length};
    // If the copy cannot be cleared away, that is not a reason to tell the person the save failed when it did not.
    } finally { try { fs.rmSync(tmp, {recursive: true, force: true}); } catch (e) {} }
  }

  // Put back the files the last save replaced. If one of them has been changed since, by hand or by a tool, putting the old one back would lose that
  // change without a word, so nothing is put back and the file is named.
  function undo() {
    const keep = lastSave(); if (!keep) return {ok: false, why: 'There is no save to undo.'};
    let info = null; try { info = JSON.parse(fs.readFileSync(path.join(keep, 'saved.json'), 'utf8')); } catch (e) {}
    if (!info || !Array.isArray(info.files)) return {ok: false, why: `Nothing was put back. The note about the last save, backups/${path.basename(keep)}/saved.json, cannot be read. The files that save replaced are in that folder.`};
    const files = info.files.filter(f => WRITES.includes(f));
    // A file is fine to put back when it is what the save left, or still what it was before (the save was cut off before it got that far).
    const moved = files.filter(f => info.after && ![info.after[f], (info.before || {})[f]].includes(mark(at(f))));
    if (moved.length) return {ok: false, why: `Nothing was put back. ${moved.join(' and ')} ${moved.length === 1 ? 'has' : 'have'} been changed since that save, and Undo would lose that change.`};
    const gone = files.filter(f => !fs.existsSync(path.join(keep, ...f.split('/'))) && (info.before || {})[f] !== '');
    if (gone.length) return {ok: false, why: `Nothing was put back. The copy of ${gone.join(' and ')} that the save kept in backups/${path.basename(keep)} is missing.`};
    if (linked().length) return {ok: false, why: `Nothing was put back. ${linked().join(' and ')} is a link to somewhere else, and this page only writes real files inside the project.`};
    for (const f of files) { const k = path.join(keep, ...f.split('/')); if (fs.existsSync(k)) fs.copyFileSync(k, at(f)); }
    fs.renameSync(path.join(keep, 'saved.json'), path.join(keep, 'undone.json'));
    return {ok: true, restored: files, changes: Array.isArray(info.changes) ? info.changes.map(String) : []};
  }

  // ---------- the server
  // Nothing below waits on anything, so one request is finished before the next one is looked at. Two saves cannot run into each other.
  const HEAD = {'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY',
    'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"};
  const send = (res, code, type, body) => { res.writeHead(code, {...HEAD, 'Content-Type': type + '; charset=utf-8'}); res.end(body); };
  const json = (res, code, o) => send(res, code, 'application/json', JSON.stringify(o));
  const server = http.createServer((req, res) => {
    const port = server.address().port, mine = [`127.0.0.1:${port}`, `localhost:${port}`], url = (req.url || '/').split('?')[0];
    // A request that does not name this server as the one it is talking to did not come from this computer's own address bar.
    if (!mine.includes(req.headers.host)) return send(res, 403, 'text/plain', 'This page only answers on this computer.');
    if (req.method === 'GET' && PAGE[url]) { const [dir, file, type] = PAGE[url]; let body = fs.readFileSync(path.join(root, dir, file), 'utf8'); if (url === '/') body = body.replace('{{token}}', token); return send(res, 200, type, body); }
    if (req.method === 'GET' && /^\/vendor\/[\w.-]+\.woff2$/.test(url)) { const f = path.join(root, 'app', 'vendor', path.basename(url)); if (!fs.existsSync(f)) return send(res, 404, 'text/plain', 'Not found'); res.writeHead(200, {...HEAD, 'Content-Type': 'font/woff2'}); return res.end(fs.readFileSync(f)); }
    if (!url.startsWith('/api/')) return send(res, 404, 'text/plain', 'Not found');
    // From here on only the page itself is answered: it sends back the word it was handed, and a browser says which site a request came from.
    if (req.headers['x-board'] !== token) return json(res, 403, {error: 'This request did not come from the board page. Load the page again.'});
    if (req.headers.origin && !mine.map(h => 'http://' + h).includes(req.headers.origin)) return json(res, 403, {error: 'This request came from another site.'});
    if (req.method === 'GET' && url === '/api/state') { try { return json(res, 200, state()); } catch (e) { return json(res, 500, {error: e.code === 'ENOENT' && e.path ? `${path.relative(root, e.path).split(path.sep).join('/')} is missing from the folder.` : e.message}); } }
    if (req.method !== 'POST' || !/^application\/json\b/.test(req.headers['content-type'] || '')) return json(res, 405, {error: 'Not allowed.'});
    let size = 0; const parts = [];
    req.on('data', d => { size += d.length; if (size > 3e6) { req.destroy(); return; } parts.push(d); });
    req.on('end', () => {
      let body; try { body = JSON.parse(Buffer.concat(parts).toString('utf8') || '{}'); } catch (e) { return json(res, 400, {error: 'The page sent something that could not be read.'}); }
      try {
        if (url === '/api/check') return json(res, 200, look(candidate(body)));
        if (url === '/api/save') return json(res, 200, save(candidate(body)));
        if (url === '/api/undo') return json(res, 200, undo());
        return json(res, 404, {error: 'Not found'});
      } catch (e) { return json(res, 500, {error: e.message}); }
    });
  });
  return new Promise((done, fail) => { server.on('error', fail); server.listen(opt.port ?? 8001, '127.0.0.1', () => done({server, token, port: server.address().port, url: `http://localhost:${server.address().port}`, close: () => new Promise(r => server.close(r)), look: b => look(candidate(b)), save: b => save(candidate(b)), undo, state, seen, tests: () => inner(at('tests'))})); });
}

if (require.main === module) {
  const arg = n => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : undefined; };
  open(arg('--root') || path.join(__dirname, '..'), {port: +(arg('--port') || 8001)}).then(b => {
    // Ctrl and C while a save is running stops the test it is on. The save sees that, clears its copy away, and only then does the program end.
    for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => process.exit(0));
    console.log(`The board page is at ${b.url}`); console.log('It only answers this computer, and it saves into this folder. Nothing goes online from here.'); console.log('Press Ctrl and C to stop it.');
  }).catch(e => { console.error(e.code === 'EADDRINUSE' ? 'Something is already using that address. Is the board page already running in another window?' : e.message); process.exit(1); });
}
module.exports = {open, copyProject, WRITES, PARTS};
