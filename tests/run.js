// Runs every test-*.js next to this file and fails if any of them does.
const {readdirSync} = require('fs'), {spawnSync} = require('child_process'), path = require('path');
let bad = 0;
for (const f of readdirSync(__dirname).filter(f => /^test-.*\.js$/.test(f))) {
  const r = spawnSync(process.execPath, [path.join(__dirname, f)], {encoding: 'utf8'});
  console.log(r.status === 0 ? 'ok   ' : 'FAIL ', f);
  if (r.status) { bad++; console.log(r.stderr.slice(0, 1500)); }
}
process.exit(bad ? 1 : 0);
