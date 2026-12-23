// Tag 24: Lichter für Rudolf. Gespielt wird an der Startbahn (lichter.html),
// dort wird der Tag auch gewertet.
import { LANTERNS, allLit, litCount, normalizeState } from './lichter-rules.js?v=2026-12-24';

export function setupDay({ appendBubble, readState }) {
  return { handleAnswer() {
    const state = normalizeState(readState().lichter), lit = litCount(state);
    setTimeout(() => appendBubble(allLit(state)
      ? 'Alle Lichter sind an! Jetzt fehlt nur noch das Startkommando. Ruf es mir an der Startbahn zu! 📣'
      : lit ? `${lit} von ${LANTERNS.length} Laternen leuchten schon. Ich seh wieder meine Hufe! 🏮`
        : 'Ich kann nichts lesen, hier ist alles weiß! Komm zur Startbahn. 🌨️', 'santa'), 720);
    return true;
  } };
}
