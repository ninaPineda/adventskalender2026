// Tag 22: Licht aus! Gesucht wird im Dunkeln (licht.html), dort wird der Tag auch gewertet.
import { TOTAL, countFound, normalizeState } from './licht-rules.js?v=2026-12-22';

export function setupDay({ appendBubble, readState }) {
  return { handleAnswer() {
    const found = countFound(normalizeState(readState().licht));
    setTimeout(() => appendBubble(found
      ? `${found} von ${TOTAL} haben wir schon! Komm, die anderen kichern noch irgendwo. 🔦`
      : 'Rufen bringt nichts, die halten dicht. Wir müssen suchen gehen! 🔦', 'santa'), 720);
    return true;
  } };
}
