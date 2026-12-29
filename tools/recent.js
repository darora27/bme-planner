// Turns tools/cc-recent.txt, what was read off Course Critique, into the four lines app/plan.js keeps: CC, CCREAD, CC3 and CCP.
// Run it with `node tools/recent.js`. It prints the four lines. Paste each over the old one in app/plan.js. tests/test-recent.js fails until they agree.
// tools/cc-read.js makes the file, and the notes at the top of the file say how a line is laid out.
//
// CC is the average over all semesters, and the tier colors go by it. CC3 is the ring on a class card: a class gets a recent average when its newest fall or spring
// semester is one of the four newest on the whole site, and a semester counts when it is one of the six newest, so "recent" never means years ago. Six is as far back
// as the last three semesters of a class that runs once a year reach. A class that runs less often shows fewer semesters, not older ones. The ring is the mean of up
// to three semester averages, to two places, and the semesters are listed oldest first, the way the card says them. CCP holds the few classes whose page on Course Critique shows a different number over all semesters,
// with that number and how many rows with no grades the page counts as zeros. CCREAD is the day of the read, from the first line of the file.
const fs = require('fs'), path = require('path');
const FILE = path.join(__dirname, 'cc-recent.txt');
const full = t => (t[0] === 'F' ? 'Fall ' : 'Spring ') + t.slice(1), ord = t => +t.slice(1) * 10 + (t[0] === 'F' ? 3 : 1);
// The planner's name for a class when it is not the name of its page on Course Critique.
const ALSO = {'CS 1371': ['CS 1301/1371'], 'BMED 4602': ['BMED 4602/4723'], 'BIOS 1107': ['BIOS 1107+L'], 'BIOS 1108': ['BIOS 1108+L']};
function read(text) {
  const day = (text.match(/, read ([A-Z][a-z]+ \d{1,2}, 20\d\d) with/) || [])[1] || '', all = {}, recent = {}, page = {}, none = [];
  const rows = text.split(/\r?\n/).filter(l => l.trim() && !l.startsWith('#')).map(l => { const p = l.split('|').map(x => x.trim()); return p.length < 4 ? {code: p[0], no: p[1]} : {code: p[0], terms: p[1] ? p[1].split(',').map(x => { const [t, g, n] = x.split(':'); return {t, g: +g, n: +n}; }) : [], g: +p[3].split(':')[0], n: +p[3].split(':')[1], page: p[4] ? p[4].replace(/^page /, '').split(':').map(Number) : null}; });
  const newest = [...new Set(rows.flatMap(r => (r.terms || []).map(x => x.t)))].sort((a, b) => ord(b) - ord(a)), fresh = new Set(newest.slice(0, 4)), near = new Set(newest.slice(0, 6)), put = (o, k, v) => { o[k] = v; for (const a of ALSO[k] || []) o[a] = v; };
  for (const r of rows) { if (r.no) { none.push(r.code); continue; } put(all, r.code, r.g); if (r.page) put(page, r.code, r.page);
    const t = r.terms.filter(x => near.has(x.t)); if (t.length && fresh.has(t[0].t)) put(recent, r.code, [+(t.reduce((a, x) => a + x.g, 0) / t.length).toFixed(2), ...t.slice().reverse().map(x => full(x.t))]); }
  return {day, all, recent, page, none, rows, fresh: [...fresh], near: [...near]};
}
const keys = o => Object.keys(o).sort();
const write = o => ({
  CC: 'const CC = {' + keys(o.all).map(k => `'${k}': ${o.all[k].toFixed(2)}`).join(', ') + '};',
  CCREAD: `const CCREAD = '${o.day}';`,
  CC3: 'const CC3 = {' + keys(o.recent).map(k => `'${k}': [${o.recent[k][0].toFixed(2)}, ${o.recent[k].slice(1).map(t => `'${t}'`).join(', ')}]`).join(', ') + '};',
  CCP: 'const CCP = {' + keys(o.page).map(k => `'${k}': [${o.page[k][0].toFixed(2)}, ${o.page[k][1]}]`).join(', ') + '};'});
if (require.main === module) console.log(Object.values(write(read(fs.readFileSync(FILE, 'utf8')))).join('\n'));
module.exports = {read, write, ALSO};
