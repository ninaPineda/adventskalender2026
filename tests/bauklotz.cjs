// Tag 18: Genau ein gebautes Teil (B) passt zu keiner Zeichnung; falsche Buchstaben kosten einmal 1 Stern.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

const { drawings, built } = JSON.parse(read('assets/day-18/teile.json'));
const views = cubes => {
  const f = {}, r = {}, t = {};
  for (const [x, y, z] of cubes) {
    f[`${x},${z}`] = Math.max(f[`${x},${z}`] ?? -1, y);
    r[`${y},${z}`] = Math.max(r[`${y},${z}`] ?? -1, x);
    t[`${x},${y}`] = Math.max(t[`${x},${y}`] ?? -1, z);
  }
  return [f, r, t].map(v => JSON.stringify(Object.entries(v).sort()));
};
const same = (a, b) => views(a).every((v, i) => v === views(b)[i]);
const matching = Object.fromEntries(Object.entries(built).map(([letter, cubes]) => [letter, Object.keys(drawings).filter(n => same(cubes, drawings[n]))]));
assert.deepEqual(matching, { A: ['3'], B: [], C: ['4'], D: ['1'] });
assert.equal(views(built.B).filter((v, i) => v === views(drawings['2'])[i]).length, 2, 'B weicht nur in einer Ansicht von Teil 2 ab');

const solutions = JSON.parse(read('solutions.json'))['18'];
assert.ok(solutions[0].includes('B'));

const src = read('tage/scripts/18.js').replace(/export /g, '');
let points = 2; const bubbles = [];
const ctx = vm.createContext({ setTimeout: fn => fn(), updatePoints: n => (points + n < 0 ? false : (points += n, true)), savedPlayerName: () => 'Nina', logScore() {} });
vm.runInContext(src + ';this.setupDay = setupDay; this.guessedLetter = guessedLetter;', ctx);
const norm = s => s.toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
const game = ctx.setupDay({ chatLog: {}, saveChat() {}, appendBubble: t => bubbles.push(t), answerMatches: (t, list) => list.some(a => norm(a) === norm(t)), solutions });
assert.equal(game.handleAnswer('Teil B'), false);
assert.equal(game.handleAnswer('Das ist aber schwer'), false);
assert.equal(game.handleAnswer('c'), true); assert.equal(points, 1);
assert.equal(game.handleAnswer('Teil C!'), true); assert.equal(points, 1, 'derselbe Buchstabe kostet nur einmal');
assert.equal(game.handleAnswer('A'), true); assert.equal(points, 0);
assert.equal(game.handleAnswer('D'), true); assert.equal(points, 0, 'ohne Sterne wird nichts abgezogen');
assert.equal(ctx.guessedLetter('Ich glaube A'), null);
assert.match(read('tage/content/18.html'), /falsche Tipp kostet 1 Stern/);
console.log('OK: Tag 18 hat genau ein falsch gebautes Teil (B), falsche Tipps kosten einmal 1 Stern.');
