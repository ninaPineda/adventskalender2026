// Tag 13: Buchungsseite von WichtelAir. Regeln und Daten in flug-rules.js.
import {
  DAY, AIRPORTS, BAGS, EXTRAS, FARES, FLIGHTS, LETTERS, ROW_COUNT, SOLUTION, TICKET, WING_ROWS, WRONG_BOOKING_COST,
  bagPrice, checkBooking, choiceKey, extraPrice, findFare, missingParts, normalizeState, priceLines, seatInfo, seatPrice, totalPrice,
} from './flug-rules.js?v=2026-12-22b';

const $ = selector => document.querySelector(selector);
const euro = amount => `${amount} €`;
const surcharge = amount => (amount ? `+ ${euro(amount)}` : 'inklusive');
const state = normalizeState(store.read().flug);
const choice = state.choice;
const save = () => store.update({ flug: state });

const REFUSALS = [
  'Freddi gibt die Buchung nicht frei: Mindestens ein Punkt auf seiner Liste passt nicht. Welcher, sagt er nicht.',
  'Wieder abgelehnt. Freddi klopft mit dem Stift auf seine Liste und schaut dich sehr lange an.',
  'Abgelehnt. Freddi murmelt etwas von „kann denn hier keiner lesen“. Geh die Liste noch mal Punkt für Punkt durch.',
];

// Baut eine Auswahlkarte mit echtem Radio- oder Ankreuzfeld.
function option({ type, name, value, checked, title, price, lines = [] }) {
  const label = document.createElement('label');
  label.className = 'option';
  const input = Object.assign(document.createElement('input'), { type, name, value, checked });
  const body = document.createElement('span');
  body.className = 'option-body';
  const heading = document.createElement('b');
  heading.textContent = title;
  body.appendChild(heading);
  for (const line of lines) {
    const small = document.createElement('small');
    small.textContent = line;
    body.appendChild(small);
  }
  const cost = document.createElement('span');
  cost.className = 'option-price';
  cost.textContent = price;
  label.append(input, body, cost);
  return label;
}

function stopsText(legs) {
  if (legs.length === 1) return 'Direktflug';
  return `${legs.length - 1}× umsteigen: ${legs.slice(1).map(next => AIRPORTS[next.from]).join(', ')}`;
}

function renderFlights() {
  $('#flights').replaceChildren(...FLIGHTS.map(flight => {
    const first = flight.legs[0];
    const last = flight.legs.at(-1);
    return option({
      type: 'radio', name: 'flight', value: flight.id, checked: choice.flight === flight.id, price: euro(flight.price),
      title: `${first.dep} – ${last.arr}`,
      lines: [
        `${flight.id} · ${stopsText(flight.legs)} · nach ${AIRPORTS[last.to]}`,
        ...(flight.legs.length > 1 ? flight.legs.map(leg => `${leg.from} ${leg.dep} → ${leg.to} ${leg.arr}`) : []),
        `Fliegt ${flight.daysText} · Bordessen: ${flight.menu}`,
      ],
    });
  }));
}

function renderFares() {
  $('#fares').replaceChildren(...FARES.map(fare => option({
    type: 'radio', name: 'fare', value: fare.id, checked: choice.fare === fare.id,
    title: fare.name, price: `+ ${euro(fare.price)}`, lines: fare.perks,
  })));
}

// Gepäck und Extras hängen am Tarif und werden beim Wechsel neu beschriftet.
function renderBags() {
  const fare = findFare(choice.fare);
  $('#bags').replaceChildren(...BAGS.map(bag => option({
    type: 'radio', name: 'bag', value: String(bag.kg), checked: choice.bag === bag.kg,
    title: bag.name, price: bag.kg ? surcharge(bagPrice(bag.kg, fare)) : euro(0),
  })));
}

function renderExtras() {
  const fare = findFare(choice.fare);
  $('#extras').replaceChildren(...EXTRAS.map(extra => option({
    type: 'checkbox', name: 'extra', value: extra.id, checked: choice.extras.includes(extra.id),
    title: extra.name, price: surcharge(extraPrice(extra, fare)), lines: [extra.note],
  })));
}

const SEAT_NAMES = { standard: 'Standard', front: 'vorne', xl: 'XL' };
function renderSeats() {
  const map = $('#seats');
  map.replaceChildren();
  const head = document.createElement('div');
  head.className = 'seat-row seat-head';
  head.setAttribute('aria-hidden', 'true');
  for (const text of ['A', 'B', 'C', '', 'D', 'E', 'F']) head.appendChild(Object.assign(document.createElement('span'), { textContent: text }));
  map.appendChild(head);
  for (let row = 1; row <= ROW_COUNT; row++) {
    const line = document.createElement('div');
    line.className = `seat-row${WING_ROWS.includes(row) ? ' wing' : ''}`;
    LETTERS.forEach((letter, index) => {
      if (index === 3) line.appendChild(Object.assign(document.createElement('span'), { className: 'row-number', textContent: row }));
      const seat = seatInfo(`${row}${letter}`);
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.seat = seat.id;
      button.className = `seat ${seat.type}${seat.state === 'free' ? '' : ` ${seat.state}`}`;
      button.disabled = seat.state !== 'free';
      const status = { free: `frei, ${SEAT_NAMES[seat.type]}, ${euro(seat.price)}`, taken: 'besetzt', child: 'besetzt, Kind' }[seat.state];
      button.setAttribute('aria-label', `Platz ${seat.id}, ${status}${seat.wing ? ', über dem Flügel' : ''}`);
      button.setAttribute('aria-pressed', String(choice.seat === seat.id));
      if (seat.state === 'child') button.textContent = '🧒';
      line.appendChild(button);
    });
    map.appendChild(line);
  }
}

function renderSummary() {
  const list = $('#priceLines');
  list.replaceChildren();
  for (const [name, price] of priceLines(choice)) {
    list.append(Object.assign(document.createElement('dt'), { textContent: name }), Object.assign(document.createElement('dd'), { textContent: euro(price) }));
  }
  if (!list.children.length) list.append(Object.assign(document.createElement('dt'), { textContent: 'Noch nichts ausgewählt.' }));
  $('#total').textContent = euro(totalPrice(choice));
  const seat = seatInfo(choice.seat);
  $('#seatStatus').textContent = seat ? `Gewählt: Platz ${seat.id}, ${seatPrice(seat, findFare(choice.fare)) ? euro(seat.price) : 'inklusive'}.` : 'Noch kein Platz gewählt.';
}

function feedback(text) {
  $('#feedback').textContent = text;
  $('#feedback').hidden = !text;
}

function changed() {
  feedback('');
  save();
  renderSummary();
}

$('#booking').addEventListener('change', event => {
  const { name, value, checked } = event.target;
  if (name === 'flight') choice.flight = value;
  if (name === 'bag') choice.bag = Number(value);
  if (name === 'extra') choice.extras = EXTRAS.map(extra => extra.id).filter(id => (id === value ? checked : choice.extras.includes(id)));
  if (name === 'fare') { choice.fare = value; renderBags(); renderExtras(); }
  changed();
});

$('#seats').addEventListener('click', event => {
  const button = event.target.closest('button[data-seat]');
  if (!button || button.disabled) return;
  choice.seat = choice.seat === button.dataset.seat ? '' : button.dataset.seat;
  for (const seat of document.querySelectorAll('#seats button')) seat.setAttribute('aria-pressed', String(seat.dataset.seat === choice.seat));
  changed();
});

$('#booking').addEventListener('submit', event => {
  event.preventDefault();
  const missing = missingParts(choice);
  if (missing.length) { feedback(`Es fehlt noch: ${missing.join(', ')}.`); return; }
  if (checkBooking(choice).length) {
    const key = choiceKey(choice);
    if (state.rejected.includes(key)) { feedback('Genau diese Buchung hat Freddi schon abgelehnt. Ändere erst etwas. Das kostet dich diesmal keinen Stern.'); return; }
    const text = REFUSALS[Math.min(state.rejected.length, REFUSALS.length - 1)];
    state.rejected.push(key);
    save();
    // Wer keine Sterne mehr hat, darf trotzdem weiter buchen.
    const charged = updatePoints(-WRONG_BOOKING_COST);
    if (charged && savedPlayerName()) logScore();
    feedback(`${text} ${charged ? '−1 Stern. ⭐' : 'Du hast keine Sterne mehr, also drückt er bei der Gebühr ein Auge zu.'}`);
    return;
  }
  state.booked = true;
  save();
  // Freddi meldet sich auch in seinem Chat.
  const chat = store.read().chats?.[String(DAY)];
  if (chat?.version === 'freddi-flug-1' && !chat.booked) {
    chat.messages.push({ sender: 'santa', text: 'Flug, Gepäck, Sitzplatz, Kakao, 149 €. Alles abgehakt! Ich bin beeindruckt, und das passiert mir nur alle hundert Jahre. Jetzt schick dem Weihnachtsmann sein Ticket in den Chat, sonst steht er ohne da! 🧝✅' });
    chat.booked = true;
    store.saveChat(String(DAY), chat);
  }
  showTicket();
  scrollTo({ top: 0 });
  $('#done').focus({ preventScroll: true });
});

function showTicket() {
  $('#booking').hidden = true;
  $('#done').hidden = false;
  $('#ticket').replaceChildren(createTicketCard(TICKET));
  const openDay = currentChatDay('santa');
  if (opened.has(DAY)) {
    $('#doneText').textContent = 'Das Ticket ist schon beim Weihnachtsmann. Guten Flug! 🎅';
    $('#sendLink').textContent = 'Zum Chat mit dem Weihnachtsmann →';
  } else if (openDay && openDay < DAY) {
    $('#doneText').textContent = `Im Chat mit dem Weihnachtsmann ist noch Tag ${openDay} offen. Löse den zuerst, dann kannst du ihm dort das Ticket schicken. Es geht nicht verloren.`;
    $('#sendLink').textContent = `Zu Tag ${openDay} →`;
    $('#sendLink').href = `template.html?contact=santa&tag=${openDay}`;
  } else {
    $('#doneText').textContent = 'Jetzt muss das Ticket nur noch zum Weihnachtsmann. Im Chat liegt es unten links neben dem Textfeld bereit: einfach auf 🎫 tippen.';
  }
}

await loadInitialProgress();
if (opened.has(DAY) && !state.booked) Object.assign(state, { choice: { ...SOLUTION }, booked: true });
renderFlights();
renderFares();
renderBags();
renderSeats();
renderExtras();
renderSummary();
if (state.booked) showTicket();
