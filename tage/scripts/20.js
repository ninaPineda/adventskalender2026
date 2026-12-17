// Tag 20: Die verschwundene Holzlieferung.
// Die richtige Antwort (Dachboden) erledigt der normale Textmodus.
// Nennt man einen anderen Raum, kostet das 1 Stern, aber jeder Raum nur einmal.
// Alles andere (Smalltalk, Tippfehler) kostet nichts.
export const WRONG_ROOM_COST = 1;

// Jeder Raum mit den Wortstämmen, an denen wir ihn erkennen.
export const WRONG_ROOMS = {
  "Nähstube": ["nahstube", "naehstube"],
  "Sägerei": ["sagerei", "saegerei"],
  "Trockenraum": ["trockenraum"],
  "Pausenraum": ["pausenraum", "ofen"],
  "Schlittenhalle": ["schlittenhalle"],
  "Kesselraum": ["kesselraum", "kessel", "keller"],
  "Lackiererei": ["lackiererei"],
  "Tor": ["tor"],
};

export function wrongRoomIn(text) {
  const words = String(text).toLowerCase()
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/ß/g, "ss").replace(/[^a-z0-9 ]/g, " ")
    .split(/\s+/).filter(Boolean);
  for (const [room, stems] of Object.entries(WRONG_ROOMS)) {
    if (words.some(word => stems.includes(word))) return room;
  }
  return null;
}

export function setupDay({ chatLog, saveChat, appendBubble, answerMatches, solutions }) {
  const handleAnswer = (text) => {
    if (solutions[0] && answerMatches(text, solutions[0])) return false;
    const room = wrongRoomIn(text);
    if (!room) return false;
    chatLog.wrongRooms = Array.isArray(chatLog.wrongRooms) ? chatLog.wrongRooms : [];
    if (chatLog.wrongRooms.includes(room)) {
      setTimeout(() => appendBubble(`${room}? Da war ich schon. Kein Holz. Das kostet dich diesmal nichts. 🪵`, "santa"), 720);
      return true;
    }
    chatLog.wrongRooms.push(room);
    saveChat();
    // Wer keine Sterne mehr hat, darf trotzdem weiterraten.
    const charged = updatePoints(-WRONG_ROOM_COST);
    if (charged && savedPlayerName()) logScore();
    setTimeout(() => appendBubble(`${room}? Hab nachgesehen, kein Holz! ${charged ? "−1 Stern. ⭐" : "Sterne hast du keine mehr, also drücke ich ein Auge zu."}`, "santa"), 720);
    return true;
  };
  return { handleAnswer };
}
