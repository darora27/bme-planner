// How heavy is a semester, what makes it that way, and what to take next.
// size(Plan, cs, t, opt) -> {pts, level, word, why, fix}. suggest(Plan, Optimize, p, t) -> ids that keep the whole plan on track.
// There is no public record of how Georgia Tech class combinations turn out. The scale is set against the 16 semesters in the two official BME four year plans (general and pre-health).
const Guide = (() => {
  // What the work is like. From the BME Student Advisory Board course guides (2018-19 and 2022-23), in our own words. h: 2 takes a lot of time outside class, 1 takes some. k: team project or lab.
  const LIKE = {
    'BMED 2110': {h: 2, d: 'Long homework sets every week, quizzes and two problem sessions. Start the homework early and do it with people.'},
    'BMED 2250': {h: 1, k: 'team', d: 'One open ended team problem all semester, with reports and presentations. The meetings add up.'},
    'BMED 2310': {h: 2, k: 'team', d: 'A team redesigns a medical device. CAD and take home work early, then mostly the project.'},
    'BMED 2400': {h: 1, d: 'A midterm, a final and a project that runs all semester and counts for most of the grade.'},
    'BMED 3100': {h: 1, d: 'A few big tests with a lot to memorize.'},
    'BMED 3110': {h: 2, k: 'lab', d: 'Only 2 hours on paper, but experiments, data and reports spill outside the lab time.'},
    'BMED 3310': {h: 2, d: 'Moves fast, with frequent homework and dense math. Work every problem you can find.'},
    'BMED 3410': {h: 1, d: 'Regular quizzes and hard homework. The exams are what people struggle with.'},
    'BMED 3520': {h: 1, d: 'Group homework every week, built around differential equations and simulations.'},
    'BMED 3600': {h: 1, k: 'team', d: 'Exams that follow the lectures, a lot of papers to read, and a team paper.'},
    'BMED 3610': {h: 1, k: 'lab', d: 'Cell culture in a small group. The hard part is finding lab time that works for everyone.'},
    'BMED 4602': {h: 2, k: 'team', d: 'Capstone. Plan on 3 to 6 hours of team meetings a week on top of the building.'},
    'BMED 4000': {h: 0, d: 'Short weekly reflections. Relaxed, but you have to show up.'},
    'BMED 1000': {h: 0, d: 'Reflection and planning, no exams.'},
    'BMED 4739': {h: 1, k: 'team', d: 'Robot math plus a robot your team builds mostly on its own.'},
    'BMED 4500': {h: 1, k: 'lab', d: 'More than five hours of lab a week, with reports.'},
    'BMED 4813': {h: 1, d: 'If it is the clinical observation section, expect two long hospital shifts a week.'},
    'BMED 4751': {h: 1, d: 'Free response exams and a lot of material properties to memorize.'},
    'CS 1331': {h: 2, d: 'A real step up from CS 1371. Upperclassmen say to keep the rest of that semester light.'},
    // The ones below are not in that guide. Only the lab part of the course is used.
    'CHEM 1211K': {h: 1, k: 'lab', d: 'Lecture plus a weekly lab.'}, 'CHEM 1212K': {h: 1, k: 'lab', d: 'Lecture plus a weekly lab.'}, 'PHYS 2211': {h: 1, k: 'lab', d: 'Lecture plus a weekly lab.'}, 'PHYS 2212': {h: 1, k: 'lab', d: 'Lecture plus a weekly lab.'}, 'CHEM 2380': {h: 1, k: 'lab', d: 'A lab class.'}, 'ECE 3741': {h: 0, k: 'lab', d: 'A one hour lab.'},
  };
  const like = code => LIKE[code] || (/^BMED (4602|4723)/.test(code) ? LIKE['BMED 4602'] : null), WORD = ['', 'Light', 'Normal', 'Heavy', 'Very heavy'];
  const pts = (P, c) => c.hrs * ({1: 1.35, 2: 1.15, 3: 1}[P.tier(c.code)] || 1) + ((like(c.code) || {}).h || 0) * .8;
  const names = L => L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' and ' + L[L.length - 1];
  const CUT = [17.6, 22.2, 24.6];
  function size(P, cs, t) {
    const L = cs.filter(c => c.t === t && !c.gone), hrs = L.reduce((a, c) => a + c.hrs, 0), s = L.reduce((a, c) => a + pts(P, c), 0), hard = L.filter(c => P.tier(c.code) === 1), big = L.filter(c => (like(c.code) || {}).h === 2), team = L.filter(c => (like(c.code) || {}).k === 'team'), why = [];
    let level = s < CUT[0] ? 1 : s <= CUT[1] ? 2 : s <= CUT[2] ? 3 : 4; const up = n => { level = Math.max(level, n); };
    if (hrs > 18) { up(hrs > 19 ? 4 : 3); why.push(`${hrs} hours. Georgia Tech's own plans never go over 17.`); }
    if (hard.length > 3) up(4); else if (hard.length > 2) up(3);
    if (hard.length > 1) why.push(`${names(hard.map(c => c.code))} are all in the hardest tier.`.replace('are all', hard.length === 2 ? 'are both' : 'are all'));
    if (big.length > 2) up(4); else if (big.length > 1) up(3);
    if (big.length > 1) why.push(`${names(big.map(c => c.code))} ${big.length > 2 ? 'all' : 'both'} take a lot of time outside class.`);
    if (team.length > 1) why.push(`${names(team.map(c => c.code))} ${team.length > 2 ? 'all' : 'both'} have a team project to schedule around.`);
    const top = L.slice().sort((a, b) => pts(P, b) - pts(P, a)).filter(c => P.tier(c.code) === 1 || (like(c.code) || {}).h === 2)[0];
    return {hrs, pts: s, level, word: WORD[level], why, hard, big, team, top};
  }
  // What to take in semester t so the rest still works. Uses the optimizer on the plan as it stands and reads off that semester.
  function suggest(P, O, p, t) {
    const left = P.pool(p); if (!left.length || !O) return []; const from = q => t % 1 || t <= O.next(q) ? q : P.clean({...JSON.parse(JSON.stringify(q)), now: t, live: false}); // semesters before this one are settled, so look only from here on
    const best = q => O.best(from(q), {likes: (p.pref || {}).likes || '', minor: p.minors[0] || 'none', aim: 'time', max: 17}), ids = new Set(left.map(c => c.id)), here = P.courses(p).filter(c => c.t === t && !c.gone), h0 = here.reduce((a, c) => a + c.hrs, 0);
    // Georgia Tech's own semester comes first, as long as everything in it can be taken now and the rest still fits in the same time.
    if (!p.minors.length && t % 1 === 0) { const try1 = left.filter(c => P.STD[c.id] === t), hrs = h0 + try1.reduce((a, c) => a + c.hrs, 0); if (try1.length && hrs >= 12 && hrs <= 17) { const q = P.clean(JSON.parse(JSON.stringify(p))); for (const c of try1) { delete q.out[c.id]; q.sem[c.id] = t; } const z = P.clean(q), cs = P.courses(z), bad = P.issues(cs), set = new Set(try1.map(c => c.id)); if (!Object.keys(bad).some(k => set.has(k)) && !cs.some(c => set.has(c.id) && !P.runs(z, c, t))) { if (!P.pool(z).length) return [...set]; const r = best(z); if (r && !r.moved && r.last <= Math.max(8, p.end)) { const more = P.courses(r.p).filter(c => c.t === t && ids.has(c.id) && !set.has(c.id)); if (hrs + more.reduce((a, c) => a + c.hrs, 0) <= 17) return [...set, ...more.map(c => c.id)]; } } } }
    const r = best(p); if (!r || r.moved) return []; return P.courses(r.p).filter(c => c.t === t && ids.has(c.id)).map(c => c.id);
  }
  const fits = (P, O, p) => { const r = O.best(p, {likes: '', minor: p.minors[0] || 'none', aim: 'time', max: 17}); return !!r && !r.moved && r.last <= p.end; };

  // ---------- what is left, why a class goes early, and what happens if it waits. All three only read the plan.
  // Every class the degree asks for, in the groups students think in. placed means it has a semester or credit.
  const GROUPS = [['math', 'Math'], ['sci', 'Science and engineering'], ['bmed', 'BMED core'], ['elec', 'Electives'], ['gen', 'General requirements']];
  const groupOf = (P, c) => { const k = P.kindOf(c); return k === 'depth' || k === 'breadth' ? 'elec' : k !== 'req' ? 'gen' : /^BMED /.test(c.id) ? 'bmed' : /^MATH /.test(c.id) ? 'math' : /^(ENGL|APPH) /.test(c.id) ? 'gen' : 'sci'; };
  const degree = (P, p) => P.every(p).filter(c => !c.gone && !c.extra && !c.work);
  function left(P, p) {
    const out = GROUPS.map(([key, name]) => ({key, name, items: [], got: 0, of: 0}));
    for (const c of degree(P, p)) { const g = out.find(x => x.key === groupOf(P, c)), placed = !(c.id in p.out); g.items.push({id: c.id, code: c.code, fam: c.fam, hrs: c.hrs, kind: P.kindOf(c), open: !!c.slot && !c.filled, placed, t: placed ? c.t : null}); g.of++; if (placed) g.got++; }
    for (const g of out) g.items.sort((a, b) => !!P.KINDS[a.kind] - !!P.KINDS[b.kind] || (P.KINDS[a.kind] ? 0 : a.id.localeCompare(b.id, 'en', {numeric: true})));
    const all = out.flatMap(g => g.items), todo = all.filter(i => !i.placed);
    return {groups: out, classes: todo.length, hours: todo.reduce((a, i) => a + i.hrs, 0), of: all.length};
  }
  // Who needs this class next, and the latest semester it can go before graduation slips. Only classes still ahead of the student count.
  function reason(P, p, id) {
    const cs = degree(P, p), by = Object.fromEntries(cs.map(c => [c.id, c])), L = P.links(cs), ahead = c => c && (c.id in p.out || c.t > 0 && !c.done);
    const kids = i => L.filter(l => l.a === i && ahead(by[l.b])), memo = {};
    const last = i => { if (memo[i] === undefined) { memo[i] = p.end; memo[i] = Math.min(p.end, ...kids(i).map(l => last(l.b) - (l.strict ? 1 : 0))); } return memo[i]; };
    const K = kids(id).sort((a, b) => b.strict - a.strict || (P.STD[a.b] || 99) - (P.STD[b.b] || 99));
    return {next: K.map(l => by[l.b].code), strict: !!K.length && K[0].strict, last: last(id)};
  }
  const some = L => L.length > 2 ? `${L[0]}, ${L[1]} and ${L.length - 2} more` : L.join(' and ');
  // The same thing in words a freshman knows. t is the semester the class is being offered for.
  function why(r, t) {
    if (!r.next.length) return 'Nothing waits on it, so any semester works.';
    const n = r.next.length, who = `${r.next[0]}${n > 1 ? ` and ${n - 1} more` : ''} ${n === 1 ? 'needs' : 'need'} it ${r.strict ? 'first' : 'by the same semester'}`;
    return t !== undefined && r.last <= Math.floor(t) ? `Take it now. ${who}, and any later you finish late.` : `${who}. It can wait until semester ${r.last}.`;
  }
  const short = r => r.next.length ? `Needed for ${r.next[0]}${r.next.length > 1 ? ` and ${r.next.length - 1} more` : ''}` : 'Nothing waits on it';
  // What happens if a placed class waits one more semester. null when that is not a real question (finished, credit, under way).
  function wait(P, p, id) {
    const cs = P.courses(p), c = cs.find(x => x.id === id); if (!c || !(c.t > 0) || c.done || c.gone || c.work || P.past(c) || p.live && c.t === p.now) return null;
    const lastUsed = q => Math.ceil(Math.max(0, ...P.courses(q).filter(x => !x.gone && !x.work).map(x => x.t))), was = P.termName(p, Math.max(p.end, lastUsed(p)));
    const next = P.terms({...p, end: Math.min(P.LAST, p.end + 1)}).find(t => t % 1 === 0 && t > c.t && !P.busy(p, t)); if (next === undefined) return null;
    if (!P.runs(p, c, next)) return {to: next, off: P.termName(p, next), was};
    // Finishing is the later of the plan's last semester and the last class placed. Classes not placed yet count through reason().
    const fin = Math.max(p.end, lastUsed(p)), need = next + (p.end - reason(P, p, id).last); if (need > P.LAST) return {to: next, stuck: true, was};
    // Move it, let whatever needs it slide later, and add a semester at the end only if nothing else works.
    const slide = q => { const f = P.pushLater(q); if (!f || f[id] !== undefined) return null; const w = P.clean({...q, sem: {...q.sem, ...f}}); return Object.keys(P.issues(P.courses(w))).length ? null : {p: w, ids: Object.keys(f)}; };
    let r = null, end = Math.max(fin, need); for (; end <= P.LAST && !r; end++) r = slide(P.clean({...JSON.parse(JSON.stringify(p)), end, sem: {...p.sem, [id]: next}}));
    if (!r) return {to: next, stuck: true, was};
    const after = P.courses(r.p), now = Math.max(need, lastUsed(r.p)), at = Object.fromEntries(cs.map(x => [x.id, x.t]));
    const moves = r.ids.map(i => after.find(x => x.id === i)).filter(Boolean).sort((a, b) => a.t - b.t).map(x => ({id: x.id, code: x.code, from: at[x.id], to: x.t}));
    const heavy = P.terms(r.p).filter(t => t % 1 === 0 && t >= c.t).map(t => ({t, a: size(P, after, t), b: size(P, cs, t)})).filter(x => x.a.level > 2 && x.a.level > x.b.level).map(x => ({t: x.t, word: x.a.word.toLowerCase()}));
    return {to: next, moves, heavy, late: now > fin ? P.termName(r.p, now) : null, was};
  }
  function waitText(w) {
    if (!w) return ''; const sem = 'semester ' + w.to, h = w.heavy && w.heavy[0];
    if (w.off) return `It has not been running in ${w.off}, so waiting could cost a full year.`;
    if (w.stuck) return 'There is no room to take it later.';
    if (w.late) return `If it waits until ${sem}, you finish in ${w.late} instead of ${w.was}.`;
    if (!w.moves.length) return h ? `It can wait until ${sem}, but that would make semester ${h.t} ${h.word}.` : `It can wait until ${sem}. Nothing else has to move.`;
    return `If it waits until ${sem}, ${some(w.moves.map(x => x.code))} ${w.moves.length === 1 ? 'moves' : 'move'} later too${h ? `, and semester ${h.t} would be ${h.word}` : ''}. You still finish in ${w.was}.`;
  }
  return {fits, LIKE, like, pts, size, suggest, names, WORD, CUT, GROUPS, left, reason, why, short, wait, waitText};
})();
if (typeof module !== 'undefined') module.exports = Guide;
