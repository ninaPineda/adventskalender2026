// Tag 24: Lichter für Rudolf. Fragen, Startkommando, Sterne und Spielstand, ohne Seite,
// damit tests/lichter.cjs alles direkt prüfen kann.

// Startkommando: zwei Wörter. Jede Laterne bringt einen Buchstaben, bunt gemischt.
export const WORDS = ['START', 'FREI'];
export const COMMAND = WORDS.join('');

// right: Platz der richtigen Antwort (ab 0). fact steht nach dem Lösen da.
// Quellen (nachgeschlagen am 23.12.2026) stehen in der README bei Tag 24.
export const LANTERNS = [
  { who: 'Jule', letter: 'T', question: 'Spanien ist Fußball-Weltmeister! Gegen wen haben sie das Finale gewonnen?',
    options: ['England', 'Frankreich', 'Argentinien', 'Brasilien'], right: 2,
    fact: '1:0 nach Verlängerung. Das Tor schoss Ferran Torres in der 106. Minute.' },
  { who: 'Pepe', letter: 'R', question: 'Im Mai war der Eurovision Song Contest in Wien. Welches Land hat gewonnen?',
    options: ['Bulgarien', 'Schweden', 'Finnland', 'Rumänien'], right: 0,
    fact: 'Dara gewann mit „Bangaranga“, der erste Sieg für Bulgarien. Deutschland wurde 23.' },
  { who: 'Nikolaus', letter: 'I', question: 'Im April flogen vier Menschen um den Mond und zurück. Wie lange waren sie unterwegs?',
    options: ['rund 3 Tage', 'rund 10 Tage', 'rund 30 Tage', 'rund 90 Tage'], right: 1,
    fact: 'Artemis 2 landete am 10. April im Pazifik. Mein Stiefel-Rundgang dauert länger.' },
  { who: 'Birka', letter: 'F', question: 'Am 12. August verschwand die Sonne komplett hinter dem Mond. Auf welcher Insel?',
    options: ['Rügen', 'Kreta', 'Sizilien', 'Mallorca'], right: 3,
    fact: 'Auf Mallorca war es eine totale Sonnenfinsternis, bei uns nur eine teilweise.' },
  { who: 'Mira', letter: 'A', question: 'Was ist das Jugendwort des Jahres 2026?',
    options: ['Crashout', 'Ragebait', 'Peak', 'Das crazy'], right: 1,
    fact: 'Ragebait: Jemand ärgert dich mit Absicht, damit du reagierst. „Das crazy“ war 2025.' },
  { who: 'Freddi', letter: 'R', question: 'Und das Wort des Jahres 2026? Passt leider auch zu meiner Werkstatt.',
    options: ['Anpassungskrise', 'KI-Ära', 'Brandmauer', 'Drohnenregiment'], right: 0,
    fact: '„Brandmauer“ kam auf Platz 3, „KI-Ära“ war das Wort des Jahres 2025.' },
  { who: 'Weihnachtsmann', letter: 'S', question: 'Olympische Winterspiele in Italien: Welches Land holte das meiste Gold?',
    options: ['Deutschland', 'USA', 'Italien', 'Norwegen'], right: 3,
    fact: '18-mal Gold für Norwegen. Deutschland wurde Fünfter im Medaillenspiegel.' },
  { who: 'Knut', letter: 'E', question: 'Bei der Handball-EM holte Deutschland Silber. In welcher Stadt war das Finale?',
    options: ['Oslo', 'Kopenhagen', 'Herning', 'Malmö'], right: 2,
    fact: 'Dänemark gewann am 1. Februar 34:27 gegen Deutschland, vor eigenem Publikum in Jütland.' },
  { who: 'Maus', letter: 'T', question: 'Piep! Drei Meldungen aus 2026 sind echt, eine habe ich erfunden. Welche?',
    options: ['Einbrecher beim Puddingessen erwischt', 'Stinkende Thunfischdose löst Großeinsatz aus', 'Pinguin fährt heimlich im ICE nach Kiel', 'Schildkröte nach vier Jahren wieder da'], right: 2,
    fact: 'Den Pinguin gibt es nicht. Pudding: Bielefeld. Thunfisch: Dortmund. Schildkröte Harry: Opfenbach.' },
];
export const MAX_STARS = LANTERNS.length + 1;

// tries: je Laterne alle angetippten Antworten in ihrer Reihenfolge.
export const isLit = (state, i) => state.tries[i].includes(LANTERNS[i].right);
export const litCount = state => LANTERNS.filter((_, i) => isLit(state, i)).length;
export const allLit = state => litCount(state) === LANTERNS.length;
export const nextDark = (state, from = 0) => {
  for (let step = 0; step < LANTERNS.length; step++) {
    const i = (from + step) % LANTERNS.length;
    if (!isLit(state, i)) return i;
  }
  return -1;
};
export function answer(state, i, option) {
  if (isLit(state, i) || state.tries[i].includes(option) || !LANTERNS[i].options[option]) return state;
  return { ...state, tries: state.tries.map((tries, n) => n === i ? [...tries, option] : tries) };
}
// Ein Stern je Laterne, die beim ersten Versuch angeht, und einer für den Start.
export const starsFor = state => 1 + LANTERNS.filter((lantern, i) => state.tries[i][0] === lantern.right).length;

// placed: je Feld die Nummer der Laterne, deren Buchstabe dort liegt, oder null.
export const emptySlots = () => Array(COMMAND.length).fill(null);
export const isCommand = placed => placed.map(i => LANTERNS[i]?.letter ?? ' ').join('') === COMMAND;
export const keepRight = placed => placed.map((i, slot) => LANTERNS[i]?.letter === COMMAND[slot] ? i : null);

export const isDone = state => state.started && allLit(state);
export function normalizeState(saved) {
  const valid = saved?.version === 1 && Array.isArray(saved.tries);
  const tries = LANTERNS.map((lantern, i) => {
    const list = valid && Array.isArray(saved.tries[i]) ? saved.tries[i] : [];
    const clean = [...new Set(list.filter(n => Number.isInteger(n) && lantern.options[n]))];
    const hit = clean.indexOf(lantern.right);
    return hit < 0 ? clean : clean.slice(0, hit + 1);
  });
  const state = { version: 1, tries, started: false };
  state.started = Boolean(valid && saved.started && allLit(state));
  return state;
}

// Siegerehrung: letzter Kontostand je Name, wie auf der Bestenliste sortiert.
// own ist der eigene, eben gespeicherte Stand; er fehlt online oft noch.
export function podium(rows, own, isTest = () => false) {
  const players = new Map();
  for (const row of rows) {
    const day = Number(String(row?.solved ?? '').match(/(?:Tag\s*)?(\d+)/i)?.[1] ?? NaN);
    const name = row?.name || 'Unbekannt';
    if (!Number.isFinite(day) || isTest(name)) continue;
    const time = new Date(row.timestamp).getTime() || 0;
    const player = players.get(name) || { name, points: 0, time: -1, days: new Set() };
    if (day >= 1 && day <= 24) player.days.add(day);
    if (time > player.time) { player.time = time; player.points = Number(String(row.points || 0).replace(',', '.')) || 0; }
    players.set(name, player);
  }
  if (own?.name && !isTest(own.name)) {
    const key = [...players.keys()].find(name => name.trim().toLowerCase() === own.name.trim().toLowerCase()) ?? own.name;
    const old = players.get(key);
    players.set(key, { name: key, time: old?.time ?? Infinity, points: own.points, days: new Set([...(old?.days || []), 24]) });
  }
  const list = [...players.values()].sort((a, b) => b.points - a.points || b.days.size - a.days.size || a.time - b.time).slice(0, 3);
  return { list, final: list.length > 0 && list.every(player => player.days.has(24)) };
}
