// Turns docs/class-ratings.csv, the sheet the owner and the board fill in, into app/ratings.js, the file the page reads.
// Run it with `npm run ratings`. It changes nothing unless every row it reads is whole and in range, and it says which row is not.
//
// The sheet: a "Rated by" row, a "When" row, a header row, then one row a class: class, name, time, complexity, useful.
// A row with all three numbers blank is a class nobody has rated yet and is skipped. A row with one or two numbers is a mistake.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), SHEET = path.join(ROOT, 'docs', 'class-ratings.csv'), OUT = path.join(ROOT, 'app', 'ratings.js');

// One line of a CSV file into its cells. Quotes hold a comma, and two quotes inside quotes are one quote.
function cells(line) { const out = []; let cur = '', q = false; for (let i = 0; i < line.length; i++) { const ch = line[i]; if (q) { if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; } else if (ch === '"') q = true; else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map(s => s.trim()); }

// Read the sheet. known(code) says whether a class is one the planner has. Returns {by, when, c} or throws with every problem named.
function read(text, known) {
  const rows = text.replace(/^\uFEFF/, '').split(/\r?\n/).map(cells).filter(r => r.some(Boolean)), out = {by: '', when: '', c: {}}, bad = [];
  for (const r of rows) {
    // A sheet saved from Excel or Google Sheets can leave a space at either end of a cell. That is not a mistake in the ratings, so it is trimmed away.
    const [a, b, t, i, u] = r.map(x => x.trim().replace(/\s+/g, ' '));
    if (/^rated by$/i.test(a)) { out.by = b || ''; continue; }
    if (/^when$/i.test(a)) { out.when = b || ''; continue; }
    if (/^class$/i.test(a)) continue;
    const n = [t, i, u].map(x => x === undefined || x === '' ? null : Number(x));
    if (n.every(x => x === null)) continue;
    if (!known(a)) { bad.push(`${a}: the planner has no class by that code.`); continue; }
    if (n.some(x => x === null)) { bad.push(`${a}: fill in all three numbers or none.`); continue; }
    if (n.some(x => !Number.isInteger(x) || x < 1 || x > 5)) { bad.push(`${a}: each number has to be a whole number from 1 to 5.`); continue; }
    if (out.c[a]) { bad.push(`${a}: listed twice.`); continue; }
    out.c[a] = {time: n[0], ideas: n[1], use: n[2]};
  }
  if (Object.keys(out.c).length && !out.by) bad.push('Rated by: say who rated, for example the BME Student Advisory Board.');
  if (Object.keys(out.c).length && !out.when) bad.push('When: say when they rated, for example Spring 2027.');
  if (bad.length) throw new Error('The ratings sheet has problems.\n  ' + bad.join('\n  '));
  return out;
}

// The file the page loads, with the same notes at the top every time.
const write = r => `// What students say about a class, in three parts, each from 1 to 5.
//   time:  how much time it takes
//   ideas: complexity, how hard the ideas are
//   use:   how useful it is for BME
// This is opinion, not an official fact, so the page always says who rated and when (by, when).
// A class with no entry shows no rating. Never fill one in from a guess. The numbers come from docs/class-ratings.csv through \`npm run ratings\`.
var RATINGS = ${JSON.stringify({by: r.by, when: r.when, c: Object.fromEntries(Object.keys(r.c).sort().map(k => [k, r.c[k]]))})};
if (typeof module !== 'undefined') module.exports = RATINGS;
`;

if (require.main === module) {
  const P = require(path.join(ROOT, 'app', 'plan.js')).PROGS.bme, known = code => !!P.info(code) || P.DATA.required.some(c => c.code === code);
  try { const r = read(fs.readFileSync(SHEET, 'utf8'), known); fs.writeFileSync(OUT, write(r)); console.log(`${Object.keys(r.c).length} classes rated${r.by ? ', by ' + r.by : ''}. app/ratings.js is up to date. Run npm test before you publish.`); }
  catch (e) { console.error(e.message); process.exit(1); }
}
module.exports = {cells, read, write};
