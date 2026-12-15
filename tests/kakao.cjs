// Tag 16: Die Kakao-Ringleitung hat genau eine kleinste Lösung (V7, V10, V12),
// Freddi merkt sich zugedrehte Ventile über mehrere Nachrichten und antwortet passend.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
(async () => {
  const net = await import(path.join(root, 'tage/scripts/kakao-net.js'));
  const open = Object.keys(net.VALVES).map(Number).filter(v => !net.NORMALLY_CLOSED.includes(v));
  const working = [];
  for (let mask = 0; mask < 1 << open.length; mask++) {
    const set = open.filter((_, i) => mask >> i & 1);
    const r = net.simulate(set);
    if (!r.leaking && !r.dry.length) working.push(set);
  }
  const smallest = Math.min(...working.map(s => s.length));
  assert.deepEqual(working.filter(s => s.length === smallest), [net.ANSWER], 'Es darf nur eine kleinste Lösung geben');
  for (const [a, b] of [...net.PIPES, ...Object.values(net.VALVES), ...net.CHECK_VALVES]) assert.ok(net.NODES[a] && net.NODES[b], `${a}-${b}`);
  assert.equal(net.simulate([7, 12]).leaking, true, 'Über die Bodenleitung kommt noch Kakao');
  assert.equal(net.simulate([7, 10]).leaking, true, 'Ohne V12 läuft der Ausgleichsbehälter aus');
  assert.equal(net.simulate([10, 12]).leaking, true);
  assert.deepEqual(net.simulate([7, 12, 8]).dry, ['Puppenstube']);

  const { turnValves } = await import(path.join(root, 'tage/scripts/16.js'));
  // Nacheinander einzeln eingeben zählt zusammen.
  let r = turnValves('V7');
  assert.match(r.reply, /spritzt immer noch/);
  r = turnValves('12', r.closed);
  assert.deepEqual(r.closed, [7, 12]);
  assert.match(r.reply, /spritzt immer noch/);
  r = turnValves('V8', r.closed);
  assert.match(r.reply, /Puppenstube kommt kein Kakao/);
  r = turnValves('V8 auf', r.closed);
  assert.deepEqual(r.closed, [7, 12]);
  assert.match(r.reply, /V8 ist wieder auf/);
  r = turnValves('und noch 10', r.closed);
  assert.equal(r.solved, true);
  // Alles auf einmal, auch mit Text drumherum.
  assert.equal(turnValves('Ventil 12, 10 und 7 zudrehen').solved, true);
  assert.equal(turnValves('V7 V10 V12 V13').solved, true, 'Ein schon geschlossenes Ventil zu nennen schadet nicht');
  assert.match(turnValves('2, 7, 10, 12').reply, /weniger/);
  assert.match(turnValves('V14').reply, /gibt es auf meinem Plan nicht/);
  assert.match(turnValves('V13').reply, /schon zu/);
  assert.deepEqual(turnValves('alles wieder auf', [7, 12]).closed, []);
  assert.equal(turnValves('hallo'), null);

  const html = fs.readFileSync(path.join(root, 'tage/content/16.html'), 'utf8');
  assert.match(html, /assets\/day-16\/kakaoleitung\.png/);
  assert.ok(fs.existsSync(path.join(root, 'assets/day-16/kakaoleitung.png')));
  const hints = JSON.parse(fs.readFileSync(path.join(root, 'hints.json'), 'utf8'))[16];
  assert.equal(hints.length, 3);
  for (const v of ['V7', 'V10', 'V12']) assert.ok(hints[2].includes(v));
  console.log('OK: day 16 has one smallest valve set (V7, V10, V12) and Freddi remembers closed valves.');
})().catch(error => { console.error(error); process.exit(1); });
