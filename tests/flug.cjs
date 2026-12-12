// Tag 13: Flugbuchung. Genau eine Kombination erfüllt Freddis Bedingungen.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

const vm = require('node:vm');

// Einfaches DOM, das für Buchungsseite und Bordkarte reicht.
function makeElement(tag = 'div') {
  return { tag, children: [], dataset: {}, attributes: {}, listeners: {}, hidden: false, className: '', own: '',
    classList: { add() {}, remove() {}, toggle() {} },
    get textContent() { return this.own + this.children.map(child => child.textContent).join(' '); },
    set textContent(value) { this.own = String(value); this.children = []; },
    append(...items) { this.children.push(...items); }, appendChild(item) { this.children.push(item); },
    replaceChildren(...items) { this.own = ''; this.children = items; },
    setAttribute(name, value) { this.attributes[name] = value; }, addEventListener(name, fn) { this.listeners[name] = fn; },
    closest() { return this; }, focus() {}, scrollTo() {}, before() {}, remove() {}, querySelectorAll() { return []; },
    all(name) { return this.children.flatMap(child => [...(child.tag === name ? [child] : []), ...child.all(name)]); } };
}
const ticketCard = () => { const app = read('app.js'); const start = app.indexOf('function createTicketCard'); return app.slice(start, app.indexOf('function renderChatInbox', start)); };

// Buchungsseite einmal durchspielen: unvollständig, abgelehnt, gebucht, neu geladen.
async function bookingPage(rules) {
  let state = { chats: { 13: { version: 'freddi-flug-1', messages: [] } } };
  let stars = 2;
  async function open(openDay = 13) {
    const nodes = {};
    const context = vm.createContext({ ...rules, console, DAY: 13, opened: new Set(), currentChatDay: () => openDay, loadInitialProgress: async () => {}, savedPlayerName: () => '',
      logScore() { throw Error('Ohne Namen nichts melden'); },
      updatePoints(amount) { if (stars + amount < 0) return false; stars += amount; return true; }, scrollTo() {},
      store: { read: () => structuredClone(state), update: changes => Object.assign(state, structuredClone(changes)), saveChat: (id, chat) => { state.chats[id] = structuredClone(chat); } },
      document: { querySelector: key => nodes[key] ||= makeElement(), createElement: makeElement, querySelectorAll: () => nodes['#seats'].all('button') } });
    vm.runInContext(ticketCard(), context);
    await vm.runInContext(`(async()=>{${read('tage/scripts/flug.js').replace(/^import [\s\S]*?;\n/m, '')}})()`, context);
    const change = (name, value, checked = true) => nodes['#booking'].listeners.change({ target: { name, value, checked } });
    const seat = id => nodes['#seats'].listeners.click({ target: nodes['#seats'].all('button').find(button => button.dataset.seat === id) });
    const submit = () => nodes['#booking'].listeners.submit({ preventDefault() {} });
    return { nodes, change, seat, submit };
  }
  let page = await open();
  assert.equal(page.nodes['#flights'].all('input').length, 13);
  assert.equal(page.nodes['#seats'].all('button').length, 144);
  page.submit();
  assert.match(page.nodes['#feedback'].textContent, /fehlt noch: Flug, Tarif, Sitzplatz/);
  assert.equal(stars, 2, 'unvollständig kostet nichts');
  page.change('flight', 'WA 731'); page.change('fare', 'schlitten'); page.change('bag', '23'); page.seat('17D');
  page.seat('16B'); assert.equal(state.flug.choice.seat, '17D', 'besetzte Plätze sind nicht wählbar');
  page.change('extra', 'kakao'); page.change('extra', 'priority'); page.change('extra', 'bart'); page.change('extra', 'bart', false);
  assert.equal(page.nodes['#total'].textContent, '151 €');
  page.submit();
  assert.match(page.nodes['#feedback'].textContent, /nicht frei/);
  assert.ok(!state.flug.booked);
  assert.equal(stars, 1);
  page.submit();
  assert.equal(stars, 1, 'dieselbe Buchung kostet nicht doppelt');
  page = await open();
  page.submit();
  assert.equal(stars, 1, 'auch nach dem Neuladen nicht');
  page.change('extra', 'bart'); page.submit(); assert.equal(stars, 0);
  page.change('extra', 'decke'); page.submit(); assert.equal(stars, 0, 'nie unter null');
  assert.match(page.nodes['#feedback'].textContent, /keine Sterne mehr/);
  page.change('extra', 'bart', false); page.change('extra', 'decke', false);
  assert.equal(page.nodes['#total'].textContent, '151 €', 'Auswahl bleibt nach dem Neuladen');
  page.change('fare', 'rentier');
  assert.equal(page.nodes['#total'].textContent, '149 €');
  page.submit();
  assert.ok(state.flug.booked);
  assert.equal(stars, 0, 'die richtige Buchung kostet nichts');
  assert.equal(page.nodes['#booking'].hidden, true);
  assert.match(page.nodes['#ticket'].textContent, /WA 731.*17D.*LUCIA13/);
  assert.equal(state.chats[13].messages.length, 1);
  page = await open(12);
  assert.match(page.nodes['#doneText'].textContent, /Tag 12 offen/);
  assert.match(page.nodes['#sendLink'].href, /tag=12/);
}

// Die Bordkarte erscheint im Chat und bleibt im gespeicherten Verlauf.
function chatWithTicket({ TICKET }) {
  const gamey = read('tage/gamey.js');
  const start = gamey.indexOf('function createChatBubble');
  const context = vm.createContext({ document: { createElement: makeElement } });
  vm.runInContext(ticketCard() + gamey.slice(start, gamey.indexOf('function setupSantaChat')), context);
  const bubble = context.createChatBubble(JSON.parse(JSON.stringify({ kind: 'ticket', sender: 'user', ticket: TICKET })));
  assert.match(bubble.className, /user-message/);
  assert.match(bubble.textContent, /Billund BLL.*Stockholm ARN.*17D/);
}

(async () => {
  const rules = await import('../tage/scripts/flug-rules.js');
  const { FLIGHTS, FARES, BAGS, EXTRAS, LETTERS, ROW_COUNT, SOLUTION, TICKET, BUDGET, seatInfo, checkBooking, totalPrice, normalizeState, emptyChoice, findFlight } = rules;

  assert.equal(new Date('2026-12-13T12:00:00Z').getUTCDay(), 0, 'Der 13. Dezember 2026 ist ein Sonntag');

  // Alle Kombinationen durchprobieren.
  const seats = [];
  for (let row = 1; row <= ROW_COUNT; row++) for (const letter of LETTERS) {
    const seat = seatInfo(`${row}${letter}`);
    assert.ok(seat.state, seat.id);
    if (seat.state === 'free') seats.push(seat.id);
  }
  const extraSets = Array.from({ length: 1 << EXTRAS.length }, (_, bits) => EXTRAS.filter((_, i) => bits & (1 << i)).map(extra => extra.id));
  const valid = [];
  const singleFaults = new Set();
  for (const flight of FLIGHTS) for (const fare of FARES) for (const { kg: bag } of BAGS) for (const seat of seats) for (const extras of extraSets) {
    const choice = { flight: flight.id, fare: fare.id, bag, seat, extras };
    const faults = checkBooking(choice);
    if (!faults.length) valid.push(choice);
    if (faults.length === 1) singleFaults.add(faults[0]);
  }
  assert.deepEqual(valid, [SOLUTION]);
  assert.equal(totalPrice(SOLUTION), BUDGET);
  // Jede wichtige Bedingung wird wirklich gebraucht: Ohne sie gäbe es weitere Lösungen.
  for (const name of ['wochentag', 'abflug', 'ankunft', 'stopps', 'umstieg', 'gulasch', 'sack', 'knie', 'nachbar', 'fluegel', 'kinder', 'vorrang', 'kakao', 'budget']) {
    assert.ok(singleFaults.has(name), `Bedingung „${name}“ entscheidet nie allein`);
  }

  // Knappe Fallen im Flugplan.
  const faultsOf = changes => checkBooking({ ...SOLUTION, ...changes });
  assert.deepEqual(faultsOf({ flight: 'WA 312' }), ['wochentag']);
  assert.deepEqual(faultsOf({ flight: 'WA 207' }), ['abflug']);
  assert.deepEqual(faultsOf({ flight: 'WA 524' }), ['umstieg']);
  assert.deepEqual(faultsOf({ flight: 'WA 533' }), ['umstieg']);
  assert.deepEqual(faultsOf({ flight: 'WA 745' }), ['ankunft']);
  assert.deepEqual(faultsOf({ flight: 'WA 802' }), ['ankunft']);
  assert.deepEqual(faultsOf({ flight: 'WA 856' }), ['stopps']);
  assert.deepEqual(faultsOf({ flight: 'WA 609' }), ['gulasch']);
  assert.deepEqual(faultsOf({ flight: 'WA 418' }), ['budget']);
  assert.deepEqual(faultsOf({ fare: 'schlitten' }), ['budget']);
  assert.equal(totalPrice({ ...SOLUTION, fare: 'schlitten' }), 151);
  assert.deepEqual(faultsOf({ bag: 20 }), ['sack']);
  assert.deepEqual(faultsOf({ seat: '' }), ['unvollständig']);

  // Gespeicherter Stand.
  assert.deepEqual(normalizeState(undefined), { version: 1, choice: emptyChoice(), rejected: [], booked: false });
  assert.equal(normalizeState({ version: 1, choice: SOLUTION, booked: true }).booked, true);
  assert.equal(normalizeState({ version: 1, choice: { ...SOLUTION, seat: '16D' }, booked: true }).booked, false);
  assert.equal(normalizeState({ version: 1, choice: { seat: '7F', flight: 'XX', extras: ['nix'] } }).choice.seat, '');

  // Ticket, Lösung und Hinweise passen zusammen.
  const legs = findFlight(SOLUTION.flight).legs;
  assert.equal(TICKET.flight, SOLUTION.flight);
  assert.equal(TICKET.seat, SOLUTION.seat);
  assert.equal(TICKET.dep, legs[0].dep);
  assert.equal(TICKET.arr, legs.at(-1).arr);
  const answer = JSON.parse(read('solutions.json'))['13'][0][0];
  for (const part of ['WA 731', 'Rentier', '23 kg', '17D', 'Vorrang', 'Kakao']) assert.ok(answer.includes(part), `${part} fehlt: ${answer}`);

  // Beide Chats: Freddi verlinkt die Buchung, der Weihnachtsmann wartet auf das Ticket.
  const freddi = read('tage/content/13.html');
  assert.match(freddi, /href="flug\.html"/);
  assert.match(freddi, /149 €/);
  assert.match(freddi, /falsche Buchung kostet dich 1 Stern/);
  assert.match(freddi, /Hinweise gibt es heute keine/);
  assert.match(freddi, /data-chat-version="freddi-flug-1"/);
  const bookingHtml = read('tage/flug.html');
  assert.match(bookingHtml, /href="#reiseinfos"/);
  assert.match(bookingHtml, /id="reiseinfos"[\s\S]*45 Minuten[\s\S]*40 Minuten[\s\S]*55 Minuten[\s\S]*90 Minuten/);
  const santaChat = read('tage/content/13-santa.html');
  assert.match(santaChat, /Freddi/);
  assert.ok(fs.existsSync(path.join(root, 'assets/avatars/freddi.svg')));

  const { setupDay } = await import('../tage/scripts/13.js');
  function chat(character, flug) {
    const log = { bubbles: [], tickets: 0, completed: 0 };
    const button = { hidden: true, listeners: {}, setAttribute() {}, addEventListener(name, fn) { this.listeners[name] = fn; } };
    const game = setupDay({ character, locationButton: button, readState: () => ({ flug }),
      appendBubble: (text, sender) => log.bubbles.push([text, sender]), appendTicket: () => log.tickets++,
      completeNow: () => log.completed++, celebrate() {} });
    return { log, button, game };
  }
  const booked = { version: 1, choice: SOLUTION, booked: true };
  let c = chat('santa', undefined);
  assert.equal(c.button.hidden, true);
  assert.equal(c.game.handleAnswer('Hier ist dein Ticket LUCIA13'), true);
  assert.equal(c.log.completed, 0, 'ohne Buchung kein Ticket');
  c = chat('freddi', booked);
  assert.equal(c.button.hidden, true);
  assert.equal(c.game.handleAnswer('Ticket'), true);
  assert.equal(c.log.completed, 0, 'das Ticket gehört zum Weihnachtsmann');
  c = chat('santa', booked);
  assert.equal(c.button.hidden, false);
  c.button.listeners.click(); c.button.listeners.click();
  assert.equal(c.log.tickets, 1);
  assert.equal(c.log.completed, 1);
  c = chat('santa', booked);
  assert.equal(c.game.handleAnswer('Wo bist du?'), true);
  assert.equal(c.log.completed, 0);
  c.game.handleAnswer('Hier kommt dein Ticket!');
  assert.equal(c.log.completed, 1);
  await bookingPage(rules);
  chatWithTicket(rules);
  console.log('OK: day thirteen has exactly one valid booking, near misses fail for one reason, ticket is sent once to Santa.');
})().catch(error => { console.error(error); process.exit(1); });
