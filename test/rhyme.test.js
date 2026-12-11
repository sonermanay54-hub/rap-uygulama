// Kafiye motoru testleri: node test/rhyme.test.js
const fs = require('fs'), path = require('path');
const R = require('../rhyme.js');
R.loadCMU(fs.readFileSync(path.join(__dirname, '../data/cmudict.txt'), 'utf8'));

const pass = s => s >= R.THRESHOLD;
const cases = [
  // [dil, kelimeler, beklenen, kontrol]
  ['tr', ['elimde', 'direk'], 'Red', r => !pass(r.score)],
  ['tr', ['ezgi', 'deli'], 'Red', r => !pass(r.score)],
  ['tr', ['yarış', 'atış', 'satış'], 'Tam (90-100)', r => r.score >= 90 && r.type.startsWith('Tam')],
  ['tr', ['elli', 'eski', 'bezdi'], 'Asonans + ritim (75-90)', r => r.score >= 75 && r.score <= 90 && r.type.startsWith('Asonans + ritim')],
  ['en', ['through', 'rough'], 'Red', r => !pass(r.score)],
  ['en', ['through', 'blue'], 'Perfect (95-100)', r => r.score >= 95 && r.type.startsWith('Tam')],
  ['en', ['coat', 'rope'], 'Slant (75-90)', r => r.score >= 75 && r.score <= 90 && r.type.startsWith('Yarım')],
  ['en', ['hacky sack', 'cracker jack'], 'Multisyllabic', r => pass(r.score) && r.multi],
];
let ok = 0, total = 0;
for (const [lang, words, want, check] of cases) {
  const pairs = [];
  for (let i = 0; i < words.length; i++) for (let j = i + 1; j < words.length; j++) pairs.push([words[i], words[j]]);
  let all = true;
  const out = pairs.map(([a, b]) => { const r = R.score(a, b, lang); const good = check(r); all = all && good; return `${a} / ${b}: ${r.score} ${r.type}${r.detail ? ' (' + r.detail + ')' : ''}`; });
  total++; if (all) ok++;
  console.log(`${all ? 'GEÇTİ ' : 'KALDI '} [${lang}] ${words.join(' / ')}  beklenen: ${want}\n        ${out.join('\n        ')}`);
}
console.log(`\n${ok}/${total} test geçti`);
process.exitCode = ok === total ? 0 : 1;
