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
  GRÜFFELO: ['grueffelo', 'gruffalo', 'grueffalo'],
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

function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

// Passt ein getipptes Wort zu einem Titelwort? Kurze Wörter müssen genau
// stimmen, bei langen ist ein Tippfehler (ab 9 Buchstaben zwei) erlaubt.
export function wordMatches(typed, word) {
  const forms = [fold(word), ...(ALIASES[word] || [])];
  if (forms.includes(typed)) return true;
  const target = fold(word);
  const allowed = target.length >= 9 ? 2 : target.length >= 5 ? 1 : 0;
  return allowed > 0 && Math.abs(typed.length - target.length) <= allowed && distance(typed, target) <= allowed;
}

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
  const hits = wordIds().filter(id => typed.some(word => wordMatches(word, wordOf(id))));
  const found = hits.filter(id => !isWordOpen(state, id));
  if (!found.length) {
    const misses = hits.length ? state.misses : [...state.misses.filter(m => m !== text.trim()), text.trim()].slice(-30);
    return { state: { ...state, misses }, result: hits.length ? 'known' : 'miss', found: [], titles: [] };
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
