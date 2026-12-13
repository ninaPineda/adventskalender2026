// Tag 14: Regeln für Rudolfs Stall. Keine Anzeige, damit die Tests alles prüfen können.

// Jeder Schritt braucht die genannten Schritte davor. Das Inventar ergibt sich
// daraus, gespeichert wird nur die Liste der erledigten Schritte.
export const STEPS = {
  gabel: [],                     // Heugabel genommen
  kiste: [],                     // Werkzeugkiste geöffnet (Symbol-Rechnung)
  heu: ['gabel'],                // Lampe im Heu gefunden
  lampe: ['heu', 'kiste'],       // Batterien in die Lampe gesetzt
  kalender: ['lampe'],           // Geheimschrift auf dem Kalender sichtbar
  schrank: [],                   // Futterschrank geöffnet (Uhrzeit)
  zettel: ['kiste', 'schrank'],  // Zettelhälften zusammengesetzt
  truhe: [],                     // Kartenkiste geöffnet (Zählen und Malnehmen)
  route: ['truhe'],              // Route geplant
  tuer: ['route'],               // Stalltür aufgeschlossen
};

export const CODES = { kiste: '724', schrank: '1215', truhe: '126' };
// So viele davon sind im Stall zu sehen. Ihr Produkt öffnet die Kartenkiste.
export const COUNTS = { glocke: 6, hufeisen: 7, laterne: 3 };

export const ITEMS = {
  gabel: { name: 'Heugabel', have: 'gabel', until: 'heu' },
  lampeLeer: { name: 'Lampe ohne Batterien', have: 'heu', until: 'lampe' },
  batterien: { name: 'Batterien', have: 'kiste', until: 'lampe' },
  schwarzlicht: { name: 'Schwarzlichtlampe', have: 'lampe', until: 'truhe' },
  zettelLinks: { name: 'Zettel, linke Hälfte', have: 'kiste', until: 'zettel', view: true },
  zettelRechts: { name: 'Zettel, rechte Hälfte', have: 'schrank', until: 'zettel', view: true },
  zettelGanz: { name: 'Zettel zur Kartenkiste', have: 'zettel', until: 'truhe', view: true },
  karte: { name: 'Flugkarte', have: 'truhe', until: 'tuer', view: true },
  schluessel: { name: 'Stallschlüssel', have: 'truhe', until: 'tuer' },
};

export function normalizeState(saved) {
  const listed = saved?.version === 1 && Array.isArray(saved.done) ? saved.done : [];
  const done = [];
  for (const step of Object.keys(STEPS)) {
    if (listed.includes(step) && STEPS[step].every(need => done.includes(need))) done.push(step);
  }
  const seconds = Number(saved?.seconds);
  return { version: 1, done, seconds: seconds > 0 ? seconds : 0 };
}

// Sterne nach Anrufdauer: 3:30 Minuten geben 5 Sterne. Je volle halbe Minute
// schneller gibt es einen mehr, je angefangene halbe Minute langsamer einen weniger.
export const PAR_SECONDS = 210;
export function starsForTime(seconds) {
  return Math.max(1, Math.min(10, 5 + Math.floor((PAR_SECONDS - Math.floor(seconds)) / 30)));
}
export const clock = seconds => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(Math.floor(seconds) % 60).padStart(2, '0')}`;

export const has = (state, step) => state.done.includes(step);

// Gibt true zurück, wenn der Schritt neu erledigt wurde.
export function finishStep(state, step) {
  if (has(state, step) || !STEPS[step].every(need => has(state, need))) return false;
  state.done.push(step);
  return true;
}

export function inventory(state) {
  // Ist die Kartenkiste offen, braucht man alles andere nicht mehr.
  const late = has(state, 'truhe');
  return Object.keys(ITEMS).filter(id => has(state, ITEMS[id].have) && !has(state, ITEMS[id].until) && (!late || ITEMS[id].have === 'truhe'));
}

const COMBINATIONS = [['lampeLeer', 'batterien', 'lampe'], ['zettelLinks', 'zettelRechts', 'zettel']];
export function combine(a, b) {
  return COMBINATIONS.find(pair => pair.includes(a) && pair.includes(b) && a !== b)?.[2];
}

const USES = { gabel: ['heu', 'heu'], schwarzlicht: ['kalender', 'kalender'], schluessel: ['tuer', 'tuer'] };
// Welchen Schritt löst der Gegenstand an dieser Stelle im Stall aus?
export function useOn(item, spot) {
  return USES[item]?.[0] === spot ? USES[item][1] : undefined;
}

export function tryCode(state, lock, code) {
  return code === CODES[lock] && finishStep(state, lock);
}

// ---------------------------------------------------------------------------
// Flugkarte
// ---------------------------------------------------------------------------
export const MAX_LEG = 350;
export const MAX_TOTAL = 1000;
// x und y sind Punkte auf der gezeichneten Karte, Entfernungen in km Luftlinie.
export const PLACES = {
  dorf: { name: 'Weihnachtsdorf', x: 292, y: 62 },
  kiruna: { name: 'Kiruna', x: 128, y: 44 },
  lulea: { name: 'Luleå', x: 186, y: 118 },
  oulu: { name: 'Oulu', x: 306, y: 160 },
  umea: { name: 'Umeå', x: 152, y: 208 },
  vaasa: { name: 'Vaasa', x: 250, y: 246 },
  oestersund: { name: 'Östersund', x: 42, y: 236 },
  sundsvall: { name: 'Sundsvall', x: 98, y: 296 },
  tampere: { name: 'Tampere', x: 318, y: 326 },
  turku: { name: 'Turku', x: 268, y: 404 },
  stockholm: { name: 'Stockholm', x: 122, y: 434 },
};
export const LEGS = [
  ['dorf', 'kiruna', 280], ['dorf', 'lulea', 190], ['dorf', 'oulu', 170], ['kiruna', 'lulea', 270],
  ['lulea', 'umea', 210], ['lulea', 'sundsvall', 430], ['oulu', 'vaasa', 280], ['oulu', 'tampere', 400],
  ['umea', 'vaasa', 110], ['umea', 'oestersund', 290], ['umea', 'sundsvall', 220], ['umea', 'stockholm', 510],
  ['vaasa', 'sundsvall', 230], ['vaasa', 'tampere', 210], ['vaasa', 'turku', 300], ['tampere', 'turku', 140],
  ['tampere', 'stockholm', 390], ['oestersund', 'sundsvall', 160], ['sundsvall', 'stockholm', 340], ['turku', 'stockholm', 270],
];
export const START = 'dorf';
export const GOAL = 'stockholm';
export const ROUTE = ['dorf', 'lulea', 'umea', 'sundsvall', 'stockholm'];

export function legLength(a, b) {
  return LEGS.find(leg => leg.includes(a) && leg.includes(b) && a !== b)?.[2];
}
export function checkRoute(route) {
  const legs = route.slice(1).map((place, i) => legLength(route[i], place));
  if (route[0] !== START || route.at(-1) !== GOAL || legs.some(km => !km)) return { ok: false, problem: 'incomplete' };
  const tooLong = legs.findIndex(km => km > MAX_LEG);
  if (tooLong >= 0) return { ok: false, problem: 'leg', from: route[tooLong], to: route[tooLong + 1], km: legs[tooLong] };
  const total = legs.reduce((sum, km) => sum + km, 0);
  return total < MAX_TOTAL ? { ok: true, total } : { ok: false, problem: 'total', total };
}
export const routeText = (route = ROUTE) => route.map(id => PLACES[id].name).join(' → ');
