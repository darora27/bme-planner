// The classes, the minors and the notes about a class that the page loads are exactly what the records in data/2026/ say.
// Run with   node tests/test-data.js
//
// Why this exists. Until December 28, 2026 a class was changed by typing into app/data.js, a code file. Now the facts are plain records in
// data/2026/, and `npm run data` (tools/data.js) writes app/data.js, app/minors.js and app/notes.js from them. Two things could go wrong without
// anyone seeing: somebody changes a record and forgets to run the command, so the page keeps the old fact, or somebody types a change into app/ and
// the next run wipes it out. Either way the two copies disagree, and this test fails until they agree again.
//
// It also holds the tool to its word. A checker that had not seen the tool tried 147 bad edits on a copy that day, and 79 got through. The slips in
// part 4 are the ones from that list that could reach a student, and each has to be caught in plain words that name the class or the minor.
//
// Part 9 keeps a recorded list of every minor a saved plan could hold, in tests/minors.lock.json. A minor on that list can never leave the records.
// When a minor is new, run   node tests/test-data.js --accept   to put it on the list.
//
// What the degree's facts add up to (hours, what comes first, no circles, the official plan passing its own rules, every change against the
// recorded copy) is tests/test-catalog.js.
const fs = require('fs'), os = require('os'), path = require('path'), A = require('assert');
const T = require('../tools/data.js'), ROOT = path.join(__dirname, '..'), rel = f => path.relative(ROOT, f), APP = f => path.join(ROOT, 'app', f);
const stop = lines => { console.error(lines.join('\n')); process.exit(1); };

// 1. The records are whole.
let b; try { b = T.build(); } catch (e) { stop([e.message]); }

// 2. The files the page loads say what the records say, to the letter.
for (const k of ['bme', 'minors', 'notes']) {
  const have = fs.existsSync(T.OUT[k]) ? fs.readFileSync(T.OUT[k], 'utf8') : '';
  if (have !== b[k]) stop([`${rel(T.OUT[k])} is not what ${rel(T.FILES[k])} says.`, 'If you changed a record, run', '  npm run data', `If you changed ${rel(T.OUT[k])} by hand, put the change in ${rel(T.FILES[k])} instead, then run it.`]);
}

// 3. And they say it for real. Part 2 takes the tool's word for what a file should hold, so a tool that dropped a field would pass it.
// Here the records are read straight off the disk and held against what the page loads, without any of the tool's own writing.
const disk = k => JSON.parse(fs.readFileSync(T.FILES[k], 'utf8').replace(/^\uFEFF/, '')), strip = r => Object.fromEntries(Object.entries(r).filter(([k]) => k !== 'source' && k !== 'checked'));
const R = {bme: disk('bme'), minors: disk('minors'), notes: disk('notes')}, D = require('../app/data.js'), M = require('../app/minors.js'), N = require('../app/notes.js');
A.deepStrictEqual(Object.keys(D), ['required', 'depth', 'humanities', 'social']);
A.deepStrictEqual(Object.keys(M), ['rules', 'detailed', 'names', 'off', 'courses']);
A.deepStrictEqual(D.required, R.bme.required.map(strip), 'app/data.js does not hold the required classes of the record');
A.deepStrictEqual(D.depth, R.bme.depth.map(strip), 'app/data.js does not hold the depth electives of the record');
A.deepStrictEqual([D.humanities, D.social], [R.bme.humanities, R.bme.social], 'app/data.js does not hold the two lists of the record');
A.deepStrictEqual([M.rules, M.names, M.off, M.courses], [R.minors.rules, R.minors.names, R.minors.off, R.minors.courses], 'app/minors.js does not hold what the record holds');
A.deepStrictEqual(M.detailed, R.minors.detailed.map(strip), 'app/minors.js does not hold the minors of the record');
A.deepStrictEqual(N, Object.fromEntries(Object.entries(R.notes.classes).map(([c, k]) => [c, strip(k)])), 'app/notes.js does not hold the notes of the record');
for (const c of D.required) A.deepStrictEqual(Object.keys(c), T.REQ, c.code);
for (const c of D.depth) A.deepStrictEqual(Object.keys(c), T.DEP, c.code);
// The sentences under "about" are at the top of each file as notes.
for (const [k, f] of [['bme', 'data.js'], ['minors', 'minors.js'], ['notes', 'notes.js']]) { const s = fs.readFileSync(APP(f), 'utf8'); for (const line of Object.values(R[k].about || {}).flat()) A.ok(s.includes('// ' + line + '\n'), `${f} lost a sentence from "about": ${line.slice(0, 50)}`); }
// The page reads the notes through app/guide.js, and it has to be handed the very same thing.
A.strictEqual(require('../app/guide.js').LIKE, N, 'guide.js should read the notes from app/notes.js');
A.ok(/<script src="notes\.js"><\/script><script src="guide\.js">/.test(fs.readFileSync(APP('index.html'), 'utf8')), 'index.html should load notes.js just before guide.js');

// 4. The test has to be able to see the mistakes it guards against. Each one is made in a copy of the records, never in the files.
// No class is named here by hand. The first real class, depth elective, elective spot, minor and note of the records stand in, so a true change to the records cannot fail this part.
const copy = () => JSON.parse(JSON.stringify(b.records)), check = r => T.problems(r.bme, r.minors, r.notes, T.listed);
// The sentences at the top of a file, made if the file has none: "about" may be left out of a record.
const top = f => ((f.about = f.about || {})[''] = f.about[''] || []);
A.deepStrictEqual(check(copy()), [], 'the records as they stand have no problems');
const pick = r => ({cls: r.bme.required.find(c => c.title), spot: r.bme.required.find(c => !c.title), dep: r.bme.depth[0], min: r.minors.detailed.find(d => d.path && d.path.length), crs: Object.keys(r.minors.courses)[0], note: Object.keys(r.notes.classes).find(c => r.notes.classes[c].d)});
// The slips about a note need a class with a note. The board can take every note out on its page, and this test has to go on working then, so a
// made up note is written into the copy a slip is tried on. Until December 29, 2026 that stopped the save with a line of code for a reason.
const noted = r => { const x = pick(r); if (!x.note) { x.note = Object.keys(r.notes.classes)[0]; Object.assign(r.notes.classes[x.note], {g: '2026-2027', d: ['A made up bullet about the homework', 'A second made up bullet about the exams']}); A.deepStrictEqual(check(r), [], 'the made up note should be a good one'); } return x; };
const slip = (what, make, ...parts) => { const r = copy(), x = noted(r), want = (make(r, x) || []).concat(parts), bad = check(r);
  A.ok(bad.length, `not caught: ${what}`); A.ok(bad.some(s => want.every(p => s.includes(p))), `${what}: expected one sentence with ${want.map(p => JSON.stringify(p)).join(' and ')}, got:\n  ${bad.slice(0, 6).join('\n  ')}`); return bad; };
const HRS = b.records.bme.hours;
// ---- a class of the degree
slip('a field with the wrong name', (r, x) => { x.cls.hours = x.cls.hrs; return [x.cls.code]; }, '"hours"');
slip('a field left out', (r, x) => { delete x.cls.before; return [x.cls.code]; }, '"before"');
slip('hours that no longer add up to the degree', (r, x) => { x.cls.hrs += 1; }, `${HRS + 1} hours`, `${HRS}`);
slip('hours typed as words', (r, x) => { x.cls.hrs = '3'; return [x.cls.code]; }, 'whole number');
slip('no hours at all', (r, x) => { x.cls.hrs = 0; return [x.cls.code]; }, 'above zero');
slip('a semester that is not 1 to 8', (r, x) => { x.cls.std = 9; return [x.cls.code]; }, '1 to 8');
slip('a group the page has no color for', (r, x) => { x.cls.fam = 'bio'; return [x.cls.code]; }, '"bio"');
slip('a class pasted in twice', (r, x) => { r.bme.required.push(JSON.parse(JSON.stringify(x.cls))); return [x.cls.code]; }, 'twice');
slip('a class that needs itself', (r, x) => { x.cls.before.push(x.cls.code); return [x.cls.code]; }, 'cannot need itself');
slip('the title of a class wiped out, which would turn it into an elective spot', (r, x) => { x.cls.title = ''; return [x.cls.code]; }, 'no title');
slip('a title that is one space', (r, x) => { x.cls.title = ' '; return [x.cls.code]; }, 'no title');
slip('an elective spot given a title', (r, x) => { x.spot.title = 'Any class'; return [x.spot.code]; }, 'stays empty');
// ---- the slip that reached students in the checker's hands: a class code with something after it that nobody can see
slip('a space after the code of a class that has to come first', (r, x) => { x.dep.before.push(x.cls.code + ' '); return [x.dep.code]; }, 'space at the start or the end');
slip('a space copied off a web page inside a code', (r, x) => { x.dep.before.push(x.cls.code.replace(' ', '\u00a0')); return [x.dep.code]; }, 'looks like a space');
slip('a code in small letters', (r, x) => { x.cls.with.push(x.dep.code.toLowerCase()); return [x.cls.code]; }, 'not written like a class code');
slip('a depth elective that needs a class nobody has heard of', (r, x) => { x.dep.before.push('BMED 9999'); return [x.dep.code]; }, 'BMED 9999', 'no class by that code');
slip('a list entry that is not a class code', r => { r.bme.social.push('HTS2080'); }, 'social', 'HTS2080');
slip('a list entry that is there twice', r => { r.bme.humanities.push(r.bme.humanities[0] || 'HTS 2080', r.bme.humanities[0] || 'HTS 2080'); return [r.bme.humanities[0]]; }, 'humanities', 'twice');
slip('a list with nothing in it', r => { r.bme.depth = []; }, '"depth" is empty');
slip('a mark nobody can see after a code, shown so that it can be seen', (r, x) => { x.dep.before.push(x.cls.code + '\u200e'); return [x.dep.code]; }, '\\u200e');
slip('a date that is not a date', (r, x) => { x.cls.checked = 'December 28'; return [x.cls.code]; }, '2026-12-28');
slip('a day that does not exist', (r, x) => { x.cls.checked = '2026-13-45'; return [x.cls.code]; }, 'real day');
// ---- found when the board's page was checked on December 28, 2026: these went through the tool and into the file the page loads
slip('markup in the name of a class', (r, x) => { x.cls.title = 'Intro <b>to</b> Design'; return [x.cls.code]; }, 'a < or a >');
slip('a long dash in the name of a class', (r, x) => { x.cls.title += ' \u2014 Honors'; return [x.cls.code]; }, 'long dash');
slip('a name that runs on for a page', (r, x) => { x.cls.title = 'Design '.repeat(40).trim(); return [x.cls.code]; }, 'Keep it to 80');
slip('a note on a class that runs on', (r, x) => { x.cls.note = 'Take only one. '.repeat(20).trim(); return [x.cls.code]; }, 'Keep it to 160');
slip('a class named twice in what has to come first', (r, x) => { const c = r.bme.required.find(k => k.before.length); c.before.push(c.before[0]); return [c.code, c.before[0]]; }, 'twice');
slip('a class under both "before" and "with"', (r, x) => { const c = r.bme.required.find(k => k.before.length); c.with.push(c.before[0]); return [c.code, c.before[0]]; }, 'once');
// ---- the shape of a file
slip('a line break inside a sentence under "about", which used to write a file the page could not load', r => { top(r.bme).push('Checked\nby nobody'); }, 'bme.json', 'line break');
slip('sentences under "about" filed where nothing would print them', r => { top(r.bme); r.bme.about.depth = ['A sentence about the depth electives']; }, '"depth"', 'would not be printed');
{ const bad = slip('a part with its name misspelled', r => { r.bme.requried = r.bme.required; delete r.bme.required; }, '"requried"'); A.ok(bad.length <= 3, 'one misspelled part should not set off a page of other complaints:\n  ' + bad.join('\n  ')); }
slip('a file that holds nothing', r => { r.minors = null; }, 'minors.json', 'not a record');
// ---- a minor
slip('a ready set typed as one piece of text', (r, x) => { x.min.path = x.min.path.join(', '); return [x.min.name]; }, '"path"', 'list of class codes');
slip('a minor that names a class nobody has listed, in its ready set', (r, x) => { x.min.path.push('BMED 9999'); return [x.min.name]; }, 'BMED 9999');
slip('and as a choice', (r, x) => { x.min.groups[0].opts.push('BIOS 9999'); return [x.min.name]; }, 'BIOS 9999');
slip('"off" typed in quotes, which would count as on', (r, x) => { x.min.off = 'false'; return [x.min.name]; }, '"off"', 'true or false');
slip('a number typed as a word', (r, x) => { x.min.upper = 'twelve'; return [x.min.name]; }, '"upper"', 'whole number');
slip('a group with nothing to choose from', (r, x) => { x.min.groups[0].opts = []; return [x.min.name]; }, 'no classes to choose from');
slip('groups that add up to less than the minor', (r, x) => { x.min.hrs += 3; return [x.min.name]; }, 'add up to', 'never be finished');
slip('"checked" on a group, where nothing would take it back out of the page\'s file', (r, x) => { x.min.groups[0].checked = '2026-12-28'; return [x.min.name]; }, '"checked"');
slip('two minors with one key', r => { r.minors.detailed[1].key = r.minors.detailed[0].key; return [`"${r.minors.detailed[0].key}"`]; });
slip('a minor with no link', (r, x) => { delete x.min.url; return [x.min.name]; }, 'https://');
slip('a link with a space at its end', (r, x) => { x.min.url += ' '; return [x.min.name]; }, 'space');
slip('a name on the list twice', r => { r.minors.names.push(r.minors.names[0]); return [r.minors.names[0]]; }, 'twice');
slip('a class of a minor with no hours', (r, x) => { r.minors.courses[x.crs] = [r.minors.courses[x.crs][0]]; return [x.crs]; }, 'hours');
slip('a class of a minor whose code has small letters', r => { r.minors.courses['bios 4999'] = ['Made up', 3]; }, 'bios 4999', 'not written like a class code');
// The second thing the checker got through: a well shaped code with two digits swapped, in what a class of a minor needs first. The site then told the student it was missing.
slip('a class of a minor that needs a class nobody has heard of', r => { const c = Object.keys(r.minors.courses).find(k => (r.minors.courses[k][2] || []).length); r.minors.courses[c][2] = ['ZZZZ 9999']; return [c]; }, 'ZZZZ 9999', 'no class by that code');
slip('a class under "unlisted" that the planner does list', (r, x) => { r.minors.unlisted = [...(r.minors.unlisted || []), x.cls.code]; return [x.cls.code]; }, 'does list it');
slip('a semester to aim for that does not exist', (r, x) => { const d = r.minors.detailed.find(m => m.when); d.when[Object.keys(d.when)[0]] = 128; return [d.name]; }, '"when"');
// And one that has to go through: a minor known by name only is given rules of its own. Its old name moves to "off" for the plans that hold it.
{ const r = copy(), n = r.minors.names[0]; r.minors.names = r.minors.names.slice(1); r.minors.off.push(n); r.minors.detailed.push({...JSON.parse(JSON.stringify(r.minors.detailed[0])), key: 'zzz', name: n}); A.deepStrictEqual(check(r), [], 'a minor known by name should be able to get rules of its own'); }
// Groups that share a class can add up to more than the minor. Less could never be finished.
{ const r = copy(); pick(r).min.groups[0].hrs += 3; A.deepStrictEqual(check(r), [], 'groups that add up to more than the minor should go through'); }
// ---- a note about a class
slip('a note for a class nobody has heard of', r => { r.notes.classes['BMED 9999'] = {h: 1}; }, 'BMED 9999', 'no class by that code');
slip('a note with one bullet', (r, x) => { r.notes.classes[x.note].d = r.notes.classes[x.note].d.slice(0, 1); return [x.note]; }, 'two to four');
slip('a bullet that ends in a period', (r, x) => { r.notes.classes[x.note].d[0] += '.'; return [x.note]; }, 'no period');
slip('a note that does not name its guide', (r, x) => { delete r.notes.classes[x.note].g; return [x.note]; }, 'which guide');
slip('a guide whose two years are not one after the other', (r, x) => { r.notes.classes[x.note].g = '2027-2026'; return [x.note]; }, 'which guide');
// The card credits a note to its guide by name, so a guide the board cannot have is a false credit. The check that looked through the unlock on
// December 29, 2026 saved 1999-2000 and 2031-2032.
slip('a guide from before the oldest one the board has', (r, x) => { r.notes.classes[x.note].g = '1999-2000'; return [x.note]; }, '1999-2000', 'oldest guide');
slip('a guide for a school year that has not started', (r, x) => { const y = new Date().getFullYear() + 2; r.notes.classes[x.note].g = `${y}-${y + 1}`; return [x.note]; }, 'cannot be out yet');
{ const r = copy(), x = noted(r); r.notes.classes[x.note].g = '2024-2025'; A.deepStrictEqual(check(r), [], 'the 2024-2025 guide is one the board has'); }
slip('a short dash copied off a web page in a bullet', (r, x) => { r.notes.classes[x.note].d[0] = 'Homework \u2013 and a quiz every week'; return [x.note]; }, 'two to four');
slip('markup in a bullet', (r, x) => { r.notes.classes[x.note].d[0] = 'Homework <i>and</i> a quiz every week'; return [x.note]; }, 'a < or a >');
slip('a work number that is not 0, 1 or 2', (r, x) => { r.notes.classes[x.note].h = 3; return [x.note]; }, '0 for little');
slip('a field the notes do not have', (r, x) => { r.notes.classes[x.note].team = true; return [x.note]; }, '"team"');

// 5. Where a fact was read and when can be written on a class, a minor or a note, and the page's files do not change.
{ const r = copy(), x = pick(r); Object.assign(x.cls, {source: 'https://catalog.gatech.edu/programs/biomedical-engineering-bs/', checked: '2026-12-28'}); x.min.checked = '2026-12-28'; r.notes.classes[x.note || Object.keys(r.notes.classes)[0]].source = 'bmedSAB Course Guide 2026-2027';
  A.deepStrictEqual(check(r), []); A.strictEqual(T.bmeJs(r.bme), b.bme); A.strictEqual(T.minorsJs(r.minors), b.minors); A.strictEqual(T.notesJs(r.notes), b.notes); }
// The order a class's fields are typed in does not matter.
{ const r = copy(), i = r.bme.required.findIndex(c => c.title); r.bme.required[i] = Object.fromEntries(Object.entries(r.bme.required[i]).reverse()); A.strictEqual(T.bmeJs(r.bme), b.bme); }
// A real change does change the file, and only the line of that class.
{ const r = copy(); pick(r).cls.title += ' II'; const was = b.bme.split('\n'), now = T.bmeJs(r.bme).split('\n'); A.strictEqual(now.length, was.length); A.strictEqual(now.filter((l, i) => l !== was[i]).length, 1); }
// Whatever gets past the checks, a sentence can never spill out of its note and be read as code.
{ const r = copy(); top(r.bme).push('zero', 'one\ntwo\u2028three'); top(r.minors).push('zero', 'four\r\nfive'); top(r.notes).push('zero', 'six\u2029seven');
  for (const [s, at] of [[T.bmeJs(r.bme), 'var BME_DATA'], [T.minorsJs(r.minors), 'var GT_MINORS'], [T.notesJs(r.notes), 'var CLASS_NOTES']]) { const head = s.slice(0, s.indexOf(at)).split(/[\n\r\u2028\u2029]/).filter(Boolean); A.ok(head.length > 3 && head.every(l => l.startsWith('// ')), 'a line above the data is not a note'); } }
// A record with no "about" at all is fine. The file just has no notes at its top.
{ const r = copy(); delete r.bme.about; delete r.minors.about; delete r.notes.about; A.deepStrictEqual(check(r), []); A.ok(T.bmeJs(r.bme).split('\n')[1].startsWith('var BME_DATA')); }

// 6. A record file reads back as it was written, writing it twice gives the same file, and a class is one line.
for (const k of ['bme', 'minors', 'notes']) { const t = T.text(b.records[k]); A.deepStrictEqual(JSON.parse(t), b.records[k]); A.strictEqual(T.text(JSON.parse(t)), t); }
{ const t = T.text(b.records.minors).split('\n'), from = t.indexOf('"courses": {'), n = Object.keys(b.records.minors.courses).length; A.ok(from > 0); A.ok(t.slice(from + 1, from + 1 + n).every(l => /^  "[A-Z]{2,4} \d{4}[A-Z+L]*": \[.*\],?$/.test(l)), 'every class under "courses" should sit on one line'); A.strictEqual(t[from + 1 + n], '}'); }

// 7. Slips in the text of a file, which a record cannot show once it has been read. Made in a folder of its own, away from the real records.
{ const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bme-data-')), files = Object.fromEntries(['bme', 'minors', 'notes'].map(k => [k, path.join(dir, k + '.json')])), to = Object.fromEntries(['bme', 'minors', 'notes'].map(k => [k, path.join(dir, k + '.js')]));
  const good = () => { for (const k of Object.keys(files)) fs.writeFileSync(files[k], T.text(b.records[k])); }, put = (k, f) => { good(); const s = fs.readFileSync(files[k], 'utf8'), t = f(s); A.notStrictEqual(t, s, 'the slip was not made'); fs.writeFileSync(files[k], t); };
  const none = () => Object.values(to).every(f => !fs.existsSync(f));
  put('bme', s => s.replace(`"hours": ${HRS},`, `"hours": ${HRS}`)); A.throws(() => T.run(files, to), /bme\.json cannot be read/, 'a missing comma'); A.ok(none(), 'a file was written from a record that could not be read');
  put('bme', s => ''); A.throws(() => T.run(files, to), /bme\.json cannot be read[\s\S]*empty/, 'an empty file');
  put('bme', s => s.replace(`"hours": ${HRS}`, `"hours": ${HRS - 1}`)); A.throws(() => T.run(files, to), new RegExp(`nothing was written[\\s\\S]*${HRS} hours`), 'hours that do not add up'); A.ok(none());
  // A line of "courses" copied and its code left as it was: the second would quietly take the place of the first.
  put('minors', s => { const L = s.split('\n'), i = L.indexOf('"courses": {') + 1; L.splice(i, 0, L[i].replace(/\[".*?"/, '["Made up"')); return L.join('\n'); }); A.throws(() => T.run(files, to), new RegExp('minors\\.json, line \\d+: "' + Object.keys(b.records.minors.courses)[0].replace('+', '\\+') + '" is there twice'), 'a class in "courses" twice'); A.ok(none());
  // A second list of names at the bottom: 75 names would quietly become one.
  put('minors', s => s.replace(/\n}\n$/, ',\n"names": ["Made Up Studies"]\n}\n')); A.throws(() => T.run(files, to), /minors\.json, line \d+: "names" is there twice/, 'a part of a file twice'); A.ok(none());
  // A field typed twice on one class, or twice in the rules for all minors: the second would win. The class is named, with the line.
  { const c = b.records.bme.required.find(x => x.title); put('bme', s => s.replace(`"code": "${c.code}", "title": ${JSON.stringify(c.title)}, "hrs": ${c.hrs},`, `"code": "${c.code}", "title": ${JSON.stringify(c.title)}, "hrs": ${c.hrs}, "hrs": ${c.hrs + 1},`)); A.throws(() => T.run(files, to), new RegExp('bme\\.json, line \\d+: "hrs" is there twice for ' + c.code.replace('/', '\\/')), 'hours typed twice on a class'); A.ok(none());
    // "hours" typed for "hrs" is not a name typed twice. It gets the sentence about the field, with the class named.
    put('bme', s => s.replace(`"code": "${c.code}", "title": ${JSON.stringify(c.title)}, "hrs": ${c.hrs},`, `"code": "${c.code}", "title": ${JSON.stringify(c.title)}, "hours": ${c.hrs},`)); A.throws(() => T.run(files, to), new RegExp(c.code.replace('/', '\\/') + ' has a field named "hours"'), '"hours" for "hrs"'); A.ok(none()); }
  put('minors', s => s.replace('"rules": {', '"rules": {"upper": 12, ')); A.throws(() => T.run(files, to), /minors\.json, line \d+: "upper" is there twice/, 'a rule typed twice'); A.ok(none());
  // A file saved with the unseen mark some programs put at the very start is read all the same.
  put('bme', s => '\uFEFF' + s); A.doesNotThrow(() => T.build(files));
  // And the command itself: it writes the three files, says so, and the second time finds nothing to do.
  good(); const first = T.run(files, to); A.ok(/Wrote app\/bme\.js, app\/minors\.js and app\/notes\.js/.test(first[1]), first[1]); for (const k of Object.keys(to)) A.strictEqual(fs.readFileSync(to[k], 'utf8'), b[k]);
  A.ok(/already up to date/.test(T.run(files, to)[1]));
  // A record that goes wrong later leaves the files that are there alone.
  put('notes', s => s.replace(/"h": \d/, '"h": 7')); A.throws(() => T.run(files, to), /nothing was written/); for (const k of Object.keys(to)) A.strictEqual(fs.readFileSync(to[k], 'utf8'), b[k]);
  fs.rmSync(dir, {recursive: true}); }

// 8. One sentence in the records is also a switch. ui.js looks for these exact words in the pre-med note, to say something else to a student who
// already has CHEM 1315. If the note is reworded and ui.js is not, that stops working without a word. Change the two together.
{ const ui = fs.readFileSync(APP('ui.js'), 'utf8'), m = /d\.note\.replace\('([^']+)'/.exec(ui), pre = M.detailed.find(d => d.key === 'premed');
  A.ok(m, 'ui.js no longer looks for a sentence in the pre-med note. If that is on purpose, take this check out.'); A.ok(pre && pre.note.includes(m[1]), `ui.js looks for "${m[1]}" in the pre-med note of data/2026/minors.json, and the note does not say it.`); }

// 9. A minor a saved plan could hold never leaves the records. Saved plans hold the key of a minor with its own rules, and the name of any other.
// One that is gone from the records takes itself and the classes marked for it out of every plan that has it, without a word (the audit, Part 1 item 51).
{ const LOCK = path.join(__dirname, 'minors.lock.json'), now = {keys: M.detailed.map(d => d.key), names: [...M.names, ...M.off]}, accept = process.argv.includes('--accept');
  const write = r => fs.writeFileSync(LOCK, `{\n"about": "Every minor a saved plan could hold: the key of each minor with its own rules, and the name of each of the others. Do not edit by hand. See part 9 of tests/test-data.js.",\n"keys": ${T.py(r.keys)},\n"names": [\n${r.names.map(n => '  ' + JSON.stringify(n)).join(',\n')}\n]\n}\n`);
  if (!fs.existsSync(LOCK)) { if (!accept) stop(['There is no recorded list of the minors yet.', 'Run  node tests/test-data.js --accept  to make one.']); write(now); console.log('Recorded the minors for the first time.'); }
  const was = JSON.parse(fs.readFileSync(LOCK, 'utf8')), gone = [...was.keys.filter(k => !now.keys.includes(k)).map(k => `the minor with the key "${k}"`), ...was.names.filter(n => !now.names.includes(n)).map(n => `"${n}"`)];
  if (gone.length) stop([`Gone from data/2026/minors.json: ${gone.join(', ')}.`, 'A saved plan that has it would lose the minor and the classes marked for it, without a word. Put it back.', 'To stop offering a minor, give it "off": true, or move its name from "names" to "off".', 'If its name changed, keep the old name in "off" and add the new one to "names".', 'Recording a new list will not make this pass.']);
  const fresh = [...now.keys.filter(k => !was.keys.includes(k)).map(k => `the minor with the key "${k}"`), ...now.names.filter(n => !was.names.includes(n)).map(n => `"${n}"`)];
  if (fresh.length && accept) { write({keys: [...was.keys, ...now.keys.filter(k => !was.keys.includes(k))], names: [...was.names, ...now.names.filter(n => !was.names.includes(n))]}); console.log(`Recorded ${fresh.join(', ')}. Commit tests/minors.lock.json with the record.`); }
  else if (fresh.length) stop([`New in data/2026/minors.json: ${fresh.join(', ')}.`, 'Run  node tests/test-data.js --accept  to record it, so it can never be taken out by accident.']);
  // The test has to be able to see the mistake: a name moved to "off" is still there, and a name that is gone is not.
  const kept = n => [...M.names.filter(x => x !== n), ...M.off, n].includes(n), lost = n => [...M.names.filter(x => x !== n), ...M.off].includes(n);
  if (M.names.length) A.ok(kept(M.names[0]) && !lost(M.names[0])); }

console.log('ok');
