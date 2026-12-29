# A kept copy of the records

`data.js`, `notes.js` and `ratings.js` here are `app/data.js`, `app/notes.js` and `app/ratings.js` as they were on the day in `when.txt`.

The tests of how the planner works read these and not today's files, so a class the board really changed cannot fail a test of the program. `tests/kept.js` says why, which tests read today's records all the same, and how to renew the copy.

Do not change these by hand, and do not renew them to make a test pass.
