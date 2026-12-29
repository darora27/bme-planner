// The board page. Plain JavaScript and no library, like the planner.
//
// It keeps two copies of the records: what is in the folder (disk) and what the forms have changed (draft). Nothing is sent anywhere until Review,
// and nothing is written until Save. The server (tools/board.js) does every check. This file only draws the forms and shows what the server says.
// Everything from a record is put on the page as text, never as markup.
(() => {
  const token = document.querySelector('meta[name="board-token"]').content, main = document.getElementById('bd-main'), said = document.getElementById('bd-said');
  let disk = null, draft = null, info = null, view = {name: 'home'};

  // ---------- small helpers
  const copy = o => JSON.parse(JSON.stringify(o)), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  // Make an element. Words are added as text, so nothing typed into a record can turn into markup.
  function el(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) { if (v === false || v == null) continue; if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'value') e.value = v; else e.setAttribute(k, v === true ? '' : v); }
    for (const kid of kids.flat()) if (kid != null && kid !== false) e.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    return e;
  }
  // Fill an element with these, leaving out anything that is not there.
  const put = (node, ...kids) => node.replaceChildren(...kids.flat(3).filter(k => k != null && k !== false));
  const btn = (words, go, cls) => el('button', {type: 'button', class: cls || 'bd-btn', onclick: go}, words);
  const link = (words, go) => btn(words, go, 'bd-lnk');
  async function api(name, body) {
    const r = await fetch('/api/' + name, {method: body ? 'POST' : 'GET', headers: {'X-Board': token, ...(body ? {'Content-Type': 'application/json'} : {})}, body: body ? JSON.stringify(body) : undefined});
    return r.json();
  }
  const day = s => { const d = new Date(s + 'T12:00:00'); return isNaN(d) ? s : d.toLocaleDateString('en-US', {month: 'long', day: 'numeric', year: 'numeric'}); };
  const site = s => { try { return new URL(s).hostname.replace(/^www\./, ''); } catch (e) { return s; } };
  const classes = () => [...draft.bme.required, ...draft.bme.depth], find = code => classes().find(c => c.code === code);
  const was = code => [...disk.bme.required, ...disk.bme.depth].find(c => c.code === code);
  const changed = () => !same(draft, disk), sent = () => ({bme: draft.bme, notes: draft.notes, ratings: draft.ratings, seen: info.seen});

  // Show a screen. The heading gets the focus, so a screen reader says where it is and the keyboard starts at the top.
  function go(v) { view = v; draw(); main.focus(); window.scrollTo(0, 0); }
  function draw() { put(main, SCREENS[view.name](view)); }
  const head = (title, sub) => el('div', {class: 'bd-head'}, el('h1', {}, title), sub ? el('span', {}, sub) : null);
  const back = (words, v) => el('p', {class: 'bd-back'}, link('\u2039 ' + words, () => go(v)));

  // ---------- the first screen: what can be changed
  function home() {
    const req = draft.bme.required.length, dep = draft.bme.depth.length, noted = Object.values(draft.notes.classes).filter(n => n.d).length, rated = draft.ratings.rows.filter(r => r.time !== '').length;
    const row = (name, words, v) => v ? el('button', {type: 'button', class: 'bd-row', onclick: () => go(v)}, el('b', {}, name), el('span', {}, words), el('i', {}, 'Open')) : el('div', {class: 'bd-row'}, el('b', {}, name), el('span', {}, words), el('i', {}, 'Not yet'));
    return [
      changed() ? el('div', {class: 'bd-wait'}, el('span', {class: 'bd-sp'}, 'You have changes that are not saved.'), btn('Start over', () => { draft = copy(disk); go({name: 'home'}); }), btn('Review', () => go({name: 'review'}), 'bd-btn bd-go')) : null,
      head('What do you want to change?'),
      el('div', {class: 'bd-rows'},
        row('Classes', `${req} required classes and spots, ${dep} depth electives`, {name: 'classes'}),
        row('Notes', `${noted} classes have a note from the course guide`, {name: 'notes'}),
        row('Ratings', `${rated} classes rated${draft.ratings.when ? ', ' + draft.ratings.when : ''}`, {name: 'ratings'}),
        row('Minors', `${info.minors.detailed} with their own rules, ${info.minors.names} by name`),
        row('Dates', 'Registration, drop and withdraw days'),
        row('Rule numbers', 'The most hours in a term, and the like')),
      el('p', {class: 'bd-h'}, 'Read by a tool'),
      el('div', {class: 'bd-rows'},
        el('div', {class: 'bd-row'}, el('b', {}, 'Class times'), el('span', {}, 'Last read ' + day(info.read.times))),
        el('div', {class: 'bd-row'}, el('b', {}, 'Grade numbers'), el('span', {}, 'Last read ' + info.read.grades))),
      el('p', {class: 'bd-note'}, 'What you save here goes into the project folder on this computer. It is not on the website until the project is published. ', info.canUndo && !changed() ? link('Undo the last save', () => go({name: 'undo'})) : null),
    ];
  }

  // ---------- the list of classes
  function classList(v) {
    const hit = c => { const q = (v.q || '').trim().toLowerCase(); return !q || (c.code + ' ' + c.title).toLowerCase().includes(q); };
    const row = c => el('button', {type: 'button', class: 'bd-row', onclick: () => go({name: 'class', code: c.code})}, el('b', {}, c.code), el('span', {}, c.title || 'Elective spot'), same(c, was(c.code)) ? null : el('em', {}, 'changed'), el('small', {}, 'hrs' in c ? `${c.hrs} ${c.hrs === 1 ? 'hr' : 'hrs'}, semester ${c.std}` : 'Depth elective'));
    const list = el('div', {});
    const fill = () => { const R = draft.bme.required.filter(hit), D = draft.bme.depth.filter(hit); put(list, el('div', {class: 'bd-rows bd-wide'}, R.map(row)), D.length ? el('p', {class: 'bd-h'}, 'Depth electives') : null, el('div', {class: 'bd-rows bd-wide'}, D.map(row)), !R.length && !D.length ? el('p', {class: 'bd-s'}, 'No class by that name.') : null); };
    const box = el('input', {class: 'bd-in', type: 'search', placeholder: 'Find a class', 'aria-label': 'Find a class', value: v.q || '', oninput: e => { v.q = e.target.value; fill(); }});
    fill();
    return [back('Everything', {name: 'home'}), head('Classes'), el('p', {class: 'bd-gap'}, box), list];
  }

  // ---------- one class as a form
  // The classes somebody can type into "has to be finished first". The server has the last word.
  function codeList() { let d = document.getElementById('bd-codes'); if (!d) { d = el('datalist', {id: 'bd-codes'}, Object.entries(info.codes).sort().map(([code, title]) => el('option', {value: code}, title))); document.body.append(d); } return 'bd-codes'; }
  function chips(c, field, name) {
    const wrap = el('div', {class: 'bd-chips'}), old = (was(c.code) || {})[field] || [];
    const fill = () => {
      const box = el('input', {class: 'bd-in', list: codeList(), placeholder: 'Add a class', 'aria-label': 'Add a class to ' + name});
      // A class that was on the list in the folder goes back to the place it had, so taking it out and putting it back changes nothing.
      const add = () => { const code = box.value.trim().toUpperCase().replace(/\s+/g, ' '); if (code && !c[field].includes(code)) { c[field].push(code); c[field] = [...old.filter(x => c[field].includes(x)), ...c[field].filter(x => !old.includes(x))]; fill(); wrap.querySelector('input').focus(); } };
      box.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
      put(wrap, c[field].map(code => el('span', {class: 'bd-chip' + (old.includes(code) ? '' : ' bd-new')}, old.includes(code) ? code : code + ', new', el('button', {type: 'button', 'aria-label': `Take ${code} out`, title: 'Take it out', onclick: () => { c[field] = c[field].filter(x => x !== code); fill(); }}, '\u00d7'))), el('span', {class: 'bd-add'}, box, link('Add', add)));
    };
    fill(); return wrap;
  }
  function classForm(v) {
    const c = find(v.code), spot = 'hrs' in c && !c.title, id = n => 'bd-f-' + n;
    const text = (n, value, set, more) => el('input', {class: 'bd-in', id: id(n), value: value ?? '', oninput: e => set(e.target.value), ...(more || {})});
    // Where it was read and when go on the record together, and only once a link has been typed.
    const src = text('src', c.source, stamp, {type: 'url', placeholder: 'https://'}), on = el('input', {class: 'bd-in bd-md', id: id('on'), type: 'date', max: info.today, value: c.checked || info.today, oninput: () => stamp(src.value)});
    function stamp(s) { if (s.trim()) { c.source = s.trim(); c.checked = on.value || info.today; } else { delete c.source; delete c.checked; } }
    const lab = (n, words) => el('label', {for: id(n)}, words);
    const num = (n, value, set, min, max) => el('input', {class: 'bd-in bd-sm', id: id(n), type: 'number', min, max, step: 1, value, oninput: e => set(e.target.value === '' ? '' : Number(e.target.value))});
    // A space typed at either end of a name or a note is not meant.
    const clean = () => { for (const k of ['title', 'note']) if (typeof c[k] === 'string') c[k] = c[k].trim(); };
    return [
      el('p', {class: 'bd-back'}, link('\u2039 Classes', () => { clean(); go({name: 'classes'}); })), head(c.code, spot ? 'An elective spot. The student picks the class.' : 'hrs' in c ? '' : 'Depth elective'),
      el('div', {class: 'bd-form'},
        spot ? null : [lab('title', 'Name'), text('title', c.title, x => { c.title = x; })],
        // Hours are shown and not changed here. The owner, December 29, 2026: a corrected hour should count "only in new plans and new semesters", and
        // a change of hours is "highly highly unlikely". The planner cannot keep the old hours in a plan that is already saved, so it takes someone who
        // codes. For a spot there is a second reason: the class a student puts in it shows the spot's hours.
        'hrs' in c ? [el('span', {class: 'bd-lab'}, 'Hours'), el('div', {class: 'bd-fixed'}, spot ? `${c.hrs}. The class a student picks shows these hours, so changing them takes someone who codes.`
          : `${c.hrs}. A plan a student already saved has to keep its hours, so changing them takes someone who codes.`)] : null,
        'hrs' in c ? [lab('std', 'Semester in the official plan'), el('div', {}, num('std', c.std, x => { c.std = x; }, 1, 8))] : null,
        spot ? null : [el('span', {class: 'bd-lab'}, 'Has to be finished first'), chips(c, 'before', 'has to be finished first')],
        spot ? null : [el('span', {class: 'bd-lab'}, 'First, or in the same semester'), chips(c, 'with', 'first, or in the same semester')],
        spot ? null : [lab('note', 'Note for students'), text('note', c.note, x => { c.note = x; })],
        [lab('src', 'Where you read this'), src], [lab('on', 'Read on'), el('div', {}, on)]),
      el('div', {class: 'bd-foot'}, el('span', {class: 'bd-s bd-sp'}, 'Any change to a class needs the link to the official page it was read on.'),
        // Cancel puts this class back to what is in the folder.
        btn('Cancel', () => { Object.keys(c).forEach(k => delete c[k]); Object.assign(c, copy(was(v.code))); go({name: 'classes'}); }), btn('Review', () => { clean(); go({name: 'review', from: v}); }, 'bd-btn bd-go')),
    ];
  }

  // ---------- the board's notes about a class
  const WORK = ['Little', 'Some', 'A lot'], KIND = [['', 'Neither'], ['team', 'Team project'], ['lab', 'Lab']];
  function noteList() {
    const name = code => info.codes[code] || (info.codes[Object.keys(info.codes).find(k => k.startsWith(code + '/'))] || '');
    return [back('Everything', {name: 'home'}), head('Notes', 'What a class is like, from the course guide'),
      el('div', {class: 'bd-rows'}, Object.entries(draft.notes.classes).map(([code, n]) => el('button', {type: 'button', class: 'bd-row', onclick: () => go({name: 'note', code})}, el('b', {}, code), el('span', {}, name(code)), same(n, disk.notes.classes[code]) ? null : el('em', {}, 'changed'), el('small', {}, n.d ? `${n.d.length} bullets` : 'No note'))))];
  }
  function pick(name, options, value, set) { const wrap = el('div', {class: 'bd-pick', role: 'group', 'aria-label': name}); const fill = () => put(wrap, options.map(([v, words]) => el('button', {type: 'button', 'aria-pressed': String(v === value()), onclick: () => { set(v); fill(); }}, words))); fill(); return wrap; }
  function noteForm(v) {
    const n = draft.notes.classes[v.code], list = el('div', {class: 'bd-bul'}), year = el('input', {class: 'bd-in bd-md', id: 'bd-f-g', value: n.g || '', placeholder: 'like 2026-2027', oninput: e => { n.g = e.target.value.trim(); }}), yearRow = el('div', {}, year), yearLab = el('label', {for: 'bd-f-g'}, 'Which guide it is from');
    // A bullet left empty is dropped on the way out, and a note with no bullets left is no note, so it has no guide either.
    const tidy = () => { if (n.d) n.d = n.d.map(x => x.trim()).filter(Boolean); if (n.d && !n.d.length) { delete n.d; delete n.g; } };
    // A note that was there keeps its guide when it is written again. A class that never had a note gets an empty box: the card credits the note to
    // the guide by name, so the guide is typed by the person who read it and never filled in.
    const fill = () => { const d = n.d || []; yearRow.hidden = yearLab.hidden = !d.length; year.value = n.g || '';
      put(list, d.length ? d.map((s, i) => el('div', {}, el('input', {class: 'bd-in', value: s, maxlength: 110, 'aria-label': 'Bullet ' + (i + 1), oninput: e => { n.d[i] = e.target.value; }}), el('button', {type: 'button', class: 'bd-lnk', 'aria-label': `Take bullet ${i + 1} out`, onclick: () => { n.d.splice(i, 1); if (!n.d.length) { delete n.d; delete n.g; } fill(); }}, 'Take out')))
          : el('div', {class: 'bd-s'}, 'This class has no note. Write one only if the course guide has this class.'),
        d.length < 4 ? el('div', {}, link(d.length ? 'Add a bullet' : 'Write a note', () => { n.d = [...d, '']; if (!n.g) n.g = (disk.notes.classes[v.code] || {}).g || ''; fill(); list.querySelectorAll('input')[d.length].focus(); })) : null); };
    fill();
    return [el('p', {class: 'bd-back'}, link('\u2039 Notes', () => { tidy(); go({name: 'notes'}); })), head(v.code, 'What it is like'),
      el('div', {class: 'bd-form'},
        el('span', {class: 'bd-lab'}, 'The note, two to four short bullets'), list, yearLab, yearRow,
        el('span', {class: 'bd-lab'}, 'Work outside class'), el('div', {}, pick('Work outside class', WORK.map((w, i) => [i, w]), () => n.h, x => { n.h = x; })),
        el('span', {class: 'bd-lab'}, 'It has'), el('div', {}, pick('It has', KIND, () => n.k || '', x => { if (x) n.k = x; else delete n.k; }))),
      el('div', {class: 'bd-foot'}, el('span', {class: 'bd-s bd-sp'}, 'A note says what the class is like, from the course guide. A bullet starts with a capital letter and ends with no period. A rule of the degree, like a grade that is needed, goes on the class with its link.'),
        btn('Cancel', () => { draft.notes.classes[v.code] = copy(disk.notes.classes[v.code]); go({name: 'notes'}); }), btn('Review', () => { tidy(); go({name: 'review', from: v}); }, 'bd-btn bd-go')),
    ];
  }

  // ---------- the ratings
  function ratings(v) {
    const R = draft.ratings;
    // The name shown is the planner's own name for the class. The sheet keeps whatever name was typed into it.
    const box = (r, k, name) => el('select', {'aria-label': `${name} for ${r.code}`, onchange: e => { r[k] = e.target.value; }}, ['', '1', '2', '3', '4', '5'].map(x => el('option', {value: x, selected: String(r[k]) === x}, x || 'none')));
    return [back('Everything', {name: 'home'}), head('Ratings', 'Each from 1 to 5. A class with none shows no rating.'),
      el('div', {class: 'bd-form bd-gap'}, el('label', {for: 'bd-f-by'}, 'Rated by'), el('div', {}, el('input', {class: 'bd-in bd-md', id: 'bd-f-by', value: R.by, oninput: e => { R.by = e.target.value; }})),
        el('label', {for: 'bd-f-when'}, 'When'), el('div', {}, el('input', {class: 'bd-in bd-md', id: 'bd-f-when', value: R.when, oninput: e => { R.when = e.target.value; }}))),
      el('table', {class: 'bd-table'}, el('thead', {}, el('tr', {}, ['Class', 'Name', 'Time', 'Complexity', 'Useful'].map(x => el('th', {scope: 'col', class: x === 'Name' ? 'bd-nm' : null}, x)))),
        el('tbody', {}, R.rows.map(r => el('tr', {}, el('td', {}, r.code), el('td', {class: 'bd-s bd-nm'}, info.codes[r.code] || r.name), el('td', {}, box(r, 'time', 'Time')), el('td', {}, box(r, 'ideas', 'Complexity')), el('td', {}, box(r, 'use', 'Useful')))))),
      el('div', {class: 'bd-foot'}, el('span', {class: 'bd-s bd-sp'}, 'Time is how much it takes, 5 a lot. Complexity is how hard the ideas are. Useful is how useful it is for BME.'),
        btn('Cancel', () => { draft.ratings = copy(disk.ratings); go({name: 'home'}); }), btn('Review', () => go({name: 'review', from: {name: 'ratings'}}), 'bd-btn bd-go')),
    ];
  }

  // ---------- review: the change said back, and the checks
  function review(v) {
    const box = el('div', {}, el('p', {class: 'bd-s'}, 'Checking\u2026'));
    api('check', sent()).then(r => {
      if (view !== v) return;
      if (r.error) return put(box, el('p', {class: 'bd-no'}, r.error));
      const stop = r.problems.length || r.needs.length || (r.plans && !r.plans.ok) || (r.live && !r.live.ok), n = r.changes.length, sum = !n && !stop ? 'Nothing is different from what is in the folder.' : stop ? 'This cannot be saved yet.' : `${n} ${n === 1 ? 'change' : 'changes'}, not saved yet.`;
      said.textContent = sum;
      put(box,
        el('p', {class: 'bd-s bd-gap'}, sum),
        r.problems.map(s => el('p', {class: 'bd-no'}, '\u2717 ' + s)), r.needs.map(s => el('p', {class: 'bd-need'}, s)),
        r.changes.map(x => el('div', {class: 'bd-chg'}, x.text, x.source ? el('small', {}, `Read at ${site(x.source)}, on ${day(x.checked)}`) : null)),
        (r.problems.length ? [] : [el('p', {class: 'bd-ok'}, '\u2713 The official plan still works in order'), el('p', {class: 'bd-ok'}, '\u2713 No class needs itself in a circle'), el('p', {class: 'bd-ok'}, `\u2713 The degree adds up to ${r.hours} hours`)]),
        r.plans ? el('p', {class: r.plans.ok ? 'bd-ok' : 'bd-no'}, (r.plans.ok ? '\u2713 ' : '\u2717 ') + r.plans.text) : null,
        r.plans && r.plans.lines && r.plans.lines.length ? el('ul', {class: 'bd-why'}, r.plans.lines.map(s => el('li', {}, s))) : null,
        r.live ? el('p', {class: r.live.ok ? 'bd-ok' : 'bd-no'}, (r.live.ok ? '\u2713 ' : '\u2717 ') + r.live.text) : null,
        r.live && r.live.lines && r.live.lines.length ? el('ul', {class: 'bd-why'}, r.live.lines.map(s => el('li', {}, s))) : null,
        el('div', {class: 'bd-foot'}, el('span', {class: 'bd-s bd-sp'}, r.changes.some(x => x.kind === 'fact' || x.kind === 'words') ? 'A fact about the degree should be read against the official page by a second person. On this computer that is up to you.' : ''),
          btn('Back', () => go(v.from || {name: 'home'})), n && !stop ? btn('Save to my folder', () => go({name: 'saving'}), 'bd-btn bd-go') : null),
        n && !stop ? el('p', {class: 'bd-note'}, 'Save tries the change on a copy of the project and runs the rule tests there first. That can take a minute or two. Your folder changes only if they all pass.') : null);
    }).catch(e => put(box, el('p', {class: 'bd-no'}, 'The board page is not answering. Is it still running in Terminal?')));
    return [head('Review'), box];
  }

  // ---------- saving, and what it says afterwards
  function saving(v) {
    const box = el('div', {}, el('p', {class: 'bd-s'}, 'Trying it on a copy and running the rule tests. This can take a minute or two\u2026')), top = head('Saving'), name = words => { top.querySelector('h1').textContent = words; };
    api('save', sent()).then(async r => {
      if (r.error) { name('Not saved'); return put(box, el('p', {class: 'bd-no'}, r.error), el('div', {class: 'bd-foot'}, btn('Back', () => go({name: 'review'})))); }
      if (r.ok && !r.nothing) { await load(); name('Saved'); said.textContent = 'Saved to your folder.';
        return put(box, el('p', {class: 'bd-ok bd-big'}, '\u2713 Saved to your folder.'), r.changes.map(x => el('div', {class: 'bd-chg'}, x.text)),
          el('p', {class: 'bd-s'}, `All ${r.ran} rule tests passed on a copy first. ${r.written.length} ${r.written.length === 1 ? 'file' : 'files'} changed: ${r.written.join(', ')}.`),
          el('p', {class: 'bd-note'}, 'It is not on the website yet. It gets there when the project is published.'),
          el('div', {class: 'bd-foot'}, el('span', {class: 'bd-sp'}), btn('Undo', () => go({name: 'undo'})), btn('Done', () => go({name: 'home'}), 'bd-btn bd-go'))); }
      if (r.ok) { name('Nothing to save'); return put(box, el('p', {class: 'bd-s'}, 'Nothing was different, so nothing was saved.'), el('div', {class: 'bd-foot'}, btn('Done', () => go({name: 'home'})))); }
      const failed = r.failed || []; name('Not saved'); said.textContent = 'Not saved. Nothing in your folder changed.';
      put(box, el('p', {class: 'bd-no bd-big'}, '\u2717 Not saved. Nothing in your folder changed.'),
        r.stopped ? el('p', {class: 'bd-s bd-gap'}, 'The save was stopped before the tests finished.') : null,
        (failed.length ? [el('p', {class: 'bd-s bd-gap'}, `${failed.length} of ${r.ran || failed.length} rule tests did not pass on the copy. If the change is true, a test may be holding the old value, and changing that test takes someone who codes. This is what each one said.`), ...failed.flatMap(f => [el('p', {class: 'bd-b'}, f.name), el('div', {class: 'bd-pre'}, f.lines.join('\n'))])] : [...(r.problems || []), ...(r.needs || [])].map(s => el('p', {class: 'bd-no'}, s))),
        el('div', {class: 'bd-foot'}, el('span', {class: 'bd-sp'}), btn('Back to the change', () => go({name: 'review'}), 'bd-btn bd-go')));
    }).catch(e => { name('Not saved'); put(box, el('p', {class: 'bd-no'}, 'The board page stopped answering before the save finished. Look at the Terminal window it runs in.')); });
    return [top, box];
  }
  // Undo cannot be undone, so it says what the last save was and asks first.
  function undoAsk() {
    const last = info.last || {changes: []}, when = last.when ? new Date(last.when) : null;
    return [head('Undo the last save'), el('p', {class: 'bd-s bd-gap'}, when && !isNaN(when) ? `Saved ${when.toLocaleString('en-US', {month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit'})}. This puts the folder back the way it was before:` : 'This puts the folder back the way it was before the last save.'),
      last.changes.map(x => el('div', {class: 'bd-chg'}, x)),
      el('div', {class: 'bd-foot'}, el('span', {class: 'bd-sp'}), btn('Cancel', () => go({name: 'home'})), btn('Put it back', undo, 'bd-btn bd-go'))];
  }
  async function undo() {
    let r; try { r = await api('undo', {}); await load(); } catch (e) { r = {why: 'The board page is not answering. Is it still running in Terminal?'}; }
    go({name: 'done', lines: r.ok ? ['Put back the way it was before the last save.', ...(r.changes || [])] : [r.why || r.error || 'Nothing to undo.']}); said.textContent = r.ok ? 'Put back the way it was before the last save.' : 'Nothing was put back.';
  }
  const done = v => [head('Undo'), v.lines.map((s, i) => el(i ? 'div' : 'p', {class: i ? 'bd-chg' : 'bd-s bd-gap'}, s)), el('div', {class: 'bd-foot'}, el('span', {class: 'bd-sp'}), btn('Done', () => go({name: 'home'}), 'bd-btn bd-go'))];

  const SCREENS = {home, classes: classList, class: classForm, notes: noteList, note: noteForm, ratings, review, saving, undo: undoAsk, done};

  // ---------- start: read what is in the folder
  async function load() { const s = await api('state'); if (s.error) throw new Error(s.error); info = s; disk = {bme: s.bme, notes: s.notes, ratings: s.ratings}; draft = copy(disk); }
  // Leaving with changes that are not saved asks first, the way any page with a form does.
  window.addEventListener('beforeunload', e => { if (draft && changed()) e.preventDefault(); });
  load().then(() => go({name: 'home'})).catch(e => put(main, el('p', {class: 'bd-no'}, 'The records could not be read. ' + e.message)));
})();
