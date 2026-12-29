require('./kept.js'); // the program is tested on the kept copy of the records, not on today's. tests/kept.js says why.
// Lock and unlock for transcript students, at the level of the plan itself. Run with node tests/test-past.js
// The clicks are tested in tests/paths/past.spec.js. This file checks the three things the plan has to get right:
// 1. Old saved plans open with the past locked, and the switch survives a save.
// 2. Unlocking never changes the record of where a class was really taken, and a class moved off that spot is checked like any other.
// 3. The note of where a guest came from survives a save, and a broken note is dropped. A guest is a class that is not on the transcript
//    and was put into a semester that is over while everything was unlocked. Locking sends it back to where the note says.
const P = require('../app/plan.js'), A = require('assert');

// A made up sophomore: semesters 1 and 2 are finished, and the record says where each class was taken.
const p = P.fresh(); p.now = 3;
for (const c of P.courses(p)) if (c.t > 0 && c.t < 3) p.real[c.id] = c.t;
const taken = Object.keys(p.real);
A.ok(taken.length >= 8, 'the made up student has two finished semesters of classes');

// ---------- 1. the switch
A.strictEqual(P.fresh().free, false, 'a new plan starts with the past locked');
const old = JSON.parse(JSON.stringify(p)); delete old.free;
A.strictEqual(P.clean(old).free, false, 'a plan saved before the switch existed opens locked');
A.strictEqual(P.clean({...p, free: true}).free, true, 'unlocked survives being saved and opened');
A.strictEqual(P.clean({...p, free: 'yes'}).free, true, 'anything truthy in an old or hand edited file reads as unlocked, never as broken');
A.strictEqual(P.clean(null).free, false, 'a broken save opens locked');

// ---------- 2. the record
const open = P.clean({...p, free: true});
A.deepStrictEqual(open.real, P.clean(p).real, 'unlocking does not touch where the transcript has each class');
A.deepStrictEqual(P.issues(P.courses(open)), {}, 'unlocking by itself changes nothing and breaks nothing');

// A class sitting where the transcript has it is never questioned. That is what "past" means.
for (const c of P.courses(open)) if (c.id in open.real) A.ok(P.past(c), c.id + ' sits where the transcript has it');

// Move a finished class off its spot. It is no longer "past", the record still says where it was, and the order of classes is checked again.
const first = P.courses(open).find(c => c.id === 'ENGL 1101'), second = P.courses(open).find(c => c.id === 'ENGL 1102');
A.ok(first.t < second.t, 'ENGL 1101 comes before ENGL 1102 in the standard plan');
const whatIf = P.clean({...open, sem: {...open.sem, 'ENGL 1101': second.t}});
const moved = P.courses(whatIf).find(c => c.id === 'ENGL 1101');
A.strictEqual(moved.t, second.t); A.strictEqual(moved.was, first.t, 'the record still has ENGL 1101 where it was really taken');
A.ok(!P.past(moved), 'a class moved off its record is a what if, not the past');
A.ok(Object.keys(P.issues(P.courses(whatIf))).length > 0, 'a what if that puts ENGL 1101 beside ENGL 1102 is flagged, the same as for any student');

// Putting it back is all that locking does to the plan: every class returns to its record and the plan is clean again.
const back = P.clean({...whatIf, free: false, sem: {...whatIf.sem, ...Object.fromEntries(Object.entries(whatIf.real).filter(([, t]) => t > 0))}});
A.deepStrictEqual(back.sem, P.clean(p).sem, 'locking gives back exactly the plan from before');
A.deepStrictEqual(P.issues(P.courses(back)), {});

// A class that is under way is on the record too, and unlocking treats it the same way.
const live = P.clean({...p, live: true, free: true}), nowId = P.courses(live).find(c => c.t === live.now && !c.gone).id; live.real[nowId] = live.now;
A.ok(P.past(P.courses(live).find(c => c.id === nowId)), 'a class under way sits where the transcript has it');
const later = P.clean({...live, sem: {...live.sem, [nowId]: live.now + 1}}), went = P.courses(later).find(c => c.id === nowId);
A.strictEqual(went.t, live.now + 1); A.strictEqual(went.was, live.now, 'the record still says it is under way this semester');
A.ok(!P.past(went), 'moved to a later semester it is a what if, not something being taken now');

// ---------- 3. guests
A.deepStrictEqual(P.fresh().back, {}, 'a new plan has no guests');
A.deepStrictEqual(P.clean(old).back, {}, 'a plan saved before guests existed opens with none');
A.deepStrictEqual(P.clean(null).back, {}, 'a broken save opens with none');
const some = Object.keys(P.clean(p).sem).filter(k => !(k in p.real)).slice(0, 3);
A.strictEqual(some.length, 3, 'the made up student has classes still to come');
const noted = P.clean({...p, free: true, back: {[some[0]]: 5, [some[1]]: 'soon', [some[2]]: -2, 'NOT A CLASS': 4}});
A.deepStrictEqual(noted.back, {[some[0]]: 5}, 'a note survives a save only if it names a class in the plan and a semester');
A.deepStrictEqual(P.clean(JSON.parse(JSON.stringify(noted))).back, noted.back, 'and it comes back the same after being saved and opened');
console.log('ok');
