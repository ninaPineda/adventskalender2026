// Jeder Tag hat genau drei Hinweise, nur Tag 13, 17, 22 und 24 haben absichtlich keine. Fertige Tage haben eigene Hinweise
// (keine Platzhalter, keine kopierten Texte). Die Tagestexte nennen die
// richtigen Preise 1, 3 und 5 Sterne.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

const hints = JSON.parse(read('hints.json'));
const days = Array.from({ length: 24 }, (_, i) => String(i + 1));
assert.deepEqual(Object.keys(hints).sort((a, b) => a - b), days, 'hints.json braucht genau die Tage 1 bis 24');
const WITHOUT_HINTS = ['13', '17', '22', '24'];
for (const day of days) {
  assert.equal(hints[day].length, WITHOUT_HINTS.includes(day) ? 0 : 3, `Tag ${day} hat die falsche Anzahl Hinweise`);
  if (WITHOUT_HINTS.includes(day)) assert.match(read(`tage/content/${day}.html`), /data-no-hints="[^"]+"/, `Tag ${day} muss sagen, dass es keine Hinweise gibt`);
  for (const hint of hints[day]) assert.ok(typeof hint === 'string' && hint.trim().length > 10, `Tag ${day} hat einen leeren Hinweis`);
}

const app = read('app.js');
const chatDays = new Function(app.slice(app.indexOf('const CHAT_DAYS'), app.indexOf('};', app.indexOf('const CHAT_DAYS')) + 2) + 'return CHAT_DAYS;')();
const finished = [...new Set(Object.values(chatDays).flat())];
for (const day of finished) {
  for (const hint of hints[day]) {
    assert.ok(!/platzhalter|weisheit nummer|frag den schneemann/i.test(hint), `Tag ${day} hat noch einen Platzhalter-Hinweis: ${hint}`);
    for (const other of days) if (other !== String(day)) assert.ok(!hints[other].includes(hint), `Tag ${day} und Tag ${other} haben denselben Hinweis`);
  }
}

const gamey = read('tage/gamey.js');
assert.match(gamey, /const HINT_COSTS = \[1, 3, 5\];/);
for (const day of days) {
  const html = read(`tage/content/${day}.html`);
  assert.ok(!/kostet (5|fünf) Sterne/.test(html), `Tag ${day} nennt noch den alten Preis`);
}
console.log('OK: three hints per day, none on days 13, 17, 22 and 24, no placeholder hints on finished days, prices 1, 3 and 5 stars.');
