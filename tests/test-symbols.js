// The header buttons that are symbols keep their names. Run with node tests/test-symbols.js
//
// On December 21, 2026 the owner asked for Stack, Flat, Build, Optimize and More to be symbols, not words,
// so the header looks less crowded. Later that night he asked for Tiers and the lines menu too. A symbol with no name is a blank button to a screen reader, and a student
// who rests the mouse on it gets no hint. So each one keeps its name in aria-label (what a screen reader says)
// and in title (the small label that shows when the mouse rests on it).
const fs = require('fs'), path = require('path'), A = require('assert');
const APP = path.join(__dirname, '..', 'app');
const html = fs.readFileSync(path.join(APP, 'index.html'), 'utf8'), ui = fs.readFileSync(path.join(APP, 'ui.js'), 'utf8');

// The whole button whose opening tag has this in it, or null.
const button = (page, mark) => { const at = page.indexOf(mark), open = at < 0 ? -1 : page.lastIndexOf('<button', at), end = page.indexOf('</button>', at);
  return open < 0 || end < 0 || page.indexOf('>', open) < at ? null : page.slice(open, end); };
const attr = (b, name) => (b.slice(0, b.indexOf('>')).match(new RegExp(`\\s${name}="([^"]*)"`)) || [])[1];
// What a student can read on the button. The drawing is taken out first.
const words = b => b.slice(b.indexOf('>') + 1).replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '').trim();
// What is wrong with a symbol button, or '' when it is fine.
function wrong(b, name, allowed = '') {
  if (!b) return 'the button is missing';
  if (attr(b, 'aria-label') !== name) return `aria-label should be "${name}" so a screen reader can say it`;
  if (!(attr(b, 'title') || '').startsWith(name)) return `title should start with "${name}" so the name shows when the mouse rests on it`;
  if (!/<svg[^>]*aria-hidden="true"/.test(b)) return 'it should hold a drawing that screen readers skip';
  if (words(b) !== allowed) return `it should show a symbol and no words, but it says "${words(b)}"`;
  return ''; }

const SYMBOLS = [['data-view="stack"', 'Stack'], ['data-view="flat"', 'Flat'], ['id="tiers"', 'Tiers'], ['id="build"', 'Build'], ['id="opt"', 'Optimize', 'Electives'], ['id="morebtn"', 'More']];
for (const [mark, name, allowed] of SYMBOLS) A.strictEqual(wrong(button(html, mark), name, allowed), '', `${name} in app/index.html`);

// Optimize is the one button whose name changes while the page is open. In a masters plan it reads Electives.
// Setting its words the old way would wipe the drawing out, so the name goes on the label and the tooltip.
A.ok(!/\$\('opt'\)\.(textContent|innerText|innerHTML)\s*=/.test(ui), "ui.js sets the words on the Optimize button, which erases its symbol. Set its aria-label and title.");
A.ok(/\$\('opt'\)\.setAttribute\('aria-label'/.test(ui), 'ui.js should keep the name of the Optimize button up to date in aria-label');
A.ok(/<button id="opt"[^>]*>[\s\S]*?<span>Electives<\/span><\/button>/.test(html), 'the Optimize button carries the word Electives for a masters plan');

// Optimize is a target, two rings and a dot. The owner picked it himself from a numbered sheet of 14 on December 22, 2026,
// after turning down the sum sign and then a small graph. A new drawing here should be one he chose.
const opt = button(html, 'id="opt"');
A.strictEqual((opt.match(/<circle cx="10" cy="10"/g) || []).length, 3, 'the Optimize button should hold the target he picked: two rings and a dot, all around the middle');
A.ok(!/<path/.test(opt), 'the Optimize drawing is circles only. A path here means the sum sign or the graph is back');

// The lines menu is a symbol too, and it is still the same real menu underneath. Its three choices keep their words,
// and its box carries a drawing for each choice so the header shows which one is on.
const box = (html.match(/<span id="linesbox" class="pick" data-v="direct">([\s\S]*?)<\/span>/) || [])[1] || '';
A.ok(box, 'the lines menu should sit in a box with id linesbox that starts on direct, the choice a new student gets');
for (const g of ['la', 'ld', 'ln']) A.ok(new RegExp(`<g class="${g}">`).test(box), `the lines box should hold a drawing with class ${g}`);
A.ok(/<svg[^>]*aria-hidden="true"/.test(box), 'screen readers should skip the drawing and read the menu');
A.ok(/<select id="lines" aria-label="Which lines to show" title="Lines[^"]*">/.test(box), 'the lines menu keeps its name and gets a tooltip that starts with Lines');
A.deepStrictEqual([...box.matchAll(/<option value="(\w+)">([^<]+)<\/option>/g)].map(m => m[1] + ': ' + m[2]), ['all: All lines', 'direct: Direct lines', 'none: No lines'], 'the three choices keep their words');
A.ok(/\$\('linesbox'\)\.dataset\.v = ui\.lines/.test(ui), 'ui.js should tell the lines box which choice is on, so the right drawing shows');

// One sentence on the page names a header button (two until December 24, 2026). With no word on the button, each one shows the button's own drawing
// next to the name. sym() copies the drawing from the header, so a sentence can never show an old symbol.
A.ok(ui.includes("sym = i => $(i).querySelector('svg').outerHTML"), 'ui.js should have sym(), which copies the drawing from a header button');
A.ok(ui.includes("Press Optimize${gr ? '' : `, the ${sym('opt')} button at the top,`}"), 'the message that says to press Optimize should show the Optimize symbol');
// Changed on purpose on December 24, 2026, with the cut list (18): the note on a minor's card no longer names Tiers, so its small pyramid went with the word. No sentence shows the Tiers drawing now.
// Changed on purpose on December 25, 2026: nothing is marked older since every class was read off Course Critique, so the note no longer says what older means.
A.ok(!ui.includes("sym('tiers')") && ui.includes('Average GPA from Course Critique. Small classes can swing a lot.'), 'the GPA note on a minor should no longer name Tiers or show its symbol');

// The test has to be able to see the mistakes it guards against.
A.ok(wrong('<button id="build" aria-label="Build" title="Build">Build</button>', 'Build'), 'a button with a word and no drawing should fail');
A.ok(wrong('<button id="build" title="Build"><svg aria-hidden="true"></svg></button>', 'Build'), 'a symbol with no name should fail');
A.ok(wrong('<button id="build" aria-label="Build"><svg aria-hidden="true"></svg></button>', 'Build'), 'a symbol with no tooltip should fail');
A.strictEqual(wrong('<button id="build" aria-label="Build" title="Build. Add classes"><svg aria-hidden="true"><path d="M1 1"/></svg></button>', 'Build'), '', 'a named symbol should pass');
// ---------- a name under each symbol, at every width
// The owner said yes to a name under each symbol on a phone, and that evening on a computer too ("yes names", December 24, 2026). The style sheet draws the name from
// data-n, so a button still holds no words of its own. What it looks like at each width is held by tests/paths/names.spec.js. This holds the three rules behind it.
{ const css = fs.readFileSync(path.join(APP, 'style.css'), 'utf8');
  // Every symbol button in the header says its name in data-n. The lines menu and the lock get theirs from the style sheet.
  for (const [mark, name] of [['data-view="stack"', 'Stack'], ['data-view="flat"', 'Flat'], ['id="tiers"', 'Tiers'], ['id="build"', 'Build'], ['id="opt"', 'Optimize'], ['id="morebtn"', 'More'], ['id="findb"', 'Find'], ['id="undo"', 'Undo']]) {
    const b = button(html, mark); A.ok(b, `no button with ${mark}`); A.strictEqual(attr(b, 'data-n'), name, `The ${name} symbol should carry its name in data-n.`); }
  A.ok(css.includes('header #linesbox::after{content:"Lines"') && css.includes('header #lock[aria-pressed=false]::after{content:"Locked"}') && css.includes('header #lock[aria-pressed=true]::after{content:"Unlocked"}'), 'The lines menu and the lock should get their names from the style sheet.');
  // The rule that draws the names is not inside a rule for one width. It was inside max-width:560px while the names were for a phone only.
  const at = css.indexOf('\nheader [data-n]::after,header #lock::after,header #linesbox::after{content:attr(data-n);');
  A.ok(at > 0, 'style.css should draw the name under a symbol from data-n, in a rule that starts its own line.');
  const before = css.slice(0, at), open = (before.match(/@media[^{]*\{/g) || []).length;
  // Count the braces of the rules before it: every @media opened before the names has to be closed again.
  let depth = 0; for (const ch of before.replace(/\/\*[\s\S]*?\*\//g, '')) { if (ch === '{') depth++; else if (ch === '}') depth--; }
  A.strictEqual(depth, 0, 'The rule that draws the names sits inside another rule, so it would only hold at some widths.');
  A.ok(open > 0, 'style.css should have rules for widths before the names.');
  // Room under each row where the header wraps, and the More menu and the message box clear of the names.
  A.ok(css.includes('@media(max-width:820px){header [data-n],header #lock,header #linesbox,header .seg,header .brand,header .stat{margin-bottom:16px}'), 'Where the header wraps into rows, each row needs room for its names.');
  A.ok(css.includes('@media(min-width:821px){#more{top:68px}}'), 'On a computer the More menu should open under the names.');
  A.ok(css.includes('#toast{top:calc(var(--head,92px) + 12px)}') && ui.includes("document.documentElement.style.setProperty('--head', document.querySelector('header').offsetHeight + 'px');"), 'Where the header wraps, the message box should sit just under it, however tall it is.'); }
console.log('ok');
