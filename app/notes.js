// Written by `npm run data` from data/2026/notes.json. To change anything here, change that file and run the command again. Never change this file by hand.
// What the work is like. Read by app/guide.js as LIKE.
// Every note here (d) is from the bmedSAB Course Guide 2026-2027, the board's own guide, in our own words (g is the guide's year).
// Since December 25, 2026 a note is two to four short bullets, at the owner's word, with the same facts the sentences had. The card shows them as a list and names the
// guide only when the mouse rests on a bullet: "i already know this was made by the sab so it doesn't need to say that".
// The 2024-2025 guide was read beside it and says the same or less for each class. Those are the only two guides the board has: the owner, December 24, 2026.
// Before that day the notes were credited to "guides, 2018 to 2023", which nobody could produce. A class that is in no guide has no note, and its card says nothing.
// The guide is student opinion, not an official fact, so a note never changes a rule.
// h and k feed only the site's own estimate of a semester and what Optimize keeps apart: h 2 takes a lot of time outside class, 1 takes some, 0 little, and k is a team project or a lab.
// Since December 24, 2026 they follow the guide too, at the owner's word ("Im fine with things following the guide"). h is 2 only where the guide says the work outside class
// is time consuming or gives the hours (BMED 2110, 2310, 4602, 4813), and 0 where it says there is little (BMED 3610, 4000). BMED 3110 and 3310 came down from 2 and BMED 3610 from 1.
// BMED 2400 stays at 1. The guide says its homework "can be very time consuming", and at 2 Optimize pulls it out of the semester Georgia Tech's own plan has it in, beside BMED 2310,
// and leaves an elective spot it cannot fill. CS 1331 is in no guide, so it has no number any more.
// These are in neither guide, so they have no note. They still count in the estimate the way they did.
var CLASS_NOTES = {
  "BMED 1000": {"g": "2026-2027", "h": 0, "k": "team", "d": ["Small assignments come due every week, and Canvas does not show the dates", "A team of four studies one medical device all semester"]},
  "BMED 2110": {"g": "2026-2027", "h": 2, "d": ["Homework and a quiz every week", "Two midterms, a final and a project", "The homework is long, so start early and work with classmates"]},
  "BMED 2250": {"g": "2026-2027", "h": 1, "k": "team", "d": ["One team design problem all semester", "Define it, come up with ideas, then build and test a prototype", "Keep the logbook up and start the prototype early"]},
  "BMED 2310": {"g": "2026-2027", "h": 2, "k": "team", "d": ["A team redesigns a medical device all semester", "Two studios and a lecture a week are required", "The writing assignments take the most time outside class"]},
  "BMED 2400": {"g": "2026-2027", "h": 1, "d": ["A homework set every week that can take a long time", "A project of your own that runs all semester", "Two midterms and a final"]},
  "BMED 3100": {"g": "2026-2027", "h": 1, "d": ["Two lectures and a graded studio a week", "Four homework sets that look like the exams", "There is a lot of material and it builds on itself"]},
  "BMED 3110": {"g": "2026-2027", "h": 1, "k": "lab", "d": ["A team runs its own EMG experiment from start to finish", "Self paced, with a proposal, a poster and a final report", "Little work outside lab if the lab time is used well"]},
  "BMED 3310": {"g": "2026-2027", "h": 1, "d": ["Graded mostly on tests with a few long questions", "Little homework, so the studios are where the practice is", "A MATLAB project comes mid semester"]},
  "BMED 3410": {"g": "2026-2027", "h": 1, "d": ["The grade is mostly six quizzes, two midterms and a final, each one to three questions", "Homework is optional", "It builds on statics"]},
  "BMED 3520": {"g": "2026-2027", "h": 1, "d": ["A lecture and two studios a week", "A long problem set every two weeks that takes coding in MATLAB", "The exams look like the problem sets"]},
  "BMED 3600": {"g": "2026-2027", "h": 1, "k": "team", "d": ["Exams that follow the lectures", "A group project all semester, with a proposal and a presentation", "A lot of reading and writing of scientific papers"]},
  "BMED 3610": {"g": "2026-2027", "h": 0, "k": "lab", "d": ["Cell culture with a team", "Lectures and labs end about halfway through", "Then the team runs its own experiment on its own time, with a proposal, a poster and a report"]},
  "BMED 4000": {"g": "2026-2027", "h": 0, "d": ["A short story to write each week", "Two three minute stories told to the class without notes", "An interview project with a partner", "Taking part counts"]},
  "BMED 4602": {"g": "2026-2027", "h": 2, "k": "team", "d": ["A team project with a sponsor", "Plan on at least 5 hours a week outside class", "Start the prototype early"]},
  "BMED 4739": {"g": "2026-2027", "h": 1, "k": "team", "d": ["Robot math, then a group builds a robotic device for most of the semester", "It leans on MATLAB, Arduino and mechatronics"]},
  "BMED 4751": {"g": "2026-2027", "h": 1, "d": ["Evening lectures twice a week with attendance taken", "Short quizzes and readings", "Two midterms, and a final project or exam"]},
  "BMED 4783": {"g": "2026-2027", "h": 1, "k": "team", "d": ["One lecture day and one project day a week", "No homework, but small projects in MATLAB and a final group project"]},
  "BMED 4813": {"g": "2026-2027", "h": 2, "d": ["If it is the clinical observation class (CODE), two 4 hour hospital shifts a week on top of two lectures", "No exams", "The grade is a detailed notebook and group reports"]},
  "ECE 2026": {"g": "2026-2027", "h": 1, "d": ["Meets three times a week", "Homework every week and a lab every two weeks, both graded on correctness", "Three midterms and a final"]},
  "BMED 4500": {"h": 1, "k": "lab"},
  "CHEM 1211K": {"h": 1, "k": "lab"},
  "CHEM 1212K": {"h": 1, "k": "lab"},
  "PHYS 2211": {"h": 1, "k": "lab"},
  "PHYS 2212": {"h": 1, "k": "lab"},
  "CHEM 2380": {"h": 1, "k": "lab"},
  "ECE 3741": {"h": 0, "k": "lab"}
};
if (typeof module !== 'undefined') module.exports = CLASS_NOTES;
