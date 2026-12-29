// How a line ends. Run with node tests/test-arrow.js
//
// The owner, December 22, 2026: "when the tiers are on the arrows can be there but when the tiers are off and the green yellow or red bar
// is there there should not be arrows because those block you from seeing the bar".
//
// So with Tiers off a line has no arrowhead. It ends blunt, just short of the tier bar of the class it runs to. With Tiers on there is no bar,
// and until December 24, 2026 a line then ended in an arrowhead at the edge of the class. That day he took the arrowheads out, so a line is drawn
// the same way with Tiers on or off (see the end of this file). The arithmetic below still guards the arrowhead code, which is kept but unused.
// And that arrowhead is always a whole arrow. The day before he had written that
// "the arrow part of the line still flickers and glitches". Two things were behind that, both in the line shader in app/scene.js.
//
// 1. A line is a tube. One ring of the tube sits exactly where the arrowhead begins, and the shader makes the tube wide from that ring to the tip.
//    It used to decide by asking whether the ring was less than r*8.5 from the tip. The ring sits at exactly r*8.5. So the answer hung on the last
//    digit the graphics chip rounds, and while a line got thicker or thinner the answer changed from one frame to the next. The head flashed
//    between an arrow and a thin point, and came to rest as one or the other by luck.
// 2. A line draws itself outward. The head was uncovered a slice at a time as the drawing reached it, widest part first.
//
// This file checks the first one with plain arithmetic, done in the same 32 bit numbers a graphics chip uses, and checks that the code still
// holds both fixes and the rule about Tiers. tests/paths/lines.spec.js checks the real page, frame by frame and in the picture.
const fs = require('fs'), path = require('path'), A = require('assert');
const src = fs.readFileSync(path.join(__dirname, '..', 'app', 'scene.js'), 'utf8'), f = Math.fround;

const SLACK = +(src.match(/\bSLACK = (\.\d+)/) || [])[1];
A.ok(SLACK >= .001 && SLACK <= .005, 'scene.js should set SLACK, the room the shader allows either side of the ring where the head begins');

// The end of a line the way wire() in scene.js lays it out: the corner points, then a ring just before the head, the ring where the head begins, and the tip.
// Returns how far each of the last two rings is from the tip, as the shader works it out.
function rings(r, pts, back) {
  const end = pts[pts.length - 1], prev = pts[pts.length - 2], d = Math.hypot(...end.map((v, i) => v - prev[i])), dir = prev.map((v, i) => (v - end[i]) / d), h = Math.min(r * 8.5, d * .9);
  const at = far => end.map((v, i) => v + dir[i] * far), run = [...pts.slice(0, -1), at(h + back), at(h), end], W = [0]; let L = 0;
  for (let i = 1; i < run.length; i++) { L += Math.hypot(...run[i].map((v, j) => v - run[i - 1][j])); W.push(L); }
  const len = f(L), left = i => f(len - f(W[i])); return { h, begins: left(W.length - 2), before: left(W.length - 3) }; }

// The radius of a line as it thickens on hover, 60 frames a second, eased the way damp() in scene.js eases it.
const radii = []; { const o = { x: .012, v: 0 }, time = .2, to = .024, dt = 1 / 60, w = 2 / time, x = w * dt, e = 1 / (1 + x + .48 * x * x + .235 * x * x * x);
  for (let i = 0; i < 90; i++) { const d = o.x - to, tmp = (o.v + w * d) * dt; o.v = (o.v - w * tmp) * e; o.x = to + (d + tmp) * e; radii.push(o.x); } }
const PATHS = [[[-3.1, 1.4, .3], [-3.1, -.2, .3], [-1.45, -.2, .07], [-1.02, -.2, .07]], [[-9.3, 2.2, 1.1], [-6, 2.9, .4], [-1.5, 2.9, .4], [-1.47, .35, .07], [-1.02, .35, .07]], [[.97, .1, .07], [1.45, .1, .07], [1.9, -.6, .07], [2.33, -.6, .07]]];

// The old rule. Wide if the ring where the head begins is less than r*8.5 from the tip.
const old = PATHS.map(p => radii.map(r => rings(r, p, .004).begins < f(f(r) * f(8.5))));
A.ok(old.some(seq => seq.includes(true) && seq.includes(false)), 'the old rule should give both answers as a line thickens. If it does not, this test no longer shows the problem it guards against');
const flips = old.map(seq => seq.filter((w, i) => i && w !== seq[i - 1]).length);
A.ok(Math.max(...flips) >= 5, `the old rule should change its mind many times in a second and a half, it changed ${flips.join(', ')} times`);

// The rule now. Wide if the ring is less than the head's own length plus SLACK from the tip. The ring before it sits 2 SLACK further back.
for (const p of PATHS) for (const r of radii) { const g = rings(r, p, SLACK * 2), lim = f(f(g.h) + f(SLACK));
  A.ok(g.begins < lim, `the ring where the head begins has to count as part of the head, at radius ${r}`);
  A.ok(!(g.before < lim), `the ring before it must never count as part of the head, at radius ${r}`);
  A.ok(lim - g.begins > SLACK / 2 && g.before - lim > SLACK / 2, 'and neither may be a close call'); }

// The shader and wire() still hold both fixes.
const has = (text, why) => A.ok(src.includes(text), why + '\n  looked for: ' + text);
A.ok(!/left\s*<\s*r\s*\*\s*8\.5/.test(src), 'the shader is asking "left < r*8.5" again. That is the question whose answer hangs on rounding. Ask against head + SLACK.');
has('float rad=left<head+${SLACK}?r*fat*left/head:r;', 'the shader should make the tube wide from the ring where the head begins, with SLACK to spare');
has('wire.head = h;', 'wire() should keep the real length of the head for the shader');
has('.setLength(h + SLACK * 2).add(end);', 'wire() should put the ring before the head 2 SLACK further back');
has('U.head.value = wire.head;', 'each line should hand the shader the real length of its head');
// An arrowhead is never drawn in part: before the head, the line stops at the point it has drawn to. The head itself shows only once the line has reached it, and fades in whole.
// A blunt end is the opposite. The owner, later the same day: "it draws the line 99% and then stops for a millisecond and then finishes the last 1%".
// Filmed frame by frame, two things made that. The short cap of a blunt end was held back like an arrowhead, so the line reached it, waited 8 frames, and then the cap appeared.
// And the ease the drawing follows slows for ever, so with the cap let through it still crept in over half a second, a pixel at a time.
// Now only an end wide enough to be an arrowhead is held back, and the front of a blunt line runs LEAD ahead of the ease, so the line reaches its tip while it is still moving.
// A line with an arrowhead is left exactly as it was. Its head shows whole while the line is still moving and covers the slow part, and the owner had no complaint about it.
has('bool arrow=fat>1.5;float front=grow*len*(arrow?1.:${LEAD}),base=len-head-${SLACK * 2.25};', 'the front of a blunt line should run LEAD ahead of the ease, so the line lands on the class and does not creep up to it. A line with an arrowhead keeps the plain ease.');
has('bool tip=arrow&&vS>=base;if(tip?front<base:vS>front+.001)discard;', 'the shader should hold back an arrowhead until the line reaches it, and draw a blunt end straight through');
has('alpha*(tip?smoothstep(base,base+head*.4,front):1.)', 'the arrowhead should fade in whole, and a blunt end should not fade at all');
A.ok(/uniform float alpha,dash,len,flow,glow,grow,head,fat;/.test(src), 'the part of the shader that colors a line has to know fat, to tell an arrowhead from a blunt end');
const LEAD = +(src.match(/\bLEAD = ([\d.]+)/) || [])[1];
A.ok(LEAD >= 1.02 && LEAD <= 1.05, 'scene.js should set LEAD, how far the front of a line runs ahead of the ease. Under 1.02 the line creeps up to the class again, over 1.05 it stops with a jolt.');
// The same rule in plain numbers. How far along a line is drawn, for every step of its drawing: the furthest point the shader does not throw away.
{ const shown = (fat, len, head, grow) => { const arrow = fat > 1.5, front = grow * len * (arrow ? 1 : LEAD), base = len - head - SLACK * 2.25; let far = 0; for (let v = 0; v <= len + 1e-9; v += len / 4000) { const tip = arrow && v >= base; if (!(tip ? front < base : v > front + .001)) far = v; } return far; };
  const len = 4, steps = Array.from({ length: 400 }, (_, i) => 1 - Math.exp(-i / 40));
  // A blunt end, as with Tiers off: the drawn length keeps up with the front all the way, so there is no wait and no jump at the end.
  for (const g of steps) A.ok(Math.abs(shown(1, len, .024 * .6, g) - Math.min(len, g * len * LEAD)) < .004, 'with a blunt end the line should be drawn exactly as far as its front has come, right up to its tip');
  // An arrowhead, as with Tiers on: nothing of the head shows until the line reaches it, and then all of it does.
  const head = .024 * 8.5, base = len - head - SLACK * 2.25;
  for (const g of steps) { const far = shown(3.2, len, head, g); A.ok(g * len < base ? far <= base + .002 : far > len - .002, 'an arrowhead should be hidden until the line reaches it and then shown whole, on the plain ease'); }
  // The landing, with the ease scene.js really uses, at 60 frames a second.
  const dampText = (src.match(/function damp\(o, k, to, time, dt\) \{[^\n]*\}/) || [])[0], time = +(src.match(/damp\(L, 'grow', 1, (\.\d+), dt\)/) || [])[1];
  A.ok(dampText && time > 0, 'scene.js should ease the drawing of a line with damp(L, \'grow\', 1, time, dt)');
  const damp = new Function(dampText + '; return damp;')(), L = { grow: 0, v: {} }, at = []; for (let i = 0; i < 400; i++) { damp(L, 'grow', 1, time, 1 / 60); at.push(L.grow); }
  const land = at.findIndex(g => g * LEAD >= 1);
  A.ok(land > 0 && land < 85, 'a blunt line should be whole in under a second and a half. Without LEAD it took over two and a half.');
  A.ok((at[land] - at[land - 1]) * LEAD > .001, 'a blunt line should still be moving when it reaches its tip. If it has all but stopped by then, the last pixels come one at a time and it looks like a hitch.');
  // The two ends sit either side of the line the shader draws between them.
  A.ok(1 < 1.5 && 1 + 2.2 > 1.5, 'the shader tells a blunt end (fat 1) from an arrowhead (fat 3.2) at 1.5'); }

// The rule about Tiers. hd runs from 0, a blunt end short of the bar, to 1, an arrowhead at the edge of the class. From December 22 to 24, 2026 it followed Tiers.
// On December 24 the owner wrote "for tiered i no longer want arrows for the lines i just want it to be how the lines are with no tiers. like exactly the same".
// So this test, which used to look for hd following Tiers, now looks for hd held at 0 and for nothing in the line code that asks about Tiers.
has('L.hd = 0;', 'no line has an arrowhead, with Tiers on or off, so hd stays at 0');
A.ok(!src.includes("'hd', M.tier") && !src.includes('L.hd = M.tier'), 'the end of a line follows Tiers again. The owner took the arrowheads out on December 24, 2026.');
has('U.fat.value = 1 + 2.2 * L.hd;', 'with Tiers off the end of a line is no wider than the line (1), with Tiers on it is an arrowhead (3.2)');
has('L.r * (.6 + 7.9 * L.hd)', 'with Tiers off the end piece is a short blunt cap, with Tiers on it is as long as an arrowhead');
has('eb = (s > 0 && B.lv ? BAR + (1.02 - BAR) * L.hd : 1.02) * kb', 'a line that comes in on the side of the tier bar should stop short of the bar while Tiers is off');
A.ok(!src.includes('-s * 1.02 * B.k'), 'a line that comes in on the side of the tier bar runs to the edge of the class again. It should stop at eb, which is short of the bar while Tiers is off');
// Short of the bar means outside it, and not by much. The bar sits 1.11 from the middle of the class and is .033 either side of that.
const BAR = +(src.match(/\bBAR = (\d*\.?\d+)/) || [])[1], pip = (src.match(/pip\.position\.set\((-?\d*\.?\d+),/) || [])[1], half = +(src.match(/pipG = [^;]*const r = (\.\d+)/) || [])[1];
A.ok(pip && half, 'this test reads where the tier bar sits from scene.js and could not find it');
const outer = Math.abs(+pip) + half;
A.ok(BAR > outer + .02 && BAR < outer + .12, `a line should stop a little short of the tier bar, whose outer edge is ${outer.toFixed(3)} from the middle of the class. It stops at ${BAR}`);

// A class lifts off its panel when the mouse is on it or it is picked. The owner, the same day: "the arrow has to go to where the course box is once it is
// elevated off the panel. it cannot go to just where the coursebox is supposed to be on the panel". So both ends of a line use the same lift and the same
// growth as the class itself, from one pair of numbers.
has('.05 + T.up * LIFT).applyMatrix4(p.g.matrixWorld)', 'a class should lift off its panel by LIFT');
has('let sc = T.k * p.s * (1 + T.up * SWELL);', 'a class should grow by SWELL as it lifts');
has('at = (i, p, x, y, up = 0) => way[i].set(x, y, z + up * LIFT).applyMatrix4(p.g.matrixWorld)', 'the end of a line should lift by the same LIFT as the class it is on');
has('ka = A.k * (1 + A.up * SWELL), kb = B.k * (1 + B.up * SWELL)', 'the ends of a line should move out by the same SWELL as the class grows');
const count = t => src.split(t).length - 1;
A.strictEqual(count('sa, A.ly, A.up)') + count('A.lx + .97 * ka, A.ly, A.up)'), 6, 'every way a line is routed should start at the class it leaves, lifted with it');
A.strictEqual(count('-s * eb, B.ly, B.up)') + count('B.lx + 1.02 * kb, B.ly, B.up)'), 6, 'every way a line is routed should end at the class it runs to, lifted with it');
console.log('ok');
