// Tag 13: Freddi schickt die Bedingungen, gebucht wird auf flug.html,
// und das fertige Ticket geht im Chat an den Weihnachtsmann.
import { TICKET, TICKET_CODE, normalizeState } from './flug-rules.js?v=2026-12-22b';

export function setupDay({ character, locationButton, readState, chatLog = {}, saveChat = () => {}, appendBubble, appendTicket, completeNow, celebrate }) {
  const booked = () => normalizeState(readState().flug).booked;

  if (character === 'freddi') {
    return { handleAnswer(text) {
      if (booked()) appendBubble('Gebucht ist gebucht! Aber was soll ich mit dem Ticket? Schick es dem Weihnachtsmann in seinem Chat. Husch, husch! 🧝', 'santa');
      else if (/ticket|flug|gebucht|wa ?\d{3}/i.test(text)) appendBubble('Bei mir kannst du nichts buchen, ich bin Wichtel und kein Reisebüro. Nimm die Buchungsseite, der Link steht weiter oben. Erst wenn alles stimmt, gibt es ein Ticket. 📋', 'santa');
      else return false;
      return true;
    } };
  }

  let sent = false;
  const sendTicket = () => {
    if (sent || !booked()) return;
    sent = true;
    appendTicket(TICKET);
    appendBubble('Ein Ticket nach Stockholm! Mit Gangplatz fürs Knie, Platz für den Bauch und Kakao. Du hast ja wirklich an alles gedacht. 🥹', 'santa');
    appendBubble('Ich schnappe mir den Sack und renne zum Gate. Bis 17 Uhr bin ich bei den Kindern. Glad Lucia! 🎅✈️🕯️', 'santa');
    // Sofort werten, auch wenn man den Chat gleich wieder verlässt.
    completeNow();
    celebrate();
  };

  if (booked()) {
    locationButton.hidden = false;
    locationButton.textContent = '🎫';
    locationButton.setAttribute('aria-label', 'Ticket senden');
    locationButton.setAttribute('title', 'Ticket senden');
    locationButton.addEventListener('click', sendTicket);
    if (!chatLog.ticketAsked) {
      chatLog.ticketAsked = true;
      saveChat();
      appendBubble('Pling! Freddi schreibt, mein Flug ist gebucht. Schickst du mir das Ticket? Es liegt unten links neben dem Textfeld bereit: einfach auf 🎫 tippen.', 'santa');
    }
  }

  return { handleAnswer(text) {
    const offersTicket = /ticket|bordkarte|flug/i.test(text) || text.toUpperCase().includes(TICKET_CODE);
    if (booked() && offersTicket) sendTicket();
    else if (booked()) appendBubble('Erzähl mir das im Flugzeug! Jetzt brauche ich erst mal mein Ticket. Tipp unten links auf 🎫.', 'santa');
    else if (offersTicket) appendBubble('Ich sehe hier noch kein Ticket. Freddi hat dir geschrieben, was bei der Buchung wichtig ist. 🎅', 'santa');
    else return false;
    return true;
  } };
}
