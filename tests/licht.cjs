// Tag 22: Licht aus! Räume, Licht und Schatten, Suche, Spielstand, Seite und Chat.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

// Fester Zufall, damit der Test immer gleich läuft.
const seeded = seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

(async () => {
  const r = await import('../tage/scripts/licht-rules.js');
  assert.equal(r.TOTAL, 10);
  assert.deepEqual(r.ROOMS.map(room => room.wichtel.length), [3, 3, 4]);

  for (const { name, map, wichtel } of r.ROOMS) {
    assert.equal(map.length, r.ROWS, name);
    map.forEach(line => assert.equal(line.length, r.COLS, `${name}: ${line}`));
    const start = r.findSpot(map, 'r');
    const free = map.join('').replace(/[^.rc]/g, '').length;
    assert.equal(r.pathsFrom(map, start.x, start.y).size, free, `${name}: jedes Feld ist erreichbar`);
    for (let seed = 1; seed <= 100; seed++) {
      const spots = r.hidingSpots(map, wichtel.length, seeded(seed));
      assert.equal(new Set(spots.map(s => `${s.x},${s.y}`)).size, wichtel.length);
      spots.forEach(s => assert.ok(!r.isLit(map, { ...start, angle: -Math.PI / 2 }, s), `${name}: am Anfang ist niemand zu sehen`));
    }
  }

  // Licht: Kegel, Reichweite, Schatten hinter Möbeln.
  const map = r.ROOMS[1].map, spot = { x: 5.5, y: 4.5 };
  assert.ok(r.isLit(map, { ...spot, angle: 0 }, { x: 9.5, y: 4.5 }));
  assert.ok(!r.isLit(map, { ...spot, angle: Math.PI }, { x: 9.5, y: 4.5 }), 'nicht hinter dem Rücken');
  assert.ok(!r.isLit(map, { x: 3.5, y: 4.5, angle: -Math.PI / 2 }, { x: 3.5, y: 1.5 }), 'nicht durch den Schlitten');
  assert.ok(!r.isLit(map, { x: 0.5, y: 4.5, angle: 0 }, { x: 10.5, y: 4.5 }), 'nicht zu weit weg');

  // Ein Bot, der weiß, wo die Wichtel sind, schafft jeden Raum mit viel Reserve.
  const cell = p => Math.floor(p.y) * r.COLS + Math.floor(p.x);
  r.ROOMS.forEach((room, index) => {
    for (let seed = 1; seed <= 20; seed++) {
      const search = new r.Search({ ...r.newState(), room: index, left: room.seconds }, seeded(seed));
      let found = 0;
      while (search.open.length && search.left > 0) {
        const { rudolf } = search, steps = r.pathsFrom(search.map, rudolf.x, rudolf.y);
        const target = search.open.sort((a, b) => steps.get(cell(a)).distance - steps.get(cell(b)).distance)[0];
        const middle = r.center(cell(rudolf)), next = r.pathTo(steps, cell(target))[0];
        let goal = next || target;
        if (r.canSee(search.map, rudolf, target)) goal = target;
        else if (next.x !== middle.x && Math.abs(rudolf.y - middle.y) > 0.15) goal = { x: rudolf.x, y: middle.y };
        else if (next.y !== middle.y && Math.abs(rudolf.x - middle.x) > 0.15) goal = { x: middle.x, y: rudolf.y };
        const dx = goal.x - rudolf.x, dy = goal.y - rudolf.y, d = Math.hypot(dx, dy) || 1;
        found += search.step(1 / 60, { x: dx / d, y: dy / d }).filter(e => e.type === 'found').length;
        for (const p of [rudolf, ...search.open]) assert.ok(!r.isSolid(search.map, Math.floor(p.x), Math.floor(p.y)), 'niemand steckt im Möbel');
      }
      assert.equal(found, room.wichtel.length, room.name);
      assert.ok(search.left > room.seconds / 3, `${room.name}: genug Zeit`);
    }
  });

  // Ohne Licht findet man niemanden.
  const blind = new r.Search({ ...r.newState(), left: 0 }, seeded(3));
  Object.assign(blind.rudolf, { x: blind.wichtel[0].x, y: blind.wichtel[0].y });
  for (let i = 0; i < 200; i++) assert.equal(blind.step(1 / 60).length, 0);

  // Spielstand
  let state = r.newState();
  assert.equal(state.left, r.ROOMS[0].seconds);
  assert.ok(r.isRoomClear({ ...state, found: [0, 1, 2] }));
  state = r.nextRoom({ ...state, found: [0, 1, 2] });
  assert.equal(r.countFound({ ...state, found: [1] }), 4);
  assert.deepEqual(r.restartRoom({ ...state, found: [1], left: 0 }), state);
  const cookie = r.eatCookie({ ...state, found: [1], left: 0 });
  assert.deepEqual([cookie.left, cookie.cookies, cookie.found], [r.COOKIE_SECONDS, 1, [1]]);
  assert.deepEqual(r.normalizeState(JSON.parse(JSON.stringify(cookie))), cookie, 'Neuladen behält den Stand');
  for (const broken of [undefined, null, {}, { version: 1, room: 9 }, { version: 2, room: 1 }]) assert.deepEqual(r.normalizeState(broken), r.newState());
  assert.deepEqual(r.normalizeState({ version: 1, room: 0, found: [0, 0, 7], left: 999 }).found, [0]);
  assert.ok(r.isDone(r.normalizeState({ version: 1, room: 3 })));

  // Seite, Chat und Farben
  const html = read('tage/licht.html'), js = read('tage/scripts/licht.js'), chat = read('tage/content/22.html');
  for (const [, id] of js.matchAll(/\bel\('(\w+)'\)/g)) assert.match(html, new RegExp(`id="${id}"`), `Element ${id} fehlt`);
  assert.match(chat, /href="licht\.html"/);
  assert.ok(js.includes(`CHAT_VERSION = '${chat.match(/data-chat-version="([^"]+)"/)[1]}'`));
  assert.match(read('app.js'), /rudolf: \[[^\]]*\b22\b/);
  const tokens = read('tokens.css'), css = read('tage/licht.css');
  assert.ok(!/#[\da-f]{3,8}\b/i.test(css + js), 'Farben stehen in tokens.css');
  for (const [, name] of css.matchAll(/var\((--[\w-]+)/g)) assert.ok(tokens.includes(`${name}:`), `${name} fehlt in tokens.css`);

  const { setupDay } = await import('../tage/scripts/22.js');
  const bubbles = [], realTimeout = global.setTimeout;
  global.setTimeout = fn => fn();
  const game = setupDay({ appendBubble: t => bubbles.push(t), readState: () => ({ licht: { version: 1, room: 1, found: [0], left: 9 } }) });
  assert.equal(game.handleAnswer('hallo wichtel'), true);
  global.setTimeout = realTimeout;
  assert.match(bubbles[0], /4 von 10/);
  console.log('OK: Licht aus mit drei Räumen, Schatten, schaffbarer Suche, Keks, Spielstand und Chat.');
})().catch(error => { console.error(error); process.exit(1); });
