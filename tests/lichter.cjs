// Tag 24: Laternen, Fragen, Startkommando, Sterne, Spielstand, Siegerehrung, Seite und Chat.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

(async () => {
  const r = await import('../tage/scripts/lichter-rules.js');
  const { LANTERNS } = r;
  const sorted = text => [...text].sort().join('');
  assert.equal(sorted(LANTERNS.map(l => l.letter).join('')), sorted(r.COMMAND), 'die Buchstaben ergeben das Startkommando');
  assert.notEqual(LANTERNS.map(l => l.letter).join(''), r.COMMAND, 'aber nicht schon der Reihe nach');
  for (const l of LANTERNS) {
    assert.equal(new Set(l.options).size, 4, l.who);
    assert.ok(l.options[l.right] && l.question && l.fact, l.who);
  }
  assert.ok(new Set(LANTERNS.map(l => l.right)).size === 4, 'die richtige Antwort steht nicht immer am selben Platz');

  let state = r.normalizeState(undefined);
  assert.equal(r.nextDark(state), 0);
  const wrong = (LANTERNS[0].right + 1) % 4;
  state = r.answer(state, 0, wrong);
  assert.equal(r.answer(state, 0, wrong), state, 'dieselbe falsche Antwort zählt nicht doppelt');
  LANTERNS.forEach((l, i) => { state = r.answer(state, i, l.right); });
  assert.ok(r.allLit(state));
  assert.equal(r.nextDark(state), -1);
  assert.equal(r.starsFor(state), 9);
  assert.equal(r.starsFor({ tries: LANTERNS.map(l => [l.right]) }), r.MAX_STARS);
  assert.equal(r.starsFor({ tries: LANTERNS.map(l => [(l.right + 1) % 4, l.right]) }), 1);
  assert.deepEqual(r.normalizeState(JSON.parse(JSON.stringify(state))), state);
  assert.ok(!r.isDone(state));
  assert.ok(r.isDone(r.normalizeState({ ...state, started: true })));
  assert.equal(r.normalizeState({ version: 1, tries: [], started: true }).started, false, 'ohne Lichter kein Start');
  for (const broken of [null, {}, { version: 2 }, { version: 1, tries: 'x' }, { version: 1, tries: [[9, 'a']] }]) assert.equal(r.litCount(r.normalizeState(broken)), 0);

  // Beide T und beide R dürfen vertauscht liegen.
  const place = swap => { const left = LANTERNS.map((_, i) => i); if (swap) left.reverse(); return [...r.COMMAND].map(c => left.splice(left.findIndex(i => LANTERNS[i].letter === c), 1)[0]); };
  assert.ok(r.isCommand(place(false)) && r.isCommand(place(true)));
  assert.ok(!r.isCommand(r.emptySlots()));
  const almost = place(false); [almost[0], almost[1]] = [almost[1], almost[0]];
  assert.ok(!r.isCommand(almost));
  assert.deepEqual(r.keepRight(almost).slice(0, 2), [null, null]);
  assert.equal(r.keepRight(almost).filter(i => i !== null).length, 7);

  const row = (name, solved, points, minute) => ({ name, solved, points, timestamp: new Date(Date.UTC(2026, 11, 24, 8, minute)).toISOString() });
  const rows = [row('Papa', 23, 150, 1), row('Papa', 24, 160, 2), row('Mama', 24, 170, 3), row('Nina', 23, 180, 4), row('test', 24, 999, 5)];
  const isTest = name => name === 'test';
  assert.deepEqual(r.podium(rows, { name: 'nina', points: 190 }, isTest).list.map(p => [p.name, p.points]), [['Nina', 190], ['Mama', 170], ['Papa', 160]]);
  assert.equal(r.podium(rows, { name: 'Nina', points: 190 }, isTest).final, true);
  assert.equal(r.podium(rows, { name: 'test', points: 5 }, isTest).final, false, 'Nina hat Tag 24 noch offen');
  assert.deepEqual(r.podium([], { name: '', points: 0 }), { list: [], final: false });

  const html = read('tage/lichter.html'), js = read('tage/scripts/lichter.js'), chat = read('tage/content/24.html');
  for (const [, id] of js.matchAll(/\bel\('(\w+)'\)/g)) assert.match(html, new RegExp(`id="${id}"`), `Element ${id} fehlt`);
  assert.match(chat, /href="lichter\.html"/);
  assert.ok(js.includes(`CHAT_VERSION = '${chat.match(/data-chat-version="([^"]+)"/)[1]}'`));
  assert.match(read('app.js'), /rudolf: \[[^\]]*\b24\b/);
  const tokens = read('tokens.css'), css = read('tage/lichter.css');
  assert.ok(!/#[\da-f]{3,8}\b/i.test(css), 'Farben stehen in tokens.css');
  for (const [, name] of css.matchAll(/var\((--(?!calm)[\w-]+)/g)) assert.ok((tokens + css).includes(`${name}:`), `${name} fehlt in tokens.css`);

  const { setupDay } = await import('../tage/scripts/24.js');
  const bubbles = [], realTimeout = global.setTimeout;
  global.setTimeout = fn => fn();
  assert.equal(setupDay({ appendBubble: t => bubbles.push(t), readState: () => ({}) }).handleAnswer('x'), true);
  setupDay({ appendBubble: t => bubbles.push(t), readState: () => ({ lichter: state }) }).handleAnswer('x');
  global.setTimeout = realTimeout;
  assert.match(bubbles[1], /Startkommando/);
  console.log('OK: Neun Laternen, Startkommando, Sterne, Spielstand, Siegerehrung, Seite und Chat.');
})().catch(error => { console.error(error); process.exit(1); });
