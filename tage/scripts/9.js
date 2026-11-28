const quizReplies = [
  `Genau, Kai Pflaume! Zwei Weihnachtsmänner in einem Auto. 🎅

2/3 · Wo habe ich mich beim Toilettengang verlaufen?
A · An einer Raststätte in Hamburg
B · Im Bahnhof von Köln
C · Auf einer Fähre`,
  `Richtig, an der Raststätte. Das Klo habe ich schneller gefunden als den Ausgang. 🙃

3/3 · Wie hieß die Zeitung mit meinem Kreuzworträtsel?
A · Nordpol-Kurier
B · Flensburger Rentierpost
C · Korvatunturi Anzeiger`,
  "Korvatunturi Anzeiger, genau! Drei von drei. Jetzt bin ich gespannt, ob Rudolf auch so gut aufgepasst hat. 🦌⭐",
];

export function setupDay({ chatLog, appendBubble, answerMatches, solutions, complete, celebrate }) {
  if (chatLog.quizIndex === quizReplies.length) complete();

  return {
    handleAnswer(text) {
      const index = chatLog.quizIndex || 0;
      if (index === quizReplies.length) return true;

      if (!answerMatches(text, solutions[index])) {
        appendBubble("Das war's noch nicht. Versuch es nochmal mit A, B oder C. 🎅", "santa");
        return true;
      }

      chatLog.quizIndex = index + 1;
      appendBubble(quizReplies[index], "santa");
      if (chatLog.quizIndex === quizReplies.length) {
        celebrate();
        complete();
      }
      return true;
    },
  };
}
