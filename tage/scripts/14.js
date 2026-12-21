// Tag 14: Rudolf sitzt im Stall fest. Gespielt wird im Videoanruf (stall.html),
// dort wird der Tag auch gewertet.
import { has, normalizeState } from './stall-rules.js?v=2026-12-22b';

export function setupDay({ appendBubble, readState }) {
  return { handleAnswer(text) {
    const state = normalizeState(readState().stall);
    if (/route|karte|stockholm/i.test(text) && !has(state, 'truhe')) {
      appendBubble('Route klingt super, aber die Karte liegt noch in der Kartenkiste. Und die ist zu. Komm in den Videoanruf, dann knacken wir sie zusammen! 🦌', 'santa');
    } else if (state.done.length) {
      appendBubble('Ich halte das Handy noch in der Hufe! Komm zurück in den Videoanruf, wir waren gerade so gut dabei. 🦌📹', 'santa');
    } else {
      appendBubble('Schreiben bringt mich hier nicht raus. Komm in den Videoanruf und zeig mir, was ich anfassen soll! 🦌📹', 'santa');
    }
    return true;
  } };
}
