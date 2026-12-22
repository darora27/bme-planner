// Every hour and prerequisite in app/data.js, held against a recorded copy in tests/catalog.lock.json.
//
// Why this exists: the other tests check that the rules work. They cannot tell when a prerequisite
// quietly goes missing from the catalog, because a plan with one less rule still "works".
// Tried December 20, 2026: 15 prerequisites were removed one at a time, and the other tests noticed 3. This one notices every one.
//
// When the catalog really changes (docs/UPDATING.md):
//   1. change app/data.js from the official source
//   2. run   node tests/test-catalog.js --accept   to record the new copy
//   3. commit both files together, so whoever reviews it sees every changed fact in one place
const fs = require('fs'), path = require('path');
const DATA = require('../app/data.js'), LOCK = path.join(__dirname, 'catalog.lock.json');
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
      if (old.hrs !== c.hrs) out.push(`${code} is ${c.hrs} hours. It was ${old.hrs}.`);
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

const fail = (head, lines, tail) => { console.error([head, ...lines.slice(0, 12).map(l => '  ' + l), ...(lines.length > 12 ? [`  and ${lines.length - 12} more`] : []), tail].join('\n')); process.exit(1); };

const wrong = mistakes(DATA);
if (wrong.length) fail('app/data.js has a mistake in it:', wrong, 'Fix app/data.js. Recording a new copy will not make this pass.');

const now = record(DATA);
if (process.argv.includes('--accept')) {
  const was = fs.existsSync(LOCK) ? JSON.parse(fs.readFileSync(LOCK, 'utf8')) : null, diff = was ? differences(was, now) : [];
  if (was && !diff.length) { console.log('Nothing changed. The recorded copy already matches app/data.js.'); process.exit(0); }
  fs.writeFileSync(LOCK, write({recorded: new Date().toLocaleDateString('en-CA'), ...now}));
  console.log(was ? `Recorded ${diff.length} change${diff.length === 1 ? '' : 's'}:\n${diff.map(l => '  ' + l).join('\n')}\nCommit app/data.js and tests/catalog.lock.json together.` : 'Recorded the catalog for the first time.');
  process.exit(0);
}
if (!fs.existsSync(LOCK)) fail('There is no recorded copy of the catalog yet.', [], 'Run  node tests/test-catalog.js --accept  to make one.');
const diff = differences(JSON.parse(fs.readFileSync(LOCK, 'utf8')), now);
if (diff.length) fail('The catalog in app/data.js does not match the recorded copy:', diff,
  'If this was a slip, undo it in app/data.js.\nIf the catalog really changed, check it against the official source, then run\n  node tests/test-catalog.js --accept\nand commit both files together.');
console.log('catalog test passed');
