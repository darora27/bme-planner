// What the degree's facts are, what is wrong with them no matter what, and every way they differ from another copy, in plain words.
// tests/test-catalog.js holds the degree against a recorded copy with these, and the board's page (tools/board.js) says a change back with the same
// sentences before it is saved. They were inside the test until December 28, 2026 and moved here word for word, so the two can never drift apart.
// The second half says the same for the things the recorded copy does not hold: a title, a note, the board's notes about a class, and its ratings.
const sorted = a => [...a].sort(), list = a => a.length ? a.join(', ') : 'nothing';

// The facts worth guarding, in one plain shape. Titles and notes are left out so wording can be fixed freely.
function record(D) {
  return {
    hours: D.required.reduce((sum, c) => sum + c.hrs, 0),
    required: Object.fromEntries(D.required.map(c => [c.code, {hrs: c.hrs, std: c.std, before: sorted(c.before), with: sorted(c.with)}])),
    depth: Object.fromEntries(D.depth.map(c => [c.code, {before: sorted(c.before), with: sorted(c.with)}])),
    humanities: sorted(D.humanities),
    social: sorted(D.social),
  };
}

// Written one class to a line, so a change shows up as one changed line on GitHub.
function write(r) {
  const rows = o => Object.entries(o).map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n');
  const codes = a => { const out = []; for (let i = 0; i < a.length; i += 10) out.push('    ' + a.slice(i, i + 10).map(x => JSON.stringify(x)).join(', ')); return out.join(',\n'); };
  return `{\n  "about": "A recorded copy of the facts in app/data.js. Do not edit by hand. See the top of tests/test-catalog.js.",\n  "recorded": ${JSON.stringify(r.recorded)},\n  "hours": ${r.hours},\n`
    + `  "required": {\n${rows(r.required)}\n  },\n  "depth": {\n${rows(r.depth)}\n  },\n  "humanities": [\n${codes(r.humanities)}\n  ],\n  "social": [\n${codes(r.social)}\n  ]\n}\n`;
}

// Mistakes that are wrong no matter what the recorded copy says.
function mistakes(D) {
  const out = [], all = D.required.concat(D.depth), by = Object.fromEntries(D.required.map(c => [c.code, c])), known = new Set(all.map(c => c.code));
  const seen = new Set(); for (const c of all) { if (seen.has(c.code)) out.push(`${c.code} is listed twice.`); seen.add(c.code); }
  for (const c of D.required) {
    if (!(Number.isInteger(c.hrs) && c.hrs > 0)) out.push(`${c.code} has ${c.hrs} hours, which is not a whole number above zero.`);
    if (!(Number.isInteger(c.std) && c.std >= 1 && c.std <= 8)) out.push(`${c.code} sits in semester ${c.std} of the official plan, which is not 1 to 8.`);
  }
  for (const c of all) for (const k of ['before', 'with']) for (const pre of c[k]) {
    // A required class can only need another required class. A depth elective may need a class from outside the degree, such as CHEM 3511.
    if (by[c.code] && !by[pre]) out.push(`${c.code} needs ${pre}, and no required class has that name.`);
    // Georgia Tech's own plan has to pass its own rules.
    else if (by[c.code] && by[pre] && (k === 'before' ? by[pre].std >= c.std : by[pre].std > c.std))
      out.push(`${c.code} needs ${pre} ${k === 'before' ? 'first' : 'first or in the same semester'}, but the official plan has ${pre} in semester ${by[pre].std} and ${c.code} in semester ${c.std}.`);
  }
  // No circles: follow what each class needs and make sure the trail never comes back to where it started.
  const needs = Object.fromEntries(all.map(c => [c.code, c.before.concat(c.with).filter(p => known.has(p))])), state = {};
  const walk = (code, trail) => { if (state[code] === 2) return; if (state[code] === 1) { out.push(`These classes need each other in a circle: ${trail.slice(trail.indexOf(code)).concat(code).join(' needs ')}.`); return; } state[code] = 1; for (const p of needs[code]) walk(p, trail.concat(code)); state[code] = 2; };
  for (const c of all) walk(c.code, []);
  return out;
}

// Every way the catalog differs from the recorded copy, in plain words.
function differences(was, now) {
  const out = [];
  if (was.hours !== now.hours) out.push(`The degree adds up to ${now.hours} hours. It was ${was.hours}.`);
  for (const part of ['required', 'depth']) {
    for (const code of Object.keys(was[part])) if (!now[part][code]) out.push(`${code} is gone.`);
    for (const [code, c] of Object.entries(now[part])) {
      const old = was[part][code]; if (!old) { out.push(`${code} is new.`); continue; }
      if (old.hrs !== c.hrs) out.push(`${code} is ${c.hrs} ${c.hrs === 1 ? 'hour' : 'hours'}. It was ${old.hrs}.`);
      if (old.std !== c.std) out.push(`${code} is in semester ${c.std} of the official plan. It was ${old.std}.`);
      for (const [k, word] of [['before', 'first'], ['with', 'first or in the same semester']]) {
        const lost = old[k].filter(x => !c[k].includes(x)), gained = c[k].filter(x => !old[k].includes(x));
        if (lost.length) out.push(`${code} no longer needs ${list(lost)} ${word}.`);
        if (gained.length) out.push(`${code} now needs ${list(gained)} ${word}.`);
      }
    }
  }
  for (const part of ['humanities', 'social']) {
    const lost = was[part].filter(x => !now[part].includes(x)), gained = now[part].filter(x => !was[part].includes(x));
    if (lost.length) out.push(`The ${part} list lost ${list(lost)}.`);
    if (gained.length) out.push(`The ${part} list gained ${list(gained)}.`);
  }
  return out;
}

// ---------- what the recorded copy leaves out, so that wording can be fixed freely. A person still wants to read it back before it is saved.
const q = s => '"' + s + '"';
// A title or a note on a class of the degree.
function wording(was, now) {
  const out = [];
  for (const part of ['required', 'depth']) for (const c of now[part]) {
    const old = was[part].find(x => x.code === c.code); if (!old) continue;
    if (old.title !== c.title) out.push({code: c.code, text: `${c.code} is now called ${q(c.title)}. It was ${q(old.title)}.`});
    if (old.note !== c.note) out.push({code: c.code, text: !c.note ? `${c.code} has no note now. It said ${q(old.note)}.` : !old.note ? `${c.code} has a note now: ${q(c.note)}.` : `The note on ${c.code} now says ${q(c.note)}. It said ${q(old.note)}.`});
  }
  return out;
}
// The board's notes about a class: the bullets, the guide they are from, how much work it takes outside class, and a team project or a lab.
const WORK = ['little', 'some', 'a lot'], KIND = {team: 'a team project', lab: 'a lab'};
function noteChanges(was, now) {
  const out = [], say = (code, text) => out.push({code, text});
  for (const code of Object.keys(was)) if (!now[code]) say(code, `${code} has no note and no work number any more.`);
  for (const [code, n] of Object.entries(now)) {
    const o = was[code]; if (!o) { say(code, `${code} is new in the notes.`); continue; }
    const a = o.d || [], b = n.d || [];
    if (JSON.stringify(a) !== JSON.stringify(b)) {
      if (!b.length) say(code, `${code} has no note any more. It read: ${a.map(q).join(', ')}.`);
      else if (!a.length) say(code, `${code} has a note now: ${b.map(q).join(', ')}.`);
      else if (a.length === b.length) b.forEach((x, i) => { if (x !== a[i]) say(code, `${code}, bullet ${i + 1} now reads ${q(x)}. It read ${q(a[i])}.`); });
      else say(code, `The note on ${code} now reads: ${b.map(q).join(', ')}. It read: ${a.map(q).join(', ')}.`);
    }
    if ((o.g || '') !== (n.g || '') && b.length) say(code, `The note on ${code} is now from the ${n.g} guide.${o.g ? ' It was from ' + o.g + '.' : ''}`);
    if (o.h !== n.h) say(code, `The work ${code} takes outside class is now marked ${WORK[n.h]}. It was ${WORK[o.h]}.`);
    if ((o.k || '') !== (n.k || '')) say(code, n.k ? `${code} is now marked as having ${KIND[n.k]}.${o.k ? ' It was ' + KIND[o.k] + '.' : ''}` : `${code} is no longer marked as having ${KIND[o.k]}.`);
  }
  return out;
}
// The student ratings. A sheet is {by, when, c: {code: {time, ideas, use}}}, the way tools/ratings.js reads it.
const SCORE = [['time', 'Time'], ['ideas', 'Complexity'], ['use', 'Useful']];
function ratingChanges(was, now) {
  const out = [], say = (code, text) => out.push({code, text});
  if (was.by !== now.by) say('', `The ratings now say they are from ${q(now.by)}. It was ${q(was.by)}.`);
  if (was.when !== now.when) say('', `The ratings now say they were given in ${q(now.when)}. It was ${q(was.when)}.`);
  for (const code of Object.keys(was.c)) if (!now.c[code]) say(code, `${code} is no longer rated.`);
  for (const [code, r] of Object.entries(now.c)) {
    const o = was.c[code]; if (!o) { say(code, `${code} is rated now: ${SCORE.map(([k, name]) => name + ' ' + r[k]).join(', ')}.`); continue; }
    for (const [k, name] of SCORE) if (o[k] !== r[k]) say(code, `${code}: ${name} is now ${r[k]}. It was ${o[k]}.`);
  }
  return out;
}
// The classes of the degree whose recorded facts differ between two copies: hours, the official semester, or what comes first.
function touched(was, now) {
  const a = record(was), b = record(now), out = [];
  for (const part of ['required', 'depth']) for (const code of Object.keys(b[part])) if (JSON.stringify(a[part][code]) !== JSON.stringify(b[part][code])) out.push(code);
  return out;
}

module.exports = {record, write, mistakes, differences, wording, noteChanges, ratingChanges, touched};
