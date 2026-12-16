// Tag 17: Teddy-Linie. Prüft Ablauf, Tempo, Wertung, Sterne und den Zoom-Schutz.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

(async () => {
  const r = await import('../tage/scripts/werkstatt-rules.js');
  const { TEDDIES, Shift } = r;

  // 100 Teddys, jeder kommt schneller als der davor und fährt schneller.
  assert.equal(TEDDIES.length, 100);
  for (let i = 1; i < TEDDIES.length; i++) {
    assert.ok(TEDDIES[i].t > TEDDIES[i - 1].t, `Teddy ${i + 1} kommt nach Teddy ${i}`);
    assert.ok(TEDDIES[i].travel < TEDDIES[i - 1].travel, `Teddy ${i + 1} fährt schneller`);
    if (i > 1) {
      const gap = TEDDIES[i].t - TEDDIES[i - 1].t, before = TEDDIES[i - 1].t - TEDDIES[i - 2].t;
      assert.ok(gap < before + 0.0015, `Abstand vor Teddy ${i + 1} wird kleiner`);
    }
    if (i > 1) assert.ok(!(TEDDIES[i].lane === TEDDIES[i - 1].lane && TEDDIES[i].lane === TEDDIES[i - 2].lane), 'höchstens zweimal dasselbe Band');
  }
  for (let lane = 0; lane < 4; lane++) assert.ok(TEDDIES.filter(t => t.lane === lane).length >= 15, `Band ${lane} kommt oft genug dran`);
  // Schaffbar: Auch auf demselben Band überschneiden sich die Trefferfenster nie.
  const minGap = Math.min(...TEDDIES.slice(1).map((t, i) => t.t - TEDDIES[i].t));
  assert.ok(minGap > 2 * r.HIT_WINDOW + 0.05, 'schnellster Abstand lässt Platz zwischen den Fenstern');
  assert.ok(minGap < 0.4, 'am Ende wird es richtig schnell');
  const duration = TEDDIES.at(-1).t;
  assert.ok(duration > 45 && duration < 75, `eine Schicht dauert ${duration} s`);
  // Alle spielen dieselbe Schicht.
  const again = await import('../tage/scripts/werkstatt-rules.js?zweimal');
  assert.deepEqual(again.TEDDIES, TEDDIES);

  // Sterne: 100 Teddys = 10, sonst auf Zehner abgerundet.
  assert.deepEqual([0, 9, 10, 19, 55, 99, 100].map(r.starsFor), [0, 0, 1, 1, 5, 9, 10]);

  // Perfekt gespielt (mit kleinen Abweichungen) gibt 100.
  let shift = new Shift();
  TEDDIES.forEach((t, i) => assert.equal(shift.press(t.lane, t.t + (i % 2 ? 0.09 : -0.09)).type, 'hit'));
  assert.ok(shift.done);
  assert.equal(shift.hits, 100);

  // Drei Fehler: Die Schicht ist vorbei, der Rest kommt nicht mehr dran.
  shift = new Shift();
  TEDDIES.slice(0, 10).forEach(t => shift.press(t.lane, t.t));
  shift.expire(TEDDIES[12].t + 0.2);
  assert.equal(shift.mistakes, 3);
  assert.ok(shift.out && shift.done, 'nach drei Fehlern ist Schluss');
  assert.equal(shift.text, 'x'.repeat(10) + '---' + 'o'.repeat(87));
  assert.equal(shift.press(TEDDIES[13].lane, TEDDIES[13].t).type, 'ignored');
  assert.equal(r.starsFor(shift.hits), 1);
  assert.ok(r.isOut(shift.text));
  assert.equal(r.normalizeState({ results: shift.text }).results, shift.text);
  // Zwei Fehler sind erlaubt.
  shift = new Shift();
  TEDDIES.forEach((t, i) => { if (i !== 5 && i !== 70) shift.press(t.lane, t.t); });
  shift.expire(1e9);
  assert.ok(shift.done && !shift.out);
  assert.equal(shift.hits, 98);

  // Daneben: zu spät, zu früh, falsches Band.
  shift = new Shift();
  const [a, b] = TEDDIES;
  assert.equal(shift.press(a.lane, a.t - 1).type, 'empty', 'viel zu früh passiert nichts');
  assert.equal(shift.press(a.lane, a.t - 0.2).type, 'early', 'knapp zu früh verdirbt die Jacke');
  assert.equal(shift.results[0], '-');
  const wrongLane = [0, 1, 2, 3].find(l => l !== b.lane && !TEDDIES.slice(1, 6).some(t => t.lane === l && Math.abs(t.t - b.t) < 0.3));
  assert.equal(shift.press(wrongLane, b.t).type, 'empty', 'falsches Band trifft nichts');
  const missed = shift.expire(b.t + r.HIT_WINDOW + 0.01);
  assert.deepEqual(missed, [1], 'Teddy 2 ist ohne Jacke durch');

  // Prellen direkt nach einem Treffer wird ignoriert, auch wenn gleich der nächste Teddy kommt.
  const pair = TEDDIES.findIndex((t, i) => i > 50 && TEDDIES[i + 1]?.lane === t.lane);
  assert.ok(pair > 0);
  shift = new Shift('x'.repeat(pair) + '.'.repeat(100 - pair));
  assert.equal(shift.press(TEDDIES[pair].lane, TEDDIES[pair].t + 0.03).type, 'hit');
  assert.equal(shift.press(TEDDIES[pair].lane, TEDDIES[pair].t + 0.07).type, 'ignored');
  assert.equal(shift.press(TEDDIES[pair].lane, TEDDIES[pair + 1].t).type, 'hit');

  // Wild auf alle Knöpfe hämmern bringt wenig.
  shift = new Shift();
  for (let time = -3; time < TEDDIES.at(-1).t + 1; time += 0.09) shift.press(Math.floor(Math.random() * 4), time);
  shift.expire(1e9);
  assert.ok(shift.out && shift.hits < 20, `Hämmern gibt ${shift.hits} Treffer`);

  // Pause oder Neuladen: Es geht beim ersten offenen Teddy weiter, mit Countdown.
  shift = new Shift();
  TEDDIES.slice(0, 30).forEach(t => shift.press(t.lane, t.t));
  const saved = r.normalizeState({ results: shift.text });
  assert.equal(r.countDone(saved.results), 30);
  assert.equal(r.firstOpen(saved.results), 30);
  const resume = r.resumeTime(saved.results);
  assert.equal(resume, TEDDIES[30].t - TEDDIES[30].travel - r.COUNTDOWN);
  assert.equal(r.normalizeState({ results: 'kaputt' }).results, r.emptyResults());

  // Seite: kein Zoom beim Tippen, Tasten, Chat ohne Hinweise.
  const html = read('tage/werkstatt.html'), css = read('tage/werkstatt.css'), js = read('tage/scripts/werkstatt.js');
  assert.match(html, /user-scalable=no/);
  assert.match(html, /maximum-scale=1/);
  assert.match(css, /touch-action:manipulation/);
  assert.match(css, /\.ws-play \{[^}]*touch-action:none/);
  assert.match(js, /'touchstart', 'touchmove', 'touchend', 'dblclick'/);
  assert.match(js, /gesturestart/);
  assert.match(js, /pointerdown/);
  assert.deepEqual(r.KEYS, { d: 0, f: 1, j: 2, k: 3, 1: 0, 2: 1, 3: 2, 4: 3 });
  assert.match(js, /event\.repeat/);
  for (const id of ['belt', 'play', 'panel', 'go', 'lives', 'pause', 'sound', 'count', 'hits', 'stars', 'reward', 'panelKicker', 'panelTitle', 'panelBody']) {
    assert.match(html, new RegExp(`id="${id}"`), `Element ${id} fehlt`);
  }
  const chat = read('tage/content/17.html');
  assert.match(chat, /href="werkstatt\.html"/);
  assert.match(chat, /data-chat-version="santa-teddy-2"/);
  assert.match(js, /CHAT_VERSION = 'santa-teddy-2'/);
  assert.match(chat, /data-no-hints="[^"]+"/);
  assert.match(chat, /10 Sterne/);
  assert.match(chat, /nur EINEN Versuch/);
  assert.match(chat, /dritten Fehler/);
  assert.match(js, /nur EINEN Versuch/);
  console.log('OK: Teddy-Linie mit 100 Teddys, immer schneller, schaffbar, Sterne, Pause und Zoom-Schutz.');
})().catch(error => { console.error(error); process.exit(1); });
