// Tag 17: Teddy-Linie in der Werkstatt. Reine Spielregeln ohne Seite,
// damit tests/werkstatt.cjs sie direkt prüfen kann.

export const TEDDY_COUNT = 100;
export const LANES = [
  { id: 'rot', name: 'Rot' },
  { id: 'gelb', name: 'Gelb' },
  { id: 'gruen', name: 'Grün' },
  { id: 'blau', name: 'Blau' },
];
// Tasten am Computer: D F J K (wie beim Zehnfingersystem) oder 1 bis 4.
export const KEYS = { d: 0, f: 1, j: 2, k: 3, 1: 0, 2: 1, 3: 2, 4: 3 };

// Zeiten in Sekunden.
export const HIT_WINDOW = 0.12;   // so weit daneben zählt noch als Treffer
export const EARLY_WINDOW = 0.26; // wer so früh drückt, versaut die Jacke
export const COOLDOWN = 0.08;     // Prellen nach einem Treffer wird ignoriert
export const GAP_START = 0.8;     // Abstand zwischen Teddy 1 und 2
export const GAP_END = 0.34;      // Abstand zwischen Teddy 99 und 100
export const TRAVEL_START = 2.4;  // so lange fährt Teddy 1 vom Horizont bis zur Düse
export const TRAVEL_END = 1.15;   // … und Teddy 100
export const COUNTDOWN = 3;
export const MAX_MISTAKES = 3;     // beim dritten Fehler ist die Schicht vorbei

// Fester Zufall: Alle spielen dieselbe Schicht.
function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildTeddies() {
  const next = random(1712);
  const teddies = [];
  let t = 0;
  for (let i = 0; i < TEDDY_COUNT; i++) {
    if (i > 0) t += GAP_START + (GAP_END - GAP_START) * (i - 1) / (TEDDY_COUNT - 2);
    let lane;
    // Höchstens zweimal hintereinander auf demselben Band.
    do lane = Math.floor(next() * LANES.length);
    while (i >= 2 && lane === teddies[i - 1].lane && lane === teddies[i - 2].lane);
    const travel = TRAVEL_START + (TRAVEL_END - TRAVEL_START) * i / (TEDDY_COUNT - 1);
    teddies.push({ index: i, lane, t: Math.round(t * 1000) / 1000, travel });
  }
  return teddies;
}
export const TEDDIES = buildTeddies();

// Für alle 100 Teddys 10 Sterne, sonst auf volle Zehner abgerundet.
export const starsFor = hits => Math.floor(Math.max(0, Math.min(TEDDY_COUNT, hits)) / 10);

// Ergebnis je Teddy als Text: "." offen, "x" mit Jacke, "-" Fehler
// (verpasst oder zu früh), "o" nicht mehr drangekommen, weil die Schicht vorbei war.
export const emptyResults = () => '.'.repeat(TEDDY_COUNT);
export function normalizeState(saved) {
  const results = typeof saved?.results === 'string' && /^[.xo-]{100}$/.test(saved.results) ? saved.results : emptyResults();
  return { version: 1, results, awarded: Boolean(saved?.awarded) };
}
export const countHits = results => [...results].filter(r => r === 'x').length;
export const countDone = results => [...results].filter(r => r !== '.').length;
export const firstOpen = results => results.indexOf('.');
export const countMistakes = results => [...results].filter(r => r === '-').length;
export const isOut = results => countMistakes(results) >= MAX_MISTAKES;

// Eine Schicht: nimmt Tastendrücke mit Zeitpunkt entgegen und wertet sie.
export class Shift {
  constructor(results = emptyResults()) {
    this.results = [...results];
    this.lastHit = LANES.map(() => -Infinity);
  }
  get text() { return this.results.join(''); }
  get hits() { return countHits(this.results); }
  get done() { return !this.results.includes('.'); }
  get mistakes() { return countMistakes(this.results); }
  get out() { return this.mistakes >= MAX_MISTAKES; }
  // Fehler eintragen. Beim dritten schaltet der Roboter ab, der Rest bleibt liegen.
  mistake(index) {
    if (this.done) return;
    this.results[index] = '-';
    if (this.out) this.results = this.results.map(r => (r === '.' ? 'o' : r));
  }
  // Teddys, die an der Düse vorbei sind, bleiben ohne Jacke.
  expire(time) {
    const missed = [];
    for (const teddy of TEDDIES) {
      if (this.results[teddy.index] === '.' && teddy.t + HIT_WINDOW < time) {
        this.mistake(teddy.index);
        missed.push(teddy.index);
      }
    }
    return missed;
  }
  next(lane) {
    return TEDDIES.find(teddy => teddy.lane === lane && this.results[teddy.index] === '.');
  }
  press(lane, time) {
    const missed = this.expire(time);
    if (this.done) return { type: 'ignored', missed };
    if (time - this.lastHit[lane] < COOLDOWN) return { type: 'ignored', missed };
    const teddy = this.next(lane);
    if (!teddy) return { type: 'empty', missed };
    const early = teddy.t - time;
    if (Math.abs(early) <= HIT_WINDOW) {
      this.results[teddy.index] = 'x';
      this.lastHit[lane] = time;
      return { type: 'hit', index: teddy.index, offset: -early, missed };
    }
    if (early > HIT_WINDOW && early <= EARLY_WINDOW) {
      this.mistake(teddy.index);
      return { type: 'early', index: teddy.index, missed };
    }
    return { type: 'empty', missed };
  }
}

// Ab hier geht es nach einer Pause oder nach dem Neuladen weiter:
// Die Uhr startet so, dass der Countdown abläuft und der nächste offene
// Teddy gerade oben am Horizont auftaucht.
export function resumeTime(results) {
  const start = firstOpen(results);
  if (start < 0) return null;
  const teddy = TEDDIES[start];
  return teddy.t - teddy.travel - COUNTDOWN;
}
