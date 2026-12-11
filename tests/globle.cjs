// Tag 12: Wunschzettel-Globus (Länder raten wie bei Globle).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

(async () => {
  const { COUNTRIES, DISTANCES } = await import('../tage/scripts/globle-data.js');
  const rules = await import('../tage/scripts/globle-rules.js');
  const { ROUNDS, findCountry, guess, emptyState, normalizeState, rankedGuesses, heat } = rules;

  // Daten: jedes Land hat Umriss, Namen und eine Entfernung zu jedem Ziel.
  assert.ok(COUNTRIES.length > 200);
  const keys = new Map();
  for (const country of COUNTRIES) {
    assert.ok(country.shape.length && country.shape.every(polygon => polygon[0].length >= 6), country.id);
    for (const key of country.keys) {
      assert.ok(!keys.has(key), `Name doppelt: ${key}`);
      keys.set(key, country.id);
    }
    for (const round of ROUNDS) assert.ok(Number.isInteger(DISTANCES[round.target][country.id]), country.id);
  }

  // Deutsche und englische Namen, Groß-/Kleinschreibung und Umlaute egal.
  assert.equal(findCountry('schweden').id, 'SWE');
  assert.equal(findCountry('Hong Kong').id, 'HKG');
  assert.equal(findCountry('hongkong').id, 'HKG');
  assert.equal(findCountry('SUEDAFRIKA').id, 'ZAF');
  assert.equal(findCountry('Südafrika').id, 'ZAF');
  assert.equal(findCountry('Großbritannien').id, 'GBR');
  assert.equal(findCountry('USA').id, 'USA');
  assert.equal(findCountry('Atlantis'), null);

  // Entfernungen: Nachbarn 0 km, weit weg viel, Wärme steigt mit Nähe.
  assert.equal(DISTANCES.SWE.NOR, 0);
  assert.equal(DISTANCES.SWE.FIN, 0);
  assert.equal(DISTANCES.HKG.CHN, 0);
  assert.equal(DISTANCES.ZAF.NAM, 0);
  assert.ok(DISTANCES.SWE.DEU < 200 && DISTANCES.SWE.ESP > 1500);
  assert.ok(DISTANCES.HKG.TWN < DISTANCES.HKG.JPN && DISTANCES.HKG.BRA > 15000);
  assert.ok(DISTANCES.ZAF.ZMB < DISTANCES.ZAF.KEN && DISTANCES.ZAF.ISL > 9000);
  assert.ok(heat(0) < heat(500) && heat(500) < heat(5000) && heat(20000) === 1);

  // Spielablauf: drei Zettel nacheinander, falsche und doppelte Tipps.
  const state = emptyState();
  assert.equal(guess(state, 'Atlantis').status, 'unknown');
  assert.deepEqual(state.guesses[0], []);
  assert.equal(guess(state, 'Spanien').status, 'miss');
  const norway = guess(state, 'Norwegen');
  assert.equal(norway.status, 'miss'); assert.equal(norway.km, 0);
  assert.equal(guess(state, 'norwegen').status, 'repeat');
  assert.deepEqual(rankedGuesses(state, 0).map(entry => entry.country.id), ['NOR', 'ESP']);
  assert.equal(guess(state, 'Schweden').status, 'hit');
  assert.equal(state.solved, 1);
  assert.equal(guess(state, 'Schweden').status, 'miss', 'Schweden ist bei Zettel 2 falsch');
  assert.equal(guess(state, 'China').km, 0);
  assert.equal(guess(state, 'Hong Kong').status, 'hit');
  assert.equal(guess(state, 'Südafrika').status, 'hit');
  assert.equal(state.solved, 3);
  assert.equal(guess(state, 'Japan').status, 'done');

  // Gespeicherter Stand: alte oder kaputte Daten starten sauber neu.
  assert.deepEqual(normalizeState(JSON.parse(JSON.stringify(state))), state);
  assert.deepEqual(normalizeState({ version: 0, solved: 3 }), emptyState());
  assert.deepEqual(normalizeState({ version: 1, solved: 9, guesses: [['SWE', 'XXX']] }).guesses[0], ['SWE']);

  // Lösungen, Hinweise, Chat und Bilder passen zusammen.
  const solutions = JSON.parse(read('solutions.json'))['12'];
  ROUNDS.forEach((round, i) => {
    for (const answer of solutions[i]) assert.equal(findCountry(answer)?.id, round.target, answer);
    assert.ok(fs.existsSync(path.join(root, round.image.replace('../', ''))), round.image);
  });
  const hints = JSON.parse(read('hints.json'))['12'];
  assert.match(hints[2], /Schweden.*Hongkong.*Südafrika/);
  const content = read('tage/content/12.html');
  assert.match(content, /href="globus\.html"/);
  assert.match(content, /data-chat-version="santa-globus-1"/);
  assert.match(read('tage/scripts/globus.js'), /'santa-globus-1'/);
  for (let i = 1; i <= 3; i++) assert.match(content, new RegExp(`assets/day-12/zettel_${i}\\.png`));

  // Im Chat führen alle Antworten zum Globus.
  const { setupDay } = await import('../tage/scripts/12.js');
  const bubbles = [];
  const game = setupDay({ appendBubble: (text, sender) => bubbles.push([text, sender]) });
  assert.equal(game.handleAnswer('Schweden'), true);
  assert.match(bubbles[0][0], /Globus/);
  console.log('OK: day twelve country data, distances, three wish lists, saved state and chat link.');
})().catch(error => { console.error(error); process.exit(1); });
