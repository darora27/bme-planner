# Read this first, every session

A 3D four year planner for Georgia Tech biomedical engineering (BME) students. Semesters are panels, classes are tiles, prerequisites are lines. Many users are freshmen with no idea what to take.

Read `docs/HANDOFF.md` for the plan and `docs/HISTORY.md` for why things are the way they are.

## Rules that do not bend
1. **Never tell a student something false about their degree.** Every hour, prerequisite and requirement comes from a cited official source. If it is not known, the app says so.
2. **Run `npm test` before and after every change.** Add a test with every rule you touch. If the change shows on screen, run `npm run test:paths` too. A note in the code goes on its own line above it. The files pack many statements on one line, and a `//` note typed in the middle of a line switches off everything after it without any error. It has happened four times. `tests/test-comments.js` catches it.
3. **Nothing personal leaves the device without the student choosing it.** Transcripts are read in the browser and never uploaded, logged or committed. Tests use made up students only. The page loads nothing from any other site, and `app/_headers` has the browser block it from contacting one. Do not add a script, font, tracker or request that points anywhere else.
4. **The plan survives everything.** Old saved plans must keep opening. `Plan.clean()` repairs any saved plan, so new fields need a default there.
5. **The app works without the server and without 3D.** Both are extras on top of a plan that lives in the browser.

## How the owner likes it
- Calm: thin lines, small tiles, muted color, few boxes. Rejected before: thick cartoony lines, big blocky tiles, curvy lines with shadows, tipping panels flat, anything that "looks like AI".
- The starting stack and the way it opens with the cursor are approved. Do not change them.
- Lines never cut through a panel or hug one. `tests/browser/clear.py` measures it at every angle.
- Plain words a freshman knows: works, too early, too late. No em dashes, no jargon.
- When something moves, everything else holds still.
- Do not make things complicated. He turned down a system of four line styles for exactly that.
- Every class tile shows its code and its name at every size. The words on a tile never swap or change size when a panel opens.
- Build is a switch. On means adding, taking out and moving, and it stays on while he clicks around. Off is the plain view he sees when the app opens.
- Lowest profile wins. Few controls on screen, the rest under More, and no extra words like "heavy" on the panels.
- A card opens short. The title, one line on where the class sits, and any warning stay in view. Everything else is a row he opens, and what he opens stays open. Never delete information to make a card shorter, fold it.
- Color says how hard a class runs. No "hardest", "middle" or "easiest" beside the bar. The key in the corner and How it works are where the colors are named.
- No row of semester buttons on a computer. He called them pointless. A phone and a computer without 3D keep them, because there they are the only way around.
- Lines hold still when the camera moves. Once he starts dragging, tilting or zooming, no line may change its path, not even smoothly. Lines are laid out from where the view starts.
- Summers are panels too, a little warmer and clearer than semesters. An empty one shows only while Build is on that summer.
- Build for a laptop like his: a MacBook with an M2 chip and 16 GB, four years old or newer. Sharp text and quick response come before saving power. Phones and weak computers still have to work, they just do not set the bar.
- Words are sharp. The 3D view is drawn with every pixel the screen has, and always with every pixel when it is still. `tests/paths/sharp.spec.js` holds it.
- **Change only what he asked for.** On December 21, 2026 he asked for sharper text and got a round of look changes with it: bigger class names on two lines, new text sizes and weights, stronger grays, solid cards, outlined choices, faded classes whose words turned light. He liked how it was and had every bit of it taken out ("i just wanted you to make the text sharper", "you changed way to much. go back to how it was before"). The look he approved is the look. When he asks for one thing, change that one thing, show him, and stop. Save a version in `backups/` first.
- When a class is picked, the others step back and their words fade with them, the same in light and dark. That fade is his. `tests/paths/sharp.spec.js` fails if it changes.
- Flat is one row of semesters, whatever the window and whether or not a card is open. Only a phone held upright gets two rows.
- Zoom stops at a closest and a farthest point, 2.5 and 0.9. He found it "too unconstrained" before. `tests/paths/view.spec.js` holds this and the line above.
- Classes from a transcript are locked in place, finished or under way. A padlock in the header, a symbol and not words, unlocks everything, with one short message. Unlocked means no holds at all, in his words "if i unlock i want no restraints at all". Any class goes in any semester, and nothing stops a move, not the calendar and not the order of classes. The app still tells the truth about every spot while a class is dragged (works, too early, too late), and after a move it says what is out of order. Locking puts every transcript class back where the transcript has it, and sends back any class that was put into a semester that is over or under way. A locked plan never shows a past that did not happen. `tests/paths/past.spec.js` and `tests/test-past.js`.
- Symbols, not words, across the right side of the header: Stack, Flat, the lines menu, Tiers (a pyramid in the three tier colors), Build (a hammer), Optimize (a target, two rings and a dot) and More (three dots). He wants the header minimal, "we dont want this to look crowded". Each one keeps its name in `aria-label` and `title`, so a screen reader says it and it shows when the mouse rests on it. The lines menu is still the real menu, laid unseen over its drawing. He turned down a pickaxe for Build. For Optimize he turned down Σ and then a small graph, asked for a list, and picked the target himself from a numbered sheet of 14. Leave it. The drawings are a matter of his taste: when he asks for a new one, show a few and let him pick. A sentence on the page that names one of these buttons shows the drawing next to the name, with `sym()` in ui.js. `tests/test-symbols.js` and `tests/paths/symbols.spec.js`.
- The lines of a class show once the mouse has rested on it for a moment, and leave a moment after it does. Moving the mouse across classes shows none. Lines that started the instant the mouse touched a class were "buggy and flashy" to him.
- How a line ends follows Tiers. With Tiers off, a class shows its tier bar, and a line has no arrowhead: it ends blunt, just short of the bar, because an arrowhead there "blocks you from seeing the bar". With Tiers on there is no bar, and a line ends in an arrowhead at the edge of the class. That arrowhead is always a whole arrow: it fades in whole, is never drawn a piece at a time, and never thins to a point. He saw it "flicker and glitch" before, and the cause was a question in the line shader whose answer hung on rounding, so read the note above `SLACK` in scene.js before touching that shader. `tests/test-arrow.js` and the two tests about Tiers in `tests/paths/lines.spec.js`.
- A line starts and ends on the class itself. A class lifts off its panel when the mouse is on it, when it is picked, and when it is tied to the one that is picked. Both ends of its lines lift with it: "the arrow has to go to where the course box is once it is elevated off the panel". `LIFT` and `SWELL` in scene.js are used by the class and by its lines, so they cannot drift apart.
- The camera follows at once when he drags or zooms. A slow glide is for when the view changes by itself.
- Every pixel, always. The one exception is while the camera is being turned, slid or zoomed on a computer that cannot keep that smooth. Hovering must never change the resolution. If someone says it feels slow, have them put `#speed` on the end of the address and read you the line it shows.

