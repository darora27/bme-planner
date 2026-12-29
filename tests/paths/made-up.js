// Made up files for the upload tests. No real student, no real grades. Never put a real transcript here (rule 3 in CLAUDE.md).
// The transcript has the same shape as the ones in tests/test-transcript.js, which follow Georgia Tech's unofficial transcript.

const SEASON = { F: 'Fall', S: 'Spring', U: 'Summer' };
// A fourth part is the transcript's repeat mark, the letter after the quality points: I counts, A counts in the GPA and earns nothing, E is left out.
const row = ([code, hours, grade, mark]) => `${code} Georgia Tech-Atlanta * US Some Title ${grade} ${hours}.000 0.00${mark ? ' ' + mark : ''}`;

// ap: [[code, hours]]   terms: [[season, year, [[code, hours, grade]]]]   now: [season, year, [[code, hours]]]
// earned: the hours the transcript's own total line gives, for a test where they are not the plain sum (a class passed twice earns its hours once).
function transcript({ ap = [], terms = [], now, earned }) {
  const passed = earned ?? terms.flatMap(t => t[2]).filter(c => !/^[WF]$/.test(c[2])).reduce((sum, c) => sum + c[1], 0);
  return 'Unofficial Academic Transcript Name Test Student Major and Department Biomedical Engineering, Dept/ Biomedical Engineering Minor '
    + ' TRANSFER CREDIT ACCEPTED BY INSTITUTION 202305: *Advanced Placement Subject Course Title Grade Credit Hours Quality Points R '
    + ap.map(([code, hours]) => `${code} Some Title T ${hours}.000 0.00`).join(' ')
    + ' Attempt Hours Current Term 0.000 INSTITUTION CREDIT '
    + terms.map(([s, year, list]) => `Term: ${SEASON[s]} ${year} Major Biomedical Engineering Subject Course Campus Level Title Grade Credit Hours ${list.map(row).join(' ')} Term Totals Current Term 12.000 12.000 3.50`).join(' ')
    + ` TRANSCRIPT TOTALS Total Institution ${passed}.000 ${passed}.000 ${passed}.000 ${passed}.000 86.00 3.58 `
    + (now ? `COURSE(S) IN PROGRESS Term: ${SEASON[now[0]]} ${now[1]} ${now[2].map(([code, hours]) => `${code} Georgia Tech-Atlanta * US Some Title ${hours}.000`).join(' ')}` : '');
}

// A sophomore: AP credit for one math class, a normal first fall, a spring with one withdrawal, and a third semester under way.
const SOPHOMORE = transcript({
  ap: [['MATH 1551', 2]],
  terms: [
    ['F', 2025, [['CHEM 1211K', 4, 'A'], ['MATH 1552', 4, 'A'], ['MATH 1553', 2, 'B'], ['ENGL 1101', 3, 'A'], ['BMED 1000', 1, 'A']]],
    ['S', 2026, [['PHYS 2211', 4, 'C'], ['CS 1301', 3, 'A'], ['ENGL 1102', 3, 'A'], ['MATH 2551', 4, 'W']]],
  ],
  now: ['F', 2026, [['BMED 2110', 3], ['MATH 2551', 4]]],
});

// The same words as a one page PDF, built by hand so no PDF file has to live in the project (.gitignore blocks them on purpose).
function pdf(text) {
  const lines = []; let line = '';
  for (const word of text.split(/\s+/)) { if ((line + ' ' + word).length > 95) { lines.push(line); line = word; } else line = line ? line + ' ' + word : word; }
  if (line) lines.push(line);
  const safe = s => s.replace(/[\\()]/g, c => '\\' + c);
  const stream = 'BT /F1 9 Tf 36 756 Td 12 TL ' + lines.map(l => `(${safe(l)}) Tj T*`).join(' ') + ' ET';
  const parts = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let out = '%PDF-1.4\n'; const at = [];
  parts.forEach((p, i) => { at.push(out.length); out += `${i + 1} 0 obj\n${p}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${parts.length + 1}\n0000000000 65535 f \n` + at.map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('');
  out += `trailer\n<< /Size ${parts.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}

module.exports = { transcript, pdf, SOPHOMORE };
