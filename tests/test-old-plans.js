// Old saved plans must keep opening (rule 4 in CLAUDE.md). Run with node tests/test-old-plans.js
// tests/old-plans/browser holds what 28 browsers had saved under the first public version, and tests/old-plans/file holds the same plans as
// downloaded files. All made up students. The last one, 28-changed-rules, was saved on December 24, 2026, with the first public version,
// by changing four order rules in the Rules window that the cut list then took out. It is here so a break in reading a changed rule shows.
// 29-later-grades was saved the same day the same way: grades tapped on the GPA card, two of them for later semesters, which the card no longer offers. tests/old-plans/expected.json says what each one looked like then. Never make these files again to
// get a pass. If a student's plan opens differently, the change to the app is what has to be fixed.
// 30-own-hours is the one plan that was not saved with the first public version. It was added on December 29, 2026: plan 21 again, with hours of the
// student's own on two classes, 4 on one and 1 on the other, written down with version 78. Until then every class a student had given hours to had 3,
// the same as the spot it sat in, so a planner that ignored a student's own hours passed.
// It fails when a plan does not open, or when it loses a class, a grade, a minor or a class marked for a minor, or when a class moves,
// changes its name or its hours, or when a finished class or the total hours change. A plan that was all set and now has a problem is
// printed as a NOTE and does not fail, because a rule can be corrected. Read every NOTE.
//
// A class whose hours the record changed fails like any other change of hours, and says so in a sentence of its own. The owner, December 29, 2026:
// "if the board corrects a class hour it should only be accounted for in new plans and new semesters", and such a change is "highly highly unlikely".
// The planner cannot do that yet. It shows the record's hours in every plan, a finished class too. So nothing changes hours for now: the board's
// page shows them and has no box. tests/old-plans/hours.json holds the hours every class of the record had on the day expected.json was made, and
// is here only so that the failure can say why. For one day, in version 78, this test let such a change through as a NOTE.
const fs = require('fs'), path = require('path');
const APP = process.env.APP || path.join(__dirname, '..', 'app'), DIR = process.env.OLD_PLANS || path.join(__dirname, 'old-plans');
const {PROGS, planOf} = require(path.join(APP, 'plan.js')), WANT = path.join(DIR, 'expected.json'), record = process.argv.includes('--record');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), sort = o => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a < b ? -1 : 1));
const THEN = fs.existsSync(path.join(DIR, 'hours.json')) ? JSON.parse(fs.readFileSync(path.join(DIR, 'hours.json'), 'utf8')).hours : {}, NOW = Object.fromEntries(PROGS.bme.DATA.required.map(c => [c.code, c.hrs])), NAMED = new Set(PROGS.bme.DATA.required.filter(c => c.title).map(c => c.code));

// What a student would see when the plan is open, worked out by the app's own code.
function look(raw) {
  const E = planOf(raw), p = E.clean(raw), all = E.every(p), cs = E.courses(p);
  return {degree: p.prog, now: p.now, live: p.live, end: p.end,
    classes: sort(Object.fromEntries(all.map(c => [c.id, {code: c.code, t: c.id in p.out ? 'list' : c.t, hrs: c.hrs, done: !!c.done, gone: c.gone || ''}]))),
    hours: cs.reduce((a, c) => a + (c.ft ? 0 : c.hrs), 0), grades: sort(p.grades), minors: p.minors, tags: sort(p.tags),
    work: p.work.map(w => w.kind + ' ' + w.t), problems: Object.keys(E.issues(cs)).sort(), season: cs.filter(c => c.wrong).map(c => c.id).sort(), p,
    // whether this is the BME degree, whose record hours.json is about. It is not kept in expected.json.
    bme: E === PROGS.bme};
}
const word = t => t === 'list' ? 'the list to place' : t === 0 ? 'the credit panel' : t % 1 ? 'the summer after semester ' + Math.floor(t) : 'semester ' + t;

function compare(was, is, bad, note) {
  if (is.degree !== was.degree) bad.push(`opened as a different degree, ${is.degree} and not ${was.degree}`);
  // The record gives this class other hours than on the day the plan was saved, the plan showed the record's hours then, and it shows the record's
  // hours now. That is the planner following the record, and it is still a failure: see the top of this file. It gets a sentence that says what is
  // asked for. Only a class the record names counts, and not one whose hours the student, a transcript or a minor's list gave (every() in app/plan.js).
  const own = code => !!(is.p.custom || {})[String(code).toUpperCase()] || !!PROGS.bme.MIN.courses[String(code).toUpperCase()], H = n => `${n} ${n === 1 ? 'hour' : 'hours'}`;
  const byRecord = (id, c, n) => is.bme && NAMED.has(id) && id in THEN && THEN[id] !== NOW[id] && c.hrs === THEN[id] && n.hrs === NOW[id] && (c.code === id || !own(c.code));
  for (const [id, c] of Object.entries(was.classes)) { const n = is.classes[id];
    if (!n) { bad.push(`lost ${c.code}, which was in ${word(c.t)}`); continue; }
    if (n.code !== c.code) bad.push(`${c.done ? 'changed a finished class: ' : ''}${c.code} turned into ${n.code}`);
    if (n.t !== c.t) bad.push(`${c.done ? 'changed a finished class: ' : ''}${c.code} moved from ${word(c.t)} to ${word(n.t)}`);
    if (n.hrs !== c.hrs) bad.push(byRecord(id, c, n) ? `${c.done ? 'changed a finished class: ' : ''}${c.code} shows ${H(n.hrs)} where it showed ${c.hrs}, because the record gives the class other hours now. A corrected hour is to count only in new plans and new semesters, and the planner cannot do that yet`
      : `${c.done ? 'changed a finished class: ' : ''}${c.code} went from ${H(c.hrs)} to ${n.hrs}`);
    if (n.done !== c.done || n.gone !== c.gone) bad.push(`${c.code} is no longer marked the way it was (finished, dropped or failed)`); }
  for (const id in is.classes) if (!was.classes[id]) bad.push(`gained ${is.classes[id].code}, which the student never had`);
  for (const k in was.grades) if (!same(was.grades[k], is.grades[k])) bad.push(`lost or changed the grade for ${was.grades[k].c}`);
  if (is.hours !== was.hours) bad.push(`total hours went from ${was.hours} to ${is.hours}`);
  if (is.now !== was.now || is.live !== was.live) bad.push('the current semester changed');
  const nm = k => (PROGS.bme.minorList.find(x => x.key === k) || {name: k.replace(/^x-/, '')}).name;
  for (const k of was.minors) if (!is.minors.includes(k)) bad.push(`lost the ${nm(k)} minor`);
  for (const [id, k] of Object.entries(was.tags)) if (is.tags[id] !== k) bad.push(`${(was.classes[id] || {}).code} is no longer marked for the ${nm(k)} minor`);
  if (!same(was.work, is.work)) bad.push('an internship or co-op changed');
  const more = (a, b) => b.filter(x => !a.includes(x)).map(id => is.classes[id] ? is.classes[id].code : id);
  if (more(was.problems, is.problems).length) note.push(`${was.problems.length ? 'has more problems' : 'was all set, now shows a problem'}: ${more(was.problems, is.problems).join(', ')}`);
  if (more(is.problems, was.problems).length) note.push(`a problem went away: ${more(is.problems, was.problems).join(', ')}`);
  if (more(was.season, is.season).length) note.push(`now sits in a season it does not run in: ${more(was.season, is.season).join(', ')}`);
  if (more(is.season, was.season).length) note.push(`no longer marked as a season it does not run in: ${more(is.season, was.season).join(', ')}`);
}

// Every plan in both forms. The browser form can hold more than one plan.
const plans = [];
for (const f of fs.readdirSync(path.join(DIR, 'browser')).sort()) { const t = fs.readFileSync(path.join(DIR, 'browser', f), 'utf8'), name = f.replace('.json', '');
  if (!t) continue; // a student who changed nothing has nothing saved, and gets the standard plan of the day
  for (const [i, x] of JSON.parse(t).plans.entries()) plans.push([`${name} (${x.name}, in the browser)`, `${name}#${i}`, () => x.p]); }
for (const f of fs.readdirSync(path.join(DIR, 'file')).sort()) plans.push([`${f.replace('.bmeplan.json', '')} (file)`, f, () => { const o = JSON.parse(fs.readFileSync(path.join(DIR, 'file', f), 'utf8')); if (o.app !== 'bme-planner' || !o.plan) throw Error('not a plan file'); return o.plan; }]);

const slim = ({p, bme, ...x}) => x, want = record ? {} : JSON.parse(fs.readFileSync(WANT, 'utf8'));
let bad = 0, notes = 0;
for (const [name, key, raw] of plans) { const no = [], note = []; let is;
  try { is = look(raw()); } catch (e) { console.error(`FAIL ${name}: does not open (${e.message})`); bad++; continue; }
  if (record) { want[key] = slim(is); continue; }
  if (!want[key]) { console.error(`FAIL ${name}: nothing in expected.json to check it against`); bad++; continue; }
  compare(want[key], is, no, note);
  // Saving it again and opening that must change nothing more.
  const again = look(JSON.parse(JSON.stringify(is.p))); if (!same(slim(is), slim(again))) no.push('it changes every time it is saved and opened');
  for (const x of no) console.error(`FAIL ${name}: ${x}`); for (const x of note) console.log(`NOTE ${name}: ${x}`);
  bad += no.length; notes += note.length; }
if (record) { fs.writeFileSync(WANT, JSON.stringify(want)); console.log(`wrote what ${plans.length} plans look like now`); process.exit(); }
if (Object.keys(want).length !== plans.length) { console.error(`FAIL there are ${plans.length} plans here and ${Object.keys(want).length} in expected.json, so some are missing`); bad++; }
console.log(bad ? `${bad} things went wrong in ${plans.length} old plans` : `all ${plans.length} old plans open the way they were${notes ? `, with ${notes} notes to read` : ''}`);
process.exit(bad ? 1 : 0);
