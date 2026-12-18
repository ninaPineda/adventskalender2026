// Tag 19: Jeder Schlitten hat genau eine Lösung mit vier Kisten, die Bedienregeln
// stimmen, und die Hinweise nennen die richtigen Kisten.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

(async () => {
  const r = await import('../tage/scripts/saegewerk-rules.js');
  const { SLEDS } = r;

  // Probiert alle Belegungen durch, immer am ersten freien Viertel.
  // Keine Obergrenze für die Kistenzahl: Auch drei oder fünf dürfen nie passen.
  function solve({ bed, crates }) {
    const table = r.bedTable(bed), found = [];
    const turns = crates.map(({ shape }) => {
      const seen = new Map();
      for (let turn = 0; turn < 4; turn++) {
        const { cells } = r.shapeCells(shape, turn);
        const key = cells.map(({ r: y, c, m }) => `${y},${c},${m}`).sort().join(' ');
        if (!seen.has(key)) seen.set(key, { turn, cells });
      }
      return [...seen.values()];
    });
    const used = crates.map(() => null);
    const step = () => {
      const row = table.findIndex(line => line.some(Boolean));
      if (row < 0) { found.push(used.map(u => u && { ...u })); return; }
      const col = table[row].findIndex(Boolean), bit = table[row][col] & -table[row][col];
      crates.forEach((_, i) => {
        if (used[i]) return;
        for (const { turn, cells } of turns[i]) for (const a of cells) {
          if (!(a.m & bit)) continue;
          const dr = row - a.r, dc = col - a.c;
          if (!cells.every(({ r: y, c, m }) => ((table[y + dr]?.[c + dc] ?? 0) & m) === m)) continue;
          cells.forEach(({ r: y, c, m }) => { table[y + dr][c + dc] &= ~m; });
          used[i] = { turn, row: dr, col: dc };
          step();
          used[i] = null;
          cells.forEach(({ r: y, c, m }) => { table[y + dr][c + dc] |= m; });
        }
      });
    };
    step();
    return found;
  }

  assert.equal(SLEDS.length * r.PER_SLED, 12, 'zusammen 12 Kisten wie im Lagerbuch an Tag 20');
  assert.deepEqual(SLEDS.map(s => s.crates.length), [4, 4, 4], 'alle Kisten fahren mit');
  const solutions = SLEDS.map(solve);
  SLEDS.forEach((sled, n) => {
    assert.equal(solutions[n].length, 1, `Schlitten ${n + 1} hat genau eine Lösung`);
    const [solution] = solutions[n];
    assert.equal(solution.filter(Boolean).length, r.PER_SLED);
    assert.equal(new Set(sled.bed.map(row => row.length)).size, 1);
    sled.crates.forEach(c => assert.equal(new Set(c.shape.map(row => row.length)).size, 1));
    assert.ok(!r.isFull(r.newState(n)));
    if (sled.knut) assert.equal(r.bedTable(sled.bed)[sled.knut.row][sled.knut.col], 0, 'auf Knuts Platz passt nichts');
    // Im Hof liegt nicht schon alles richtig herum.
    assert.ok(solution.some((s, i) => s && s.turn !== sled.crates[i].turn));

    // Die Lösung lässt sich mit denselben Zügen legen, die die Seite benutzt.
    let state = r.newState(n);
    solution.forEach((spot, i) => {
      if (!spot) return;
      while (state.crates[i].turn !== spot.turn) state = r.turnCrate(state, i);
      const cell = r.shapeCells(sled.crates[i].shape, spot.turn).cells[0];
      const tap = { row: cell.r + spot.row, col: cell.c + spot.col, quarter: cell.m & -cell.m };
      const size = r.shapeCells(sled.crates[i].shape, spot.turn);
      const chosen = r.spotAt(state, i, { ...tap, x: spot.col + size.width / 2, y: spot.row + size.height / 2 });
      assert.deepEqual(chosen, { row: spot.row, col: spot.col });
      state = r.load(state, i, chosen);
      assert.equal(r.crateAt(state, tap), i);
    });
    assert.ok(r.isFull(state));
    assert.equal(r.countLoaded(state), 4);
    assert.deepEqual(r.normalizeState(JSON.parse(JSON.stringify(state))), state, 'Neuladen behält die Ladung');
  });

  // Belegte Plätze, Ränder, Abladen und kaputte Spielstände.
  let state = r.load(r.newState(0), 1, r.validSpots(r.newState(0), 1)[0]);
  const spot = state.crates[1];
  assert.ok(!r.validSpots(state, 2).some(s => s.row === spot.row && s.col === spot.col), 'Kisten überlappen nicht');
  assert.equal(r.load(state, 2, { row: -1, col: 0 }), null);
  assert.equal(r.load(state, 2, null), null);
  assert.equal(r.countLoaded(r.unload(state, 1)), 0);
  for (const broken of [undefined, null, {}, { version: 1, sled: 2 }, { version: 2, sled: 9 }, { version: 2, sled: 0, crates: 'x' }, { version: 2, sled: 0, crates: [{ turn: 7, row: 0 }] }]) assert.deepEqual(r.normalizeState(broken), r.newState(0));
  const overlap = r.normalizeState({ version: 2, sled: 0, crates: [null, { turn: 0, row: 0, col: 0 }, { turn: 0, row: 0, col: 0 }] });
  assert.equal(r.countLoaded(overlap), 1, 'überlappende Kisten landen im Hof');
  assert.equal(r.normalizeState({ version: 2, sled: 3 }).sled, 3);

  // Hinweise passen zur Lösung.
  const hints = JSON.parse(read('hints.json'))['19'];
  assert.equal(hints.length, 3);
  SLEDS.forEach((sled, n) => {
    const tip = Math.max(...sled.bed.map(row => row.length)) - 1;
    const inTip = sled.crates.filter((c, i) => r.shapeCells(c.shape, solutions[n][0][i].turn).cells.some(cell => cell.c + solutions[n][0][i].col === tip));
    assert.deepEqual(inTip.map(c => c.id), [hints[1].match(new RegExp(`Schlitten ${n + 1} Kiste (\\w)`))[1]]);
  });

  // Seite, Chat und Geschichte.
  const html = read('tage/saegewerk.html'), js = read('tage/scripts/saegewerk.js'), chat = read('tage/content/19.html');
  for (const [, id] of js.matchAll(/el\('(\w+)'\)/g)) if (id !== 'ghost') assert.match(html, new RegExp(`id="${id}"`), `Element ${id} fehlt`);
  assert.match(chat, /href="saegewerk\.html"/);
  const version = chat.match(/data-chat-version="([^"]+)"/)[1];
  assert.ok(js.includes(`CHAT_VERSION = '${version}'`));
  assert.match(js, /Noch 5 Tage/);
  assert.match(read('app.js'), /freddi: \[[^\]]*\b19\b/);
  const tokens = read('tokens.css'), css = read('tage/saegewerk.css');
  assert.ok(!/#[\da-f]{3,8}\b/i.test(css), 'Farben stehen in tokens.css');
  for (const [, name] of css.matchAll(/var\((--[\w-]+)/g)) assert.ok(tokens.includes(`${name}:`), `${name} fehlt in tokens.css`);

  const { setupDay } = await import('../tage/scripts/19.js');
  const bubbles = [];
  const realTimeout = global.setTimeout;
  global.setTimeout = fn => fn();
  const game = setupDay({ appendBubble: t => bubbles.push(t), readState: () => ({ saegewerk: { sled: 2 } }) });
  assert.equal(game.handleAnswer('fertig'), true);
  global.setTimeout = realTimeout;
  assert.match(bubbles[0], /2 von 3 Schlitten sind/);

  if (process.argv.includes('--show')) SLEDS.forEach((sled, n) => {
    const grid = sled.bed.map(row => [...row].map(() => ''));
    solutions[n][0].forEach((s, i) => s && r.shapeCells(sled.crates[i].shape, s.turn).cells.forEach(({ r: y, c }) => { grid[y + s.row][c + s.col] += sled.crates[i].id; }));
    console.log(`Schlitten ${n + 1}`, solutions[n][0].map((s, i) => s && `${sled.crates[i].id}: ${(s.turn - sled.crates[i].turn + 4) % 4}x drehen`).filter(Boolean).join(', '));
    console.log(grid.map(row => row.map(x => (x || '.').padEnd(3)).join('')).join('\n'));
  });
  console.log('OK: Sägewerk mit drei Schlitten, je genau eine Lösung, 12 Kisten, Bedienung, Speicherstand und Hinweise.');
})().catch(error => { console.error(error); process.exit(1); });
