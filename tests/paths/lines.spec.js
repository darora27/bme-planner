// The lines between classes hold still when the camera moves.
// They used to be laid out again every frame from wherever the camera was, so dragging the view changed where a line ran,
// and at some angles a corner leapt to a new spot. The owner's rule: once he starts moving the camera, no line moves.
// A line is now laid out from where the view starts, and after that it is a fixed thing in the 3D space.
const { test, expect, openApp, settle } = require('./app');

// The furthest any point of any line has moved between two snapshots.
const moved = (a, b) => { let most = 0; for (const k in a) { if (!b[k]) return Infinity; a[k].forEach((p, i) => { most = Math.max(most, Math.hypot(p[0] - b[k][i][0], p[1] - b[k][i][1], p[2] - b[k][i][2])); }); } return Object.keys(a).length === Object.keys(b).length ? most : Infinity; };

test('turning and zooming the camera does not move a single line', async ({ page }) => {
  await openApp(page);
  await page.mouse.move(400, 300);
  await page.mouse.move(500, 380); // the stack opens when the cursor moves
  await settle(page);

  for (const picked of ['BMED 2110', 'MATH 2552', 'BMED 3310']) {
    const seen = await page.evaluate(id => {
      const S = window.__t.scene, far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      window.__t.go({ view: 'stack', focus: null, sel: id, side: null });
      S.settle(); S.settle();
      const start = S.paths(); let most = 0;
      const look = () => { const now = S.paths(); for (const k in start) now[k].forEach((p, i) => { most = Math.max(most, far(p, start[k][i])); }); };
      // A slow drag at 60 frames a second: all the way left, all the way right, then zoom in and back out.
      for (const [frames, yaw, zoom] of [[290, -0.004, 1], [575, 0.004, 1], [120, 0, 1.01], [240, 0, 0.99]]) for (let f = 0; f < frames; f++) { S.nudge(yaw, zoom); S.tick(1 / 60); look(); }
      return { most, lines: Object.keys(start).length };
    }, picked);
    expect(seen.lines, `${picked} has lines to watch`).toBeGreaterThan(1);
    expect(seen.most, `the furthest any line moved while the camera turned around ${picked}`).toBeLessThan(0.001);
  }
});

test('dragging the view with the mouse leaves every line where it was', async ({ page }) => {
  await openApp(page);
  await page.mouse.move(400, 300);
  await page.mouse.move(500, 380);
  await page.evaluate(() => window.__t.go({ view: 'stack', focus: null, sel: 'BMED 2110', side: null }));
  await settle(page);
  // Park the cursor on empty floor, so no panel is lifted by it before or after.
  await page.mouse.move(520, 730);
  await settle(page);
  const before = await page.evaluate(() => window.__t.scene.paths());
  expect(Object.keys(before).length).toBeGreaterThan(3);
  const tileWas = await page.evaluate(() => window.__t.scene.screen('BMED 2110'));

  // Drag sideways and up to turn and tilt, then scroll to zoom. Check in the middle of the drag and again at rest.
  await page.mouse.down();
  await page.mouse.move(260, 640, { steps: 12 });
  expect(moved(before, await page.evaluate(() => window.__t.scene.paths())), 'while the mouse is still held').toBeLessThan(0.001);
  await page.mouse.move(820, 700, { steps: 12 });
  await page.mouse.up();
  await page.mouse.wheel(0, -400);
  await page.mouse.move(520, 730);
  await settle(page);
  // The view really did move: the same class is somewhere else on screen now.
  const tileNow = await page.evaluate(() => window.__t.scene.screen('BMED 2110'));
  expect(Math.hypot(tileNow[0] - tileWas[0], tileNow[1] - tileWas[1]), 'how far the class moved on screen').toBeGreaterThan(40);
  expect(moved(before, await page.evaluate(() => window.__t.scene.paths())), 'after letting go').toBeLessThan(0.001);
});

// The owner, December 21, 2026: "whenever i hover over a class the arrows start to become buggy and flashy".
// Lines used to start drawing the instant the mouse touched a class. Moving the mouse down one column put up to 16 half drawn lines on screen at once.
// Now a class shows its lines only after the mouse has rested on it for a moment. Time is stepped by hand here so the test does not depend on how fast the computer is.
test('lines wait for the mouse to rest on a class, so moving across classes shows none', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('bme3d-tour', '1')); // no welcome card in the way
  await openApp(page);
  await page.evaluate(() => { window.__t.scene.open(1); window.__t.scene.settle(); window.requestAnimationFrame = () => 0; });
  const showing = () => page.evaluate(() => window.__t.scene.vis()), frame = n => page.evaluate(k => { for (let i = 0; i < k; i++) window.__t.scene.tick(1 / 60); }, n);
  const col = await page.evaluate(() => window.__t.m().cs.filter(c => c.t === 3).map(c => [c.id, ...window.__t.scene.screen(c.id)]).sort((a, b) => a[2] - b[2]));
  expect(col.map(c => c[0]), 'semester 3 holds the class used below').toContain('BMED 2110');
  await frame(30);
  expect(await showing(), 'nothing is picked or hovered, so no lines').toBe(0);

  // Move down the whole column at an unhurried pace, about 400 points a second, drawing a frame after every move.
  let most = 0;
  for (let y = col[0][2] - 26; y <= col[col.length - 1][2] + 26; y += 7) { await page.mouse.move(col[0][1] + 3, y); await frame(1); most = Math.max(most, await showing()); }
  expect(most, 'lines on screen at any moment while the mouse keeps moving').toBe(0);

  // Rest on one class. A tenth of a second is not yet a rest. A quarter of a second is.
  const [, x, y] = col.find(c => c[0] === 'BMED 2110');
  await page.mouse.move(x - 4, y); await page.mouse.move(x, y);
  await frame(6);
  expect(await showing(), 'a tenth of a second after the mouse stops').toBe(0);
  await frame(9);
  expect(await showing(), 'a quarter of a second after the mouse stops').toBeGreaterThan(2);

  // A hand that wobbles off the edge of the class and straight back does not make them blink.
  const steady = await showing();
  await page.mouse.move(x, col[col.length - 1][2] + 90); await frame(4);
  await page.mouse.move(x, y); await frame(4);
  expect(await showing(), 'after slipping off the class for a fifteenth of a second').toBe(steady);

  // Leave, and they go.
  await page.mouse.move(x, col[col.length - 1][2] + 90);
  await frame(50);
  expect(await showing(), 'after the mouse leaves').toBe(0);
});

// How a line ends. The owner, December 22, 2026: "when the tiers are on the arrows can be there but when the tiers are off and the green yellow
// or red bar is there there should not be arrows because those block you from seeing the bar".
// So with Tiers off a line ends blunt, just short of the tier bar of the class it runs to. With Tiers on it ends in an arrowhead at the edge of the class.
// December 24, 2026, the owner again: "for tiered i no longer want arrows for the lines i just want it to be how the lines are with no tiers. like exactly the same".
// So the two tests below, which used to expect an arrowhead with Tiers on, now expect the same blunt line with Tiers on and off, point for point.
// And the arrowhead is always a whole arrow. The day before, "the arrow part of the line still flickers and glitches": it flashed between an arrow and
// a thin point, because the shader's question about where the head begins hung on rounding. tests/test-arrow.js has the arithmetic.
// scene.ends() says how every line on screen ends, and works out in the 32 bit numbers the graphics chip uses what the shader will decide.
// One more thing from the same day. A class lifts off its panel when the mouse is on it or it is picked, and "the arrow has to go to where the course box is
// once it is elevated off the panel. it cannot go to just where the coursebox is supposed to be on the panel". So both ends of a line ride up with their class.
test('no line has an arrowhead with Tiers off or on, each stops where the tier bar sits, and pressing Tiers moves no line', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('bme3d-tour', '1')); // no welcome card in the way
  await openApp(page);
  await page.evaluate(() => { window.__t.scene.open(1); window.__t.scene.settle(); window.requestAnimationFrame = () => 0; });
  // Draw one frame and look at every line showing in it. rule says what has to be true of each line in that frame.
  const seen = { frames: 0, ends: 0, radii: new Set(), bars: 0, lifted: 0, wrong: [] };
  const frames = async (n, when, rule) => { for (let i = 0; i < n; i++) { const E = await page.evaluate(() => { window.__t.scene.tick(1 / 60); return window.__t.scene.ends(); });
    seen.frames++; for (const k in E) { const e = E[k], why = rule(e); seen.ends++; seen.radii.add(e.r.toFixed(4)); if (e.bar) seen.bars++; if (e.up > .5 || e.up0 > .5) seen.lifted++; if (why) seen.wrong.push(`${when}, frame ${i}, ${k}: ${why} ${JSON.stringify(e)}`); } } };
  const at = id => page.evaluate(i => window.__t.scene.screen(i), id), rest = async id => { const [x, y] = await at(id); await page.mouse.move(x - 4, y); await page.mouse.move(x, y); };
  // The end piece is never a close call for the graphics chip, whatever it is. And a line starts and ends at the height of its class, however far the class is lifted
  // off its panel. z and z0 are measured from the class itself, so they stay near 0. A line left on the panel under a lifted class reads about -.1.
  const sound = e => !(e.wide && e.before && e.tip) && 'the end piece hangs on rounding' || !(Math.abs(e.z) < .05) && 'it does not end at the height of the class it runs to' || !(Math.abs(e.z0) < .05) && 'it does not start at the height of the class it leaves' || !(Math.abs(e.x0) > .94 && Math.abs(e.x0) < 1) && 'it does not start at the edge of the class it leaves';
  // Tiers off. Blunt, and short of the bar. The bar's outer edge is 1.143 from the middle of the class. A line coming in where there is no bar ends at the edge of the class.
  const off = e => sound(e) || e.fat > 1.01 && 'it has an arrowhead' || e.bar && !(Math.abs(e.x) > 1.17 && Math.abs(e.x) < 1.24) && 'it does not stop just short of the tier bar' || !e.bar && !(Math.abs(e.x) > 1 && Math.abs(e.x) < 1.06) && 'it does not end at the edge of the class';
  // Tiers on. No bar anywhere, and the line is as it was: blunt, ending where it ends with Tiers off, which is short of where the bar sits or at the edge of the class.
  const on = e => sound(e) || e.fat > 1.01 && 'it has an arrowhead' || e.hd !== 0 && 'its end is on the way to an arrowhead' || e.bar && 'a tier bar is showing' || !(Math.abs(e.x) > 1.17 && Math.abs(e.x) < 1.24 || Math.abs(e.x) > 1 && Math.abs(e.x) < 1.06) && 'it does not end where it ends with Tiers off';
  // Every point of every line showing, to compare one moment with another.
  const drawn = () => page.evaluate(() => { for (let i = 0; i < 240; i++) window.__t.scene.tick(1 / 60); return Object.fromEntries(Object.entries(window.__t.scene.paths()).map(([k, p]) => [k, p.map(v => v.map(x => +x.toFixed(4)))])); });

  // Rest on a class. Its lines appear and thicken. Then leave. They thin and fade.
  for (const id of ['BMED 2110', 'MATH 1552', 'BMED 3110']) {
    await rest(id); await frames(100, `Tiers off, resting on ${id}`, off);
    await page.mouse.move(30, 780); await frames(50, `Tiers off, leaving ${id}`, off);
  }
  // Pick a class. Its whole chain shows, some lines thick and some thin.
  await page.evaluate(() => window.__t.go({ sel: 'BMED 2110', side: null, focus: null })); await frames(90, 'Tiers off, BMED 2110 picked', off);
  expect(seen.bars, 'lines that ran to a class showing its tier bar').toBeGreaterThan(500);

  // Press Tiers with those lines showing. No end grows into an arrowhead, in any frame, and when it has settled every line runs through the very same points.
  const before = await drawn();
  expect(Object.keys(before).length, 'lines showing with BMED 2110 picked').toBeGreaterThanOrEqual(6);
  await page.evaluate(() => window.__t.go({ tier: true, side: null })); await frames(90, 'Tiers just switched on', on);
  await frames(60, 'Tiers on, BMED 2110 picked', on);
  expect(await drawn(), 'the lines with Tiers on are the lines with Tiers off').toEqual(before);
  await page.evaluate(() => window.__t.go({ sel: null })); await frames(50, 'Tiers on, nothing picked', on);
  await rest('BMED 3110'); await frames(100, 'Tiers on, resting on BMED 3110', on);
  await page.mouse.move(30, 780); await frames(50, 'Tiers on, leaving', on);

  // And back. The bars come back and the lines are still where they were.
  await page.evaluate(() => window.__t.go({ tier: false, side: null, sel: 'BMED 2110' })); await frames(90, 'Tiers just switched off', off);
  await frames(40, 'Tiers off again', off);
  expect(await drawn(), 'and the same again with Tiers back off').toEqual(before);
  // The same in the flat view, where the last stretch of a line is shorter.
  await page.evaluate(() => { window.__t.go({ view: 'flat', sel: null, focus: null }); window.__t.scene.settle(); });
  await rest('BMED 2110'); await frames(100, 'flat, Tiers off, resting on BMED 2110', off);
  await page.mouse.move(30, 780); await frames(50, 'flat, leaving', off);

  expect(seen.wrong.slice(0, 5), 'lines that did not end the way they should').toEqual([]);
  // The test has to have really watched lines change. Thousands of line ends, at many different thicknesses.
  expect(seen.ends, 'line ends looked at').toBeGreaterThan(2500);
  expect(seen.radii.size, 'different line thicknesses seen along the way').toBeGreaterThan(40);
  expect(seen.lifted, 'line ends looked at while a class at one end was lifted well off its panel').toBeGreaterThan(1000);
});

// The same thing, measured on the picture itself. Each line's end is found on screen and its width is counted in pixels.
// The end is no wider than the line, with Tiers off and with Tiers on. Until December 24, 2026 the second half of this test looked for an arrowhead
// with Tiers on, more than three times as wide as the line where it begins. The owner took the arrowheads out that day, so it now looks for the same blunt end.
test.describe('on a screen with two pixels for every point', () => {
  test.use({ deviceScaleFactor: 2 });

  test('in the picture, lines end blunt with Tiers off and just the same with Tiers on', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('bme3d-tour', '1'));
    await openApp(page);
    await page.evaluate(() => { window.__t.scene.open(1); window.__t.scene.settle(); window.requestAnimationFrame = () => 0; });
    // For every line showing: how wide it is on screen at a few spots along its last straight stretch, counted from the end backwards.
    const measure = () => page.evaluate(async () => {
      const S = window.__t.scene; for (let i = 0; i < 170; i++) S.tick(1 / 60);
      const E = S.ends(), img = new Image(); img.src = S.snapshot(); await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
      const k = img.width / document.querySelector('#cv').clientWidth, px = g.getImageData(0, 0, c.width, c.height).data;
      const color = (x, y) => { const i = (Math.round(y) * c.width + Math.round(x)) * 4; return [px[i], px[i + 1], px[i + 2]]; }, near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 60;
      return Object.entries(E).map(([name, e]) => { const A = e.from.map(v => v * k), Z = e.at.map(v => v * k), long = Math.hypot(Z[0] - A[0], Z[1] - A[1]), d = [(Z[0] - A[0]) / long, (Z[1] - A[1]) / long], n = [-d[1], d[0]], perUnit = long / e.span, line = 2 * e.r * perUnit;
        // Stand on the middle of the line, this far back from its end, and walk out sideways both ways until the color changes.
        const across = back => { const P = [Z[0] - d[0] * back, Z[1] - d[1] * back], mine = color(...P); let wide = 1; for (const side of [1, -1]) for (let s = 1; s < line * 12; s++) { if (!near(color(P[0] + n[0] * s * side, P[1] + n[1] * s * side), mine)) break; wide++; } return wide; };
        const head = e.head * perUnit;
        return { name, fat: e.fat, line: +line.toFixed(1), long: +long.toFixed(1), head: +head.toFixed(1), nearEnd: [.2, .45, .7].map(f => across(long * f)), inHead: across(head * .88) }; }); });

    // A line whose end is behind a panel or a lifted class cannot be measured. Those read as one flat color far wider than any line.
    const clear = (ends, most) => ends.filter(e => e.long > 6 && e.nearEnd.every(w => w < e.line * most) && e.inHead < e.line * most);

    // Tiers off. No wider near its end than the line itself.
    const [x, y] = await page.evaluate(() => window.__t.scene.screen('BMED 2110'));
    await page.mouse.move(x - 4, y); await page.mouse.move(x, y);
    const blunt = clear(await measure(), 6);
    expect(blunt.length, 'line ends in plain view with Tiers off').toBeGreaterThanOrEqual(4);
    for (const e of blunt) { expect(e.fat, `${e.name} has no arrowhead`).toBe(1);
      for (const w of e.nearEnd) expect(w, `${e.name} with Tiers off: the line is about ${e.line} pixels wide and should be no wider near its end`).toBeLessThanOrEqual(e.line * 1.7 + 1.5); }

    // Tiers on. The same blunt end: no wider near its end than the line itself, and no wider where an arrowhead used to begin.
    await page.mouse.move(30, 780);
    await page.evaluate(() => window.__t.go({ tier: true, side: null, sel: 'BMED 2110', focus: null }));
    const same = clear(await measure(), 6);
    expect(same.length, 'line ends in plain view with Tiers on').toBeGreaterThanOrEqual(4);
    for (const e of same) { expect(e.fat, `${e.name} has no arrowhead with Tiers on`).toBe(1);
      for (const w of [...e.nearEnd, e.inHead]) expect(w, `${e.name} with Tiers on: the line is about ${e.line} pixels wide and should be no wider near its end`).toBeLessThanOrEqual(e.line * 1.7 + 1.5); }
  });
});
