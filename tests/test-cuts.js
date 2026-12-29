require('./kept.js'); // the program is tested on the kept copy of the records, not on today's. tests/kept.js says why.
// The cut list of December 24, 2026: what an outside team found that can come out of the site. The owner said yes to numbers 1 to 32.
// Run with node tests/test-cuts.js
//
// Their list is cuts/cut-list.md, which stays off GitHub. This file holds the rules behind each number, in the list's own order of work.
// What the screen shows is held by tests/paths/cuts.spec.js. A test that held the old way was changed where it lives.
const fs = require('fs'), path = require('path'), A = require('assert');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ui = read('app/ui.js');
const P = require('../app/plan.js').PROGS.bme;

// ---------- A. A required class goes in as itself
// One function, asItself, stands in front of both ways a class is added by its code: the Add box and the class's own page. The search leads to the class's own page (29).
A.ok(ui.includes('function placeCode(code, kind, t) { if (asItself(code, t)) return;'), 'A class added from its own page should first be checked for being a required class.');
A.ok(ui.includes("if (k !== 'W' && asItself(code, t)) return;"), 'A class typed into the Add box should first be checked for being a required class. A withdrawn class is a record of the past and is left alone.');
A.strictEqual(ui.split('asItself(').length - 1, 3, 'asItself should be written once and used in two places.');
A.ok(!ui.includes('Mostly taken for a minor or pre-med.'), '"Mostly taken for a minor or pre-med." was a guess and is gone from every class page.');
// An old plan that already holds a required class twice opens as it is. Nothing takes the second one out by itself.
{ let p = P.clean(P.fresh()); const id = P.put(p, 'CHEM 1211K', 4, 'extra', 1); p = P.clean(JSON.parse(JSON.stringify(p)));
  const cs = P.courses(p), twice = cs.filter(c => c.code === 'CHEM 1211K');
  A.strictEqual(twice.length, 2, 'An old plan with CHEM 1211K in twice should still open with both.');
  A.ok(p.extra.some(x => x.id === id && x.name === 'CHEM 1211K'), 'The extra copy should still be the extra it was.'); }

// ---------- 2. A minor the site only knows by name is never done
{ const L = P.minorList, plain = L.filter(x => !x.groups);
  A.ok(plain.length >= 70 && plain.some(x => x.key === 'x-Economics'), 'The minors the site only knows by name should still be in minors.js: old plans and transcripts can hold one.');
  let p = P.clean(P.fresh()); p.minors.push('x-Economics');
  for (const code of ['BIOS 3450', 'BIOS 3451', 'BIOS 3600', 'BIOS 4150', 'BIOS 4401']) { const id = P.put(p, code, 3, 'extra', 7); p.tags[id] = 'x-Economics'; }
  p = P.clean(p); const s = P.minor(p, 'x-Economics');
  A.strictEqual(s.got, 15, 'Five classes marked for Economics should come to 15 hours.');
  A.strictEqual(s.rules, false, 'Economics is a minor the site has no rules for.');
  A.strictEqual(s.done, false, 'Five biology classes do not make an Economics minor. A minor with no rules is never done.');
  A.ok(p.minors.includes('x-Economics'), 'The plan should still hold the minor.');
  // A minor with rules still knows when it is met.
  A.strictEqual(P.minor(P.clean(P.fresh()), 'aiml').rules, true, 'The AI and ML minor has rules.');
  for (const say of ['Everything else', 'For these you type in the classes yourself.']) A.ok(!ui.includes(say), `"${say}" should be gone from the Minors card.`);
  A.ok(ui.includes("outLink(MINORRULES, 'The catalog has the rules for every other minor.')"), 'One line with the catalog link takes the place of the list.');
  A.ok(ui.includes("const minorSays = s => !s.rules ? `${s.got} hrs marked` : s.done ? 'done' : `${s.got} of ${s.d.hrs} hrs`;"), 'The Build card should say hrs marked for a minor with no rules.');
  A.ok(ui.includes("!st.rules ? `${st.got} ${st.got === 1 ? 'hour' : 'hours'} marked` : st.done ? 'all in the plan'"), 'The printed sheet should say hours marked for a minor with no rules.'); }
// ---------- Words only: 4, 9, 11, 12, 15, 17, 18, 19, 22, 23, 24, 25 and 27
// For each number: words that are gone from the site, and the new words that have to be there, letter for letter as the list has them.
// A blank the site fills in is cut out of the middle, so each piece here is plain text. The screen is checked in tests/paths/cuts.spec.js.
{ const src = ['app/ui.js', 'app/guide.js', 'app/optimize.js', 'app/masters.js', 'app/minors.js', 'app/index.html'].map(read).join('\n'), tool = read('tools/gt_grad.py');
  const WORDS = {
    4: [['<h3>How Optimize decides</h3>'], []],
    9: [['Add some classes, see how heavy it looks', 'classes left to place.', 'You can swap anything.', 'These fit with what you have here', 'or drag it onto a semester. The order and the colored bar', 'so any semester works', 'just hold the spot', 'These depend on the minor', 'Use this for a minor class', 'Plans come out best built in order', 'Nobody publishes how specific combinations'],
        ["'Go one semester at a time.'", "'These fit here'", 'Hardest first, by average GPA.', "'Nothing waits on it.'", "'You can pick the class later.'", 'Use this for research credit or anything extra.', '<p class="s">What you take early decides what you can take here.</p>', 'move it up one step. Ask someone who has taken those classes.']],
    11: [['One class from the approved bioscience list.', 'One class from the approved data science list.', 'One class from the approved engineering list.', 'One class from the approved operations research list.', 'All three are at Georgia Tech.', 'or none if you are not sure', 'It is 36 hours over a fall, a spring and a summer.', 'It is 30 hours, all classes and no thesis.', 'and suit this program'],
         ['<p>Each one gets its own plan.</p>', '<p class="s">Pick as many as you want, or none.</p>', "'Nine classes are set. You choose two.'", '"ask":"Six classes are set. You choose two in statistics, one in operations research and two in business."', '"ask":"You pick a focus area, then one class each in bioscience, data science and engineering, and four electives."', 'that run in the spring. Any 6000 level class can count, so you can also type one in.']],
    12: [['builds a plan for you, and <b>Minors</b> can add a whole minor', 'The menu at the top shows all lines, only the direct ones, or none.', '<h3>Shapes</h3>', "math: 'Math', comp: 'Computing and statistics'"],
         ['<li><b>Each panel is a semester.</b>', "to see what it needs and what it opens up.</li><li><b>Drag a class</b> to move it. Green works, red does not.</li>", "<li><b>Press /</b> to find a class, then a number to move it.</li>", 'Confirm with DegreeWorks and your advisor.']],
    15: [['Two questions. Then it picks classes', 'Everything before that stays as it is.', 'It uses them to choose your electives.', 'Already have semesters done?', 'instead, it is more exact', 'and leans your other electives the same way', 'It follows these rules', 'Or <button data-act="upload" class="lnk">upload your transcript</button>', 'minor goes into your open electives first', 'Hours stay at or under your limit whenever it can make that work', 'Two of the hardest classes stay out of the same semester', 'A class with a long line of classes after it', 'For electives, a class in an area you picked counts for more'],
         ['<p class="s">Nothing before ${esc(Plan.termName(p, Optimize.next(p)))} changes.</p>', 'Pick as many as you want, or none. Your electives lean toward them.', 'It is not AI. The same answers always give the same plan.', '<li>It keeps hours even, and at or under your limit, when it can.</li>', '<li>It tries to spread out the hardest classes and the ones that take a lot of time.</li>', '<li>A class with a long chain after it goes early, with a semester to spare.</li>', '<li>Electives lean toward areas you picked, then classes that run often and have a better average grade.</li>']],
    17: [['These go in your future semesters.', 'They still show on the panel for that semester.', 'A transcript does not say, so', 'unofficial academic transcript', 'A scanned picture will not work', 'how switching to BME would look', 'since a repeated class can cause this', 'It shows what you can take and you place it.', 'Your past semesters fill in, then you plan the rest.', 'Pick how many semesters you have done'],
         ['<p class="s">${CLICK} one if you already have credit, a waiver or a substitution for it.</p>', 'These are my best guesses. DegreeWorks has the real answer.', 'Use the unofficial transcript from OSCAR or BuzzPort. A photo or scan will not work.', 'You can still see how switching would look.', 'Check the grades after you import. A repeated class can cause this.', 'Your future semesters start empty and you place each class.']],
    // 18 and 25 changed on purpose on December 25, 2026. The cut list wrote both sentences with "Older means 2014 to 2017." in them. That day every class was read off
    // Course Critique, nothing is marked older any more, and the owner's rule for a sentence that is no longer about anything is to keep it true. So that part is gone.
    18: [['Older means 2014 to 2017.', 'and moves things so the prereqs work', 'You can undo it or swap any class.', 'lifted out of the plan while this card is open', 'on the same scale as Tiers', 'Ones marked older only had grades from 2014 to 2017.</p></details>', 'None of them can count toward another minor', 'of the school year before you want to start', 'with the same group, one set class each semester', 'so move that one early', 'The last slot takes one class from outside BIOS', 'Classes that fill your humanities or social science requirement'],
         ["'You place them yourself.' : 'Puts a common set of classes in your open electives. Other classes may move.'", 'Average GPA from Course Critique. Small classes can swing a lot.', 'Engineering track. At least two classes have to come from outside BME. None can count toward another minor.', 'You have to get in first. Apply in October of the school year before you start, with a 3.0 GPA and 30 credit hours by that fall. AP counts. Then it is four semesters in a row on campus, one set class each. About 7 of the 22 hours go on top of your BME hours.', 'MSE 2001 does not count because BME already requires it, so this takes five new classes. Most need MSE 2001 first."', 'The last slot has to be from outside BIOS, and Systems Physiology can fill it.', 'Classes that fill humanities or social science cannot count, so these go in breadth slots.', 'CHEM 2311 takes the place of CHEM 1315.', 'Not a minor']],
    19: [['It is required to graduate.', 'This is a starting point.', 'to see why, or swap it', 'to lift ${mn.length === 1', 'You have nothing planned for next semester.', 'and it will fill it in', "'<p>Every class comes after what it needs.</p>') + redBox", 'only gives hours once', 'which is over ${Plan.TOTAL}'],
         ["const PLAIN = 'It runs often and fits your plan.', shown = s => s && s !== PLAIN ? s : '';", '<p class="s">Show it to your advisor before you register.</p>', "${CLICK} one to see it or swap it.${mn.length ? ` These include ${mn.join(' and ')}.` : ''}", '<p>Nothing is planned for next semester. Press Optimize', 'to fill it in.</p>', 'A class that counts twice gives hours once. You still have ${all} hours in all. Check in DegreeWorks that your extra classes count as free hours.', 'A class that counts twice gives hours once. You need ${Plan.TOTAL - all} more hours from any class to reach ${Plan.TOTAL}.', 'Every class comes after what it needs.']],
    22: [['Add one and your classes move around it.', 'The classes in the way move to later semesters.', 'To move it, drag the tile or press a semester along the bottom.', 'This takes the whole semester, so no classes go here.', 'It adds no degree hours.', 'and it goes on your transcript as a free audit course.'],
         ["head('Internships and co-ops', 'Classes in the way move later.')", "'No classes go in this semester.'", 'Register it with the Career Center. It goes on your transcript as a free audit course with no degree hours. You need a 2.0 GPA.', '<b>Co-op.</b> Three full time terms with the same employer']],
    23: [['Yours takes about a minute to start.', 'BME leaves you 15 breadth hours', 'Press one to move it into', 'something hard or a lab, job or club', 'Nothing here is yours.', 'Change an answer and build again to see what moves.', 'A finished plan for a made up student', 'These sections do not overlap.', 'It does not know how many seats are left'],
         ['standard plan.</p>', "'Your 15 breadth hours have room for about one minor.'", '<p class="s">Press one to move it here.</p>', 'You have room for a hard class or a job.', "'For a made up student.'", 'OSCAR has the open seats as they are today. Evening times on Monday or Friday are often just test slots.', 'from the BME course planner.']],
    24: [['even ones you have taken or are in', 'are still in the list under the plan name', 'Open a file, under the plan name', 'I could not find room for the classes that were there', 'You can put it back from the hours button', 'A photo or screenshot will not work.', 'but I could not fit what is left', 'the semester buttons and the panels all still work'],
         ["'Unlocked. Any class can go anywhere now.'", ' is open. Your other plans are under the plan name.', ' Open it on any device with Open a file.`', "' The classes in that semester had nowhere to go, so they are still there.'", ' is gone. Put it back from the hours button at the top.', "'That does not look like a Georgia Tech transcript. A photo will not work.'", "'Your past semesters are in, but not everything left fits. Move the red ones.'", "'The 3D view could not load here. Use the search box and the buttons along the bottom.'"]],
    // 25 changed again on December 25, 2026: the two cut points in How it works are the owner's new ones, "3.2 and below is red, 3.2 to 3.7 is yellow, 3.7 and up is green".
    25: [['under a 3.05 average GPA', 'Easiest, 3.4 or higher', 'has the most hard ones coming up', 'Hardest is under a 3.05 average and easiest is 3.4 or higher. The numbers', 'Electives with no grades have no color.'],
         ["The averages come from every section on Course Critique, read ' + Plan.ccRead + '.</p>", 'Hardest, a 3.2 average GPA or lower', 'Easiest, 3.7 or higher']],
    27: [['Your plan keeps the class list, including any you withdrew from or did not pass', 'and you choose whether it saves your grades', 'and your past semesters fill themselves in', 'Add your AP scores and any classes you already have credit for.', 'Your schedule stays exactly how it is.', 'They stay in your own saved plan.'],
         ['It is read on this device and never uploaded. Your plan keeps your classes, even ones you failed or withdrew from, and your grades if you say so. It does not keep your name, birthday or ID number.', 'Your unofficial transcript fills in your past semesters.', 'Your schedule stays the same. The file is read on this device.', '<p class="s">Only you can see them.</p>']],
  };
  for (const [n, [gone, now]] of Object.entries(WORDS)) { for (const w of gone) A.ok(!src.includes(w), `${n}. These words should be gone from the site: ${w}`); for (const w of now) A.ok(src.includes(w), `${n}. The site should say, letter for letter: ${w}`); }
  // 11. The tool that writes masters.js says the same, or the next data update would put the old words back.
  for (const w of WORDS[11][0].slice(0, 4).concat('It is 36 hours over a fall, a spring and a summer. Six', 'It is 30 hours, all classes and no thesis.')) A.ok(!tool.includes(w), `11. tools/gt_grad.py still writes: ${w}`);
  A.ok(tool.includes("'ask':'Six classes are set. You choose two in statistics, one in operations research and two in business.'") && tool.includes("'ask':'You pick a focus area, then one class each in bioscience, data science and engineering, and four electives.'"), '11. tools/gt_grad.py should write the shorter questions.');
  // 12. On a phone there are no keys, so the line about pressing / is left out there.
  A.ok(src.includes("${CLICK === 'Tap' ? '' : '<li><b>Press /</b> to find a class, then a number to move it.</li>'}"), '12. The keys line should not show on a phone.');
  // 19. The reason with nothing in it is hidden on screen and never blanked in the plan: Optimize still saves it, and the plan is how the site knows Optimize picked the class.
  A.ok(read('app/optimize.js').includes(": PLAIN;") && read('app/optimize.js').includes("if (shown(p.sug[c.id])) why.push(p.sug[c.id]);"), '19. Optimize should still save the plain reason and leave it out of What to take next.'); }
// ---------- Things that come off cards: 3, 7, 13, 14, 16, 21, 26, 28 and 30
// The same way as the words above: what is gone, and what has to be there. Notes in the code are left out of the search, since a note may name what was taken away.
{ const code = f => read(f).split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n'), src = ['app/ui.js', 'app/guide.js', 'app/data.js', 'app/index.html', 'app/style.css'].map(code).join('\n');
  const OFF = {
    3: [["fold('later', 'Not yet'"], ['const own = ready.filter(c => !sug.some(x => x.id === c.id))']],
    7: [[], ["const listT = () => m.terms.find(t => Plan.termName(p, t) === LTN)", "&& timesFit(c) ? fold('times', timesLabel(l), timesBody(c.code, l))"]],
    13: [['Further back', 'Further down the road', 'farList', '.far{'], ['classes in all.</p>']],
    14: [['Everyone in BME takes these', "'Average GPA ' + Plan.gpa(c.code).toFixed(2)", 'No grade data.', "head('Classes', 'What each one is and when it runs.')", 'browseReq', 'browseTop'], []],
    16: [['Already at Tech? Upload your transcript and your past semesters fill in.', 'from your first on the left to your last on the right', ' any class to see what it needs and what it opens up.', 'const TOUR', '>Got it<', '>Skip<', 'Click a class to trace it. Drag it to another panel to move it.'],
         ["CLICK + ' a class to see what it needs. Drag it to move it.'", '<p id="hint">Click a class to see what it needs. Drag it to move it.</p>']],
    // Changed on purpose on December 25, 2026: the four sentences of Why here that item 21 kept are gone too, with the part itself. The owner: "nothing is necessary".
    21: [['Nothing else has to move.', 'Earlier is too early. It needs', 'The semesters before that are behind you.', 'No other class that semester is in the hardest tier.', 'No other class that semester takes a lot of time outside class.', 'Any later and classes still on your list would be waiting on it.', 'Any earlier and it still needs', 'Any later and you finish late.', 'would be waiting on it.</p>', 'four year plan has it in', "fold('why'", 'function whyHere('], []],
    26: [['"note": "HIST 2111, HIST 2112, POL 1101, PUBP 3000 or INTA 1200"', 'CHEM 2311/2312 path if pre-health', 'Take one: CS 1301 or CS 1371', 'Chart lists BMED 4602', 'Room to go beyond BME.', 'of your choice. You need three.'],
         ['"note": "Take only one."', "depth: 'An upper level engineering class. You need three.'", "breadth: 'Most people use these five for a minor or pre-med.'"]],
    28: [['data-act="check2"', 'Check my plan', 'Add a minor or pre-med', 'aria-label="Previous semester">\\u2039'], ['<button data-act="prev" aria-label="Previous semester">Previous</button><button data-act="next" aria-label="Next semester">Next</button><button data-act="close">Close</button>']],
    30: [['It stays here as part of your history.'], ['<p class="s">It does not count for hours or prereqs.</p>', 'const passed = !!(again && again.done)']],
  };
  for (const [n, [gone, now]] of Object.entries(OFF)) { for (const w of gone) A.ok(!src.includes(w), `${n}. This should be gone from the site: ${w}`); for (const w of now) A.ok(src.includes(w), `${n}. The site should have, letter for letter: ${w}`); }
  // 16. The dark bar the bubbles were drawn in went with them. The welcome card is built on the rest of #tour and was compared before and after, pixel for pixel.
  for (const w of ['#tour:not(.hello)', '#tour p{flex:1}', '#tour button{flex:none', '#tour button:first-of-type']) A.ok(!read('app/style.css').includes(w), `16. style.css still has a rule only the bubbles used: ${w}`);
  // 7. One rule, asked in one place: the card of a class in the plan. The page of a class looked at before adding it and What to take next do not ask it.
  A.strictEqual(code('app/ui.js').split('timesFit(').length - 1, 1, '7. timesFit should be asked once, on the class card.');
  // 14. Required shows every one of its rows. The line under the title is gone from the card, and the one in the More menu stays.
  A.ok(src.includes("L = L.slice(0, k === 'req' ? n : ui.bmore || 30);"), '14. Required should show all of its classes with no Show more button.');
  A.ok(read('app/index.html').includes('What each one is and when it runs'), '14. The More menu should keep its line about Classes.');
  // 21. The sentence is gone from the card, and the Build rows still say how long a class can wait.
  { const G = require('../app/guide.js'), p = P.clean(P.fresh());
    A.strictEqual(G.waitText(G.wait(P, p, 'APPH 1040')), '', '21. A class that can wait with nothing else changing should get no sentence.');
    A.ok(/It can wait until semester \d\.$/.test(G.why(G.reason(P, p, 'CHEM 1211K'), 1)), '21. The Build rows should still say how long a class can wait.'); }
  // 30. Both facts are still written, for a try that has not been passed.
  for (const w of ["'Another college cannot count')} for a class you took here, unless you got a W.`", "`A required class with an F ${outLink(RULE5, 'has to be taken again')}.`", "`A W ${outLink(RULE5, 'is not counted in your GPA')}.`"]) A.ok(src.includes(w), `30. The site should still be able to say: ${w}`); }
// ---------- The way in and Set up: 5, 6, 10 and 20
{ const code = f => read(f).split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n'), src = ['app/ui.js', 'app/credit.js', 'app/index.html'].map(code).join('\n'), css = read('app/style.css'), C = require('../app/credit.js');
  const WAY = {
    5: [['Start a new schedule', '>Browse classes<', 'Add an internship or co-op', 'Plan a Georgia Tech masters', 'Or set it yourself', 'How fast do you want to go?', 'id="max"', 'ui.max', 'Semesters you already finished stay as they are.', 'Start from the official plan', 'Your plan already matches that.', 'Built. You finish in', 'Copy as text works everywhere'],
        ["'The file could not be saved here. Print still works.'", 'Plan.fill(p, ui.minor, 17)', '<small>Done after</small><select id="end">', '<h3>Where are you now?</h3>', '<button class="pri" data-act="upload" style="width:100%">Upload transcript</button><button data-act="paste" class="lnk">Paste the text instead</button>', "credAct = () => fromScratch() && (hasCred() || cur().at) ? 'credits' : 'fresh'"]],
    6: [['How do you want to start?', 'I am starting as a freshman', 'I already go to Georgia Tech', 'Give me a blank schedule', 'No credit and nothing filled in.', 'Build one for me', 'Answer a few questions and get a full four year plan to change.', 'First fall at Tech<select id="bsy"', 'blankall', 'My blank plan', 'data-act="begin"', ' begin: '],
        ['<button class="pri" data-tour="9" data-act="fresh"><b>I am new to Tech</b>', "' You can start with no credit.'", "'Nothing added yet.'"]],
    10: [['Upload my score report', 'Paste my scores', 'Only the exams and scores are kept.', 'Paste your AP scores', 'College Board', 'AP scores text', 'apfile', 'appaste', 'apback', 'apread', 'gotScores', 'I could not find any AP scores', 'I could not read the score for', 'Check that the scores are right.', 'function read(', 'fr.want'], []],
    20: [['Anything you add here goes in the first panel', 'then pick your score', 'Check anything you have credit for', 'That is fine too.', 'Classes your AP scores cover are not listed here.', 'The catalog gives CHEM 1310 for a 5.', 'Open your unofficial transcript, select everything'],
         ['<p class="s">Tap the ones you took. If scores are not out yet, put what you expect and change it later.</p>', '<p class="s">From dual enrollment, IB or another college.</p>', "{5: 'This plan treats it as CHEM 1211K, so confirm that with your advisor.'}", '<p>Copy everything on your unofficial transcript and paste it here.</p>']],
  };
  for (const [n, [gone, now]] of Object.entries(WAY)) { for (const w of gone) A.ok(!src.includes(w), `${n}. This should be gone from the site: ${w}`); for (const w of now) A.ok(src.includes(w), `${n}. The site should have, letter for letter: ${w}`); }
  // 5. A masters Set up keeps its own two buttons, and the code behind them stays. Plan.build stays too: Optimize, transcripts, minors and co-ops use it.
  A.ok(src.includes('<button data-act="reset">Start over</button><button data-act="copy">Copy as text</button>') && src.includes('  reset: () => {') && src.includes('  copy: async e => {'), '5. The masters Set up should keep "Start over" and "Copy as text".');
  A.ok(typeof P.build === 'function' && read('app/optimize.js').includes('P.build(') && read('app/transcript.js').includes('P.build('), '5. Plan.build should still be there and still be used.');
  A.strictEqual(src.split('${hoursLine()}').length - 1, 1, '5. The hours line should be beside one slider, in the Optimize questions.');
  // 6. The credit box is held against a double click the way the big choices are: an unseen cover for half a second, and the click count until the first plain click.
  A.ok(css.includes('#modal:not(.ready) .sheet.guard::before{content:"";position:absolute;inset:0;z-index:2}'), '6. The credit box should be covered for half a second after it opens.');
  A.ok(src.includes("s.classList.add('guard'); if (again) { clearTimeout(mready); $('modal').classList.add('ready'); } else frNew = true;"), '6. The cover should come straight off when the credit box is drawn again after a press, and go on when it opens.');
  A.ok(src.includes("if (e.detail > 1 && t && (t.closest('.pick3 button') || box)) { e.stopPropagation(); e.preventDefault(); }"), '6. The second click of a double click should not act on a credit box that just opened.');
  for (const w of ['<h2 tabindex="-1">Which masters?</h2>', '<h2 tabindex="-1">Your past semesters are in</h2>']) A.ok(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[^`]*<div class="pick3">').test(src), `6. This box should still have its big choices held against a double click: ${w}`);
  // 10. The exams themselves are all still there, with what each score gives. Only the pattern a score report was matched with is gone.
  A.strictEqual(C.AP.length, 38, '10. credit.js should still list 38 exams.');
  A.ok(C.AP.every(a => a.key && a.name && a.gives && a.notes && !('re' in a)) && !C.read, '10. An exam should carry its name, what it gives and its notes, and no pattern for a score report.');
  A.deepStrictEqual([C.gives('calcbc', 5), C.gives('chem', 4), C.gives('chem', 5), C.gives('physm', 4), C.gives('stats', 5)], [['MATH 1551', 'MATH 1552'], ['CHEM 1211K'], ['CHEM 1310'], [], []], '10. What a score gives should not have changed.'); }
// ---------- The Rules window: 8
{ const code = f => read(f).split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n'), src = code('app/ui.js');
  const gone = ['function rulesModal', 'Change these rules for me', 'data-act="rules"', '<h2 tabindex="-1">Rules for ', 'Rules change over the years and some people get an override.', 'What has to come before it', 'The chart has nothing that comes before this one.', 'Has to come first', 'First or same semester', 'Same semester is fine', 'The other way around', '>Not needed<', 'Added by you', 'has to come first</small>', 'Something else that has to come first', 'Course code, like BMED 3100', 'aria-label="Rule for ', 'data-rule=', 'id="radd"', 'That would make two classes wait on each other', 'is not in your plan, so add it first.', 'let rc = '];
  const now = ['<button class="allow" data-act="allow">Allow it for me</button>', "const needsFirst = c => !c || c.done || c.t <= 0 ? [] : broken(m.cs, c.id).filter(k => k.endsWith('>' + c.code));", "allow: () => { const K = needsFirst(m.by[ui.sel]); if (!K.length) return; change(() => { for (const k of K) p.rules[k] = 'off'; }); toast(`Done. Your plan no longer needs ${K.map(ruleText).join(' or ')}.`, [['Undo', undo], ['Ok', () => toast(), 1]], 8000); }",
    '<h3>Rules you changed</h3>', '<button data-unrule="${esc(k)}">Put it back</button>', '<p class="s">Make sure OSCAR or your advisor agrees before you register.</p>', "const HOW = {off: 'is not needed before', with: 'can be in the same semester as', flip: 'comes after', before: 'is needed before'};"];
  for (const w of gone) A.ok(!src.includes(w), `8. This should be gone from the site: ${w}`); for (const w of now) A.ok(src.includes(w), `8. The site should have, letter for letter: ${w}`);
  // The button says what the message's button of the same name says, so the two cannot drift apart.
  A.strictEqual(src.split('toast(`Done. Your plan no longer needs ${K.map(ruleText).join(\' or \')}.`').length - 1, 3, '8. "Allow it for me" should say the same thing in the two messages and on the class card.');
  // An old plan with a changed rule of every kind. A browser saved it under the first public version, through the Rules window that is gone.
  // The site can only turn a rule off now, and it still has to read the other three kinds out of a plan like this one.
  const raw = JSON.parse(read('tests/old-plans/browser/28-changed-rules.json')).plans[0].p, RULES = { 'MATH 2552>BMED 3310': 'off', 'PHYS 2211>PHYS 2212': 'with', 'CHEM 1315>BMED 3600': 'flip', 'ENGL 1102>BMED 2400': 'before' };
  const p = P.clean(JSON.parse(JSON.stringify(raw))), by = Object.fromEntries(P.every(p).map(c => [c.id, c]));
  A.deepStrictEqual(p.rules, RULES, '8. Opening the old plan should keep all four changed rules as they were.');
  A.deepStrictEqual(P.clean(JSON.parse(JSON.stringify(p))).rules, RULES, '8. Saving it and opening it again should keep them too.');
  A.deepStrictEqual(P.issues(P.courses(p)), {}, '8. With its four rules the old plan has nothing out of order.');
  A.deepStrictEqual(Object.keys(P.issues(P.courses(P.clean({ ...JSON.parse(JSON.stringify(raw)), rules: {} })))).sort(), ['BMED 3310', 'BMED 3600', 'PHYS 2212'], '8. Without them three classes would be out of order, which is how this test knows the rules are being read.');
  A.ok(!by['BMED 3310'].before.includes('MATH 2552'), '8. off: BMED 3310 should not need MATH 2552.');
  A.ok(by['PHYS 2212'].with.includes('PHYS 2211') && !by['PHYS 2212'].before.includes('PHYS 2211'), '8. with: PHYS 2212 should take PHYS 2211 in the same semester.');
  A.ok(by['CHEM 1315'].before.includes('BMED 3600') && !by['BMED 3600'].before.includes('CHEM 1315'), '8. flip: CHEM 1315 should come after BMED 3600.');
  A.ok(by['BMED 2400'].before.includes('ENGL 1102'), '8. before: BMED 2400 should need ENGL 1102.'); }
// ---------- GPA: 1
{ const code = f => read(f).split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n'), src = code('app/ui.js'), G = require('../app/gpa.js');
  const gone = ['Try out later semesters', 'and it fills in every past semester', 'Use this if you do not want to enter every past class.', 'AP and transfer credit do not count.', 'Grades are saved with your plan and only you can see them.'];
  const now = ['<h3>Later semesters</h3>', 'later = c.terms.filter(t => t.t > p.now && t.L.some(r => r.parts))', '<p>Upload your transcript, or tap the grades yourself.</p>', '<p class="s">Both numbers are at the bottom of your transcript.</p>', '<p class="s">Leave pass/fail and withdrawn classes blank. If you repeated a class with grade substitution, clear the old grade. Only you can see your grades.</p>',
    "const gpaOn = () => Object.keys(p.grades).length > 0 || !!p.base || m.cs.some(c => c.done && c.t > 0 && !c.gone);", "$('gpa').hidden = !gpaOn() && ui.side !== 'gpa';",
    "head('GPA', 'Only letter grades at Georgia Tech count.')", '<h3>What do I need?</h3>', '<summary>Type in my GPA instead</summary>', '<h3>Past semesters</h3>', 'Add grades from my transcript</button>'];
  for (const w of gone) A.ok(!src.includes(w), `1. This should be gone from the site: ${w}`); for (const w of now) A.ok(src.includes(w), `1. The site should have, letter for letter: ${w}`);
  // The rows of More are told to show with !important, so a row that is left out has to be hidden with a rule of its own.
  A.ok(read('app/style.css').includes('#more button[hidden]{display:none!important}'), '1. style.css should hide a row of More that is marked hidden.');
  // An old plan with grades guessed for two later semesters. A browser saved it under the first public version, where the card offered every later semester.
  const raw = JSON.parse(read('tests/old-plans/browser/29-later-grades.json')).plans[0].p, p = P.clean(JSON.parse(JSON.stringify(raw))), c = G.calc(P, p);
  A.deepStrictEqual(p.grades, raw.grades, '1. Opening the old plan should keep every grade, the later ones too.');
  A.deepStrictEqual([c.done, c.doneH, c.all, c.allH], [3.05, 17, 3.26, 26], '1. The finished semesters and the guessed grades should add up as they did.');
  A.deepStrictEqual(c.terms.filter(t => t.t > p.now && t.L.some(r => r.parts)).map(t => [t.t, t.L.filter(r => r.parts).map(r => r.code)]), [[5, ['BMED 3100']], [8, ['BMED 4602/4723']]], '1. The two later semesters with a grade should be the ones the card lists.'); }
// ---------- Search: 29
{ const code = f => read(f).split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n'), src = code('app/ui.js'), O = require('../app/optimize.js');
  const gone = ['is not in your plan yet', "'Add it'", 'addKnown', 'kindFor', '|| 3} hrs.', 'l.h || 3'];
  // Changed on purpose on December 29, 2026, with the unlock of hours on the board's page: the record of the degree is asked first, so a class the
  // board has corrected shows the same hours on its own page as on its tile. The rest of the line is as the cut left it, and nothing guesses 3.
  const now = ["if (c && c.out) { toast(); go({side: 'offer', open: c.code, sel: null}); }", 'hrs: r.hrs || k[1] || l.h || d.hrs || n[1] || 0}; };', 'title: f.title, hrs: f.hrs, off:', 'const c = ui.open, h = facts(c).hrs;',
    "f.hrs && f.hrs + (f.hrs === 1 ? ' hr.' : ' hrs.')", "</div>` : !f.hrs ? '' : `<div class=\"row\">", "fold('addx', 'Add a class that is not listed',", 'id="xn"', 'id="xh"', 'id="xk"'];
  for (const w of gone) A.ok(!src.includes(w), `29. This should be gone from the site: ${w}`); for (const w of now) A.ok(src.includes(w), `29. The site should have, letter for letter: ${w}`);
  // The class page, the Add button on it and the class it makes all read one place for the hours, so they cannot say different things.
  A.strictEqual(src.split('facts(').length - 1, 3, '29. The name and hours of a class should be read in three places: the page, its Add button, and the class the page adds.');
  // Every class the search can find has its hours on one of the four lists the site reads, so no page it opens goes without them. One has no name on any list.
  const known = [...new Set([...Object.keys(P.LIST.c), ...Object.keys(P.MIN.courses), ...Object.keys(P.DEPTH), ...Object.keys(P.NAMES)])].filter(c => !/\dX|XX/.test(c));
  const hrs = c => (P.MIN.courses[c] || [])[1] || (P.LIST.c[c] || {}).h || (P.DEPTH[c] || {}).hrs || (P.NAMES[c] || [])[1] || 0, name = c => O.titleOf(c) || P.nameOf(c);
  A.ok(known.length > 600, '29. The search should know several hundred classes.');
  A.deepStrictEqual(known.filter(c => !hrs(c)), [], '29. Every class the search can find should have its hours on one of the lists.');
  A.deepStrictEqual(known.filter(c => !name(c)), ['BMED 4752'], '29. One class has no name on any list. If that changes, change the browser test that reads its page.');
  // The four that are only in the catalog's table of AP credit. Their pages had no name and said 3 hours.
  for (const [c, t] of [['CHEM 1310', 'General chemistry'], ['MATH 1113', 'Precalculus'], ['PHYS 1111K', 'Introductory Physics I'], ['EAS 1600', 'Intro to Environmental Science']]) {
    A.ok(!P.LIST.c[c] && !P.MIN.courses[c] && !P.DEPTH[c], `29. ${c} should be only in the AP table. If a list has it now, its page reads that list first.`);
    A.deepStrictEqual([name(c), hrs(c)], [t, 4], `29. ${c} should be ${t}, 4 hours.`); }
  A.deepStrictEqual([name('AE 1601'), hrs('AE 1601')], ['', 0], '29. A class on none of the lists has no name and no hours here. Nothing guesses them.'); }
// ---------- Messages: 32
{ const code = f => read(f).split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n'), src = code('app/ui.js');
  // The line a screen reader reads sits beside the message box. The eye does not see it: it wears the class the site already had for that.
  A.ok(read('app/index.html').includes('<div id="toast" role="status" hidden></div><p id="said" class="sr" role="status"></p>'), '32. index.html should have the line that is read out, #said, beside the message box.');
  A.ok(read('app/style.css').includes('.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}'), '32. The class that hides a line from the eye and not from a screen reader should be as it was.');
  // The messages that only say what was just done go through say(), and none of them through the message box.
  const gone = ["toast('Moved.'", "toast('Fixed.'", "toast('Done.'", "'Changed for this plan.', n ?", ": 'Locked.', n ?", 'late ? 9000 : 3000', "${s ? '' : ', on top of your degree hours'}"];
  const now = ["function say(msg) { toast(); st = setTimeout(() => { $('said').textContent = msg; }, 60); }", "clearTimeout(tt); clearTimeout(st); $('said').textContent = '';",
    "say('Moved.')", "say('Done.')", "else say('Changed for this plan.')", "else say('Locked.')", 'else say(`${c.code} is in ${inWord(t)}.`)', 'if (s) say(`${code} is in ${inWord(t)}.`)', "warn(was, d.use + ' is in.', true)",
    "+ more, !more)", 'if (did && all === msg) say(msg)', 'return did && !n ? say(msg) : toast(n ? null : msg, [], 2600)'];
  // What still shows, letter for letter: a message with more to say, a warning, an offer, and one where the site picked the spot.
  const kept = ['toast(`Moved. This plan ends in', 'toast(`Fixed. This plan ends in', "toast('Changed. Something in your plan is out of order under the new rule.'", "toast(`Locked. ${n} ${n === 1 ? 'class is' : 'classes are'} back where",
    "toast('Removed.'", 'toast(`You can move ${c.code} now.`', ', on top of your degree hours.`, [[\'Undo\', undo]], 4000)', 'if (late) toast(`${c.code} is in ${inWord(t)}.${late}`', "Drag it to move it.`)", "warn(b, `${code} is in semester ${p.sem[r.id]}${full ? ', on top of your degree hours' : ''}.`)",
    "toast('Unlocked. Any class can go anywhere now.'", 'toast(`Done. Your plan no longer needs'];
  for (const w of gone) A.ok(!src.includes(w), `32. This should be gone from the site: ${w}`);
  for (const w of now.concat(kept)) A.ok(src.includes(w), `32. The site should have, letter for letter: ${w}`);
  A.strictEqual(src.split("say('Fixed.')").length - 1, 2, '32. "Fixed." should be read out from both fixes: the one in the warning and the one on the hours card.');
  // say() is written once and used in ten places. A new use means a new message has gone quiet, which is the owner's call.
  A.strictEqual((src.match(/(?<![.\w])say\(/g) || []).length, 11, '32. say() should be written once and used in ten places. If a message was made quiet on purpose, change this number and tell the owner.'); }
console.log('ok');
