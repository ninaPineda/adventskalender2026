// Tag 21: Bücherliste. Geraten wird auf der Bücherseite (buecher.html),
// dort wird der Tag auch gewertet.
import { countOpen, normalizeState } from './buecher-rules.js?v=2026-12-22b';

export function setupDay({ appendBubble, readState }) {
  return { handleAnswer() {
    const found = countOpen(normalizeState(readState().buecher));
    setTimeout(() => appendBubble(found
      ? `${found} von 5 Büchern stehen schon auf der Liste. Weiter so! 📚`
      : 'Schreib die Titel nicht mir, sondern auf die Bücherliste. 📚', 'santa'), 720);
    return true;
  } };
}
