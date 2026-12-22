// Planning rules. No page or 3D code in here, so it can be tested on its own (see test-plan.js).
// A plan is {sem:{classId:term}, pick:{slotId:code}, extra:[{id,name,hrs}], start, now, end}.
// Terms: 0 = AP or transfer, 1 to 10 = fall and spring, n.5 = the summer after semester n.
// One engine per degree. Plan is the one in use, PROGS holds them all, and every saved plan remembers its degree in p.prog.
var makePlan = function (DATA) {
  const MIN = typeof GT_MINORS !== 'undefined' ? GT_MINORS : require('./minors.js');
  const LIST = typeof BME_LIST !== 'undefined' ? BME_LIST : require('./listings.js'), KEY = DATA.key || 'bme', MINE = DATA.last || 8;
  const DEPTH = Object.fromEntries(DATA.depth.map(d => [d.code, d]));
  const STD = Object.fromEntries(DATA.required.map(c => [c.code, c.std]));
  const HINT = {Hum: 'Humanities class', Soc: 'Social science class', Bre: 'Any approved breadth class', Dep: 'Pick from the depth list', Gra: 'Any class at the 6000 level or above', Pol: 'HIST 2111, HIST 2112, POL 1101, PUBP 3000 or INTA 1200'};
  const TOTAL = DATA.required.reduce((a, c) => a + c.hrs, 0);

  const SUB = {'CHEM 1315': ['CHEM 2311']}, SOCIAL = ['PSYC 1101', 'SOC 1101'];
  const minorList = [...MIN.detailed, ...MIN.names.map(n => ({key: 'x-' + n, name: n, hrs: 15}))].sort((a, b) => a.name.localeCompare(b.name));
  const fresh = () => ({sem: {...STD}, pick: {}, extra: [], prog: KEY, start: DATA.start || 2026, now: 1, end: MINE, minors: [], tags: {}, first: 'F', pre: false, live: false, custom: {}, hist: [], sug: {}, dup: {}, out: {}, real: {}, free: false, back: {}, rules: {}, work: [], row: null, pref: null, cred: null, grades: {}, base: null, ...(DATA.areas ? {area: DATA.areas[0].key} : {})});
  const LAST = 16, text = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
  function clean(o) { // accept anything saved earlier, including version 1 plans
    const f = fresh(); if (!o || typeof o !== 'object' || !o.sem) return f;
    const num = (x, lo, hi, d) => Number.isFinite(+x) && +x >= lo && +x <= hi ? +x : d;
    const extra = (Array.isArray(o.extra) ? o.extra : []).filter(x => x && x.id && x.name).map(x => ({id: String(x.id), name: text(x.name, 24), hrs: num(x.hrs, 0, 12, 3), ...(x.ft ? {ft: true} : {})}));
    const custom = {}; for (const k in o.custom || {}) if (o.custom[k]) custom[text(k, 24).toUpperCase()] = {title: text(o.custom[k].title, 60), hrs: num(o.custom[k].hrs, 0, 12, 3)};
    const hist = (Array.isArray(o.hist) ? o.hist : []).filter(x => x && x.code).slice(0, 60).map(x => ({id: text(x.id, 20), code: text(x.code, 24), title: text(x.title, 60), hrs: num(x.hrs, 0, 12, 3), t: Math.round(num(x.t, 0, LAST, 1) * 2) / 2, why: ['W', 'F', 'R'].includes(x.why) ? x.why : 'W'}));
    const sem = {...f.sem};
    for (const k of [...Object.keys(f.sem), ...extra.map(x => x.id)]) { const t = num(o.sem[k], 0, LAST, f.sem[k] ?? 1); sem[k] = Math.round(t * 2) / 2; }
    const work = []; if (!DATA.tail) for (const w of (Array.isArray(o.work) ? o.work : []).slice(0, 12)) { const t = Math.round(num(w && w.t, .5, LAST, 0) * 2) / 2; if (t && ['coop', 'full', 'part'].includes(w.kind) && !work.some(x => x.t === t)) work.push({id: text(w.id, 14) || 'w' + work.length, kind: w.kind, name: text(w.name, 22), t}); }
    work.sort((a, b) => a.t - b.t); const top = Math.max(MINE, ...work.map(w => Math.floor(w.t)), ...Object.values(sem).map(DATA.tail ? Math.floor : Math.ceil));
    const pick = {}; for (const k in o.pick || {}) if (k in f.sem && typeof o.pick[k] === 'string') pick[k] = o.pick[k].slice(0, 24);
    const minors = (Array.isArray(o.minors) ? o.minors : []).filter(k => minorList.some(x => x.key === k)).slice(0, 4), tags = {}; for (const k in o.tags || {}) if (k in sem && minors.includes(o.tags[k])) tags[k] = o.tags[k];
    const rules = {}; for (const k of Object.keys(o.rules || {}).slice(0, 40)) if (/^[^>]{4,24}>[^>]{4,24}$/.test(k) && ['off', 'with', 'flip', 'before'].includes(o.rules[k])) rules[k] = o.rules[k];
    const z = {rules, work, sem, pick, extra, minors, tags, prog: KEY, start: num(o.start, 2015, 2040, 2026), now: num(o.now, 1, LAST, 1), end: Math.min(LAST, Math.max(top, num(o.end, MINE, LAST, MINE))), first: o.first === 'S' ? 'S' : 'F', pre: !!o.pre, live: !!o.live, free: !!o.free, back: Object.fromEntries(Object.entries(o.back || {}).filter(([k, v]) => k in sem && Number.isFinite(+v) && +v >= 0).map(([k, v]) => [k, +v])), custom, hist, out: Object.fromEntries(Object.keys(o.out || {}).filter(k => k in f.sem).map(k => [k, 1])), real: Object.fromEntries(Object.entries(o.real || {}).filter(([k, v]) => k in sem && Number.isFinite(+v)).map(([k, v]) => [k, +v])), dup: Object.fromEntries(Object.entries(o.dup || {}).filter(([k, v]) => DATA.required.some(c => c.code === k && !c.title) && typeof v === 'string').map(([k, v]) => [k, text(v, 24)])), sug: Object.fromEntries(Object.entries(o.sug || {}).filter(([k, v]) => (o.pick || {})[k] && v).map(([k, v]) => [k, text(v, 80)])), row: o.row && typeof o.row === 'object' ? Object.fromEntries(Object.entries(o.row).filter(([, v]) => v >= 0 && v < 40).map(([k, v]) => [k, Math.round(v)])) : null, pref: o.pref ? {likes: text(o.pref.likes, 12).replace(/[^a-z]/g, ''), minor: text(o.pref.minor, 12), aim: text(o.pref.aim, 8), max: num(o.pref.max, 12, 18, 15), med: !!o.pref.med} : null, cred: o.cred && o.cred.ap && typeof o.cred.ap === 'object' ? {ap: Object.fromEntries(Object.entries(o.cred.ap).filter(([k, v]) => /^[a-z0-9]{2,8}$/.test(k) && v >= 1 && v <= 5).slice(0, 40).map(([k, v]) => [k, Math.round(v)]))} : null};
    z.grades = {}; for (const [k, g] of Object.entries(o.grades && typeof o.grades === 'object' ? o.grades : {}).slice(0, 120)) if (g && Array.isArray(g.p) && g.c) { const parts = g.p.filter(x => Array.isArray(x) && /^[A-F]$/.test(x[0]) && x[0] !== 'E' && +x[1] >= 0 && +x[1] <= 12).slice(0, 4).map(x => [x[0], +x[1]]); if (parts.length) z.grades[text(k, 24)] = {c: text(g.c, 24), p: parts, ...(+g.t > 0 ? {t: Math.round(num(g.t, .5, LAST, 1) * 2) / 2} : {})}; }
    z.base = o.base && +o.base.h > 0 && +o.base.h <= 300 && +o.base.q >= 0 && +o.base.q <= 4 * o.base.h ? {h: +o.base.h, q: +o.base.q} : null;
    if (DATA.areas) z.area = DATA.areas.some(a => a.key === o.area) ? o.area : f.area;
    for (const k of Object.keys(rules).reverse()) if (loops(z)) delete rules[k]; return z; // rules that chase each other in a circle are dropped
  }
  // Calendar. first 'F' = semester 1 is a fall, 'S' = a spring. start is the year of semester 1. pre = a summer before semester 1.
  const isFall = (p, t) => (t % 2 === 1) === (p.first !== 'S');
  const terms = p => { const r = DATA.tail ? [] : [0]; if (p.pre) r.push(.5); for (let i = 1; i <= p.end; i++) { r.push(i); if (!isFall(p, i) && (i < p.end || DATA.tail)) r.push(i + .5); } return r; };
  const year = (p, t) => p.first === 'S' ? p.start + Math.floor(Math.floor(t) / 2) : p.start + Math.floor(t / 2);
  const termName = (p, t) => t === 0 ? 'AP or transfer' : t % 1 ? 'Summer ' + (p.first === 'S' ? p.start + (t - 1.5) / 2 : p.start + (t - .5) / 2) : isFall(p, t) ? 'Fall ' + (p.first === 'S' ? p.start + t / 2 - 1 : year(p, t - 1)) : 'Spring ' + (p.first === 'S' ? p.start + (t - 1) / 2 : year(p, t));
  const live = p => p.live ? 1 : 0; // the current semester is already under way, so building starts after it

  // When classes run, from the public schedules in listings.js. A steady pattern is kept to, and the newest posted term is exact.
  const info = code => LIST.c[code], codeOf = (p, t) => { const n = termName(p, t); return n.slice(-4) + (n[0] === 'F' ? '08' : n[1] === 'p' ? '02' : '05'); };
  const offOf = code => { if ((MIN.courses[code] || [])[5]) return MIN.courses[code][5]; const l = info(code); if (l && l.u >= 2 && !(l.f + l.s)) return 'U'; if (!l || !(l.f + l.s)) return (MIN.courses[code] || [])[4] || ''; return l.f >= 2 && !l.s ? 'F' : l.s >= 2 && !l.f ? 'S' : ''; };
  const runs = (p, c, t) => { if (!t) return true; const l = info(c.code), off = c.only || offOf(c.code); if (t % 1) return c.only ? false : l ? l.u > 0 : !off; if (off && off !== (isFall(p, t) ? 'F' : 'S')) return false; return !(l && l.f + l.s && !l.m && codeOf(p, t) === LIST.term); };
  // Official prerequisites of an elective, checked against what is finished before semester t. Returns '' when fine, else what is missing.
  const has = (cs, code, t) => (DATA.have || []).includes(code) || DATA.pools && /\s[1-5]\d{3}/.test(code) || // a bachelor's covers these
     cs.some(c => !c.gone && c.t < t && (c.code === code || c.id === code || c.id.split('/')[0] === code || c.id === 'CS 1301/1371' && code === 'CS 1371' || c.code === code.replace(/L$/, '') + '+L' || c.id === 'BMED 2400' && /3770$/.test(code) || c.id === 'CHEM 1315' && c.code === code));
  const say = q => typeof q === 'string' ? q : q.slice(1).filter((x, i) => q[0] === '&' || i < 2).map(x => typeof x !== 'string' ? '(' + say(x) + ')' : x).join(q[0] === '&' ? ' and ' : ' or ');
  const lacks = (cs, code, t) => { const l = info(code); if (!l || !l.q) return ''; const w = (MIN.courses[code] || [])[3] || []; const ok = q => typeof q === 'string' ? has(cs, q, w.includes(q) ? t + .1 : t) : q[0] === '&' ? q.slice(1).every(ok) : q.slice(1).some(ok), miss = q => typeof q === 'string' ? ok(q) ? [] : [q] : ok(q) ? [] : q[0] === '&' ? q.slice(1).flatMap(miss) : [say(q)]; return miss(l.q).join(' and '); };
  const WHY = {W: 'Withdrew', F: 'Did not pass', R: 'Took it again later'};
  function every(p) {
    const req = DATA.required.map(c => {
      const slot = !c.title, pk = (p.pick[c.code] || '').trim().toUpperCase(), typed = slot || (SUB[c.code] || []).includes(pk) ? pk : '', d = DEPTH[typed], mc = MIN.courses[typed], cu = p.custom[typed];
      return {id: c.code, code: typed || c.code, title: slot || typed ? (cu && cu.title ? cu.title : d ? d.title : mc ? mc[0] : typed ? (LIST.c[typed] || {}).t || c.code : (DATA.hint || HINT)[c.code.slice(0, 3)]) : c.title, off: c.only || offOf(typed || c.code), only: c.only, hrs: cu ? cu.hrs : mc ? mc[1] : c.hrs, fam: c.fam, slot, filled: !!typed,
        before: d ? d.before : mc ? mc[2] || [] : c.before, with: d ? d.with : mc ? mc[3] || [] : c.with, note: d ? d.note : mc ? '' : c.note, t: p.sem[c.code], done: p.sem[c.code] < p.now};
    });
    const all = req.concat(p.extra.map(x => { const code = x.name.toUpperCase(), d = DEPTH[code], mc = MIN.courses[code]; return {id: x.id, code: d || mc ? code : x.name, title: p.custom[code] && p.custom[code].title || (d ? d.title : mc ? mc[0] : (LIST.c[code] || {}).t || 'Extra class'), hrs: x.hrs, fam: x.ft ? 'fell' : 'extra', off: offOf(code), ft: !!x.ft, before: d ? d.before : mc && mc[2] || [], with: d ? d.with : mc && mc[3] || [], note: '', extra: true, t: p.sem[x.id] ?? 1, done: (p.sem[x.id] ?? 1) < p.now}; }), p.hist.map(h => ({id: h.id, code: h.code, title: h.title || WHY[h.why], hrs: 0, tried: h.hrs, fam: 'gone', gone: h.why, before: [], with: [], note: '', t: h.t, done: true})), p.work.map(w => { const n = p.work.filter(x => x.kind === 'coop' && x.t <= w.t).length, part = w.kind === 'part'; return {id: w.id, code: w.name || (w.kind === 'coop' ? 'Co-op ' + n : 'Internship'), title: w.kind === 'coop' ? 'Co-op, work term ' + n : part ? 'Part time internship' : 'Full time internship', hrs: 0, fam: 'work', gone: 'J', work: w.kind, before: [], with: [], note: '', t: w.t, done: w.t < p.now}; })).map(c => ({...c, wrong: c.t > 0 && !c.done && !(p.live && c.t === p.now) && !runs(p, c, c.t), was: p.real[c.id]}));
    bend(all, p.rules); return all.filter(c => !(c.id in p.dup) || p.dup[c.id] && !all.some(x => x.id !== c.id && !x.gone && !(x.id in p.dup) && x.code === p.dup[c.id])); // a spot met by a class that counts twice, or not needed, has no tile
  }
  // Prereq rules the student changed for this plan, as 'A>B' meaning A before B. off drops it, with allows the same semester, flip turns it around, before adds it.
  function bend(cs, rules) { for (const k in rules || {}) { const [a, b] = k.split('>'), to = (c, code) => c.code === code || c.id === code, B = cs.filter(c => to(c, b)), A = cs.filter(c => to(c, a)), how = rules[k]; for (const c of B) { c.before = c.before.filter(x => x !== a); c.with = c.with.filter(x => x !== a); if (how === 'with') c.with = [...c.with, a]; if (how === 'before') c.before = [...c.before, a]; } if (how === 'flip' && B.length) for (const c of A) { c.with = c.with.filter(x => x !== b); if (!c.before.includes(b)) c.before = [...c.before, b]; } } }
  function loops(p) { if (!Object.keys(p.rules).length) return false; const cs = every(p), state = {}, go = c => { if (state[c.id] === 1) return true; if (state[c.id]) return false; state[c.id] = 1; const hit = needs(cs, c).some(n => n.q && go(n.q)); state[c.id] = 2; return hit; }; return cs.some(go); }
  // p.out holds classes the student has not put in a semester yet. p.real holds where the transcript says a class was taken.
  // p.free is true while the student has everything unlocked to try it another way. p.real is not touched by that, so locking can put every class back.
  // p.back holds where a class that is not on the transcript came from, when it was put into a semester that is over or under way while unlocked. Locking sends it back.
  const courses = p => every(p).filter(c => !(c.id in p.out)), pool = p => every(p).filter(c => c.id in p.out).map(c => ({...c, t: null, done: false, wrong: false}));
  function blank(p, all) { const q = clean(JSON.parse(JSON.stringify(p))); q.row = null; q.sug = {}; for (const c of courses(q)) if (!c.extra && !c.gone && (all || c.t > 0 && !c.done && !(q.live && c.t === q.now))) { q.out[c.id] = 1; delete q.pick[c.id]; delete q.tags[c.id]; } return clean(q); }
  function putBack(p) { const q = clean(JSON.parse(JSON.stringify(p))), n = q.now + live(q); for (const id in q.out) q.sem[id] = Math.max(n, Math.min(q.end, STD[id])); q.out = {}; return clean(q); }
  // What really happened can break the chart, so a class that sits where the transcript has it is never questioned. Only a transcript class the student moves is checked.
  const past = c => c.was !== undefined && c.was === c.t, excused = (c, n) => past(c) && (!n.q || n.q.t === 0 || past(n.q) || n.q.was === undefined); // was is -1 once the student unlocks a transcript class
  // Average GPA of every section on Course Critique (critique.gatech.edu), read December 19, 2026. Anything not here falls back to the 2014 to 2017 averages in listings.js.
  // The tier cutoffs sit in natural gaps: nothing required falls between 3.02 and 3.11, or between 3.36 and 3.44. For CS this is CS 1371, the one BME suggests. CS 1301 is 3.23.
  const CC = {'MATH 1551': 2.87, 'MATH 1552': 2.90, 'CS 1301/1371': 2.92, 'CS 1371': 2.92, 'CS 1301': 3.23, 'PHYS 2212': 2.93, 'BMED 3310': 2.94, 'PHYS 2211': 2.97, 'CHEM 1211K': 3.00, 'BMED 3100': 3.02, 'BMED 3410': 3.02, 'MATH 1553': 3.11, 'MATH 2551': 3.11, 'BMED 3520': 3.15, 'CHEM 1315': 3.18, 'COE 2001': 3.19, 'MSE 2001': 3.24, 'BMED 3600': 3.28, 'MATH 2552': 3.30, 'ECE 3741': 3.36, 'ECE 3710': 3.44, 'BMED 4602/4723': 3.48, 'BMED 2400': 3.55, 'BMED 2110': 3.57, 'BMED 3110': 3.61, 'BMED 3610': 3.66, 'BMED 2310': 3.67, 'ENGL 1101': 3.69, 'ENGL 1102': 3.75, 'BMED 2250': 3.78, 'APPH 1040': 3.79, 'BMED 1000': 3.89, 'BMED 4000': 3.89,
    'BMED 3201': 3.97, 'BMED 3211': 3.56, 'BMED 3231': 3.78, 'BMED 3500': 3.76, 'BMED 4739': 3.26, 'BMED 4740': 3.95, 'BMED 4750': 3.08, 'BMED 4751': 3.06, 'BMED 4757': 3.45, 'BMED 4758': 3.20, 'BMED 4781': 3.51, 'BMED 4783': 3.87, 'BMED 4784': 3.67, 'ECE 2026': 3.03, 'CHEM 2311': 3.08,
    'MGT 3000': 3.26, 'MGT 3062': 3.42, 'MGT 3078': 3.51, 'MGT 3300': 3.47, 'MGT 3743': 3.73, 'MGT 3744': 3.85, 'MGT 4741': 3.96, 'MGT 4742': 3.91, 'ECE 4252': 3.82, 'CHBE 4745': 3.96, 'ME 4710': 3.58, 'ISYE 4600': 3.88, 'PHIL 3101': 3.89, 'ECON 4161': 3.30, 'INTA 2040': 3.53, 'LING 3100': 3.89, 'ME 4451': 3.68, 'CHEM 2312': 3.03, 'CHEM 3511': 3.25, 'CHEM 3521': 3.41, 'BIOS 1107+L': 3.49, 'BIOS 1108+L': 3.59, 'CHEM 1212K': 3.15, 'CHEM 2380': 3.56, 'PSYC 1101': 3.46, 'SOC 1101': 3.54, 'CS 1331': 3.04, 'CS 1332': 2.95, 'CS 2110': 3.05, 'CS 3600': 3.51, 'CS 3790': 3.58, 'CS 3630': 3.68, 'CS 4641': 3.62, 'CS 4635': 3.50, 'CS 4476': 3.65, 'CS 2340': 3.86, 'CS 2050': 3.03, 'CS 3510': 3.25, 'CS 4460': 3.34, 'MATH 3012': 3.05, 'MSE 3001': 2.76, 'MSE 3005': 3.34, 'MSE 3015': 3.42, 'ECE 3550': 3.13, 'ME 2202': 2.85, 'ME 4452': 3.44};
  const gpa = code => CC[code] || (info(code) || {}).g || 0, fresh2 = code => !!CC[code], tier = code => { const g = gpa(code); return !g ? 0 : g < 3.05 ? 1 : g < 3.4 ? 2 : 3; }; // 0 is no data
  // The chart accepts CHEM 3511 or CHEM 3521 for BMED 4765, and lists CS 1301 or 1371 as one slot.
  const same = (have, need) => have === need || (need === 'CHEM 3511' && have === 'CHEM 3521' || need === 'CHEM 1315' && have === 'CHEM 2311');
  const find = (cs, code) => cs.find(c => !c.gone && same(c.code.toUpperCase(), code));
  function needs(cs, c) { return c.before.map(p => ({code: p, strict: true, q: find(cs, p)})).concat(c.with.map(p => ({code: p, strict: false, q: find(cs, p)}))); }
  function issues(cs) {
    const bad = {};
    for (const c of cs) { if (c.t === 0) continue;
      const r = needs(cs, c).filter(n => !excused(c, n)).filter(n => !n.q || (n.strict ? n.q.t >= c.t : n.q.t > c.t));
      if (r.length) bad[c.id] = r.map(n => ({code: n.code, id: n.q && n.q.id, strict: n.strict})); }
    return bad;
  }
  const links = cs => cs.flatMap(c => needs(cs, c).filter(n => n.q).map(n => ({a: n.q.id, b: c.id, strict: n.strict, bad: c.t !== 0 && !excused(c, n) && (n.strict ? n.q.t >= c.t : n.q.t > c.t)})));
  function chain(L, id) {
    const walk = (from, to) => { const s = new Set(), go = i => { for (const l of L) if (l[from] === i && !s.has(l[to])) { s.add(l[to]); go(l[to]); } }; go(id); return s; };
    return id ? {up: walk('b', 'a'), down: walk('a', 'b')} : {up: new Set(), down: new Set()};
  }
  // Problems that involve this class if it sat in term t.
  function breaks(cs, id, t) {
    const bad = issues(cs.map(c => c.id === id ? {...c, t} : c)), out = [];
    for (const k in bad) for (const x of bad[k]) if (k === id || x.id === id) out.push(k === id ? x.code : k);
    return out;
  }
  // Why a class does or does not work in term t: 'ok', 'early' (something it needs is not done) or 'late' (something after it needs it sooner).
  function verdict(cs, id, t) {
    const bad = issues(cs.map(c => c.id === id ? {...c, t} : c)), own = bad[id];
    if (own) return {v: 'early', who: own[0].code, n: own.length}; const after = Object.keys(bad).filter(k => bad[k].some(x => x.id === id)); if (after.length) return {v: 'late', who: cs.find(c => c.id === after[0]).code, n: after.length}; const me = cs.find(c => c.id === id); return DATA.tail && me && !me.extra && !runs({first: 'F', start: 2000}, me, t) ? {v: 'off', who: '', n: 0} : {v: 'ok'};
  }
  const wrongTerm = c => c.wrong;
  // Push classes later until everything fits. Returns {id:term} or null when there is no room.
  function pushLater(p) {
    const cs = courses(p), moved = {};
    for (let k = 0; k < 80; k++) {
      const bad = issues(cs); let any = false;
      for (const c of cs) { const r = (bad[c.id] || []).filter(x => x.id); if (!r.length) continue;
        let need = c.t; for (const x of r) { const q = cs.find(y => y.id === x.id); need = Math.max(need, x.strict ? Math.floor(q.t) + 1 : Math.ceil(q.t)); }
        while (busy(p, need)) need = Math.floor(need) + 1; if (need > p.end || need !== c.t && c.was !== undefined) return null;
        if (need !== c.t) { c.t = need; moved[c.id] = need; any = true; } }
      if (!any) return moved;
    }
    return null;
  }
  // Room to move: lo..hi without touching anything else; last = latest if later classes slide too.
  function room(p, id) {
    const cs = courses(p), L = links(cs), T = terms(p).filter(t => t > 0), by = Object.fromEntries(cs.map(c => [c.id, c]));
    const ok = T.filter(t => !breaks(cs, id, t).length), memo = {};
    const late = i => memo[i] ?? (memo[i] = Math.min(p.end, ...L.filter(l => l.a === i && by[l.b].t !== 0).map(l => l.strict ? Math.ceil(late(l.b)) - 1 : late(l.b))));
    return {lo: ok[0], hi: ok[ok.length - 1], ok, last: late(id)};
  }
  // Classes with no slack: one semester later and graduation slips.
  const tight = p => courses(p).filter(c => c.t > 0 && !c.done && !(p.live && c.t === p.now) && room(p, c.id).last <= c.t).map(c => c.id).filter(id => links(courses(p)).some(l => l.a === id));

  // Internships and co-ops. A full time one takes the whole semester, so no classes are placed in it. gone: 'J' keeps these tiles out of every hour and prereq count.
  const busy = (p, t) => p.work.some(w => w.t === t && w.kind !== 'part');
  // Three co-op terms from t on, with a fall or spring of classes between each, which is the Career Center rule.
  function coopTerms(p, t) { const T = terms({...p, end: LAST}), out = [t]; let school = false; for (const x of T) { if (x <= t || out.length === 3) continue; if (school && !p.work.some(w => w.t === x)) { out.push(x); school = false; } else if (x % 1 === 0 && !busy(p, x)) school = true; } return out; }
  function coopNotes(p) { const C = p.work.filter(w => w.kind === 'coop'), cs = courses(p), hrs = t => cs.filter(c => c.t === t).reduce((a, c) => a + c.hrs, 0), T = terms({...p, end: LAST}), N = []; if (!C.length) return N;
    if (C.length < 3) N.push(`A co-op needs three work terms and you have ${C.length}.`); if (C.length >= 3 && C.filter(w => w.t % 1 === 0).length < 2) N.push('At least two of the three have to be in a fall or spring.');
    for (let i = 1; i < C.length; i++) { const a = C[i - 1].t, b = C[i].t, L = T.filter(t => t > a && t < b && !busy(p, t)); if (!L.length) N.push(`${termName(p, a)} and ${termName(p, b)} are back to back. There has to be a semester of classes between them.`); else if (!L.some(t => hrs(t) >= (t % 1 ? 6 : 12))) N.push(`Between ${termName(p, a)} and ${termName(p, b)} you need 12 hours of classes, or 6 if it is a summer.`); }
    const left = T.filter(t => t % 1 === 0 && t > C[0].t && hrs(t)).length; if (left < 3) N.push(`You need three semesters of classes left when you start, and this leaves ${left}.`); return N; }
  // Move classes out of full time work semesters. Everything before the first one holds still. from redoes the plan from that term even with nothing in the way.
  function fitWork(p0, from) { let p = clean(p0), cs = courses(p); const hit = cs.filter(c => !c.gone && !c.done && !(p.live && c.t === p.now) && c.t > 0 && busy(p, c.t)); if (from === undefined && !hit.length) return {p, moved: 0};
    const first = from ?? Math.min(...hit.map(c => c.t)), hold = new Set(cs.filter(c => c.t < first).map(c => c.id)), when = Object.fromEntries(cs.map(c => [c.code, c.t])), bad = z => courses(z).filter(c => !c.gone && !c.done && c.filled && lacks(courses(z), c.code, c.t)).length, was = bad(p), full = p.work.filter(w => w.kind !== 'part').map(w => Math.floor(w.t)), lo = Math.max(MINE, p.now + live(p), ...full.map(t => t + 1), ...cs.filter(c => hold.has(c.id)).map(c => Math.ceil(c.t))); let back = null;
    for (const m of [17, 18]) for (let end = Math.min(LAST, lo); end <= LAST; end++) { const z = {...p, end}, b = build(z, m, when, hold); if (b.error) continue; const r = clean({...z, sem: {...z.sem, ...b.sem}}), c2 = courses(r); if (Object.keys(issues(c2)).length > Object.keys(issues(cs)).length) continue; r.end = Math.max(MINE, ...c2.map(c => Math.ceil(c.t))); const ids = cs.filter(c => r.sem[c.id] !== undefined && r.sem[c.id] !== p.sem[c.id]).map(c => c.id); if (r.row) for (const i of ids) delete r.row[i]; const g = {p: r, moved: ids.length}; if (bad(r) <= was) return g; back = back || g; }
    return back; }

  // Build a plan from semester p.now on. Keeps finished classes, AP credit and summers already behind you.
  function build(p, max, when = {}, hold) {
    const cs = courses(p), L = links(cs), by = Object.fromEntries(cs.map(c => [c.id, c])), memo = {};
    const late = i => memo[i] ?? (memo[i] = hold && hold.has(i) ? by[i].t : Math.min(p.end, ...L.filter(l => l.a === i).map(l => l.strict ? late(l.b) - 1 : late(l.b))));
    const sem = {}, todo = new Set(cs.filter(c => c.t !== 0 && !c.gone && !c.done && !(p.live && c.t === p.now) && !(hold && hold.has(c.id))).map(c => c.id)), at = id => todo.has(id) ? (sem[id] ?? Infinity) : by[id].t;
    const aim = id => when[by[id].code] ?? STD[id] ?? by[id].t, pre = id => L.filter(l => l.b === id);
    for (const id of todo) if (needs(cs, by[id]).some(n => !n.q)) return {error: by[id].code + ' needs ' + needs(cs, by[id]).find(n => !n.q).code + ', which is not in your plan.'};
    for (let s = p.now + live(p); s <= p.end; s++) {
      const left = [...todo].filter(id => !(id in sem)), hours = left.reduce((a, id) => a + by[id].hrs, 0);
      let open2 = 0; for (let x = s; x <= p.end; x++) if (!busy(p, x)) open2++; const off = busy(p, s), goal = Math.min(max, Math.ceil(hours / Math.max(1, open2)) + 1); let load = hold ? cs.filter(c => c.t === s && hold.has(c.id)).reduce((a, c) => a + c.hrs, 0) : 0, added = !off;
      while (added) { added = false;
        const open = left.filter(id => !(id in sem) && runs(p, by[id], s) && pre(id).every(l => l.strict ? at(l.a) < s : at(l.a) <= s) && (!hold || L.every(l => l.a !== id || !hold.has(l.b) || (l.strict ? s < by[l.b].t : s <= by[l.b].t))))
          .sort((a, b) => (late(b) <= s) - (late(a) <= s) || aim(a) - aim(b) || late(a) - late(b));
        for (const id of open) { const cap = late(id) <= s ? max : goal; if (load + by[id].hrs <= cap) { sem[id] = s; load += by[id].hrs; added = true; break; } } }
      // Classes that only run in summer go in the first summer they can.
      if (!isFall(p, s) && s < p.end && !busy(p, s + .5)) for (const id of left) if (!(id in sem) && by[id].off === 'U' && pre(id).every(l => at(l.a) < s + .5)) sem[id] = s + .5;
    }
    const miss = [...todo].filter(id => !(id in sem));
    if (miss.length) return {error: `${miss.length} ${miss.length === 1 ? 'class does' : 'classes do'} not fit by semester ${p.end} at ${max} hours each. Raise the hours or add a semester.`};
    return {sem};
  }
  // Row for each class inside its panel, chosen so lines run level and cross less.
  function rows(cs, L) {
    const cols = {}; for (const c of cs) (cols[c.t] = cols[c.t] || []).push(c);
    const ks = Object.keys(cols).map(Number).sort((a, b) => a - b), linked = new Set(L.flatMap(l => [l.a, l.b])), pos = {}, rank = Object.fromEntries('math comp chem phys circ tech body design depth breadth eng soc hum well extra work'.split(' ').map((k, i) => [k, i]));
    for (const k of ks) cols[k].sort((a, b) => linked.has(b.id) - linked.has(a.id) || rank[a.fam] - rank[b.fam]).forEach((c, i) => pos[c.id] = i);
    const t = Object.fromEntries(cs.map(c => [c.id, c.t]));
    const cost = () => { let s = 0; for (const l of L) s += Math.abs(pos[l.a] - pos[l.b]) / (1 + .5 * Math.abs(t[l.a] - t[l.b])); for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const p = L[i], q = L[j]; if (t[p.a] === t[q.a] && t[p.b] === t[q.b] && (pos[p.a] - pos[q.a]) * (pos[p.b] - pos[q.b]) < 0) s += 1.5; } return s; };
    let best = cost(), go = true, n = 0;
    while (go && n++ < 12) { go = false; for (const k of ks) { const c = cols[k].filter(x => linked.has(x.id)); for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) { const a = c[i].id, b = c[j].id; [pos[a], pos[b]] = [pos[b], pos[a]]; const v = cost(); if (v < best - 1e-6) { best = v; go = true; } else [pos[a], pos[b]] = [pos[b], pos[a]]; } } }
    return pos;
  }
  // The spot each class holds in its panel. Saved spots win, gaps stay gaps, and anything new takes the first free one.
  function spots(cs, base, saved) { const out = {}, by = {}; for (const c of cs) (by[c.t] = by[c.t] || []).push(c); for (const t in by) { const L = by[t], n = Math.max(6, L.length), used = new Set(), rest = []; for (const c of [...L].sort((a, b) => base[a.id] - base[b.id])) { const s = saved && saved[c.id]; if (s !== undefined && s !== null && s < n && !used.has(s)) { used.add(s); out[c.id] = s; } else rest.push(c); } for (const c of rest) { let s = 0; while (used.has(s)) s++; used.add(s); out[c.id] = s; } } return out; }
  // Drop a class on a spot. If it is taken, the ones under it slide down to the next gap.
  function drop(cs, row, id, t, spot) { const r = {...row}, L = cs.filter(c => c.t === t && c.id !== id), n = Math.max(6, L.length + 1), at = {}; for (const c of L) at[r[c.id]] = c.id; delete r[id]; if (spot === undefined || spot === null) { spot = 0; while (at[spot]) spot++; } spot = Math.max(0, Math.min(n - 1, spot)); let s = spot; while (at[s] && s < n) s++; if (s >= n) { s = spot; while (at[s] && s > 0) s--; for (; s < spot; s++) r[at[s + 1]] = s; } else for (; s > spot; s--) r[at[s - 1]] = s; r[id] = spot; return r; }
  // How far the plan gets you toward a minor. Each class fills one group; gen ed slots never count, per the catalog.
  const num = c => +(c.match(/\s(\d{4})/) || [])[1] || 0, school = c => c.split(' ')[0].toUpperCase();
  function minor(p, key) {
    const d = minorList.find(x => x.key === key), cs = courses(p), used = new Set(), gen = c => ['eng', 'soc', 'hum', 'well'].includes(c.fam) || /^(MATH|PHYS) /.test(c.id) || c.fam === 'comp' && c.id.startsWith('CS');
    const pool = cs.filter(c => !c.gone && (d.anyClass || !gen(c)) && !(d.noMajor && !c.slot && !c.extra) && (!c.slot || c.filled)).sort((a, b) => a.t - b.t);
    const groups = (d.groups || [{label: 'Classes you marked', hrs: d.hrs, opts: [], tagged: true}]).map(g => ({...g, have: [], got: 0}));
    const fits = (g, c) => g.opts.some(o => o === c.code.toUpperCase()) || g.prefix && school(c.code) === g.prefix;
    for (const g of groups) for (const c of pool) if (!used.has(c.id) && g.got < g.hrs && fits(g, c)) { used.add(c.id); g.have.push(c); g.got += c.hrs; }
    for (const c of pool) if (!used.has(c.id) && p.tags[c.id] === key) { const g = groups.find(x => (x.more || x.tagged) && x.got < x.hrs); if (g) { used.add(c.id); g.have.push(c); g.got += c.hrs; } }
    const all = groups.flatMap(g => g.have), sum = L => L.reduce((a, c) => a + c.hrs, 0), raw = groups.reduce((a, g) => a + Math.min(g.got, g.hrs), 0), upper = sum(all.filter(c => num(c.code) >= 3000)), needUp = d.upper ?? MIN.rules.upper, out = all.filter(c => school(c.code) !== 'BMED').length, schools = new Set(all.map(c => school(c.code))).size;
    const low = sum(all) - upper, got = Math.max(0, Math.min(raw, upper + Math.min(low, d.hrs - needUp))), todo = [], left = d.hrs - got, upLeft = needUp - upper, missing = (d.first || []).filter(x => !find(cs, x)); if (missing.length) todo.push(missing.join(' and ') + ' first');
    if (upLeft > 0) todo.push(`${upLeft} more hours at the 3000 level or above`); if (d.outside && out < d.outside) todo.push(`${d.outside - out} more from outside BME`); if (d.schools && schools < d.schools) todo.push(`classes from ${d.schools} different schools`);
    return {d, groups, ids: new Set(all.map(c => c.id)), got, left, upper, todo, done: left <= 0 && !todo.length};
  }
  // Where a new class should go: a depth slot if it is a depth elective, then breadth, then an extra.
  function slotFor(p, code) {
    const cs = courses(p), open = k => cs.filter(c => c.slot && c.id.startsWith(k) && !c.filled && c.t >= p.now + live(p)), okAt = c => { const q = clean({...p, pick: {...p.pick, [c.id]: code}}); return !issues(courses(q))[c.id]; };
    for (const k in SUB) if (SUB[k].includes(code) && !p.pick[k]) return k;
    for (const k of SOCIAL.includes(code) ? ['Social'] : DEPTH[code] ? ['Depth', 'Breadth'] : ['Breadth']) { const L = open(k).sort((a, b) => a.t - b.t), s = L.find(okAt) || L[L.length - 1]; if (s) return s.id; }
    return null;
  }
  // Put a class in the best open slot, or add it as an extra. Returns {p, id}.
  function add(p, code, tag) {
    const q = clean(JSON.parse(JSON.stringify(p))), id = slotFor(q, code), mc = MIN.courses[code]; let at = id;
    if (id) q.pick[id] = code; else { at = 'x' + Math.random().toString(36).slice(2, 9); q.extra.push({id: at, name: code, hrs: mc ? mc[1] : 3}); q.sem[at] = q.end; }
    if (tag) q.tags[at] = tag; return {p: q, id: at};
  }
  // Add every class on a minor's ready made path, then move things so prerequisites and terms work.
  function fill(p, key, max) {
    const d = minorList.find(x => x.key === key); let q = clean({...p, minors: [...new Set([...p.minors, key])]}); const added = [];
    for (const code of d.path) { if (minor(q, key).done && !d.track) break; if (find(courses(q), code)) continue; q = add(q, code).p; added.push(code); }
    let hrs = null; const ok = z => { const cs = courses(z); return !Object.keys(issues(cs)).length && !cs.some(wrongTerm) && !(d.by && cs.some(c => d.path.includes(c.code) && c.t > d.by)); };
    const load = z => { const h = {}; for (const c of courses(z)) if (c.t > 0) h[c.t] = (h[c.t] || 0) + c.hrs; return Math.max(...Object.values(h)); };
    if (!ok(q) || load(q) > max) for (let m = max; m <= 21 && hrs === null; m++) { const b = build(q, m, d.when); if (b.error) continue; const z = clean({...q, sem: {...q.sem, ...b.sem}}); if (ok(z)) { q = z; hrs = m; } }
    return {p: q, added, ok: ok(q), load: load(q), done: minor(q, key).done, extra: q.extra.length - p.extra.length};
  }
  const sharedHours = p => { const n = {}; for (const k of p.minors) for (const i of minor(p, k).ids) n[i] = (n[i] || 0) + 1; return courses(p).filter(c => n[c.id] > 1).reduce((a, c) => a + c.hrs, 0); };
  // What a class counts as, and moving it to count as something else.
  const KINDS = DATA.kinds || {depth: ['Depth Elective', 'Depth elective'], breadth: ['Breadth Elective', 'Breadth elective'], soc: ['Social Science', 'Social science'], hum: ['Humanities', 'Humanities'], poli: ['Poli Sci', 'Poli Sci or US History']};
  // Spots with no class of their own: filled by a class that counts twice (by), or marked not needed (by is '').
  const covered = p => { const ids = new Set(courses(p).map(c => c.id)); return Object.keys(p.dup).filter(id => !ids.has(id)).map(id => ({id, by: p.dup[id], hrs: DATA.required.find(c => c.code === id).hrs, kind: Object.keys(KINDS).find(k => id.startsWith(KINDS[k][0]))})); };
  // Let class code also fill a spot, or pass '' to drop the spot. A class the student had there stays in the plan but stops counting.
  function cover(p, slot, code) { const q = clean(JSON.parse(JSON.stringify(p))), c = courses(q).find(x => x.id === slot); if (!c || !c.slot || c.code === code) return q; const was = c.filled && !q.sug[slot] ? {code: c.code, hrs: c.hrs, t: c.t} : null; delete q.pick[slot]; delete q.sug[slot]; delete q.tags[slot]; delete q.real[slot]; q.dup[slot] = code; if (was) { if (!DEPTH[was.code] && !MIN.courses[was.code]) q.custom[was.code.toUpperCase()] = {title: c.title === c.code ? '' : c.title, hrs: was.hrs}; const at = put(q, was.code, was.hrs, 'none', was.t); if (c.was !== undefined) q.real[at] = c.was; } return clean(q); }
  const kindOf = c => c.extra ? c.ft ? 'none' : 'extra' : Object.keys(KINDS).find(k => c.id.startsWith(KINDS[k][0])) || 'req';
  const openSlots = (p, kind) => courses(p).filter(c => c.slot && !c.filled && c.id.startsWith(KINDS[kind][0])).sort((a, b) => b.t - a.t);
  // Take a class out of wherever it is and make it count as kind. Returns a new plan, or null when that kind is full.
  function recount(p, id, kind) {
    const q = clean(JSON.parse(JSON.stringify(p))), c = courses(q).find(x => x.id === id); if (!c || kindOf(c) === kind) return q; const t = c.t;
    if (KINDS[kind] && !openSlots(q, kind).length) return null;
    const known = DEPTH[c.code] || MIN.courses[c.code]; if (!known || c.hrs !== 3) q.custom[c.code.toUpperCase()] = {title: c.title === 'Extra class' ? '' : c.title, hrs: c.hrs};
    delete q.real[id]; if (c.extra) { q.extra = q.extra.filter(x => x.id !== id); delete q.sem[id]; } else { delete q.pick[id]; q.sem[id] = Math.max(q.now + live(q), Math.min(q.end, STD[id])); } delete q.tags[id];
    const at = put(q, c.code, c.hrs, kind, t); if (c.was !== undefined) q.real[at] = c.was; return clean(q);
  }
  function put(q, code, hrs, kind, t) { // changes q
    if (KINDS[kind]) { const s = openSlots(q, kind)[0]; if (s) { q.pick[s.id] = code; q.sem[s.id] = t; return s.id; } kind = 'none'; }
    const id = 'x' + Math.random().toString(36).slice(2, 9); q.extra.push({id, name: code, hrs, ...(kind === 'none' ? {ft: true} : {})}); q.sem[id] = t; return id;
  }
  // Any semester that lost a class closes up, so nothing is left hanging under an empty spot. Other semesters hold still.
  function closeUp(was, p) { if (!p.row) return p; const cs = courses(p), n = (L, t) => L.filter(c => c.t === t).length, at = Object.fromEntries(cs.map(c => [c.id, c.t])), lost = new Set(was.filter(c => at[c.id] !== c.t && n(cs, c.t) < n(was, c.t)).map(c => c.t)); if (!lost.size) return p; const r = spots(cs, rows(cs, links(cs)), p.row); for (const t of lost) cs.filter(c => c.t === t).sort((a, b) => r[a.id] - r[b.id]).forEach((c, i) => { p.row[c.id] = i; }); return p; }
  return {KEY, busy, coopTerms, coopNotes, fitWork, closeUp, loops, every, pool, blank, putBack, tier, gpa, onCC: fresh2, past, covered, cover, LIST, info, lacks, say, runs, offOf, spots, drop, KINDS, kindOf, openSlots, recount, put, isFall, live, LAST, STD, MIN, SUB, minorList, minor, slotFor, add, fill, verdict, wrongTerm, sharedHours, DATA, DEPTH, TOTAL, fresh, clean, terms, termName, courses, find, needs, issues, links, chain, breaks, pushLater, room, tight, build, rows};
};
var PROGS = (function () { const M = typeof GT_MASTERS !== 'undefined' ? GT_MASTERS : require('./masters.js'), B = typeof BME_LIST !== 'undefined' ? BME_LIST : require('./listings.js'), D = typeof BME_DATA !== 'undefined' ? BME_DATA : require('./data.js'); Object.assign(B.c, M.list); const o = {bme: makePlan(D)}; for (const k in M) if (M[k].required) o[k] = makePlan(M[k]); return o; })();
var Plan = PROGS.bme, planOf = p => PROGS[p && p.prog] || PROGS.bme;
if (typeof module !== 'undefined') module.exports = Object.assign({}, Plan, {PROGS, planOf});
