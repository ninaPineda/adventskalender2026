// Tag 16: In der Lackiererei ist die Kakao-Ringleitung geplatzt. Freddi will
// wissen, welche Ventile zu müssen. Geprüft wird am Netz aus kakao-net.js:
// Leck trocken, alle Werkstätten versorgt, und kein Ventil zu viel.
import { VALVES, NORMALLY_CLOSED, ANSWER, simulate } from './kakao-net.js?v=2026-12-16';

const list = numbers => numbers.map(n => `V${n}`).join(numbers.length === 2 ? ' und ' : ', ');

// Antwort auf eine Liste von Ventilnummern. solved: true nur bei der richtigen Antwort.
export function judge(numbers) {
  const named = [...new Set(numbers.map(Number))];
  const unknown = named.filter(n => !VALVES[n]);
  if (unknown.length) return { solved: false, reply: `${list(unknown)}? Das gibt es auf meinem Plan nicht. Die Ventile heißen V1 bis V13. 🧐` };
  const already = named.filter(n => NORMALLY_CLOSED.includes(n));
  const turned = named.filter(n => !NORMALLY_CLOSED.includes(n));
  const note = already.length ? ` Und ${list(already)} ${already.length > 1 ? 'sind' : 'ist'} übrigens schon zu. Schwarz heißt zu! ☝️` : '';
  if (!turned.length) return { solved: false, reply: `Da muss niemand auf die Leiter, ${list(already)} ${already.length > 1 ? 'sind' : 'ist'} schon zu. Schwarz heißt zu! Und es spritzt immer noch. 💦` };
  const { leaking, dry } = simulate(turned);
  if (leaking) return { solved: false, reply: `Die Wichtel haben ${list(turned)} zugedreht. Es spritzt immer noch! 💦 Irgendwo kommt noch Kakao rein.${note}` };
  if (dry.length) return { solved: false, reply: `Das Leck ist dicht. 👍 Aber jetzt kommt in der ${dry.join(' und in der ')} kein Kakao mehr an. Ohne Kakao arbeitet da keiner! 😤` };
  const needed = ANSWER.length;
  if (turned.length > needed) return { solved: false, reply: `Dicht, und alle haben Kakao. Aber ${turned.length} Ventile? Das geht mit weniger. Für jedes Ventil muss ein Wichtel auf die Leiter! 🪜` };
  return { solved: true, reply: `${list(turned)}, zack, zu! Das Leck tropft nur noch nach, und alle anderen Werkstätten haben weiter Kakao. Ausgleichsbehälter und Rückschlagventil gesehen, Respekt! 🔧 Das hat uns einen halben Tag gerettet. Den brauchen wir auch, noch sechs Tage bis zum Beladen. ⏱️📋⭐` };
}

export function setupDay({ appendBubble, complete, celebrate }) {
  return {
    handleAnswer(text) {
      const numbers = (text.match(/\d+/g) || []).map(Number);
      if (!numbers.length) {
        if (!/ventil|zu ?dreh|zudreh|schlie(ß|ss)|absperr/i.test(text)) return false;
        setTimeout(() => appendBubble('Welche denn? Ich brauche Nummern, zum Beispiel „V3 und V8“. 📋', 'santa'), 720);
        return true;
      }
      const { solved, reply } = judge(numbers);
      if (solved) {
        appendBubble(reply, 'santa');
        celebrate();
        complete();
      } else {
        setTimeout(() => appendBubble(reply, 'santa'), 720);
      }
      return true;
    },
  };
}
