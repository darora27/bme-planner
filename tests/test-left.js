require('./kept.js'); // the program is tested on the kept copy of the records, not on today's. tests/kept.js says why.
// What is left to place, why a class goes early, and what happens if it waits (app/guide.js).
// These feed the "What is left" list, the reasons on suggestions and the "if it waits" line on a class card.
// Run: node tests/test-left.js
const { PROGS } = require('../app/plan.js'), P = PROGS.bme, G = require('../app/guide.js'), O = require('../app/optimize.js'), C = require('../app/credit.js'), A = require('assert');
const copy = o => JSON.parse(JSON.stringify(o)), official = () => P.fresh(), blank = () => P.blank(P.fresh(), true);
const needs = Object.fromEntries(P.DATA.required.map(c => [c.code, c.before.concat(c.with)]));

// ---------- what is left
{
  const p = blank(), L = G.left(P, p);
  A.equal(L.classes, P.DATA.required.length, 'a blank plan has every class left');
  A.equal(L.hours, P.TOTAL, 'and every hour');
  A.deepEqual(L.groups.map(g => g.name), ['Math', 'Science and engineering', 'BMED core', 'Electives', 'General requirements']);
  const ids = L.groups.flatMap(g => g.items.map(i => i.id));
  A.deepEqual(ids.slice().sort(), P.DATA.required.map(c => c.code).sort(), 'every class in the degree is listed once and only once');
  A(L.groups[0].items.every(i => /^MATH /.test(i.id)), 'math holds only math');
  A(L.groups[2].items.every(i => /^BMED /.test(i.id)), 'BMED core holds only BMED');
  A(L.groups[3].items.every(i => i.open && /^(Depth|Breadth)/.test(i.id)), 'electives holds the depth and breadth spots');
  A(L.groups[4].items.some(i => i.id === 'ENGL 1101') && L.groups[4].items.some(i => i.kind === 'hum'), 'general holds English and the humanities spots');
  A(L.groups.every(g => g.got === 0 && g.of === g.items.length));
  // Inside a group the classes read in catalog order, and the open spots come last.
  A.deepEqual(L.groups[0].items.map(i => i.id), ['MATH 1551', 'MATH 1552', 'MATH 1553', 'MATH 2551', 'MATH 2552']);
  A.deepEqual(L.groups[4].items.slice(0, 3).map(i => i.id), ['APPH 1040', 'ENGL 1101', 'ENGL 1102']); A(L.groups[4].items.slice(3).every(i => i.open));
}
{
  const L = G.left(P, official());
  A.equal(L.classes, 0, 'the official plan has nothing left'); A.equal(L.hours, 0); A(L.groups.every(g => g.got === g.of));
}
{
  // AP Calculus BC covers two math classes, and they show as placed in the credit panel.
  const p = P.blank(C.apply(P.fresh(), { ap: { calcbc: 5 }, has: [], skip: [] })), L = G.left(P, p), math = L.groups[0];
  A.equal(math.got, 2); A.deepEqual(math.items.filter(i => i.placed).map(i => [i.id, i.t]), [['MATH 1551', 0], ['MATH 1552', 0]]);
  A.equal(L.classes, P.DATA.required.length - 2);
  // Placing one moves it from left to placed, and nothing else changes.
  const q = copy(p); delete q.out['CHEM 1211K']; q.sem['CHEM 1211K'] = 1; const M = G.left(P, P.clean(q));
  A.equal(M.classes, L.classes - 1); A.equal(M.hours, L.hours - 4); A.equal(M.groups[1].items.find(i => i.id === 'CHEM 1211K').t, 1);
}

// ---------- why a class goes early
{
  const p = official(), b = blank();
  for (const c of P.DATA.required) {
    const before = copy(b), r = G.reason(P, b, c.code);
    A.deepEqual(b, before, 'reason only reads the plan');
    // It only ever names classes that really list this one as a prerequisite in the catalog.
    for (const n of r.next) { const row = P.DATA.required.find(x => x.code === n); A(row && needs[n].includes(c.code), `${n} does need ${c.code}`); }
    A.equal(r.next.length, P.DATA.required.filter(x => needs[x.code].includes(c.code)).length, `every class that needs ${c.code} is named`);
    // The latest semester agrees with Plan.room, which the rest of the app already trusts, and the official plan is never later than it.
    A.equal(r.last, P.room(p, c.code).last, `${c.code} latest semester`);
    A(c.std <= r.last, `the official plan has ${c.code} in time`);
  }
  // Really the latest: one semester past it and no plan finishes on time.
  for (const id of ['CHEM 1211K', 'MATH 1551', 'BMED 2110', 'BMED 2310']) {
    const last = G.reason(P, b, id).last, late = P.clean({ ...copy(p), sem: { ...p.sem, [id]: last + 1 } }), ok = P.clean({ ...copy(p), sem: { ...p.sem, [id]: last } });
    A.equal(P.pushLater(late), null, `${id} in semester ${last + 1} cannot finish in eight`);
    A(P.pushLater(ok), `${id} in semester ${last} still can`);
  }
  // The words.
  const chem = G.reason(P, b, 'CHEM 1211K');
  A.equal(G.why(chem, 1), 'BMED 2110 and 2 more need it first. It can wait until semester 4.');
  A.equal(G.why(chem, 4), 'Take it now. BMED 2110 and 2 more need it first, and any later you finish late.');
  // Changed on purpose on December 24, 2026, with the cut list (9): the sentence used to end ", so any semester works."
  A.equal(G.why(G.reason(P, b, 'APPH 1040'), 2), 'Nothing waits on it.');
  A.equal(G.why(G.reason(P, b, 'BMED 3110'), 6), 'BMED 4602/4723 needs it by the same semester. It can wait until semester 8.');
  A.equal(G.why(G.reason(P, b, 'ENGL 1101'), 1), 'ENGL 1102 needs it first. It can wait until semester 7.');
  A.equal(G.short(chem), 'Needed for BMED 2110 and 2 more'); A.equal(G.short(G.reason(P, b, 'APPH 1040')), 'Nothing waits on it');
  // A class the student already finished is not a reason to hurry.
  const done = P.clean({ ...copy(p), sem: { ...p.sem, 'MATH 1552': 0 } });
  A(!G.reason(P, done, 'MATH 1551').next.includes('MATH 1552'), 'credit for MATH 1552 means it no longer waits on MATH 1551');
}

// ---------- what happens if a class waits a semester
{
  const p = official(), before = copy(p);
  for (const c of P.courses(p)) {
    const w = G.wait(P, p, c.id), text = G.waitText(w);
    A.deepEqual(p, before, 'wait only reads the plan');
    // Changed on purpose on December 24, 2026, with the cut list (21): when a class can wait and nothing else changes, there is nothing to say, so the card says nothing.
    A(w, `${c.id} gets an answer`);
    A.equal(!text, !w.off && !w.stuck && !w.late && !w.moves.length && !(w.heavy && w.heavy[0]), `${c.id}: it says nothing only when waiting changes nothing`);
    A(w.to > c.t, `${c.id} waits to a later semester`);
    if (w.off || w.stuck) continue;
    // Do what it says and check the result really works.
    const q = P.clean({ ...copy(p), end: Math.max(p.end, w.to, ...w.moves.map(x => x.to)), sem: { ...p.sem, [c.id]: w.to, ...Object.fromEntries(w.moves.map(x => [x.id, x.to])) } });
    A.deepEqual(P.issues(P.courses(q)), {}, `${c.id}: the plan it describes has nothing out of order`);
    A(!w.moves.some(x => x.id === c.id) && w.moves.every(x => x.to > x.from), `${c.id}: other classes only move later`);
    if (!w.moves.length && !w.late) A.deepEqual(P.breaks(P.courses(p), c.id, w.to), [], `${c.id}: nothing else has to move`);
    if (w.late) { A(w.to > p.end || P.pushLater(P.clean({ ...copy(p), sem: { ...p.sem, [c.id]: w.to } })) === null, `${c.id}: it really cannot finish on time`); A.notEqual(w.late, w.was); }
    else A.equal(P.termName(q, Math.max(...Object.values(q.sem))), w.was, `${c.id}: it still finishes in ${w.was}`);
  }
  A.equal(G.waitText(G.wait(P, p, 'APPH 1040')), '');
  A.equal(G.waitText(G.wait(P, p, 'ENGL 1101')), 'If it waits until semester 2, ENGL 1102 moves later too. You still finish in Spring 2030.');
  A.equal(G.waitText(G.wait(P, p, 'BMED 4000')), 'If it waits until semester 9, you finish in Fall 2030 instead of Spring 2030.');
  A(/^If it waits until semester 4, BMED 2250 and BMED 2310 move later too/.test(G.waitText(G.wait(P, p, 'BMED 2110'))));
  // A half built plan. Classes not placed yet still count, so the answer is true before the plan is finished.
  {
    const place = (q, list) => { for (const [i, t] of list) { delete q.out[i]; q.sem[i] = t; } return P.clean(q); };
    const early = place(blank(), [['CHEM 1211K', 1], ['MATH 1551', 1]]);
    A.equal(G.waitText(G.wait(P, early, 'CHEM 1211K')), '');
    const last = G.reason(P, early, 'CHEM 1211K').last, onEdge = place(blank(), [['CHEM 1211K', last]]);
    A.equal(G.waitText(G.wait(P, onEdge, 'CHEM 1211K')), `If it waits until semester ${last + 1}, you finish in Fall 2030 instead of Spring 2030.`);
  }
  // Not a question for credit, for a class not placed yet, or for a class that does not exist.
  A.equal(G.wait(P, P.clean({ ...copy(p), sem: { ...p.sem, 'MATH 1551': 0 } }), 'MATH 1551'), null);
  A.equal(G.wait(P, blank(), 'MATH 1551'), null); A.equal(G.wait(P, p, 'NOPE 1000'), null); A.equal(G.waitText(null), '');
}
// It never throws, whatever the plan. Thirty plans from random AP credit, built by the optimizer.
{
  const keys = C.AP.map(a => a.key); let n = 0;
  for (let k = 0; k < 30; k++) {
    let s = k * 7919 + 13; const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647, ap = {};
    for (const x of keys) if (rnd() < 0.18) ap[x] = rnd() < 0.5 ? 4 : 5;
    const start = P.blank(C.apply(P.fresh(), { ap, has: [], skip: [] })), r = O.best(start, { likes: '', minor: 'none', aim: 'time', max: 17 });
    for (const q of [start, r.p]) {
      A.equal(G.left(P, q).of, P.DATA.required.length);
      for (const c of P.every(q)) { G.why(G.reason(P, q, c.id), 1); G.waitText(G.wait(P, q, c.id)); n++; }
    }
  }
  console.log(n, 'classes asked across 60 plans');
}
console.log('left, reason and wait tests passed');
