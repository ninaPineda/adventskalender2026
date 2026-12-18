// Tag 19: Holzbestellung. Geladen wird im Sägewerk (saegewerk.html),
// dort wird der Tag auch gewertet.
export function setupDay({ appendBubble, readState }) {
  return { handleAnswer() {
    const sent = Number(readState().saegewerk?.sled) || 0;
    setTimeout(() => appendBubble(sent
      ? `${sent} von 3 Schlitten ${sent === 1 ? 'ist' : 'sind'} schon unterwegs. Weiter so, Birka wartet am Sägewerk! 🛷`
      : 'Per Chat lädt man keine Kisten ein. Ab ins Sägewerk! 🛷', 'santa'), 720);
    return true;
  } };
}
