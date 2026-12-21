// Tag 16: In der Lackiererei ist die Kakao-Ringleitung geplatzt. Freddi schickt
// Wichtel an die Ventile und merkt sich, was schon zu ist („V4 auf“ dreht wieder
// auf). Geprüft wird am Netz aus kakao-net.js: Leck trocken, alle Werkstätten
// versorgt, und kein Ventil zu viel.
import { VALVES, NORMALLY_CLOSED, ANSWER, simulate } from './kakao-net.js?v=2026-12-22b';

const list = numbers => {
  const names = [...numbers].sort((a, b) => a - b).map(n => `V${n}`);
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} und ${names.at(-1)}` : names[0];
};
const isAre = numbers => (numbers.length > 1 ? 'sind' : 'ist');
const OPEN_WORDS = /(?<!\p{L})(auf|aufdrehen|aufmachen|öffnen|oeffnen|öffne|oeffne|offen)(?!\p{L})/iu;
const RESET_WORDS = /(?<!\p{L})alle(s)?(?!\p{L}).*(?<!\p{L})(auf|offen|öffnen|oeffnen)(?!\p{L})|(?<!\p{L})(zurücksetzen|zuruecksetzen|reset|von vorne)(?!\p{L})/iu;

// Nimmt eine Chatnachricht und die bisher zugedrehten Ventile und gibt den neuen
// Stand mit Freddis Antwort zurück. solved: true nur bei der richtigen Lösung.
export function turnValves(text, closedBefore = []) {
  let closed = new Set(closedBefore.map(Number));
  if (RESET_WORDS.test(text) && !/\d/.test(text)) {
    return { closed: [], solved: false, reply: 'Alle Wichtel runter von den Leitern, alles wieder auf. Es spritzt fröhlich weiter. 💦' };
  }
  const numbers = [...new Set((text.match(/\d+/g) || []).map(Number))];
  if (!numbers.length) return null;
  const unknown = numbers.filter(n => !VALVES[n]);
  if (unknown.length) return { closed: [...closed], solved: false, reply: `${list(unknown)}? Das gibt es auf meinem Plan nicht. Die Ventile heißen V1 bis V13. 🧐` };
  const fixed = numbers.filter(n => NORMALLY_CLOSED.includes(n));
  const named = numbers.filter(n => !NORMALLY_CLOSED.includes(n));
  const notes = [];
  if (fixed.length) notes.push(`${list(fixed)} ${isAre(fixed)} schon zu, schwarz heißt zu. Das bleibt auch so. ☝️`);
  if (OPEN_WORDS.test(text) && !/\bzu\b/i.test(text)) {
    const wasClosed = named.filter(n => closed.has(n));
    named.forEach(n => closed.delete(n));
    if (wasClosed.length) notes.unshift(`Okay, ${list(wasClosed)} ${isAre(wasClosed)} wieder auf.`);
    else if (named.length) notes.unshift(`${list(named)} ${isAre(named)} doch gar nicht zu.`);
  } else {
    named.forEach(n => closed.add(n));
  }
  closed = [...closed].sort((a, b) => a - b);
  const prefix = notes.length ? `${notes.join(' ')} ` : '';
  if (!closed.length) return { closed, solved: false, reply: `${prefix}Gerade ist bei mir kein Ventil zugedreht. Es spritzt weiter. 💦` };
  const now = `Zu ${isAre(closed)} jetzt: ${list(closed)}.`;
  const { leaking, dry } = simulate(closed);
  if (leaking) return { closed, solved: false, reply: `${prefix}${now} Es spritzt immer noch! 💦 Irgendwo kommt noch Kakao rein.` };
  if (dry.length) return { closed, solved: false, reply: `${prefix}${now} Das Leck ist dicht 👍, aber in der ${dry.join(' und in der ')} kommt kein Kakao mehr an! Welches Ventil soll wieder auf? Schreib zum Beispiel „V4 auf“.` };
  if (closed.length > ANSWER.length) return { closed, solved: false, reply: `${prefix}${now} Dicht, und alle haben Kakao. Aber ${closed.length} Wichtel auf Leitern? Das geht mit weniger! Welches kann wieder auf? 🪜` };
  return { closed, solved: true, reply: `${prefix}${now} Zack, dicht! Und alle anderen Werkstätten haben weiter Kakao. Ausgleichsbehälter, Bodenleitung und Rückschlagventil, du hast nichts übersehen. Respekt! 🔧 Das hat uns einen halben Tag gerettet, und den brauchen wir: noch sechs Tage bis zum Beladen. ⏱️📋⭐` };
}

export function setupDay({ appendBubble, chatLog = {}, saveChat = () => {}, complete, celebrate }) {
  return {
    handleAnswer(text) {
      const result = turnValves(text, chatLog.closedValves || []);
      if (!result) {
        if (!/ventil|zu ?dreh|zudreh|schlie(ß|ss)|absperr/i.test(text)) return false;
        setTimeout(() => appendBubble('Welche denn? Ich brauche Nummern, zum Beispiel „V3 und V8“. 📋', 'santa'), 720);
        return true;
      }
      chatLog.closedValves = result.closed;
      saveChat();
      if (result.solved) {
        appendBubble(result.reply, 'santa');
        celebrate();
        complete();
      } else {
        setTimeout(() => appendBubble(result.reply, 'santa'), 720);
      }
      return true;
    },
  };
}
