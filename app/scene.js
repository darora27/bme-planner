// The 3D view. Knows how to draw a model and report what was clicked or dragged. Holds no planning rules.
// Scene.create(canvas, hooks) -> {update(model), resize(insets), view controls} or throws if WebGL is missing.
var Scene = (function () {
  // Muted on purpose, with light and dark values mixed so neighbors stay apart without shouting.
  const FAM = {math: '#8fb0d9', comp: '#5f86b8', chem: '#8dbf9f', phys: '#e0b45c', circ: '#c98d4e', tech: '#e39a7c', body: '#b59bcf', design: '#d9879b', depth: '#79b8b8', breadth: '#d9d3c4', eng: '#c9b79a', soc: '#a9b6a0', hum: '#cfa3bd', well: '#b9d08b', extra: '#c8cbd0', fell: '#d6d6d0', gone: '#eceded', work: '#9fa8b2'}, TIER = {1: '#d98f88', 2: '#e2c27e', 3: '#97c2a2', 0: '#dedfdc'}, PIP = {1: '#c0574c', 2: '#d6ab55', 3: '#7fb28f'};
  // One outline per group, x from -1 to 1, listed counter clockwise.
  const H = .3, arc = (cx, cy, rx, ry, a, b, n) => Array.from({length: n + 1}, (_, i) => { const t = (a + (b - a) * i / n) * Math.PI; return [cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]; });
  const SH = {
    math: [[-1, -H], [.86, -H], [1, H], [-.86, H]],
    comp: [[-1, -H], [.86, -H], [1, 0], [.86, H], [-1, H], [-.86, 0]],
    chem: [[-.84, -H], [.84, -H], [1, 0], [.84, H], [-.84, H], [-1, 0]],
    phys: Array.from({length: 48}, (_, i) => { const a = i / 24 * Math.PI, c = Math.cos(a), q = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** .5, Math.sign(q) * H * Math.abs(q) ** .72]; }),
    circ: [[-.9, -H], [.9, -H], [.9, -.13], [1, -.13], [1, .13], [.9, .13], [.9, H], [-.9, H], [-.9, .13], [-1, .13], [-1, -.13], [-.9, -.13]],
    tech: [[-.88, -H], [.88, -H], [1, -.15], [1, .15], [.88, H], [-.88, H], [-1, .15], [-1, -.15]],
    body: [...arc(1 - H, 0, H, H, -.5, .5, 18), ...arc(H - 1, 0, H, H, .5, 1.5, 18)],
    design: [[-1, -H], [.82, -H], [1, 0], [.82, H], [-1, H]],
    depth: [[-1, -H], [1, -H], [.86, 0], [1, H], [-1, H]],
    breadth: [[-1, -H], [1, -H], [1, H], [-1, H]],
    eng: [[-1, -H], [1, -H], [1, .06], [.8, H], [-1, H]],
    soc: [[-1, -H], [1, -H], [.86, H], [-.86, H]],
    hum: [[-1, -H], [1, -H], ...arc(.72, 0, .28, H, 0, .5, 12), ...arc(-.72, 0, .28, H, .5, 1, 12)],
    well: [[-1, -H], [1, -H], ...arc(1, 0, .14, .16, 1.5, .5, 12), [1, H], [-1, H], ...arc(-1, 0, .14, .16, .5, -.5, 12)],
    extra: [...arc(.88, -.18, .12, .12, -.5, 0, 6), ...arc(.88, .18, .12, .12, 0, .5, 6), ...arc(-.88, .18, .12, .12, .5, 1, 6), ...arc(-.88, -.18, .12, .12, 1, 1.5, 6)]};
  SH.work = [[-1, -H], [1, -H], [1, H * .72], [.34, H * .72], [.34, H], [-.34, H], [-.34, H * .72], [-1, H * .72]];
  SH.fell = [[-1, -H * .4], [-.9, -H], [.9, -H], [1, -H * .4], [1, H], [-1, H]]; SH.gone = SH.breadth;
  const outline = k => 'M' + SH[k].map(p => p[0].toFixed(3) + ' ' + (-p[1]).toFixed(3)).join('L') + 'Z';

  const PW = 2.36, PH = 5.75, HEAD = .84, TW = .98, FONT = 'Archivo, Arial, sans-serif';
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  // Critically damped spring: smooth start and stop at any frame rate.
  function damp(o, k, to, time, dt) { const w = 2 / time, x = w * dt, e = 1 / (1 + x + .48 * x * x + .235 * x * x * x), v = o.v[k] || 0, d = o[k] - to, tmp = (v + w * d) * dt; o.v[k] = (v - w * tmp) * e; o[k] = to + (d + tmp) * e; if (Math.abs(o[k] - to) < 4e-4 && Math.abs(o.v[k]) < 4e-4) { o[k] = to; o.v[k] = 0; return false; } return true; }

  function create(canvas, hooks) {
    const T3 = THREE, R = new T3.WebGLRenderer({canvas, antialias: true, alpha: true, powerPreference: 'high-performance'});
    R.outputEncoding = T3.sRGBEncoding;
    // How many pixels to draw for each point on screen. The screen's own number, up to 3 on a computer and 2 on a phone.
    const touch = matchMedia('(pointer:coarse)'), full = () => Math.min(touch.matches ? 2 : 3, window.devicePixelRatio || 1); let FULL = full(), dpr = FULL, quick = 0, tries = 0; R.setPixelRatio(dpr);
    const scene = new T3.Scene(), cam = new T3.PerspectiveCamera(22, 1, .5, 300), ray = new T3.Raycaster(), still = matchMedia('(prefers-reduced-motion:reduce)');
    const E = new T3.Euler(), V = (x, y, z) => new T3.Vector3(x, y, z), col = c => new T3.Color(c).convertSRGBToLinear(), SUMMER = col('#f1c26a'); // summer panels are a little warmer and clearer than semesters
    const maxA = Math.min(8, R.capabilities.getMaxAnisotropy()), card = (() => { try { const gl = R.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); return x ? String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) : ''; } catch (e) { return ''; } })(); // the name of the graphics chip, shown only on the #speed readout
    // ---- light. A small painted room gives the tiles and glass soft reflections.
    function light() { const room = new T3.Scene(), lamp = (x, y, z, w, h, d, c, i) => { const m = new T3.Mesh(new T3.BoxGeometry(w, h, d), new T3.MeshBasicMaterial({color: new T3.Color(c).multiplyScalar(i)})); m.position.set(x, y, z); room.add(m); };
      room.add(new T3.Mesh(new T3.SphereGeometry(20, 24, 16), new T3.MeshBasicMaterial({color: new T3.Color(.78, .77, .8), side: T3.BackSide}))); lamp(0, 14, 4, 14, .5, 10, '#fff', 3.2); lamp(-14, 5, 6, .5, 8, 10, '#fff', 2.1); lamp(13, 3, 8, .5, 6, 5, '#ffe9d8', 1.5); lamp(0, -14, 0, 30, .5, 30, '#8b8496', 1);
      const pm = new T3.PMREMGenerator(R); scene.environment = pm.fromScene(room, .03).texture; pm.dispose(); }
    light();
    const sun = new T3.DirectionalLight(0xffffff, .55); sun.position.set(-5, 9, 12); scene.add(sun);

    // Words are painted large and shown small. Reading them one notch finer than the graphics card would by itself keeps the letters crisp.
    // This changes how sharp the words are and nothing else. Their color and how they fade are untouched.
    const WORDS = '#ifdef USE_MAP\n vec4 texelColor = texture2D( map, vUv, -.6 );\n texelColor = mapTexelToLinear( texelColor );\n diffuseColor *= texelColor;\n#endif';
    const crisp = m => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', WORDS); }; return m; };
    const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T3.CanvasTexture(c); t.encoding = T3.sRGBEncoding; t.anisotropy = maxA; return t; };
    const rounded = (w, h, r) => { const s = new T3.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return s; };
    const slabG = new T3.ExtrudeGeometry(rounded(PW, PH, .13), {depth: .05, bevelEnabled: true, bevelSize: .018, bevelThickness: .018, bevelSegments: 3, curveSegments: 8}); slabG.translate(0, 0, -.07);
    const rimG = new T3.BufferGeometry().setFromPoints(rounded(PW + .03, PH + .03, .14).getPoints(10).map(p => V(p.x, p.y, 0)));
    const headG = new T3.PlaneGeometry(PW, HEAD), pickG = new T3.PlaneGeometry(PW + .1, PH + .1), faceG = new T3.PlaneGeometry(2, 2 * H);
    const softTex = canvasTex(256, 64, (g, w, h) => { const r = g.createRadialGradient(w / 2, w / 2, 4, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(24,16,34,.55)'); r.addColorStop(.45, 'rgba(24,16,34,.2)'); r.addColorStop(1, 'rgba(24,16,34,0)'); g.scale(1, h / w); g.fillStyle = r; g.fillRect(0, 0, w, w); });
    const blob = new T3.MeshBasicMaterial({map: softTex, transparent: true, depthWrite: false}), floorG = new T3.PlaneGeometry(1, 1);
    const tileG = {}, shadeT = {};
    for (const k in SH) { const s = new T3.Shape(); SH[k].forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])); tileG[k] = new T3.ExtrudeGeometry(s, {depth: .05, bevelEnabled: true, bevelSize: .008, bevelThickness: .012, bevelSegments: 2}); tileG[k].translate(0, 0, .03);
      shadeT[k] = canvasTex(256, 128, (g, w, h) => { g.filter = 'blur(9px)'; g.fillStyle = 'rgba(22,12,36,.62)'; g.beginPath(); SH[k].forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](w / 2 + p[0] * 102, h / 2 - p[1] * 102)); g.fill(); }); }
    const haloG = {}; for (const [bag, grow] of [[haloG, .045]]) for (const k in SH) { const a = new T3.Shape(); SH[k].forEach((p, i, L) => { const n = L.length, u = L[(i + n - 1) % n], w = L[(i + 1) % n], e1 = [p[1] - u[1], u[0] - p[0]], e2 = [w[1] - p[1], p[0] - w[0]], l1 = Math.hypot(...e1), l2 = Math.hypot(...e2), nx = e1[0] / l1 + e2[0] / l2, ny = e1[1] / l1 + e2[1] / l2, q = Math.min(1.6, 2 / (nx * nx + ny * ny)), x = p[0] + nx * grow * q, y = p[1] + ny * grow * q; i ? a.lineTo(x, y) : a.moveTo(x, y); }); bag[k] = new T3.ExtrudeGeometry(a, {depth: .05, bevelEnabled: false}); }
    // Difficulty marker. It sits in the panel margin beside the tile, so the tile itself stays clean.
    const pipG = new T3.ShapeGeometry((() => { const r = .033, y = H * .6, s = new T3.Shape(); s.absarc(0, y, r, 0, Math.PI); s.absarc(0, -y, r, Math.PI, 2 * Math.PI); return s; })(), 8);
    const shadeG = new T3.PlaneGeometry(2 * 256 / 204, 2 * 128 / 204);

    // ---- prerequisite lines. One shared tube, bent in the shader, so moving it costs nothing.
    // How a line ends. No line has an arrowhead. It is the same width all the way, ends in a short blunt cap and stops just short of where the tier bar sits,
    // the green, yellow or red mark beside a class, so the bar is never covered. An arrowhead over the bar "blocks you from seeing the bar".
    // From December 22 to 24, 2026 a line grew an arrowhead while Tiers was on. On December 24 the owner took that out: "for tiered i no longer want arrows for the lines
    // i just want it to be how the lines are with no tiers. like exactly the same". So hd, which ran from 0 for a blunt end to 1 for an arrowhead, now stays at 0,
    // and pressing Tiers moves no line. The arrowhead code is left in place and unused. Letting hd follow M.tier again brings it back.
    // head is the length of the end piece, and fat is how many times wider than the line it starts out: 3.2 for an arrowhead, 1 for the blunt cap.
    // wire() puts one ring of the tube exactly where the end piece begins, and the shader makes the tube fat from that ring to the tip.
    // The shader used to ask whether that ring was less than r*8.5 from the tip. It sits at exactly r*8.5, so the answer came down to the last digit the graphics chip rounds,
    // and it changed from frame to frame while a line thickened or thinned. The head flashed between an arrow and a thin point.
    // Now wire() hands over the real length and the shader allows SLACK either side, thousands of times the rounding. The ring before it is 2 SLACK further back, so it can never be taken for part of the end piece.
    // A line draws itself outward. An arrowhead is held back until the line reaches it and then shows whole, so it is never uncovered a slice at a time.
    // A blunt end has nothing to hold back. Holding its cap back made the line stop just short of the class for a moment and then finish, which the owner saw as a hitch.
    // So only an end that is wide enough to be an arrowhead (fat over 1.5) is held back. A blunt end is drawn straight through to its tip.
    // The drawing is eased, and an ease slows for ever and never quite arrives. Filmed at 60 frames a second, the last few pixels of a line took over half a second, a pixel at a time.
    // So the front of a blunt line runs a little ahead of the ease, by LEAD. The line reaches its tip while it is still moving and lands there.
    // A line with an arrowhead keeps the plain ease. Its head shows whole while the line is still moving, and covers the slow part.
    const N = 112, SLACK = .002, LEAD = 1.03, tubeG = new T3.CylinderGeometry(1, 1, 1, 7, N - 1, true);
    const lineMat = () => new T3.ShaderMaterial({transparent: true, uniforms: {p: {value: Array.from({length: N}, () => new T3.Vector4())}, r: {value: .03}, head: {value: .02}, fat: {value: 1}, grow: {value: 0}, tint: {value: new T3.Color()}, alpha: {value: 1}, dash: {value: 0}, len: {value: 4}, flow: {value: 0}, glow: {value: 0}},
      vertexShader: `uniform vec4 p[${N}];uniform float r,len,head,fat;varying float vS;varying vec3 vN;
        void main(){int i=int(floor(uv.y*${N - 1}.+.5));int a=i>0?i-1:0;int b=i<${N - 1}?i+1:${N - 1};vec4 P=p[i];vS=P.w;vec3 T=normalize(p[b].xyz-p[a].xyz+vec3(1e-6));vec3 S=normalize(cross(T,vec3(.13,.21,.97)));vec3 U=cross(S,T);
        float left=len-P.w;float rad=left<head+${SLACK}?r*fat*left/head:r;vec3 n=normalize(S*position.x+U*position.z);vN=normalize(normalMatrix*n);gl_Position=projectionMatrix*modelViewMatrix*vec4(P.xyz+n*rad,1.);}`,
      fragmentShader: `uniform vec3 tint;uniform float alpha,dash,len,flow,glow,grow,head,fat;varying float vS;varying vec3 vN;
        void main(){bool arrow=fat>1.5;float front=grow*len*(arrow?1.:${LEAD}),base=len-head-${SLACK * 2.25};bool tip=arrow&&vS>=base;if(tip?front<base:vS>front+.001)discard;if(dash>.5&&vS<base&&fract(vS/.2)>.55)discard;float l=.78+.22*max(0.,dot(normalize(vN),normalize(vec3(-.3,.7,.65))));
        float q=glow*smoothstep(.72,1.,fract(vS*.28-flow));gl_FragColor=vec4(mix(tint*l,vec3(1.),q*.16),alpha*(tip?smoothstep(base,base+head*.4,front):1.));
        #include <encodings_fragment>
        }`});
    // Turn corner points into a smooth wire: straight runs, rounded corners, and a clean start for the end piece, which is an arrowhead or a short blunt cap.
    const raw = Array.from({length: N}, () => new T3.Vector3()), w0 = new T3.Vector3(), w1 = new T3.Vector3();
    function wire(out, pts, rad, headLen) { let n = 0; const put = v => { if (n < N) raw[n++].copy(v); }; put(pts[0]);
      for (let i = 1; i < pts.length - 1; i++) { const a = pts[i - 1], c = pts[i], b = pts[i + 1], q = Math.min(rad, a.distanceTo(c) * .48, c.distanceTo(b) * .48); w0.copy(a).sub(c).setLength(q || 1e-4).add(c); w1.copy(b).sub(c).setLength(q || 1e-4).add(c); for (let k = 0; k <= 2; k++) { const t = k / 2, u = 1 - t; if (n < N) raw[n++].set(u * u * w0.x + 2 * u * t * c.x + t * t * w1.x, u * u * w0.y + 2 * u * t * c.y + t * t * w1.y, u * u * w0.z + 2 * u * t * c.z + t * t * w1.z); } }
      const end = pts[pts.length - 1], d = raw[n - 1].distanceTo(end), h = Math.max(1e-4, Math.min(headLen, d * .9)); wire.head = h; w0.copy(raw[n - 1]).sub(end).setLength(h + SLACK * 2).add(end); w1.copy(raw[n - 1]).sub(end).setLength(h).add(end); put(w0); put(w1); put(end);
      const pad = N - n; let L = 0; for (let i = 0; i < N; i++) { const o = out[i]; if (i < pad) { w0.copy(raw[0]).lerp(raw[1], i / (pad + 1)); o.x = w0.x; o.y = w0.y; o.z = w0.z; } else if (i === pad && pad) { w0.copy(raw[0]).lerp(raw[1], pad / (pad + 1)); o.x = w0.x; o.y = w0.y; o.z = w0.z; } else { const v = raw[i - pad]; o.x = v.x; o.y = v.y; o.z = v.z; } if (i) L += Math.hypot(o.x - out[i - 1].x, o.y - out[i - 1].y, o.z - out[i - 1].z); o.w = L; } return L; }

    let M = null, theme = {}, panels = {}, tiles = {}, lines = {}, awake = 0, raf = 0, last = 0, slow = 0, frames = 0, flowUntil = 0, W = 1, HT = 1, inset = {l: 0, r: 0, t: 0, b: 0}, parX = 0, parY = 0, dragging = null, hoverT = null, hoverC = null, lineC = null, lineWait = 0, away = 0, zoomAt = -1e9, ptrKind = 'mouse';
    const C = {v: {}, yaw: 0, pitch: .12, dist: 60, x: 0, y: 0, z: 0, l: 0, r: 0, t: 0, b: 0, px: 0, py: 0, ux: 0, uy: 0}, goal = {yaw: 0, pitch: .12, dist: 60, x: 0, y: 0, z: 0}, user = {yaw: 0, pitch: 0, zoom: 1, x: 0, y: 0}, ZOOM = [.9, 2.5]; // how far out and how far in the view can zoom. 1 is the whole plan fitted to the window
    const VIEWS = {row: {yaw: 0, pitch: .13}, stack: {yaw: -.1, pitch: .16}, flat: {yaw: 0, pitch: 0}};

    // ---- text
    function fit(g, s, weight, size, w) { do g.font = `${weight} ${size}px ${FONT}`; while (g.measureText(s).width > w && --size > 8); return size; }
    function breakLines(g, s, w, max) { const out = []; let l = ''; for (const a of s.split(' ')) { if (l && g.measureText(l + ' ' + a).width > w) { out.push(l); l = a; } else l = l ? l + ' ' + a : a; } out.push(l); if (out.length > max) { out.length = max; out[max - 1] = out[max - 1].replace(/\W*$/, '') + '…'; } return out; }
    const SAY = {p: '#8db4ff', c: '#cfa6ff', n: '#6fdca6', p2: '#5d7099', n2: '#4c8069'}; // before, same semester, after, then the same further away
    // One face at every size, so the words never swap when a panel opens. The code on top, the name of the class under it.
    function faceTex(c, bad, tag) { return canvasTex(640, 192, (g, w, h) => {
      const gone = c.gone && !c.work, ink = gone ? '#7b8084' : c.ft ? '#55595c' : '#1a1424', k = w / 512, mark = bad || gone || c.done && !c.ft; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink;
      const wide = w * (mark ? .64 : .76), x = w / 2 + (mark ? 22 * k : 0), under = tag ? tag === 'After' ? 'Comes after' : tag : c.title && c.title !== c.code ? c.title : '', y = under ? h * .36 : h * .52;
      const big = fit(g, c.code, 630, under ? 74 : 80, wide); g.fillText(c.code, x, y);
      // A class that fell through does not count toward the degree. Its tile is gray, and its number has a dotted red line under it, so the classes that use up
      // hours without counting are easy to find. The owner asked for a way to spot them on December 25, 2026, found a dotted box around the tile too much, and
      // picked this from a picture: "dotted red is fine so 1 in red". The red is the one of the hardest tier bar.
      if (c.ft) { const tw = g.measureText(c.code).width, uy = y + big * .58; g.save(); g.strokeStyle = PIP[1]; g.lineWidth = 6 * k; g.setLineDash([.1, 13 * k]); g.lineCap = 'round'; g.beginPath(); g.moveTo(x - tw / 2 + 3 * k, uy); g.lineTo(x + tw / 2, uy); g.stroke(); g.restore(); }
      if (under) { g.font = `${tag ? 560 : 460} ${tag ? 40 : 30}px ${FONT}`; g.globalAlpha = tag ? 1 : .86; g.fillText(tag ? under : breakLines(g, under, w * .8, 1)[0], tag ? x : w / 2, h * .77); g.globalAlpha = 1; }
      if (mark) { const bx = w * .135, by = y, r = 22 * k; g.beginPath(); g.arc(bx, by, r, 0, 7); g.fillStyle = bad ? '#c01f2e' : ink; g.fill(); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 6.5 * k; g.lineCap = g.lineJoin = 'round'; if (gone) { g.font = `700 ${27 * k}px ${FONT}`; g.fillText(c.gone, bx, by + 1 * k); } else if (bad) { g.beginPath(); g.moveTo(bx, by - 13 * k); g.lineTo(bx, by + 3 * k); g.stroke(); g.beginPath(); g.arc(bx, by + 14 * k, 4 * k, 0, 7); g.fill(); } else { g.beginPath(); g.moveTo(bx - 11 * k, by + 1 * k); g.lineTo(bx - 3 * k, by + 10 * k); g.lineTo(bx + 12 * k, by - 10 * k); g.stroke(); } }
    }); }
    // A small mark on a panel: a football for fall, a bee for spring, a sun for summer. The owner asked for "some life" and picked this from a sketch:
    // thin lines in the weight of the header symbols, with one shape in each carrying a quiet color. It adds to the header and moves nothing in it.
    // It sits in the top right corner of the header, the same spot on every panel, in line with the hours below it. It first sat after the season's name,
    // which put the sun on the first line and the others on the second, and he asked for "the same locaiton in that top right corner of the pannel".
    const MARK = {fall: ['#a8672a', '#dba56c'], spring: ['#b08a1e', '#e4c25a'], summer: ['#c98a1a', '#f2b94e']}, MARKK = 2.6;
    function seasonMark(g, kind, x, y, k, ink, dark) { const tint = MARK[kind][dark ? 1 : 0], P = d => new Path2D(d); g.save(); g.translate(x, y - 12 * k); g.scale(k, k); g.lineWidth = 1.6; g.lineCap = g.lineJoin = 'round';
      if (kind === 'fall') { g.translate(12, 12); g.rotate(-35 * Math.PI / 180); g.translate(-12, -12); g.strokeStyle = tint; g.beginPath(); g.ellipse(12, 12, 9.2, 5.4, 0, 0, 7); g.stroke(); g.strokeStyle = ink; g.stroke(P('M8.2 12h7.6M10 10.7v2.6M12 10.7v2.6M14 10.7v2.6')); }
      else if (kind === 'spring') { g.strokeStyle = tint; g.beginPath(); g.ellipse(11.5, 14, 6, 4.3, 0, 0, 7); g.stroke(); g.strokeStyle = ink; g.stroke(P('M9.3 10.1v7.8M12.6 9.8v8.4M17.5 14h2.3M9.8 9.7c-2.2-2.9-.2-5.3 2-3.5.9.7 1 2.2.6 3.3M13.2 9.7c.3-3.3 3.5-4 4-1.5.2 1.1-.6 2-1.7 2.5M5.6 12.6 4.3 10.8M6.6 11.5 5.9 9.5')); }
      else { g.strokeStyle = tint; g.beginPath(); g.arc(12, 12, 3.8, 0, 7); g.stroke(); g.strokeStyle = ink; g.stroke(P('M12 3.2v2.3M12 18.5v2.3M3.2 12h2.3M18.5 12h2.3M5.8 5.8l1.6 1.6M16.6 16.6l1.6 1.6M5.8 18.2l1.6-1.6M16.6 7.4l1.6-1.6')); }
      g.restore(); }
    // While a class is dragged a panel's header says whether it can go there: green works, red does not, and amber when it can go there if the classes that need it move later too.
    function headTex(p) { return canvasTex(640, 215, (g, w, h) => { const i = theme, d = p.drop, nmv = d && d.v === 'late' && d.shift ? Object.keys(d.shift).length : 0, bg = d ? (nmv ? '#b85c00' : d.v !== 'ok' ? '#b3202d' : '#0b7a48') : p.now ? i.ink : i.band, ink = d ? '#fff' : i.ink;
      g.beginPath(); const r = 32; g.moveTo(0, h); g.lineTo(0, r); g.quadraticCurveTo(0, 0, r, 0); g.lineTo(w - r, 0); g.quadraticCurveTo(w, 0, w, r); g.lineTo(w, h); g.fillStyle = bg; if (d) g.fill();
      g.fillStyle = ink; g.textBaseline = 'middle'; g.textAlign = 'left'; const big = d ? nmv ? (nmv === 1 ? '1 class moves' : nmv + ' classes move') : {ok: 'Works', early: 'Too early', late: 'Too late', off: 'Not offered', took: 'Stays put', over: 'Already over', busy: 'Working then'}[d.v] : p.big; fit(g, big, 640, 60, w - 70 - (!d && p.mark ? 21 * MARKK + 14 : 0)); g.fillText(big, 36, 66); if (!d && p.mark) seasonMark(g, p.mark, w - 36 - 21 * MARKK, 64, MARKK, i.ink, i.dark);
      // The term and the hours are sized to be read in the stack. Hours are bold, and orange when the semester is heavy. No more words than that.
      const sub = d ? nmv && d.also ? d.also : d.who ? (d.v === 'early' ? 'needs ' : 'before ') + d.who : p.big : p.small; if (nmv && d.also) fit(g, sub, 480, 50, w - 72); else g.font = `480 50px ${FONT}`; g.globalAlpha = .86; g.fillText(sub, 36, 136); g.textAlign = 'right'; g.globalAlpha = 1; g.font = `640 50px ${FONT}`; if (p.heavy && !d) g.fillStyle = i.warn; if (!d || !d.who) g.fillText(p.work ? 'working' : p.hrs + ' hrs', w - 36, 136);
      if (p.now && !d) { g.globalAlpha = 1; g.fillStyle = i.ink; g.fillRect(36, 190, 120, 7); } }); }

    // ---- build and update
    const maskM = new T3.MeshBasicMaterial({colorWrite: false});
    function panel(t) {
      const g = new T3.Group(), slab = new T3.Mesh(slabG, new T3.MeshPhysicalMaterial({transparent: true, roughness: .12, metalness: 0, clearcoat: 1, clearcoatRoughness: .08, depthWrite: false, envMapIntensity: .55}));
      const rim = new T3.LineLoop(rimG, new T3.LineBasicMaterial({transparent: true, depthWrite: false})), head = new T3.Mesh(headG, crisp(new T3.MeshBasicMaterial({transparent: true, depthWrite: false}))), pick = new T3.Mesh(pickG, new T3.MeshBasicMaterial({visible: false})), foot = new T3.Mesh(floorG, blob.clone());
      head.position.set(0, PH / 2 - HEAD / 2, .006); rim.position.z = .004; pick.userData.t = t; const mask = new T3.Mesh(slabG, maskM); mask.renderOrder = 390; g.add(slab, rim, head, pick, mask); scene.add(g, foot);
      return panels[t] = {t, g, slab, rim, head, pick, foot, v: {}, x: 0, y: 0, z: 0, ry: 0, s: .6, o: 0, lift: 0, rx: 0, key: '', fresh: true, to: {}};
    }
    function tile(c) {
      const g = new T3.Group(), body = new T3.Mesh(tileG[c.fam], new T3.MeshStandardMaterial({roughness: .82, metalness: 0, envMapIntensity: .8})), face = new T3.Mesh(faceG, crisp(new T3.MeshBasicMaterial({transparent: true, depthWrite: false}))), shade = new T3.Mesh(shadeG, new T3.MeshBasicMaterial({map: shadeT[c.fam], transparent: true, depthWrite: false}));
      const halo = new T3.Mesh(haloG[c.fam], new T3.MeshBasicMaterial({color: 0})); halo.visible = false; const pip = new T3.Mesh(pipG, new T3.MeshBasicMaterial({transparent: true, depthWrite: false})); pip.visible = false; pip.position.set(-1.11, 0, .02); g.add(pip); face.position.z = .096; body.userData.id = c.id; g.add(body, face, halo); scene.add(g, shade);
      return tiles[c.id] = {id: c.id, fam: c.fam, g, body, face, shade, halo, pip, v: {}, lx: 0, ly: 0, k: 1, dim: 0, up: 0, ring: 0, u: 1, from: V(), fq: new T3.Quaternion(), key: '', fresh: true, base: col(FAM[c.fam]), cur: new T3.Color()};
    }
    const drop3 = (o, ...ms) => { for (const m of ms) { scene.remove(m); m.traverse ? m.traverse(x => { if (x.material) { x.material.map && x.material.map !== softTex && !Object.values(shadeT).includes(x.material.map) && x.material.map.dispose(); x.material.dispose(); } }) : 0; } };
    function setMap(m, t) { const o = m.material.map; m.material.map = t; if (!o) m.material.needsUpdate = true; else o.dispose(); }

    // Flat is one row, whatever the window and whether or not a card is open. The one exception is a phone held upright, where eight panels side by side would be too small to read, so it gets two rows.
    function arrange(pile) { // where every panel wants to be
      const ids = M.terms, n = ids.length, f = M.focus === null ? -1 : ids.indexOf(M.focus), fw = Math.max(1, W - inset.l - inset.r), fh = Math.max(1, HT - inset.t - inset.b), asp = fw / fh, P = {};
      ids.forEach((t, i) => { const m = i - (n - 1) / 2; let o;
        if (f >= 0) { const d = i - f, a = Math.abs(d), s = Math.sign(d), tall = asp < 1.15; o = d ? {x: s * ((tall ? 2.6 : 3) + (a - 1) * (tall ? 1.42 : 1.68)), y: 0, z: -1.4 - a * .25, ry: -s * 1.14, s: .92} : {x: 0, y: 0, z: 1.2, ry: 0, s: 1.16}; }
        else if (pile) o = {x: m * .92, y: -m * .3, z: m * 1.3, ry: .1, s: 1};
        else if (M.view === 'stack') { const sx = asp > 1.5 ? 3.02 : 2.9; o = {x: m * sx, y: -m * .3, z: m * 1.3, ry: .1, s: 1}; }
        else if (M.view === 'flat') { const cols = W <= 820 && HT > W ? Math.ceil(n / 2) : n, r = Math.ceil(n / cols), j = Math.floor(i / cols); o = {x: (i % cols - (cols - 1) / 2) * (PW + .3), y: ((r - 1) / 2 - j) * (PH + .45), z: 0, ry: 0, s: 1}; }
        else { const cols = asp < 1.4 ? Math.ceil(n / 2) : n, tiers = Math.ceil(n / cols), j = Math.floor(i / cols), mm = i % cols - (cols - 1) / 2; o = {x: mm * 2.62, y: ((tiers - 1) / 2 - j) * (PH + .5), z: 0, ry: .44 - mm * (tiers > 1 ? .08 : .052), s: 1}; }
        o.rx = o.rx || 0; P[t] = o; });
      return P;
    }
    // The resting pile. open runs 0 to 1 as the cursor moves; each panel stands up a little after the one in front of it.
    let keepOpen = false, open = still.matches ? 1 : 0, opened = still.matches, plan = null, shut = 0; const canPile = () => M && M.view === 'stack' && M.focus === null && !M.sel && !M.tight && !M.hold && !dragging && !still.matches;
    // Nudge panels apart until there is clear space between every pair on screen, so lines always have a gap to run through.
    function separate(P) { if (M.focus === null && M.view !== 'stack') return; const ids = M.terms, mid = M.focus === null ? Math.floor(ids.length / 2) : ids.indexOf(M.focus);
      for (let k = 0; k < 5; k++) { fitCamera(P); const {yaw, pitch, dist, x, y, z} = goal, dir = V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)), right = V(Math.cos(yaw), 0, -Math.sin(yaw)), c = V(x, y, z);
        const ext = ids.map(t => { const o = P[t]; E.set(o.rx, o.ry, 0); const X = []; for (const a of [-1, 1]) for (const b of [-1, 1]) { const q = V(a * PW / 2 * o.s, b * PH / 2 * o.s, 0).applyEuler(E).add(V(o.x, o.y, o.z)).sub(c); X.push(q.dot(right) / (1 - q.dot(dir) / dist)); } return [Math.min(...X), Math.max(...X)]; }); let moved = false;
        for (let i = 0; i < ids.length - 1; i++) { const need = .3 - (ext[i + 1][0] - ext[i][1]); if (need <= .01) continue; moved = true; if (i >= mid) for (let j = i + 1; j < ids.length; j++) P[ids[j]].x += need; else for (let j = 0; j <= i; j++) P[ids[j]].x -= need; }
        if (!moved) break; } }
    function layout() { const P = arrange(); separate(P); fitCamera(P); const a = {...goal}; let Q = null, b = a; if (M.view === 'stack' && M.focus === null) { const full = M.full; Q = arrange(true); fitCamera(Q); b = {...goal}; b.dist = Math.max(b.dist, a.dist * .78); M.full = full; } plan = {P, Q, a, b}; return mix(); }
    function mix() { const {P, Q, a, b} = plan, out = {}, w0 = Math.min(1, open * 1.9), e0 = w0 * (2 - w0); for (const k in a) goal[k] = b[k] + (a[k] - b[k]) * e0; const n = M.terms.length;
      M.terms.forEach((t, i) => { if (!Q) { out[t] = P[t]; return; } const d = .45 * (n - 1 - i) / n, u = clamp((open - d) / (1 - .45), 0, 1), e = u * u * (3 - 2 * u), o = {}; for (const k in P[t]) o[k] = Q[t][k] + (P[t][k] - Q[t][k]) * e; out[t] = o; }); return out; }
    let rankKey = ''; function applyRank() { const T = M.terms, flat = t => panels[t].rx < -.75, seq = [...T.filter(flat).reverse(), ...T.filter(t => !flat(t)).sort((a, b) => panels[a].rank - panels[b].rank)], key = seq.join() + M.focus; if (key === rankKey) return; rankKey = key; seq.forEach((t, i) => { const p = panels[t], k = i * 10; p.k = k; p.slab.renderOrder = k; p.rim.renderOrder = k + 1; p.head.renderOrder = k + 2; p.foot.renderOrder = -5; }); for (const id in tiles) { const t = tiles[id]; t.shade.renderOrder = t.p.k + 3; t.face.renderOrder = t.p.k + 5; } }
    function setOpen(x) { x = clamp(x, 0, 1); if (x === open || !M) return; open = x; if (plan) { const P = mix(); for (const t in P) if (panels[t]) panels[t].to = P[t]; } if ((open >= 1) !== opened) { opened = open >= 1; hooks.opened(opened); } wake(1); }
    document.documentElement.addEventListener('mouseleave', () => { clearTimeout(shut); shut = setTimeout(() => { if (!down && !keepOpen && canPile()) { setHover(null, null); setOpen(0); } }, 700); });
    document.documentElement.addEventListener('mouseenter', () => clearTimeout(shut));
    function fitCamera(P, from) {
      const key = M.focus !== null ? 'focus' : M.view, base = from || (key === 'focus' ? {yaw: 0, pitch: .07} : VIEWS[M.view]), yaw = base.yaw, pitch = base.pitch, fw = Math.max(1, W - inset.l - inset.r), fh = Math.max(1, HT - inset.t - inset.b), asp = fw / fh, tan = Math.tan(cam.fov * Math.PI / 360);
      const dir = V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)), right = V(Math.cos(yaw), 0, -Math.sin(yaw)), up = V().crossVectors(dir, right), pts = [];
      for (const t in P) { const o = P[t]; if (key === 'focus' && +t !== M.focus && asp < 1.15) continue; E.set(o.rx, o.ry, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) pts.push(V(a * PW / 2 * o.s, b * PH / 2 * o.s, 0).applyEuler(E).add(V(o.x, o.y, o.z))); }
      const ctr = V(); let dist = 40;
      for (let k = 0; k < 14; k++) { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of pts) { const q = p.clone().sub(ctr), d = dist - q.dot(dir), x = q.dot(right) / (d * tan * asp), y = q.dot(up) / (d * tan); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        ctr.addScaledVector(right, (x0 + x1) / 2 * dist * tan * asp).addScaledVector(up, (y0 + y1) / 2 * dist * tan); dist *= Math.max((x1 - x0) / 1.8, (y1 - y0) / (key === 'focus' ? 1.8 : 1.72)); }
      Object.assign(goal, {yaw, pitch, dist, x: ctr.x, y: ctr.y, z: ctr.z});
      // Decide how much text a tile can carry at this size.
      const px = 2 * TW * fh / (2 * tan * dist); M.full = {row: px * .88 > 175, stack: px > 175, flat: px > 175, focus: px > 110}[key];
    }

    function update(model, how) {
      const prev = M; M = model; theme = M.theme; const byT = {}; for (const c of M.cs) (byT[c.t] = byT[c.t] || []).push(c);
      if (!canPile() && open < 1 && (M.sel || M.focus !== null || M.drop || M.view !== 'stack' || M.tight)) { open = 1; opened = true; } const P = layout(); if (prev && (prev.focus !== M.focus || prev.view !== M.view)) { holdLines = true; for (const k in lines) { lines[k].al = lines[k].grow = 0; lines[k].v = {}; lines[k].m.visible = false; } } if (!prev || prev.focus !== M.focus || prev.view !== M.view) { user.yaw = user.pitch = user.x = user.y = 0; user.zoom = 1; }
      for (const t in panels) if (!(t in P)) { const p = panels[t]; drop3(p, p.g, p.foot); delete panels[t]; }
      const order = M.terms.map(t => [t, P[t].z * Math.cos(goal.yaw) + P[t].x * Math.sin(goal.yaw)]).sort((a, b) => a[1] - b[1] || a[0] - b[0]).map(x => x[0]);
      for (const t of M.terms) { const isNew = !panels[t], p = panels[t] || panel(t), o = P[t]; p.to = o; p.rank = order.indexOf(t) * 10 + (t === M.focus ? 200 : 0); p.o2 = M.focus === null || t === M.focus ? 1 : .8;
        if (isNew) { Object.assign(p, {x: o.x, y: o.y - (prev ? .8 : 1.6), z: o.z, ry: o.ry, rx: o.rx, s: .94}); }
        paintHead(p); p.slab.renderOrder = p.rank; p.rim.renderOrder = p.rank + 1; p.head.renderOrder = p.rank + 2; p.foot.renderOrder = -5; p.slab.material.color.copy(col(theme.glass)); if (t % 1) p.slab.material.color.lerp(SUMMER, .2); p.rim.material.color.copy(col(theme.rim)); }
      for (const id in tiles) if (!M.by[id] || !(M.by[id].t in P)) { const T = tiles[id]; drop3(T, T.g, T.shade); delete tiles[id]; }
      const sel = M.sel, rel = id => !sel || id === sel || M.chain.up.has(id) || M.chain.down.has(id);
      for (const t of M.terms) { const L = (byT[t] || []).sort((a, b) => M.rows[a.id] - M.rows[b.id]), n = Math.max(6, L.length), pitch = (PH - HEAD - .16) / n, k = Math.min(1, pitch / .74);
        L.forEach((c, i) => { const isNew = !tiles[c.id] || tiles[c.id].fam !== c.fam; if (isNew && tiles[c.id]) { const x = tiles[c.id]; drop3(x, x.g, x.shade); } const T = isNew ? tile(c) : tiles[c.id], p = panels[t];
          T.tx = 0; T.ty = PH / 2 - HEAD - .1 - pitch * (M.rows[c.id] + .5); T.tk = TW * Math.min(1, k / .75); T.sq2 = k / Math.min(1, k / .75);
          if (isNew) { T.sq = T.sq2; T.lx = T.tx; T.ly = T.ty; T.k = T.tk * .6; T.t = t; T.wait = prev ? 0 : .12 + .05 * M.terms.indexOf(t) + .02 * i; }
          else if (T.t !== t) { T.from.copy(T.g.position); T.fq.copy(T.g.quaternion); T.t = t; T.lx = T.tx; T.ly = T.ty; T.u = dragging || T.wasDrag ? .25 : 0; T.wasDrag = false; T.wait = how === 'cascade' ? .09 * Math.max(0, M.terms.indexOf(t) - 2) : 0; }
          { const near = sel && (c.id === sel || M.links.some(l => l.a === sel && l.b === c.id || l.b === sel && l.a === c.id)); T.dim2 = !rel(c.id) ? .9 : sel && !near ? .2 : M.tight && !M.tight.has(c.id) ? .8 : 0; T.pop = !sel ? M.mark && M.tight && M.tight.has(c.id) ? .6 : 0 : !rel(c.id) || c.id === sel ? 0 : near ? .6 : .45; } T.ring2 = c.id === sel ? 1 : 0; T.p = p; T.bad = !!M.bad[c.id]; { const S = M.sel, dir = S && M.links.find(l => l.a === S && l.b === c.id || l.b === S && l.a === c.id), h = c.id === S ? theme.inkC : T.bad ? theme.red : dir ? !dir.strict ? theme.co : dir.b === S ? theme.blue : theme.green : M.tight && M.tight.has(c.id) ? (M.mark ? theme.green : theme.warnC) : null; T.halo.visible = !!h; if (h) T.halo.material.color.copy(h); } T.lv = M.tiers[c.id] || 0; T.pip.visible = !!T.lv && !M.tier; if (T.lv) T.pip.material.color.copy(col(PIP[T.lv])); let tag = ''; { const S = M.sel, say = S && M.lines === 'none' && !M.tier && c.id !== S && rel(c.id), d = say && M.links.find(l => l.a === S && l.b === c.id || l.b === S && l.a === c.id), way = say ? d ? !d.strict ? 'c' : d.b === S ? 'p' : 'n' : M.chain.up.has(c.id) ? 'p2' : 'n2' : ''; T.say = way; tag = {p: 'Prereq', c: 'Coreq', n: 'After'}[way] || ''; if (way) T.dim2 = 0; }
          T.done = c.done && !M.tier && !T.say; { const b = M.tier ? TIER[M.tier[c.id] || 0] : T.say ? SAY[T.say] : M.sel === c.id && M.lines === 'none' ? '#ffffff' : FAM[c.fam]; if (T.paint !== b) { T.paint = b; T.base = col(b); } }
          const key = [c.code, c.title, T.bad, c.done, c.gone, c.ft, theme.font, tag].join('|'); if (T.key !== key) { T.key = key; setMap(T.face, faceTex(c, T.bad, tag)); }
          T.shade.renderOrder = p.rank + 3; T.face.renderOrder = p.rank + 5; }); }
      rankKey = ''; applyRank(); syncLines(); flowUntil = sel ? performance.now() + 6000 : 0; if (still.matches) settle(); wake(1.6);
    }
    function paintHead(p) { const i = M.info[p.t], d = M.drop && M.drop[p.t], key = [i.big, i.small, i.hrs, i.work, i.now, i.heavy, i.feel, i.mark, d && d.v, d && d.who, d && d.also, theme.name, theme.font].join('|'); if (p.key === key) return; p.key = key; setMap(p.head, headTex({...i, drop: d})); }
    // Where a line can cross a panel without covering a class: the spaces between tiles, and any empty spots. y is in panel units.
    function channels(t) { const L = M.cs.filter(c => c.t === t && tiles[c.id]), n = Math.max(6, L.length), pitch = (PH - HEAD - .16) / n, top = PH / 2 - HEAD - .1, full = new Set(L.map(c => M.rows[c.id])), th = L.length ? 2 * H * tiles[L[0].id].tk * tiles[L[0].id].sq2 : 0, out = [];
      for (let b = 0; b < n; b++) { if (b === 0 || full.has(b - 1) || full.has(b)) out.push({y: top - pitch * b + (b ? 0 : .02), room: (pitch - th) / 2 - .02}); if (!full.has(b)) out.push({y: top - pitch * (b + .5), room: pitch * .3}); } return out; }
    // Pick one space per panel so each line runs as level as it can. Lines from the same class share a path and branch off, others sit side by side.
    const Yy = (t, y) => panels[t].to.y + y * panels[t].to.s;
    function routes() { const T = M.terms, ch = {}, used = {}, show = Object.values(lines).filter(L => L.al2 > 0 && tiles[L.l.a] && tiles[L.l.b]), ix = L => [T.indexOf(tiles[L.l.a].t), T.indexOf(tiles[L.l.b].t)];
      const span = L => { const [a, b] = ix(L); return Math.abs(a - b); }, sel = M.sel; show.sort((a, b) => (b.l.a === sel || b.l.b === sel) - (a.l.a === sel || a.l.b === sel) || span(a) - span(b));
      // Over the top or underneath, whichever is closer to the class at the far end. Lines from one class share a path and branch off at each class, and so do the lines going into the one picked.
      const pick = new Map(); if (M.view === 'stack' && M.focus === null) { const S = {}; for (const L of show) if (span(L) > 1) { const k = L.l.a === sel || L.l.b === sel ? sel : L.l.a; (S[k] = S[k] || []).push(L); } const used3 = {f: 0, o: 0, u: 0, b: 0};
        for (const k of Object.keys(S).sort((a, b) => (b === sel) - (a === sel))) { const A = S[k].sort((p, q) => { const y = L => Yy(...(L.l.b === sel ? [tiles[L.l.a].t, tiles[L.l.a].ty] : [tiles[L.l.b].t, tiles[L.l.b].ty])), f = L => tiles[L.l.b === sel ? L.l.a : L.l.b].ty; return f(q) - f(p) || y(q) - y(p); }), n = A.length, base = Math.floor(n / 4), left = n - base * 4, size = {f: base, o: base, u: base, b: base}; ['f', 'o', 'u', 'b'].sort((x, y) => used3[x] - used3[y]).slice(0, left).forEach(w => size[w]++); let i = 0; for (const w of ['o', 'f', 'b', 'u']) for (let j = 0; j < size[w]; j++) { pick.set(A[i++], w); used3[w]++; } } }
      const G = {}; for (const L of show) { const [i0, i1] = ix(L), far = tiles[L.l.b === sel ? L.l.a : L.l.b]; L.way = far.ty > -.35 ? 'o' : 'u'; if (M.view === 'stack' && M.focus === null) L.way = pick.get(L) || 'f'; L.tier = 0; if (Math.abs(i0 - i1) < 2) continue; const k = L.way + (L.l.b === sel ? 'b' + sel : 'a' + L.l.a), g = G[k] = G[k] || {w: L.way, lo: 99, hi: -1, L: []}; g.lo = Math.min(g.lo, i0, i1); g.hi = Math.max(g.hi, i0, i1); g.L.push(L); }
      const all = Object.values(G).sort((a, b) => (b.L.some(L => L.l.a === sel || L.l.b === sel) - a.L.some(L => L.l.a === sel || L.l.b === sel)) || (a.hi - a.lo) - (b.hi - b.lo)); all.forEach((g, i) => { let t = 0; while (all.slice(0, i).some(x => x.w === g.w && x.t === t && x.lo < g.hi && g.lo < x.hi)) t++; g.t = t; for (const L of g.L) { L.tier = t; L.lane = i % 6; } }); // lane spaces the shared paths apart in the flat view
      for (const L of show) { const [ia, ib] = ix(L); L.route = null; if (Math.abs(ia - ib) < 2) continue; const s = ib > ia ? 1 : -1, A = tiles[L.l.a], B = tiles[L.l.b], Yw = (t, y) => panels[t].to.y + y * panels[t].to.s, y0 = Yw(A.t, A.ty), y1 = Yw(B.t, B.ty), n = Math.abs(ib - ia); let prev = [{w: y0, cost: 0, path: []}];
        for (let k = 1; k < n; k++) { const t = T[ia + s * k], ideal = y0 + (y1 - y0) * k / n; ch[t] = ch[t] || channels(t); prev = ch[t].map((c, j) => { const w = Yw(t, c.y), u = used[L.way + t + ':' + j] || [], busy = u.length * .95; let best = null; for (const q of prev) { const x = q.cost + Math.abs(w - q.w); if (!best || x < best.cost) best = {cost: x, path: q.path}; } return {w, cost: best.cost + (w - ideal) ** 2 * .12 + busy, path: [...best.path, j]}; }); }
        let win = null; for (const q of prev) { const x = q.cost + Math.abs(y1 - q.w); if (!win || x < win.x) win = {x, path: q.path}; }
        L.route = win.path.map((j, k) => { const t = T[ia + s * (k + 1)], key = L.way + t + ':' + j, u = used[key] = used[key] || []; const i = u.push(L.l.a) - 1; const off = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.min(.055, ch[t][j].room / Math.max(1, Math.ceil(i / 2))); return [t, ch[t][j].y + off]; }); }
      // Which of two lines from one class belongs on top: look at the panel where the shorter one ends. Lines that share a class keep that order, so they do not cross for no reason.
      const above = side => (p, q) => { const o = L => tiles[side === 'a' ? L.l.b : L.l.a], P = o(p), Q = o(q), dp = span(p), dq = span(q), yP = Yy(P.t, P.ty), yQ = Yy(Q.t, Q.ty); if (dp === dq) return yQ - yP; const near = dp < dq ? p : q, r = (dp < dq ? q : p).route, e = r && r.find(x => x[0] === o(near).t); if (!e) return yQ - yP; const y = Yy(e[0], e[1]); return dp < dq ? y - yP : yQ - y; };
      for (const side of ['a', 'b']) { const G = {}; for (const L of show) if (L.route && L.way === 'f') (G[L.l[side]] = G[L.l[side]] || []).push(L); for (const k in G) { if (G[k].length < 2) continue; const by = {}, at = new Map([...G[k]].sort(above(side)).map((L, i) => [L, i])); for (const L of G[k]) for (const r of L.route) (by[r[0]] = by[r[0]] || []).push([L, r]);
        for (const t in by) { const P = by[t], ys = P.map(([, r]) => r[1]).sort((p, q) => q - p); P.sort((p, q) => at.get(p[0]) - at.get(q[0])).forEach(([, r], i) => { r[1] = ys[i]; }); } } } }
    function syncLines() { syncLines2(); routes(); }
    function syncLines2() {
      let lane = 0; 
      const keep = new Set(), sel = M.sel, hov = lineC && !sel ? lineC : null;
      for (const l of M.links) { const A = tiles[l.a], B = tiles[l.b]; if (!A || !B) continue; const k = l.a + '>' + l.b; keep.add(k);
        let L = lines[k]; if (!L) { const m = new T3.Mesh(tubeG, lineMat()); m.frustumCulled = false; scene.add(m); const bm = lineMat(); bm.uniforms = {...m.material.uniforms, alpha: {value: 0}}; bm.depthFunc = T3.GreaterDepth; bm.depthWrite = false; const back = new T3.Mesh(tubeG, bm); back.frustumCulled = false; back.renderOrder = 399; m.add(back); L = lines[k] = {m, back, v: {}, grow: 0, al: 0, r: .012, hd: 0, f: 0}; }
        const s = M.sel, up = s && (l.b === s || M.chain.up.has(l.b)), dn = s && (l.a === s || M.chain.down.has(l.a)), direct = l.a === s || l.b === s, h = hov && (l.a === hov || l.b === hov), infoc = M.focus === null || A.t === M.focus || B.t === M.focus;
        L.l = l; L.on = !!(up || dn || h); let al = s ? (L.on ? (direct ? 1 : M.lines === 'all' ? .42 : 0) : 0) : h ? 1 : l.bad ? 1 : M.tight && !M.mark ? (M.tight.has(l.a) && M.tight.has(l.b) ? 1 : 0) : 0; if (dragging && !direct) al = Math.min(al, .12); if (M.lines === 'none' && !l.bad) al = 0;
        const c = l.bad ? theme.red : !l.strict && (direct || h) ? theme.co : up || (h && l.b === hov) ? theme.blue : dn || h ? theme.green : M.focus !== null && B.t === M.focus ? theme.blue : M.focus !== null && A.t === M.focus ? theme.green : theme.soft;
        if (al > 0) L.lane = lane++ % 6; L.lane = L.lane || 0; L.al2 = al; L.r2 = (L.on && (direct || h)) || l.bad ? .024 : L.on ? .013 : .01; L.m.material.uniforms.tint.value.set(c); L.m.material.uniforms.dash.value = l.strict ? 0 : 1; L.m.renderOrder = 400; if (L.on && !L.was) L.grow = 0; L.was = L.on; }
      for (const k in lines) if (!keep.has(k)) { scene.remove(lines[k].m); lines[k].m.material.dispose(); lines[k].back.material.dispose(); delete lines[k]; }
    }

    // ---- motion
    const face = V(), eye = V(), toCam = V(), run = V(), mid = V();
    const way = Array.from({length: 40}, () => V()), tmp = V(), tmp2 = V(), q0 = new T3.Quaternion(), tilt = new T3.Quaternion();
    let holdLines = false, tick = 0; const endRaw = [V(), V(), V(), V()], endWant = V();
    // Lines are laid out as seen from where the view starts, never from where the camera has been dragged to. Turning, tilting or zooming must not move a line.
    const lineCam = cam.clone();
    const REST = .14, showLines = c => { if (c === lineC) return; lineC = c; if (M && !M.sel) syncLines(); };
    function step(dt, now) { let live = false; const on = x => { if (x) live = true; }; tick++; if (hoverC !== lineC) { live = true; lineWait += dt; away += dt; if (lineWait >= REST) showLines(hoverC); else if (lineC && away >= REST) showLines(null); } else away = 0;
      // How quickly the camera follows: at once while it is dragged or zoomed, a slow glide when the view changes by itself.
      const ct = C.fast ? .09 : now - zoomAt < 500 ? .12 : .42; on(damp(C, 'px', still.matches ? 0 : parX, .5, dt)); on(damp(C, 'py', still.matches ? 0 : parY, .5, dt));
      on(damp(C, 'yaw', goal.yaw + user.yaw, ct, dt)); on(damp(C, 'pitch', clamp(goal.pitch + user.pitch, -.25, 1.2), ct, dt)); on(damp(C, 'dist', goal.dist / user.zoom, ct, dt)); for (const k of ['x', 'y', 'z']) on(damp(C, k, goal[k], .42, dt)); on(damp(C, 'ux', user.x, ct, dt)); on(damp(C, 'uy', user.y, ct, dt)); for (const k of ['l', 'r', 't', 'b']) on(damp(C, k, inset[k], .36, dt));
      const yaw = C.yaw + C.px * .05, pitch = C.pitch - C.py * .03, right = tmp.set(Math.cos(yaw), 0, -Math.sin(yaw)); tmp2.set(C.x, C.y, C.z).addScaledVector(right, C.ux); tmp2.y += C.uy;
      cam.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(C.dist).add(tmp2); cam.lookAt(tmp2);
      const fw = Math.max(60, W - C.l - C.r), fh = Math.max(60, HT - C.t - C.b); cam.aspect = fw / fh; cam.setViewOffset(fw, fh, -C.l, -C.t, W, HT); cam.updateMatrixWorld();
      applyRank(); let low = 0; for (const t in panels) low = Math.min(low, panels[t].to.y - PH / 2 * Math.abs(Math.cos(panels[t].to.rx))); const floor = C.floor === undefined ? C.floor = low : (on(damp(C, 'floor', low, .4, dt)), C.floor - .05), lastT = M.terms[M.terms.length - 1];
      for (const t in panels) { const p = panels[t], hov = hoverT === +t && M.focus !== +t && !dragging || (dragging && dragging.over === +t); for (const k of ['x', 'y', 'z', 'ry', 'rx', 's']) on(damp(p, k, p.to[k], .4, dt)); on(damp(p, 'o', p.o2, .3, dt)); on(damp(p, 'lift', hov ? 1 : 0, .2, dt));
        p.g.position.set(p.x, p.y + p.lift * .1, p.z + p.lift * .5); p.g.rotation.set(p.rx, p.ry * (1 - p.lift * .3), 0); p.g.scale.setScalar(p.s * (1 + p.lift * .015)); p.g.updateMatrixWorld();
        p.slab.material.opacity = ((theme.dark ? .42 : .5) + .46 * (plan && plan.Q ? 1 - clamp(open * 1.6, 0, 1) : 0)) * p.o * (p.t % 1 ? .6 : 1); p.rim.material.opacity = .5 * p.o; p.head.material.opacity = p.o;
        p.foot.visible = M.view !== 'flat' || M.focus !== null; p.foot.position.set(p.g.position.x, floor, p.g.position.z); p.foot.rotation.set(-Math.PI / 2, 0, p.g.rotation.y); const lie = clamp(-p.rx / 1.5, 0, 1); p.foot.scale.set(PW * (1.35 + .25 * lie), 1.5 + lie * PH * 1.1, 1); p.foot.material.opacity = (theme.dark ? .7 : .3) * p.o * clamp(1 - (p.y - PH / 2 * Math.abs(Math.cos(p.rx)) - floor) * .12, .25, 1) * (+t === lastT ? 1 + lie * .6 : clamp(1 - lie * 1.6, 0, 1)); }
      for (const id in tiles) { const T = tiles[id], p = T.p, hov = hoverC === id && !dragging; if (T.wait > 0) { T.wait -= dt; live = true; if (T.fresh) { T.g.visible = T.shade.visible = false; continue; } } T.fresh = false; T.g.visible = T.shade.visible = true;
        on(damp(T, 'lx', T.tx, .34, dt)); on(damp(T, 'ly', T.ty, .34, dt)); on(damp(T, 'k', T.tk, .34, dt)); on(damp(T, 'sq', T.sq2, .34, dt)); on(damp(T, 'dim', T.dim2, .26, dt)); on(damp(T, 'up', hov ? 1 : T.ring2 ? .8 : T.pop || 0, .18, dt));
        const d = dragging && dragging.id === id ? dragging : null; tmp.set(T.lx, T.ly, .05 + T.up * LIFT).applyMatrix4(p.g.matrixWorld); q0.copy(p.g.quaternion); let sc = T.k * p.s * (1 + T.up * SWELL);
        if (d) { live = true; tmp2.set((d.x / W) * 2 - 1, 1 - (d.y / HT) * 2, .5).unproject(cam).sub(cam.position).normalize(); const depth = C.dist * .86; tmp2.multiplyScalar(depth).add(cam.position); const e = 1 - Math.exp(-dt * 22); d.vx += ((tmp2.x - T.g.position.x) - d.vx) * e; T.g.position.lerp(tmp2, e); E.set(0, clamp(d.vx * .5, -.5, .5), clamp(-d.vx * .25, -.2, .2)); tilt.setFromEuler(E); q0.copy(cam.quaternion).multiply(tilt); T.g.quaternion.slerp(q0, e); T.g.scale.lerp(tmp2.setScalar(T.k * (d.chip ? .01 : 1.08)), e); T.shade.visible = false; }
        else { if (T.u < 1 && !(T.wait > 0)) { T.u = Math.min(1, T.u + dt / .62); live = true; } const u = T.u, e = u < .5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2; if (u < 1) { T.g.position.lerpVectors(T.from, tmp, e); T.g.position.z += Math.sin(Math.PI * e) * 2.4; T.g.quaternion.copy(T.fq).slerp(q0, e); } else { T.g.position.copy(tmp); T.g.quaternion.copy(q0); } T.g.scale.set(sc, sc * T.sq, sc);
          T.shade.visible = u >= .98; tmp.set(T.lx + .03, T.ly - .06 - T.up * .05, .022).applyMatrix4(p.g.matrixWorld); T.shade.position.copy(tmp); T.shade.quaternion.copy(q0); T.shade.scale.set(sc * (1 + T.up * .05), sc * T.sq * (1 + T.up * .05), 1); T.shade.material.opacity = (1 - T.dim) * (theme.dark ? .7 : .34) * p.o; }
        const dm = Math.min(1, T.dim + (1 - p.o)); T.cur.copy(T.base).lerp(theme.flatC, dm * .9); if (T.done && !T.dim2) T.cur.lerp(theme.flatC, .45); if (p.rx < -.01) T.cur.multiplyScalar(Math.max(.82, 1 + p.rx * .2)); T.body.material.color.copy(T.cur); T.face.material.opacity = 1 - T.dim * .72; T.pip.material.opacity = d ? 0 : 1 - T.dim * .8; T.pip.renderOrder = T.face.renderOrder; T.body.material.emissive.copy(T.cur).multiplyScalar(T.up * .12); T.g.updateMatrixWorld(); }
      eye.set(Math.sin(goal.yaw) * Math.cos(goal.pitch) * goal.dist + goal.x, Math.sin(goal.pitch) * goal.dist + goal.y, Math.cos(goal.yaw) * Math.cos(goal.pitch) * goal.dist + goal.z); lineCam.aspect = cam.aspect; lineCam.setViewOffset(fw, fh, -C.l, -C.t, W, HT); lineCam.position.copy(eye); lineCam.lookAt(goal.x, goal.y, goal.z); lineCam.updateMatrixWorld();
      if (holdLines) { let off = 0; for (const t in panels) { const p = panels[t]; off = Math.max(off, Math.abs(p.x - p.to.x), Math.abs(p.y - p.to.y), Math.abs(p.z - p.to.z), Math.abs(p.ry - p.to.ry), Math.abs(p.s - p.to.s)); } if (off < .1) holdLines = false; else live = true; } const flow = !still.matches && now < flowUntil; if (flow) live = true;
      for (const k in lines) { const L = lines[k], A = tiles[L.l.a], B = tiles[L.l.b], U = L.m.material.uniforms; if (!A || !B || holdLines) { L.m.visible = false; continue; } on(damp(L, 'al', plan && plan.Q ? L.al2 * clamp(open * 3 - 2, 0, 1) : L.al2, .2, dt)); on(damp(L, 'r', L.r2, .2, dt)); L.hd = 0; if (L.al2 > 0) on(damp(L, 'grow', 1, .45, dt)); L.m.visible = L.al > .01 && L.grow > .02 && A.g.visible && B.g.visible; if (!L.m.visible) continue;
        if (A.u < 1 || B.u < 1 || dragging && (dragging.id === A.id || dragging.id === B.id)) { L.m.visible = false; L.grow = 0; live = true; continue; }
        const pa = A.p, pb = B.p, ia = M.terms.indexOf(A.t), ib = M.terms.indexOf(B.t), tier = Math.round((pb.to.y - pa.to.y) / (PH + .4)) && M.focus === null && M.view !== 'stack' ? 1 : 0, flat2d = M.focus === null && M.view === 'flat', g = flat2d ? PW / 2 + .07 + L.lane * .022 : PW / 2 + (M.focus === null ? .25 : .2), Y = PH / 2 + .16 + L.lane * .05, z = .07, s = ib > ia ? 1 : -1, ka = A.k * (1 + A.up * SWELL), kb = B.k * (1 + B.up * SWELL), sa = s * .97 * ka, eb = (s > 0 && B.lv ? BAR + (1.02 - BAR) * L.hd : 1.02) * kb, at = (i, p, x, y, up = 0) => way[i].set(x, y, z + up * LIFT).applyMatrix4(p.g.matrixWorld); let n;
        // Same semester: out the right side and back in. Next door: straight through the gap. Anything further: over or under every panel between.
        if (ia === ib) { at(0, pa, A.lx + .97 * ka, A.ly, A.up); at(1, pa, g + .06, A.ly); at(2, pb, g + .06, B.ly); at(3, pb, B.lx + 1.02 * kb, B.ly, B.up); n = 4; }
        else if (Math.abs(ia - ib) === 1 && !tier) { at(0, pa, sa, A.ly, A.up); at(1, pa, s * g, A.ly); at(2, pb, -s * g, B.ly); at(3, pb, -s * eb, B.ly, B.up); n = 4; }
        else if (flat2d) {
        if (!tier) { const top = L.way !== 'u', v = (top ? 1 : -1) * Y, mid = []; for (let i = ia + s; i !== ib; i += s) if (Math.abs(ib - ia) < 9 || i === ia + s || i === ib - s || M.terms[i] === M.focus || i % 2) mid.push(panels[M.terms[i]]); n = 0; at(n++, pa, sa, A.ly, A.up); at(n++, pa, s * g, A.ly); for (const m of mid) { at(n++, m, -s * g, v); at(n++, m, s * g, v); } at(n++, pb, -s * g, B.ly); at(n++, pb, -s * eb, B.ly, B.up); }
        else { const top = tier ? pb.to.y > pa.to.y : A.ly + B.ly > -.5, va = top ? 1 : -1, vb = tier ? -va : va, yy = tier ? PH / 2 + .22 + L.lane * .015 : Y; at(0, pa, sa, A.ly, A.up); at(1, pa, s * g, A.ly); at(2, pa, s * g, va * yy); at(3, pb, -s * g, vb * yy); at(4, pb, -s * g, B.ly); at(5, pb, -s * eb, B.ly, B.up); n = 6; } }
        // Further away: a straight run in front of the panels. It follows the row of panels and not the angle of each one, so it stays straight from any side.
        else if (!tier && L.route) { n = 0; at(n++, pa, sa, A.ly, A.up); at(n++, pa, s * g, A.ly); const R = L.route, T = M.terms;
          R.forEach(([t, y]) => { const m = panels[t]; if (!m) return; const i = T.indexOf(t), a = panels[T[i - 1]], b = panels[T[i + 1]]; run.set(b.x - a.x, b.y - a.y, b.z - a.z).multiplyScalar(s).normalize(); face.set(-run.z * s, 0, run.x * s).normalize(); const hw = (PW / 2 + .06) * m.s, px = Math.cos(m.ry), pz = -Math.sin(m.ry), deep = Math.abs(px * face.x + pz * face.z) * hw + (M.focus === null ? .32 : .42), wide = Math.abs(px * run.x + pz * run.z) * hw + (M.focus === null ? .26 : .22);
            if (L.way === 'o' || L.way === 'u') { const e = L.way === 'o' ? 1 : -1; const flat = M.focus === null && M.view === 'flat', two = flat && M.terms.some(t => Math.abs(panels[t].to.y - m.to.y) > 1), step = two ? Math.min(.07, .45 / (L.tiers || 1)) : flat ? Math.min(.17, 1.9 / (L.tiers || 1)) : .22; mid.set(m.x, m.y + e * (PH / 2 + (two ? .2 : flat ? .4 : .85) + L.tier * step) * m.s, m.z + (flat ? .07 : 0)); way[n++].copy(mid).addScaledVector(run, -wide); way[n++].copy(mid).addScaledVector(run, wide); return; }
            if (L.way === 'b' || L.way === 'f') { const ya = pa.y + A.ly * pa.s, yb = pb.y + B.ly * pb.s, f = Math.abs(i - ia) / Math.abs(ib - ia); mid.set(m.x, L.way === 'f' ? m.y + y * m.s : ya + (yb - ya) * f, m.z).addScaledVector(face, L.way === 'f' ? .4 : -deep - .9 - L.tier * .25); for (const e of [-wide, wide]) { const w = way[n++].copy(mid).addScaledVector(run, e); if (L.way === 'f') { toCam.copy(eye).sub(w).normalize(); w.addScaledVector(toCam, (deep + 1.15 + L.tier * .25) / Math.max(.4, toCam.dot(face))); } } return; }
            mid.set(m.x, m.y + y * m.s, m.z); toCam.copy(eye).sub(mid).normalize(); const up = deep / Math.max(.4, toCam.dot(face)), slip = up * toCam.dot(run); mid.addScaledVector(toCam, up); way[n].copy(mid).addScaledVector(run, -wide * (n === 2 && M.focus === null ? .78 : 1) - slip); if (n === 2) { const back = tmp.copy(way[1]).sub(way[2]).dot(run); if (back > -.12) way[1].addScaledVector(run, -back - .12); } n++; way[n++].copy(mid).addScaledVector(run, wide - slip); }); at(n++, pb, -s * g, B.ly); at(n++, pb, -s * eb, B.ly, B.up);
          if ((L.way === 'f' || L.way === 'b') && n > 5) { const ends = [1, 2, n - 3, n - 2]; ends.forEach((i, j) => endRaw[j].copy(way[i])); const X = v => tmp.copy(v).project(lineCam).x, g0 = X(way[1]), g1 = X(way[n - 2]), d = Math.sign(g1 - g0) || 1, pad = Math.min(.012, Math.abs(g1 - g0) * .08), trim = (i, j, x, t, e, o, own) => { const side = d * (j > i ? 1 : -1); if (side * (X(way[i]) - x) >= 0) return;
              // Bring that corner in toward its panel only as far as needed, and stop at a clear gap. The gap has to hold from every angle, not just the starting one.
              const m4 = panels[t].g.matrixWorld, I = v1.copy(way[i]).applyMatrix4(M4.copy(m4).invert()), sg = L.way === 'f' ? 1 : -1, ex = clamp(I.x, -PW / 2 - .16, PW / 2 + .16), hi0 = sg * I.z, put = z => way[i].set(ex + (I.x - ex) * clamp((z - GAP) / (hi0 - GAP), 0, 1), I.y, sg * z).applyMatrix4(m4); let lo = GAP, hi = hi0; if (hi <= lo) return;
              for (let q = 0; q < 10; q++) { const c = (lo + hi) / 2; put(c); if (side * (X(way[i]) - x) >= 0) lo = c; else hi = c; } put(lo);
              // Still swinging back over its own class? Then do not step out so far before turning.
              const a = X(way[e]), b = X(way[o]), w = X(way[i]), most = L.way === 'f' ? .9 : own; if (side * (w - a) < 0 && Math.abs(a - b) > 1e-5) way[e].lerp(way[o], clamp((w - a) / (b - a), 0, most)); }; trim(2, 3, g0 + d * pad, R[0][0], 1, 0, .5); trim(n - 3, n - 4, g1 - d * pad, R[R.length - 1][0], n - 2, n - 1, .5);
            // The pull at each end can switch on or off while panels are still moving into place, and a corner used to jump to its new spot in one frame. Ease only the pull, so the corner glides there and the line still follows its panels exactly.
            const snap = L.easeN !== n || L.easeAt !== tick - 1 || still.matches, k = 1 - Math.exp(-dt / .09); if (!L.ease) L.ease = [V(), V(), V(), V()]; L.easeN = n; L.easeAt = tick;
            ends.forEach((i, j) => { endWant.copy(way[i]).sub(endRaw[j]); const e = L.ease[j]; if (snap) e.copy(endWant); else { e.lerp(endWant, k); if (e.distanceToSquared(endWant) > 1e-6) live = true; else e.copy(endWant); } way[i].copy(endRaw[j]).add(e); }); } } // never double back on screen at either end
        else { const top = tier ? pb.to.y > pa.to.y : A.ly + B.ly > -.5, va = top ? 1 : -1, vb = tier ? -va : va, yy = tier ? PH / 2 + .36 + L.lane * .045 : Y; at(0, pa, sa, A.ly, A.up); at(1, pa, s * g, A.ly); at(2, pa, s * g, va * yy); at(3, pb, -s * g, vb * yy); at(4, pb, -s * g, B.ly); at(5, pb, -s * eb, B.ly, B.up); n = 6; }
        U.len.value = wire(U.p.value, way.slice(0, n), .13, L.r * (.6 + 7.9 * L.hd)); U.head.value = wire.head; U.fat.value = 1 + 2.2 * L.hd; U.r.value = L.r; U.grow.value = L.grow; U.alpha.value = L.al; L.back.material.uniforms.alpha.value = L.al * (L.way === 'b' ? .48 : .2); U.glow.value = flow && L.on ? Math.min(1, (flowUntil - now) / 1500) : 0; U.flow.value = now * .00055 % 1000; L.m.material.depthWrite = false; }
      return live;
    }
    // Where a line ends when the class it runs to shows its tier bar. The outer edge of the bar is 1.143 from the middle of the class, so the line stops a little short of it and the bar is what it points at.
    // A class the mouse is on grows a little, and its bar comes out to 1.18, which is why this is not closer. With Tiers on, with no bar on that class, or coming in from the other side, a line ends at the edge of the class, 1.02.
    // A class lifts off its panel and grows a little when the mouse is on it, when it is picked, and when it is tied to the one that is picked. LIFT is how far and SWELL is how much.
    // The two ends of a line use the same numbers, so a line leaves from and arrives at the class where it really is, lifted, and not the spot on the panel under it.
    const M4 = new THREE.Matrix4(), v1 = V(), GAP = .8, BAR = 1.2, LIFT = .16, SWELL = .045;
    function settle() { for (let i = 0; i < 90; i++) step(.05, 0); }
    function wake(s) { awake = Math.max(awake, performance.now() + s * 1000); if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
    // Resolution. The picture is drawn with every pixel the screen has. There is one exception: while the camera is being turned, slid or zoomed on a computer that cannot keep that smooth,
    // it is drawn with fewer pixels, and redrawn with all of them the moment it comes to rest. Hovering, picking a class and every other motion are always at full resolution, so the picture never flickers between the two.
    // pace() is told how long each frame took while the camera was driven. A run of frames under about 42 a second lowers the resolution a step, down to 6 tenths. If the lowest step is no quicker than full was,
    // resolution is not what holds the frames back (a browser saving battery draws 30 a second whatever is drawn), so it goes back to full for good. Quick frames bring it back up, waiting twice as long each time.
    let lowered = false, capped = false, avg = 16, was = 0, beat = 16;
    function pace(gap) { if (capped || !(gap > 0 && gap < 400)) return; frames++; slow += ((gap > 24 ? 1 : 0) - slow) * .1; avg += (gap - avg) * .1; quick = gap < 20 ? quick + gap : 0; if (frames < 12) return;
      const floor = FULL * .6, again = () => { slow = quick = frames = 0; };
      if (slow > .7) { if (dpr > floor + .01) { was = was || avg; dpr = Math.max(floor, dpr * .85); again(); } else if (was && frames >= 24) { if (avg > was * .88) { capped = true; dpr = FULL; } was = 0; again(); } }
      else if (slow < .15) { was = 0; if (dpr < FULL && quick > 3000 * 2 ** Math.min(tries, 5)) { tries++; dpr = Math.min(FULL, dpr / .85); again(); } } }
    const sizeTo = r => { if (R.getPixelRatio() !== r) R.setPixelRatio(r); };
    function frame(now) { raf = 0; if (document.hidden || !M) return; const gap = now - last, dt = clamp(gap / 1000, .001, .05), f = full(); last = now; if (f !== FULL) { FULL = dpr = f; capped = false; } if (gap > 0 && gap < 400) beat += (gap - beat) * .1;
      // driven: the mouse is held down and moving the view or a class, or the view was zoomed in the last half second
      const driven = !!(down && down.moved) || now - zoomAt < 500; if (driven) lowered = true; sizeTo(lowered ? dpr : FULL); const live = step(dt, now); R.render(scene, cam); if (driven) pace(gap);
      if (live || now < awake) { raf = requestAnimationFrame(frame); return; }
      // The picture has stopped. If it was drawn with fewer pixels to keep up, draw it once more with all of them.
      lowered = false; if (R.getPixelRatio() !== FULL) { sizeTo(FULL); R.render(scene, cam); } if (hooks.rest) hooks.rest(); }
    document.addEventListener('visibilitychange', () => wake(.2));

    // ---- pointer
    const pt = new Map(); let down = null, pinch = 0; const box = () => canvas.getBoundingClientRect();
    function hit(x, y, kind) { const b = box(); cam.updateMatrixWorld(); ray.setFromCamera({x: (x - b.left) / b.width * 2 - 1, y: 1 - (y - b.top) / b.height * 2}, cam);
      const list = kind === 'tile' ? Object.values(tiles).filter(T => T.g.visible && !(dragging && dragging.id === T.id)).map(T => T.body) : Object.values(panels).map(p => p.pick), h = ray.intersectObjects(list)[0]; return h ? {v: kind === 'tile' ? h.object.userData.id : h.object.userData.t, d: h.distance} : null; }
    function under(x, y) { const a = hit(x, y, 'tile'), p = hit(x, y, 'panel'); return a && (!p || a.d < p.d + .3) ? {id: a.v} : p ? {t: p.v} : null; }
    // The lines of a class show once the mouse has rested on it for a moment (REST, counted in step). Sweeping the mouse across classes shows none.
    // They used to start drawing the instant the mouse touched a class, so crossing a column put up to 16 half drawn lines on screen at once and they flashed.
    // They leave the same way, a moment after the mouse does, so a hand that wobbles on the edge of a class does not make them blink.
    const setHover = (c, t, x, y) => { if (c !== hoverC || t !== hoverT) { if (c !== hoverC) lineWait = 0; hoverC = c; hoverT = t; wake(.5); } hooks.hover(c, x, y); };
    canvas.addEventListener('pointerdown', e => { if (!M) return; ptrKind = e.pointerType; if (open < .85) { setOpen(1); return; } try { canvas.setPointerCapture(e.pointerId); } catch (x) {} pt.set(e.pointerId, [e.clientX, e.clientY]); C.fast = true;
      if (pt.size === 2) { const [a, b] = [...pt.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]) / user.zoom; if (dragging) cancel(); down = null; return; }
      down = {x: e.clientX, y: e.clientY, u: under(e.clientX, e.clientY), yaw: user.yaw, pitch: user.pitch, ux: user.x, uy: user.y, pan: e.shiftKey || e.button === 2 || M.view === 'flat' && M.focus === null, touch: e.pointerType === 'touch'}; });
    canvas.addEventListener('pointermove', e => { if (!M) return; const x = e.clientX, y = e.clientY, b = box(); if (pt.has(e.pointerId)) pt.set(e.pointerId, [x, y]);
      if (pt.size === 2) { const [p, q] = [...pt.values()]; user.zoom = clamp(Math.hypot(p[0] - q[0], p[1] - q[1]) / pinch, ZOOM[0], ZOOM[1]); zoomAt = performance.now(); return wake(.3); }
      if (!down) { if (e.pointerType === 'mouse') { parX = (x - b.left) / b.width * 2 - 1; parY = (y - b.top) / b.height * 2 - 1; if (open < 1) { const g = Math.hypot(e.movementX || 0, e.movementY || 0); setOpen(open + Math.min(g, 60) / 420); if (open < .85) { canvas.style.cursor = 'default'; return; } } const u = under(x, y); canvas.style.cursor = u ? 'pointer' : 'grab'; setHover(u && u.id || null, u && u.t !== undefined ? u.t : u && u.id ? M.by[u.id].t : null, x, y); wake(.4); } return; }
      const dx = x - down.x, dy = y - down.y; if (!down.moved && Math.hypot(dx, dy) < (down.touch ? 10 : 5)) return; down.moved = true;
      if (down.u && down.u.id && hooks.can(down.u.id)) { if (!dragging) { setHover(null, null); dragging = {id: down.u.id, x: 0, y: 0, vx: 0, over: null}; canvas.style.cursor = 'grabbing'; hooks.dragStart(dragging.id); syncLines(); }
        dragging.x = x - b.left; dragging.y = y - b.top; const chip = hooks.chipAt(x, y), p = chip === null ? hit(x, y, 'panel') : null; dragging.over = p ? p.v : null; dragging.chip = chip !== null; hooks.dragMove(x, y, chip ?? dragging.over, chip !== null); wake(.3); }
      else if (down.touch && M.focus !== null) { user.x = -dx * .006; down.swipe = dx; wake(.3); }
      else if (down.pan) { const k = 2 * Math.tan(cam.fov * Math.PI / 360) * C.dist / Math.max(60, HT - C.t - C.b); user.x = down.ux - dx * k; user.y = down.uy + dy * k; canvas.style.cursor = 'grabbing'; wake(.3); }
      else { user.yaw = clamp(down.yaw - dx * .0045, -1.15, 1.15); user.pitch = clamp(down.pitch + dy * .004, -.35, .95); canvas.style.cursor = 'grabbing'; wake(.3); } });
    function spotAt(t, id, x, y) { const p = panels[t]; if (!p) return null; const b = box(); cam.updateMatrixWorld(); ray.setFromCamera({x: (x - b.left) / b.width * 2 - 1, y: 1 - (y - b.top) / b.height * 2}, cam); const h = ray.intersectObject(p.pick)[0]; if (!h) return null; const n = Math.max(6, M.cs.filter(c => c.t === +t && c.id !== id).length + 1), pitch = (PH - HEAD - .16) / n; return clamp(Math.floor((PH / 2 - HEAD - .1 - p.g.worldToLocal(h.point.clone()).y) / pitch), 0, n - 1); }
    function cancel() { if (!dragging) return; const T = tiles[dragging.id]; land(T); dragging = null; hooks.dragEnd(null, null); syncLines(); wake(1); }
    function land(T) { if (!T) return; T.from.copy(T.g.position); T.fq.copy(T.g.quaternion); T.u = .25; T.wasDrag = true; }
    function up(e) { pt.delete(e.pointerId); if (pt.size) return; C.fast = false; const d = down; down = null; canvas.style.cursor = 'grab'; if (e.type === 'pointercancel') return cancel(); if (!d) return;
      if (dragging) { const id = dragging.id, chip = hooks.chipAt(e.clientX, e.clientY), to = chip ?? dragging.over, spot = chip === null && to !== null ? spotAt(to, id, e.clientX, e.clientY) : null; keepOpen = true; land(tiles[id]); dragging = null; hooks.dragEnd(id, to, spot); if (tiles[id]) tiles[id].wasDrag = false; syncLines(); return wake(1); }
      if (d.swipe) { user.x = 0; wake(1); if (Math.abs(d.swipe) > 45) hooks.flip(d.swipe < 0 ? 1 : -1); return; } if (d.moved) return;
      if (d.u && d.u.id) hooks.pick(d.u.id); else hooks.panel(d.u ? d.u.t : null); }
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('pointerleave', () => { if (!down) { parX = parY = 0; setHover(null, null); wake(.6); } });
    let wheelOff; canvas.addEventListener('wheel', e => { e.preventDefault(); if (!M) return; zoomAt = performance.now(); user.zoom = clamp(user.zoom * Math.exp(-clamp(e.deltaY, -120, 120) * .0016), ZOOM[0], ZOOM[1]); if (user.zoom <= 1) { user.x *= .8; user.y *= .8; } else { const b = box(), k = 2 * Math.tan(cam.fov * Math.PI / 360) * C.dist / HT, s = -clamp(e.deltaY, -120, 120) * .0016; user.x += (e.clientX - b.left - W / 2) * k * s; user.y -= (e.clientY - b.top - HT / 2) * k * s; } wake(.6); }, {passive: false});
    canvas.addEventListener('dblclick', () => { Object.assign(user, {yaw: 0, pitch: 0, zoom: 1, x: 0, y: 0}); wake(1); });
    // A computer can drop the graphics at any time (sleep, a weak card, too many tabs). Wait for it to come back, rebuild what lived on the card, and only speak up if it does not.
    let gone = 0; canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); clearTimeout(gone); gone = setTimeout(() => hooks.lost(true), 2500); });
    canvas.addEventListener('webglcontextrestored', () => { clearTimeout(gone); light(); scene.traverse(o => { for (const m of [].concat(o.material || [])) { for (const k of ['map', 'alphaMap', 'envMap']) if (m[k] && m[k].image) m[k].needsUpdate = true; m.needsUpdate = true; } }); R.setSize(W, HT, false); hooks.lost(false); wake(1); });

    return {at(x, y) { const h = hit(x, y, 'panel'); return h ? +h.v : null; }, update, wake, resize(w, h, i) { if (!w || !h) return; const ch = w !== W || h !== HT, first = W === 1; W = w; HT = h; inset = i; if (first) Object.assign(C, i); if (ch) R.setSize(w, h, false); if (M) { const P = layout(); for (const t in P) if (panels[t]) panels[t].to = P[t]; if (ch) { step(.001, 0); R.render(scene, cam); } wake(.8); } },
      paintHeads() { for (const t in panels) paintHead(panels[t]); wake(.4); }, nudge(yaw, zoom) { user.yaw = clamp(user.yaw + yaw, -1.15, 1.15); user.zoom = clamp(user.zoom * zoom, ZOOM[0], ZOOM[1]); wake(1); },
      screen(id) { const T = tiles[id]; if (!T) return null; const v = T.g.position.clone().project(cam), b = box(); return [b.left + (v.x + 1) / 2 * b.width, b.top + (1 - v.y) / 2 * b.height]; },
      // For tests: the picture painted on a tile's face, as the canvas it was drawn on.
      facePic(id) { const T = tiles[id], im = T && T.face.material.map && T.face.material.map.image; return im && im.toDataURL ? im.toDataURL('image/png') : null; },
      // For tests: the picture painted on a panel's header, as the canvas it was drawn on.
      headPic(t) { const p = panels[t], im = p && p.head.material.map && p.head.material.map.image; return im && im.toDataURL ? im.toDataURL('image/png') : null; },
      panelScreen(t) { const p = panels[t]; if (!p) return null; const v = p.g.position.clone().project(cam), b = box(); return [b.left + (v.x + 1) / 2 * b.width, b.top + (1 - v.y) / 2 * b.height]; },
      open: setOpen, reset() { Object.assign(user, {yaw: 0, pitch: 0, zoom: 1, x: 0, y: 0}); wake(1); }, stats: () => ({dpr, full: FULL, drawn: R.getPixelRatio(), capped, fps: Math.round(1000 / beat), card, reach: goal.dist / C.dist, calls: R.info.render.calls, textures: R.info.memory.textures, geometries: R.info.memory.geometries, lines: Object.keys(lines).length, zoom: user.zoom}),
      // For tests: where every line showing runs right now, and a way to move time forward one frame.
      // For the tests. How each line on screen ends. x and y are in the units of the class it runs to, measured from the middle of that class, so 1.2 is just short of the tier bar
      // and 1.02 is the edge of the class. bar says whether that class shows its tier bar on the side the line comes in. hd is 0 for a blunt cap and 1 for an arrowhead.
      // z is how far the end is in front of or behind that class, in the same units, so it stays near 0 when the class lifts off its panel. x0 and z0 are the same for the start of the line and the class it leaves. up and up0 are how far each class is lifted, 0 to 1.
      // wide, before and tip say what the shader will decide about the end piece, worked out in the same 32 bit numbers the graphics chip uses. from and at are two points on screen along the last straight stretch.
      ends() { const f = Math.fround, out = {}, b = box(), spot = v => { v.project(cam); return [b.left + (v.x + 1) / 2 * b.width, b.top + (1 - v.y) / 2 * b.height]; }; for (const k in lines) { const L = lines[k], U = L.m.material.uniforms, B = tiles[L.l.b]; if (!L.m.visible || L.al <= .02 || !B) continue;
        const P = U.p.value, e = P[N - 1], q = P[N - 4], here = B.g.worldToLocal(new T3.Vector3(e.x, e.y, e.z)), A = tiles[L.l.a], there = A.g.worldToLocal(new T3.Vector3(P[0].x, P[0].y, P[0].z)), len = f(U.len.value), lim = f(f(U.head.value) + f(SLACK)), left = i => f(len - f(P[i].w));
        out[k] = {to: L.l.b, bar: B.pip.visible && here.x < 0, x: here.x, y: here.y, z: here.z, x0: there.x, z0: there.z, up: B.up, up0: A.up, hd: L.hd, fat: U.fat.value, head: U.head.value, r: U.r.value, grow: U.grow.value, alpha: U.alpha.value, wide: left(N - 2) < lim, before: !(left(N - 3) < lim), tip: left(N - 1) === 0, span: Math.hypot(e.x - q.x, e.y - q.y, e.z - q.z), from: spot(new T3.Vector3(q.x, q.y, q.z)), at: spot(new T3.Vector3(e.x, e.y, e.z))}; } return out; },
      paths() { const out = {}; for (const k in lines) { const L = lines[k]; if (L.m.visible && L.al > .05) out[k] = L.m.material.uniforms.p.value.map(v => [v.x, v.y, v.z]); } return out; }, tick(dt) { step(dt, performance.now()); }, pace,
      // For tests: every place a line passes through the glass of a panel in 3D.
      cuts() { const a = V(), b = V(), out = []; for (const k in lines) { const L = lines[k]; if (!L.m.visible) continue; const P = L.m.material.uniforms.p.value; for (const t in panels) { const M4 = panels[t].g.matrixWorld.clone().invert(); for (let i = 1; i < N; i++) { a.set(P[i - 1].x, P[i - 1].y, P[i - 1].z).applyMatrix4(M4); b.set(P[i].x, P[i].y, P[i].z).applyMatrix4(M4); if ((a.z + .03) * (b.z + .03) >= 0) continue; const f = (a.z + .03) / (a.z - b.z), x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f; if (Math.abs(x) < PW / 2 && Math.abs(y) < PH / 2) { out.push(k + ' through ' + t + ' @' + x.toFixed(2) + ',' + y.toFixed(2) + ' seg' + (P[i].w / P[N - 1].w).toFixed(2)); break; } } } } return out; },
      // For tests: every place a line covers a class it does not belong to. depth is how far into the tile it gets, 0 to 1.
      ways() { const o = {f: 0, o: 0, u: 0, b: 0}; for (const L of Object.values(lines)) if (L.al2 > 0 && L.route && (L.l.a === M.sel || L.l.b === M.sel)) o[L.way]++; return o; },
      vis() { return Object.values(lines).filter(L => L.m.visible && L.al > .02).length; },
      crossings() { const q = V(), out = []; for (const k in lines) { const L = lines[k]; if (!L.m.visible) continue; const P = L.m.material.uniforms.p.value; for (const id in tiles) { if (id === L.l.a || id === L.l.b) continue; const T = tiles[id], c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => V(x * .72, y * H * .8, .096).applyMatrix4(T.g.matrixWorld).project(cam)); let deep = 0; for (let i = 1; i < N; i++) for (let j = 0; j < 4; j++) { const f = j / 4; q.set(P[i - 1].x + (P[i].x - P[i - 1].x) * f, P[i - 1].y + (P[i].y - P[i - 1].y) * f, P[i - 1].z + (P[i].z - P[i - 1].z) * f).project(cam); const side = (a, b) => ((b.x - a.x) * (q.y - a.y) - (b.y - a.y) * (q.x - a.x)), e = [0, 1, 2, 3].map(n => side(c[n], c[(n + 1) % 4])); if (e.every(x => x > 0)) deep = Math.max(deep, 2 * Math.min(e[0] / (e[0] + e[2]), e[2] / (e[0] + e[2]))); } if (deep > .12) out.push(k + ' over ' + id + ' ' + deep.toFixed(2)); } } return out; },
      face: id => tiles[id] && tiles[id].face.material.map ? tiles[id].face.material.map.uuid : null,
      // For tests: how far a tile has stepped back, how strongly its words show, and how far it has lifted off its panel.
      look(id) { const T = tiles[id]; return T ? {dim: T.dim, words: T.face.material.opacity, up: T.up} : null; },
      color: col, settle() { for (let i = 0; i < 90; i++) step(.05, 0); R.render(scene, cam); }, snapshot() { step(.001, performance.now()); R.render(scene, cam); return canvas.toDataURL('image/png'); }};
  }
  return {create, FAM, outline};
})();
