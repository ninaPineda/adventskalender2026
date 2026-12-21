// Tag 22: Welches Jahr war das? Geraten wird auf der Fotoseite (jahre.html), dort wird der Tag auch gewertet.
import { PHOTOS, normalizeState } from './jahre-rules.js?v=2026-12-22b';

export function setupDay({ appendBubble, readState }) {
  return { handleAnswer() {
    const done = normalizeState(readState().jahre).guesses.length;
    setTimeout(() => appendBubble(done
      ? `${done} von ${PHOTOS.length} Fotos hast du schon. Weiter so! 📸`
      : 'Schreib mir nicht, schau dir lieber die Fotos an! 📸', 'santa'), 720);
    return true;
  } };
}
