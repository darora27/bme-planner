// Every hour and prerequisite in app/data.js, held against a recorded copy in tests/catalog.lock.json.
//
// Why this exists: the other tests check that the rules work. They cannot tell when a prerequisite
// quietly goes missing from the catalog, because a plan with one less rule still "works".
// Tried December 20, 2026: 15 prerequisites were removed one at a time, and the other tests noticed 3. This one notices every one.
//
// When the catalog really changes (docs/UPDATING.md):
//   1. change data/2026/bme.json from the official source, and run   npm run data   to write app/data.js from it
//   2. run   node tests/test-catalog.js --accept   to record the new copy
//   3. commit the three files together, so whoever reviews it sees every changed fact in one place
// Since December 28, 2026 app/data.js is written from the record file and is never changed by hand (tests/test-data.js).
const fs = require('fs'), path = require('path');
const DATA = require('../app/data.js'), LOCK = path.join(__dirname, 'catalog.lock.json');
// What is checked, and the sentences, are in tools/catalog.js since December 28, 2026, so the board's page can say a change back in the same words.
const {record, write, mistakes, differences} = require('../tools/catalog.js');

const fail = (head, lines, tail) => { console.error([head, ...lines.slice(0, 12).map(l => '  ' + l), ...(lines.length > 12 ? [`  and ${lines.length - 12} more`] : []), tail].join('\n')); process.exit(1); };

const wrong = mistakes(DATA);
if (wrong.length) fail('The catalog has a mistake in it:', wrong, 'Fix it in data/2026/bme.json, then run  npm run data. Recording a new copy will not make this pass.');

const now = record(DATA);
if (process.argv.includes('--accept')) {
  const was = fs.existsSync(LOCK) ? JSON.parse(fs.readFileSync(LOCK, 'utf8')) : null, diff = was ? differences(was, now) : [];
  if (was && !diff.length) { console.log('Nothing changed. The recorded copy already matches app/data.js.'); process.exit(0); }
  fs.writeFileSync(LOCK, write({recorded: new Date().toLocaleDateString('en-CA'), ...now}));
  console.log(was ? `Recorded ${diff.length} change${diff.length === 1 ? '' : 's'}:\n${diff.map(l => '  ' + l).join('\n')}\nCommit data/2026/bme.json, app/data.js and tests/catalog.lock.json together.` : 'Recorded the catalog for the first time.');
  process.exit(0);
}
if (!fs.existsSync(LOCK)) fail('There is no recorded copy of the catalog yet.', [], 'Run  node tests/test-catalog.js --accept  to make one.');
const diff = differences(JSON.parse(fs.readFileSync(LOCK, 'utf8')), now);
if (diff.length) fail('The catalog in app/data.js does not match the recorded copy:', diff,
  'If this was a slip, undo it in data/2026/bme.json and run  npm run data.\nIf the catalog really changed, check it against the official source, then run\n  node tests/test-catalog.js --accept\nand commit the record, app/data.js and the recorded copy together.');
console.log('catalog test passed');
