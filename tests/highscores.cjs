const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const app = read('app.js');
const calculation = app.slice(app.indexOf('const START_POINTS'), app.indexOf('function logScore('));

let minute = 0;
const entry = (name, solved, points) => ({name, solved, points, timestamp: new Date(Date.UTC(2026, 11, 1, 0, minute++)).toISOString()});
const rows = [
  entry('Nina', 0, 10), entry('Nina', 1, 20), entry('Nina', 0, 19), entry('Nina', 0, 16), entry('Nina', 2, 26),
  entry('Papa', 0, 10), entry('Papa', 0, 5), entry('Papa', 0, 0), entry('Papa', '1', '5'), entry('Papa', 'Tag 3', 5),
  entry('<b>Bo', 2, 20), entry('<b>Bo', 0, 19),
  entry('Vierte', 1, 11), entry('test', 5, 999),
];

const context = vm.createContext({Date});
vm.runInContext(calculation, context);
const stars = name => {
  context.rows = rows.filter(row => row.name === name).reverse();
  return JSON.parse(vm.runInContext('JSON.stringify((r => [[...r.days], r.open])(starsPerDay(rows)))', context));
};
assert.deepEqual(stars('Nina'), [[[1, 10], [2, 6]], 0], 'deductions count towards the next solved day');
assert.deepEqual(stars('Papa'), [[[1, -5], [3, 0]], 0], 'a day can end up negative or at zero');
assert.deepEqual(stars('<b>Bo'), [[[2, 10]], -1], 'deductions without a solved day stay open');

(async () => {
  const list = {};
  const page = vm.createContext({
    Date, document: {getElementById: () => list},
    isTestPlayer: name => name === 'test', loadScoreRows: async () => rows,
  });
  const script = [...read('highscores.html').matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
  vm.runInContext(calculation + script, page);
  await new Promise(resolve => setTimeout(resolve));
  const html = list.innerHTML;
  assert.equal((html.match(/class="podium-card /g) || []).length, 3);
  assert(!html.includes('rank-row') && !html.includes('999') && !html.includes('<b>Bo<'));
  // Vierte (11) liegt vor Papa (5): Auf dem Podium stehen Nina, Bo und Vierte.
  const cells = [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map(([, tr]) => [...tr.matchAll(/<t[hd][^>]*>(.*?)<\/t[hd]>/g)].map(m => m[1]));
  assert.deepEqual(cells, [
    ['Spiel', 'Nina', '&lt;b&gt;Bo', 'Vierte'],
    ['Start', '10', '10', '10'],
    ['Tag 1', '10', '–', '1'],
    ['Tag 2', '6', '10', '–'],
    ['Offen', '–', '−1', '–'],
    ['Gesamt', '26', '19', '11'],
  ]);
  console.log('OK: podium with three players and stars per game that add up to the balance.');
})();
