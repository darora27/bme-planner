# Keeping it right

The most likely way this app fails is not a crash. It is a prerequisite that changed while nobody was looking. One person should own this page.

## Every semester, when the new schedule posts (about 30 minutes)
1. Download the new term file from GT Scheduler's public data (github.com/gt-scheduler/crawler-v2, `gh-pages` branch, one JSON per term) into `tools/gt/`.
2. From the main folder, link it as the script expects (`ln -s tools/gt gt; cp tools/*.txt .`) and run `python3 tools/gt.py`, then `python3 tools/gt_grad.py`. They rewrite `listings.js`, `times.js` and `masters.js`. `gt.py` also wants the 2014 to 2017 grade file from the `gatech` grade data set in `tools/gt/gr/`.
3. Run `npm test`, open the app, spot check three classes against OSCAR.

## Every August, when the new catalog comes out (about 2 hours)
1. Open the BME catalog page, the department's Four Year Plan and its Prerequisite Chart.
2. Compare every row with `app/data.js`. Keep the old year. Students can graduate under any catalog year they were enrolled for, so add a year, do not overwrite one. (Catalog years are step 3 in HANDOFF.md. Until that exists, save a copy of `data.js` named with its year.)
3. Read the minors students really use: AI and ML, Technology and Management, HMED, MSE, CS, pre-med.
4. Run `npm test`. It will fail and list every hour and prerequisite that no longer matches the recorded copy. That list is the whole change in plain words, so read it against the official pages.
5. When the list is right, run `node tests/test-catalog.js --accept` to record the new copy, and commit `app/data.js` and `tests/catalog.lock.json` together.
6. Ask an academic advisor to look over the differences. Write the date and their name at the top of the file.

## Average GPAs (once a year)
Course Critique has one page per class, such as `critique.gatech.edu/course?courseID=MGT%203000`. The numbers sit in `CC` in `app/plan.js`, read December 19, 2026. Classes missing there fall back to 2014 to 2017 and say "older".

## How heavy a semester is
`app/guide.js`. The notes on each class come from the board's 2018-19 and 2022-23 course guides. Replace them with survey answers as soon as there are some (HANDOFF.md, step 6). If you change the scale, `tests/test-guide.js` holds it against the official plans.
