// Reads what Course Critique (critique.gatech.edu) has on every undergraduate class the planner can show, and writes tools/cc-recent.txt.
// Run it from a terminal that can reach the internet:   node tools/cc-read.js
// Then run   node tools/recent.js   and paste the four lines it prints over the old ones in app/plan.js. tests/test-recent.js fails until they agree.
// It needs Node 18 or newer and takes about three minutes. It reads one class at a time with a short pause, and writes the file only when every class was read.
//
// Course Critique's pages are drawn by a program in the browser, and that program reads one address for each class. DATA below is that address. If the site moves it,
// open any class page in a browser with the Network panel open and look for the request that ends in course?courseID= and the class.
//
// The site lists one row for each instructor, semester and class size, and it weights a row by class size. Both averages here are worked out the way its program works
// them out, with one change: a row with no grades on it is left out. The site's headline counts such a row as a zero. On December 25, 2026 that made its page for BMED 3410
// say 3.02 over 19 sections whose grades average 3.19. Every number this file makes was checked against the pages themselves that day. docs/UPDATING.md has the details.
const DATA = 'https://c4citk6s9k.execute-api.us-east-1.amazonaws.com/prod/data/course?courseID=';

// The weight the site gives a row, by its class size. A size it does not know counts 1 in a semester's average and is left out of the headline.
const W = {'very small (fewer than 10 students)': 5, 'small (10-20 students)': 15, 'mid-size (21-30 students)': 25, 'large (31-49 students)': 40, 'very large (50 students or more)': 50};
const size = r => String(r.class_size_group == null ? '' : r.class_size_group).toLowerCase(), graded = r => typeof r.GPA === 'number' && isFinite(r.GPA);
// Fall 2025 is later than Summer 2025, which is later than Spring 2025.
const order = t => { const [s, y] = String(t).trim().split(/\s+/), k = {Spring: 1, Summer: 2, Fall: 3}[s]; return k && isFinite(parseInt(y, 10)) ? parseInt(y, 10) * 10 + k : -Infinity; };

// The number at the top of a class's page. The site takes each instructor's average, leaves out an instructor whose average is under 2.00 to two places, and averages
// the rest, each weighted by class size. With zeros it is the site's own headline: a row with no grades counts as a zero. Without, that row is left out, which is the
// number the planner shows. The sums are done in the order the site does them, so both come out the same to the last place.
function headline(rows, zeros) {
  const by = new Map();
  for (const r of rows) { if (!r.instructor_name || !r.Term || !(size(r) in W) || !(zeros || graded(r))) continue; const g = graded(r) ? r.GPA : 0, d = W[size(r)], o = by.get(r.instructor_name); if (o) { o.g = (o.g * o.w + g * d) / (o.w + d); o.w += d; } else by.set(r.instructor_name, {g, w: d}); }
  let G = NaN, T = 0;
  for (const o of by.values()) { const v = +o.g.toFixed(2); if (!(v >= 2 && v <= 4)) continue; G = T ? (G * T + o.g * o.w) / (T + o.w) : o.g; T += o.w; }
  return G;
}

// Each semester's average the way the site's chart of a class over time works it out, with rows that have no grades left out. all counts every row of the semester.
function terms(rows) {
  const T = {};
  for (const r of rows) { const t = String(r.Term == null ? '' : r.Term).trim(); if (!t || !/\b\d{4}\b/.test(t)) continue; const o = T[t] = T[t] || {g: 0, w: 0, n: 0, all: 0}; o.all++; if (!graded(r)) continue; const u = size(r) in W ? W[size(r)] : 1; o.g = o.w ? (o.g * o.w + r.GPA * u) / (o.w + u) : r.GPA; o.w += u; o.n++; }
  return T;
}

// One line of tools/cc-recent.txt. The notes at the top of that file say how it is laid out.
function line(code, rows) {
  if (!rows.length) return code + '|none';
  const T = terms(rows), names = Object.keys(T).sort((a, b) => order(b) - order(a)), top = names.filter(t => /^(Fall|Spring) /.test(t) && T[t].n).slice(0, 3);
  const ours = headline(rows, false), site = headline(rows, true), n = rows.filter(graded).length, two = x => isFinite(x) ? x.toFixed(2) : 'x';
  if (!isFinite(ours)) return code + '|empty:' + rows.length;
  return [code, top.map(t => t[0] + t.split(/\s+/)[1] + ':' + +T[t].g.toFixed(3) + ':' + T[t].n).join(','), names[0], two(ours) + ':' + n].concat(two(site) !== two(ours) ? ['page ' + two(site) + ':' + (rows.length - n)] : []).join('|');
}

// The notes at the top of the file. day is the day of the read, written the way the planner prints it: December 25, 2026.
const head = day => [
  `# What Course Critique (critique.gatech.edu) has on every undergraduate class the planner can show, read ${day} with node tools/cc-read.js.`,
  '# One line a course page: code | up to three semesters, newest first, as SEMESTER:AVERAGE:SECTIONS | the newest semester of any kind on the page | AVERAGE:SECTIONS over all semesters',
  '# and, only where the site\'s own headline is a different number, | page HEADLINE:EMPTY. F2025 is Fall 2025 and S2025 is Spring 2025. Summers are left out of the three.',
  '# none means the site has no page for the class, and empty:N means a page whose N rows give no average.',
  '# Course Critique lists one row for each instructor, semester and class size, and weights a row by class size. Both averages are worked out the way its program works them',
  '# out, with one change: a row with no grades on it is left out. The site counts such a row as a zero, so its HEADLINE is lower than the grades of its own sections',
  '# for the classes that have the fifth part. EMPTY is how many such rows the page has. SECTIONS counts the rows with grades, which the site calls sections tracked.',
  '# The ring on a class card shows the mean of the semester averages. tests/test-recent.js works every table out again from this file and holds app/plan.js to it.'].join('\n');

// The planner's name for a spot that is two pages on Course Critique: CS 1301/1371, BMED 4602/4723, BIOS 1107+L.
const split = c => /^[A-Z]{2,4} \d{4}[A-Z]?\/\d{4}[A-Z]?$/.test(c) ? [c.split('/')[0], c.split(' ')[0] + ' ' + c.split('/')[1]] : /\+L$/.test(c) ? [c.slice(0, -2), c.slice(0, -2) + 'L'] : [c];
// Every class the planner can show a grade number for. Graduate classes are left out, because a masters plan shows none.
function pages() {
  const P = require('../app/plan.js').PROGS.bme, out = new Set();
  for (const c of [...Object.keys(P.LIST.c), ...Object.keys(P.MIN.courses), ...Object.keys(P.DEPTH), ...Object.keys(P.NAMES || {}), ...P.DATA.required.map(x => x.code)])
    for (const p of split(c)) if (/^[A-Z]{2,4} \d{4}[A-Z]?$/.test(p) && +p.split(' ')[1].slice(0, 4) < 6000) out.add(p);
  return [...out].sort();
}

async function main() {
  const fs = require('fs'), path = require('path'), wait = ms => new Promise(r => setTimeout(r, ms)), L = pages(), out = [];
  const day = new Date().toLocaleDateString('en-US', {year: 'numeric', month: 'long', day: 'numeric'});
  for (const [i, c] of L.entries()) {
    let rows = null;
    for (let k = 0; !rows; k++) { try { const r = await fetch(DATA + encodeURIComponent(c)); if (!r.ok) throw new Error('the site answered ' + r.status); rows = (await r.json()).raw || []; } catch (e) { if (k === 2) throw new Error(`${c} could not be read (${e.message}). Nothing was written. Run it again.`); await wait(1500); } }
    out.push(line(c, rows)); if (i % 25 === 24) process.stderr.write(`${i + 1} of ${L.length}\n`); await wait(150);
  }
  fs.writeFileSync(path.join(__dirname, 'cc-recent.txt'), head(day) + '\n' + out.join('\n') + '\n');
  console.log(`tools/cc-recent.txt holds ${L.length} classes, read ${day}. Now run node tools/recent.js.`);
}
if (typeof module !== 'undefined') { module.exports = {DATA, W, headline, terms, line, head, split, pages}; if (require.main === module) main().catch(e => { console.error(e.message); process.exit(1); }); }
