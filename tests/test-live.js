// Rules the site needs from the records, whatever they say. Run with node tests/test-live.js
//
// The tests of how the planner works read a kept copy of the records (tests/kept.js), so a true change to a class no longer fails them. This is
// the other half: it reads today's records, and it holds no class, hour or semester of its own. It asks the planner's own checks two things a new
// student would see on the first day.
//   1. The plan a new student opens with is BME's own plan. The site has to mark nothing in it: no class ahead of one it needs, no class in a
//      season it has not run in, no semester over the hour limit, not too few hours at the 3000 level, not too much research.
//   2. Optimize can make a plan for that student, plain and pre-med, and the site marks nothing in that either.
// It asks about a new student with no minor, no internship and no credit. The tests of how the planner works ask about the rest, on the kept copy.
// If the board moves a class and one of these breaks, the record may be right and the site still is not ready for it. That takes someone who codes.
//
// The board's page runs this on a change before it offers to save it, with APP pointing at the files the change would write.
const path = require('path'), APP = process.env.APP || path.join(__dirname, '..', 'app');
const P = require(path.join(APP, 'plan.js')).PROGS.bme, O = require(path.join(APP, 'optimize.js')).OPTS.bme;

// What the site would mark in a plan, as sentences. where names the plan: "the plan a new student opens with".
function wrongWith(p, where) {
  const cs = P.courses(p), bad = P.issues(cs), t = P.trouble(p), by = id => cs.find(c => c.id === id), out = [];
  // A semester by its number, the way the record and the board's page name it. The page a student sees says "Spring 2028", which moves with the year.
  const sem = t => t % 1 ? `the summer after semester ${Math.floor(t)}` : `semester ${t}`;
  for (const [id, needs] of Object.entries(bad)) for (const n of needs) out.push(`In ${where}, ${by(id).code} is in ${sem(by(id).t)} and needs ${n.code} ${n.strict ? 'finished first' : 'first or in the same semester'}.`);
  for (const c of t.wrong) out.push(`In ${where}, ${c.code} is in ${sem(c.t)}, and Georgia Tech's class lists have not had it in the ${P.seasonOf(p, c.t)}.`);
  for (const o of t.over) out.push(`In ${where}, ${sem(o.t)} has ${o.hrs} hours, and the limit is ${o.cap}.`);
  // The site counts the hours at the 3000 level once every spot holds a class, and marks a plan that has too few.
  if (t.short !== null) out.push(`In ${where}, only ${t.short} hours are at the 3000 level or above, fewer than the degree needs.`);
  for (const c of t.res) out.push(`In ${where}, ${c.code} is research past the hours that can count as depth.`);
  return out;
}

const said = [], fresh = P.fresh();
// 1. BME's own plan, the way the site lays it out for a new student.
const cs = P.courses(fresh), late = cs.filter(c => !(c.t >= 1 && c.t <= 8 && c.t % 1 === 0));
for (const c of late) said.push(`In the plan a new student opens with, ${c.code} is not in one of the eight semesters.`);
said.push(...wrongWith(fresh, 'the plan a new student opens with'));
// 2. Optimize, asked the way the page asks it for the example plan, and again for a pre-med student.
for (const [med, who] of [[false, 'a new student'], [true, 'a new pre-med student']]) {
  let r = null; try { r = O.best(fresh, {likes: '', minor: 'none', aim: 'time', max: 16, med}); } catch (e) { said.push(`Optimize could not make a plan for ${who}. The program stopped with an error of its own (${e.message}).`); continue; }
  if (!r) { said.push(`Optimize could not make a plan for ${who}.`); continue; }
  said.push(...wrongWith(r.p, `the plan Optimize makes for ${who}`));
}

if (said.length) { for (const s of said) console.error(s); console.error('\nThe records may be right. The site is not ready for them yet, and that takes someone who codes.'); process.exit(1); }
console.log('the records pass the rules the site needs');
