# Where every fact lives

Written December 28, 2026, after every file in `app/`, `tools/` and `tests/` was read for it.

A fact here is anything about Georgia Tech, or a choice the board made, that can change while the way the site works stays the same: a class, its hours, what comes first, a date, a limit, a grade number, a note about a class.

The goal, in the owner's words of December 27, 2026: "it has to be easier to change things if you are not familiar with code". So every fact moves out of the code into a plain record, and a page for the board goes on top of the records. `docs/HANDOFF.md` has the plan and where it stands.

## Already a record

| Fact | Record | The page loads | Written by |
|---|---|---|---|
| Required classes, elective spots, hours, official semester, what comes first | `data/2026/bme.json` | `app/data.js` | `npm run data` |
| Depth electives, humanities list, social science list | `data/2026/bme.json` | `app/data.js` | `npm run data` |
| Minors: the catalog's rules, 13 with their own requirements, 75 by name, their classes | `data/2026/minors.json` | `app/minors.js` | `npm run data` |
| Notes about a class from the board's guide, and how much work it takes outside class | `data/2026/notes.json` | `app/notes.js` | `npm run data` |
| Student ratings of the required classes | `docs/class-ratings.csv` | `app/ratings.js` | `npm run ratings` |

## Read from somewhere by a tool, never typed

| Fact | From | The page loads | How |
|---|---|---|---|
| Which terms a class ran in, its sections and times | GT Scheduler's saved term files | `app/listings.js`, `app/times.js` | `tools/gt.py`, by hand each semester |
| Grade numbers for every class | Course Critique | four lines inside `app/plan.js`: `CC`, `CCREAD`, `CC3`, `CCP` | `tools/cc-read.js`, then `tools/recent.js`, then a paste |
| The three masters programs' class times | the same term files | `app/masters.js` | `tools/gt_grad.py` |

Two things in this group are still typed. The masters programs' own requirements are written inside `tools/gt_grad.py`. And `app/listings.js` holds one class, ECE 4560, and the counts of summers, put in by hand in December 2026 (`docs/UPDATING.md`).

## Still typed into the code

In the order they move to records. Each move is its own saved version with its own tests.

| | Fact | Where it is today |
|---|---|---|
| 1 | Grade numbers | the four lines in `app/plan.js`. A tool should write a file of its own, so there is no paste |
| 2 | The calendar of a term: registration opens and closes, time tickets, waitlists, payment, last day to drop, last day to withdraw, the math limit | `ADD_BY` and `ROUGH` in `app/transcript.js`. `regLine`, `springBlock`, `COREMATH` and the words "Spring 2027" in `app/ui.js`. The years offered under "First fall at Georgia Tech" in the credit box, also `ui.js` |
| 3 | Classes that stand in for each other | `SUB`, `TOOK`, `TOOKNAME`, `SOCIAL` and two special cases in `has` and `same` in `app/plan.js`. `SAME`, `SOFT` and `POLI` in `app/transcript.js`. `TWIN` and `POLI` in `app/optimize.js`. `real` in `app/week.js`. `ALSO` in `tools/recent.js` |
| 4 | AP credit: 38 exams and what each score gives | `AP` and `USUAL` in `app/credit.js`, `NAMES` in `app/plan.js` |
| 5 | Classes that need a C in the class before | `NEEDC` in `app/plan.js` |
| 6 | The numbers behind the rules | see the next table |
| 7 | Sentences that state a Georgia Tech rule, and the 19 links to official pages | `app/ui.js`. The exact words come from the audit's facts sheet |

### The numbers behind the rules

These become settings, one record each, so a change to a number is a change to a record.

| Number | Where it is typed today |
|---|---|
| Most hours in a term: 21, or 16 in a summer. On warning 16 and 14, on probation 14 and 12 | 21 and 16 are `CAP` in `plan.js` and typed again in `ui.js`. The warning and probation numbers are only in a sentence in `ui.js` |
| 39 hours at the 3000 level or above | `UPPER` in `plan.js`, and again in `ui.js` and `optimize.js` |
| Research fills at most 6 of the 9 depth hours | `plan.js`, `transcript.js`, `ui.js` |
| How many elective spots: 3 depth, 5 breadth, 3 social science, 2 humanities, 1 US government or history | `transcript.js` and `ui.js`. The spots themselves are in the record |
| 12 hours is full time | `FULL` in `ui.js`, and typed again in `optimize.js` |
| At most 4 minors on a plan | `plan.js`, `transcript.js`, `ui.js` |
| A co-op is three work terms, at least two in a fall or spring, with classes between | `plan.js` and `WORKINFO` in `ui.js` |
| The five core math classes, and the grade points of a letter | `MATH5` and `PTS` in `app/gpa.js` |
| The board's own choices: red at a 3.2 average or under, green at 3.7 or over. Light is 12 hours or fewer, moderate 13 to 15, heavy 16 or more | `tier` in `plan.js`, `size` in `guide.js`, and both typed again in sentences in `ui.js` |
| What Optimize leans on: the nine interests, which minor goes with which, classes it keeps apart | `LIKES`, `MINOR`, `TOUGH`, `AFTER` in `optimize.js` |
| Who made the planner, when its classes were last checked, and the board's mail for "Report a mistake" | The line `#by` in `app/index.html`, and the same line again as `#by2` at the foot of More. `tests/test-online.js` holds both to the same words |

## The same fact typed in more than one place

A record fixes these, because every place reads the one record.

- CHEM 2311 in place of CHEM 1315: `SUB`, `same` and `has` in `plan.js`, `SAME` in `transcript.js`, and a note in the record.
- BMED 2400 and the two 3770 classes: `TOOK` and `has` in `plan.js`, `SAME` in `transcript.js`, and a note in the record.
- The US government and history classes: `transcript.js`, `optimize.js`, and a sentence in `plan.js`.
- The source of the catalog, "four year plan (November 2026)" and "prerequisite chart (April 2, 2026)": the record, and a sentence in `ui.js`.
- January 15: `transcript.js` and several places in `ui.js`.
- 21 hours, 39 hours, 12 hours, 6 research hours and 4 minors, as in the table above.

## Words that are also switches

Rewording any of these changes what the site does, so they are not free text. Leave them alone until each one has a field of its own.

- The codes of the elective spots, and the two joined codes "CS 1301/1371" and "BMED 4602/4723". Saved plans hold them, and the page tells the kinds of spot apart by how the code starts.
- A minor's `key`, and the name of a minor known by name only. Saved plans hold them.
- `fam`, the group a class is drawn with. `scene.js` has a color for each and `plan.js` a row.
- The letter of each interest (m, d, a, t, n, i, s, b, h). The class lists and saved plans hold the letters. The names can change.
- Sentences the code looks for by their words: "CHEM 2311 takes the place of CHEM 1315." in the pre-med note of the minors record, and three reasons Optimize saves into a plan, "It runs often and fits your plan.", "It counts toward the minor." and "Med schools ask for it."
- "Spring 2027", which `ui.js` compares with the name of a term.

## Tests that hold today's facts

`npm test` is what stands between a wrong record and a student. Some of its tests check a rule, and pass for any catalog that makes sense. Others were written against today's classes, hours and semesters, and failed when one of those really changed.

Since December 28, 2026 the second kind reads a kept copy of the records and not today's (`tests/kept.js`, `tests/kept/`). They are tests of the program: "a plan with an internship in semester 5 still ends in semester 8" is true for the catalog it was written against, and the program is not wrong when the catalog moves. Tried that day with 19 true changes (hours, semesters, work marks, the guide's year, a note written and taken away, a class needed first): before, 17 of them failed between one and seven test files. After, none failed any. The list below is what each test still holds, on the kept copy.

What reads today's records:
- `tests/test-data.js`: a record makes sense, and the files the page loads are what the records say.
- `tests/test-catalog.js`: every changed fact is listed in plain words and has to be accepted.
- `tests/test-live.js`: the rules the site needs from any catalog. The plan a new student opens with and the plan Optimize makes have nothing the site would mark: order, season, the hour limit, the hours at the 3000 level, research. No class or number is typed into it. It asks about a new student with no minor, no internship and no credit.
- `tests/test-old-plans.js`: plans students already saved still open, each class with the hours it had.
- `tests/test-ratings.js`, `tests/test-recent.js`, and the browser test `tests/paths/live.spec.js`.

- `tests/test-catalog.js` holds every hour, official semester, thing that comes first and list entry of the degree against a recorded copy, and says each change in plain words. `--accept` records the new copy. This is the model for the rest.
- For the minors, `tests/test-data.js` holds one thing against a recorded list, `tests/minors.lock.json`: a minor a saved plan could hold is never gone. Nothing lists a change inside a minor yet.
- These hold facts as numbers typed into the test: `test-plan.js` (128 hours, 87 minors, the hours of each ready set), `test-audit.js` (facts from the audit, such as the summers eleven classes ran in), `test-guide.js` (the classes the guide has a page for, and the feel of each official semester), `test-credit.js` and `test-cuts.js` (38 exams), `test-masters.js`, `test-work.js`, `test-left.js`, and `strict-check.js`, which has its own table of when classes run.
- `tests/test-old-plans.js` fails when a class in an old saved plan changes hours or name. That one is right to fail: such a change needs a decision about plans students already have.
- `tests/test-recent.js` fails when a class is added that has not been read off Course Critique.
- `tests/test-data.js` holds none. It picks the first class, minor and note of the records to make its slips in, so a true change cannot fail it. `tests/test-board.js` and `tests/paths/board.spec.js` hold none either: they read what the records hold that day.
- The browser tests of the planner hold facts too, as words on the screen: `audit.spec.js`, `cards.spec.js` and `without-3d.spec.js` look for the name and the bullets of BMED 2110, and others for other classes. Since version 78 their server hands the page the kept copy of the three record files (`playwright.config.js`, `tests/paths/serve.js`), so a true change does not turn them red. `tests/paths/live.spec.js` is the one that opens the page on today's records.

The board's page (`npm run board`) runs every rule test but its own on a copy before it writes anything. Until version 78 that stopped a true change of a semester, of a work mark or of the guide's year, and those boxes were locked. They are open now. Hours are not: the page shows them and has no box (the owner, December 29, 2026, in `CLAUDE.md`). What still stops a change there: a record that does not make sense, a fact with no link, any change of hours, a note credited to a guide the board cannot have, a plan a new student would open with something marked wrong (`tests/test-live.js`), a check that did not finish, and a saved plan that would open differently for a reason the record does not give.

Where a class's hours come from on the page: a class the degree's record names shows the record's hours on its tile, its card and its own page (`facts` in `app/ui.js`). The class lists in `app/listings.js` are a copy of Georgia Tech's schedule and are asked for hours only for a class the record does not name. On December 29, 2026 the two agreed for all 46 named classes of the four programs.

## What stays code

How the picture is drawn, how Optimize scores a plan, how a transcript is read, and what a card looks like. A change there is a change to how the site works, and it goes through someone working with Claude and the tests.
