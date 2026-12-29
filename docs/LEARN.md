# From vibe coded to sturdy

You asked how the back end works and how to make this something that bends and never breaks. Here is the whole idea using your own app.

## The pieces
**Front end.** Everything that runs on the student's computer: the panels, the rules, the GPA math. Your app is almost all front end.

**Back end.** A computer somewhere else that many people share. You need one only when people have to share something or find it on another device.

**Hosting.** A company keeps your files and hands a copy to anyone who opens the link. After that, their computer does the work. This is why your app already runs on each person's own graphics card. A thousand students means a thousand copies of a file about the size of one photo, not a thousand times more work for you.

**Database.** A very organized, shared notebook. Today yours is inside the browser (`localStorage`), so a plan stays on one device.

**API.** The short list of things the front end may ask the back end for, like "save this plan" or "give me plan 8f3k". Each request gets checked, because anyone can send one.

## Why software breaks, and the fix for each
| What goes wrong | What sturdy apps do | In your app |
|---|---|---|
| A change breaks something else | **Tests**, small programs that check the rules | 34 sets, run with `npm test`, and 361 browser tests, run with `npm run test:paths` |
| Nobody remembers what changed | **Git**, which keeps every version and who changed what | Next step, the commands are in `docs/DEPLOY.md` |
| A broken version reaches people | **CI**, where tests run by themselves and block bad changes | File is ready, starts when it is on GitHub. Cloudflare also refuses to publish when a rule test fails |
| Someone else's server changes or goes down | **Vendoring**, keeping your own copy of the files you depend on | Done. three.js, pdf.js and the font are in `app/vendor` |
| Code on the page misbehaves | **A content security policy**, rules the browser itself enforces | Done, in `app/_headers`. The page cannot contact any other site |
| Bad data sneaks in | **Validation**, where data is checked before it is trusted | `Plan.clean()` does it for saved plans. `npm run data` checks a record before it writes anything, and `tests/test-catalog.js` holds the catalog against a recorded copy |
| The server goes down | **Degrade gracefully**, so the main thing still works | The planner never needs a server |
| It breaks and you never hear | **Monitoring**, where errors get reported to you | Missing |
| The only person who knows it graduates | **Docs and shared ownership** | These files, then a second owner |

"Bend but never break" has a name, graceful degradation. Ask it about every feature: when this fails, what does the student still have? If a laptop drops its graphics, yours now rebuilds the picture by itself. If there is no 3D at all, the plan is still there.

## What scaling means here
Three kinds, and only the last is hard for you.
1. **More people.** Easy, because the files are copied and not computed.
2. **More data.** Easy. All your classes fit in less than a megabyte.
3. **More years and more hands.** The real one. Catalogs change every year and you graduate in 2027. That is why the handoff spends so much effort on data files and checks.

## Learn it in this order
Do each one on this project. About two hours a week gets you through in a couple of months.
1. **Git and GitHub.** Put the project up. Change one word, commit, push, undo it. *You get it when* you can explain a pull request.
2. **Break a test on purpose.** Open `data/2026/bme.json`, change a prerequisite, run `npm run data` and then `npm test`, read the complaint, put it back and run `npm run data` again.
3. **Browser dev tools.** Press F12 in your app. Find your saved plan under Application, then Local Storage. Watch Network while the page loads.
4. **Read one small file closely.** `app/gpa.js` is short. Ask Claude to walk you through it line by line until you could change the rounding yourself.
5. **Put it online.** Follow `docs/DEPLOY.md`. *You get it when* you can say what happens between `git push` and a student seeing the change.
6. **Build one tiny back end.** The workload survey is perfect: one form, one table, one page of results. It teaches API, database and validation in one go, and the board can use it.
7. **Read pull requests.** When someone else changes the app, you are the one who says yes. That is the job of an owner.

## Working with Claude so the code stays yours
- One change at a time. Ask for the plan first, then the change.
- Ask "how would this fail?" before "does it work?"
- Never accept a change you could not describe to a friend in one sentence.
- Ask for a test with every fix, so the same bug cannot come back.
- Commit every time it works, so there is always a good version to return to.

## Privacy, because it is students
- Transcripts and grades stay on the student's device. The app already does that. Keep it.
- If the board or the department runs this officially, ask Georgia Tech's OIT and the registrar what rules apply before storing anything about a student on a server.
- Say clearly on the page that it is student made, is not an official degree audit, and that DegreeWorks and an advisor have the last word.
