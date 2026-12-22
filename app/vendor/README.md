# Files from other projects

The planner used to load these from other websites every time it opened. They are kept here instead, so the planner depends on nobody else's server, works the same every year, and never tells another site that a student opened it.

Nobody edits these files by hand. Each one is an exact copy of a published file, and `tests/test-online.js` fails if a single byte of one changes.

| File here | What it is | Copied from | License |
|---|---|---|---|
| `three.min.js` | three.js r128, draws the 3D view | `build/three.min.js` in npm package `three@0.128.0` | MIT, `licenses/three-LICENSE.txt` |
| `pdf.min.js`, `pdf.worker.min.js` | pdf.js 3.11.174, reads a transcript PDF in the browser. Only loaded when a student opens a PDF | `build/` in npm package `pdfjs-dist@3.11.174` | Apache 2.0, `licenses/pdfjs-LICENSE.txt` |
| `archivo-latin.woff2`, `archivo-latin-ext.woff2`, `archivo-vietnamese.woff2` | The Archivo font, weights 400 to 800. A browser only downloads the one that holds the letters on screen, which is almost always the first | `files/archivo-*-wght-normal.woff2` in npm package `@fontsource-variable/archivo@5.3.1`, which repackages the Google Fonts files | SIL Open Font License 1.1, `licenses/archivo-OFL.txt` |

## Updating one

Do it on purpose, one library at a time, and look at the planner before and after.

1. Download the new package, for example `npm pack three@0.150.0`, and unpack it.
2. Copy the new file over the one here.
3. Change the row above.
4. Run `node tests/test-online.js --accept` to record the new fingerprint, then `npm run test:all`.
5. Commit the file, this page and `tests/vendor.lock.json` together.

three.js changes how things look between versions, so compare screenshots when that one moves.
