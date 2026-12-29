// Writes app/data.js, app/minors.js and app/notes.js, the files the page reads its classes, its minors and the notes about a class from,
// out of the plain records in data/2026/.
// Run it with `npm run data`. It changes nothing unless every record it reads is whole, and it says which one is not.
//
//   data/2026/bme.json     the degree: every required class and elective spot, the depth electives, and the humanities and social science lists
//   data/2026/minors.json  the minors: the rules for all of them, the ones with their own requirements, the rest by name, and the classes they use
//   data/2026/notes.json   what a class is like, from the board's course guide, and how much work it takes outside class
//
// Why there are two copies. The page is plain files and nothing builds it, so it needs a file a browser can load. A person, or later the board's own
// page, changes a record. This writes the file the page loads. tests/test-data.js fails when the two disagree, so a change typed into app/ by hand
// cannot go live, and neither can a record that was changed without running this.
//
// data/README.md says what every field means. A class or a minor may carry "source" (where the fact was read) and "checked" (the day it was read,
// like 2026-12-28). The page does not read those two, so they are left out of the file it loads.
//
// A checker that had not seen this file tried 147 bad edits on December 28, 2026 and 79 got through. Most of the checks below are there because of
// that list. The worst were a class code with a space after it, which the page then could not find in anybody's plan, and a line break inside a
// sentence, which wrote a file the page could not load at all.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), YEAR = '2026', DIR = path.join(ROOT, 'data', YEAR);
const FILES = {bme: path.join(DIR, 'bme.json'), minors: path.join(DIR, 'minors.json'), notes: path.join(DIR, 'notes.json')};
const OUT = {bme: path.join(ROOT, 'app', 'data.js'), minors: path.join(ROOT, 'app', 'minors.js'), notes: path.join(ROOT, 'app', 'notes.js')};
const NAME = {bme: 'bme.json', minors: 'minors.json', notes: 'notes.json'};

// One value as text, with a space after every comma and colon. app/data.js and app/minors.js have always been spaced this way, and
// tests/test-cuts.js looks for a note in exactly that spacing, so the files this writes match the old ones letter for letter.
const py = v => Array.isArray(v) ? '[' + v.map(py).join(', ') + ']' : v && typeof v === 'object' ? '{' + Object.entries(v).map(([k, x]) => JSON.stringify(k) + ': ' + py(x)).join(', ') + '}' : JSON.stringify(v);
const plain = v => v === null || typeof v !== 'object';
// A list of sentences or names, as against a list of short codes. It gets one line each.
const prose = a => Array.isArray(a) && a.length > 0 && a.every(x => typeof x === 'string') && a.some(x => x.length > 20);

// A record file as text. One class, one minor, one name or one sentence to a line, so a change shows up as one changed line.
// Everything that writes a record file goes through here, so the same records always give the same file.
function text(o) {
  const lines = (a, pad) => a.map(x => pad + py(x)).join(',\n');
  const part = v => {
    if (Array.isArray(v)) return v.length && (v.some(x => !plain(x)) || prose(v)) ? '[\n' + lines(v, '  ') + '\n]' : py(v);
    if (plain(v) || Object.values(v).every(plain)) return py(v);
    return '{\n' + Object.entries(v).map(([k, x]) => '  ' + JSON.stringify(k) + ': ' + (prose(x) ? '[\n' + lines(x, '    ') + '\n  ]' : py(x))).join(',\n') + '\n}';
  };
  return '{\n' + Object.entries(o).map(([k, v]) => JSON.stringify(k) + ': ' + part(v)).join(',\n') + '\n}\n';
}

// The parts of each file and the fields of each record. A name that is not here is a slip of the hand, like "hours" for "hrs", and the page would quietly ignore it.
const PARTS = {bme: ['about', 'hours', 'required', 'depth', 'humanities', 'social'], minors: ['about', 'rules', 'detailed', 'names', 'off', 'unlisted', 'courses'], notes: ['about', 'classes']};
// A part that may be left out, and where the sentences under "about" can sit: "" is the top of the file, and a name is the part they are printed above.
const MAYBE = ['about', 'unlisted'], ABOUT = {bme: ['', 'humanities', 'social'], minors: [''], notes: ['']};
const STAMP = ['source', 'checked'];
const REQ = ['code', 'title', 'hrs', 'fam', 'std', 'before', 'with', 'note'], DEP = ['code', 'title', 'before', 'with', 'note'];
const MINOR = ['key', 'name', 'hrs', 'alone', 'url', 'outside', 'schools', 'groups', 'path', 'alias', 'note', 'noMajor', 'upper', 'first', 'track', 'anyClass', 'order', 'by', 'when', 'cohort', 'off'];
const GROUP = ['label', 'hrs', 'opts', 'more', 'prefix', 'areas', 'cover'], NOTE = ['g', 'h', 'k', 'd'];
// The groups of classes the page has a color and a row for. A new group needs both, in scene.js and plan.js, so it is a change to the code.
const FAMS = ['math', 'comp', 'chem', 'phys', 'circ', 'tech', 'body', 'design', 'depth', 'breadth', 'eng', 'soc', 'hum', 'well'];
// How the code of an elective spot starts. plan.js tells the kinds of spot apart by this, and saved plans hold the codes, so a spot is never reworded.
const SPOTS = ['Depth Elective', 'Breadth Elective', 'Social Science', 'Humanities', 'Poli Sci'];
// A class code: BMED 2110, CHEM 1211K, BIOS 1107+L, and the two joined ones, CS 1301/1371 and BMED 4602/4723.
const CLS = /^[A-Z]{2,4} \d{4}[A-Z]?(\+L)?(\/\d{4})?$/, DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
// A line break of any kind, and the characters that look like a space and are not one. They come along when text is copied off a web page.
// Odd is any kind of space but the plain one, and any character that takes up no room at all, like the unseen marks that say which way text runs.
const BREAK = /[\n\r\u2028\u2029]/, ODD = /[^\P{Z} ]|\p{C}/u;
// A bullet of a note: short, starts with a capital, ends with no period or colon, and has no long dash. tests/test-guide.js has held the notes to this since December 25, 2026.
const bullet = x => typeof x === 'string' && x.length >= 8 && x.length <= 110 && /^[A-Z]/.test(x) && !/[.:]$/.test(x) && !/\u2013|\u2014|--/.test(x);

const whole = n => Number.isInteger(n) && n >= 0, count = n => Number.isInteger(n) && n > 0, words = s => typeof s === 'string', list = a => Array.isArray(a) && a.every(words);
const thing = o => !!o && typeof o === 'object' && !Array.isArray(o), yesno = v => v === true || v === false;
const said = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
// The year it is in Atlanta, for the one check that looks at the calendar: a guide for a school year that has not started.
const thisYear = () => +new Intl.DateTimeFormat('en-CA', {timeZone: 'America/New_York', year: 'numeric'}).format(new Date());
const real = s => { const m = DAY.exec(s); if (!m) return false; const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3]; };
// A value shown in a message, with the characters nobody can see made visible.
const show = s => String(JSON.stringify(s)).replace(/[^\P{Z} ]|\p{C}/gu, c => '\\u' + c.codePointAt(0).toString(16).padStart(4, '0'));

// Everything wrong with the records, in plain words, each naming the class or minor. An empty list means they can be written out.
// What the facts add up to over time (every change against the recorded copy) is tests/test-catalog.js, which reads the file this writes.
// listed(code) says whether the saved class list has a class. A note or a depth elective may lean on a class that is in that list and nowhere else.
function problems(bme, minors, notes, listed = () => false) {
  const out = [], say = s => { if (!out.includes(s)) out.push(s); }, R = {bme, minors, notes};

  // ----- first, is each file a record at all, with the parts it should have and no others. If not, stop here: everything after would only repeat it.
  for (const k of Object.keys(PARTS)) {
    if (R[k] === undefined && k === 'notes') continue;
    if (!thing(R[k])) { say(`${NAME[k]} is not a record. It has to open with { and close with }.`); continue; }
    for (const p of Object.keys(R[k])) if (!PARTS[k].includes(p)) say(`${NAME[k]} has a part named "${p}", which the planner does not read. Its parts are ${said(PARTS[k])}.`);
    for (const p of PARTS[k]) if (!MAYBE.includes(p) && !(p in R[k])) say(`${NAME[k]} has no "${p}".`);
    const a = R[k].about;
    if (a !== undefined && !(thing(a) && Object.values(a).every(list))) say(`${NAME[k]}: "about" has to be lists of sentences.`);
    else if (a) for (const [where, L] of Object.entries(a)) { if (!ABOUT[k].includes(where)) say(`${NAME[k]}: the sentences under "about" named "${where}" would not be printed anywhere. Put them under "", the top of the file${ABOUT[k].length > 1 ? ', or under ' + said(ABOUT[k].filter(Boolean).map(x => '"' + x + '"')) : ''}.`); for (const s of L) if (BREAK.test(s)) say(`${NAME[k]}: a sentence under "about"${where ? ' (' + where + ')' : ''} has a line break in it. Keep each sentence on one line, or make it two sentences: ${show(s.slice(0, 60))}`); }
  }
  if (thing(bme)) for (const p of ['required', 'depth', 'humanities', 'social']) if (p in bme && !Array.isArray(bme[p])) say(`bme.json: "${p}" has to be a list.`);
  if (thing(minors)) { if ('detailed' in minors && !Array.isArray(minors.detailed)) say('minors.json: "detailed" has to be a list.'); if ('courses' in minors && !thing(minors.courses)) say('minors.json: "courses" has to be a record of classes.'); if ('rules' in minors && !thing(minors.rules)) say('minors.json: "rules" has to be a record.'); for (const p of ['names', 'off']) if (p in minors && !list(minors[p])) say(`minors.json: "${p}" has to be a list of names.`); if ('unlisted' in minors && !list(minors.unlisted)) say('minors.json: "unlisted" has to be a list of class codes.'); }
  if (thing(notes) && 'classes' in notes && !thing(notes.classes)) say('notes.json: "classes" has to be a record of classes.');
  if (out.length) return out;

  // ----- helpers that name what they find
  const fields = (r, who, ok, stamps) => { for (const k of Object.keys(r)) if (!ok.includes(k) && !(stamps && STAMP.includes(k))) say(`${who} has a field named "${k}", which the planner does not read. The fields are ${said(ok)}.`); };
  const stamp = (r, who) => { if ('source' in r && !(words(r.source) && r.source.trim())) say(`${who}: "source" has to say where the fact was read.`); if ('checked' in r && !(words(r.checked) && real(r.checked))) say(`${who}: "checked" has to be a real day written like 2026-12-28.`); };
  // Every word in a record: no line break, nothing that only looks like a space, and no space at either end.
  const tidy = (v, who) => { const see = s => { if (BREAK.test(s)) say(`${who}: ${show(s.slice(0, 60))} has a line break in it. Keep it on one line.`); else if (ODD.test(s)) say(`${who}: ${show(s.slice(0, 60))} has a tab or a character that looks like a space and is not one. It often comes along when text is copied off a web page. Type it again by hand.`); else if (s !== s.trim()) say(`${who}: ${show(s.slice(0, 60))} has a space at the start or the end.`);
      // Words from a record are put on a page. A < or a > has no place in a class name or a note, and is how markup gets in.
      else if (/[<>]/.test(s)) say(`${who}: ${show(s.slice(0, 60))} has a < or a > in it. Write it in words.`); };
    if (words(v)) see(v); else if (Array.isArray(v)) v.forEach(x => tidy(x, who)); else if (thing(v)) for (const [k, x] of Object.entries(v)) { see(k); tidy(x, who); } };
  const code = (c, who, what) => { if (!(words(c) && CLS.test(c))) { say(`${who}: ${what} ${show(c)} is not written like a class code. A code is capital letters, one space and four digits, like BMED 2110.`); return false; } return true; };
  const codes = (a, who, what) => { if (!Array.isArray(a)) { say(`${who}: ${what} has to be a list of class codes, or an empty list.`); return []; } return a.filter(c => code(c, who, 'in ' + what + ',')); };

  // ----- the degree
  const req = bme.required, dep = bme.depth, seen = new Set();
  for (const p of ['required', 'depth', 'humanities', 'social']) if (!bme[p].length) say(`bme.json: "${p}" is empty.`);
  [[req, REQ, 'required'], [dep, DEP, 'depth']].forEach(([L, ok, part]) => L.forEach((c, i) => {
    const row = `Row ${i + 1} of "${part}"`;
    if (!thing(c)) return say(`${row} in bme.json is not a class.`);
    if (!(words(c.code) && c.code.trim())) return say(`${row} in bme.json has no code.`);
    const who = c.code.trim();
    tidy(c, who); fields(c, who, ok, true); stamp(c, who);
    if (seen.has(c.code)) say(`${who} is listed twice in bme.json.`); seen.add(c.code);
    for (const k of ok) if (!(k in c)) say(`${who} has no "${k}".`);
    if ('title' in c && !words(c.title)) say(`${who}: the title has to be words.`);
    if ('note' in c && !words(c.note)) say(`${who}: the note has to be words, or empty.`);
    const spot = SPOTS.some(s => c.code.startsWith(s));
    if (ok === DEP || !spot) {
      code(c.code, who, 'the code');
      if (words(c.title) && !c.title.trim()) say(`${who} has no title. Only an elective spot the student fills in has an empty title, and the code of a spot starts with ${said(SPOTS)}.`);
    } else if (words(c.title) && c.title.trim()) say(`${who} is an elective spot, so its title stays empty. The page tells a spot from a class by the empty title.`);
    for (const k of ['before', 'with']) if (k in c) for (const p of codes(c[k], who, `"${k}"`)) { if (p === c.code) say(`${who} cannot need itself.`); }
    { const both = [...(Array.isArray(c.before) ? c.before : []), ...(Array.isArray(c.with) ? c.with : [])], twice = both.filter((p, j) => both.indexOf(p) !== j);
      if (twice.length) say(`${who} names ${said([...new Set(twice)])} twice in what has to come first. A class goes under "before" or under "with", once.`); }
    for (const [k, most, name] of [['title', 80, 'title'], ['note', 160, 'note']]) if (words(c[k])) { if (c[k].length > most) say(`${who}: the ${name} is ${c[k].length} letters long. Keep it to ${most}.`); if (/[\u2013\u2014]/.test(c[k])) say(`${who}: the ${name} has a long dash in it. Use a comma or a plain hyphen.`); }
    if (ok === REQ) {
      if ('fam' in c && !FAMS.includes(c.fam)) say(`${who} is in the group "${c.fam}", and the page has no color for that group. The groups are ${said(FAMS)}.`);
      if ('hrs' in c && !count(c.hrs)) say(`${who}: hours has to be a whole number above zero.`);
      if ('std' in c && !(count(c.std) && c.std <= 8)) say(`${who}: the semester of the official plan has to be a whole number from 1 to 8.`);
    }
  }));
  if (!whole(bme.hours)) say('bme.json has to say how many hours the degree is, as "hours".');
  else if (req.every(c => thing(c) && whole(c.hrs))) { const sum = req.reduce((a, c) => a + c.hrs, 0); if (sum !== bme.hours) say(`The classes add up to ${sum} hours, and the file says the degree is ${bme.hours}. One of the two is wrong.`); }
  for (const part of ['humanities', 'social']) { const had = new Set();
    for (const c of bme[part]) { if (!(words(c) && CLS.test(c))) say(`The ${part} list has ${show(c)}, which is not written like a class code. A code is capital letters, one space and four digits, like HTS 2080.`); else if (had.has(c)) say(`The ${part} list has ${c} twice.`); had.add(c); } }

  // ----- the minors
  const rules = minors.rules; for (const k of ['hours', 'upper', 'shared']) if (!whole(rules[k])) say(`minors.json: rules has to give "${k}" as a whole number.`);
  fields(rules, 'The rules for all minors', ['hours', 'upper', 'shared']);
  const det = minors.detailed, cs = minors.courses;
  const known = new Set([...Object.keys(cs), ...req.filter(thing).map(c => c.code), ...dep.filter(thing).map(c => c.code)]), keys = new Set(), names = new Set();
  const there = (c, who, where) => { if (!known.has(c)) say(`${who} names ${c} ${where}, and no class by that code is in the degree or in "courses". Add it to "courses" with its name and hours.`); };
  // A depth elective may need a class from outside the degree, such as CHEM 3511. It still has to be a class the planner has heard of.
  for (const c of dep.filter(thing)) for (const k of ['before', 'with']) for (const p of Array.isArray(c[k]) ? c[k] : []) if (words(p) && CLS.test(p) && !known.has(p) && !listed(p)) say(`${c.code} needs ${p}, and the planner has no class by that code.`);
  det.forEach((d, i) => {
    if (!thing(d)) return say(`Row ${i + 1} of "detailed" in minors.json is not a minor.`);
    const who = words(d.name) && d.name.trim() ? `The ${d.name.trim()} minor` : `Row ${i + 1} of "detailed"`;
    tidy(d, who); fields(d, who, MINOR, true); stamp(d, who);
    if (!(words(d.key) && /^[a-z]+$/.test(d.key))) say(`${who}: "key" has to be one short word in small letters. Saved plans hold it, so never change one that is in use.`);
    else if (keys.has(d.key)) say(`Two minors have the key "${d.key}".`);
    keys.add(d.key);
    if (!(words(d.name) && d.name.trim())) say(`${who} has no name.`); else if (names.has(d.name)) say(`${who} is listed twice.`);
    names.add(d.name);
    if (!count(d.hrs)) say(`${who}: hours has to be a whole number above zero.`);
    if (!(words(d.url) && /^https:\/\/\S+$/.test(d.url))) say(`${who} has no link to its official page. It has to start with https:// and have no spaces.`);
    if ('alone' in d && !(words(d.alone) && /^https:\/\/\S+$/.test(d.alone))) say(`${who}: "alone" is the link to the page that says its classes cannot be shared. It has to start with https:// and have no spaces.`);
    for (const k of ['upper', 'outside', 'schools', 'by']) if (k in d && !whole(d[k])) say(`${who}: "${k}" has to be a whole number.`);
    for (const k of ['noMajor', 'track', 'anyClass', 'cohort', 'off']) if (k in d && !yesno(d[k])) say(`${who}: "${k}" is true or false, with no quotes around it.`);
    for (const k of ['alias', 'note']) if (k in d && !words(d[k])) say(`${who}: "${k}" has to be words.`);
    for (const k of ['path', 'first']) if (k in d) for (const c of codes(d[k], who, `"${k}"`)) there(c, who, k === 'path' ? 'in its ready set of classes' : 'as needed before it');
    if ('order' in d) { if (!(Array.isArray(d.order) && d.order.every(p => Array.isArray(p) && p.length === 2))) say(`${who}: "order" is a list of pairs of classes, the first of each pair taken before the second.`); else for (const p of d.order) for (const c of codes(p, who, '"order"')) there(c, who, 'in the order it keeps'); }
    if ('when' in d) { if (!(thing(d.when) && Object.values(d.when).every(n => typeof n === 'number' && n > 0 && n <= 16 && n * 2 % 1 === 0))) say(`${who}: "when" gives a semester for each class of its ready set, as a number from 1 to 16. A summer is the semester before it and a half, like 3.5.`); else for (const c of Object.keys(d.when)) if (code(c, who, 'in "when",')) there(c, who, 'in "when"'); }
    if (!(Array.isArray(d.groups) && d.groups.length)) return say(`${who} has no groups of classes.`);
    let sum = 0;
    for (const g of d.groups) {
      if (!thing(g)) { say(`${who} has a group that is not a group.`); continue; }
      const part = `${who}, ${words(g.label) && g.label.trim() ? '"' + g.label.trim() + '"' : 'a group with no label'}`;
      fields(g, part, GROUP, false);
      if (!(words(g.label) && g.label.trim())) say(`${who} has a group with no label.`);
      if (!count(g.hrs)) say(`${part}: hours has to be a whole number above zero.`); else sum += g.hrs;
      const opts = codes(g.opts, part, '"opts"'); opts.forEach(c => there(c, part, 'as a choice'));
      if (Array.isArray(g.opts) && !g.opts.length && !g.prefix) say(`${part} has no classes to choose from.`);
      if ('more' in g && !yesno(g.more)) say(`${part}: "more" is true or false, with no quotes around it.`);
      if ('prefix' in g && !(words(g.prefix) && /^[A-Z]{2,4}$/.test(g.prefix))) say(`${part}: "prefix" is the letters of a school, like MSE.`);
      if ('areas' in g) { if (!(thing(g.areas) && Object.values(g.areas).every(Array.isArray))) say(`${part}: "areas" gives a list of classes for each area.`); else { for (const L of Object.values(g.areas)) codes(L, part, '"areas"'); if (!(count(g.cover) && g.cover <= Object.keys(g.areas).length)) say(`${part}: "cover" says how many of its ${Object.keys(g.areas).length} areas the classes have to come from.`); } }
      else if ('cover' in g) say(`${part} has "cover" and no "areas".`);
    }
    // All 13 add up exactly on December 28, 2026. A minor counts as done once its hours are in, so groups that add up to less could never finish it.
    // More is let through, because a catalog can list groups that share a class.
    if (count(d.hrs) && sum && sum < d.hrs) say(`${who}: its groups add up to ${sum} hours, and it says ${d.hrs}. It could never be finished.`);
  });
  // A minor known by name only can be given rules of its own later. Its name then stays in "off" for the plans that hold it, so a name in "off" may also be the name of a minor in "detailed".
  const byName = new Set();
  for (const part of ['names', 'off']) for (const n of minors[part]) { tidy(n, `The minor ${show(n)}`); if (!n.trim()) say(`"${part}" in minors.json has an empty name.`); else if (byName.has(n) || part === 'names' && names.has(n)) say(`The minor "${n}" is listed twice.`); byName.add(n); }
  // A class that a class of a minor needs first, and that the planner lists nowhere, is named under "unlisted". That says it is not a typing slip.
  const unl = minors.unlisted || [];
  for (const c of unl) { if (code(c, '"unlisted" in minors.json', 'the code') && (known.has(c) || listed(c))) say(`${c} is under "unlisted", and the planner does list it. Take it off that list.`); }
  for (const [c, v] of Object.entries(cs)) {
    if (!code(c, `"courses" in minors.json`, 'the code')) continue;
    tidy(v, c);
    if (!(Array.isArray(v) && words(v[0]) && v[0].trim() && count(v[1]))) { say(`${c} in "courses" has to start with its name and its hours.`); continue; }
    if (v.length > 2) { if (!(Array.isArray(v[2]) && Array.isArray(v[3]))) say(`${c} in "courses": after the hours come two lists, what has to be finished first and what can be taken with it.`);
      else for (const p of [...codes(v[2], `${c} in "courses"`, 'what comes first'), ...codes(v[3], `${c} in "courses"`, 'what can be taken with it')]) if (!known.has(p) && !listed(p) && !unl.includes(p)) say(`${c} needs ${p}, and the planner has no class by that code. If the code is right and the planner just does not list that class, add it to "unlisted" in minors.json.`); }
    for (const i of [4, 5]) if (v.length > i && !['', 'F', 'S'].includes(v[i])) say(`${c} in "courses": when it runs is "F" for fall only, "S" for spring only, or empty.`);
    if (v.length > 6) say(`${c} in "courses" has more parts than the planner reads.`);
  }

  // ----- the notes about a class
  if (notes === undefined) return out;
  for (const [c, n] of Object.entries(notes.classes)) {
    if (!code(c, 'notes.json', 'the code')) continue;
    if (!thing(n)) { say(`${c} in notes.json is not a note.`); continue; }
    if (!known.has(c) && !listed(c)) say(`${c} has a note, and the planner has no class by that code.`);
    tidy(n, `The note for ${c}`); fields(n, `The note for ${c}`, NOTE, true); stamp(n, `The note for ${c}`);
    if (![0, 1, 2].includes(n.h)) say(`${c}: "h", the work outside class, has to be 0 for little, 1 for some or 2 for a lot.`);
    if ('k' in n && !['team', 'lab'].includes(n.k)) say(`${c}: "k" is "team" for a team project or "lab" for a lab, or it is left out.`);
    if ('d' in n || 'g' in n) {
      if (!(words(n.g) && /^\d{4}-\d{4}$/.test(n.g) && +n.g.slice(5) === +n.g.slice(0, 4) + 1)) say(`${c}: a note has to say which guide it is from, written like 2026-2027.`);
      // The card credits the note to this guide by name. The board has two guides, 2024-2025 and 2026-2027 (the top of notes.json has the owner's word
      // for it), and a guide for a school year that has not started cannot be out.
      else if (+n.g.slice(0, 4) < 2024) say(`${c}: the note says it is from the ${n.g} guide. The oldest guide the board has is 2024-2025.`);
      else if (+n.g.slice(0, 4) > thisYear()) say(`${c}: the note says it is from the ${n.g} guide, and a guide for a year that has not started cannot be out yet.`);
      if (!(Array.isArray(n.d) && n.d.length >= 2 && n.d.length <= 4 && n.d.every(bullet))) say(`${c}: the note is two to four short bullets. Each starts with a capital letter, is 8 to 110 letters long, ends with no period, and has no long dash.`);
    }
  }
  return out;
}

// A sentence from "about" as a note in a code file. Split at any line break, so a sentence can never spill out of its note and be read as code.
const notes = a => (a || []).flatMap(s => String(s).split(/[\n\r\u2028\u2029]+/)).map(s => '// ' + s + '\n').join('');
const bare = r => Object.fromEntries(Object.entries(r).filter(([k]) => !STAMP.includes(k)));
const top = file => `// Written by \`npm run data\` from data/${YEAR}/${file}. To change anything here, change that file and run the command again. Never change this file by hand.\n`;

// app/data.js. Each class keeps its fields in one fixed order, whatever order the record has them in.
function bmeJs(d) {
  const rows = (L, ok) => L.map(c => '  ' + py(Object.fromEntries(ok.map(k => [k, c[k]])))).join(',\n'), a = d.about || {};
  return top('bme.json') + notes(a['']) + 'var BME_DATA = {\nrequired: [\n' + rows(d.required, REQ) + '\n],\ndepth: [\n' + rows(d.depth, DEP) + '\n],\n'
    + notes(a.humanities) + 'humanities: ' + py(d.humanities) + ',\n' + notes(a.social) + 'social: ' + py(d.social) + '\n};\nif (typeof module !== "undefined") module.exports = BME_DATA;\n';
}

// app/minors.js.
function minorsJs(m) {
  const a = m.about || {}, R = m.rules;
  return top('minors.json') + notes(a['']) + 'var GT_MINORS = {\n' + `rules: {hours: ${R.hours}, upper: ${R.upper}, shared: ${R.shared}},\n`
    + 'detailed: [\n' + m.detailed.map(d => '  ' + py(bare(d))).join(',\n') + '\n],\nnames: ' + py(m.names) + ',\noff: ' + py(m.off) + ',\n'
    + 'courses: {\n' + Object.entries(m.courses).map(([k, v]) => '  ' + JSON.stringify(k) + ': ' + py(v)).join(',\n') + '\n}};\nif (typeof module !== "undefined") module.exports = GT_MINORS;\n';
}

// app/notes.js. One class to a line, with its parts in one fixed order.
function notesJs(n) {
  const a = n.about || {};
  return top('notes.json') + notes(a['']) + 'var CLASS_NOTES = {\n' + Object.entries(n.classes).map(([c, k]) => '  ' + JSON.stringify(c) + ': ' + py(Object.fromEntries(NOTE.filter(f => f in k).map(f => [f, k[f]])))).join(',\n')
    + "\n};\nif (typeof module !== 'undefined') module.exports = CLASS_NOTES;\n";
}

// When a name is typed twice inside one pair of braces, a file keeps only the last one and says nothing: "hrs" twice on a class, "upper" twice in
// the rules, a class copied in "courses" with its code left as it was, a second list of names at the bottom. So the text itself is walked, once it
// is known to be well formed, and every such name is reported with its line.
function twice(s, k) {
  const out = [], stack = [], line = i => s.slice(0, i).split('\n').length;
  for (let i = 0; i < s.length; i++) { const c = s[i], top = stack[stack.length - 1];
    if (c === '{') stack.push({keys: new Set(), id: null, key: null}); else if (c === '[') stack.push({}); else if (c === '}' || c === ']') stack.pop();
    else if (c === '"') { let j = i + 1; while (s[j] !== '"') j += s[j] === '\\' ? 2 : 1;
      const str = JSON.parse(s.slice(i, j + 1)); let n = j + 1; while (/\s/.test(s[n])) n++;
      if (top && top.keys && s[n] === ':') { if (top.keys.has(str)) out.push(`${NAME[k]}, line ${line(i)}: "${str}" is there twice${top.id ? ' for ' + top.id : ''}. Only the last one would be kept.`); top.keys.add(str); top.key = str; }
      else if (top && top.keys && !top.id && (top.key === 'code' || top.key === 'name')) top.id = str;
      i = j; } }
  return out;
}

// Read the record files. A file that cannot be read as written is named, with the place it breaks.
function read(files = FILES) {
  const out = {}, bad = [];
  for (const [k, f] of Object.entries(files)) {
    let s; try { s = fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, ''); } catch (e) { throw new Error(`data/${YEAR}/${NAME[k]} is missing.`); }
    try { out[k] = JSON.parse(s); } catch (e) {
      const m = e.message, hint = !s.trim() ? ' The file is empty.' : /control character/i.test(m) ? ' A sentence has a line break or a tab typed inside it. Keep it on one line.' : /Expected ',' or|Expected double-quoted|Unexpected (string|number|token)/.test(m) ? ' It is often a missing or extra comma, or a quote mark, just before that spot.' : '';
      throw new Error(`data/${YEAR}/${NAME[k]} cannot be read: ${m}.${hint}`);
    }
    bad.push(...twice(s, k));
  }
  if (bad.length) throw new Error('The records have problems, so nothing was written.\n  ' + bad.join('\n  '));
  return out;
}

// The saved class list, for the one question of whether it has a class. tools/gt.py writes it, and nothing here changes it.
const listed = code => !!require(path.join(ROOT, 'app', 'listings.js')).c[code];

// What the app files should say, or an error that names every problem.
function build(files = FILES) {
  const r = read(files), bad = problems(r.bme, r.minors, r.notes, listed);
  if (bad.length) throw new Error('The records have problems, so nothing was written.\n  ' + bad.slice(0, 25).join('\n  ') + (bad.length > 25 ? `\n  and ${bad.length - 25} more` : ''));
  return {bme: bmeJs(r.bme), minors: minorsJs(r.minors), notes: notesJs(r.notes), records: r};
}

// Build, then write only the files that changed. Returns the lines to print. An error means nothing was written.
function run(files = FILES, to = OUT) {
  const b = build(files), changed = Object.keys(to).filter(k => !fs.existsSync(to[k]) || fs.readFileSync(to[k], 'utf8') !== b[k]);
  for (const k of changed) fs.writeFileSync(to[k], b[k]);
  const r = b.records;
  return [`${r.bme.required.length} classes and spots, ${r.bme.depth.length} depth electives, ${r.minors.detailed.length} minors with their own rules and ${r.minors.names.length} by name, ${Object.values(r.notes.classes).filter(k => k.d).length} classes with a note.`,
    changed.length ? `Wrote ${said(changed.map(k => 'app/' + path.basename(to[k])))}. Run npm test before you publish.` : 'The files in app/ were already up to date.'];
}

if (require.main === module) { try { console.log(run().join('\n')); } catch (e) { console.error(e.message); process.exit(1); } }
module.exports = {py, text, problems, bmeJs, minorsJs, notesJs, read, build, run, twice, listed, FILES, OUT, YEAR, PARTS, REQ, DEP, NOTE, FAMS, SPOTS, CLS};
