// Tag 19: Holzbestellung im Sägewerk. Reine Spielregeln ohne Seite,
// damit tests/saegewerk.cjs sie direkt prüfen kann.
//
// Formen werden als Text gezeichnet. Ein Zeichen ist ein Feld:
//   #  ganzes Feld        .  nichts
//   a  halbes Feld, Ecke oben links      b  Ecke oben rechts
//   c  Ecke unten rechts                 d  Ecke unten links
// Intern hat jedes Feld vier Viertel (oben 1, rechts 2, unten 4, links 8).
export const MASKS = { '#': 15, a: 9, b: 3, c: 6, d: 12 };

const toCells = rows => rows.flatMap((row, r) => [...row].flatMap((ch, c) => (MASKS[ch] ? [{ r, c, m: MASKS[ch] }] : [])));
const turnMask = m => ((m << 1) | (m >> 3)) & 15;

// Felder einer Kiste nach `turn` Vierteldrehungen im Uhrzeigersinn.
export function shapeCells(rows, turn = 0) {
  let cells = toCells(rows), height = rows.length, width = rows[0].length;
  for (let i = 0; i < ((turn % 4) + 4) % 4; i++) {
    cells = cells.map(({ r, c, m }) => ({ r: c, c: height - 1 - r, m: turnMask(m) }));
    [height, width] = [width, height];
  }
  return { cells, height, width };
}
export const area = rows => toCells(rows).reduce((sum, { m }) => sum + (m === 15 ? 1 : 0.5), 0);

// Ladefläche als Tabelle: noch freie Viertel je Feld.
export const bedTable = rows => rows.map(row => [...row].map(ch => MASKS[ch] || 0));

// Vier Kisten füllen einen Schlitten. Jeder Schlitten hat genau eine Lösung,
// ab Schlitten 2 stehen Kisten im Hof, die nicht mitfahren.
// turn: so liegt die Kiste am Anfang im Hof (absichtlich verdreht).
export const PER_SLED = 4;
export const SLEDS = [
  {
    bed: ['####d.', '#####d', '#####a', '####a.'],
    crates: [
      { id: 'A', turn: 1, shape: ['b##d', '.##a'] },
      { id: 'B', turn: 1, shape: ['###', '###'] },
      { id: 'C', turn: 2, shape: ['#d', '##'] },
      { id: 'D', turn: 3, shape: ['#d.', '##d', '.ba'] },
    ],
  },
  {
    bed: ['#####d.', '######d', '######a', '#####a.'],
    crates: [
      { id: 'A', turn: 1, shape: ['###', '.##', '..#'] },
      { id: 'B', turn: 0, shape: ['.##.', '###a'] },
      { id: 'C', turn: 3, shape: ['#...', '##.d', '###a'] },
      { id: 'D', turn: 1, shape: ['..cd', 'b##a', 'c#a.'] },
      { id: 'E', turn: 2, shape: ['##d', '##a'] },
    ],
  },
  {
    bed: ['#####d.', '##.###d', '######a', '#####a.'],
    knut: { row: 1, col: 2 }, // hier sitzt Wichtel Knut
    crates: [
      { id: 'A', turn: 1, shape: ['##a.', '###d'] },
      { id: 'B', turn: 2, shape: ['c##', '##d'] },
      { id: 'C', turn: 3, shape: ['bd.', '.#d', '##a', '#a.'] },
      { id: 'D', turn: 1, shape: ['###', '##.', 'a..'] },
      { id: 'E', turn: 0, shape: ['#d#', '###'] },
      { id: 'F', turn: 1, shape: ['.#d', '.##', '.#.', 'b#.'] },
    ],
  },
];
export const REWARD = 10;

// Spielstand: Schlitten (3 = alle weg) und je Kiste Drehung und Platz.
const emptyCrates = sled => (SLEDS[sled]?.crates || []).map(({ turn }) => ({ turn, row: null, col: null }));
export const newState = (sled = 0) => ({ version: 1, sled, crates: emptyCrates(sled) });

const cellsOf = (state, index, crate = state.crates[index]) => shapeCells(SLEDS[state.sled].crates[index].shape, crate.turn).cells;
export const isLoaded = crate => crate.row !== null;

// Welche Viertel sind noch frei? `except` wird dabei übersehen.
export function freeTable(state, except = -1) {
  const table = bedTable(SLEDS[state.sled].bed);
  state.crates.forEach((crate, i) => {
    if (i === except || !isLoaded(crate)) return;
    for (const { r, c, m } of cellsOf(state, i)) table[r + crate.row][c + crate.col] &= ~m;
  });
  return table;
}

// Alle Plätze, an denen die Kiste in ihrer jetzigen Drehung passt.
export function validSpots(state, index) {
  const table = freeTable(state, index);
  const cells = cellsOf(state, index);
  const spots = [];
  for (let row = 0; row < table.length; row++) {
    for (let col = 0; col < table[0].length; col++) {
      if (cells.every(({ r, c, m }) => ((table[r + row]?.[c + col] ?? 0) & m) === m)) spots.push({ row, col });
    }
  }
  return spots;
}

// Platz, der das angetippte Viertel bedeckt und dessen Mitte am nächsten liegt.
export function spotAt(state, index, { row, col, quarter, x, y }) {
  const { cells, height, width } = shapeCells(SLEDS[state.sled].crates[index].shape, state.crates[index].turn);
  const distance = spot => Math.hypot(spot.col + width / 2 - x, spot.row + height / 2 - y);
  return validSpots(state, index)
    .filter(spot => cells.some(({ r, c, m }) => r + spot.row === row && c + spot.col === col && (m & quarter)))
    .sort((a, b) => distance(a) - distance(b))[0] || null;
}

const change = (state, index, values) => ({ ...state, crates: state.crates.map((crate, i) => (i === index ? { ...crate, ...values } : crate)) });
export const turnCrate = (state, index) => change(state, index, { turn: (state.crates[index].turn + 1) % 4, row: null, col: null });
export const unload = (state, index) => change(state, index, { row: null, col: null });
export function load(state, index, spot) {
  const fits = spot && validSpots(state, index).some(({ row, col }) => row === spot.row && col === spot.col);
  return fits ? change(state, index, { row: spot.row, col: spot.col }) : null;
}
export const crateAt = (state, { row, col, quarter }) => state.crates.findIndex((crate, i) => isLoaded(crate)
  && cellsOf(state, i).some(({ r, c, m }) => r + crate.row === row && c + crate.col === col && (m & quarter)));
export const countLoaded = state => state.crates.filter(isLoaded).length;
export const isFull = state => state.sled < SLEDS.length && freeTable(state).flat().every(m => m === 0);

// Gespeicherten Stand prüfen. Was nicht passt, steht wieder im Hof.
export function normalizeState(saved) {
  const sled = Number.isInteger(saved?.sled) && saved.sled >= 0 && saved.sled <= SLEDS.length ? saved.sled : 0;
  let state = newState(sled);
  state.crates.forEach((_, i) => {
    const crate = saved?.crates?.[i];
    if (![0, 1, 2, 3].includes(crate?.turn)) return;
    state = change(state, i, { turn: crate.turn });
    if (Number.isInteger(crate.row) && Number.isInteger(crate.col)) state = load(state, i, crate) || state;
  });
  return state;
}
