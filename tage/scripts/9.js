const recordings = [
  "InDerWeihnachtsBa\u0308ckerei.MP3",
  "AllIWantForChristmas.MP3",
  "RockingAroundTheChristmasTree.MP3",
];

export function setupDay({ chatLog, appendBubble, appendAudio, answerMatches, solutions, complete, celebrate }) {
  const sendRecording = index => {
    appendAudio(
      `../assets/day-9/${recordings[index]}`,
      `Sprachnachricht ${index + 1} von ${recordings.length}`,
    );
  };

  if (chatLog.quizIndex === recordings.length) complete();
  if (!chatLog.messages.length) sendRecording(0);

  return {
    handleAnswer(text) {
      const index = chatLog.quizIndex || 0;
      if (index === recordings.length) return true;

      if (!answerMatches(text, solutions[index])) {
        appendBubble("Das ist es noch nicht. Hör noch mal rein und schick mir den Liedtitel. 🎧", "santa");
        return true;
      }

      const nextIndex = index + 1;
      chatLog.quizIndex = nextIndex;
      if (nextIndex === recordings.length) {
        appendBubble("Genau! Jetzt sind alle drei auf meiner Weihnachtsplaylist. Danke fürs Raushören! 🎅🎶", "santa");
        celebrate();
        complete();
      } else {
        appendBubble("Stimmt! Das kommt auf meine Playlist. Hör mal hier rein. 🎅", "santa");
        sendRecording(nextIndex);
      }
      return true;
    },
  };
}
