// The grade numbers on a class: the average over all semesters, and the GPA ring, the average of the three most recent fall and spring semesters on Course Critique.
// Run with node tests/test-recent.js
//
// The owner, December 24, 2026: "it would be better if it was an average of GPAs for the class from the three most recent non summer semesters", with the average over
// all semesters kept in the sentence that says where it comes from. He picked the label Recent GPA and kept the tier colors on the average over all semesters.
// The owner, December 25, 2026, with a picture of ID 2202 saying 3.64 from 2014 to 2017: "why are certain courses using old GPA data when theres new data that exist on
// course critique". Until that day only the classes the planner places itself had been read off Course Critique. Now every undergraduate class it can show is read by
// tools/cc-read.js into tools/cc-recent.txt. This file works every table out again from that file and holds app/plan.js to it.
const fs = require('fs'), path = require('path'), A = require('assert');
const ROOT = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const P = require('../app/plan.js').PROGS.bme, T = require('../tools/recent.js'), R = require('../tools/cc-read.js');
const txt = read('tools/cc-recent.txt'), table = T.read(txt), made = T.write(table), src = read('app/plan.js'), ui = read('app/ui.js');

// ---------- the four lines in plan.js are the ones the tool makes from the file, to the letter
for (const k of ['CC', 'CCREAD', 'CC3', 'CCP']) A.ok(src.includes('  ' + made[k] + '\n'), `${k} in app/plan.js does not match tools/cc-recent.txt. Run node tools/recent.js and paste what it prints.`);
A.strictEqual(P.ccRead, table.day, 'The day every card prints should be the day in the first line of tools/cc-recent.txt.');
A.ok(/^(January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}, 20\d\d$/.test(P.ccRead));
// Some checks below hold numbers that were looked at on the pages themselves on one day. They run while the file is that day's read. After a new read, look at a few
// pages by eye, write what they say here the same way, and move this date.
const SAME_DAY = table.day === 'December 25, 2026';

// ---------- every class the planner can show a grade number for was read, and no other
A.deepStrictEqual(table.rows.map(r => r.code), R.pages(), 'tools/cc-recent.txt should hold one line for every undergraduate class the planner can show, in order. Run node tools/cc-read.js.');
A.ok(table.rows.length > 450 && !table.rows.some(r => /^[A-Z]+ [6-9]/.test(r.code)), 'Graduate classes are not read: a masters plan shows no grade numbers.');

// ---------- nothing shows a number from 2014 to 2017 any more
// Until December 25, 2026 a class that had not been read off Course Critique showed the average in listings.js (g) and was marked older. With one of those back, the page
// would mark a class older and no sentence would say what that means: "Older means 2014 to 2017." came off the Tiers card and the note on a minor that day.
for (const c of Object.keys(P.LIST.c)) A.ok(P.onCC(c) || !P.gpa(c), `${c} shows ${P.gpa(c)} from 2014 to 2017. Read it off Course Critique with node tools/cc-read.js.`);
A.ok(!ui.includes('Older means 2014 to 2017'), 'Nothing is marked older, so no sentence should explain the mark.');
if (SAME_DAY) A.strictEqual(P.gpa('ID 2202'), 3.69, 'ID 2202 is 3.69 on Course Critique. It said 3.64 from 2014 to 2017 in the picture the owner sent.');

// ---------- every line of the file, worked out again by hand
const full = t => (t[0] === 'F' ? 'Fall ' : 'Spring ') + t.slice(1), rows = txt.split(/\r?\n/).filter(l => l.trim() && !l.startsWith('#'));
const sorted = [...new Set(rows.flatMap(l => (l.split('|')[1] || '').split(',').map(x => x.split(':')[0]).filter(x => /^[FS]20/.test(x))))].sort((a, b) => (+b.slice(1) * 10 + (b[0] === 'F' ? 3 : 1)) - (+a.slice(1) * 10 + (a[0] === 'F' ? 3 : 1)));
// A class has a recent average when its newest fall or spring is one of the four newest on the site. A semester counts when it is one of the six newest, which is as far
// back as the last three semesters of a class that runs once a year reach. Added December 25, 2026, when classes that run every few years were read for the first time:
// HTS 3020 ran in Fall 2025 and, before that, in 2013, and a ring that says Recent GPA should not be an average with 2013 in it.
const newest = sorted.slice(0, 4), near = sorted.slice(0, 6);
let withRing = 0, without = [], blank = [];
for (const l of rows) { const p = l.split('|'), code = p[0];
  if (p.length < 4) { A.ok(/^(none|empty:\d+)$/.test(p[1]), `${code}: a line with no average says none or empty and how many rows.`); A.strictEqual(P.gpa(code), 0, `${code} has no grades on Course Critique and should show no number.`); A.strictEqual(P.recent(code), null); blank.push(code); continue; }
  const all3 = p[1] ? p[1].split(',').map(x => x.split(':')) : [], t = all3.filter(x => near.includes(x[0])), [g, n] = p[3].split(':'), r = P.recent(code);
  A.ok(all3.length <= 3 && all3.every(x => /^[FS]20\d\d$/.test(x[0]) && +x[1] > 0 && +x[1] <= 4 && +x[2] >= 1), `${code}: a line is three semesters or fewer, each with an average and a count.`);
  A.ok(/^\d\.\d\d$/.test(g) && +g >= 1 && +g <= 4 && +n >= 1, `${code}: the fourth part is the average over all semesters, to two places, and how many sections have grades.`);
  A.strictEqual(P.gpa(code), +g, `${code} should show ${g} over all semesters.`); A.ok(P.onCC(code));
  if (p[4]) { const [pg, e] = p[4].replace(/^page /, '').split(':'); A.ok(/^page \d\.\d\d:\d+$/.test(p[4]) && +pg < +g && +e >= 1, `${code}: the fifth part is the number on the site's own page, which is lower, and how many rows with no grades it counts.`); A.deepStrictEqual(P.ccPage(code), {g: +pg, empty: +e}); }
  else A.strictEqual(P.ccPage(code), null, `${code}: the page on Course Critique shows the same number, so the hover has nothing to add.`);
  if (!t.length || !newest.includes(t[0][0])) { A.strictEqual(r, null, `${code} last ran in a fall or spring ${all3.length ? 'in ' + full(all3[0][0]) : 'never'}. That is not recent, so it should keep the average over all semesters in its ring.`); without.push(code); continue; }
  withRing++; const mean = t.reduce((a, x) => a + +x[1], 0) / t.length;
  A.ok(r && Math.abs(r.g - mean) <= .0051, `${code}: the ring should be ${mean.toFixed(3)} to two places, and it is ${r && r.g}.`);
  A.deepStrictEqual(r.terms, t.map(x => full(x[0])).reverse(), `${code}: the card should name the semesters the ring is, oldest first.`); }
if (SAME_DAY) A.deepStrictEqual(near, ['F2025', 'S2025', 'F2024', 'S2024', 'F2023', 'S2023']);
A.ok(withRing > 400 && without.includes('BMED 4750'), 'Most classes have a recent average, and BMED 4750, which last ran in 2018, does not.');
if (SAME_DAY) A.ok(without.includes('KOR 3692'), 'KOR 3692 only runs in summer, so it has no recent average.');
if (SAME_DAY) A.deepStrictEqual(blank, ['BMED 4478', 'BMED 4698', 'BMED 4775', 'BMED 4787', 'CEE 3090', 'ECE 2028', 'ECE 4258', 'HTS 3066', 'NEUR 3231', 'NEUR 4238'], 'The classes with no grades on Course Critique on the day of the read.');

// ---------- the numbers this was checked against by eye on the day
// The first three were looked at on December 24, 2026, when a semester with one instructor was all that was checked.
if (SAME_DAY) A.deepStrictEqual(P.recent('BMED 2110'), {g: 3.41, terms: ['Fall 2024', 'Spring 2025', 'Fall 2025']});
if (SAME_DAY) A.deepStrictEqual(P.recent('BMED 3100'), {g: 3.42, terms: ['Fall 2024', 'Spring 2025', 'Fall 2025']});
if (SAME_DAY) A.deepStrictEqual(P.recent('BMED 3231'), {g: 3.65, terms: ['Fall 2024']}, 'A class with one recent semester shows that one.');
A.deepStrictEqual(P.recent('CS 1301/1371'), P.recent('CS 1371'), 'CS 1301/1371 takes the ring of CS 1371, the way its average over all semesters does.');
A.deepStrictEqual(P.recent('BMED 4602/4723'), P.recent('BMED 4602')); A.strictEqual(P.gpa('BMED 4602/4723'), P.gpa('BMED 4602')); A.strictEqual(P.gpa('BIOS 1107+L'), P.gpa('BIOS 1107'));
A.strictEqual(P.recent('ENGL 9999'), null);
if (SAME_DAY) { A.deepStrictEqual(P.recent('HTS 3020'), {g: 4, terms: ['Fall 2025']}, 'HTS 3020 ran in Fall 2025 and in 2013. Its ring is Fall 2025 alone.'); A.deepStrictEqual(P.recent('BMED 3500').terms, ['Fall 2023', 'Fall 2024', 'Fall 2025'], 'A class that runs every fall still shows its last three falls.'); A.deepStrictEqual(P.recent('BMED 4500'), {g: 3.58, terms: ['Spring 2024']}); }
// The number at the top of each of these pages and its count of sections, read off the page itself in a browser on December 25, 2026. They are the classes that test
// the hard parts of how the site works its number out: an instructor it leaves out, a size it does not know, one semester, summers only.
const SEEN = {'ID 2202': [3.69, 96], 'ENGL 1101': [3.69, 863], 'MATH 1551': [2.87, 160], 'BMED 3410': [3.02, 19], 'BMED 4786': [4.00, 1], 'LMC 3520': [3.59, 4], 'HTS 3068': [3.47, 36], 'PHIL 3050': [3.64, 15], 'BMED 4803': [3.70, 66],
  'BMED 4853': [3.29, 14], 'BMED 4500': [3.62, 7], 'MSE 4793': [3.28, 19], 'PSYC 2270': [3.60, 25], 'PUBP 3000': [3.47, 37], 'MUSI 3630': [3.88, 45], 'CHIN 1002': [3.74, 110], 'BMED 4699': [3.94, 1645], 'INTA 3102': [3.15, 8], 'HTS 2041': [3.49, 37],
  'JAPN 2001': [3.67, 90], 'ECON 2106': [3.34, 168], 'LMC 2500': [3.69, 62], 'KOR 3692': [3.94, 11], 'SPAN 3500': [4.00, 3], 'HTS 3086': [3.51, 15]};
if (SAME_DAY) for (const [c, [g, n]] of Object.entries(SEEN)) { const r = table.rows.find(x => x.code === c); A.strictEqual(r.page ? r.page[0] : r.g, g, `${c}: the page said ${g}.`); A.strictEqual(r.n, n, `${c}: the page said ${n} sections tracked.`); }
// The 94 numbers read off the pages by eye on December 19 and 24, 2026, before any tool. Today's read gives the same number for the page of every one of them.
const BYEYE = {'MATH 1551': 2.87, 'MATH 1552': 2.90, 'CS 1371': 2.92, 'CS 1301': 3.23, 'PHYS 2212': 2.93, 'BMED 3310': 2.94, 'PHYS 2211': 2.97, 'CHEM 1211K': 3.00, 'BMED 3100': 3.02, 'BMED 3410': 3.02, 'MATH 1553': 3.11, 'MATH 2551': 3.11, 'BMED 3520': 3.15, 'CHEM 1315': 3.18, 'COE 2001': 3.19, 'MSE 2001': 3.24, 'BMED 3600': 3.28, 'MATH 2552': 3.30, 'ECE 3741': 3.36, 'ECE 3710': 3.44, 'BMED 4602': 3.48, 'BMED 2400': 3.55, 'BMED 2110': 3.57, 'BMED 3110': 3.61, 'BMED 3610': 3.66, 'BMED 2310': 3.67, 'ENGL 1101': 3.69, 'ENGL 1102': 3.75, 'BMED 2250': 3.78, 'APPH 1040': 3.79, 'BMED 1000': 3.89, 'BMED 4000': 3.89,
  'BMED 3201': 3.97, 'BMED 3211': 3.56, 'BMED 3231': 3.78, 'BMED 3500': 3.76, 'BMED 4739': 3.26, 'BMED 4740': 3.95, 'BMED 4750': 3.08, 'BMED 4751': 3.06, 'BMED 4757': 3.45, 'BMED 4758': 3.20, 'BMED 4781': 3.51, 'BMED 4783': 3.87, 'BMED 4784': 3.67, 'ECE 2026': 3.03, 'CHEM 2311': 3.08,
  'MGT 3000': 3.26, 'MGT 3062': 3.42, 'MGT 3078': 3.51, 'MGT 3300': 3.47, 'MGT 3743': 3.73, 'MGT 3744': 3.85, 'MGT 4741': 3.96, 'MGT 4742': 3.91, 'ECE 4252': 3.82, 'CHBE 4745': 3.96, 'ME 4710': 3.58, 'ISYE 4600': 3.88, 'PHIL 3101': 3.89, 'ECON 4161': 3.30, 'INTA 2040': 3.53, 'LING 3100': 3.89, 'ME 4451': 3.68, 'CHEM 2312': 3.03, 'CHEM 3511': 3.25, 'CHEM 3521': 3.41, 'BIOS 1107': 3.49, 'BIOS 1108': 3.59, 'CHEM 1212K': 3.15, 'CHEM 2380': 3.56, 'PSYC 1101': 3.46, 'SOC 1101': 3.54, 'CS 1331': 3.04, 'CS 1332': 2.95, 'CS 2110': 3.05, 'CS 3600': 3.51, 'CS 3790': 3.58, 'CS 3630': 3.68, 'CS 4641': 3.62, 'CS 4635': 3.50, 'CS 4476': 3.65, 'CS 2340': 3.86, 'CS 2050': 3.03, 'CS 3510': 3.25, 'CS 4460': 3.34, 'MATH 3012': 3.05, 'MSE 3001': 2.76, 'MSE 3005': 3.34, 'MSE 3015': 3.42, 'ECE 3550': 3.13, 'ME 2202': 2.85, 'ME 4452': 3.44};
if (SAME_DAY) for (const [c, g] of Object.entries(BYEYE)) { const r = table.rows.find(x => x.code === c); A.strictEqual(r.page ? r.page[0] : r.g, g, `${c}: the page said ${g} on December 24, 2026.`); }

// ---------- a row with no grades is left out, and the hover says what the page shows
// BMED 3410 on December 25, 2026: the page says 3.02 and 19 sections tracked. Two more rows have no grades, the site counts them as zeros, and the 19 average 3.19.
if (SAME_DAY) { A.strictEqual(P.gpa('BMED 3410'), 3.19); A.deepStrictEqual(P.ccPage('BMED 3410'), {g: 3.02, empty: 2}); }
if (SAME_DAY) A.strictEqual(Object.keys(table.page).length, 16, 'Sixteen classes had a page that showed a lower number on the day of the read.');
A.ok(ui.includes("Course Critique's own page says ${q.g.toFixed(2)}, because it counts ${q.empty === 1 ? '1 section with no grades as a zero' : q.empty + ' sections with no grades as zeros'}."), 'Where the page shows another number, the hover should say which and why.');
// Made up rows, worked by hand. Instructor A: 3.0 in a very large class (50) and 4.0 in a small one (15), so 210 / 65 = 3.231. B: one row with no grades and a 3.5,
// both mid-size (25). The planner leaves the empty row out, so B is 3.5 and the class is (210 + 87.5) / 90 = 3.31. The site counts it as a zero, so B is 1.75, under
// 2.00, and the site leaves B out: 3.23. C has a size the site does not know and D averages under 2.00, so neither is in the headline, and both are in their semester.
const big = 'Very Large (50 students or more)', small = 'Small (10-20 students)', row = (instructor_name, Term, class_size_group, GPA) => ({instructor_name, Term, class_size_group, GPA});
const MADE = [row('A', 'Fall 2025', big, 3.0), row('A', 'Fall 2025', small, 4.0), row('B', 'Spring 2025', 'Mid-Size (21-30 students)', null), row('B', 'Spring 2025', 'Mid-size (21-30 students)', 3.5), row('C', 'Summer 2025', null, 2.0), row('D', 'Fall 2024', small, 1.5)];
A.strictEqual(R.line('MADE 1000', MADE), 'MADE 1000|F2025:3.231:2,S2025:3.5:1,F2024:1.5:1|Fall 2025|3.31:5|page 3.23:1');
A.strictEqual(R.line('MADE 1001', []), 'MADE 1001|none'); A.strictEqual(R.line('MADE 1002', [row('B', 'Spring 2025', small, null), row('C', 'Fall 2025', null, 3.0)]), 'MADE 1002|empty:2');
A.deepStrictEqual(R.split('CS 1301/1371'), ['CS 1301', 'CS 1371']); A.deepStrictEqual(R.split('BIOS 1107+L'), ['BIOS 1107', 'BIOS 1107L']); A.ok(R.pages().includes('BMED 4723') && !R.pages().includes('BMED 6501'));

// ---------- tiers, lists and the estimate still go by the average over all semesters
if (SAME_DAY) A.strictEqual(P.gpa('BMED 3100'), 3.02);
// BMED 2400 is 3.64 lately and 3.55 over all semesters, BMED 3100 3.42 and 3.02. Each color goes by the average over all semesters: the owner kept the tier color on all time.
A.ok(P.recent('BMED 3100').g - P.gpa('BMED 3100') > .3); A.strictEqual(P.tier('BMED 3100'), 1, 'BMED 3100 is 3.42 lately and 3.02 over all semesters. Its tier goes by 3.02.');
A.ok(!/tier = code => \{[^}]*recent/.test(src), 'tier() reads the recent average. It should read the average over all semesters.');

// ---------- the page says which is which
// Changed on purpose on December 25, 2026: the sentence left the card at the owner's word ("i can just assume its recent") and is what the ring says to a resting mouse,
// so the ring is handed it (from).
A.ok(ui.includes("ring(rc.g, 4, 'Recent GPA', rc.g.toFixed(2), `Recent GPA ${rc.g.toFixed(2)}`, from)"), 'A ring that shows the recent average should say Recent GPA, and say where it is from when the mouse rests on it.');
A.ok(ui.includes('Over all semesters it is ${gpaWords(code)}. Both are on Course Critique, read ${Plan.ccRead}.'), 'The sentence should give the average over all semesters beside the recent one, and say where and when both were read.');
console.log('ok');
