// Tag 17: Teddy-Linie. Gespielt wird auf dem Remote-Arbeitsplatz
// (werkstatt.html), dort wird der Tag auch gewertet.
import { countDone, normalizeState } from './werkstatt-rules.js?v=2026-12-22b';

export function setupDay({ appendBubble, readState }) {
  return { handleAnswer() {
    const done = countDone(normalizeState(readState().werkstatt).results);
    appendBubble(done
      ? `Die Schicht läuft noch, ${done} von 100 Teddys sind durch! Zurück an den Roboter, die anderen frieren. 🧸🥶`
      : 'Schreiben näht keine Jacken. Ab an den Remote-Arbeitsplatz! 🤖🧸', 'santa');
    return true;
  } };
}
