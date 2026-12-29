// The class card is a little bigger than the other cards, on a computer only.
// Run with node tests/test-cardsize.js
//
// The owner, December 24, 2026: "i think the panel needs to be slightly bigger or something when you click on a class becayse the numebrs inside the circle are a
// little too small and the font is a bit small. i dont want to increase everything too much though because i still like how its off to the side".
// He picked B of three sizes drawn on the real card (class-card-size-options.png): rings a fifth bigger, text one step up, the card 330 wide.
// What it looks like on screen is held by tests/paths/cards.spec.js. This file holds the two rules behind it: which cards are marked, and that a phone is left alone.
const fs = require('fs'), path = require('path'), A = require('assert');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ui = read('app/ui.js'), css = read('app/style.css');

// Only a card about one class is marked: a class that is picked, and a class being looked at before it is added.
A.ok(ui.includes("s.classList.toggle('classcard', want === 'course' || want === 'offer');"), 'ui.js should mark the card of one class, and no other card, with the class name classcard.');
A.strictEqual(ui.split("'classcard'").length - 1, 1, 'classcard should be set in one place in ui.js.');

// Every size hangs off that mark and sits inside the rule for a window wide enough to have the card at the side. Nothing about it is said for a phone.
const rules = css.split('\n').filter(l => l.includes('.classcard'));
A.ok(rules.length >= 4, 'style.css should hold the sizes of the bigger class card.');
const from = css.indexOf('@media(min-width:821px){#side.classcard{width:330px;font-size:16px}'), box = css.indexOf('@media(min-width:821px) and (max-width:1320px){body:has(#side.classcard');
A.ok(from > 0 && box > from, 'The bigger class card should start with its width, 330, inside the rule for 821 wide and up, with the message box rule after it.');
for (const l of rules) { const i = css.indexOf(l); A.ok(i >= from, `A rule about the class card sits outside the part of style.css for a computer: ${l.trim().slice(0, 80)}`); }
A.ok(css.includes('#side.classcard .pr svg{width:50px;height:50px}'), 'The rings on the class card should be 50 across.');
// The other cards keep the width they had.
A.ok(css.includes('#side{width:310px;'), 'The other cards should still be 310 wide.');
// The message box keeps clear of the card by the card's width and the 14 on each side of it: 310 + 28 for the others, 330 + 28 for this one.
A.ok(css.includes('body:has(#side:not([hidden])) #toast{left:calc((100% - 338px)/2)') && css.includes('body:has(#side.classcard:not([hidden])) #toast{left:calc((100% - 358px)/2)'), 'The message box should keep clear of the wider card too.');
console.log('ok');
