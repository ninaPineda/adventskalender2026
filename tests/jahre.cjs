// Tag 22: Welches Jahr war das? Fotos, Punkte, Spielstand, Seite und Chat.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

(async () => {
  const r = await import('../tage/scripts/jahre-rules.js');
  const { PHOTOS } = r;
  assert.equal(PHOTOS.length, 10);
  assert.equal(new Set(PHOTOS.map(p => p.year)).size, 10, 'jedes Jahr nur einmal');
  for (const p of PHOTOS) {
    assert.equal(p.year, r.clampYear(p.year));
    for (const key of ['file', 'author', 'license', 'title', 'alt', 'fact']) assert.ok(p[key], `${p.year}: ${key} fehlt`);
    assert.doesNotMatch(p.title + p.alt, /\d{4}/, `${p.year}: vor dem Raten steht kein Jahr da`);
    assert.match(p.license, /^CC/);
  }

  assert.deepEqual([0, 1, 2, 5, 13, 14, 40].map(off => r.pointsFor(1990 - off, 1990)), [100, 100, 94, 76, 28, 22, 0]);
  assert.equal(r.pointsFor(1995, 1990), r.pointsFor(1985, 1990));
  assert.equal(r.starsFor(r.totalPoints(PHOTOS.map(p => p.year))), 10);
  assert.equal(r.starsFor(r.totalPoints(PHOTOS.map(p => p.year + (p.year < 2000 ? 4 : -4)))), 8, 'vier Jahre daneben gibt noch 8 Sterne');
  assert.equal(r.starsFor(0), 1);

  const state = { version: 1, guesses: [1989, 2006, 1970] };
  assert.deepEqual(r.normalizeState(JSON.parse(JSON.stringify(state))), state);
  for (const broken of [undefined, null, {}, { version: 2, guesses: [1990] }, { version: 1, guesses: 'x' }, { version: 1, guesses: [1200] }]) assert.deepEqual(r.normalizeState(broken), { version: 1, guesses: [] });
  assert.ok(r.isDone(r.normalizeState({ version: 1, guesses: Array(12).fill(1990) })));

  const html = read('tage/jahre.html'), js = read('tage/scripts/jahre.js'), chat = read('tage/content/22.html');
  for (const [, id] of js.matchAll(/\bel\('(\w+)'\)/g)) assert.match(html, new RegExp(`id="${id}"`), `Element ${id} fehlt`);
  assert.match(html, new RegExp(`min="${r.FIRST_YEAR}" max="${r.LAST_YEAR}"`));
  assert.match(chat, /href="jahre\.html"/);
  assert.ok(js.includes(`CHAT_VERSION = '${chat.match(/data-chat-version="([^"]+)"/)[1]}'`));
  assert.match(read('app.js'), /rudolf: \[[^\]]*\b22\b/);
  const tokens = read('tokens.css'), css = read('tage/jahre.css');
  assert.ok(!/#[\da-f]{3,8}\b/i.test(css), 'Farben stehen in tokens.css');
  for (const [, name] of css.matchAll(/var\((--[\w-]+)/g)) assert.ok(tokens.includes(`${name}:`), `${name} fehlt in tokens.css`);

  const { setupDay } = await import('../tage/scripts/22.js');
  const bubbles = [], realTimeout = global.setTimeout;
  global.setTimeout = fn => fn();
  assert.equal(setupDay({ appendBubble: t => bubbles.push(t), readState: () => ({ jahre: state }) }).handleAnswer('1989'), true);
  global.setTimeout = realTimeout;
  assert.match(bubbles[0], /3 von 10/);
  console.log('OK: Jahre schätzen mit zehn Fotos, Punkten, Spielstand, Seite und Chat.');
})().catch(error => { console.error(error); process.exit(1); });
