// Tag 23: Das Hallentor. Repariert wird am Schaltkasten (tor.html),
// dort wird der Tag auch gewertet.
import { normalizeState } from './tor-rules.js?v=2026-12-23';

export function setupDay({ appendBubble, readState }) {
  return { handleAnswer() {
    const fixed = normalizeState(readState().tor).fixed.length;
    setTimeout(() => appendBubble(fixed
      ? 'Ein kaputtes Kabel hast du schon ausgetauscht. Eins fehlt noch! 🔧'
      : 'Nicht mir schreiben, ab an den Schaltkasten! Da liegt auch die Schere. ✂️', 'santa'), 720);
    return true;
  } };
}
