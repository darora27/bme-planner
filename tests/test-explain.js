require('./kept.js'); // the program is tested on the kept copy of the records, not on today's. tests/kept.js says why.
// What the planner says about its own choices has to be true of what it does.
// Testers asked what picking an interest changes, how many hours to take, why Optimize puts a class where it does, and for an example plan.
// Each answer is a sentence on the page. These tests tie every one of those sentences to the code or the catalog it speaks for.
const fs = require('fs'), path = require('path'), A = require('assert');
const PL = require('../app/plan.js'), O = require('../app/optimize.js');
const P = PL.PROGS.bme, src = f => fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8'), ui = src('ui.js'), opt = src('optimize.js');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ---------- what an interest leans toward
const fresh = P.fresh(), before = JSON.stringify(fresh);
for (const k of Object.keys(O.LIKES)) {
  const r = O.leans(fresh, k, k, true);
  // Every class it names is one rank() would hand best() for a spot that is open, with this interest counted.
  for (const c of r.classes) {
    A.ok(O.pool(c.kind, fresh).includes(c.code), `${c.code} is named for ${O.LIKES[k]} but is not in the ${c.kind} list.`);
    A.ok((P.LIST.c[c.code].k || '').includes(k), `${c.code} is named for ${O.LIKES[k]} but the class list does not mark it for that.`);
    A.ok(P.openSlots(fresh, c.kind).length, `${c.code} is named for a ${c.kind} spot, and the plan has none open.`);
    A.ok(c.title, `${c.code} has no name to show.`);
  }
  A.strictEqual(new Set(r.classes.map(c => c.code)).size, r.classes.length, 'A class should be named once for an interest.');
  // And it works the other way: an elective best() picks because it fits this interest is one of the classes named.
  const b = O.best(fresh, {likes: k, minor: 'none', aim: 'time', max: 16, med: false}), fits = 'It fits ' + O.LIKES[k].toLowerCase().replace('ai ', 'AI ') + '.';
  A.ok(b, 'Optimize could not build a plan from the official one.');
  for (const id in b.p.sug) if (b.p.sug[id] === fits) A.ok(r.classes.some(c => c.code === b.p.pick[id]), `Optimize picked ${b.p.pick[id]} because it fits ${O.LIKES[k]}, but the line under that choice would not have named it.`);
  // A minor is only named when the student lets it pick one, and only one tied to this interest that it can lay out.
  A.deepStrictEqual(O.leans(fresh, k, k, false).minors, [], 'With no minor asked for, no minor should be named.');
  for (const m of r.minors) A.ok(O.MINOR[m.key].includes(k) && P.minorList.find(x => x.key === m.key).path && m.name, `${m.key} is named for ${O.LIKES[k]} and should not be.`);
  // When it really adds a minor tied to this interest, that minor was one of the ones named.
  const pick = O.best(fresh, {likes: k, minor: 'pick', aim: 'time', max: 16, med: false});
  if (pick.minor && O.MINOR[pick.minor].includes(k)) A.ok(r.minors.some(m => m.key === pick.minor), `Optimize added the ${pick.minor} minor for ${O.LIKES[k]}, but the line under that choice would not have named it.`);
}
A.strictEqual(JSON.stringify(fresh), before, 'Asking what an interest leans toward must not change the plan.');
// It leaves nothing behind that changes the next build.
{ const a = O.best(fresh, {likes: 'd', minor: 'none', aim: 'time', max: 16, med: false}); O.leans(a.p, 's', 'sd', true); const b = O.best(fresh, {likes: 'd', minor: 'none', aim: 'time', max: 16, med: false}); A.ok(same(a.p, b.p), 'Asking what an interest leans toward changed the next plan Optimize built.'); }
// The masters programs have the same question. It answers for them too, and never names a minor.
for (const g of ['mbid', 'bmems', 'msa']) for (const k of Object.keys(O.OPTS[g].LIKES)) { const r = O.OPTS[g].leans(PL.PROGS[g].fresh(), k, k, true); A.ok(Array.isArray(r.classes) && same(r.minors, []), `${g} should answer what ${k} leans toward, with no minor.`); }
// The page asks leans() and does not keep a list of its own.
// Since December 26, 2026 a BME plan is asked in Build, and only a masters plan still has a question before Optimize.
A.ok(ui.includes('Optimize.leans(p, k, likes, true)') && ui.includes('${leanNow()}'), 'Build should say what each picked interest leans toward, from Optimize.leans().');
A.ok(ui.includes('Optimize.leans(p, k, oq.likes, pick)') && ui.includes('${leanLines()}'), 'The masters question should say what each picked interest leans toward, from Optimize.leans().');

// ---------- a minor the student names, and pre-med with a minor on top
// The owner: "what is your minor if you are or even are not going to med school". Every minor Optimize can lay out has to come out as a plan with nothing out of order.
{ const lay = P.minorList.filter(x => x.path && x.key !== 'premed'), med = new Set(P.minorList.find(x => x.key === 'premed').path); A.ok(lay.length >= 6, 'There should be six minors or more that Optimize can lay out.');
  for (const d of lay) for (const isMed of [false, true]) { const r = O.best(fresh, {likes: '', minor: d.key, aim: 'time', max: 16, med: isMed}), tag = `${isMed ? 'pre-med with ' : ''}${d.name}`; A.ok(r, `Optimize could not build a plan for ${tag}.`);
    const cs = P.courses(r.p); A.deepStrictEqual(Object.keys(P.issues(cs)), [], `${tag}: classes out of order.`); A.deepStrictEqual(Object.keys(r.p.out), [], `${tag}: classes left unplaced.`);
    A.ok(r.p.minors.includes(d.key) && (!isMed || r.p.minors.includes('premed')), `${tag}: the plan should carry what was asked for.`);
    if (isMed) A.ok(P.minor(r.p, 'premed').done, `${tag}: the pre-med classes should all be in.`); else if (d.key !== 'mse') A.ok(P.minor(r.p, d.key).done, `${d.name}: asked for alone, the minor should be whole.`);
    // Materials is one class short on purpose. MSE 4325 has not run since at least Spring 2023, so it is off the path, and the spot it had stays open for the student.
    else { A.strictEqual(P.minor(r.p, 'mse').got, 12, 'Materials should come out at 12 of 15 hours.'); A.ok(cs.some(c => c.id.startsWith('Breadth') && !c.filled), 'Materials: one breadth spot should stay open for the class that finishes it.'); A.ok(!cs.some(c => c.code === 'MSE 4325'), 'MSE 4325 should not be placed by Optimize.'); }
    // Each class keeps the reason it was added for.
    for (const id in r.p.sug) { if (r.p.sug[id] === 'Med schools ask for it.') A.ok(med.has(r.p.pick[id]), `${tag}: ${r.p.pick[id]} says med schools ask for it, and it is not a pre-med class.`); if (r.p.sug[id] === 'It counts toward the minor.') A.ok(d.path.includes(r.p.pick[id]), `${tag}: ${r.p.pick[id]} says it counts toward the minor, and it is not one of its classes.`); }
    // The answers are kept as the student gave them. The area a minor leans the other electives toward is worked out again each time, not saved as if the student had picked it.
    A.deepStrictEqual(r.p.pref, {likes: '', minor: d.key, aim: 'time', max: 16, med: isMed}, `${tag}: the plan should remember the answers as given.`); }
  // With no minor named and none asked for, none is added.
  A.deepStrictEqual(O.best(fresh, {likes: 's', minor: 'none', aim: 'time', max: 16, med: false}).p.minors, [], 'No minor was asked for, so none should be added.');
  A.ok(ui.includes("minor: lay ? lay.key : 'none'") && !ui.includes('Pick one for me'), 'Optimize should only ever be handed a minor the student put on the plan.'); }

// ---------- hours in the official plan
{ const h = {}; for (const c of P.courses(P.fresh())) if (c.t >= 1 && c.t % 1 === 0 && !c.gone) h[c.t] = (h[c.t] || 0) + c.hrs; const v = Object.values(h);
  A.deepStrictEqual(P.stdHours(), [Math.min(...v), Math.max(...v)], 'stdHours() should be the fewest and the most hours in a semester of the official plan.');
  A.ok(P.stdHours()[0] >= 12 && P.stdHours()[1] <= 18, 'The official plan should run between 12 and 18 hours a semester. If the catalog changed, read the sentence by the hours slider again.');
  A.ok(ui.includes('Plan.stdHours()') && !/runs \d+ to \d+ hours a semester/.test(ui), 'The line by the hours slider should count the hours from the plan and never have them typed in.');
  // Changed on purpose on December 24, 2026, with the cut list (5): Set up had a second hours slider with the same line beside it. It is gone, so the line is beside one slider.
  A.strictEqual(ui.split('${hoursLine()}').length - 1, 1, 'The hours line should sit by the hours slider, on the sheet behind Change.'); }

// ---------- the rules the page lists are the rules place() and rank() run on
// Each sentence in RULES speaks for one of these pieces of optimize.js. If one of them goes or changes, read that sentence again before changing this list.
// Changed on purpose on December 24, 2026, with the cut list (15): four of the six sentences got shorter. Each was read against the same lines of optimize.js as before, and each still says what those lines do.
// Changed on purpose on December 25, 2026: Optimize follows the red line. The third sentence now also speaks for the piece that counts red classes, and the fourth
// for the piece that keeps a class from sitting two semesters off BME's own plan. Neither sentence changed, and each was read against the new lines.
const RULES = [
  ['A class goes after the classes it needs, in a semester it has been running in.', ['l.strict ? at[l.a] < at[l.b] : at[l.a] <= at[l.b]', 'K[c.id + t] = !P.busy(q, t) && P.runs(q, c, t)']],
  ['It keeps hours even, and at or under your limit, when it can.', ['Math.max(0, x - max) * 200', '(x - avg) ** 2 * .5']],
  ['It tries to spread out the hardest classes and the ones that take a lot of time.', ['(d[t] > 1 ? (d[t] - 1) ** 2 * 5 : 0)', '(!old && rd[t] > 2 ? (rd[t] - 2) ** 2 * 3 : 0)', 'if (red(c)) rd[t] = (rd[t] || 0) + 1', 'red = c => P.tier(c.code) === 1', '(g[t] > 1 ? (g[t] - 1) ** 2 * 6 : 0)']],
  ['It stays close to Georgia Tech\\u2019s own four year plan, most of all for first year classes.', ['.4 * Math.abs(t - (P.STD[c.id] ?? t))', '(old ? 0 : .05 * (t - (P.STD[c.id] ?? t)) ** 2)', 'st <= 2 && t > st) s += (t - st) * 3']],
  ['A class with a long chain after it goes early, with a semester to spare.', ['if (dep[c.id] && t + dep[c.id] >= last && last > n0) s += 3 * (t + dep[c.id] - last + 1)']],
  ['Electives lean toward areas you picked, then classes that run often and have a better average grade.', ['hit.length * 3', 'often * 2', 'P.gpa(c) - 3.2']],
];
for (const [say, code] of RULES) { A.ok(ui.includes(`<li>${say}</li>`), `How it decides should still say: ${say}`); for (const c of code) A.ok(opt.includes(c), `optimize.js no longer has "${c}". The page says "${say.replace('\\u2019', "'")}" on the strength of it, so check that sentence is still true.`); }
A.strictEqual((ui.match(/const RULES = '[^\n]*';/) || [''])[0].split('<li>').length - 1, RULES.length, 'How it decides lists a rule this test does not know. Add it here with the code it speaks for.');
// "The same answers always give the same plan."
A.ok(ui.includes('It is not AI. The same answers always give the same plan.'), 'The page should say plainly that Optimize is not AI.');
// The rules are said in one place, under "How does it decide?" on the sheet behind Change. The copy under How it works is gone (4).
A.strictEqual(ui.split('${RULES}').length - 1, 1, 'The rules should be shown in one place, the sheet behind Change.');
// A plan is the same when every class sits in the same semester. An extra class gets a made up id each time it is added, so the ids are left out.
const shape = p => P.courses(p).map(c => c.code + '@' + c.t).sort().join();
for (const pref of [{likes: '', minor: 'pick'}, {likes: 'da', minor: 'none'}, {likes: 'm', minor: 'pick', med: true}]) { const q = {aim: 'time', max: 16, med: false, ...pref}; A.strictEqual(shape(O.best(fresh, q).p), shape(O.best(fresh, q).p), 'The same answers gave two different plans.'); }
A.ok(!/Math\.random|Date\.now|new Date/.test(opt), 'optimize.js should not use chance or the clock, or the same answers could give different plans.');

// ---------- the example plan
// Built here the way ui.js builds it, from the answers written in ui.js. It has to be a plan with nothing wrong in it, for a student who does not exist.
{ const m = ui.match(/const EX = (\{credit: \[[^\]]*\], pref: \{[^}]*\}\});/); A.ok(m, 'ui.js should keep the answers behind the example plan in EX.'); const EX = new Function('return ' + m[1])();
  const z = P.fresh(); for (const c of EX.credit) { A.ok(P.DATA.required.some(r => r.code === c), `${c} is not a class in the degree, so the example cannot have credit for it.`); z.sem[c] = 0; }
  const r = O.best(P.clean(z), EX.pref); A.ok(r, 'Optimize could not build the example plan.'); const cs = P.courses(r.p), h = {}; for (const c of cs) if (c.t >= 1) h[c.t] = (h[c.t] || 0) + c.hrs;
  A.deepStrictEqual(Object.keys(P.issues(cs)), [], 'The example plan has classes out of order.');
  A.deepStrictEqual(Object.keys(r.p.out), [], 'The example plan left classes unplaced.');
  A.ok(!cs.some(c => c.slot && !c.filled), 'The example plan left an elective spot empty.');
  A.ok(r.last <= 8 && !r.over && Math.max(...Object.values(h)) <= EX.pref.max, 'The example plan should finish in four years inside the hours it says it was given.');
  A.ok(EX.credit.every(c => cs.find(x => x.id === c).t === 0), 'The example plan should keep the credit it says the student came in with.');
  A.ok(!r.p.minors.length && r.minor === '', 'The example says no minor, so it should have none.');
  A.deepStrictEqual(r.p.pref, {likes: EX.pref.likes, minor: EX.pref.minor, aim: EX.pref.aim, max: EX.pref.max, med: EX.pref.med}, 'The example plan should carry the answers that made it, since its card reads them from the plan.');
  // Nothing in it comes from a real person. It is the official plan, two classes of credit and Optimize.
  A.ok(!Object.keys(r.p.real).length && !r.p.hist.length && !Object.keys(r.p.grades).length && !r.p.base, 'The example plan must hold no transcript, grades or history.');
  A.ok(ui.includes("x = {id: uid(), name, p: q, at: Date.now(), ex: true}") && ui.includes('delete c.ex;'), 'The example should go in the list as its own plan, marked, and lose the mark once it is changed.'); }
console.log('ok');
