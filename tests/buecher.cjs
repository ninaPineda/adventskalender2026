// Tag 21: Bücherliste. Raten, Tippfehler, Joker, Speicherstand, Chat und Hinweise.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

(async () => {
  const r = await import('../tage/scripts/buecher-rules.js');
  const { TITLES, COSTS } = r;
  assert.deepEqual(TITLES.map(t => t.name), ['Harry Potter', 'Bibi und Tina', 'Die drei ???', 'Pinocchio', 'Der Grüffelo']);
  assert.deepEqual(COSTS, { letter: 1, cover: 3, word: 5 });

  // Ganze Titel in vielen Schreibweisen.
  for (const [text, t] of [['Harry Potter', 0], ['harry poter', 0], ['Bibi & Tina', 1], ['bibi und tina', 1],
    ['Die drei ???', 2], ['die 3 Fragezeichen', 2], ['Die drei Fragezeichen', 2], ['Pinocchio', 3], ['pinochio', 3],
    ['Der Grüffelo', 4], ['der grueffelo', 4], ['Der Gruffelo', 4], ['der Gruffalo', 4],
    // Großzügig: Tippfehler, Klang, zusammengeschrieben, ohne Artikel.
    ['Hari Pottter', 0], ['harrypotter', 0], ['Bibi Tina', 1], ['bibbi u tina', 1], ['dreifragezeichen', 2], ['drei fragezeichen', 2],
    ['die dri fragezeichn', 2], ['Pinokkio', 3], ['Pinokio', 3], ['grufalo', 4], ['Grüffello', 4], ['Grüffölo', 4]]) {
    const { state, titles } = r.guess(r.newState(), text);
    assert.deepEqual(titles, [t], text);
    assert.ok(r.isTitleOpen(state, t), text);
  }
  // Einzelne Wörter decken nur dieses Wort auf.
  let s = r.guess(r.newState(), 'Potter').state;
  assert.ok(r.isWordOpen(s, '0-1') && !r.isWordOpen(s, '0-0') && !r.isTitleOpen(s, 0));
  // Kurze Wörter müssen genau stimmen, falsche Bücher kosten nichts.
  const miss = r.guess(r.newState(), 'Gregs Tagebuch');
  assert.equal(miss.result, 'miss');
  assert.deepEqual(miss.state.misses, ['Gregs Tagebuch']);
  assert.equal(r.guess(r.newState(), 'das').result, 'miss');
  for (const other of ['Peter Pan', 'Pippi Langstrumpf', 'Momo', 'Heidi', 'Conni', 'Tintenherz']) assert.equal(r.guess(r.newState(), other).result, 'miss', other);
  assert.deepEqual(r.guess(r.newState(), 'Tim und Struppi').found.map(r.wordOf), ['UND']);
  assert.equal(r.guess(s, 'potter').result, 'known');
  assert.equal(r.guess(r.newState(), '   ').result, 'empty');

  // Buchstaben gelten in allen Titeln.
  const bought = r.buyLetter(r.newState(), 'I');
  const count = TITLES.flatMap(t => t.words).join('').split('').filter(l => l === 'I').length;
  assert.equal(bought.count, count);
  assert.equal(r.buyLetter(bought.state, 'I'), null);
  assert.equal(r.buyLetter(r.newState(), 'Ü').count, 1);
  // Ein Wort ist offen, sobald alle seine Buchstaben gekauft sind.
  s = r.newState();
  for (const l of 'BI') s = r.buyLetter(s, l).state;
  assert.ok(r.isWordOpen(s, '1-0'));
  // Cover und Wort-Joker.
  assert.deepEqual(r.buyCover(r.newState(), 4).state.covers, [4]);
  assert.equal(r.buyCover({ ...r.newState(), covers: [4] }, 4), null);
  assert.equal(r.buyCover(r.newState(), 7), null);
  s = r.guess(r.newState(), 'der').state;
  const word = r.buyWord(s, '4-1');
  assert.deepEqual(word.titles, [4]);
  assert.equal(r.buyWord(word.state, '4-1'), null);

  // Alle fünf Titel lösen den Tag.
  s = r.newState();
  for (const t of TITLES) s = r.guess(s, t.name).state;
  assert.ok(r.isDone(s));
  assert.equal(r.countOpen(s), 5);

  // Gespeicherter Stand wird geprüft.
  assert.deepEqual(r.normalizeState(null), r.newState());
  assert.deepEqual(r.normalizeState({ version: 1, letters: ['A', 'A', '7'], words: ['0-0', '9-9'], covers: [1, 5], misses: [3, 'x'] }),
    { version: 1, letters: ['A'], words: ['0-0'], covers: [1], misses: ['x'], seen: false });

  // Hinweise und Lösung.
  const hints = JSON.parse(read('hints.json'))[21];
  assert.equal(hints.length, 3);
  for (const t of TITLES) assert.ok(hints[2].includes(t.name.replace('???', 'Fragezeichen')), t.name);
  assert.deepEqual(JSON.parse(read('solutions.json'))[21], [['📚 5 Bücher erraten']]);

  // Seite, Chat, Cover und Geschichte.
  const html = read('tage/buecher.html'), js = read('tage/scripts/buecher.js'), chat = read('tage/content/21.html');
  for (const [, id] of js.matchAll(/el\('(\w+)'\)/g)) assert.match(html, new RegExp(`id="${id}"`), `Element ${id} fehlt`);
  for (let n = 1; n <= 5; n++) assert.ok(fs.statSync(path.join(__dirname, '..', `assets/day-21/cover-${n}.png`)).size > 10000);
  assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(html.slice(html.indexOf('bk-jokers'), html.indexOf('id="picker"'))), 'Joker ohne Emojis');
  assert.match(chat, /href="buecher\.html"/);
  const version = chat.match(/data-chat-version="([^"]+)"/)[1];
  assert.ok(js.includes(`CHAT_VERSION = '${version}'`));
  assert.match(js, /Noch 3 Tage/);
  assert.match(read('app.js'), /santa: \[[^\]]*\b21\b/);
  const tokens = read('tokens.css'), css = read('tage/buecher.css');
  assert.ok(!/#[\da-f]{3,8}\b/i.test(css), 'Farben stehen in tokens.css');
  for (const [, name] of css.matchAll(/var\((--[\w-]+)/g)) assert.ok(tokens.includes(`${name}:`), `${name} fehlt in tokens.css`);

  const { setupDay } = await import('../tage/scripts/21.js');
  const bubbles = [];
  const realTimeout = global.setTimeout;
  global.setTimeout = fn => fn();
  const game = setupDay({ appendBubble: t => bubbles.push(t), readState: () => ({ buecher: { version: 1, words: ['3-0'] } }) });
  assert.equal(game.handleAnswer('Harry Potter'), true);
  global.setTimeout = realTimeout;
  assert.match(bubbles[0], /1 von 5 Büchern/);
  console.log('OK: Bücherliste mit 5 Titeln, Tippfehlern, Jokern, Speicherstand, Chat und Hinweisen.');
})().catch(error => { console.error(error); process.exit(1); });
