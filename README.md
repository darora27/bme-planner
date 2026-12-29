# BME planner

Plan four years of biomedical engineering at Georgia Tech in 3D.

    npm start            # then open http://localhost:8000
    npm test             # every degree rule and the catalog check, about 30 seconds
    npm run test:paths   # the main things a student does, clicked through in a real browser, about 10 minutes
    npm run test:all     # both
    npm run board        # the board's page, on this computer only. Then open http://localhost:8001

There is no build step, and `npm start` and `npm test` need nothing installed. The classes, the minors and the notes about a class are plain records in `data/2026/`. After changing one, `npm run data` writes the files the page loads from them. Someone who does not code can use `npm run board`: it opens a page on this computer where a class, a note or a rating is changed in a form, said back in plain words, checked, and saved into this folder. It puts nothing online. The planner asks no other website for anything. The 3D library, the font and the PDF reader are files in `app/vendor`.

The browser tests need a one time setup: `npm install`, then `npx playwright install chromium`. They live in `tests/paths`, one file per thing a student does, and GitHub runs them on every push. To watch one happen, run `npx playwright test freshman --headed`.

`tests/browser` holds older Python scripts that print measurements and save screenshots of the 3D drawing, such as `python3 tests/browser/clear.py`. They are for looking, not for pass or fail, and need `pip install playwright && playwright install chromium`.

## Putting it online

A push to `main` on GitHub runs the tests, and Cloudflare publishes the `app/` folder when the rule tests pass. It is online for testing at https://bme-planner.devanjarora.workers.dev. There is no server and no database, since each student's plans stay in their own browser. The setup, the day to day steps and how to take a change back are in `docs/DEPLOY.md`.

| File | What it holds |
|---|---|
| `data/2026/bme.json` | BME classes, hours, prerequisites. **The catalog lives here.** `data/README.md` says how to change it |
| `data/2026/minors.json` | The minors |
| `data/2026/notes.json` | What a class is like, from the board's course guide, and how much work it takes |
| `app/data.js`, `app/minors.js`, `app/notes.js` | What the page loads for those three. Made by `npm run data` (`tools/data.js`) from the records. Never edited by hand |
| `board/`, `tools/board.js` | The board's page and the small program that runs it. It is not part of the site students get and is never published. `data/README.md` says how to use it |
| `tools/catalog.js` | Says a change to a record back in plain words. The board's page and `tests/test-catalog.js` both use it |
| `app/masters.js` | The masters programs. Made by `tools/gt_grad.py` |
| `app/listings.js`, `app/times.js` | Which terms each class runs and real section times. Made by `tools/gt.py` |
| `app/plan.js` | The rules: what can go where, what is missing, tiers. Its grade tables are made by `tools/cc-read.js` and `tools/recent.js` from Course Critique. `docs/UPDATING.md` has the steps |
| `app/optimize.js` | Fills in the rest of a plan |
| `app/guide.js` | How heavy a semester is, and what to take next |
| `app/ratings.js` | Student ratings of the required classes. Made by `npm run ratings` from `docs/class-ratings.csv`. Never edited by hand |
| `app/transcript.js`, `app/credit.js`, `app/gpa.js` | Transcript reading, AP credit, GPA |
| `app/week.js` | Finds class times that do not overlap |
| `app/scene.js` | The 3D drawing |
| `app/ui.js` | Everything else on screen, saving, undo |
| `app/theme.js` | Applies the student's pick of light or dark before the page is drawn |
| `app/icon.svg`, `app/icon.png`, `app/icon-180.png` | The small picture in the browser tab and on a phone's home screen |
| `app/vendor/` | three.js, pdf.js and the Archivo font, exact copies of published files. Never edited by hand. See the README inside |
| `app/_headers` | Rules Cloudflare sends with every file so the browser blocks the page from contacting other sites |
| `tests/test-*.js` | The rule tests that `npm test` runs |
| `tests/catalog.lock.json` | A recorded copy of every hour and prerequisite. `npm test` fails if `app/data.js` stops matching it |
| `tests/test-data.js` | Fails if `app/data.js`, `app/minors.js` or `app/notes.js` is not what its record says, if a record has a slip in it, or if a minor a saved plan could hold is gone |
| `tests/minors.lock.json` | A recorded list of every minor a saved plan could hold |
| `tests/kept.js`, `tests/kept/` | A copy of the three record files the board's page can change, as they were on a known day. The tests of how the planner works read it and not today's records, so a class that really changed cannot fail them. `tests/test-kept.js` checks who reads which |
| `tests/test-live.js`, `tests/paths/live.spec.js` | The tests that read today's records: the rules the site needs from any catalog, and the page opened on the records of the day |
| `tests/test-board.js`, `tests/paths/board.spec.js` | The board's page: what it lets through, what it refuses, and that it only writes where it should. Each runs on a copy of the project in a folder of its own, made by `tests/board-copy.js`. Neither holds a class name or a rating, so a change saved from the page cannot fail them |
| `tests/vendor.lock.json` | A fingerprint of each file in `app/vendor`. `npm test` fails if one changes |
| `tests/paths/` | The browser tests. `app.js` there is the shared setup |
| `tests/test-old-plans.js`, `tests/old-plans/` | 57 saved plans from the first public version, all made up students. `npm test` fails if one stops opening the way it did |
| `tests/test-audit.js`, `tests/paths/audit.spec.js` | Tests from the outside audit of December 23, 2026, each one guarding a fix. `docs/HANDOFF.md` says where the rest of that work stands |

- `docs/DEPLOY.md` how it gets online, who owns what, and how to take a change back
- `docs/HANDOFF.md` what to build next and how
- `docs/UPDATING.md` what to change each semester and each year
- `docs/FACTS.md` where every fact lives: which are records, which are still typed into the code, and the order they move
- `docs/LEARN.md` how apps like this work, for the people running it
- `docs/HISTORY.md` decisions and what was tried

MIT license, see `LICENSE`. This is a student project. It is not an official degree audit, and DegreeWorks and an advisor have the last word.
