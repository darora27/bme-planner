// Credit a new student comes in with: AP scores, dual enrollment, IB and transfer classes.
// Source: Georgia Tech catalog, Advanced Placement Exams, read December 19, 2026.
// AP: key, name, {score: classes}, and a note for a score that needs one. Titles for classes the app does not list are in NAMES.
var Credit = (function () {
  const P = typeof Plan !== 'undefined' ? Plan : require('./plan.js'), T = typeof Transcript !== 'undefined' ? Transcript : require('./transcript.js');
  const both = a => ({4: a, 5: a}), lang = s => ({4: [s + ' 1002', s + ' 2001', s + ' 2002'], 5: [s + ' 2001', s + ' 2002', s === 'JAPN' ? 'JAPN 3001' : s + ' 3XXX']});
  const PHYSICS = 'A 4 can still count if you pass the School of Physics placement test.', THREE = 'The catalog is not clear about a 3 on language exams, so ask admissions.';
  const AP = [
    ['calcab', 'Calculus AB', both(['MATH 1551'])], ['calcbc', 'Calculus BC', both(['MATH 1551', 'MATH 1552'])],
    ['chem', 'Chemistry', {4: ['CHEM 1211K'], 5: ['CHEM 1310']}, {5: 'This plan treats it as CHEM 1211K, so confirm that with your advisor.'}],
    ['physm', 'Physics C: Mechanics', {5: ['PHYS 2211']}, {4: PHYSICS}], ['physe', 'Physics C: E and M', {5: ['PHYS 2212']}, {4: PHYSICS}],
    ['csa', 'Computer Science A', both(['CS 1301'])], ['bio', 'Biology', both(['BIOS 1107+L'])],
    ['lang', 'English Language', both(['ENGL 1101'])], ['lit', 'English Literature', both(['ENGL 1101'])],
    ['ush', 'US History', both(['HIST 2111'])], ['gov', 'US Government', both(['POL 1101'])],
    ['macro', 'Macroeconomics', both(['ECON 2105'])], ['micro', 'Microeconomics', both(['ECON 2106'])], ['psych', 'Psychology', both(['PSYC 1101'])],
    ['world', 'World History', both(['HTS 1XXX'])], ['stats', 'Statistics', {}, {4: 'Georgia Tech gives no credit for AP Statistics.', 5: 'Georgia Tech gives no credit for AP Statistics.'}],
    ['precalc', 'Precalculus', both(['MATH 1113'])], ['phys1', 'Physics 1', both(['PHYS 1111K'])], ['phys2', 'Physics 2', both(['PHYS 2XXX'])],
    ['csp', 'Computer Science Principles', both(['CS 1XXX'])], ['env', 'Environmental Science', both(['EAS 1600'])],
    ['euro', 'European History', both(['HTS 1031'])], ['comp', 'Comparative Government', both(['INTA 1200'])], ['geo', 'Human Geography', both(['SS 1XXX'])],
    ['afam', 'African American Studies', both(['HTS 1XXX'])], ['art', 'Art History', both(['ID 2242'])], ['music', 'Music Theory', both(['MUSI 2700'])],
    ['span', 'Spanish Language', lang('SPAN'), {3: THREE}], ['spanl', 'Spanish Literature', {4: ['SPAN 1002', 'SPAN 2001', 'SPAN 2002'], 5: ['SPAN 2001', 'SPAN 2002', 'SPAN 3050']}, {3: THREE}],
    ['fren', 'French', lang('FREN'), {3: THREE}], ['germ', 'German', lang('GRMN'), {3: THREE}], ['chin', 'Chinese', lang('CHIN'), {3: THREE}], ['japn', 'Japanese', lang('JAPN'), {3: THREE}],
    ['ital', 'Italian', {}], ['latin', 'Latin', both(['LATN 2XXX'])], ['art2', 'Studio Art 2D', both(['ARCH 1XXX'])], ['art3', 'Studio Art 3D', both(['ARCH 1XXX'])], ['draw', 'Drawing', {}],
  ].map(([key, name, gives, notes = {}]) => ({key, name, gives, notes})), BY = Object.fromEntries(AP.map(a => [a.key, a])), COMMON = AP.slice(0, 16), MORE = AP.slice(16);
  // Names for credit the site's class lists do not hold, like HTS 1XXX. The table is in plan.js, so that a plan can name these classes by itself.
  const NAMES = P.NAMES;
  // The classes people most often already have, in plain words. Ordered by how much of the degree waits on them.
  const USUAL = [['MATH 1551', 'Calculus 1'], ['MATH 1552', 'Calculus 2'], ['CHEM 1211K', 'General chemistry 1'], ['PHYS 2211', 'Physics 1 with calculus'], ['MATH 1553', 'Linear algebra'], ['CS 1301/1371', 'Intro to programming'], ['MATH 2551', 'Calculus 3'], ['MATH 2552', 'Differential equations'], ['PHYS 2212', 'Physics 2 with calculus'], ['ENGL 1101', 'English composition 1'], ['ENGL 1102', 'English composition 2'], ['Poli Sci/US Hist', 'US government or US history'], ['Social Science 1', 'A social science'], ['Social Science 2', 'Another social science'], ['Humanities 1', 'A humanities class']];
  const REQ = Object.fromEntries(P.DATA.required.map(c => [c.code, c]));

  const gives = (key, score) => (BY[key].gives[score] || []);
  // Everything the scores and checked classes add up to, sorted into the spots they fill. cred = {ap: {key: score}, has: [codes or spot names], skip: [codes they would rather take]}
  function sort(cred) {
    const seen = new Set(), recs = [], add = (code, from) => { const id = code; if (!/XX/.test(code) && seen.has(id)) return; seen.add(id); const n = NAMES[code] || [], i = P.info(code), r = REQ[code]; recs.push({code, title: n[0] || (r && r.title) || (i && i.t) || '', hrs: n[1] || (r && r.hrs) || (i && i.h) || 3, flag: '', term: null, is: 'ok', from}); };
    for (const k in cred.ap) if (BY[k]) for (const c of gives(k, cred.ap[k])) if (!(cred.skip || []).includes(c)) add(c, k);
    const spots = []; for (const c of cred.has || []) if (REQ[c] && !REQ[c].title) spots.push(c); else add(c, '');
    const gov = recs.filter(r => r.code === 'INTA 1200' || r.code === 'POL 1101'); if (gov.length > 1) recs.splice(recs.findIndex(r => r.code === 'INTA 1200'), 1); // only one of the two counts
    return {recs: T.suggest({recs, minors: [], bme: true}).recs, spots};
  }
  // Put the credit into a plan that has not started yet. All credit already there is replaced, and a class that loses its credit goes back on the list.
  function apply(p0, cred) {
    const q = P.clean(JSON.parse(JSON.stringify(p0))), K = P.KINDS, {recs, spots} = sort(cred), drop = (id, o) => { delete o[id]; }, have = id => { q.sem[id] = 0; drop(id, q.out); drop(id, q.sug); drop(id, q.tags); drop(id, q.dup); };
    for (const id in REQ) if (q.sem[id] === 0) { q.sem[id] = Math.max(1, P.STD[id]); q.out[id] = 1; drop(id, q.pick); }
    q.extra = q.extra.filter(x => { if (q.sem[x.id] !== 0) return true; drop(x.id, q.sem); return false; });
    for (const id of spots) { have(id); drop(id, q.pick); }
    recs.forEach((r, i) => { if (r.kind === 'req') { have(r.req); if ((P.SUB[r.req] || []).includes(r.code)) q.pick[r.req] = r.code; return; }
      let code = r.code; const names = () => Object.values(q.pick).concat(q.extra.map(x => x.name)); for (let n = 2; names().includes(code); n++) code = `${r.code} (${n})`;
      if (!P.DEPTH[r.code] && !P.MIN.courses[r.code] || r.hrs !== 3) q.custom[code.toUpperCase()] = {title: r.title, hrs: r.hrs};
      const open = K[r.kind] ? Object.keys(REQ).filter(id => id.startsWith(K[r.kind][0]) && q.sem[id] !== 0) : [], at = open.find(id => !q.pick[id] && !(id in q.dup)) || open.find(id => q.sug[id]);
      if (at) { have(at); q.pick[at] = code; } else { const id = 'ap' + i; q.extra.push({id, name: code, hrs: r.hrs, ft: true}); q.sem[id] = 0; } });
    q.cred = {ap: {...cred.ap}}; return P.clean(q);
  }
  // What a plan already holds, in the shape apply takes.
  function from(p) {
    const ap = {...((p.cred || {}).ap || {})}, all = sort({ap, has: []}).recs, zero = P.courses(p).filter(c => c.t === 0 && !c.gone), at = r => zero.find(c => c.code.replace(/ \(\d+\)$/, '') === r.code || c.id === r.req), used = new Set(), skip = [];
    for (const r of all) { const c = at(r); if (c) used.add(c.id); else skip.push(r.code); } const codes = new Set(all.map(r => r.code));
    return {ap, skip, has: zero.filter(c => !used.has(c.id) && !codes.has(c.code.replace(/ \(\d+\)$/, ''))).map(c => c.filled || c.extra ? c.code : c.id)};
  }
  // Hours that count, and what the first semester could hold.
  function look(p) { const cs = P.every(p), got = new Set(cs.filter(c => c.t === 0 && !c.gone).map(c => c.id)), R = cs.filter(c => !c.extra && !c.gone && !c.slot), ok = c => c.before.every(x => got.has(x)), can = R.filter(c => !got.has(c.id) && ok(c)), ids = new Set(can.map(c => c.id));
    return {hrs: cs.filter(c => c.t === 0 && !c.extra).reduce((a, c) => a + c.hrs, 0), can: can.filter(c => c.with.every(x => got.has(x) || ids.has(x))).filter(c => P.STD[c.id] <= 5).sort((a, b) => P.STD[a.id] - P.STD[b.id]), none: cs.filter(c => c.t === 0 && c.ft)}; }
  return {AP, BY, COMMON, MORE, USUAL, NAMES, gives, sort, apply, from, look};
})();
if (typeof module !== 'undefined') module.exports = Credit;
