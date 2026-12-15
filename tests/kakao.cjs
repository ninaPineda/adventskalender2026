// Tag 16: Die Kakao-Ringleitung hat genau eine kleinste Lösung (V7 und V12),
// und Freddi antwortet auf falsche Ventile passend.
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
  // Jedes Rohrstück hängt an bekannten Punkten, und jeder Punkt ist verbunden.
  for (const [a, b] of [...net.PIPES, ...Object.values(net.VALVES), ...net.CHECK_VALVES]) assert.ok(net.NODES[a] && net.NODES[b], `${a}-${b}`);
  assert.equal(net.simulate([]).leaking, true);
  assert.equal(net.simulate([7]).leaking, true, 'Ohne V12 läuft der Ausgleichsbehälter aus');
  assert.equal(net.simulate([12]).leaking, true);
  assert.deepEqual(net.simulate([4, 12]).dry, ['Schreinerei'], 'V11 ist zu, die Schreinerei hängt nur am Ring');

  const { judge } = await import(path.join(root, 'tage/scripts/16.js'));
  assert.equal(judge([7, 12]).solved, true);
  assert.equal(judge([12, 7, 11]).solved, true, 'Ein schon geschlossenes Ventil zu nennen schadet nicht');
  assert.match(judge([7]).reply, /spritzt immer noch/);
  assert.match(judge([4, 12]).reply, /Schreinerei kein Kakao/);
  assert.match(judge([2, 7, 12]).reply, /weniger/);
  assert.match(judge([14]).reply, /gibt es auf meinem Plan nicht/);
  assert.match(judge([11]).reply, /schon zu/);

  const html = fs.readFileSync(path.join(root, 'tage/content/16.html'), 'utf8');
  assert.match(html, /assets\/day-16\/kakaoleitung\.png/);
  assert.ok(fs.existsSync(path.join(root, 'assets/day-16/kakaoleitung.png')));
  const hints = JSON.parse(fs.readFileSync(path.join(root, 'hints.json'), 'utf8'))[16];
  assert.equal(hints.length, 3);
  assert.match(hints[2], /V7/);
  assert.match(hints[2], /V12/);
  console.log('OK: day 16 has one smallest valve set (V7, V12) and Freddi answers fitting.');
})().catch(error => { console.error(error); process.exit(1); });
