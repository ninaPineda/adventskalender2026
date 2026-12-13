// Tag 14: Rudolfs Stall. Prüft die Rechenwege, die Reihenfolge, die Karte
// und dass im Bild wirklich so viele Dinge hängen, wie der Code verlangt.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

(async () => {
  const r = await import('../tage/scripts/stall-rules.js');
  const html = read('tage/stall.html'), js = read('tage/scripts/stall.js');

  // Zahlenschlösser: genau eine Lösung, und sie passt zu dem, was man sieht.
  const solutions = [];
  for (let m = 0; m < 10; m++) for (let a = 0; a < 10; a++) for (let k = 0; k < 10; k++) {
    if (m * 3 === 12 && a + m === 11 && k * m === 8) solutions.push(`${a}${k}${m}`);
  }
  assert.deepEqual(solutions, [r.CODES.kiste]);
  assert.match(js, /symbols: \['apfel', 'keks', 'moehre'\]/);
  const minutes = 9 * 60 + 40 + 2 * 60 + 35;
  assert.equal(`${Math.floor(minutes / 60)}${minutes % 60}`, r.CODES.schrank);
  assert.match(js, /\+ 2 Std\. 35 Min\./);
  assert.match(js, /rotate\(290 150 150\)/, 'kleiner Zeiger auf 9:40');
  assert.match(js, /rotate\(240 150 150\)/, 'großer Zeiger auf 9:40');
  for (const [name, count] of Object.entries(r.COUNTS)) {
    const seen = html.match(new RegExp(`<use href="#${name}"[^>]*>`, 'g')) || [];
    assert.equal(seen.length, count, `${name}: Anzahl im Stall`);
  }
  assert.equal(String(r.COUNTS.glocke * r.COUNTS.hufeisen * r.COUNTS.laterne), r.CODES.truhe);

  // Karte: Unter allen Wegen gibt es genau einen, der beide Regeln einhält.
  const good = [];
  (function walk(route) {
    const last = route.at(-1);
    if (last === r.GOAL) { if (r.checkRoute(route).ok) good.push(route); return; }
    for (const id of Object.keys(r.PLACES)) if (!route.includes(id) && r.legLength(last, id)) walk([...route, id]);
  })([r.START]);
  assert.deepEqual(good, [r.ROUTE]);
  assert.equal(r.checkRoute(r.ROUTE).total, 960);
  assert.equal(r.checkRoute(['dorf', 'lulea', 'sundsvall', 'stockholm']).problem, 'leg');
  assert.equal(r.checkRoute(['dorf', 'oulu', 'vaasa', 'turku', 'stockholm']).problem, 'total');
  assert.equal(r.checkRoute(['dorf', 'lulea']).problem, 'incomplete');

  // Einmal komplett durchspielen.
  const state = r.normalizeState();
  assert.equal(r.finishStep(state, 'heu'), false, 'ohne Heugabel kein Heu');
  assert.equal(r.finishStep(state, 'tuer'), false);
  assert.equal(r.tryCode(state, 'kiste', '000'), false);
  r.finishStep(state, 'gabel');
  assert.equal(r.useOn('gabel', 'heu'), 'heu');
  assert.equal(r.useOn('gabel', 'tuer'), undefined);
  r.finishStep(state, 'heu');
  assert.equal(r.tryCode(state, 'kiste', '724'), true);
  assert.deepEqual(r.inventory(state), ['lampeLeer', 'batterien', 'zettelLinks']);
  assert.equal(r.combine('batterien', 'lampeLeer'), 'lampe');
  assert.equal(r.combine('batterien', 'zettelLinks'), undefined);
  r.finishStep(state, 'lampe');
  assert.equal(r.useOn('schwarzlicht', 'kalender'), 'kalender');
  r.finishStep(state, 'kalender');
  assert.equal(r.tryCode(state, 'schrank', '1215'), true);
  assert.equal(r.combine('zettelRechts', 'zettelLinks'), 'zettel');
  r.finishStep(state, 'zettel');
  assert.equal(r.tryCode(state, 'truhe', '126'), true);
  assert.deepEqual(r.inventory(state), ['karte', 'schluessel']);
  assert.equal(r.finishStep(state, 'tuer'), false, 'erst die Route, dann die Tür');
  assert.equal(r.finishStep(state, 'route'), true);
  assert.equal(r.finishStep(state, 'tuer'), true);
  assert.deepEqual(r.inventory(state), []);

  // Gespeicherter Stand: bleibt erhalten, Unsinn wird verworfen.
  assert.deepEqual(r.normalizeState(JSON.parse(JSON.stringify(state))).done.sort(), [...state.done].sort());
  assert.deepEqual(r.normalizeState({ version: 1, done: ['tuer', 'lampe', 'gabel', 'quatsch'] }).done, ['gabel']);
  assert.deepEqual(r.normalizeState(null).done, []);

  // Sterne nach Zeit.
  for (const [time, stars] of [[0, 10], [60, 10], [61, 9], [180, 6], [181, 5], [210, 5], [210.9, 5], [211, 4], [240, 4], [241, 3], [330, 1], [9999, 1]]) assert.equal(r.starsForTime(time), stars, `${time} s`);
  assert.equal(r.normalizeState({ version: 1, done: [], seconds: 42 }).seconds, 42);
  assert.equal(r.normalizeState({ version: 1, done: [], seconds: 'x' }).seconds, 0);

  // Hinweise und Wiederherstellung nennen dieselbe Lösung.
  const hint = JSON.parse(read('hints.json'))['14'][2];
  for (const part of ['724', '12:15', '126', '960 km', ...r.ROUTE.map(id => r.PLACES[id].name)]) assert.ok(hint.includes(part), `Hinweis 3 ohne ${part}`);
  assert.equal(JSON.parse(read('solutions.json'))['14'][0][0], `🗺️ ${r.routeText()}`);

  // Im Chat führt jede Antwort zurück in den Videoanruf.
  const { setupDay } = await import('../tage/scripts/14.js');
  const said = [];
  const game = setupDay({ appendBubble: text => said.push(text), readState: () => ({}) });
  assert.equal(game.handleAnswer('Was muss ich tun?'), true);
  assert.equal(game.handleAnswer('Die Route ist fertig'), true);
  assert.match(said[0], /Videoanruf/);
  assert.match(said[1], /Kartenkiste/);
  assert.match(read('tage/content/14.html'), /href="stall\.html"/);
  console.log('OK: unique lock codes, matching picture counts, one valid route, full play-through, saved state and chat.');
})().catch(error => { console.error(error); process.exit(1); });
