// Tag 23: Schaltkasten. Eindeutige Lösung, Kosten, Speicherstand, Chat und Hinweise.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

(async () => {
  const r = await import('../tage/scripts/tor-rules.js');
  const settings = Array.from({ length: 64 }, (_, i) => Array.from({ length: 6 }, (_, k) => (i >> k) & 1));
  const signature = broken => settings.map(s => r.lamps(s, broken).map(Number).join('')).join();

  // Von allen 66 Paaren zeigt nur das echte dieses Lampenverhalten.
  const target = signature(r.BROKEN), same = [];
  for (let a = 1; a <= 12; a++) for (let b = a + 1; b <= 12; b++) if (signature([a, b]) === target) same.push([a, b]);
  assert.deepEqual(same, [r.BROKEN]);
  // Ist eins getauscht, bleibt das andere eindeutig.
  assert.equal(new Set(r.CABLES.map(c => signature([c.id]))).size, 12);

  assert.deepEqual(r.lamps(r.START, r.BROKEN), [false, false], 'Am Anfang ist alles dunkel');
  assert.deepEqual(r.lamps(r.START, []), [true, true]);
  // Von Hand nachgerechnet: B nach rechts speist Schiene Y über Kabel 4, links geht über 6 und 9 an.
  assert.deepEqual(r.lamps([1, 1, 1, 0, 0, 1], r.BROKEN), [true, false]);
  assert.deepEqual(r.lamps([1, 1, 1, 1, 0, 1], r.BROKEN), [true, true]);

  // Schneiden geht nicht zurück, danach muss ein neues Kabel rein.
  let s = r.newState();
  const lit = [1, 1, 1, 0, 0, 1];
  assert.deepEqual(r.lampsNow({ ...s, switches: lit, cut: 6 }), [false, false], 'ein durchgeschnittenes Kabel leitet nicht');
  assert.equal(r.insert(s), null);
  assert.equal(r.cut(s, 13), null);
  s = r.cut(s, 5);
  assert.equal(r.cut(s, 7), null, 'erst das neue Kabel einsetzen');
  const wrong = r.insert(s);
  assert.equal(wrong.result, 'wrong');
  assert.equal(wrong.state.cut, null);
  assert.equal(r.cut(wrong.state, 5), null, 'dasselbe Kabel kostet nur einmal');
  assert.equal(r.stillBroken(wrong.state).length, 2, 'es bleiben immer genug neue Kabel');
  s = r.insert(r.cut(wrong.state, 7)).state;
  assert.ok(!r.isDone(s));
  s = r.insert(r.cut(s, 2)).state;
  assert.ok(r.isDone(s));
  assert.equal(r.mark(r.newState(), 3, 'ok').marks[3], 'ok');
  assert.deepEqual(r.mark(r.mark(r.newState(), 3, 'ok'), 3, 'ok').marks, {});
  assert.deepEqual(r.flip(r.newState(), 0).switches, [0, 0, 1, 0, 0, 1]);
  assert.deepEqual(r.START, [1, 0, 1, 0, 0, 1]);

  // Gespeicherter Stand wird geprüft.
  assert.deepEqual(r.normalizeState(null), r.newState());
  assert.deepEqual(r.normalizeState({ version: 1, switches: [2], fixed: [7, 7, 3], wrong: [2, 5, 99], marks: { 4: 'ok', 5: 'x' }, cut: 7, seen: true }),
    { version: 1, switches: r.START, fixed: [7], wrong: [5], marks: { 4: 'ok' }, cut: null, seen: true });
  assert.equal(r.normalizeState({ version: 1, cut: 9 }).cut, 9);

  const [a, b] = r.BROKEN;
  const hints = JSON.parse(read('hints.json'))[23];
  assert.equal(hints[2], `Tausch Kabel ${a} und Kabel ${b}.`);
  assert.ok(a <= 4 && b >= 5 && b <= 8, 'Hinweis 2 stimmt');
  assert.deepEqual(JSON.parse(read('solutions.json'))[23], [[`⚡ Kabel ${a} und ${b} getauscht`]]);

  const html = read('tage/tor.html'), js = read('tage/scripts/tor.js'), chat = read('tage/content/23.html');
  assert.ok(js.includes(`⚡ Kabel ${a} und ${b} getauscht`));
  for (const [, id] of js.matchAll(/el\('(\w+)'\)/g)) assert.match(html, new RegExp(`id="${id}"`), `Element ${id} fehlt`);
  assert.match(chat, /href="tor\.html"/);
  assert.ok(js.includes(`CHAT_VERSION = '${chat.match(/data-chat-version="([^"]+)"/)[1]}'`));
  assert.match(js, /Schneesturm.*Noch 1 Tag/);
  assert.match(read('app.js'), /freddi: \[[^\]]*\b23\b/);
  const tokens = read('tokens.css'), css = read('tage/tor.css');
  assert.ok(!/#[\da-f]{3,8}\b/i.test(css), 'Farben stehen in tokens.css');
  for (const [, name] of css.matchAll(/var\((--[\w-]+)/g)) assert.ok(tokens.includes(`${name}:`), `${name} fehlt in tokens.css`);

  const { setupDay } = await import('../tage/scripts/23.js');
  const bubbles = [], realTimeout = global.setTimeout;
  global.setTimeout = fn => fn();
  const game = setupDay({ appendBubble: t => bubbles.push(t), readState: () => ({ tor: { version: 1, fixed: [7] } }) });
  assert.equal(game.handleAnswer('Kabel 2'), true);
  global.setTimeout = realTimeout;
  assert.match(bubbles[0], /Eins fehlt noch/);
  console.log('OK: Schaltkasten mit genau einer Lösung (2 und 7), Kosten, Speicherstand, Chat und Hinweisen.');
})().catch(error => { console.error(error); process.exit(1); });
