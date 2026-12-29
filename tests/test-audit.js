// Rule checks that came from the audit of December 23, 2026. Each one moved here from tests-audit when its item was fixed, and now guards the fix.
// The numbers are the ones in the audit work list (2.4a is Part 2 item 4, 1.26 is Part 1 item 26). No browser is needed.
const { fs, path, A, APP, stop, load, lib, req, minor, summers, run } = require('./audit-rule-tools.js');

run([
  ['2.2 BMED 3410 is in semester 5 with its new name, and BMED 3100 is in 6', () => {
    const { P } = lib(); A.deepEqual({ 3410: [req(P, 'BMED 3410').std, req(P, 'BMED 3410').title], 3100: req(P, 'BMED 3100').std }, { 3410: [5, 'Intro to Biomechanics'], 3100: 6 }, `BMED 3410 is "${req(P, 'BMED 3410').title}" in ${req(P, 'BMED 3410').std}, BMED 3100 is in ${req(P, 'BMED 3100').std}`);
  }],
  ['2.4a summers are counted the agreed way', () => {
    const { L } = lib(), want = { 'ENGL 1102': 4, 'PHYS 2211': 4, 'PHYS 2212': 4, 'BMED 2400': 4, 'ECE 2026': 4, 'BMED 2250': 1, 'BMED 3100': 1, 'ENGL 1101': 1, 'BMED 1000': 0, 'CHEM 1211K': 0, 'CHEM 1315': 0 };
    // These are the summers of 2023 to 2026. When a newer summer is added, count again.
    const off = Object.keys(want).filter(c => summers(L, c) !== want[c]).map(c => `${c} says ${summers(L, c)}, should be ${want[c]}`); A.deepEqual(off, [], off.join('. '));
  }],
  ['2.4c the data says how many of those summers were online only', () => {
    const { L } = lib(), want = { 'ENGL 1102': 4, 'PHYS 2211': 3 };
    const off = Object.keys(want).filter(c => (summers(L, c), L.c[c].uo) !== want[c]).map(c => `${c} says ${L.c[c].uo ?? 'nothing'}, should be ${want[c]}`); A.deepEqual(off, [], off.join('. '));
  }],
  ['2.9 MSE 4325 is not on the path of the materials minor', () => { const { P } = lib(), d = minor(P, 'mse'); A(!(d.path || []).includes('MSE 4325'), 'it is on the path, and it is in none of the saved class lists'); }],
  ['2.9b the spot MSE 4325 leaves stays blank until the owner names a class', () => {
    const { P, O } = lib(), d = minor(P, 'mse'), path0 = d.path, bad = [];
    A(d.groups.some(g => g.opts.includes('MSE 4325')), 'MSE 4325 is gone from the list a student can pick from, and it has to stay there');
    // Taken off here too, only for this check, so a copy that still has it on the path shows what would fill the spot.
    d.path = (path0 || []).filter(c => c !== 'MSE 4325');
    try {
      for (const likes of ['', 't', 'd']) {
        const r = O.best(P.clean(P.fresh()), { likes, minor: 'mse', med: false, aim: 'time', max: 16 }); if (!r) stop('Optimize made no plan');
        const s = P.minor(r.p, 'mse'), cs = P.courses(r.p), blank = cs.filter(c => c.id.startsWith('Breadth') && !c.filled).length, need = Math.ceil(s.left / 3);
        // Once the owner has named a class and it is on the path, the minor is complete and nothing has to stay blank.
        if (blank < need) bad.push(`with ${O.LIKES[likes] || 'no interests'} the minor is ${s.got} of ${d.hrs} hours, and its spot went to ${cs.filter(c => c.id.startsWith('Breadth') && c.filled && !s.ids.has(c.id)).map(c => c.code).join(' or ')}`);
      }
    } finally { d.path = path0; }
    A.deepEqual(bad, [], bad[0]);
  }],
  // Written with the fix. The sentence "No fall section of ..." is only true of a class the saved lists were searched for.
  ['2.9c a season a class never ran in is named, and nothing is said about a class nobody looked up', () => {
    const { P } = lib(), p = P.clean(P.fresh()); p.pick['Breadth Elective 4'] = 'MSE 4325'; p.pick['Depth Elective 2'] = 'BMED 4478'; p.sem['Depth Elective 2'] = 7; p.sem['CHEM 1315'] = 2.5;
    const q = P.clean(p), at = id => P.never(q, P.courses(q).find(c => c.id === id));
    A.equal(at('Breadth Elective 4'), P.seasonOf(q, q.sem['Breadth Elective 4']), 'MSE 4325 is in none of the saved lists');
    A.equal(at('Depth Elective 2'), 'fall', 'BMED 4478 has run once, in a spring');
    A.equal(at('CHEM 1315'), 'summer', 'CHEM 1315 has had no summer section');
    A.equal(at('BMED 2110'), '', 'BMED 2110 runs every fall');
    A.equal(P.ranIn('PSYC 9999', 'fall'), null, 'a class the student typed in was never looked up');
    A.equal(P.never(q, { code: 'PSYC 9999', t: 5 }), '', 'so nothing is said about it');
    A.equal(P.never(q, { code: 'CHEM 1315', t: 2.5, done: true }), '', 'a finished class is left alone');
    A.equal(P.never(q, { code: 'LMC 2600', t: 2.5 }), '', 'LMC 2600 had a freshman summer session section, so the plain sentence would not be true');
    A.equal(P.never(q, { code: 'MUSI 3450', t: 2.5 }), '', 'MUSI 3450 had an online section for another program');
  }],
  // ---------- step 3, written with the fixes: a plan is never called fine when it is not (Part 1 items 1, 2, 4, 6 and 26)
  ['1.1e the fix the buttons use never makes a semester fuller than the limit, and never parks a class in a term it does not run in', () => {
    const { P } = lib(), base = P.clean(P.fresh()), hrs = z => { const h = {}; for (const c of P.courses(z)) if (c.t > 0) h[c.t] = (h[c.t] || 0) + c.hrs; return h; }, big = z => Object.entries(hrs(z)).filter(([t, h]) => h > (t % 1 ? 16 : 21)).map(([t, h]) => `semester ${t} at ${h}`);
    let tried = 0, old = 0, fits = 0; const bad = [];
    for (const id in base.sem) for (const t of P.terms(base)) { if (!t || t === base.sem[id]) continue; const q = P.clean({ ...base, sem: { ...base.sem, [id]: t } }); if (!Object.keys(P.issues(P.courses(q))).length) continue; tried++;
      const was = P.pushLater(q); if (was && big(P.clean({ ...q, sem: { ...q.sem, ...was } })).length) old++;
      const f = P.pushFit(q, id); if (!f) continue; fits++; const z = P.clean({ ...q, sem: { ...q.sem, ...f } });
      if (Object.keys(P.issues(P.courses(z))).length) bad.push(`${id} to ${t}: still out of order`); if (big(z).length) bad.push(`${id} to ${t}: ${big(z)[0]}`);
      for (const c of P.courses(z)) if (c.wrong && f[c.id] !== undefined) bad.push(`${id} to ${t}: ${c.code} was moved to a term it does not run in`); }
    A(tried > 150 && fits > 100, `only ${tried} moves were tried and ${fits} fixed, so this proves little`);
    A(old > 0, 'the old fix never went over the limit on these moves, so this no longer proves the new one is needed');
    A.deepEqual(bad, [], bad.slice(0, 3).join('. '));
    // The failed MATH 1551 from the audit: the second try in semester 2, and everything after it pushed later.
    const q = P.clean({ ...P.fresh(), now: 2, sem: { 'MATH 1551': 2 }, hist: [{ id: 'hfail', code: 'MATH 1551', title: 'Differential Calculus', hrs: 2, t: 1, why: 'F' }] }), f = P.pushFit(q, '') || stop('the failed MATH 1551 plan could not be fixed at all');
    A.deepEqual(big(P.clean({ ...q, sem: { ...q.sem, ...f } })), [], 'after a failed MATH 1551');
    A(big(P.clean({ ...q, sem: { ...q.sem, ...P.pushLater(q) } })).length, 'the old fix should still show the 23 hour semester here, or this check has nothing to compare with');
  }],
  ['1.1f a semester over the limit is found, a summer at 16, and one that is already over is skipped', () => {
    const { P } = lib(), p = P.clean(P.fresh()); p.sem['Social Science 2'] = 4; p.sem['Breadth Elective 1'] = 4;
    A.deepEqual(P.over(P.clean(p)), [{ t: 4, hrs: 23, cap: 21 }]); A.deepEqual(P.trouble(P.clean(p)).over.map(o => o.t), [4]);
    A.deepEqual(P.over(P.clean({ ...p, now: 5 })), [], 'semester 4 is finished, so it is history');
    const s = P.clean(P.fresh()); for (const id of ['Social Science 2', 'Social Science 3', 'Humanities 1', 'Humanities 2', 'Breadth Elective 1', 'Breadth Elective 2']) s.sem[id] = 4.5;
    A.deepEqual(P.over(P.clean(s)).map(o => [o.t, o.cap]), [[4.5, 16]]);
    A.deepEqual(P.over(P.clean(P.fresh())), [], 'the official plan is under the limit everywhere');
  }],
  ['1.2d a move is judged against the calendar, but only when the plan is handed over', () => {
    const { P } = lib(), p = P.clean(P.fresh()), cs = P.courses(p);
    A.equal(P.verdict(cs, 'CHEM 1315', 2.5, p).v, 'off', 'CHEM 1315 has had no summer section'); A.equal(P.verdict(cs, 'CHEM 1315', 2.5).v, 'ok', 'without the plan only the order is judged, as before');
    A.equal(P.verdict(cs, 'ENGL 1102', 2.5, p).v, 'ok', 'ENGL 1102 ran in all four summers'); A.equal(P.verdict(cs, 'Breadth Elective 1', 2.5, p).v, 'ok', 'an open spot can go anywhere');
    A.equal(P.runs(p, { code: 'BMED 4478' }, 7), false, 'BMED 4478 has never run in a fall'); A.equal(P.runs(p, { code: 'BMED 4478' }, 8), true);
    A.equal(P.runs(p, { code: 'PSYC 9999' }, 7), true, 'a class nobody looked up is not held back');
  }],
  ['1.26b Optimize never places a class in a season it has not run in, and reaches 39 hours at the 3000 level', () => {
    const { P, O } = lib(), bad = [];
    for (const likes of ['', ...Object.keys(O.LIKES)]) for (const minor of ['none', 'aiml', 'hmed', 'mse', 'premed']) { const r = O.best(P.clean(P.fresh()), { likes, minor, med: minor === 'premed', aim: 'time', max: 16 }); if (!r) stop('Optimize made no plan');
      const t = P.trouble(r.p), tag = `${minor} with ${O.LIKES[likes] || 'no interests'}`; for (const c of t.wrong) bad.push(`${tag}: ${c.code} in ${P.termName(r.p, c.t)}`); if (t.over.length) bad.push(`${tag}: a semester of ${t.over[0].hrs} hours`);
      const u = P.upper(r.p); if (!u.blank && u.hrs < 39) bad.push(`${tag}: ${u.hrs} hours at the 3000 level`); }
    A.deepEqual(bad, [], `${bad.length} problems, like ${bad[0]}`);
  }],
  ['1.4d a plan is late when its last class is after the eighth fall or spring', () => {
    const { P } = lib(), p = P.clean(P.fresh()); A.equal(P.lastTerm(p), 8); A.equal(P.late(p), false);
    const q = P.clean({ ...p, end: 9, sem: { ...p.sem, 'Social Science 3': 9 } }); A.equal(P.lastTerm(q), 9); A.equal(P.late(q), true);
    const u = P.clean({ ...p, sem: { ...p.sem, 'Social Science 3': 8.5 } }); A.equal(P.late(u), P.lastTerm(u) > 8, 'a summer after semester 8 is later than the eighth semester');
  }],
  ['1.6b the hours at the 3000 level are counted, and nothing is said while an elective spot is open', () => {
    const { P } = lib(), p = P.clean(P.fresh()); A.deepEqual(P.upper(p), { hrs: 26, blank: true }); A.equal(P.trouble(p).short, null);
    const pick = { 'Poli Sci/US Hist': 'POL 1101', 'Social Science 1': 'PSYC 1101', 'Social Science 2': 'SOC 1101', 'Social Science 3': 'ECON 2101', 'Humanities 1': 'ARBC 1501', 'Humanities 2': 'CHIN 1501', 'Depth Elective 1': 'BMED 4751', 'Depth Elective 2': 'BMED 4739', 'Depth Elective 3': 'BMED 4758', 'Breadth Elective 1': 'PSYC 2015', 'Breadth Elective 2': 'CHIN 2002', 'Breadth Elective 3': 'CHIN 2001', 'Breadth Elective 4': 'ECON 2105', 'Breadth Elective 5': 'ECON 2106' };
    const q = P.clean({ ...p, pick }); A.deepEqual(P.upper(q), { hrs: 35, blank: false }); A.equal(P.trouble(q).short, 35);
    const r = P.clean({ ...p, pick: { ...pick, 'Breadth Elective 1': 'BMED 3500', 'Breadth Elective 2': 'BMED 4783' } }); A.equal(P.upper(r).hrs, 41); A.equal(P.trouble(r).short, null);
  }],
  // ---------- step 4, reading a transcript (Part 1 items 38 to 42). The transcripts are made up, built by tests/paths/made-up.js.
  ['1.38 a class that is under way or registered is not excused when the class before it has no passing grade', () => {
    const { P } = lib(), T = load('transcript.js'), { transcript } = require(path.join(__dirname, 'paths', 'made-up.js'));
    const first = [['CHEM 1211K', 4, 'A'], ['MATH 1551', 2, 'A'], ['MATH 1553', 2, 'B'], ['ENGL 1101', 3, 'A'], ['BMED 1000', 1, 'A']], second = [['MATH 1552', 4, 'B'], ['CS 1371', 3, 'A'], ['ENGL 1102', 3, 'A'], ['APPH 1040', 2, 'A']];
    const read = (drop, fall, now, day) => { const a = T.apply(T.suggest(T.parse(transcript({ terms: [['F', 2025, first.filter(r => r[0] !== drop)], ['S', 2026, second.filter(r => r[0] !== drop)], ['F', 2026, fall]], now: ['S', 2027, now] }))), day); return { p: a.p, cs: P.courses(a.p) }; };
    const bad = [];
    for (const [took, grade, next, spot] of [['MATH 1552', 'F', 'MATH 2551', 'MATH 1552'], ['MATH 1552', 'U', 'MATH 2551', 'MATH 1552'], ['MATH 1552', 'W', 'MATH 2551', 'MATH 1552'], ['MATH 1552', 'I', 'MATH 2551', 'MATH 1552'], ['MATH 1552', 'NR', 'MATH 2551', 'MATH 1552'], ['MATH 1552', 'IJ', 'MATH 2551', 'MATH 1552'], ['MATH 1552', 'ZZ', 'MATH 2551', 'MATH 1552'],
      ['CS 1371', 'F', 'BMED 2400', 'CS 1301/1371'], ['MATH 1554', 'W', 'MATH 2551', 'MATH 1553'], ['CHEM 1310', 'F', 'CHEM 1315', 'CHEM 1211K']])
      for (const day of ['2027-01-05', '2027-01-16']) { const drop = took === 'MATH 1554' ? 'MATH 1553' : took === 'CHEM 1310' ? 'CHEM 1211K' : took, x = read(drop, [[took, 4, grade], ['PSYC 1101', 3, 'A']], [[next, 4], ['POL 1101', 3]], day), c = x.cs.find(q => q.id === next && !q.gone);
        if (!c || c.t !== 4 || c.was !== 4) bad.push(`${took} ${grade}, ${day}: ${next} is not held in Spring 2027`);
        if (!(P.issues(x.cs)[next] || []).some(n => n.id === spot || n.code === spot)) bad.push(`${took} ${grade}, ${day}: the plan shows no problem with ${next}`);
        const fb = c && P.failedBefore(x.cs, c); if (!fb || fb.code !== took || fb.mark !== (grade === 'ZZ' ? 'ZZ' : grade) || P.termName(x.p, fb.t) !== 'Fall 2026') bad.push(`${took} ${grade}, ${day}: the card would not name the try`); }
    A.deepEqual(bad, [], bad.slice(0, 3).join('. '));
    // Fail, pass it the next term, then take the next class: that is in order, and nothing is said.
    const ok = T.apply(T.suggest(T.parse(transcript({ terms: [['F', 2025, first], ['S', 2026, [['MATH 1552', 4, 'F'], ['CS 1371', 3, 'A']]], ['F', 2026, [['MATH 1552', 4, 'B']]]], now: ['S', 2027, [['MATH 2551', 4]]] }))), '2027-01-05');
    A.deepEqual(P.issues(P.courses(ok.p)), {}, 'an F, then a B, then the next class is in order'); A.equal(P.failedBefore(P.courses(ok.p), P.courses(ok.p).find(c => c.id === 'MATH 2551')), null);
  }],
  ['1.39 the credit question never starts on Yes, and a class that was tried is not called missing from the transcript', () => {
    const T = load('transcript.js'), { transcript } = require(path.join(__dirname, 'paths', 'made-up.js'));
    for (const g of ['F', 'W']) { const s = T.suggest(T.parse(transcript({ terms: [['F', 2025, [['MATH 1551', 2, 'A'], ['MATH 1552', 4, g], ['PHYS 2211', 4, 'B'], ['CHEM 1211K', 4, 'A']]]] }))), m = s.missing.find(x => x.id === 'MATH 1552');
      A(m && !m.credit, `MATH 1552 with ${g}: credit is handed out`); A(m.tried && !m.guess, `MATH 1552 with ${g}: it is on the transcript, so the review must not ask as if it were not`); }
    // Never taken, and a class that needs it was passed. It is still asked, and the answer starts on No.
    const s = T.suggest(T.parse(transcript({ terms: [['F', 2025, [['MATH 1551', 2, 'A'], ['MATH 1552', 4, 'A'], ['CHEM 1211K', 4, 'A'], ['BMED 2110', 3, 'B']]]] }))), m = s.missing.find(x => x.id === 'BMED 1000');
    A(m && m.guess && !m.credit && !m.tried, 'BMED 1000 after a change of major'); A(s.missing.every(x => !x.credit), 'nothing starts on Yes');
  }],
  ['1.40 the reader uses today\'s date: a spring that still takes classes is planned, and one that has closed is under way', () => {
    const { P, O } = lib(), T = load('transcript.js'), { transcript } = require(path.join(__dirname, 'paths', 'made-up.js'));
    const first = [['CHEM 1211K', 4, 'A'], ['MATH 1551', 2, 'A'], ['MATH 1553', 2, 'B'], ['ENGL 1101', 3, 'A'], ['BMED 1000', 1, 'A']], second = [['MATH 1552', 4, 'B'], ['PHYS 2211', 4, 'C'], ['CS 1371', 3, 'A'], ['ENGL 1102', 3, 'A'], ['APPH 1040', 2, 'A']], third = [['BMED 2110', 3, 'B'], ['CHEM 1315', 3, 'B'], ['COE 2001', 2, 'B'], ['MATH 2551', 4, 'B']], spring = [['BMED 2250', 3], ['BMED 3600', 3], ['PHYS 2212', 4], ['MATH 2552', 4]];
    const read = (o, day) => T.apply(T.suggest(T.parse(transcript(o))), day).p, from = p => P.termName(p, p.now + (p.live ? 1 : 0)), reg = { terms: [['F', 2025, first], ['S', 2026, second], ['F', 2026, third]], now: ['S', 2027, spring] };
    for (const day of ['2026-12-23', '2027-01-05', '2027-01-12', '2027-01-15']) { const p = read(reg, day); A.equal(from(p), 'Spring 2027', day); A.equal(p.live, false, day); A.equal(p.until, '2027-01-15', day);
      for (const [c] of spring) { A.equal(p.sem[c], 4, `${day}: ${c} has to stay in spring`); A.equal(p.real[c], 4, `${day}: ${c} is a transcript class`); }
      // What is added to spring has to fit beside what is registered. The first version of this put 17 more hours on top of 10.
      { const h = P.courses(p).filter(c => c.t === 4 && !c.gone).reduce((a, c) => a + c.hrs, 0); A(h <= 18, `${day}: spring came out at ${h} hours`); A.deepEqual(P.over(p), [], `${day}: a semester over the limit`); }
      // Optimize builds around them, with a minor too, and never moves one.
      for (const minor of ['none', 'aiml']) { const r = O.best(p, { likes: '', minor, aim: 'time', max: 17, med: false }); A(r, `${day}: Optimize made no plan`); for (const [c] of spring) A.equal(r.p.sem[c], 4, `${day}: Optimize moved ${c}`); } }
    for (const day of ['2027-01-16', '2027-01-20', '2027-03-01']) { const p = read(reg, day); A.equal(from(p), 'Fall 2027', day); A.equal(p.live, true, day); A.equal(p.until, '', day); }
    // No Georgia Tech classes last fall. A term that is over is never the one to plan.
    const off = { terms: [['F', 2025, first], ['S', 2026, second]] };
    A.equal(from(read(off, '2027-01-05')), 'Spring 2027'); A.equal(from(read(off, '2027-01-20')), 'Fall 2027'); A.equal(from(read(off, '2026-10-01')), 'Spring 2027', 'fall is closed by October, so spring is next');
    // Without a date the reader works as it did, which the older tests rely on.
    const old = read(reg); A.equal(old.live, true); A.equal(old.until, '');
  }],
  ['1.41 a grade the reader does not know is never a pass, and it does not put the rest of that term under way', () => {
    const { P } = lib(), T = load('transcript.js'), { transcript } = require(path.join(__dirname, 'paths', 'made-up.js'));
    const first = [['CHEM 1211K', 4, 'A'], ['MATH 1551', 2, 'A'], ['MATH 1553', 2, 'B'], ['ENGL 1101', 3, 'A'], ['BMED 1000', 1, 'A']];
    for (const g of ['I', 'NR', 'IJ', 'ZZ', 'QX']) { const a = T.apply(T.suggest(T.parse(transcript({ terms: [['F', 2025, first], ['S', 2026, [['MATH 1552', 4, g], ['CS 1371', 3, 'B'], ['ENGL 1102', 3, 'A']]]] }))), '2026-06-01'), cs = P.courses(a.p), spot = cs.find(c => c.id === 'MATH 1552' && !c.gone), tile = cs.find(c => c.code === 'MATH 1552' && c.gone);
      A(spot && !spot.done && spot.t >= a.p.now, `${g}: MATH 1552 counts as passed`); A(tile && tile.gone === 'I' && tile.mark === g && tile.t === 2, `${g}: the try is not kept as part of the record`);
      A.equal(a.p.live, false, `${g}: one grade that is not in put the whole term under way`); A(cs.find(c => c.id === 'CS 1301/1371').done, `${g}: CS 1371 was passed with a B and has to stay done`); }
    // A plan saved before this keeps opening, and a mark that is not a grade is dropped.
    const p = P.clean({ ...P.fresh(), hist: [{ id: 'h0', code: 'MATH 1552', hrs: 4, t: 2, why: 'I', g: 'NR', fills: 'MATH 1552' }, { id: 'h1', code: 'CS 1371', hrs: 3, t: 2, why: 'F', g: '<b>' }] });
    A.deepEqual(p.hist.map(h => [h.why, h.g, h.fills]), [['I', 'NR', 'MATH 1552'], ['F', undefined, undefined]]); A.equal(P.clean({ ...P.fresh(), until: 'soon' }).until, ''); A.equal(P.clean({ ...P.fresh(), until: '2027-01-15' }).until, '2027-01-15');
  }],
  ['1.42 pass a class, take it again and fail, and it is planned again', () => {
    const { P } = lib(), T = load('transcript.js'), { transcript } = require(path.join(__dirname, 'paths', 'made-up.js'));
    const a = T.apply(T.suggest(T.parse(transcript({ terms: [['F', 2025, [['MATH 1551', 2, 'A'], ['CHEM 1211K', 4, 'A']]], ['S', 2026, [['MATH 1552', 4, 'D'], ['ENGL 1102', 3, 'A']]], ['F', 2026, [['MATH 1552', 4, 'F'], ['CHEM 1315', 3, 'B']]]] }))), '2027-01-05'), cs = P.courses(a.p), spot = cs.find(c => c.id === 'MATH 1552' && !c.gone);
    A(spot && !spot.done && spot.t >= a.p.now, 'the first credit is gone, so MATH 1552 is not done'); A.deepEqual(cs.filter(c => c.code === 'MATH 1552' && c.gone).map(c => [c.t, c.gone]).sort(), [[2, 'R'], [3, 'F']]);
    // The other way round is fine: fail, then pass.
    const b = T.apply(T.suggest(T.parse(transcript({ terms: [['F', 2025, [['MATH 1551', 2, 'A'], ['MATH 1552', 4, 'F']]], ['S', 2026, [['MATH 1552', 4, 'C']]]] }))), '2027-01-05'); A(P.courses(b.p).find(c => c.id === 'MATH 1552' && !c.gone).done, 'an F and then a C is a pass');
  }],
  ['1.10 when a built plan goes over the hours the student asked for, the message says so', () => {
    const { P, O } = lib(), ui = fs.readFileSync(path.join(APP, 'ui.js'), 'utf8');
    // The number in the message is the plan's busiest semester still ahead, whatever limit was asked for.
    for (const max of [14, 16, 18]) { const r = O.best(P.fresh(), { likes: '', minor: 'none', aim: 'time', max, med: false }), cs = P.courses(r.p), most = Math.max(...[1, 2, 3, 4, 5, 6, 7, 8].map(t => cs.filter(c => c.t === t && !c.gone).reduce((a, c) => a + c.hrs, 0)));
      A.equal(r.busy, most, `asked for ${max}: Optimize reports ${r.busy} hours at most and its busiest semester has ${most}`); }
    A(ui.includes("with ${r.busy} hours at most.${r.busy > pref.max ? ` You asked for ${pref.max}.` : ''}"), 'the message after a build no longer says when the plan went over the hours asked for');
  }],
  ['1.43 transfer math is offered as the matching class, and the student is asked', () => {
    const { P } = lib(), T = load('transcript.js'), { transcript } = require(path.join(__dirname, 'paths', 'made-up.js'));
    const text = transcript({ ap: [['MATH 1X51', 3], ['MATH 1X52', 3]], terms: [['F', 2025, [['CHEM 1211K', 4, 'A'], ['MATH 1553', 2, 'B'], ['ENGL 1101', 3, 'A'], ['BMED 1000', 1, 'A']]]] }), s = T.suggest(T.parse(text));
    for (const [x, c] of [['MATH 1X51', 'MATH 1551'], ['MATH 1X52', 'MATH 1552']]) { const r = s.recs.find(r => r.code === x); A(r && r.kind === 'req' && r.req === c && r.ask, `${x} is not offered as ${c} with a question`); A(!s.missing.find(m => m.id === c), `${c} is planned again without asking`); }
    // Left on yes: credit for the class, under the name of the transfer class and with its 3 hours. What needs MATH 1552 still finds it.
    const a = T.apply(s, '2027-01-05'), cs = P.courses(a.p), m2 = cs.find(c => c.id === 'MATH 1552');
    A.deepEqual([m2.code, m2.hrs, m2.t, m2.title], ['MATH 1X52', 3, 0, 'Transfer math']); A.deepEqual(P.issues(cs), {}, 'a class after transfer math says it is out of order');
    // Answered no: the class is planned again.
    const s2 = T.suggest(T.parse(text)); s2.recs.find(r => r.code === 'MATH 1X52').kind = 'none'; const b = T.apply(s2, '2027-01-05'), n2 = P.courses(b.p).find(c => c.id === 'MATH 1552');
    A(n2.code === 'MATH 1552' && !n2.done && n2.t >= b.p.now, 'answered no, and MATH 1552 is still not planned');
    // Every X number the School of Mathematics lists has a spot, and each one is asked about.
    for (const [x, c] of Object.entries({ 'MATH 1X51': 'MATH 1551', 'MATH 1X52': 'MATH 1552', 'MATH 1X53': 'MATH 1553', 'MATH 1X54': 'MATH 1553', 'MATH 2X51': 'MATH 2551', 'MATH 2X52': 'MATH 2552' })) { A.equal(T.SAME[x], c); A((P.TOOK[c] || []).includes(x), `${x} is not a class the plan can name in the spot of ${c}`);
      const r = T.suggest(T.parse(transcript({ ap: [[x, 3]], terms: [['F', 2025, [['ENGL 1101', 3, 'A'], ['BMED 1000', 1, 'A']]]] }))).recs.find(r => r.code === x); A(r.kind === 'req' && r.ask, `${x} is not asked about`); }
    // The School of Mathematics gives a Tech class for four of them. The card of the other two says it gives none.
    A(fs.readFileSync(path.join(APP, 'ui.js'), 'utf8').includes("const MATHX = 'https://math.gatech.edu/mathematics-course-equivalencies', XEQ = ['MATH 1X52', 'MATH 1X54', 'MATH 2X51', 'MATH 2X52'];"), 'the card of a transfer math class has lost its link to the School of Mathematics, or the four numbers that page matches');
  }],
  ['1.44 the plan names the class the student really took, with its hours', () => {
    const { P } = lib(), T = load('transcript.js'), G = load('gpa.js'), { transcript } = require(path.join(__dirname, 'paths', 'made-up.js'));
    const fall = swap => [['CHEM 1211K', 4, 'A'], ['MATH 1551', 2, 'A'], ['MATH 1553', 2, 'B'], ['ENGL 1101', 3, 'A'], ['BMED 1000', 1, 'A']].map(r => r[0] === swap[0] ? swap[1] : r);
    const built = swap => T.apply(T.suggest(T.parse(transcript({ terms: [['F', 2025, fall(swap)], ['S', 2026, [['MATH 1552', 4, 'B'], ['ENGL 1102', 3, 'A']]]] }))), '2026-06-01').p;
    for (const [spot, code, hrs, name] of [['MATH 1553', 'MATH 1554', 4, 'Linear Algebra'], ['MATH 1553', 'MATH 1564', 4, 'Linear Algebra with Abstract Vector Spaces'], ['CHEM 1211K', 'CHEM 1310', 4, 'General chemistry']]) { const p = built([spot, [code, hrs, 'B']]), cs = P.courses(p), c = cs.find(x => x.id === spot);
      A.deepEqual([c.code, c.hrs, c.done], [code, hrs, true], `${code} is shown as ${c.code}, ${c.hrs} hours`); A.equal(c.note, '', `${code} carries the note written for ${spot}`); A.equal(c.title, name, `${code} is given the name "${c.title}"`); A(JSON.stringify(p).includes(code)); A.deepEqual(P.issues(cs), {}, `a class that needs ${spot} says it is out of order after ${code}`);
      A.equal(p.grades[spot].c, code, 'the grade is kept under another class'); A.deepEqual(P.clean(JSON.parse(JSON.stringify(p))), P.clean(p), 'the plan does not open the same way after it is saved'); }
    // The 2.0 average in core math still counts the class in the spot of MATH 1553: A in 2 hours, B in 4 and B in 4.
    A.equal(G.calc(P, built(['MATH 1553', ['MATH 1554', 4, 'B']])).math, 3.2);
    // The class is 4 hours in its semester, so the hours of that fall are the ones the student sat through.
    { const p = built(['MATH 1553', ['MATH 1554', 4, 'B']]); A.equal(P.courses(p).filter(c => c.t === 1 && !c.gone).reduce((a, c) => a + c.hrs, 0), 14); }
    // A statistics class from another school of Tech in the spot of BMED 2400 keeps its own name too. CS 1371 stays on the tile that names both numbers.
    { const p = T.apply(T.suggest(T.parse(transcript({ terms: [['F', 2025, [['ISYE 3770', 3, 'A'], ['CS 1371', 3, 'A'], ['ENGL 1101', 3, 'A']]]] }))), '2026-06-01').p, cs = P.courses(p);
      A.deepEqual([cs.find(c => c.id === 'BMED 2400').code, cs.find(c => c.id === 'BMED 2400').title], ['ISYE 3770', 'Statistics and Applications']); A.equal(cs.find(c => c.id === 'CS 1301/1371').code, 'CS 1301/1371'); }
    // A stand-in the site has no name for shows its own number and never the name of the class it stands for.
    { const p = P.clean({ ...P.fresh(), pick: { 'PHYS 2211': 'PHYS 2231' }, custom: { 'PHYS 2231': { title: '', hrs: 4 } } }); A.equal(P.courses(p).find(c => c.id === 'PHYS 2211').title, 'PHYS 2231'); }
    // Added by hand, MATH 1554 does not take the spot: BME's chart does not list it, and only a transcript says it was taken.
    A.notEqual(P.slotFor(P.fresh(), 'MATH 1554'), 'MATH 1553');
    // Every class the reader sends to a required spot is one the plan can name there, unless the spot's own name already holds its number.
    for (const [code, spot] of Object.entries(T.SAME)) A(spot.includes(code.split(' ')[1]) || (P.TOOK[spot] || []).includes(code) || (P.SUB[spot] || []).includes(code), `${code} goes to the spot of ${spot} and the plan would call it ${spot}`);
  }],
  ['1.45 research, special topics and graduate BMED classes are asked about, and research fills 6 depth hours at most', () => {
    const { P } = lib(), T = load('transcript.js'), { transcript } = require(path.join(__dirname, 'paths', 'made-up.js'));
    const first = [['CHEM 1211K', 4, 'A'], ['MATH 1551', 2, 'A'], ['ENGL 1101', 3, 'A'], ['BMED 1000', 1, 'A']], sg = more => T.suggest(T.parse(transcript({ terms: [['F', 2025, [...first, ...more[0]]], ['S', 2026, [['MATH 1552', 4, 'B'], ...(more[1] || [])]], ['F', 2026, [['ENGL 1102', 3, 'A'], ...(more[2] || [])]]] })));
    const kinds = (s, re) => s.recs.filter(r => re.test(r.code)).map(r => r.kind + (r.ask ? ' asked' : ''));
    A.deepEqual(kinds(sg([[['BMED 2699', 3, 'A']]]), /2699/), ['depth asked'], 'BMED 2699 is not offered as a depth elective with a question');
    const nine = sg([[['BMED 4699', 3, 'A']], [['BMED 4699', 3, 'A']], [['BMED 4699', 3, 'A']]]); A.deepEqual(kinds(nine, /4699/), ['depth asked', 'depth asked', 'breadth asked'], '9 hours of research are not 6 of depth and 3 of breadth');
    A.deepEqual(P.resOver(P.courses(T.apply(nine, '2027-01-05').p)), []);
    A.deepEqual(kinds(sg([[['BMED 4803', 3, 'A'], ['BMED 6700', 3, 'A'], ['BMED 4781', 3, 'A']]]), /4803|6700|4781/), ['depth asked', 'depth asked', 'depth'], 'a special topics or graduate BMED class is placed without a question, or a listed depth class is asked about');
    // Two hours and two hours and three: the third would make 7, so it goes to breadth.
    A.deepEqual(kinds(sg([[['BMED 4699', 2, 'A']], [['BMED 4699', 2, 'A']], [['BMED 2699', 3, 'A']]]), /699/), ['depth asked', 'depth asked', 'breadth asked']);
    // A plan that already has research in all three depth spots keeps its classes, and the one past 6 hours is named.
    let p = P.fresh(); for (const [code, t] of [['BMED 4699', 1], ['BMED 4699 (2)', 2], ['BMED 4699 (3)', 3]]) { p.custom[code] = { title: '', hrs: 3 }; P.put(p, code, 3, 'depth', t); } p = P.clean(p);
    const cs = P.courses(p); A.deepEqual(cs.filter(c => c.id.startsWith('Depth')).map(c => c.code).sort(), ['BMED 4699', 'BMED 4699 (2)', 'BMED 4699 (3)']); A.deepEqual(P.resOver(cs).map(c => c.code), ['BMED 4699 (3)']);
    // That plan is not fine: it counts as trouble, and the plan the site opens with has none of it.
    A.deepEqual(P.trouble(p).res.map(c => c.code), ['BMED 4699 (3)']); A.deepEqual(P.trouble(P.fresh()).res, []);
    A.deepEqual([P.isRes('BMED 2699'), P.isRes('bmed 4699 (2)'), P.isRes('BMED 4698'), P.isRes('BMED 4803'), P.isRes('CHEM 4699')], [true, true, false, false, false]);
    const ui = fs.readFileSync(path.join(APP, 'ui.js'), 'utf8'); A(ui.includes("can = k => (k === 'breadth' || k === 'depth') && Plan.isRes(c.code) ? false :"), 'a research class can be made to count as depth and breadth both');
  }],
  ['1.46 a class passed twice counts once in the hours check, and an audited class is listed', () => {
    const { P } = lib(), T = load('transcript.js'), { transcript } = require(path.join(__dirname, 'paths', 'made-up.js'));
    const first = [['CHEM 1211K', 4, 'A'], ['MATH 1551', 2, 'A'], ['ENGL 1101', 3, 'A'], ['BMED 1000', 1, 'A']], two = (a, b, earned) => T.parse(transcript({ terms: [['F', 2025, [...first, a]], ['S', 2026, [b, ['ENGL 1102', 3, 'A']]]], earned })).hours;
    // A D and then a B: 10 hours, 4 once and 3. With the transcript's own marks and without them.
    A.deepEqual(two(['MATH 1552', 4, 'D', 'A'], ['MATH 1552', 4, 'B', 'I'], 17), { read: 17, says: 17 }); A.equal(two(['MATH 1552', 4, 'D'], ['MATH 1552', 4, 'B'], 17).read, 17);
    // Research taken twice is two classes, and both count.
    A.equal(two(['BMED 4699', 3, 'A'], ['BMED 4699', 3, 'A'], 19).read, 19);
    // An audited class: listed with what is on the record and not counted, no tile in the plan, and still to take.
    const s = T.suggest(T.parse(transcript({ terms: [['F', 2025, [...first, ['BMED 3100', 3, 'V']]]], earned: 10 }))); A.deepEqual(s.gone.map(r => [r.code, r.why]), [['BMED 3100', 'V']]);
    const a = T.apply(s, '2026-06-01'), c = P.courses(a.p).filter(x => x.code === 'BMED 3100'); A.deepEqual(c.map(x => [!!x.gone, x.done]), [[false, false]], 'an audit is shown as a try at the class, or as done'); A.deepEqual(a.p.hist, []);
    A(fs.readFileSync(path.join(APP, 'ui.js'), 'utf8').includes("I: 'no grade yet', V: 'audited'}[r.why]"), 'the review no longer says the class was audited');
  }],
  ['1.8b no link goes to a page that is gone', () => {
    // The first is the old pre-health page (not found). The second is an old office page from 2020.
    const dead = [/bme\.gatech\.edu\/bme\/undergrad-pre-health/, /bmedao\.gatech\.edu/];
    const hit = fs.readdirSync(APP).filter(f => /\.(js|html)$/.test(f)).filter(f => dead.some(d => d.test(fs.readFileSync(path.join(APP, f), 'utf8'))));
    A.deepEqual(hit, [], `dead link in ${hit.join(', ')}`);
  }],
  ["1.13a Optimize only fills a depth spot from the site's own depth list", () => {
    const { P, O } = lib(), off = {};
    for (const likes of ['', ...Object.keys(O.LIKES)]) { const r = O.best(P.clean(P.fresh()), { likes, minor: 'none', med: false, aim: 'time', max: 16 }); if (!r) stop('Optimize made no plan'); for (const id in r.p.pick) if (/^Depth/.test(id) && !P.DEPTH[r.p.pick[id]]) off[r.p.pick[id]] = O.LIKES[likes] || 'no interests'; }
    A.deepEqual(off, {}, `picked for depth and on neither list: ${Object.entries(off).map(([c, l]) => `${c} with "${l}"`).join(', ')}`);
  }],
  // ---------- step 5, written with the fixes: things nobody asked for (Part 1 items 8 and 13)
  ['1.8d pre-med never rewrites a class that is finished or under way, from its card or from Optimize', () => {
    const { P, O } = lib(), bad = [];
    for (const [what, edit] of [['finished', { now: 4, live: false }], ['under way', { now: 3, live: true }]]) { const p = P.clean({ ...P.fresh(), ...edit }), was = P.courses(p).filter(c => c.t > 0 && (c.t < p.now || p.live && c.t === p.now)).map(c => `${c.id}=${c.code}@${c.t}`);
      if (!was.some(x => x.startsWith('CHEM 1315='))) stop('CHEM 1315 is not among the classes that are ' + what);
      for (const [how, q] of [['its card', P.fill(p, 'premed', 18).p], ['Optimize', (O.best(p, { likes: '', minor: 'premed', med: true, aim: 'time', max: 17 }) || stop('Optimize made no plan')).p]]) { const now = P.courses(q).map(c => `${c.id}=${c.code}@${c.t}`), lost = was.filter(x => !now.includes(x));
        if (lost.length) bad.push(`${what}, ${how}: ${lost.join(', ')} changed`); if (!P.courses(q).some(c => c.code === 'CHEM 2311')) bad.push(`${what}, ${how}: CHEM 2311 is not in the plan at all`); } }
    A.deepEqual(bad, [], bad.join('. '));
    // A student who has not reached CHEM 1315 yet still gets CHEM 2311 in its place, as before.
    const fresh = P.fill(P.clean(P.fresh()), 'premed', 18).p; A.equal(P.courses(fresh).find(c => c.id === 'CHEM 1315').code, 'CHEM 2311');
  }],
  ['1.8e the pre-med build has Biology I before Biology II, and leaves no rule or prerequisite behind to say so', () => {
    const { P, O } = lib(), bad = [], key = 'BIOS 1107+L>BIOS 1108+L';
    const at = (q, code) => (P.courses(q).find(c => c.code === code) || stop(code + ' is not in the pre-med plan')).t;
    for (const likes of ['', ...Object.keys(O.LIKES)]) for (const [what, p] of [['a new student', P.clean(P.fresh())], ['three semesters done', P.clean({ ...P.fresh(), now: 4 })]]) for (const minor of ['premed', 'aiml']) {
      const r = O.best(p, { likes, minor, med: true, aim: 'time', max: 16 }) || stop('Optimize made no plan'), tag = `${what}, ${O.LIKES[likes] || 'no interests'}, ${minor}`;
      if (!(at(r.p, 'BIOS 1107+L') < at(r.p, 'BIOS 1108+L'))) bad.push(`${tag}: Biology I in ${at(r.p, 'BIOS 1107+L')}, Biology II in ${at(r.p, 'BIOS 1108+L')}`);
      if (key in r.p.rules) bad.push(`${tag}: the order was left in the plan as a rule`); if (P.courses(r.p).find(c => c.code === 'BIOS 1108+L').before.length) bad.push(`${tag}: Biology II shows a prerequisite the registrar does not list`); }
    A.deepEqual(bad, [], bad.slice(0, 3).join('. '));
    const f = P.fill(P.clean(P.fresh()), 'premed', 18).p; A(at(f, 'BIOS 1107+L') < at(f, 'BIOS 1108+L'), 'from the pre-med card'); A(!(key in f.rules));
    // A rule the student made themselves is theirs, and stays.
    const mine = O.best(P.clean({ ...P.fresh(), rules: { [key]: 'before' } }), { likes: '', minor: 'premed', med: true, aim: 'time', max: 16 }); A.equal(mine.p.rules[key], 'before');
  }],
  ['1.13c only a BMED 4000 level class on neither depth list is called off the lists', () => {
    const { P } = lib(); for (const c of ['BMED 4752', 'BMED 4754', 'BMED 4775', 'BMED 4785', 'BMED 4786', 'BMED 4787']) A(P.offDepth(c), c + ' is on neither list');
    for (const c of [...Object.keys(P.DEPTH), 'BMED 4477', 'BMED 4803', 'BMED 4813', 'BMED 4699', 'BMED 4698', 'BMED 4000', 'BMED 4602', 'BMED 4723', 'BMED 3100', 'ECE 4252', 'CHEM 3511']) A(!P.offDepth(c), c + ' must not be called off the depth lists');
  }],
  // ---------- steps 6 and 7, written with the fixes: keeping the plan safe (Part 1 item 47) and the C rule for minors (item 22)
  ['1.47 a name or an ID number read off a transcript is never kept in a plan, and a plan that already holds one is cleaned when it opens', () => {
    const { P } = lib(), T = load('transcript.js'), { transcript } = require(path.join(__dirname, 'paths', 'made-up.js'));
    // A page break inside three class rows. The words between the class number and the grade now hold a made up name and number.
    const junk = 'Some Transcript 900000000 Pat Q. Madeup Title', odd = 'AE 1601';
    if (P.nameOf(odd)) stop(odd + ' is on the site\'s list now, so pick another class the site does not know');
    const text = transcript({ terms: [['F', 2025, [['CHEM 1211K', 4, 'A'], ['MATH 1551', 2, 'A'], ['ARBC 1501', 4, 'B'], [odd, 1, 'A'], ['MATH 1552', 4, 'W'], ['ENGL 1101', 3, 'A']]]] }).replace(/(ARBC 1501|AE 1601|MATH 1552) Georgia Tech-Atlanta \* US Some Title/g, '$1 Georgia Tech-Atlanta * US ' + junk);
    const sg = T.suggest(T.parse(text)); if ([...sg.recs, ...sg.gone].filter(r => /Madeup/.test(r.title)).length !== 3) stop('the made up transcript no longer puts the name in three class titles, so this proves nothing');
    const a = T.apply(sg, '2026-06-01'), cs = P.courses(a.p), at = code => cs.find(c => c.code === code && !c.gone) || stop(code + ' is not in the plan');
    A(!/Madeup|900000000|Pat Q/.test(JSON.stringify(a.p)), 'the plan holds the name or the number');
    // Nothing else about those classes is lost, and a class the site knows is named from the site's own list.
    A.equal(at('ARBC 1501').title, 'Understanding Arab Culture (in English)'); A.equal(at('ARBC 1501').hrs, 4); A.equal(at(odd).hrs, 1); A(at(odd).done);
    A.equal(cs.find(c => c.code === 'MATH 1552' && c.gone).title, 'Integral Calculus');
    // A plan an older version saved, with the name in both kinds of title. Opening it drops the name and keeps the classes and their hours.
    const f = P.fresh(), old = P.clean({ ...f, extra: [{ id: 'x1', name: odd, hrs: 1 }], sem: { ...f.sem, x1: 1 }, custom: { [odd]: { title: junk, hrs: 1 } }, hist: [{ id: 'h0', code: 'MATH 1552', title: junk, hrs: 4, t: 1, why: 'W' }, { id: 'h1', code: odd, title: junk, hrs: 1, t: 1, why: 'F' }] });
    A(!/Madeup|900000000|Pat Q/.test(JSON.stringify(old)), 'an old saved plan still holds the name after it is opened');
    A.deepEqual([old.custom[odd].hrs, old.hist.map(h => [h.code, h.title, h.hrs, h.why])], [1, [['MATH 1552', 'Integral Calculus', 4, 'W'], [odd, '', 1, 'F']]]);
    A.equal(P.courses(old).find(c => c.id === 'x1').hrs, 1); A.equal(P.courses(old).find(c => c.id === 'h1').title, 'Did not pass');
  }],
  ['1.22c a minor class with a known grade under C does not count toward the minor, and pre-med is not held to it', () => {
    const { P } = lib(), spots = ['Depth Elective 1', 'Depth Elective 2', 'Depth Elective 3', 'Breadth Elective 5', 'Breadth Elective 4'], codes = ['BMED 4739', 'BMED 4781', 'BMED 4783', 'ECE 3550', 'ME 4452'];
    const plan = g => P.clean({ ...P.fresh(), minors: ['robo'], pick: Object.fromEntries(codes.map((c, i) => [spots[i], c])), tags: Object.fromEntries(spots.map(s => [s, 'robo'])), grades: g ? { 'Depth Elective 3': { c: 'BMED 4783', p: [[g, 3]] } } : {} });
    if (!P.minor(plan(''), 'robo').done) stop('a Robotics minor that follows every rule is not done, so this proves nothing');
    for (const g of ['A', 'B', 'C']) A(P.minor(plan(g), 'robo').done, `a ${g} in BMED 4783 has to count`);
    for (const g of ['D', 'F']) { const s = P.minor(plan(g), 'robo'); A(!s.done, `a ${g} in BMED 4783 still says Done`); A.equal(s.left, 3, `a ${g}: hours left`); A(!s.ids.has('Depth Elective 3'), `a ${g}: the class is still counted`); }
    // A grade that belongs to another class that once sat in that spot is not this class's grade.
    A(P.minor(P.clean({ ...plan(''), grades: { 'Depth Elective 3': { c: 'BMED 4758', p: [['D', 3]] } } }), 'robo').done);
    // Pre-med is a set of classes for an application, not a minor.
    const pm = g => P.minor(P.clean({ ...P.fresh(), minors: ['premed'], grades: g ? { 'PHYS 2211': { c: 'PHYS 2211', p: [[g, 4]] } } : {} }), 'premed');
    A.equal(pm('D').got, pm('').got);
  }],
  ['1.40e a class the student is registered for is never said not to run in that term', () => {
    const { P } = lib(), T = load('transcript.js'), { transcript } = require(path.join(__dirname, 'paths', 'made-up.js'));
    // ECON 2100 is not in the saved class list for Spring 2027. The registrar is the one who knows, and the transcript says the student is registered for it.
    const terms = [['F', 2025, [['CHEM 1211K', 4, 'A'], ['MATH 1551', 2, 'A'], ['MATH 1553', 2, 'B'], ['ENGL 1101', 3, 'A'], ['BMED 1000', 1, 'A']]], ['S', 2026, [['CS 1371', 3, 'A'], ['ENGL 1102', 3, 'A'], ['MATH 1552', 4, 'B']]], ['F', 2026, [['PSYC 1101', 3, 'B'], ['CHEM 1315', 3, 'B'], ['PHYS 2211', 4, 'B']]]];
    const a = T.apply(T.suggest(T.parse(transcript({ terms, now: ['S', 2027, [['MATH 2551', 4], ['BMED 2110', 3], ['ECON 2100', 3]]] }))), '2027-01-05'), econ = P.courses(a.p).find(c => c.code === 'ECON 2100') || stop('ECON 2100 is not in the plan');
    A.equal(a.p.live, false); A.equal(econ.t, a.p.now); A.equal(econ.was, econ.t);
    if (P.runs(a.p, econ, econ.t)) stop('the saved lists now have ECON 2100 in that term, so pick another class');
    A(!econ.wrong, 'ECON 2100 is marked as a term it does not run in'); A.equal(P.never(a.p, econ), ''); A.deepEqual(P.trouble(a.p).wrong.map(c => c.code), []);
    // Moved somewhere the transcript does not have it, the usual check is back.
    const q = P.clean({ ...a.p, free: true, sem: { ...a.p.sem, [econ.id]: econ.t + 2 } }), there = P.courses(q).find(c => c.code === 'ECON 2100'); A.equal(there.wrong, !P.runs(q, there, there.t));
  }],
  ['1.47c credit from AP keeps the names the site gives it, after the plan is saved and opened again', () => {
    const { P, C } = lib(), p = C.apply(P.fresh(), { ap: { world: 5, afam: 4, latin: 5, bio: 5 }, has: [], skip: [] }), names = q => P.courses(q).filter(c => c.t === 0).map(c => `${c.code}: ${c.title}`).sort();
    const want = ['BIOS 1107+L: Principles of Biology I with lab', 'HTS 1XXX (2): History elective', 'HTS 1XXX: History elective', 'LATN 2XXX: Latin'];
    A.deepEqual(names(p), want); A.deepEqual(names(P.clean(JSON.parse(JSON.stringify(p)))), want);
    // Something the student typed in themselves has no name from the site.
    A.equal(P.nameOf('Research'), ''); A.equal(P.courses(P.clean({ ...P.fresh(), extra: [{ id: 'x1', name: 'Research', hrs: 2 }], sem: { ...P.fresh().sem, x1: 3 } })).find(c => c.id === 'x1').title, 'Extra class');
  }],
  // Right today. It is here so nobody copies BME's plan page, which puts Capstone first and breaks BME's own chart.
  ['2.3a Capstone stays in 8 and still needs BMED 3110 before it or with it', () => { const { P } = lib(), c = req(P, 'BMED 4602/4723'); A.equal(c.std, 8); A.equal(req(P, 'BMED 3110').std, 7); A([...c.before, ...c.with].includes('BMED 3110'), 'the rule is gone'); }],
  ['2.6a AP World History and African American Studies fill a social science spot', () => {
    const { P, C } = lib(), miss = [];
    for (const [k, s] of [['world', 4], ['world', 5], ['afam', 4], ['afam', 5]]) { if (!C.AP.some(a => a.key === k)) stop(`the exam "${k}" is not in credit.js`); const p = C.apply(P.fresh(), { ap: { [k]: s }, has: [], skip: [] }); if (!P.courses(p).some(c => c.t === 0 && /^Social Science/.test(c.id))) miss.push(`${k} ${s}`); }
    A.deepEqual(miss, [], `these fill nothing: ${miss.join(', ')}`);
  }],
  ['2.6b AP Chemistry with a 5 is 4 hours', () => { const { C } = lib(), r = C.sort({ ap: { chem: 5 }, has: [], skip: [] }).recs.find(x => x.code === 'CHEM 1310') || stop('a 5 in AP Chemistry no longer gives CHEM 1310'); A.equal(r.hrs, 4, `the site records ${r.hrs} hours`); }],
  ['2.7 the BMED 4765 note names BMED 4000, and its rule did not change', () => { const { P } = lib(), d = P.DATA.depth.find(x => x.code === 'BMED 4765') || stop('BMED 4765 is not on the depth list'); A.deepEqual(d.before, ['CHEM 3511'], 'the rule changed'); A(/BMED 4000/.test(d.note), `the note says "${d.note}"`); }],
  ['2.10 Robotics has the values from the catalog', () => {
    const { P } = lib(), d = minor(P, 'robo'), g = d.groups, off = [];
    if (d.upper !== 12) off.push('12 hours at the 3000 level');
    for (const c of ['CS 3630', 'ECE 4560']) if (!g[0].opts.includes(c)) off.push(`${c} in the core`);
    if (!g[1].opts.includes('BMED 3500')) off.push('BMED 3500 in the electives');
    if ((P.MIN.courses['ECE 4560'] || [])[1] !== 4) off.push('ECE 4560 at 4 hours');
    A.deepEqual(off, [], `missing: ${off.join(', ')}`);
  }],
  // ---------- the rest of Part 2, written with the fixes
  ['2.6c HTS 1XXX on a transcript goes to a social science spot, and a third one is left as an extra', () => {
    const { P, C } = lib(), T = load('transcript.js'), { transcript } = require(path.join(__dirname, 'paths', 'made-up.js'));
    const sg = T.suggest(T.parse(transcript({ ap: [['HTS 1XXX', 3]], terms: [['F', 2026, [['MATH 1551', 2, 'A'], ['CHEM 1211K', 4, 'B']]]] }))), r = sg.recs.find(x => x.code === 'HTS 1XXX') || stop('HTS 1XXX was not read');
    A.equal(r.kind, 'soc');
    // Two exams that give HTS 1XXX fill two social science spots.
    const two = C.apply(P.fresh(), { ap: { world: 5, afam: 4 }, has: [], skip: [] }); A.deepEqual(P.courses(two).filter(c => c.t === 0).map(c => `${c.id}=${c.code}`).sort(), ['Social Science 1=HTS 1XXX', 'Social Science 2=HTS 1XXX (2)']);
    // More credit than the three spots hold: the classes that are on the social science list take the spots, and the credit that only may count is kept as extra.
    const p = C.apply(P.fresh(), { ap: { world: 5, afam: 5, psych: 5, macro: 5, micro: 5 }, has: [], skip: [] }), got = P.courses(p).filter(c => c.t === 0);
    A.deepEqual(got.filter(c => /^Social Science/.test(c.id)).map(c => c.code).sort(), ['ECON 2105', 'ECON 2106', 'PSYC 1101']); A.deepEqual(got.filter(c => c.extra).map(c => c.code).sort(), ['HTS 1XXX', 'HTS 1XXX (2)']);
    // AP Chemistry with a 5 still stands for CHEM 1211K in the plan, and the plan's hours do not change.
    const q = C.apply(P.fresh(), { ap: { chem: 5 }, has: [], skip: [] }); A.equal(q.sem['CHEM 1211K'], 0); A.equal(P.courses(q).reduce((a, c) => a + (c.ft ? 0 : c.hrs), 0), P.TOTAL);
  }],
  ['2.10b ECE 4560 is 4 hours, runs in fall, and says what it needs', () => {
    const { P } = lib(), l = P.info('ECE 4560') || stop('ECE 4560 is not in the class list');
    A.deepEqual([P.MIN.courses['ECE 4560'][1], l.h, l.f, l.s, l.u], [4, 4, 4, 0, 0]); A.equal(P.offOf('ECE 4560'), 'F');
    A(/ECE 3550/.test(P.lacks(P.courses(P.clean(P.fresh())), 'ECE 4560', 5)), 'a plan without ECE 3550 is not told ECE 4560 needs it');
    // With ECE 3550 finished first nothing is missing.
    const f = P.fresh(), p = P.clean({ ...f, pick: { 'Breadth Elective 1': 'ECE 3550' }, sem: { ...f.sem, 'Breadth Elective 1': 5 } }); A.equal(P.lacks(P.courses(p), 'ECE 4560', 7), '');
    // Every class a minor names has a title and hours the site can show.
    const bare = P.minorList.flatMap(d => (d.groups || []).flatMap(g => g.opts).concat(d.path || [])).filter(c => !P.nameOf(c)); A.deepEqual([...new Set(bare)], []);
  }],
  // Changed on purpose on December 25, 2026. The audit's point was that the words and the colors agree at the edge: the words said "under a 3.05" and a class at exactly
  // 3.05 was colored hardest. The owner moved the cut points that day: "3.2 and below is red, 3.2 to 3.7 is yellow, 3.7 and up is green". The words say "a 3.2
  // average GPA or lower" and "3.7 or higher", so a class at exactly 3.20 is hardest and one at exactly 3.70 is easiest, and this holds the two together.
  ['2.8f the averages the site calls hardest are all 3.2 or lower, the easiest are all 3.7 or higher, and the day they were read is kept in one place', () => {
    const { P } = lib(), src = fs.readFileSync(path.join(APP, 'ui.js'), 'utf8'); A.equal(P.tier('BMED 3100'), 1); A(P.gpa('BMED 3100') <= 3.2);
    A(src.includes('Hardest, a 3.2 average GPA or lower</li>') && src.includes('Easiest, 3.7 or higher</li>'), 'How it works does not give the two cut points');
    let edge = 0; for (const c of Object.keys(P.LIST.c)) { const g = P.gpa(c), t = P.tier(c); if (!g) { A.equal(t, 0, c + ' has no grades and has a color'); continue; } A.equal(t, g <= 3.2 ? 1 : g < 3.7 ? 2 : 3, `${c} averages ${g} and is colored ${t}`); if (g === 3.2 || g === 3.7) edge++; }
    if (!edge) stop('no class averages exactly 3.20 or 3.70 today, so the edges are not tried');
    // The semester estimate did not move with the colors. It still asks whether a class is under 3.05 or 3.4 when it counts the hardest classes of a semester.
    // Changed on purpose on December 25, 2026: its levels go by the owner's hour bands now (tests/test-guide.js), so the words for BME's own plan are the new ones.
    // Optimize did, later the same day: it spreads the red classes, and tests/test-optimize.js holds that.
    for (const c of Object.keys(P.LIST.c)) { const g = P.gpa(c); A.equal(P.weigh(c), !g ? 0 : g < 3.05 ? 1 : g < 3.4 ? 2 : 3, c + ' weighs differently in the estimate'); }
    const G = load('guide.js'), cs = P.courses(P.fresh()); A.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map(t => G.size(P, cs, t).word), ['Moderate', 'Very heavy', 'Moderate', 'Heavy', 'Heavy', 'Heavy', 'Moderate', 'Heavy'], 'the estimate for BME\'s own plan moved');
    // The sentence about the hardest tier names every red class of the semester, so it agrees with the bars: MATH 1553 is 3.12, red now, and is named with the other two.
    A(G.size(P, cs, 1).why.includes('CHEM 1211K, MATH 1551 and MATH 1553 are all in the hardest tier.'), 'semester 1 does not name its three red classes: ' + G.size(P, cs, 1).why.join(' '));
    A(/^(January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}, 20\d\d$/.test(P.ccRead), 'P.ccRead is not a date');
    const ui = fs.readFileSync(path.join(APP, 'ui.js'), 'utf8'); A(!/read December \d+, 20\d\d/.test(ui), 'ui.js still has the date typed in, so the two can drift apart');
  }],
  ['1.27 Optimize puts BMED 4765 after BMED 4000, never with it or before it', () => {
    const { P, O } = lib(), bad = [];
    for (const likes of ['', ...Object.keys(O.LIKES)]) for (const minor of ['premed', 'none']) { const r = O.best(P.clean(P.fresh()), { likes, minor, med: minor === 'premed', aim: 'time', max: 16 }); if (!r) stop('Optimize made no plan'); const cs = P.courses(r.p), a = cs.find(c => c.code === 'BMED 4765'), b = cs.find(c => c.code === 'BMED 4000'); if (a && !(b && b.t < a.t)) bad.push(`${minor === 'premed' ? 'pre-med' : 'no minor'} and ${O.LIKES[likes] || 'no interests'}`); }
    A.deepEqual(bad, [], `${bad.length} of ${2 * (Object.keys(O.LIKES).length + 1)} plans have it wrong, like ${bad[0]}`);
  }],
  ['1.27b a student who picked BMED 4765 keeps it when Optimize runs, BMED 4000 is moved ahead of it, and no rule is left in the plan', () => {
    const { P, O } = lib(), key = 'BMED 4000>BMED 4765', f = P.fresh(), at = (q, code) => P.courses(q).find(c => c.code === code).t;
    // The student put BMED 4765 in a depth spot in semester 7, with CHEM 3511 before it. BMED 4000 is in semester 8 in the standard plan.
    const mine = P.clean({ ...f, pick: { 'Depth Elective 1': 'BMED 4765', 'Breadth Elective 1': 'CHEM 3511' }, sem: { ...f.sem, 'Depth Elective 1': 7, 'Breadth Elective 1': 5 } });
    if (!(at(mine, 'BMED 4000') > 7)) stop('BMED 4000 is no longer after semester 7 in the standard plan');
    // Placed by hand it is not a problem. The note on its card is how the student hears about it.
    A.deepEqual(Object.keys(P.issues(P.courses(mine))), []); A(/BMED 4000/.test(P.DEPTH['BMED 4765'].note));
    for (const likes of ['', 'm']) for (const minor of ['none', 'premed']) { const r = O.best(mine, { likes, minor, med: minor === 'premed', aim: 'time', max: 17 }) || stop('Optimize made no plan'), cs = P.courses(r.p), tag = `${likes || 'no interests'}, ${minor}`;
      A.equal(cs.find(c => c.id === 'Depth Elective 1').code, 'BMED 4765', tag + ': the class the student picked was swapped out'); A(at(r.p, 'BMED 4000') < at(r.p, 'BMED 4765'), tag + ': BMED 4000 is not ahead of it');
      A(!(key in r.p.rules), tag + ': the order was left in the plan as a rule'); A.equal(Math.max(...cs.filter(c => !c.gone).map(c => c.t)), 8, tag + ': the plan got longer'); A.deepEqual(Object.keys(P.issues(cs)), [], tag); }
    // A student who switched that order off themselves is left alone.
    const off = O.best(P.clean({ ...mine, rules: { [key]: 'off' } }), { likes: '', minor: 'none', med: false, aim: 'time', max: 17 }); A.equal(off.p.rules[key], 'off');
  }],
  // The next three are not audit items. They were found on the way and he said yes to them on December 23, 2026 (his answer 8).
  ['words 1: no class line tells a student which class to take, and CHEM 1315 says what BME has in its place', () => {
    const { L } = lib(), bad = Object.keys(L.c).filter(c => /\bTake [A-Z]{2,5} \d{4}|\binstead\b/.test(L.c[c].w || '')).map(c => `${c}: ${L.c[c].w}`);
    A.deepEqual(bad, [], bad.join(' | '));
    A.equal(L.c['CHEM 1315'].w, "One semester of organic chemistry for engineers. BME's pre-health plan has CHEM 2311 in its place.");
    // The list is built from tools/pitch.txt, so the next build has to say the same.
    const pitch = fs.readFileSync(path.join(APP, '..', 'tools', 'pitch.txt'), 'utf8'); A(!/Take CHEM 2311 instead/.test(pitch), 'tools/pitch.txt still has the old line, so the next build of the list would bring it back');
    A(pitch.includes("CHEM 1315||One semester of organic chemistry for engineers. BME's pre-health plan has CHEM 2311 in its place."), 'tools/pitch.txt does not have the new line');
  }],
  ['words 3: a season typed by hand never disagrees with the saved class lists, so MGT 3743 can sit in a spring', () => {
    const { P, L } = lib(), bad = [];
    for (const [code, v] of Object.entries(P.MIN.courses)) { const typed = v[5], l = L.c[code]; if (typed && l && (typed === 'F' && l.s > 0 || typed === 'S' && l.f > 0)) bad.push(`${code} is typed ${typed === 'F' ? 'fall' : 'spring'} only and ran in ${l.f} falls and ${l.s} springs`); }
    A.deepEqual(bad, [], bad.join('. '));
    A.equal(P.offOf('MGT 3743'), '', 'MGT 3743 is still held to one season');
    // Put into a spring by hand it is not marked as a season it does not run in.
    const z = P.fill(P.fresh(), 'engbus', 18), at = x => P.courses(z.p).find(c => c.code === x), id = at('MGT 3743').id, spring = [4, 6, 8].find(t => t < at('MGT 3744').t);
    if (!spring) stop('no spring ahead of MGT 3744 to try it in');
    const q = P.clean({ ...z.p, sem: { ...z.p.sem, [id]: spring } }), c = P.courses(q).find(x => x.id === id);
    A.equal(c.t, spring); A(!P.wrongTerm(c), 'MGT 3743 in a spring is marked as the wrong season'); A.equal(P.never(q, c), '');
    // The other three still follow the lists, which have them in one season only.
    A.deepEqual(['MGT 3744', 'MGT 4741', 'MGT 4742'].map(P.offOf), ['S', 'F', 'S']);
  }],
  // ---------- Part 1 item 7, written with the fix: a D is a pass, the two 2.0 averages BME asks for, and the classes that want a C in the one before
  ['1.7 a D is a pass, both averages BME asks for are worked out, and a class that wants a C in the one before it is never ready after a D', () => {
    const { P, O } = lib(), G = load('gpa.js'), T = load('transcript.js'), { transcript } = require(path.join(__dirname, 'paths', 'made-up.js')), ui = fs.readFileSync(path.join(APP, 'ui.js'), 'utf8');
    // The pairs, read off the registrar's Spring 2027 class list as saved on November 4, 2026: a class, and each class before it that the list wants a C in.
    A.deepEqual(P.NEEDC, { 'ECE 2026': ['MATH 1552', 'MATH 1553', 'CS 1301/1371'], 'CS 1331': ['CS 1301/1371'], 'CS 1332': ['CS 1331'], 'CS 2110': ['CS 1331'], 'CS 2340': ['CS 1332'], 'CS 3510': ['CS 1332', 'CS 2050'],
      'CS 3600': ['CS 1332'], 'CS 3630': ['CS 1332'], 'CS 4510': ['CS 3510'], 'CS 4540': ['CS 3510'], 'CS 4641': ['CS 1332'], 'MGT 4742': ['MGT 4741'] });
    // A D is a pass in every required class, so none of them is in the table. And every name in it is a class the site knows.
    A(!P.DATA.required.some(c => P.NEEDC[c.code]), 'a required class is in the table of classes that want a C');
    for (const c of [...Object.keys(P.NEEDC), ...Object.values(P.NEEDC).flat()]) A(P.nameOf(c), c + ' is in the table and is not a class the site knows');

    // A made up student: a D in MATH 1551 and in CS 1371 in the fall, a D in CS 1331 and a C in MATH 1552 in the spring.
    const made = cs => T.apply(T.suggest(T.parse(transcript({ terms: [['F', 2025, [['CS 1371', 3, cs], ['MATH 1551', 2, 'D'], ['MATH 1553', 2, 'B'], ['BMED 1000', 1, 'A'], ['ENGL 1101', 3, 'A']]], ['S', 2026, [['CS 1331', 3, 'D'], ['MATH 1552', 4, 'C'], ['ENGL 1102', 3, 'A']]]] })))).p;
    const z = made('D'), at = (p, code) => P.courses(p).find(c => c.code === code);
    // The D is a pass: MATH 1551 is finished, is not planned again, and nothing after it is held back.
    A(at(z, 'MATH 1551').done && P.courses(z).filter(c => c.code === 'MATH 1551').length === 1, 'MATH 1551 with a D is not a finished class');
    A.equal(P.lowFor(z, 'MATH 1552'), null); A.equal(P.lowSay(z, 'MATH 2551'), '');
    // The classes that want a C. ECE 2026 wants one in CS 1371, CS 1332 in CS 1331, and CS 2340 comes after CS 1332.
    A.deepEqual(P.lowFor(z, 'ECE 2026'), { low: ['CS 1301/1371'], via: '' }); A.equal(P.lowSay(z, 'CS 1331'), 'needs a C in CS 1301/1371');
    A.equal(P.lowSay(z, 'CS 1332'), 'needs a C in CS 1331'); A.equal(P.lowSay(z, 'CS 2340'), 'after CS 1332, which needs a C in CS 1331');
    // With a B in CS 1371, ECE 2026 is not held: MATH 1552 is a C and MATH 1553 a B.
    A.equal(P.lowFor(made('B'), 'ECE 2026'), null);
    // A grade tapped for a class that is not finished is a guess, and a grade left over from another class in that spot is not this class's grade. Neither counts.
    const early = P.clean({ ...P.fresh(), now: 1, grades: { 'MATH 1552': { c: 'MATH 1552', p: [['D', 4]] } } }); A.equal(P.lowFor(early, 'ECE 2026'), null, 'a grade for a class that is not finished held ECE 2026 back');
    const done = g => P.clean({ ...P.fresh(), now: 3, grades: { 'MATH 1552': g } });
    A.deepEqual(P.lowFor(done({ c: 'MATH 1552', p: [['D', 4]] }), 'ECE 2026'), { low: ['MATH 1552'], via: '' }); A.equal(P.lowFor(done({ c: 'MATH 1552', p: [['C', 4]] }), 'ECE 2026'), null); A.equal(P.lowFor(done({ c: 'MATH 9999', p: [['D', 4]] }), 'ECE 2026'), null);
    // The picks for an open depth spot leave ECE 2026 out after the D, and have it after a C.
    const picks = p => O.ideas(p, 'Depth Elective 3', 60).map(i => i.code);
    if (!picks(done({ c: 'MATH 1552', p: [['C', 4]] })).includes('ECE 2026')) stop('ECE 2026 is not a pick even with a C, so this proves nothing');
    A(!picks(done({ c: 'MATH 1552', p: [['D', 4]] })).includes('ECE 2026'), 'ECE 2026 is a pick for a depth spot after a D in MATH 1552');
    // Adding a whole minor leaves out the class that wants the C and what comes after it, and says which and why.
    const r = P.fill(z, 'cspe', 17); A.deepEqual([r.held, r.why], [['CS 1332', 'CS 2340'], 'needs a C in CS 1331']); A(r.added.length && !r.added.some(c => r.held.includes(c)));
    A.deepEqual(P.fill(P.fresh(), 'cspe', 17).held, [], 'a plan with no grades has nothing held back');

    // The two averages. A D and a B over two hours each and a C over four make 2.00 across the math classes. BMED 1000 is the one required BMED class with a grade.
    let c = G.calc(P, z); A.deepEqual([c.math, c.core], [2, 4]);
    // A BMED class that is an elective counts in neither: the catalog's words are "all BMED coursework required by name and number".
    const spot = P.courses(z).find(x => x.slot && P.kindOf(x) === 'depth').id, withElective = P.clean({ ...z, now: 4, pick: { ...z.pick, [spot]: 'BMED 3500' }, sem: { ...z.sem, [spot]: 3 }, grades: { ...z.grades, [spot]: { c: 'BMED 3500', p: [['C', 3]] } } });
    c = G.calc(P, withElective); if (c.major === 4) stop('the made up plan did not take a grade for BMED 3500'); A.deepEqual([c.core, c.math], [4, 2], 'a BMED elective moved the average of the required BMED classes');
    A.deepEqual(G.MATH5, ['MATH 1551', 'MATH 1552', 'MATH 1553', 'MATH 2551', 'MATH 2552']);
    // The words, from the audit's facts sheet (rows 20 and 21), and the line about checking with an advisor is gone.
    A(ui.includes("${outLink(DEGREE, 'BME asks for a 2.0 average')} in its required BMED classes.</p>") && ui.includes("${outLink(DEGREE, 'BME asks for a 2.0 average')} across MATH 1551, 1552, 1553, 2551 and 2552.</p>"), 'the GPA card or the import screen lost a sentence about a 2.0 average');
    A(!/Worth checking with your advisor|I do not check grades|need a C in the one before/.test(ui), 'the blanket line about a D is back');
  }],
  ['1.51 a minor taken off the list the right way stays in every saved plan that has it, and nobody else is offered it', () => {
    // The site's rules are read again here after four minors are marked off the way minors.js says to: three names moved from names to off, and off: true on two detailed ones.
    const M = load('minors.js'), was = { names: M.names, off: M.off }, gone = ['Computing and Business', 'Technology and Business', 'Biomedical Engineering'];
    // What the two minors said before this test marked them off, so they go back to exactly that. They used to be set to not off, which is wrong the day one is off for real.
    const put = (d, v) => { if (v === undefined) delete d.off; else d.off = v; };
    const eb = M.detailed.find(d => d.key === 'engbus') || stop('the Engineering and Business minor is not in minors.js'), ai = M.detailed.find(d => d.key === 'aiml') || stop('the AI minor is not in minors.js');
    const forget = () => { for (const k of Object.keys(require.cache)) if (k.startsWith(APP + path.sep) && !k.endsWith('minors.js')) delete require.cache[k]; };
    A(Array.isArray(M.off), 'minors.js lost its off list, the place a name goes when it leaves the list');
    for (const n of gone) if (!M.names.includes(n)) stop(`${n} is not in the names list`);
    const wasOff = [eb.off, ai.off];
    try {
      M.names = M.names.filter(n => !gone.includes(n)); M.off = [...was.off, ...gone]; eb.off = true; ai.off = true; forget();
      const { P, O } = lib(), old = n => JSON.parse(fs.readFileSync(path.join(__dirname, 'old-plans', 'file', n + '.bmeplan.json'), 'utf8')).plan;
      // Saved plans 13, 14 and 15 are the ones the audit saw lose their minor and both marked classes.
      for (const n of ['13-minor-computing-and-business', '14-minor-technology-and-business', '15-minor-biomedical-engineering']) {
        const o = old(n), q = P.clean(o); A(o.minors.length === 1 && Object.keys(o.tags).length === 2, `${n} no longer holds one minor and two marked classes`);
        A.deepEqual([q.minors, q.tags], [o.minors, o.tags], `${n}: the minor or the classes marked for it are gone from the saved plan`);
        A(P.offered(q).some(x => x.key === o.minors[0]), `${n}: the plan has the minor and the list to pick from hides it`);
      }
      for (const k of ['engbus', 'aiml']) A.deepEqual(P.clean({ ...P.fresh(), minors: [k] }).minors, [k], `${k} is marked off and left a plan that has it`);
      // A plan without them is not offered them, in the Minors list or by Optimize.
      const f = P.fresh(), shown = P.offered(f).map(x => x.key);
      for (const k of ['engbus', 'aiml', ...gone.map(n => 'x-' + n)]) { A(P.minorList.some(x => x.key === k && x.off), `${k} is not in the list as off`); A(!shown.includes(k), `${k} is marked off and still offered to a plan without it`); }
      // Changed on purpose on December 28, 2026. This line held the count as "all of them but five", which is only true while nothing is off for real.
      // So moving a name to off the way the records say to turned this test red. It now says what it meant: every minor that is not off is offered, and no other.
      A.equal(shown.length, P.minorList.filter(x => !x.off).length);
      const r = O.best(P.fresh(), { likes: 'a', minor: 'pick', aim: 'time', max: 16 }); A(!r.p.minors.includes('aiml'), 'Optimize picked a minor that is marked off for a student who does not have it');
      A(P.minorList.some(x => x.key === 'premed' && !x.off), 'the pre-med key is gone or off');
    } finally { M.names = was.names; M.off = was.off; put(eb, wasOff[0]); put(ai, wasOff[1]); forget(); }
    // Back on the real list, every minor that is not off is offered, and the same student is offered the AI minor.
    const { P, O } = lib(); A.equal(P.offered(P.fresh()).length, P.minorList.filter(x => !x.off).length); A(O.best(P.fresh(), { likes: 'a', minor: 'pick', aim: 'time', max: 16 }).p.minors.includes('aiml'), 'the check above proves nothing: this student is not offered the AI minor on the real list either');
    // The page reads the offered list in both places a minor is picked.
    const ui = fs.readFileSync(path.join(APP, 'ui.js'), 'utf8');
    A(ui.includes('L = Plan.offered(p).filter(hit)') && ui.includes("return Plan.offered(p).filter(x => x.path && x.key !== 'premed')"), 'the Minors card or the Optimize questions no longer read the offered list');
  }],
  ['1.53 and 1.54 the page hears another tab save, keeps saved text it cannot read, and has a sentence for each', () => {
    const ui = fs.readFileSync(path.join(APP, 'ui.js'), 'utf8');
    A(ui.includes("addEventListener('storage', e => { if (e.key === KEY && e.newValue) catchUp(e.newValue); });"), 'the page no longer listens for a save made in another tab');
    A(ui.includes("const CAUGHT = 'This plan was changed in another tab, so this one caught up.';") && ui.includes('`${on.name} was deleted in another tab.`'), 'a sentence about another tab is gone or changed');
    A(ui.includes("catch (e) { unread = true; localStorage.setItem(KEY + '-unread', raw); }"), 'saved text that cannot be read is no longer copied to a second key');
    A(ui.includes("const UNREAD = 'The plan saved in this browser could not be read, so this is a new plan. What was saved is still in this browser.';") && ui.includes("if (unread) toast(UNREAD, [['Ok', () => toast(), 1]]);"), 'the page no longer says the plan could not be read');
  }],
  ['1.15 the class card reads every section of a class, and has words for every kind of section with no hours', () => {
    const W = load('week.js'), T = load('times.js'), ui = fs.readFileSync(path.join(APP, 'ui.js'), 'utf8'), gt = fs.readFileSync(path.join(APP, '..', 'tools', 'gt.py'), 'utf8');
    const paid = c => W.rows(c).filter(x => x.r[2] > 0), side = c => W.rows(c).filter(x => !(x.r[2] > 0));
    // BMED 2110: section A carries the 3 hours and has no time. Its four studios have the times.
    A.deepEqual(paid('BMED 2110').map(x => [x.id, x.r[1], x.r[2], x.r[4].length]), [['A', '26810', 3, 0]]); A.equal(side('BMED 2110').filter(x => x.r[4].length).length, 4);
    // BMED 3600: one lecture and three studios. PHYS 2211: every lecture also meets Monday at 6:30 pm, and it has 50 sections with no hours.
    A.deepEqual([paid('BMED 3600').length, side('BMED 3600').map(x => x.r[3]).join('')], [1, 'SSS']);
    A(paid('PHYS 2211').length === 7 && paid('PHYS 2211').every(x => x.r[4].length === 2 && x.r[4].some(q => q[0] === 'M' && q[1] === 1110)), 'a PHYS 2211 lecture lost its Monday evening meeting'); A.equal(side('PHYS 2211').length, 50);
    // A class that stands for two has the class number in front of each section.
    A(W.rows('CS 1301/1371').every(x => /^CS 13[07]1 /.test(x.id)) && W.rows('BMED 3600').every(x => !/ /.test(x.id)), 'the section names of a joined class lost their class number');
    // Every kind of section with no hours in the saved list has words on the card, and the tool that builds the list stops at a kind it has no words for.
    const SIDE = (ui.match(/const SIDE = \{([^}]+)\};/) || stop('SIDE is gone from ui.js'))[1], has = k => new RegExp('\\b' + k + ": '").test(SIDE), kinds = new Set(Object.values(T).flat().filter(r => !(r[2] > 0)).map(r => r[3]));
    for (const k of kinds) A(has(k), `a section with no hours is of kind ${k}, and the card has no words for it`);
    A(gt.includes("if not s[2]: assert ty in SIDE.get(ty[0],()),"), 'gt.py no longer stops at a kind of section the card has no words for');
    for (const k of (SIDE.match(/\b[A-Z](?=: ')/g) || [])) A(gt.includes(`'${k}':{`), `gt.py does not know the kind ${k} that the card has words for`);
    // The card and What to take next both hand the class to the list.
    A(ui.includes('timesBody = (code, l) => `${sections(l, code)}<p class="s">Saved ${SAVED}.') && ui.includes("${sections(l, c.code)}</details>"), 'a list of sections no longer gets its class');
  }],
  ['1.23 Robotics is done only with one 2000 level class at most and electives from two of its four areas', () => {
    const { P } = lib(), d = minor(P, 'robo'), spots = ['Depth Elective 1', 'Depth Elective 2', 'Depth Elective 3', 'Breadth Elective 5', 'Breadth Elective 4'];
    const robo = codes => P.minor(P.clean({ ...P.fresh(), minors: ['robo'], pick: Object.fromEntries(codes.map((c, i) => [spots[i], c])), tags: Object.fromEntries(codes.map((c, i) => [spots[i], 'robo'])) }), 'robo');
    // A set that follows every rule is done, or the rest proves nothing.
    const good = robo(['BMED 4739', 'BMED 4781', 'BMED 4783', 'ECE 3550', 'ME 4452']); A(good.done && !good.todo.length, 'a Robotics minor that follows every rule is not done');
    // Two 2000 level classes: only one counts.
    const low = robo(['BMED 4739', 'BMED 4783', 'ECE 2026', 'ECE 3550', 'ME 2202']); A(!low.done && low.got === 12, `two 2000 level classes: done is ${low.done} with ${low.got} hours`);
    // Four electives, all in perception.
    const one = robo(['BMED 4739', 'BMED 4781', 'BMED 4783', 'ECE 4271', 'ECE 4180']); A(!one.done, 'electives from one area and the minor says done'); A.deepEqual(one.todo, ['electives from two of its four areas']);
    // The group itself is not done either, on the minor card or in Your degree, though it has its 12 hours.
    A.deepEqual(one.groups.map(g => [g.got >= g.hrs, g.met, g.covered]), [[true, true, 0], [true, false, 1]]); A.deepEqual(good.groups.map(g => g.met), [true, true]);
    const ui = fs.readFileSync(path.join(APP, 'ui.js'), 'utf8'); A(ui.includes("g.met ? 'done' : g.got >= g.hrs ? `${g.covered} of ${g.cover} areas`") && ui.includes('const ok = s.rules && g.met;'), 'the minor card or Your degree calls a group done by its hours alone');
    // The areas, as the catalog page lists them. Read on December 25, 2026.
    const g = d.groups.find(x => x.areas) || stop('no group of the Robotics minor names its areas');
    A.deepEqual(g.areas, { autonomy: ['AE 4552', 'CS 3600', 'CS 4641', 'CS 4649', 'ECE 4555'], controls: ['AE 3531', 'ECE 3550', 'ME 4452', 'ECE 4550', 'ME 4012', 'ME 4405'], mechanics: ['AE 2220', 'CEE 2040', 'ME 2202', 'AE 3530', 'ME 4189'], perception: ['BMED 3500', 'BMED 4781', 'BMED 4783', 'CS 4476', 'CS 4616', 'ECE 2026', 'ECE 4180', 'ECE 4271'] });
    A.equal(g.cover, 2); for (const c of g.opts) A(Object.values(g.areas).flat().includes(c), `${c} is offered as a Robotics elective and is in none of the four areas`);
    A.deepEqual(d.groups[0].opts.slice().sort(), ['BMED 4739', 'CS 3630', 'ECE 4560', 'ME 4451']); A.equal(P.MIN.courses['ECE 4560'][1], 4);
  }],
  ['1.24 a class shared between minors is counted the way each minor allows, and pre-med never counts as a minor', () => {
    const { P } = lib(), spots = ['Breadth Elective 1', 'Breadth Elective 2'], ui = fs.readFileSync(path.join(APP, 'ui.js'), 'utf8');
    const sh = (minors, pick) => P.shared(P.clean({ ...P.fresh(), minors, pick }));
    // The four minors that say so on their own pages, each with the page.
    A.deepEqual(P.minorList.filter(x => x.alone).map(x => [x.key, x.alone]).sort(), [['aiml', 'https://catalog.gatech.edu/programs/minor-artificial-intelligence-machine-learning'], ['hmed', 'https://hmed.cos.gatech.edu/'], ['hms', 'https://catalog.gatech.edu/programs/minor-health-medicine-society/'], ['robo', 'https://catalog.gatech.edu/programs/minor-robotics/']]);
    // AI and machine learning with Robotics both count BMED 4783, and neither may.
    A.deepEqual(sh(['aiml', 'robo'], { 'Depth Elective 3': 'BMED 4783' }), { hrs: 3, alone: [{ key: 'aiml', codes: ['BMED 4783'] }, { key: 'robo', codes: ['BMED 4783'] }] });
    // Pre-med is not a minor: with the chemistry minor nothing is shared.
    const chem = { 'CHEM 1315': 'CHEM 2311', 'Breadth Elective 1': 'CHEM 2312', 'Breadth Elective 2': 'CHEM 3511' };
    A.deepEqual(sh(['premed', 'chem'], chem), { hrs: 0, alone: [] }); A.equal(P.sharedHours(P.clean({ ...P.fresh(), minors: ['premed', 'chem'], pick: chem })), 0);
    // Two minors with no rule of their own: one shared class is 3 hours, two are 6.
    A.deepEqual(sh(['csai', 'cspe'], { [spots[0]]: 'CS 1332' }), { hrs: 3, alone: [] }); A.deepEqual(sh(['csai', 'cspe'], { [spots[0]]: 'CS 1332', [spots[1]]: 'CS 3790' }), { hrs: 6, alone: [] });
    A.equal(P.MIN.rules.shared, 3);
    // The words, and where they show: the list of minors and the card of the minor.
    A(ui.includes("esc(d.name) + ' cannot share a class with another minor.')") && ui.includes("outLink(MINORRULES, 'Two minors can share at most 3 hours.')"), 'a sentence about sharing is gone or changed');
    A(ui.includes("shareWarn() +") && ui.includes("${on ? shareWarn(d.key) : ''}"), 'the list of minors or the minor card no longer shows the sharing line');
    A(!ui.includes('some minors allow none'), 'the old line that covered every case is back');
  }],
  ['1.19 a plan keeps no grade the student did not ask it to keep, and a plan saved as a file is that plan', () => {
    const { P } = lib(), T = load('transcript.js'), { transcript, SOPHOMORE } = require(path.join(__dirname, 'paths', 'made-up.js')), ui = fs.readFileSync(path.join(APP, 'ui.js'), 'utf8');
    // The screen that shows what was read starts with "Save my grades" off, and nothing starts it on.
    A(ui.includes('gpa: r.gpa, keep: false}; review();'), 'the review screen no longer starts with "Save my grades" off');
    A(!/keep: true\}; review\(\)/.test(ui), 'the review screen starts with "Save my grades" on');
    // With the box off the plan holds no letter grade anywhere in it. With it on, it holds the eight this made up student has.
    const s = T.suggest(T.parse(SOPHOMORE)), off = T.apply({ ...s, keep: false }).p, on = T.apply({ ...s, keep: true }).p;
    A.deepEqual(off.grades, {}); A.equal(Object.keys(on.grades).length, 8);
    A(!/\[\s*\[\s*"[A-DF]"\s*,/.test(JSON.stringify(off)), 'a letter grade is somewhere in the plan though the box was off');
    A(/\[\s*\[\s*"[A-DF]"\s*,/.test(JSON.stringify(on)), 'this check can no longer see a letter grade in a plan that has them');
    // A file is the plan with its name and the day, so a plan with no grades saves a file with none.
    A(ui.includes("asFile = () => JSON.stringify({app: FILE, version: 1, saved: new Date().toLocaleDateString('en-CA'), name: cur().name, plan: p}, null, 1)"), 'a saved file is no longer the plan, its name and the day');
    // What the box costs while it is off, which the owner was told and said "sure thats fine" to (December 26, 2026): after a D in MATH 1552 the site cannot hold
    // ECE 2026 back, because it does not know about the D. The screen says so to the student that is true for.
    const d = T.suggest(T.parse(transcript({ terms: [['F', 2025, [['MATH 1551', 2, 'B'], ['CHEM 1211K', 4, 'B'], ['ENGL 1101', 3, 'A']]], ['S', 2026, [['MATH 1552', 4, 'D'], ['ENGL 1102', 3, 'A']]]] })));
    A.equal(P.lowFor(T.apply({ ...d, keep: false }).p, 'ECE 2026'), null); A.deepEqual(P.lowFor(T.apply({ ...d, keep: true }).p, 'ECE 2026'), { low: ['MATH 1552'], via: '' });
    A(ui.includes('<p class="s">Only you can see them.</p>${needC()}</section>') && ui.includes('The site only knows that while your grades are saved.'), 'the review screen no longer tells a student with a D what the box is for');
  }],
]);
