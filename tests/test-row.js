// The row of semesters along the bottom, and the Move it list it replaced. Run with node tests/test-row.js
//
// On December 22, 2026 the owner asked for two things together. Take the Move it list off the class card, and show the row of semester
// boxes along the bottom at every window size, named Sem 1, Sem 2, Sum 1 and so on, green or red for whether the picked class can go there.
// The browser tests in tests/paths/cards.spec.js press the boxes. This file holds the parts that can be read straight from the code,
// so the quick tests that run before every publish catch it too.
const fs = require('fs'), path = require('path'), A = require('assert');
const APP = path.join(__dirname, '..', 'app');
const ui = fs.readFileSync(path.join(APP, 'ui.js'), 'utf8'), css = fs.readFileSync(path.join(APP, 'style.css'), 'utf8'), html = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');

// The row is on the page, and the function that fills it is there.
A.ok(html.includes('<nav id="rail" aria-label="Semesters"></nav>'), 'index.html has lost the row of semesters, <nav id="rail">');
const at = ui.indexOf('function rail(dragId) {'), rail = at < 0 ? '' : ui.slice(at, ui.indexOf('\n\n', at) < 0 ? undefined : ui.indexOf('\n\n', at));
A.ok(rail, 'ui.js has no rail() to fill the row of semesters');

// It shows at every window size. It used to be switched off on a computer with the 3D view, and hidden until something was picked.
for (const [word, why] of [['norail', 'switches the row off on a computer with the 3D view'], ["'rest'", 'hides the row until a class or semester is picked'], ['.rest', 'hides the row until a class or semester is picked']])
  A.ok(!rail.includes(word) && !css.includes(word === "'rest'" ? '#rail.rest' : word), `Something ${why} again (${word}). The owner asked for it at every window size, all the time.`);

// A box holds its name and nothing else: AP, Sem 1, Sum 1.
A.ok(rail.includes("t === 0 ? 'AP' : t % 1 ? 'Sum ' + ++su : 'Sem ' + t"), 'The boxes should be named AP, Sem 1, Sem 2, Sum 1 and so on, with the summers counted in order.');
A.ok(!/<small>|<u /.test(rail), 'A box in the row should hold its name only. Hours and words under the name were taken out.');

// Semesters are bold. Summers and AP are regular weight, upright, in their dashed boxes. The owner tried summers in italics for an evening and did not like them.
A.ok(/#rail button\{font-weight:6\d\d\}/.test(css) && /#rail \.su\{[^}]*font-weight:4\d\d/.test(css), 'In the row, semesters should be bold, and summers and AP regular.');
A.ok(!/#rail[^{]*\{[^}]*font-style:italic/.test(css), 'Something in the row is in italics again. The owner asked for summers regular, not slanted.');

// Green where the picked class can go, red where it cannot, from the same rule that decides a drop. The plain words stay for a screen reader and on hover.
A.ok(rail.includes('block(id, t)'), 'The row has to ask block(), the rule that decides a drop, so it can never call a spot fine when it is not.');
A.ok(rail.includes("br ? 'no' : 'ok'"), 'A box should be marked no where the class cannot go and ok where it can.');
A.ok(/aria-label="[^"]*\$\{c \? ', ' \+ vt : ''\}"/.test(rail), 'Each box should say works, too early or too late in its label while a class is picked.');
A.ok(rail.includes('title="${vt}"'), 'Each box should show works, too early or too late on hover while a class is picked.');
A.ok(/#rail \.ok\{[^}]*var\(--green\)/.test(css) && /#rail \.no\{[^}]*var\(--red\)/.test(css), 'style.css should draw an ok box in green and a no box in red.');

// Only the boxes take clicks on a wide window, so the 3D view can still be reached around them.
A.ok(/#rail\{[^}]*pointer-events:none/.test(css) && /#rail button\{[^}]*pointer-events:auto/.test(css), 'The row itself should take no clicks, only its boxes.');

// The 3D view keeps the room it always had on a wide window. The row fits inside it, so the stack did not move when the row came back.
A.ok(ui.includes("r = n ? Math.max(34, $('rail').offsetHeight) : 34;"), 'size() should leave the same room under the 3D view on a wide window as before the row came back.');
const tall = +(css.match(/--rail:(\d+)px/) || [])[1];
A.ok(tall > 0 && tall <= 54, `The row is ${tall} pixels tall on a wide window. It has to fit in the 54 pixels the 3D view leaves clear at the bottom.`);

// The Move it list is gone from the cards.
for (const gone of ['<select id="mv"', 'Move it to', "fold('move'", 'moveSel', 'mvBack'])
  A.ok(!ui.includes(gone), `ui.js still has ${gone}. The Move it list came off the cards, and the row along the bottom moves a class now.`);
// What sat beside that list was kept at first: where a class can go and what happens if it waits. A day later both moved into the Why here row.
// Changed on purpose on December 25, 2026: the owner found the Why here part unnecessary ("i think for the most part the why here section is unnecesary") and, asked which of its
// lines to keep, said "nothing is necessary". So neither line is on a class card any more, under any name.
for (const gone of ['whyHere(', 'waitBox', "fold('why'", 'Anywhere from ${word(r.lo)}', 'That is the only spot that works right now.', 'id="wait"'])
  A.ok(!ui.includes(gone), `ui.js still has ${gone}. The Why here part came off the class card with every line in it.`);
console.log('ok');
