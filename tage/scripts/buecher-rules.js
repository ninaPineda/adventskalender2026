// Tag 21: Bücherliste. Reine Spielregeln ohne Seite,
// damit tests/buecher.cjs sie direkt prüfen kann.
//
// Gesucht sind die fünf meistgegoogelten Kinder- und Jugendbücher 2026.
// Jedes Wort wird einzeln aufgedeckt: durch einen Tipp, der das Wort enthält,
// durch gekaufte Buchstaben oder durch den Wort-Joker.
export const TITLES = [
  { words: ['HARRY', 'POTTER'], name: 'Harry Potter' },
  { words: ['BIBI', 'UND', 'TINA'], name: 'Bibi und Tina' },
  { words: ['DIE', 'DREI', 'FRAGEZEICHEN'], name: 'Die drei ???' },
  { words: ['PINOCCHIO'], name: 'Pinocchio' },
  { words: ['DER', 'GRÜFFELO'], name: 'Der Grüffelo' },
];

// Preise der Joker in Sternen.
export const COSTS = { letter: 1, cover: 3, word: 5 };
export const REWARD = 10;
export const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ'];

// Weitere Schreibweisen je Wort (schon vereinfacht, siehe fold).
const ALIASES = {
  DREI: ['3'],
  FRAGEZEICHEN: ['fragezeichen'],
  GRÜFFELO: ['grueffelo', 'gruffalo', 'grueffalo', 'gruffelo'],
};

// Kleinbuchstaben ohne Umlaute und Akzente: "Grüffelo" -> "gruffelo".
export const fold = text => String(text).toLowerCase()
  .replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// Ein Tipp als Liste von Wörtern. "???" und "&" werden zu Wörtern.
export function guessWords(text) {
  return fold(text)
    .replace(/\?{2,}/g, ' fragezeichen ')
    .replace(/[&+]/g, ' und ')
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ').filter(Boolean);
}

// Abstand mit vertauschten Nachbarn als einem Fehler ("Hrary" -> "Harry").
function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

// Wie es klingt: Doppelbuchstaben, ph/f, ck/k, y/i und ue/u sind egal.
const sound = word => word.replace(/ue/g, 'u').replace(/ph/g, 'f').replace(/ck/g, 'k').replace(/y/g, 'i').replace(/(.)\1+/g, '$1');

// Großzügig: Wörter mit 3 Buchstaben müssen (nach Klang) stimmen, ab 4
// Buchstaben ist ein Fehler erlaubt, ab 7 zwei, ab 10 drei.
export const allowedTypos = length => (length >= 10 ? 3 : length >= 7 ? 2 : length >= 4 ? 1 : 0);
const close = (typed, target, allowed) => Math.abs(typed.length - target.length) <= allowed && distance(typed, target) <= allowed;

// Echte Wörter, die nur zufällig ähnlich aussehen ("Peter Pan" ist nicht Potter).
const NOT_A_TYPO = ['peter'];

export function wordMatches(typed, word) {
  const forms = [fold(word), ...(ALIASES[word] || [])];
  if (forms.includes(typed)) return true;
  if (typed.length <= 2 || NOT_A_TYPO.includes(typed)) return false;
  const allowed = allowedTypos(fold(word).length);
  return forms.some(form => form.length > 2 && close(sound(typed), sound(form), allowed));
}

// Ganzer Titel zusammengeschrieben, z. B. "harrypotter" oder "bibi&tina".
function titleMatches(text, title) {
  const typed = sound(guessWords(text).join(''));
  const target = sound(title.words.map(fold).join(''));
  return typed.length >= 6 && close(typed, target, Math.ceil(target.length / 5));
}

// Kleine Wörter (DIE, DER, UND) kommen mit, wenn alle großen Wörter stehen.
const SMALL = word => word.length <= 3;

// Wörter werden als "Titel-Wort" gezählt, z. B. "0-1" für POTTER.
export const wordIds = () => TITLES.flatMap((title, t) => title.words.map((_, w) => `${t}-${w}`));
export const wordOf = id => { const [t, w] = id.split('-').map(Number); return TITLES[t]?.words[w]; };

export const newState = () => ({ version: 1, letters: [], words: [], covers: [], misses: [], seen: false });

export function normalizeState(saved) {
  if (saved?.version !== 1) return newState();
  const ids = wordIds();
  const list = (value, ok) => (Array.isArray(value) ? [...new Set(value.filter(ok))] : []);
  return {
    version: 1,
    letters: list(saved.letters, l => LETTERS.includes(l)),
    words: list(saved.words, id => ids.includes(id)),
    covers: list(saved.covers, n => Number.isInteger(n) && n >= 0 && n < TITLES.length),
    misses: list(saved.misses, m => typeof m === 'string').slice(-30),
    seen: saved.seen === true,
  };
}

// Ein Wort ist offen, wenn es erraten, gelöst oder ganz aus gekauften Buchstaben besteht.
export const isWordOpen = (state, id) => state.words.includes(id) || [...wordOf(id)].every(l => state.letters.includes(l));
export const isTitleOpen = (state, t) => TITLES[t].words.every((_, w) => isWordOpen(state, `${t}-${w}`));
export const countOpen = state => TITLES.filter((_, t) => isTitleOpen(state, t)).length;
export const isDone = state => countOpen(state) === TITLES.length;

// Einen Tipp auswerten. Gibt den neuen Stand zurück und was passiert ist:
// found: neu aufgedeckte Wörter, titles: dadurch fertige Titel.
export function guess(state, text) {
  const typed = guessWords(text);
  if (!typed.length) return { state, result: 'empty', found: [], titles: [] };
  const hits = new Set(wordIds().filter(id => typed.some(word => wordMatches(word, wordOf(id)))));
  TITLES.forEach((title, t) => {
    const ids = title.words.map((_, w) => `${t}-${w}`);
    if (titleMatches(text, title)) ids.forEach(id => hits.add(id));
    const big = ids.filter(id => !SMALL(wordOf(id)));
    if (big.some(id => hits.has(id)) && big.every(id => hits.has(id) || isWordOpen(state, id))) ids.forEach(id => hits.add(id));
  });
  const found = [...hits].filter(id => !isWordOpen(state, id));
  if (!found.length) {
    const misses = hits.size ? state.misses : [...state.misses.filter(m => m !== text.trim()), text.trim()].slice(-30);
    return { state: { ...state, misses }, result: hits.size ? 'known' : 'miss', found: [], titles: [] };
  }
  const next = { ...state, words: [...state.words, ...found] };
  const titles = TITLES.map((_, t) => t).filter(t => !isTitleOpen(state, t) && isTitleOpen(next, t));
  return { state: next, result: 'hit', found, titles };
}

// Joker. Sie geben null zurück, wenn es nichts zu kaufen gibt.
export function buyLetter(state, letter) {
  if (!LETTERS.includes(letter) || state.letters.includes(letter)) return null;
  const next = { ...state, letters: [...state.letters, letter] };
  const count = wordIds().reduce((sum, id) => sum + [...wordOf(id)].filter(l => l === letter).length, 0);
  const titles = TITLES.map((_, t) => t).filter(t => !isTitleOpen(state, t) && isTitleOpen(next, t));
  return { state: next, count, titles };
}
export function buyCover(state, t) {
  if (!TITLES[t] || state.covers.includes(t)) return null;
  return { state: { ...state, covers: [...state.covers, t] } };
}
export function buyWord(state, id) {
  if (!wordOf(id) || isWordOpen(state, id)) return null;
  const next = { ...state, words: [...state.words, id] };
  const [t] = id.split('-').map(Number);
  return { state: next, titles: isTitleOpen(next, t) ? [t] : [] };
}
