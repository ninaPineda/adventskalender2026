export function setupDay({ appendBubble }) {
  return { handleAnswer() {
    appendBubble('Tipp die Länder bitte direkt in den Wunschzettel-Globus ein. Der Link steht weiter oben im Chat. 🌍🎅', 'santa');
    return true;
  } };
}
