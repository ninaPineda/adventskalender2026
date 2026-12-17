// Tag 18: Welches Teil ist falsch gebaut?
// Die richtige Antwort (B) erledigt der normale Textmodus.
// Ein falscher Buchstabe kostet 1 Stern, jeder Buchstabe nur einmal.
// Alles andere (Smalltalk, Tippfehler) kostet nichts.
export const WRONG_GUESS_COST = 1;
export const LETTERS = ["A", "B", "C", "D"];

// Erkennt "C", "c", "Teil C", "Foto C", "Klotz C!" usw.
export function guessedLetter(text) {
  const match = String(text).trim().match(/^(?:(?:teil|foto|klotz|bild|nummer|nr)\.?\s*)?([a-d])[\s.!?]*$/i);
  return match ? match[1].toUpperCase() : null;
}

export function setupDay({ chatLog, saveChat, appendBubble, answerMatches, solutions }) {
  const handleAnswer = (text) => {
    if (solutions[0] && answerMatches(text, solutions[0])) return false;
    const letter = guessedLetter(text);
    if (!letter) return false;
    chatLog.wrongGuesses = Array.isArray(chatLog.wrongGuesses) ? chatLog.wrongGuesses : [];
    if (chatLog.wrongGuesses.includes(letter)) {
      setTimeout(() => appendBubble(`${letter} hab ich schon nachgemessen. Passt genau. Das kostet dich diesmal nichts. 📏`, "santa"), 720);
      return true;
    }
    chatLog.wrongGuesses.push(letter);
    saveChat();
    // Wer keine Sterne mehr hat, darf trotzdem weiterraten.
    const charged = updatePoints(-WRONG_GUESS_COST);
    if (charged && savedPlayerName()) logScore();
    setTimeout(() => appendBubble(`${letter}? Hab nachgemessen, passt genau zur Zeichnung. ${charged ? "−1 Stern. ⭐" : "Sterne hast du keine mehr, also drücke ich ein Auge zu."}`, "santa"), 720);
    return true;
  };
  return { handleAnswer };
}
