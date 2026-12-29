// Student ratings of classes: three scores from 1 to 5 that sit beside the average GPA at the top of a class card.
// They are opinion, so they are kept apart from the catalog, say who gave them, and are never made up.
// The owner and the board fill in docs/class-ratings.csv. tools/ratings.js turns it into app/ratings.js, which the page reads.
const fs = require('fs'), path = require('path'), A = require('assert');
const ROOT = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const P = require('../app/plan.js').PROGS.bme, R = require('../app/ratings.js'), T = require('../tools/ratings.js');
const known = code => !!P.info(code) || P.DATA.required.some(c => c.code === code), whole = v => Number.isInteger(v) && v >= 1 && v <= 5;

// ---------- the file the page reads
A.ok(R && typeof R.c === 'object' && typeof R.by === 'string' && typeof R.when === 'string', 'app/ratings.js should hold by, when and c.');
for (const code in R.c) { const r = R.c[code]; A.ok(known(code), `${code} is rated, and the planner has no class by that code.`); A.ok(whole(r.time) && whole(r.ideas) && whole(r.use), `${code}: time, ideas and use each have to be a whole number from 1 to 5.`); A.deepStrictEqual(Object.keys(r).sort(), ['ideas', 'time', 'use'], `${code}: a rating holds time, ideas and use and nothing else.`); }
if (Object.keys(R.c).length) A.ok(R.by && R.when, 'Ratings are opinion, so the file has to say who rated and when.');
// It is made from the sheet and from nothing else. Editing one without the other fails here.
const sheet = read('docs/class-ratings.csv');
A.strictEqual(read('app/ratings.js'), T.write(T.read(sheet, known)), 'app/ratings.js does not match docs/class-ratings.csv. Run npm run ratings.');

// ---------- the sheet lists the classes every BME student takes, and only those
// The owner: "we can only really do like the SAB ratings for the ones that everyone has taken or will take", the classes needed to graduate, "all the maths" included.
// "all the other depth elective and minor stuff is kind of beyond our scope". An elective spot is not a class, so it is not on the sheet either.
{ const listed = sheet.split(/\r?\n/).map(l => T.cells(l)[0]).filter(x => x && !/^(rated by|when|class)$/i.test(x)), need = P.DATA.required.filter(c => !/Elective|Social Science|Humanities|Poli Sci/.test(c.code)).map(c => c.code);
  A.deepStrictEqual(listed.slice().sort(), need.slice().sort(), 'The ratings sheet should list every class the degree requires and nothing else.');
  A.ok(need.some(c => /^MATH /.test(c)) && need.some(c => /^BMED /.test(c)), 'The required classes should include the maths as well as the BME classes.'); }

// ---------- reading a sheet
const head = 'Rated by,The board\nWhen,Spring 2027\nClass,Name,Time,Ideas,Useful\n';
A.deepStrictEqual(T.read(head + 'BMED 2110,Conservation Principles in BME,4,3,5\nBMED 3100,Systems Physiology,,,\n', known), {by: 'The board', when: 'Spring 2027', c: {'BMED 2110': {time: 4, ideas: 3, use: 5}}}, 'A whole row is a rating, and a row with no numbers is a class nobody has rated yet.');
A.deepStrictEqual(T.read(head + '"BMED 2110","A name, with a comma",1,2,3\r\n', known).c, {'BMED 2110': {time: 1, ideas: 2, use: 3}}, 'Quotes, commas inside a name and Windows line ends should all read fine.');
// A sheet that went through Excel or Google Sheets on the way: a mark at the very start of the file, spaces at the ends of cells, empty cells trailing every row.
A.deepStrictEqual(T.read('\uFEFFRated by, The board ,,,\r\nWhen,Spring 2027,,,\r\nClass,Name,Time,Ideas,Useful\r\n BMED 2110 ,x, 4 ,3,5 ,,\r\nBMED  3100,x,2,2,2\r\n', known), {by: 'The board', when: 'Spring 2027', c: {'BMED 2110': {time: 4, ideas: 3, use: 5}, 'BMED 3100': {time: 2, ideas: 2, use: 2}}}, 'Spaces around a cell and the extras a spreadsheet adds should not stop a sheet from reading.');
const fails = (rows, say, h = head) => A.throws(() => T.read(h + rows, known), e => e.message.includes(say), `This sheet should be refused: ${rows.trim()}`);
fails('BMED 2110,x,4,,5\n', 'fill in all three numbers or none');
fails('BMED 2110,x,4,3,6\n', 'whole number from 1 to 5');
fails('BMED 2110,x,4,3.5,5\n', 'whole number from 1 to 5');
fails('BMED 2110,x,0,3,5\n', 'whole number from 1 to 5');
fails('BMED 9999,x,4,3,5\n', 'no class by that code');
fails('BMED 2110,x,4,3,5\nBMED 2110,x,4,3,5\n', 'listed twice');
fails('BMED 2110,x,4,3,5\n', 'say who rated', 'Rated by,\nWhen,Spring 2027\nClass,Name,Time,Ideas,Useful\n');
fails('BMED 2110,x,4,3,5\n', 'say when they rated', 'Rated by,The board\nWhen,\nClass,Name,Time,Ideas,Useful\n');
// An empty sheet is fine and rates nothing.
A.deepStrictEqual(T.read('Rated by,\nWhen,\nClass,Name,Time,Ideas,Useful\nBMED 2110,x,,,\n', known), {by: '', when: '', c: {}});

// ---------- the page
const ui = read('app/ui.js'), html = read('app/index.html');
A.ok(html.indexOf('<script src="ratings.js">') > 0 && html.indexOf('<script src="ratings.js">') < html.indexOf('<script src="ui.js">'), 'index.html should load ratings.js before ui.js.');
A.ok(ui.includes('const g = Plan.gpa(code), r = rated(code); if (!g && !r) return \'\';'), 'The profile should show the GPA the tiers use and the ratings from ratings.js, and nothing when a class has neither.');
A.ok(ui.includes('return r && ok(r.time) && ok(r.ideas) && ok(r.use) ? r : null;'), 'A rating that is not three whole numbers from 1 to 5 should not be shown at all.');
// Whose ratings they are used to be a sentence under About this class on every card. The owner took it off on December 24, 2026: "that is just going to be understood already
// since this is a bmedSAB tool". How it works still says it once, so this looks for it there and for nothing of it on the card.
A.ok(ui.includes('are student ratings from 1 to 5, by ${esc(RATINGS.by)}') && ui.includes("' + ratedNote() + '"), 'How it works should say once that the three scores are student ratings and who gave them.');
A.ok(!ui.includes('ratedBy('), 'The sentence about whose ratings they are is back on the class card. The owner took it off.');
A.ok(ui.includes("'Complexity'") && !ui.includes("'Hard ideas'"), 'The second score is called Complexity. The owner chose that word over Hard ideas on December 24, 2026.');
console.log('ok');
