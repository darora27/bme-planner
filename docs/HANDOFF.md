# Handoff

Written December 19, 2026, for Claude Fable or anyone else who picks this up.

## Where it stands
It works, and the rules are tested. A student can start from nothing, add AP scores, get a suggested set of classes for each semester, see how heavy each one is, upload a transcript, track a GPA, add minors, co-ops and four Georgia Tech masters programs, and drag anything anywhere.

| Measured | Result |
|---|---|
| Download size, compressed | about 175 KB of our own code and data, plus three.js and one font |
| Drawing work | about 200 draw calls and 17,000 triangles, which is small |
| Memory after 200 clicks | flat at about 12 MB, nothing piling up |
| Logic time per click | about 9 ms |
| When the graphics card drops out | recovers by itself |
| Random AP mixes walked to graduation | 60 of 60 end complete and valid |

**Not measured:** real phones, real graphics cards and Safari. Every check so far ran in one headless Chrome with software drawing. Do this first.

## What is weak
1. `ui.js` is about 150 KB of very dense code in one file with shared globals. It works and nobody else can safely edit it. This is the biggest risk to the project outliving its author.
2. Classes are typed into code files. A student updating the catalog should never have to touch code.
3. Only one catalog year exists.
4. Saved plans carry no version number. `Plan.clean()` repairs them, which has been enough so far.
5. If something breaks for a student, nobody finds out.
6. three.js is r128, from 2021.
7. Class workload notes are old and cover mostly BMED classes.

## Order of work
Do these in order. Looks come after structure, because a redesign on top of `ui.js` as it is would have to be done twice.

**1. Safety net.** Put it in a GitHub repository. Tests already run on every push (`.github/workflows/test.yml`). Add about ten Playwright tests of the main paths: new freshman, transcript upload with a made up file, drag a class, undo, reload and find the plan, phone size, dark mode, no WebGL.
*Done when:* breaking a prerequisite on purpose turns the check red.

*Where step 1 stands, December 20, 2026.* Written and passing where Claude ran them, which was Linux with headless Chrome. The browser tests have not run on a Mac yet, and nothing is on GitHub yet.
- `npm run test:paths` ran 22 browser tests in `tests/paths` at the end of step 1 (34 after the round 1 changes below): first visit, a freshman building by hand and one who has it built, transcript as text and as PDF, a file that is not a transcript, drag, a refused drag, undo and redo, keyboard only, reload, an old saved plan, broken saved data, phone, dark mode, no 3D, graphics dropping out, draw calls, and going quiet when nothing moves. Every one also fails if the page asks an outside site for anything or reports an error.
- `npm test` gained `tests/test-catalog.js`. It holds every hour and prerequisite in `app/data.js` against a recorded copy. This was needed. With the old tests, 15 prerequisites were removed one at a time and only 3 were noticed. Now all 72 are, each with a sentence naming the class.
- The recorded copy is what `data.js` says today. It keeps the catalog from changing by accident. It does not prove today's catalog is right, so the August check with an advisor still matters.
- `.github/workflows/test.yml` as it stands runs `npm test` on every push, which now includes the catalog check. The version that also runs the browser tests is `test.yml.new` in the main folder, because Claude is not allowed to write workflow files. Read it, then put it in place with `mv test.yml.new .github/workflows/test.yml`.
- *Left to do:* move that file, make the GitHub repository and push. Then watch the first run. The browser tests have only ever run in one headless Chrome on Linux, and GitHub will use its own copy of Chromium. The exact commands are in `docs/DEPLOY.md`.

**2. Structure.** Format the code. Move to Vite, ES modules and TypeScript, one file at a time, tests green after each. Split `ui.js` by screen: `shell`, `sidebar/`, `dialogs/`, `drag`, `store`. One store holds the plan, and every change goes through one function (today that is `change()`), which is what makes undo and saving reliable. three.js, pdf.js and the font no longer load from other sites. They were copied into `app/vendor` on December 21, 2026, ahead of this step, because the owner wanted it online. What is left here is to bundle them with Vite and to update three.js behind before and after screenshots. Do not change behavior in this step.
*Done when:* no file is over about 400 lines and the app looks identical.

**3. Data.** Move classes, minors and masters to JSON, one folder per catalog year: `data/2026/bme.json`. Every record carries `source` and `checked`. Write a schema and a checker that runs in the tests: no missing prerequisite, no circles, hours add up to the degree total, the official plan passes its own rules. Give saved plans a version number and the catalog year they use.
*Done when:* someone who cannot code can change a class on GitHub and the checks tell them if they got it wrong.

**4. Design pass (this is the one for Fable).** See below.

**5. Put it online.** It is a set of static files, so hosting is simple and the visitor's own computer does all the 3D. Two good homes:
- Cloudflare static assets. Requests for static files are free and unlimited.
- Georgia Tech's own OIT Plesk hosting, open to full time employees on behalf of a unit or a registered student organization, so a staff advisor has to make the request. Best for trust and a gatech.edu address.

Add a service worker so it opens offline and loads instantly the second time, a content security policy, error reports with no personal data (Sentry or similar, transcripts and plans stripped), and a "Something is wrong with this class" link.

*Where step 5 stands, December 21, 2026.* The owner asked to go online before steps 2 to 4, so the part that does not depend on them was done first. Everything is ready in the folder and nothing has been published yet, because making the repository and pressing publish are his.
- Cloudflare was chosen, on a free `workers.dev` address for testing. The permanent address is still open, and it matters: saved plans are tied to the address. `docs/DEPLOY.md` has the setup, the day to day steps, rollback and the handover.
- The page now asks no other site for anything (`app/vendor`), and the content security policy is in `app/_headers`. Both are held by `tests/test-online.js` and `tests/paths/online.spec.js`.
- Publishing is `npm run deploy`, which runs Cloudflare's `cf` tool on the `app/` folder. It has only been run in its practice mode.
- *Still to do from the list above:* the service worker, error reports, the "Something is wrong" link, and the 500 visitor test. Also a tab icon.
- GitHub: he chose his personal account for now and a public repository under the MIT license. Step 7 still says it should move to an organization before he hands it over.
*Done when:* 500 simulated visitors load it at once with no errors, and it opens in airplane mode on a second visit.

**6. The small server.** Only now, and only for what a browser cannot do alone:
- *Share a plan by link*, for advising. Store the plan under a long random id, with grades stripped, and delete it after 90 days.
- *Workload survey* (questions below). Store answers with no name.
- *Same plan on two devices.* Georgia Tech login runs through OIT, so ask them early, it takes time. Until then, "Save to a file" and "Open a file" under Your plans do this with no server (built December 20, 2026). The file carries a version number, and whatever is in it goes through `Plan.clean()` like any saved plan.

A Cloudflare Worker with a D1 database is enough. Check every input against a schema, limit how often one visitor can write, keep daily backups, and practice a restore once.
*Done when:* turning the server off leaves the whole planner working except those three features.

**7. Handing it over each year.** Two owners at a time, one junior and one senior. The repository, domain and hosting belong to an organization account, never to one student. One August catalog day a year, following UPDATING.md.

## Design brief for step 4
**Keep:** the stacked panels and how they open, tile shapes and colors by subject, thin straight lines, the Stack and Flat views, the plain wording, the calm.

**Improve:**
- *Building from scratch is the number one problem.* The owner tested it himself on December 20, 2026 and said it is still hard to start from nothing, hard to keep track of every class he still needs, and unclear why a class belongs in one semester over another. What is there now: a suggested set per semester with an Add all button, how heavy each semester is, a pointer back to the first empty semester, and clicking an empty panel opens Build. What is missing, roughly in order:
  *Items 1 to 3 were built December 20, 2026, ahead of step 2 because the owner asked for them first. The thinking lives in `app/guide.js` with tests in `tests/test-left.js`, so step 2 only has to move the drawing code. Items 4 and 5 are still open.*
  1. **Done.** ~~One place that shows everything still needed~~, grouped the way students think (math, sciences, BMED core, electives, general requirements), each with a check when placed. It is a shelf under the semesters while the build card is open (`#need`), and folds into the card on a small window or a phone. Click a class to add it to the semester being built, or drag it onto a panel.
  2. **Done.** ~~A reason on every suggestion that a freshman understands.~~ It names the class that needs it next and the latest semester it can wait, such as "BMED 2110 and 2 more need it first. It can wait until semester 4." When there is no room left it says "Take it now" and that any later means finishing late. `Guide.reason` and `Guide.why`.
  3. **Done.** ~~Why this semester and not later.~~ Every class card has one line on what happens if it waits a semester: nothing else moves, which classes move with it, which semester would get heavy, or that graduation moves. It counts classes that are not placed yet, so it is true in a half built plan. `Guide.wait` and `Guide.waitText`. Placing or moving a class later than the rest of the list allows says so right away.
  4. **A first run that walks the student through it.** Ask for AP credit, then pre-med or a minor, then build semester 1 with them, then hand off. Today it is a dialog and a sidebar full of text.
  5. **The Optimize button needs to explain itself.** After it runs, show the three or four biggest choices it made and why, and let the student undo any one.
- *First minute.* Someone with zero classes should know what to press within five seconds.
- *First minute.* Someone with zero classes should know what to press within five seconds. Today that is a dialog, then a side card full of text.
- *The guide card.* It carries the most important job in the app and reads like a form. How heavy the semester is should be felt at a glance, on the panel itself as well as in the card.
- *Type.* Hours and term names on the panels are too small to read in the Stack view.
- *The header.* Twelve controls. Group them. Planning and looking up are different jobs.
- *Phone.* It works, and it is a shrunken desktop. A list by semester might serve better, with 3D as an extra.
- *Polish.* One easing, one set of spacings, hover and focus states everywhere, quiet empty states.
- *Contrast.* Measured December 20, 2026. The "Find a class" hint in the search box was 3.9 to 1 in dark mode and is fixed. It and 13 other texts are held to 4.5 in both modes by `tests/paths/screens.spec.js`.
- *Picked and built December 20, 2026.* The owner chose from pictures. Header: the lowest profile one, so Build, Optimize and a More menu that holds GPA, Classes, Minors, Work, Set up and How it works. Panel headers: bigger term and hours, hours in bold and orange when heavy, no words like "normal" or "heavy". Welcome: a small card on the first visit with two ways in and "Just look around". The Header, Type and First minute items above are done by these.
- *Class tiles.* The owner asked for the class name on every tile at every size, with no swap when a panel opens. Tiles now have one face, the code with the name under it.
- *Quiet cards, December 20, 2026.* The owner said there was too much to look at, most of all on the class card. Cards now open short and fold the rest: About this class, sections, Take these first, This opens up, Move it, Change it. The words hardest, middle and easiest came off every list, leaving the colored bar. The row of semester buttons is gone on a computer with 3D, and Move it in the class card took over its job. `tests/paths/cards.spec.js` holds all of it. The build card was only lightly touched, so it is the next place to look if he still finds it busy.
- *Lines and summers, December 21, 2026.* Two things he caught while trying it. Moving the camera changed where lines ran, which he ruled out completely, so lines are now laid out from the view's starting angle and never from the live camera. And taking the semester buttons away had left no clear way into an empty summer, so the build card's row of bars has a slot for each summer and the summer being built gets a panel.
- *Asked for on December 21, 2026.* (1) Depth of the opened row: he saw three depths and kept it as it is. (2) Sharper text: built, and it is the only thing kept from that round. (3) Lock and unlock for transcript students: built, see "Lock and unlock" in HISTORY.md. He has not used it yet, so expect notes. (4) Fonts and contrast: a first pass was built and he had all of it taken out the same day. Do not try it again unless he asks, and then show one small change at a time. (5) Flat in one row and zoom limits: built. (6) Hover lines that flashed, zoom that trailed the wheel, and the lock as a padlock: built that evening, see the last section of HISTORY.md. He also said camera movement is "not as smooth as it should be". Nothing in the code explains that on his Mac, so if he says it again, ask him for the line that `#speed` on the end of the address shows. (7) Symbols in the header for Stack, Flat, Build, Optimize and More: built that night, see "Symbols in the header" in HISTORY.md. (8) Later that night he asked for Tiers and the lines menu as symbols too, did not like Σ for Optimize, and wanted a hammer for Build, not a pickaxe. All four are built, see "More symbols" in HISTORY.md. He has not seen these four yet, so expect him to swap one. Other drawings that were made for each are listed there. (9) He did not like the graph for Optimize either and asked for a list to pick from. He picked number 14 of 14, the target, and it is on the button. That one is settled. (10) The arrowhead on a line flickered on hover: fixed, see "Arrowheads" in HISTORY.md. (11) Unlocked now means no holds at all, classes under way included: built, see "No holds when unlocked" in HISTORY.md. (12) On December 22 he asked for no arrowheads while Tiers is off, with lines stopping at the tier bar, and arrowheads only while Tiers is on. And for lines to reach a class where it is once it lifts off its panel. Both built, see "How a line ends" in HISTORY.md. He has not seen 12 yet.
- *Build is a switch.* The owner asked to build at any point, to stay in it while clicking around, and to switch it off to see the plain view. See HISTORY.md.

**Budgets a test now holds:** under 300 draw calls (about 205 at rest, 266 at worst, with All lines on and MATH 1551 picked), no drawing while nothing moves (it goes quiet about 10 seconds after opening), and 4.5 to 1 on the main texts. See `tests/paths/budgets.spec.js`. Full resolution and the way stepped-back classes fade are in `tests/paths/sharp.spec.js`. The speed budgets below still need real devices.

**Budgets that may not get worse:** first useful screen under 2 seconds on a mid range laptop, 60 frames a second while dragging on integrated graphics and 30 on a four year old phone, under 300 draw calls, no drawing at all while nothing moves. Text contrast of 4.5 to 1, every action possible by keyboard, reduced motion respected.

**Show, then build.** Make three still mockups of the guide card and the header first and let the owner pick. He reacts well to pictures and changes his mind quickly, so small rounds beat a big reveal.

## How good is the optimizer
Audited December 20, 2026 against Georgia Tech's official general plan, starting from no credit, Calc BC credit and ten AP exams. Three problems were found and fixed, with tests in `tests/test-optimize.js`:
- It moved BMED 1000, a first semester class, to semester 3 to balance hours. Classes the official plan puts in the first year now cost more to push back.
- It left no room to slip. With Calc BC credit it put BMED 3410 in semester 7 with a class waiting in semester 8, so one failed class meant graduating late. Classes with a long line of later classes now keep a semester to spare.
- It did not know how much time a class takes outside class. Two of those classes in one semester now count against a plan.

Now the no credit plan matches the official semester for every class within one semester, the Calc BC plan keeps a spare semester everywhere, and none of the three plans puts two time heavy classes together.

**Still weak:**
- With lots of AP credit it spreads the rest over eight semesters of 12 or 13 hours rather than suggesting finishing early, a minor or a masters. It should offer those.
- Electives are picked mostly by how often they run when the student gives no interests. It should ask first.
- It knows nothing about real section times when placing classes. `week.js` does, so a future version can avoid semesters where required sections clash.
- Nobody has compared its plans with what real students took. Once the survey runs, check a few plans with an advisor and with students who just graduated.

## Workload survey
Nobody publishes how Georgia Tech class combinations turn out. Course Critique has averages for single classes only. The BME Student Advisory Board can find out better than anyone. Two minutes, no names:
1. Which BMED, math and science classes did you take last semester?
2. For each one, hours a week outside class: 0 to 3, 4 to 6, 7 to 10, over 10.
3. How did the whole semester feel? Light, normal, heavy, too much.
4. Which two classes would you never take together again?
5. Which two went well together?
6. Were you also working, doing research or in a big club role?

With about 15 answers for a class, show its hours. Under that, keep the current note. Show a pair warning only when at least 10 people say the same thing.

## First message to paste into Claude Code with Fable
> Read CLAUDE.md, README.md and docs/HANDOFF.md. Run npm test and open the app. Then do step 1 only, the safety net. Tell me in plain words what you did and what you would do next. Stop before step 2. I am learning as we go, so whenever you use a term I might not know, explain it in one sentence.
