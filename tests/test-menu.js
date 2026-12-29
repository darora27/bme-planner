// The list under the plan name, and the full screen note. Run with node tests/test-menu.js
//
// On December 22, 2026 the owner asked for Set up to be easier to find, as a list under the plan name with a way to make a new plan,
// and for a very quiet note when the window is small, with a link that makes it full screen and an easy way to close it.
// The browser tests in tests/paths/plans.spec.js and tests/paths/fullscreen.spec.js press the buttons. This file holds what can be read
// straight from the code, so the quick tests that run before every publish catch it too.
const fs = require('fs'), path = require('path'), A = require('assert');
const APP = path.join(__dirname, '..', 'app');
const ui = fs.readFileSync(path.join(APP, 'ui.js'), 'utf8'), css = fs.readFileSync(path.join(APP, 'style.css'), 'utf8'), html = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');

// ---------- the list under the plan name
A.ok(/<button id="plans" aria-haspopup="true" aria-expanded="false" aria-controls="pm">/.test(html), 'The plan name in the header should open the list #pm.');
A.ok(html.includes('<div id="pm" role="group" aria-label="Your plans" hidden></div>'), 'index.html has lost the list under the plan name, #pm.');
// Set up is in that list and no longer under More.
const more = html.slice(html.indexOf('<div id="more"'), html.indexOf('<div id="pm"'));
A.ok(!/Set up/.test(more), 'Set up is under More again. The owner found it hard to find there, so it lives in the list under the plan name.');
for (const [act, name] of [['setup', 'Set up'], ['rename', 'Rename'], ['dup', 'Make a copy'], ['masters', 'Plan a masters'], ['print', 'Print'], ['savefile', 'Save to a file'], ['openfile', 'Open a file'], ['delplan', 'Delete this plan']]) {
  A.ok(ui.includes(`pmRow('${act}', '${name}')`), `The list under the plan name has lost its ${name} row.`);
  A.ok(new RegExp(`ACT\\.${act} = |\\b${act}: `).test(ui), `Nothing happens when ${name} is pressed. ui.js has no ${act} action.`);
}
A.ok(ui.includes('<button data-act="newplan"><b>+ New plan</b>'), 'The list under the plan name has lost + New plan.');
// Changed on purpose on December 24, 2026, with the cut list (23): the small line under See an example, "A finished plan for a made up student", is gone.
A.ok(ui.includes('<button data-act="example"><b>See an example</b></button>'), 'The list under the plan name has lost See an example.');
// A new plan is the standard plan, goes straight to Set up, and never writes over the plan that was open.
const np = ui.slice(ui.indexOf('ACT.newplan = '), ui.indexOf('// ---------- the full screen note'));
A.ok(np.includes('PROGS.bme.fresh()') && np.includes('store.plans.push(n)') && np.includes("go({side: 'setup'"), 'New plan should add a standard plan to the list and open Set up.');
// The old card is gone, so there is one place for plans and not two.
A.ok(!ui.includes("head('Your plans'") && !/setup, plans, check/.test(ui), 'The Your plans card is back. Everything it did is in the list under the plan name.');

// ---------- the full screen note
A.ok(html.includes('<div id="fsn" role="note" hidden>Easier in a bigger window. <button class="lnk" data-act="full">Go full screen</button><button data-act="nofull" aria-label="Close this note" title="Close">×</button></div>'), 'index.html has lost the full screen note, or its words changed.');
const fs1 = ui.slice(ui.indexOf('function fsNote()'), ui.indexOf('ACT.full = '));
// Only for a small window on a computer whose screen has room for a bigger one. Never on a phone.
A.ok(fs1.includes('innerWidth < 1000') && fs1.includes('screen.availWidth - innerWidth > 200') && fs1.includes("matchMedia('(pointer:fine)').matches"), 'The note should show only when the window is small, the screen has room for more, and the device has a mouse.');
A.ok(fs1.includes('!fsOff') && ui.includes("localStorage.setItem(FSKEY, '1')"), 'Closing the note should keep it closed.');
A.ok(/ACT\.full = [^\n]*requestFullscreen/.test(ui), 'Go full screen should ask the browser for full screen.');
// It is quiet: small soft text above the row, not a banner.
const rule = (css.match(/#fsn\{[^}]*\}/) || [''])[0];
A.ok(/font-size:13px/.test(rule) && /color:var\(--soft\)/.test(rule) && /bottom:calc\(var\(--rail\) \+ 10px\)/.test(rule), 'The note should be small soft text sitting just above the row of semesters.');
// The page may ask for full screen. app/_headers must not switch that off.
const headers = fs.readFileSync(path.join(APP, '_headers'), 'utf8');
A.ok(!/fullscreen=\(\)/.test(headers), 'app/_headers blocks full screen, so the link in the note could never work.');
console.log('ok');
