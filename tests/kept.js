// The tests of how the planner works do not read today's records. They read a copy kept in tests/kept/.
//
// Why: those tests were written against the classes, hours, semesters and notes of December 2026. "A plan with an internship in semester 5 still ends
// in semester 8" is a test of the program, and it is only true for the catalog it was written against. When the board corrects a class's hours or
// BME moves a class to another semester, the program is still right and such a test fails anyway. Tried December 28, 2026: one hour more on
// BMED 3310 failed seven test files, and none of the seven had found anything wrong.
// So a test that begins with  require('./kept.js')  gets app/data.js, app/notes.js and app/ratings.js as they were on the day in tests/kept/when.txt,
// whatever the records say today. Those are the three files the board's page can change. The program it tests is today's program.
// The browser tests do the same: the server they start hands out the kept three in place of today's (tests/paths/serve.js, playwright.config.js).
//
// What still reads today's records, and has to: test-data.js (a record makes sense), test-catalog.js (every changed fact is listed and accepted),
// test-live.js (rules the site needs from any catalog), test-old-plans.js (saved plans still open), test-ratings.js and test-recent.js. And one
// browser test, tests/paths/live.spec.js, opens the site on today's records.
//
// The copy is not meant to follow the records. Renew it when someone who codes wants the program tested on the catalog of the day, each August say:
//   node tests/kept.js --renew
// and then fix what the tests say, because some of them will hold the old numbers.
const fs = require('fs'), path = require('path'), Module = require('module');
const APP = path.join(__dirname, '..', 'app'), KEPT = path.join(__dirname, 'kept'), FILES = ['data.js', 'notes.js', 'ratings.js'];

if (require.main === module) {
  if (!process.argv.includes('--renew')) { console.log(`The kept copy of the records is from ${fs.readFileSync(path.join(KEPT, 'when.txt'), 'utf8').trim()}. To take today's instead:  node tests/kept.js --renew`); process.exit(0); }
  for (const f of FILES) fs.copyFileSync(path.join(APP, f), path.join(KEPT, f));
  fs.writeFileSync(path.join(KEPT, 'when.txt'), new Date().toLocaleDateString('en-CA') + '\n');
  console.log('The kept copy now holds today\'s app/data.js, app/notes.js and app/ratings.js. Run  npm test  and  npm run test:paths , and fix what they say.');
} else {
  // Whoever loads one of those three files of app/ from here on gets the kept one's text, under the app file's own name. It is done where a file is
  // read to be loaded, so everything else is as it would be with today's file: where it is looked up, what it is called in an error, and what a test
  // gets back when it clears the loaded app and loads it again (test-audit.js, 1.51), which is a fresh copy. Until December 29, 2026 it was done where
  // a file's place is looked up, and then a cleared app got the same records back, changed in memory or not.
  // A Mac finds app/Data.js and app/data.js to be one file, so there the names are compared without their capitals.
  const name = f => process.platform === 'linux' ? f : f.toLowerCase();
  const swap = Object.fromEntries(FILES.map(f => [name(path.join(APP, f)), path.join(KEPT, f)])), load = Module._extensions['.js'];
  Module._extensions['.js'] = function (module, filename) { const k = swap[name(filename)]; if (!k) return load.call(this, module, filename); module._compile(fs.readFileSync(k, 'utf8'), filename); };
}
module.exports = {FILES, KEPT};
