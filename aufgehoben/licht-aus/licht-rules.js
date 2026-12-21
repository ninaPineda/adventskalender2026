// Tag 22: Licht aus! Wichtel suchen mit Rudolfs Nase. Reine Spielregeln ohne
// Seite, damit tests/licht.cjs sie direkt prüfen kann. Maße in Feldern, Zeiten in Sekunden.

export const REWARD = 10;
export const COOKIE_COST = 1;     // Sterne für einen Keks
export const COOKIE_SECONDS = 40; // so viel Licht gibt ein Keks

export const LIGHT_RANGE = 6.5;   // so weit leuchtet die Nase
export const LIGHT_HALF = 0.56;   // halber Öffnungswinkel (rund 32 Grad)
export const GLOW = 1.25;         // Schimmer rund um Rudolf
export const STARTLE = 0.25;      // Schrecksekunde, bevor ein Wichtel losrennt
export const RUDOLF_SPEED = 3.4;
export const RUDOLF_RADIUS = 0.33;

// Je Raum: seconds = Licht, hold = so lange muss das Licht auf einem Wichtel
// bleiben, speed = Fluchttempo, wander = nach so vielen Sekunden Versteckwechsel.
// Karten als Textzeichnung. Punkt = Boden, r = Rudolf, c = Katze,
// alle anderen Zeichen sind Möbel und werfen Schatten:
// K Kiste, G Geschenk, R Regal, T Tannenbaum, S Schlitten, B Bücherstapel, C Kamin.
export const ROOMS = [
  {
    name: 'Geschenkelager', seconds: 45, hold: 0.8, speed: 0, wander: 0,
    tip: 'Hier sitzen drei Wichtel ganz still. Achte auf leuchtende Augen!',
    map: [
      '..K....R...',
      '..K.GG.R.KK',
      'K....G.R...',
      '...T......K',
      '.RRRR.GG...',
      '......G..T.',
      '.KK......GG',
      '.K...RRR..G',
      '...T.......',
      'GG...K.KK..',
      'G..K.K..K.T',
      '...K.......',
      '.T...RRRR..',
      '....G....K.',
      '.KK.GG..T.K',
      '..K........',
      'K....r.....',
    ],
    wichtel: [
      { name: 'Pelle', hat: 0, quip: 'Ich bin ein Geschenk. Geh weiter.' },
      { name: 'Lotta', hat: 1, quip: 'Psst, ich zähl noch!' },
      { name: 'Knut', hat: 2, quip: 'Ich mach nur Inventur. Im Liegen.' },
    ],
  },
  {
    name: 'Schlittenhalle', seconds: 50, hold: 1.2, speed: 2.8, wander: 0,
    tip: 'Die drei hier rennen weg, sobald sie dein Licht sehen. Schneide ihnen den Weg ab!',
    map: [
      '...T...T...',
      '...........',
      '..SSS.SSS..',
      '..SSS.SSS..',
      '...........',
      'KK..T.T..KK',
      'K.........K',
      '...SSSSS...',
      '.G.SSSSS.G.',
      '.G.......G.',
      '....K.K....',
      'RR.......RR',
      '...GG.GG...',
      '.T.......T.',
      '...K...K...',
      '.K.K...K.K.',
      '.....r.....',
    ],
    wichtel: [
      { name: 'Fiete', hat: 3, quip: 'Ich hab nur den Schlitten bewacht!' },
      { name: 'Tilda', hat: 4, quip: 'Das gilt nicht, du hast ’ne Lampe!' },
      { name: 'Ole', hat: 0, quip: 'Rennen war nicht verboten!' },
    ],
  },
  {
    name: 'Dachboden', seconds: 60, hold: 1.2, speed: 3, wander: 5,
    tip: 'Vier Profis. Die wechseln sogar im Dunkeln das Versteck. Und irgendwo wohnt hier eine Katze.',
    map: [
      '...B....C..',
      '.B.B.KK.C..',
      '.B....K...B',
      '...CC...B..',
      'BB.CC.T.BB.',
      '...........',
      '.KKK.BB.KK.',
      '.K.......K.',
      '...B.C.B...',
      'B.BB.C.BB.B',
      '......c....',
      '.T.KK.KK.T.',
      '.....K.....',
      'BB.B...B.BB',
      '...B.T.B...',
      '.B.......B.',
      '...K.r.K...',
    ],
    wichtel: [
      { name: 'Runa', hat: 1, quip: 'Drei Stunden unentdeckt. Hausrekord!' },
      { name: 'Smilla', hat: 2, quip: 'Die Katze hat mich verpetzt!' },
      { name: 'Bosse', hat: 3, quip: 'Hier oben gibt es übrigens Kekse.' },
      { name: 'Juna', hat: 4, quip: 'Na gut. Wo ist das Geschenkpapier?' },
    ],
  },
];
export const ROWS = ROOMS[0].map.length;
export const COLS = ROOMS[0].map[0].length;
export const TOTAL = ROOMS.reduce((sum, room) => sum + room.wichtel.length, 0);

// ---------------------------------------------------------------------------
// Karte
// ---------------------------------------------------------------------------
const FREE = /[.rc]/;
export const isSolid = (map, col, row) => row < 0 || col < 0 || row >= ROWS || col >= COLS || !FREE.test(map[row][col]);
export function findSpot(map, sign) {
  const row = map.findIndex(line => line.includes(sign));
  return row < 0 ? null : { x: map[row].indexOf(sign) + 0.5, y: row + 0.5 };
}

// Strahl durchs Raster: Wie weit kommt das Licht, bis ein Möbelstück im Weg ist?
export function castRay(map, x, y, angle, max) {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  let col = Math.floor(x), row = Math.floor(y);
  const stepX = dx > 0 ? 1 : -1, stepY = dy > 0 ? 1 : -1;
  const deltaX = Math.abs(1 / dx), deltaY = Math.abs(1 / dy);
  let nextX = (dx > 0 ? col + 1 - x : x - col) * deltaX;
  let nextY = (dy > 0 ? row + 1 - y : y - row) * deltaY;
  if (Number.isNaN(nextX)) nextX = Infinity;
  if (Number.isNaN(nextY)) nextY = Infinity;
  for (;;) {
    const distance = Math.min(nextX, nextY);
    if (distance >= max) return max;
    if (nextX < nextY) { col += stepX; nextX += deltaX; } else { row += stepY; nextY += deltaY; }
    if (isSolid(map, col, row)) return distance;
  }
}
export function canSee(map, a, b) {
  const distance = Math.hypot(b.x - a.x, b.y - a.y);
  return castRay(map, a.x, a.y, Math.atan2(b.y - a.y, b.x - a.x), distance) >= distance - 1e-6;
}
export const turnBetween = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

// Scheint Rudolfs Licht auf diesen Punkt?
export function isLit(map, rudolf, point) {
  const distance = Math.hypot(point.x - rudolf.x, point.y - rudolf.y);
  if (distance > LIGHT_RANGE) return false;
  const angle = Math.atan2(point.y - rudolf.y, point.x - rudolf.x);
  if (distance > GLOW && Math.abs(turnBetween(rudolf.angle, angle)) > LIGHT_HALF) return false;
  return canSee(map, rudolf, point);
}

// Alle Wege von einem Feld aus (Breitensuche, nur gerade Schritte).
export function pathsFrom(map, x, y) {
  const start = Math.floor(y) * COLS + Math.floor(x);
  const steps = new Map([[start, { distance: 0, from: -1 }]]);
  const queue = [start];
  for (const cell of queue) {
    const col = cell % COLS, row = Math.floor(cell / COLS);
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = (row + dr) * COLS + col + dc;
      if (isSolid(map, col + dc, row + dr) || steps.has(next)) continue;
      steps.set(next, { distance: steps.get(cell).distance + 1, from: cell });
      queue.push(next);
    }
  }
  return steps;
}
export const center = cell => ({ x: cell % COLS + 0.5, y: Math.floor(cell / COLS) + 0.5 });
export function pathTo(steps, cell) {
  const path = [];
  for (let at = cell; steps.get(at)?.from >= 0; at = steps.get(at).from) path.unshift(center(at));
  return path;
}

// Verstecke für den Anfang: jedes Mal andere, weit weg von Rudolf, außer Sicht,
// möglichst in einer Ecke und nicht alle auf einem Haufen.
export function hidingSpots(map, count, random = Math.random) {
  const rudolf = findSpot(map, 'r');
  const cells = [...pathsFrom(map, rudolf.x, rudolf.y)]
    .filter(([cell, { distance }]) => distance >= 7 && !canSee(map, rudolf, center(cell)))
    .map(([cell]) => center(cell))
    .filter(({ x, y }) => map[Math.floor(y)][Math.floor(x)] === '.'
      && [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => isSolid(map, Math.floor(x) + dx, Math.floor(y) + dy)).length >= 2);
  const spots = [];
  for (let apart = 5; spots.length < count; apart -= 0.5) {
    const open = cells.filter(c => spots.every(s => Math.hypot(s.x - c.x, s.y - c.y) >= apart));
    while (spots.length < count && open.length) {
      const pick = open.splice(Math.floor(random() * open.length), 1)[0];
      if (spots.every(s => Math.hypot(s.x - pick.x, s.y - pick.y) >= apart)) spots.push(pick);
    }
  }
  return spots;
}

// ---------------------------------------------------------------------------
// Spielstand: Raum, gefundene Wichtel in diesem Raum, übriges Licht
// ---------------------------------------------------------------------------
export function newState() {
  return { version: 1, room: 0, found: [], left: ROOMS[0].seconds, cookies: 0, muted: false };
}
export function normalizeState(saved) {
  const room = saved?.room;
  if (saved?.version !== 1 || !Number.isInteger(room) || room < 0 || room > ROOMS.length) return newState();
  const muted = Boolean(saved.muted), cookies = Math.max(0, Math.floor(Number(saved.cookies)) || 0);
  if (room === ROOMS.length) return { version: 1, room, found: [], left: 0, cookies, muted };
  const found = Array.isArray(saved.found)
    ? [...new Set(saved.found)].filter(i => Number.isInteger(i) && i >= 0 && i < ROOMS[room].wichtel.length) : [];
  const full = Math.max(ROOMS[room].seconds, COOKIE_SECONDS);
  const left = Number.isFinite(saved.left) ? Math.max(0, Math.min(full, saved.left)) : ROOMS[room].seconds;
  return { version: 1, room, found, left, cookies, muted };
}
export const isDone = state => state.room >= ROOMS.length;
export const isRoomClear = state => !isDone(state) && state.found.length === ROOMS[state.room].wichtel.length;
export const countFound = state => ROOMS.slice(0, state.room).reduce((sum, room) => sum + room.wichtel.length, 0) + state.found.length;
export function nextRoom(state) {
  const room = state.room + 1;
  return { ...state, room, found: [], left: ROOMS[room]?.seconds ?? 0 };
}
export const restartRoom = state => ({ ...state, found: [], left: ROOMS[state.room].seconds });
export const eatCookie = state => ({ ...state, left: COOKIE_SECONDS, cookies: state.cookies + 1 });

// ---------------------------------------------------------------------------
// Eine Suche in einem Raum
// ---------------------------------------------------------------------------
export class Search {
  constructor(state, random = Math.random) {
    this.room = ROOMS[state.room];
    this.map = this.room.map;
    this.random = random;
    this.left = state.left;
    this.rudolf = { ...findSpot(this.map, 'r'), angle: -Math.PI / 2, walked: 0 };
    this.cat = findSpot(this.map, 'c') && { ...findSpot(this.map, 'c'), seen: false };
    const spots = hidingSpots(this.map, this.room.wichtel.length, random);
    this.wichtel = this.room.wichtel.map((who, index) => ({
      ...who, ...spots[index], index,
      found: state.found.includes(index), light: 0, lit: false, startled: 0, path: [], calm: this.random() * 3,
    }));
  }
  get open() { return this.wichtel.filter(w => !w.found); }

  // move: Richtung aus Stick oder Tasten, Länge 0 bis 1. Kleine Ausschläge drehen nur.
  step(dt, move = { x: 0, y: 0 }) {
    const events = [];
    this.left = Math.max(0, this.left - dt);
    this.walk(dt, move);
    for (const w of this.open) {
      w.lit = this.left > 0 && isLit(this.map, this.rudolf, w);
      if (w.lit) {
        w.light += dt;
        w.calm = 0;
        if (w.startled === 0) events.push({ type: 'startled', wichtel: w });
        w.startled += dt;
        if (w.light >= this.room.hold) {
          w.found = true;
          w.path = [];
          events.push({ type: 'found', wichtel: w });
          continue;
        }
        if (this.room.speed && w.startled >= STARTLE && !w.path.length) w.path = this.escape(w);
      } else {
        w.light = Math.max(0, w.light - dt * 0.35);
        w.calm += dt;
        if (w.calm > 1.5) w.startled = 0;
        if (this.room.wander && !w.path.length && w.calm > this.room.wander) {
          w.path = this.sneak(w);
          w.calm = this.random() * 2;
        }
      }
      this.run(w, dt);
    }
    if (this.cat && !this.cat.seen && this.left > 0 && isLit(this.map, this.rudolf, this.cat)) {
      this.cat.seen = true;
      events.push({ type: 'cat' });
    }
    return events;
  }

  walk(dt, move) {
    const strength = Math.min(1, Math.hypot(move.x, move.y));
    if (strength < 0.12) return;
    const rudolf = this.rudolf, want = Math.atan2(move.y, move.x);
    const turn = turnBetween(rudolf.angle, want), most = 9 * dt;
    rudolf.angle += Math.max(-most, Math.min(most, turn));
    if (strength < 0.4) return;
    const way = RUDOLF_SPEED * strength * dt;
    const before = { x: rudolf.x, y: rudolf.y };
    rudolf.x += Math.cos(want) * way;
    rudolf.y += Math.sin(want) * way;
    this.pushOut(rudolf);
    rudolf.walked += Math.hypot(rudolf.x - before.x, rudolf.y - before.y);
  }
  // Rudolf ist ein Kreis: aus Möbeln und Wänden herausschieben, an Ecken vorbeirutschen.
  pushOut(p) {
    const r = RUDOLF_RADIUS;
    for (let pass = 0; pass < 2; pass++) {
      for (let row = Math.floor(p.y - r); row <= Math.floor(p.y + r); row++) {
        for (let col = Math.floor(p.x - r); col <= Math.floor(p.x + r); col++) {
          if (!isSolid(this.map, col, row)) continue;
          const nx = Math.max(col, Math.min(col + 1, p.x)), ny = Math.max(row, Math.min(row + 1, p.y));
          const dx = p.x - nx, dy = p.y - ny, d = Math.hypot(dx, dy);
          if (d >= r || d === 0) continue;
          p.x = nx + dx / d * r;
          p.y = ny + dy / d * r;
        }
      }
    }
  }
  run(w, dt) {
    let way = (w.startled >= STARTLE ? this.room.speed : this.room.speed * 0.6) * dt;
    while (way > 0 && w.path.length) {
      const dx = w.path[0].x - w.x, dy = w.path[0].y - w.y, d = Math.hypot(dx, dy);
      if (d <= way) { w.x = w.path[0].x; w.y = w.path[0].y; w.path.shift(); way -= d; }
      else { w.x += dx / d * way; w.y += dy / d * way; way = 0; }
    }
  }
  // Fluchtziel: außer Sicht, weit weg von Rudolf, und nicht an ihm vorbei.
  escape(w) {
    const steps = pathsFrom(this.map, w.x, w.y);
    let best = null, bestScore = -Infinity;
    for (const [cell, { distance }] of steps) {
      if (distance < 1 || distance > 9) continue;
      const spot = center(cell), away = Math.hypot(spot.x - this.rudolf.x, spot.y - this.rudolf.y);
      const path = pathTo(steps, cell);
      const near = Math.min(...path.map(p => Math.hypot(p.x - this.rudolf.x, p.y - this.rudolf.y)));
      const score = (canSee(this.map, this.rudolf, spot) ? 0 : 6) + Math.min(away, 8) - distance * 0.6 - (near < 1.6 ? 8 : 0);
      if (score > bestScore) { bestScore = score; best = path; }
    }
    return best || [];
  }
  // Im Dunkeln heimlich das Versteck wechseln.
  sneak(w) {
    const steps = pathsFrom(this.map, w.x, w.y);
    const cells = [...steps].filter(([cell, { distance }]) => distance >= 3 && distance <= 7 && !canSee(this.map, this.rudolf, center(cell)));
    return cells.length ? pathTo(steps, cells[Math.floor(this.random() * cells.length)][0]) : [];
  }
}
