require('./kept.js'); // the program is tested on the kept copy of the records, not on today's. tests/kept.js says why.
// What the rule checks of the audit share: reading the app's files, and running a list of checks.
// Every check is a name and a function that throws when something is wrong. A third part means it waits for the owner and is not run.
// It works from tests-audit and from tests, so it can move there later.
const fs = require('fs'), path = require('path'), A = require('assert');
const APP = path.join(__dirname, '..', 'app'), stop = why => { throw new Error('COULD NOT RUN: ' + why); };
const load = f => { try { return require(path.join(APP, f)); } catch (e) { return stop(`app/${f} could not be read. ${e.message.split('\n')[0]}`); } };
const lib = () => { const P = (load('plan.js').PROGS || {}).bme, O = (load('optimize.js').OPTS || {}).bme; if (!P || !O) stop('plan.js or optimize.js no longer hands out the BME plan'); return { P, O, C: load('credit.js'), L: load('listings.js') }; };
const req = (P, code) => P.DATA.required.find(c => c.code === code) || stop(`${code} is not in the list of required classes`);
const minor = (P, key) => P.minorList.find(x => x.key === key) || stop(`the minor "${key}" is not in minors.js`);
const summers = (L, code) => (L.c[code] || stop(`${code} is not in listings.js`)).u;

function run(checks) {
  let red = 0, lost = 0, waiting = 0;
  for (const [name, fn, wait] of checks) {
    if (wait) { waiting++; console.log('waits ', name + '\n         ' + wait); continue; }
    try { fn(); console.log('green ', name); } catch (e) { const cant = /^COULD NOT RUN:/.test(e.message); cant ? lost++ : red++; console.error(cant ? 'lost  ' : 'red   ', name + '\n         ' + e.message.split('\n')[0]); }
  }
  console.log(`\n${checks.length} checks. ${checks.length - red - lost - waiting} green, ${red} red, ${waiting} waiting${lost ? `, ${lost} could not run` : ''}.`);
  if (red || lost) process.exitCode = 1;
}

module.exports = { fs, path, A, APP, stop, load, lib, req, minor, summers, run };
