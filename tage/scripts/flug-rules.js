// Tag 13: Flugbuchung. Flüge, Preise, Sitzplan und Freddis Bedingungen.
// Darstellung in flug.js, Freddis Liste im Chat in tage/content/13.html.

export const DAY = 13;
export const BUDGET = 149;
export const WRONG_BOOKING_COST = 1; // Sterne je abgelehnter Buchung
export const TICKET_CODE = 'LUCIA13';

// Alle Zeiten sind Ortszeiten (Dänemark, Norwegen und Schweden haben dieselbe).
// days: 0 = Sonntag bis 6 = Samstag. Der 13. Dezember 2026 ist ein Sonntag.
const DAILY = [0, 1, 2, 3, 4, 5, 6];
const leg = (from, dep, to, arr) => ({ from, dep, to, arr });
export const FLIGHTS = [
  { id: 'WA 101', price: 49, days: DAILY, daysText: 'täglich', menu: 'Waffel mit Puderzucker', legs: [leg('BLL', '08:15', 'ARN', '09:40')] },
  { id: 'WA 207', price: 52, days: DAILY, daysText: 'täglich', menu: 'Käsebrot', legs: [leg('BLL', '10:20', 'CPH', '11:10'), leg('CPH', '12:05', 'ARN', '13:20')] },
  { id: 'WA 524', price: 57, days: DAILY, daysText: 'täglich', menu: 'Tomatensuppe', legs: [leg('BLL', '10:50', 'OSL', '12:00'), leg('OSL', '13:10', 'ARN', '14:10')] },
  { id: 'WA 312', price: 58, days: [1, 2, 3, 4, 5, 6], daysText: 'Mo bis Sa', menu: 'Zimtschnecke', legs: [leg('BLL', '10:55', 'ARN', '12:20')] },
  { id: 'WA 856', price: 39, days: DAILY, daysText: 'täglich', menu: 'Knäckebrot', legs: [leg('BLL', '10:55', 'CPH', '11:45'), leg('CPH', '12:40', 'GOT', '13:25'), leg('GOT', '14:20', 'ARN', '15:05')] },
  { id: 'WA 533', price: 55, days: DAILY, daysText: 'täglich', menu: 'Kartoffelsalat', legs: [leg('BLL', '11:15', 'GOT', '12:10'), leg('GOT', '12:55', 'ARN', '13:55')] },
  { id: 'WA 731', price: 63, days: DAILY, daysText: 'täglich', menu: 'Linsensuppe', legs: [leg('BLL', '11:20', 'OSL', '12:30'), leg('OSL', '13:55', 'ARN', '14:55')] },
  { id: 'WA 418', price: 71, days: DAILY, daysText: 'täglich', menu: 'Pilzpfanne', legs: [leg('BLL', '11:30', 'ARN', '12:55')] },
  { id: 'WA 609', price: 59, days: DAILY, daysText: 'täglich', menu: 'Rentiergulasch', legs: [leg('BLL', '11:40', 'CPH', '12:30'), leg('CPH', '13:30', 'ARN', '14:45')] },
  { id: 'WA 745', price: 54, days: DAILY, daysText: 'täglich', menu: 'Gemüselasagne', legs: [leg('BLL', '12:10', 'CPH', '13:00'), leg('CPH', '14:00', 'ARN', '15:15')] },
  { id: 'WA 802', price: 45, days: DAILY, daysText: 'täglich', menu: 'Brezel', legs: [leg('BLL', '13:25', 'NYO', '14:50')] },
  { id: 'WA 913', price: 78, days: [0, 6], daysText: 'Sa und So', menu: 'Erbsensuppe', legs: [leg('BLL', '13:40', 'ARN', '15:05')] },
  { id: 'WA 967', price: 44, days: DAILY, daysText: 'täglich', menu: 'Milchreis', legs: [leg('BLL', '16:10', 'ARN', '17:35')] },
];

export const AIRPORTS = {
  BLL: 'Billund', ARN: 'Stockholm-Arlanda', NYO: 'Stockholm-Skavsta',
  CPH: 'Kopenhagen', OSL: 'Oslo', GOT: 'Göteborg',
};

// handKg: erlaubtes Gewicht in der Kabine. freeBagKg: Aufgabegepäck im Preis.
export const FARES = [
  { id: 'kufe', name: 'Kufe', price: 0, handKg: 3, freeBagKg: 0, freeSeats: [], freeExtras: [], rebook: false,
    perks: ['kleine Tasche bis 3 kg', 'Umbuchung nicht möglich', 'Sitzplatz kostet extra'] },
  { id: 'schlitten', name: 'Schlitten', price: 24, handKg: 8, freeBagKg: 0, freeSeats: [], freeExtras: [], rebook: true,
    perks: ['Handgepäck bis 8 kg', 'Umbuchung kostenlos', 'Sitzplatz kostet extra'] },
  { id: 'rentier', name: 'Rentier', price: 59, handKg: 8, freeBagKg: 20, freeSeats: ['standard'], freeExtras: [], rebook: true,
    perks: ['Handgepäck bis 8 kg', '1 Aufgabegepäck bis 20 kg', 'Umbuchung kostenlos', 'Standard-Sitzplatz inklusive'] },
  { id: 'goldnase', name: 'Goldnase', price: 119, handKg: 12, freeBagKg: 32, freeSeats: ['standard', 'front', 'xl'], freeExtras: ['priority', 'kakao'], rebook: true,
    perks: ['Handgepäck bis 12 kg', '1 Aufgabegepäck bis 32 kg', 'Umbuchung kostenlos', 'alle Sitzplätze, Vorrang und Kakao inklusive'] },
];

// Preis für ein aufgegebenes Gepäckstück. Was im Tarif steckt, wird angerechnet.
export const BAGS = [
  { kg: 0, price: 0, name: 'Kein Aufgabegepäck' },
  { kg: 20, price: 29, name: '1 Gepäckstück bis 20 kg' },
  { kg: 23, price: 38, name: '1 Gepäckstück bis 23 kg' },
  { kg: 32, price: 52, name: '1 Gepäckstück bis 32 kg' },
];

export const EXTRAS = [
  { id: 'priority', price: 12, name: 'Vorrang beim Einsteigen', note: 'Du gehst als Erster an Bord.' },
  { id: 'kakao', price: 6, name: 'Heißer Kakao am Platz', note: 'Mit Sahne, so oft du magst.' },
  { id: 'bart', price: 5, name: 'Bartversicherung', note: 'Deckt Kakao, Krümel und Turbulenzen.' },
  { id: 'decke', price: 4, name: 'Kuscheldecke', note: 'Kariert. Darf nicht mitgenommen werden.' },
];

// ---------------------------------------------------------------- Sitzplan
// Eine Zeile je Reihe, Plätze A B C (Gang) D E F. o = frei, x = besetzt, k = Kind.
const SEAT_ROWS = [
  'xooxxo', 'xxoxoo', 'oxxoox', 'xxoxxo', // 1–4 vorne
  'oxxoox', 'xoxxxo', 'xxoxxk', 'oxxoox', 'xxoxox', // 5–9
  'oxxxxo', 'xxoxxx', 'xoooox', 'oxxoox', 'xxxoox', 'xooxxo', // 10–15 Flügel, 11/12 XL
  'oxxoxx', 'xoooox', 'oxxoox', 'xxxxoo', 'xoxoox', // 16–20
  'kkxxkk', 'xkkkkx', 'kxkkxk', 'xoxoox', // 21–24
];
export const ROW_COUNT = SEAT_ROWS.length;
export const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
export const WING_ROWS = [10, 11, 12, 13, 14, 15];
const SEAT_PRICES = { standard: 8, front: 14, xl: 19 };
const seatState = (row, letter) => ({ o: 'free', x: 'taken', k: 'child' })[SEAT_ROWS[row - 1]?.[LETTERS.indexOf(letter)]];

export function seatInfo(id) {
  const match = /^(\d{1,2})([A-F])$/.exec(id || '');
  const row = Number(match?.[1]);
  if (!match || row < 1 || row > ROW_COUNT) return null;
  const type = row <= 4 ? 'front' : row === 11 || row === 12 ? 'xl' : 'standard';
  return { id, row, letter: match[2], type, price: SEAT_PRICES[type], state: seatState(row, match[2]), wing: WING_ROWS.includes(row) };
}

// ------------------------------------------------------------------ Auswahl
const byId = (list, id) => list.find(entry => entry.id === id);
export const findFlight = id => byId(FLIGHTS, id);
export const findFare = id => byId(FARES, id);
export const emptyChoice = () => ({ flight: '', fare: '', bag: 0, seat: '', extras: [] });

export function normalizeState(saved) {
  const choice = emptyChoice();
  const old = saved?.version === 1 && saved.choice ? saved.choice : {};
  if (findFlight(old.flight)) choice.flight = old.flight;
  if (findFare(old.fare)) choice.fare = old.fare;
  if (BAGS.some(bag => bag.kg === old.bag)) choice.bag = old.bag;
  if (seatInfo(old.seat)?.state === 'free') choice.seat = old.seat;
  if (Array.isArray(old.extras)) choice.extras = EXTRAS.map(extra => extra.id).filter(id => old.extras.includes(id));
  // Schon abgelehnte Kombinationen kosten beim zweiten Mal nichts mehr.
  const rejected = Array.isArray(saved?.rejected) ? saved.rejected.filter(key => typeof key === 'string') : [];
  return { version: 1, choice, rejected, booked: Boolean(saved?.booked) && checkBooking(choice).length === 0 };
}

export const choiceKey = choice => [choice.flight, choice.fare, choice.bag, choice.seat, ...choice.extras].join('|');

export function bagPrice(kg, fare) {
  const priceOf = weight => BAGS.find(bag => bag.kg === weight).price;
  return Math.max(0, priceOf(kg) - (fare ? priceOf(fare.freeBagKg) : 0));
}
export const seatPrice = (seat, fare) => (fare?.freeSeats.includes(seat.type) ? 0 : seat.price);
export const extraPrice = (extra, fare) => (fare?.freeExtras.includes(extra.id) ? 0 : extra.price);

export function priceLines(choice) {
  const lines = [];
  const flight = findFlight(choice.flight);
  const fare = findFare(choice.fare);
  const seat = seatInfo(choice.seat);
  if (flight) lines.push([`Flug ${flight.id}`, flight.price]);
  if (fare) lines.push([`Tarif ${fare.name}`, fare.price]);
  if (choice.bag) lines.push([`Aufgabegepäck bis ${choice.bag} kg`, bagPrice(choice.bag, fare)]);
  if (seat) lines.push([`Sitzplatz ${seat.id}`, seatPrice(seat, fare)]);
  for (const extra of EXTRAS) if (choice.extras.includes(extra.id)) lines.push([extra.name, extraPrice(extra, fare)]);
  return lines;
}
export const totalPrice = choice => priceLines(choice).reduce((sum, [, price]) => sum + price, 0);

export function missingParts(choice) {
  return [['flight', 'Flug'], ['fare', 'Tarif'], ['seat', 'Sitzplatz']].filter(([key]) => !choice[key]).map(([, name]) => name);
}

// ------------------------------------------------------ Freddis Bedingungen
export const minutes = time => { const [h, m] = time.split(':').map(Number); return h * 60 + m; };
const AT_AIRPORT = minutes('09:30') + 25;       // Frühstück, dann Fahrt zum Flughafen
const BAG_DROP_CLOSES = 45;                     // Minuten vor Abflug
const DEADLINE = minutes('16:45');              // in der Altstadt
const BAG_BELT = 40;                            // Landung bis Koffer auf dem Band
const TRANSFER = { ARN: 55, NYO: 90 };          // Flughafen bis Altstadt
export const SACK_KG = 1.5 + 300 * 0.065;       // 21 kg
const BOOK_KG = 5;

// Gibt die Namen der verletzten Bedingungen zurück; leer heißt: alles passt.
export function checkBooking(choice) {
  if (missingParts(choice).length) return ['unvollständig'];
  const flight = findFlight(choice.flight);
  const fare = findFare(choice.fare);
  const seat = seatInfo(choice.seat);
  const legs = flight.legs;
  const last = legs.at(-1);
  const neighbour = { A: 'B', B: null, C: 'B', D: 'E', E: null, F: 'E' }[seat.letter];
  const childNear = Array.from({ length: 7 }, (_, i) => seat.row - 3 + i)
    .some(row => LETTERS.some(letter => seatState(row, letter) === 'child'));
  const rules = {
    wochentag: flight.days.includes(0),
    abflug: minutes(legs[0].dep) - BAG_DROP_CLOSES >= AT_AIRPORT,
    ankunft: minutes(last.arr) + BAG_BELT + TRANSFER[last.to] <= DEADLINE,
    stopps: legs.length <= 2,
    umstieg: legs.slice(1).every((next, i) => minutes(next.dep) - minutes(legs[i].arr) >= (next.from === 'OSL' ? 80 : 50)),
    gulasch: flight.menu !== 'Rentiergulasch',
    sack: choice.bag >= SACK_KG,
    buch: fare.handKg >= BOOK_KG,
    umbuchbar: fare.rebook,
    knie: seat.letter === 'D', // Nur hier liegt der Gang links.
    nachbar: Boolean(neighbour) && seatState(seat.row, neighbour) === 'free',
    fluegel: !seat.wing,
    kinder: !childNear,
    vorrang: choice.extras.includes('priority'),
    kakao: choice.extras.includes('kakao'),
    budget: totalPrice(choice) <= BUDGET,
  };
  return Object.keys(rules).filter(name => !rules[name]);
}

// ------------------------------------------------------------------- Ticket
// Einzige Kombination, die alles erfüllt (geprüft in tests/flug.cjs).
export const SOLUTION = { flight: 'WA 731', fare: 'rentier', bag: 23, seat: '17D', extras: ['priority', 'kakao'] };

export const TICKET = {
  from: 'BLL', to: 'ARN', via: 'Oslo', flight: 'WA 731', date: '13. Dez. 2026',
  dep: '11:20', arr: '14:55', seat: '17D', fare: 'Rentier', bag: '23 kg', code: TICKET_CODE,
};
