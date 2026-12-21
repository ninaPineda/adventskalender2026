// Spielregeln für Tag 12 („Wunschzettel-Globus“), ohne Darstellung.
// Die Ländergrenzen und Entfernungen kommen aus globle-data.js.
import { COUNTRIES, DISTANCES } from './globle-data.js?v=2026-12-22b';

export const ROUNDS = [
  { target: 'SWE', child: 'Eva', age: 5, image: '../assets/day-12/zettel_1.png' },
  { target: 'HKG', child: 'Ben', age: 12, image: '../assets/day-12/zettel_2.png' },
  { target: 'ZAF', child: 'Alice', age: 15, image: '../assets/day-12/zettel_3.png' },
];
export const REWARD = 10;
export const STATE_VERSION = 1;

export const searchKey = text => String(text || '').toLowerCase().replace(/ß/g, 'ss')
  .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');

const byKey = new Map();
for (const country of COUNTRIES) for (const key of country.keys) byKey.set(key, country);
export const byId = new Map(COUNTRIES.map(country => [country.id, country]));

export function findCountry(text) {
  return byKey.get(searchKey(text)) || null;
}

export function distanceKm(countryId, roundIndex) {
  return DISTANCES[ROUNDS[roundIndex].target][countryId];
}

// 0 = sehr nah (dunkelrot) … 1 = sehr weit (blass). Leicht gebogen, damit die
// Unterschiede in der Nähe deutlicher sind als bei 12.000 oder 15.000 km.
export function heat(km) {
  return Math.min(1, (Math.max(0, km) / 9000) ** 0.75);
}

export function emptyState() {
  return { version: STATE_VERSION, solved: 0, guesses: ROUNDS.map(() => []) };
}

export function normalizeState(saved) {
  if (saved?.version !== STATE_VERSION || !Array.isArray(saved.guesses)) return emptyState();
  const state = emptyState();
  state.solved = Math.min(ROUNDS.length, Math.max(0, Number(saved.solved) || 0));
  saved.guesses.slice(0, ROUNDS.length).forEach((list, i) => {
    state.guesses[i] = (Array.isArray(list) ? list : []).filter(id => byId.has(id));
  });
  return state;
}

// Wertet einen Tipp für die aktuelle Runde aus und verändert state.
// Ergebnis: { status: 'unknown' | 'repeat' | 'miss' | 'hit' | 'done', country, km }
export function guess(state, text) {
  if (state.solved >= ROUNDS.length) return { status: 'done' };
  const country = findCountry(text);
  if (!country) return { status: 'unknown' };
  const round = state.solved;
  if (state.guesses[round].includes(country.id)) return { status: 'repeat', country, km: distanceKm(country.id, round) };
  state.guesses[round].push(country.id);
  const km = distanceKm(country.id, round);
  if (country.id === ROUNDS[round].target) {
    state.solved += 1;
    return { status: 'hit', country, km: 0 };
  }
  return { status: 'miss', country, km };
}

// Tipps einer Runde, das nächste zuerst.
export function rankedGuesses(state, roundIndex) {
  return state.guesses[roundIndex]
    .map((id, order) => ({ country: byId.get(id), km: distanceKm(id, roundIndex), order }))
    .sort((a, b) => a.km - b.km || b.order - a.order);
}
