# The records

What the site says about the degree lives here, as plain records. How the site works lives in `app/`. Someone who does not code changes a record. Nobody should have to open the code to change a fact.

| File | What it holds |
|---|---|
| `2026/bme.json` | The degree: every required class and elective spot with its hours, the semester the official plan has it in and what has to come first. Then the depth electives, and the humanities and social science lists |
| `2026/minors.json` | The minors: the rules the catalog has for all of them, the 13 with their own requirements, 75 more by name, and the classes they use |
| `2026/notes.json` | What a class is like, in two to four short bullets from the board's course guide, and how much work it takes outside class |

The folder is named for the year the facts were read for. A new catalog year gets a new folder. The old one stays, because a student can graduate under the year they started in. The site reads one year today.

## The easy way: the board's page

Run `npm run board` and open http://localhost:8001. It is a page on your own computer with a form for each class, each note and the ratings. Press Review and it says the change back in plain words and runs the checks. Press Save and it tries the change on a copy of the project, runs the rule tests there, and writes into this folder only if they all pass. That can take a minute or two. Undo says what the last save was, asks, and puts it back.

It does every step of "Changing a record" below by itself, for the three things it covers. It cannot yet add a class or take one out, or change a minor. It does not put anything online: what it saves is on the website when the project is published.

Two things to know before you change the semester of a class in the official plan, or anything else. The page shows the hours of a class and has no box for them. A plan a student already saved has to keep its hours, and the planner cannot do that yet, so a change of hours takes someone who codes. And the page will not save a change that leaves the plan a new student opens with marked wrong, a semester over the hour limit say. The record may be right, and the site still needs someone who codes first.

A note has to name the guide it is from, and you type it.

It runs the rule tests, the ones `npm test` runs. The tests of how the planner works read a kept copy of the records (`tests/kept.js`), so a class that really changed does not fail them.

Any change to a class of the degree (its name, hours, official semester, what comes first, the note under it) needs the link to the official page you read it on, and the day. The link has to be to a page on gatech.edu. The page will not save without one. A note from the course guide and a rating are the board's opinion and need no link. Read the change against the official page before you save. The page checks that a record makes sense. It cannot tell whether a fact is true.

## Changing a record

1. Change the record from the official page. One class is one line.
2. Run `npm run data`. It checks every record and writes `app/data.js`, `app/minors.js` and `app/notes.js`, the files the page loads. If a record is wrong it writes nothing and says what is wrong.
3. Run `npm test`.
4. For a class of the degree: a change to hours, the official semester, what comes first or one of the two lists fails `test-catalog.js`, which lists every changed fact in plain words. That list is the change. Read it against the official page. When it is right, run `node tests/test-catalog.js --accept`.
5. For a new minor: `test-data.js` fails and names it. Run `node tests/test-data.js --accept`.
6. Run `npm test` again. Some tests hold one of today's facts as a number, so a true change can still fail them, and each has to be read and moved by hand. A change to hours fails several. `docs/FACTS.md` lists them under "Tests that hold today's facts".
7. Commit the record, the file in `app/` and any recorded copy in `tests/` together.

Never change `app/data.js`, `app/minors.js` or `app/notes.js` by hand. `tests/test-data.js` fails when one of them is not what its record says.

Two things have no list of changes yet, so read them twice. A change inside a minor (its classes, its hours, its groups) shows nowhere but in the record. And a note about a class is the board's opinion, so nothing holds it against an official page. `tests/test-guide.js` holds the list of classes the guide has a page for, so a note for a class that is new to the guide means adding the class to that list too.

## What the tool will not let through

A field or a part of a file with a name the planner does not read. A class code with a space at either end, a character that only looks like a space (it comes along when text is copied off a web page), small letters or a missing space. A line break inside any value. A class with no title, or an elective spot with one. A name over 80 letters or a note on a class over 160. A < or a >, or a long dash, in a name, a note or a bullet. A class listed twice, or named twice in what has to come first. Hours that are not a whole number above zero, or that no longer add up to the hours the file gives for the degree. A depth elective or a class of a minor that needs a class the planner has never heard of. A minor that names a class nobody has listed, whose groups add up to less than its hours, or that has text where a number or true and false belongs. A name typed twice inside one record, which would quietly keep only the last. A list with nothing in it. A note that is not two to four short bullets from a named guide.

It checks the shape of a record. It cannot tell whether a fact is true. That is what reading the change against the official page is for. It also has nothing to hold the classes inside an area of a minor against, since most of them are in no other list, so a code typed wrong there gets through.

## The fields

**A class in `required`.** `code`. `title`, which is empty for an elective spot the student fills in. `hrs`, its hours. `fam`, the group it is drawn with. `std`, the semester the official plan has it in, 1 to 8. `before`, the classes that have to be finished first. `with`, the classes that have to be finished first or taken in the same semester. `note`, one short sentence shown with the class, or empty.

**A class in `depth`.** `code`, `title`, `before`, `with`, `note`. It has no hours of its own. It takes the hours of the spot it fills.

**`humanities` and `social`.** The class codes that count for those spots. **`hours`** is what the degree adds up to.

**`rules` in the minors file.** `upper`, the hours at the 3000 level or above a minor needs unless it says otherwise. `shared`, the hours two minors can share. `hours`, what the catalog asks of a minor. The page reads the first two.

**A minor in `detailed`.**
- `key`, one short word that saved plans hold. `name`. `hrs`. `url`, its official page.
- `groups`, the parts it is made of. Each has a `label`, its `hrs`, and `opts`, the classes to choose from. `more` is true when the catalog lists more classes than these. `prefix` means any class of that school counts. `areas` with `cover` means the classes have to come from that many of the named areas.
- `path`, a ready set of classes that finishes it. `first`, classes needed before it that do not count toward it. `order`, pairs the ready set keeps in that order. `when`, the semester to aim for with each class. `by`, the last semester it should end.
- `upper`, when it asks for more or fewer hours at the 3000 level than the rule. `outside`, how many classes have to come from outside BME. `schools`, how many different schools the classes have to come from.
- `noMajor`, true when classes the major requires cannot count. `alone`, the page that says none of its classes can count toward another minor or certificate. `anyClass`, true when English, math and the other classes that never count toward a minor can count. `track`, true for pre-med, which is a set of classes and not a minor.
- `alias`, other words the search finds it by. `note`, a sentence on its card. `off`, true to stop offering it.
- `cohort` is on one minor and nothing reads it.

**`names`** are the minors known by name only. **`off`** holds the names that are no longer offered. **`unlisted`** names a class that a class in `courses` needs first and that the planner lists nowhere, so the tool knows the code is not a typing slip. The page does not read it.

**A class in `courses`.** Its name, its hours, then if known: the classes finished first, the classes it can be taken with, when it runs if the saved class list does not know ("F" fall only, "S" spring only), and when it runs whatever the saved class list says.

**A class in the notes file.** `d`, two to four short bullets. `g`, the guide they are from, like 2026-2027. `h`, the work outside class: 0 little, 1 some, 2 a lot. Every class here has it. `k`, "team" for a team project or "lab" for a lab.

The sentences under `"about"` at the top of each file say where the facts were read and why some are the way they are. They are printed at the top of the file in `app/` too.

A class, a minor or a note can also say where its own fact was read and when:

    {"code": "BMED 2110", ..., "source": "https://catalog.gatech.edu/...", "checked": "2026-12-28"}

The page does not read those two fields, so they never reach `app/`. A record without them goes by the sources named under `"about"`.

## Words that are not just words

- **A minor's `key`, and the name of a minor that is known by name only,** are saved in students' plans. Never change one that is in use and never delete a minor. To stop offering one, give it `"off": true`, or move its name from `names` to `off`. If a name changes, keep the old name in `off` and add the new one to `names`. If a minor known by name gets rules of its own, add it to `detailed` under the same name and move the name from `names` to `off`. `tests/minors.lock.json` is a recorded list of every one, and `tests/test-data.js` fails if one is gone.
- **The code of an elective spot** ("Depth Elective 1", "Social Science 2", "Poli Sci/US Hist") is how the page tells the kinds of spot apart, and saved plans hold it. Do not reword one.
- **`fam`** is the group a class is drawn with. A new group needs a color and a row in the code.
- **One sentence in the pre-med note,** "CHEM 2311 takes the place of CHEM 1315.", is looked for by the page. Change it and `app/ui.js` together. `tests/test-data.js` fails if only one changes.

## What is not here yet

Grade numbers, registration dates, AP credit, the classes that stand in for each other and the numbers behind the rules are still typed into the code. `docs/FACTS.md` lists each one, where it is and the order they move here in.
