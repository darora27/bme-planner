# BME planner

Plan four years of biomedical engineering at Georgia Tech in 3D.

    npm start            # then open http://localhost:8000
    npm test             # every degree rule and the catalog check, about 30 seconds
    npm run test:paths   # the main things a student does, clicked through in a real browser, about 10 minutes
    npm run test:all     # both

There is no build step, and `npm start` and `npm test` need nothing installed. The planner asks no other website for anything. The 3D library, the font and the PDF reader are files in `app/vendor`.

The browser tests need a one time setup: `npm install`, then `npx playwright install chromium`. They live in `tests/paths`, one file per thing a student does, and GitHub runs them on every push. To watch one happen, run `npx playwright test freshman --headed`.

`tests/browser` holds older Python scripts that print measurements and save screenshots of the 3D drawing, such as `python3 tests/browser/clear.py`. They are for looking, not for pass or fail, and need `pip install playwright && playwright install chromium`.

## Putting it online

A push to `main` on GitHub runs the tests, and Cloudflare publishes the `app/` folder when the rule tests pass. There is no server and no database, since each student's plans stay in their own browser. The setup, the day to day steps and how to take a change back are in `docs/DEPLOY.md`.

| File | What it holds |
|---|---|
| `app/data.js` | BME classes, hours, prerequisites. **The catalog lives here.** |
| `app/minors.js`, `app/masters.js` | Minors and masters programs |
| `app/listings.js`, `app/times.js` | Which terms each class runs and real section times. Made by `tools/gt.py` |
| `app/plan.js` | The rules: what can go where, what is missing, tiers |
| `app/optimize.js` | Fills in the rest of a plan |
| `app/guide.js` | How heavy a semester is, and what to take next |
| `app/transcript.js`, `app/credit.js`, `app/gpa.js` | Transcript reading, AP credit, GPA |
| `app/week.js` | Finds class times that do not overlap |
| `app/scene.js` | The 3D drawing |
| `app/ui.js` | Everything else on screen, saving, undo |
| `app/vendor/` | three.js, pdf.js and the Archivo font, exact copies of published files. Never edited by hand. See the README inside |
| `app/_headers` | Rules Cloudflare sends with every file so the browser blocks the page from contacting other sites |
| `tests/test-*.js` | The rule tests that `npm test` runs |
| `tests/catalog.lock.json` | A recorded copy of every hour and prerequisite. `npm test` fails if `app/data.js` stops matching it |
| `tests/vendor.lock.json` | A fingerprint of each file in `app/vendor`. `npm test` fails if one changes |
| `tests/paths/` | The browser tests. `app.js` there is the shared setup |

- `docs/DEPLOY.md` how it gets online, who owns what, and how to take a change back
- `docs/HANDOFF.md` what to build next and how
- `docs/UPDATING.md` what to change each semester and each year
- `docs/LEARN.md` how apps like this work, for the people running it
- `docs/HISTORY.md` decisions and what was tried

MIT license, see `LICENSE`. This is a student project. It is not an official degree audit, and DegreeWorks and an advisor have the last word.
