// Tag 14: Rudolfs Stall im Videoanruf. Die Regeln stehen in stall-rules.js.
import {
  ITEMS, PLACES, LEGS, ROUTE, START, GOAL, MAX_LEG, MAX_TOTAL,
  checkRoute, clock, combine, finishStep, has, inventory, legLength, normalizeState, routeText, starsForTime, tryCode, useOn,
} from './stall-rules.js?v=2026-12-22b';

const el = id => document.getElementById(id);
const call = document.querySelector('.call');
const room = el('room'), scene = el('scene'), speech = el('speech'), pip = el('pip');
const closeup = el('closeup'), body = el('closeupBody'), status = el('closeupStatus');
const icon = name => `<svg aria-hidden="true"><use href="#${name}"/></svg>`;

let state = normalizeState(store.read().stall);
let selected;
const persist = () => store.update({ stall: { version: 1, done: [...state.done], seconds: Math.floor(state.seconds) } });

function say(text) {
  speech.textContent = text;
  pip.classList.remove('talking');
  void pip.offsetWidth;
  pip.classList.add('talking');
}

// ---------------------------------------------------------------------------
// Kamera: Der Stall ist breiter als der Bildschirm
// ---------------------------------------------------------------------------
let pan = 0, range = 0;
function setPan(value) {
  pan = Math.max(0, Math.min(range, value));
  scene.style.transform = `translateX(${-pan}px)`;
  el('panLeft').disabled = pan < 1;
  el('panRight').disabled = pan > range - 1;
  document.querySelector('.pan').classList.toggle('off', range < 1);
}
function resize() {
  const width = call.clientWidth, height = call.clientHeight;
  const before = range ? pan / range : 0;
  const scale = Math.max(height / 900, width / 1600);
  scene.style.width = `${1600 * scale}px`;
  scene.style.height = `${900 * scale}px`;
  range = Math.max(0, 1600 * scale - width);
  setPan(before * range);
}
el('panLeft').addEventListener('click', () => setPan(pan - call.clientWidth * .75));
el('panRight').addEventListener('click', () => setPan(pan + call.clientWidth * .75));
addEventListener('resize', resize);
addEventListener('keydown', event => {
  if (closeup.open || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  setPan(pan + (event.key === 'ArrowLeft' ? -1 : 1) * call.clientWidth * .4);
});
let drag, dragged = false;
room.addEventListener('pointerdown', event => { drag = { x: event.clientX, pan }; dragged = false; });
addEventListener('pointermove', event => {
  if (!drag) return;
  const distance = event.clientX - drag.x;
  // Ein Finger wackelt beim Tippen. Erst ab 18 Pixeln wird die Kamera geschwenkt.
  if (Math.abs(distance) > 18) { dragged = true; room.classList.add('dragging'); }
  if (dragged) setPan(drag.pan - distance);
});
for (const name of ['pointerup', 'pointercancel']) addEventListener(name, () => { drag = undefined; room.classList.remove('dragging'); });

// ---------------------------------------------------------------------------
// Inventar
// ---------------------------------------------------------------------------
const ABOUT = {
  gabel: 'Eine Heugabel. Damit könnte ich irgendwo drin herumstochern.',
  lampeLeer: 'Eine komische lila Lampe. Geht nicht an, das Batteriefach ist leer.',
  batterien: 'Zwei Batterien, frisch geladen. Wo passen die rein?',
  schwarzlicht: 'Sie leuchtet! Ganz lila. Was soll ich anleuchten?',
  zettelLinks: 'Ein halber Zettel. Da fehlt die rechte Seite.',
  zettelRechts: 'Ein halber Zettel. Da fehlt die linke Seite.',
  zettelGanz: 'Der ganze Zettel. Soll ich ihn noch mal in die Kamera halten?',
  karte: 'Die Flugkarte! Tipp auf „Ansehen“, dann planen wir die Route.',
  schluessel: 'Der Stallschlüssel. Ich weiß sogar, wo der reinpasst.',
};
let shown = inventory(state);
function render() {
  const items = inventory(state);
  if (!items.includes(selected)) selected = undefined;
  el('inventory').innerHTML = items.map(id =>
    `<button class="slot${shown.includes(id) ? '' : ' new'}" data-item="${id}" aria-pressed="${id === selected}" aria-label="${ITEMS[id].name}" title="${ITEMS[id].name}">${icon(`item-${id}`)}</button>`).join('');
  shown = items;
  el('viewItem').hidden = !ITEMS[selected]?.view;
  const show = (id, visible) => el(id).toggleAttribute('hidden', !visible);
  show('sceneFork', !has(state, 'gabel'));
  show('hayHole', has(state, 'heu'));
  show('calendarUv', has(state, 'kalender'));
  show('schrankClosed', !has(state, 'schrank'));
  show('schrankOpen', has(state, 'schrank'));
  show('truheClosed', !has(state, 'truhe'));
  show('truheOpen', has(state, 'truhe'));
  show('doorClosed', !has(state, 'tuer'));
  show('doorOpen', has(state, 'tuer'));
  el('kisteLid').setAttribute('transform', has(state, 'kiste') ? 'rotate(-28 592 420)' : '');
}
el('inventory').addEventListener('click', event => {
  const id = event.target.closest('[data-item]')?.dataset.item;
  if (!id) return;
  if (id === selected) {
    if (ITEMS[id].view) { viewItem(id); return; }
    selected = undefined;
    say('Okay, ich stecke es wieder weg.');
  } else if (selected && combine(selected, id)) {
    achieve(combine(selected, id));
    return;
  } else {
    selected = id;
    say(ABOUT[id]);
  }
  render();
  el('inventory').querySelector(`[data-item="${id}"]`)?.focus({ preventScroll: true });
});
el('viewItem').addEventListener('click', () => viewItem(selected));

const DONE = {
  gabel: 'Hab sie! Eine Heugabel kann man immer gebrauchen.',
  kiste: 'Klick! Da sind Batterien drin. Und ein halber Zettel.',
  heu: 'Da ist was! Eine lila Lampe. Wer versteckt denn eine Lampe im Heu?',
  lampe: 'Batterien rein, Klappe zu … und sie leuchtet lila! Das ist Schwarzlicht!',
  schrank: 'Offen! Möhren, Äpfel … und die andere Hälfte vom Zettel!',
  zettel: 'Passt genau zusammen! Soll ich den Zettel in die Kamera halten? Tipp ihn an.',
  truhe: 'JAAA! Die Flugkarte! Und der Stallschlüssel! Bevor ich losrenne: Hilfst du mir noch mit der Route?',
  route: 'Perfekt, die Route habe ich im Kopf. Und jetzt: Schlüssel raus und ab durch die Tür!',
};
function achieve(step) {
  if (!finishStep(state, step)) return false;
  selected = step === 'lampe' ? 'schwarzlicht' : step === 'zettel' ? 'zettelGanz' : undefined;
  persist();
  render();
  if (DONE[step]) say(DONE[step]);
  return true;
}

// ---------------------------------------------------------------------------
// Dinge im Stall antippen
// ---------------------------------------------------------------------------
const WRONG_USE = ['Das passt hier nicht. Aber schön, dass du kreativ bist.', 'Hm, nee. Damit komme ich hier nicht weiter.', 'Ich hab’s versucht. Es sah albern aus.'];
let wrongUses = 0;
const SPOTS = {
  gabel: () => achieve('gabel'),
  uhr() { say('Die Uhr steht schon ewig. Darunter hängt ein Schild: „Frühfütterung“.'); showClock(); },
  kalender() {
    say(has(state, 'kalender') ? 'Krass, Geheimschrift! Die Wichtel haben echt zu viel Freizeit.' : 'Unser Kalender. Da unten war mal was, aber ich erkenne nichts mehr.');
    showCalendar();
  },
  kiste() {
    if (has(state, 'kiste')) { say('Die Werkzeugkiste ist leer. Bis auf einen alten Keks. Moment … jetzt ist sie ganz leer.'); return; }
    say('Drei Rädchen, und über jedem ein Bild. Die kommen mir bekannt vor.');
    showLock('kiste');
  },
  futterplan() { say('Mein Futterplan. Früher stand da einfach „viel“. Jetzt muss man rechnen.'); showPlan(); },
  heu() { say(has(state, 'heu') ? 'Im Heu ist nichts mehr. Nur noch Heu.' : 'Da glitzert was im Heu! Aber mit den Hufen komme ich nicht ran. Ich bräuchte was zum Stochern.'); },
  schrank() {
    if (has(state, 'schrank')) { say('Der Futterschrank. Ich nehme nur EINE Möhre. Versprochen.'); return; }
    say('Der Futterschrank. Das Schloss will eine Uhrzeit von mir.');
    showLock('schrank');
  },
  truhe() {
    if (has(state, 'truhe')) { say('Die Kartenkiste ist leer. Alles Wichtige habe ich schon.'); return; }
    say('Die Kartenkiste! Drei Ziffern. Irgendwo muss stehen, wie man darauf kommt.');
    showLock('truhe');
  },
  tuer() {
    if (!has(state, 'truhe')) say('Zu. Richtig zu. Der Schlüssel liegt in der Kartenkiste ganz rechts im Stall.');
    else if (!has(state, 'route')) say('Halt, erst die Route! Sonst stehe ich draußen und fliege nach Portugal. Schau auf die Flugkarte.');
    else say('Nimm den Schlüssel aus meinem Gepäck, dann schließe ich auf!');
  },
};
function touch(spot) {
  if (has(state, 'tuer')) return;
  if (selected && !ITEMS[selected].view) {
    const step = useOn(selected, spot);
    if (step && !has(state, step)) {
      if (step === 'tuer' && !has(state, 'route')) { SPOTS.tuer(); return; }
      achieve(step);
      if (step === 'kalender') SPOTS.kalender();
      if (step === 'tuer') finish();
      return;
    }
    // Schlösser und Schilder darf man immer anschauen, auch mit etwas in der Hufe.
    if (!step && ['heu', 'tuer'].includes(spot)) { say(WRONG_USE[wrongUses++ % WRONG_USE.length]); return; }
  }
  SPOTS[spot]?.();
}
scene.addEventListener('click', event => {
  if (dragged) { dragged = false; return; }
  const spot = event.target.closest('[data-spot]')?.dataset.spot || nearestSpot(event);
  if (spot) touch(spot);
});
// Knapp daneben getippt zählt auch. Wo der Gegenstand in der Hufe hinpasst,
// darf man noch deutlich weiter danebenliegen.
function nearestSpot({ clientX: x, clientY: y }) {
  let best, bestDistance = Infinity;
  for (const node of scene.querySelectorAll('[data-spot]')) {
    const box = node.getBoundingClientRect();
    const distance = Math.hypot(Math.max(box.left - x, 0, x - box.right), Math.max(box.top - y, 0, y - box.bottom));
    const reach = selected && useOn(selected, node.dataset.spot) ? 70 : 28;
    if (box.width && distance <= reach && distance < bestDistance) { best = node.dataset.spot; bestDistance = distance; }
  }
  return best;
}
scene.addEventListener('keydown', event => {
  const spot = event.target.closest('[data-spot]');
  if (!spot || !['Enter', ' '].includes(event.key)) return;
  event.preventDefault();
  touch(spot.dataset.spot);
});

// ---------------------------------------------------------------------------
// Nahaufnahmen
// ---------------------------------------------------------------------------
function open(title, html) {
  el('closeupTitle').textContent = title;
  body.innerHTML = html;
  status.textContent = '';
  if (!closeup.open) closeup.showModal();
}
el('closeupClose').addEventListener('click', () => closeup.close());
closeup.addEventListener('click', event => { if (event.target === closeup) closeup.close(); });
function wrong(text) {
  status.textContent = text;
  body.classList.remove('wrong');
  void body.offsetWidth;
  body.classList.add('wrong');
}

function showPlan() {
  const sum = (...parts) => `<div class="sum">${parts.map(part => PICTURES[part] ? `<svg role="img" aria-label="${PICTURES[part]}"><use href="#${part}"/></svg>` : `<span>${part}</span>`).join('')}</div>`;
  open('Futterplan', `<div class="board">${sum('moehre', '+', 'moehre', '+', 'moehre', '=', '12')}${sum('apfel', '+', 'moehre', '=', '11')}${sum('keks', '×', 'moehre', '=', '8')}</div>`);
}
const PICTURES = { apfel: 'Apfel', keks: 'Keks', moehre: 'Möhre', glocke: 'Glocken', hufeisen: 'Hufeisen', laterne: 'Laternen' };

function showClock() {
  const numbers = Array.from({ length: 12 }, (_, i) => {
    const angle = (i + 1) * Math.PI / 6;
    return `<text x="${150 + 104 * Math.sin(angle)}" y="${150 - 104 * Math.cos(angle) + 9}" font-size="26" font-weight="700" text-anchor="middle" fill="var(--stall-ink)">${i + 1}</text>`;
  }).join('');
  const ticks = Array.from({ length: 60 }, (_, i) => `<path d="M150 18v${i % 5 ? 5 : 11}" transform="rotate(${i * 6} 150 150)" stroke="var(--stall-ink)" stroke-width="${i % 5 ? 1.5 : 3}"/>`).join('');
  open('Wanduhr', `<svg viewBox="0 0 300 350" role="img" aria-label="Stehen gebliebene Uhr: Der kleine Zeiger steht zwischen 9 und 10, der große auf der 8. Auf dem Schild steht Frühfütterung."><circle cx="150" cy="150" r="146" fill="var(--stall-ink-soft)"/><circle cx="150" cy="150" r="135" fill="var(--stall-wheel)"/>${ticks}${numbers}<path d="M150 150V84" transform="rotate(290 150 150)" stroke="var(--stall-ink)" stroke-width="10" stroke-linecap="round"/><path d="M150 150V48" transform="rotate(240 150 150)" stroke="var(--stall-ink)" stroke-width="5" stroke-linecap="round"/><circle cx="150" cy="150" r="9" fill="var(--stall-route)"/><rect x="50" y="306" width="200" height="38" rx="6" fill="var(--stall-select)"/><text x="150" y="333" font-size="24" font-weight="700" text-anchor="middle" fill="var(--stall-ink)">Frühfütterung</text></svg>`);
}

function showCalendar() {
  const uv = has(state, 'kalender');
  const days = Array.from({ length: 31 }, (_, i) => `<li${i === 0 ? ' style="grid-column-start:2"' : ''} class="${i < 13 ? 'past' : i === 13 ? 'today' : ''}">${i + 1}</li>`).join('');
  open('Wandkalender', `<div class="month${uv ? ' uv' : ''}"><b>Dezember</b><ol>${days}</ol>${uv
    ? '<p class="secret">Frühfütterung<br>+ 2 Std. 35 Min.<br>= Futterschrank</p>'
    : '<p>14.: Weihnachtsmann abholen!</p>'}</div>`);
  if (!uv) status.textContent = 'Unter den Tagen schimmert das Papier ein bisschen. Seltsam.';
}

const LOCKS = {
  kiste: { title: 'Werkzeugkiste', symbols: ['apfel', 'keks', 'moehre'], size: 3, lead: 'Jedes Bild steht für eine Ziffer.' },
  schrank: { title: 'Futterschrank', size: 4, lead: 'Das Schloss zeigt eine Uhrzeit: Stunden und Minuten.' },
  truhe: { title: 'Kartenkiste', size: 3, lead: 'Drei Ziffern. Auf der Kiste klebt noch ein Fetzen Papier: „Siehe Zettel“.' },
};
const FAILS = ['Nichts. Sitzt bombenfest.', 'Klemmt. Noch mal nachrechnen?', 'Leider nein. Ich hab extra dran gerüttelt.'];
let fails = 0;
// Eingestellte Ziffern bleiben stehen, wenn man zwischendurch nachsehen geht.
const wheels = { kiste: [0, 0, 0], schrank: [0, 0, 0, 0], truhe: [0, 0, 0] };
function showLock(id) {
  const lock = LOCKS[id], digits = wheels[id];
  const wheel = i => `<div class="wheel">${lock.symbols ? `<svg role="img" aria-label="${PICTURES[lock.symbols[i]]}"><use href="#${lock.symbols[i]}"/></svg>` : ''}<button data-wheel="${i}" data-by="1" aria-label="Ziffer ${i + 1} höher">▲</button><output aria-live="polite">${digits[i]}</output><button data-wheel="${i}" data-by="-1" aria-label="Ziffer ${i + 1} niedriger">▼</button></div>`;
  open(lock.title, `<p class="lead">${lock.lead}</p><div class="wheels">${digits.map((_, i) => (id === 'schrank' && i === 2 ? '<span class="colon">:</span>' : '') + wheel(i)).join('')}</div><button class="action" id="tryLock">Aufmachen</button>`);
  body.querySelectorAll('[data-wheel]').forEach(button => button.addEventListener('click', () => {
    const i = Number(button.dataset.wheel);
    digits[i] = (digits[i] + Number(button.dataset.by) + 10) % 10;
    body.querySelectorAll('output')[i].textContent = digits[i];
    status.textContent = '';
  }));
  el('tryLock').addEventListener('click', () => {
    if (!tryCode(state, id, digits.join(''))) { wrong(FAILS[fails++ % FAILS.length]); return; }
    selected = undefined;
    persist();
    render();
    closeup.close();
    say(DONE[id]);
  });
}

// Der Riss geht mitten durchs Hufeisen: Erst beide Hälften ergeben die Rechnung.
function showNote(part) {
  const tear = '182 0 168 40 190 82 166 120 186 160 170 200';
  const clip = { zettelLinks: `0 0 ${tear} 0 200`, zettelRechts: `360 0 ${tear} 360 200` }[part];
  const label = { zettelLinks: 'Linke Zettelhälfte: Glocken mal ein halbes Bild', zettelRechts: 'Rechte Zettelhälfte: ein halbes Bild, mal Laternen, ergibt drei Kästchen', zettelGanz: 'Zettel: Glocken mal Hufeisen mal Laternen ergibt die drei Ziffern der Kartenkiste' }[part];
  const image = (name, x) => `<use href="#${name}" x="${x}" y="52" width="56" height="60"/>`;
  open(ITEMS[part].name, `<svg viewBox="0 0 360 200" role="img" aria-label="${label}">${clip ? `<clipPath id="torn"><polygon points="${clip}"/></clipPath>` : ''}<g ${clip ? 'clip-path="url(#torn)"' : ''}><rect width="360" height="200" fill="var(--stall-paper)"/>${image('glocke', 42)}${image('hufeisen', 150)}${image('laterne', 258)}<g font-size="38" font-weight="700" text-anchor="middle" fill="var(--stall-ink)"><text x="125" y="95">×</text><text x="232" y="95">×</text></g><g fill="var(--stall-wheel)" stroke="var(--stall-ink)" stroke-width="3"><rect x="121" y="138" width="34" height="42" rx="5"/><rect x="163" y="138" width="34" height="42" rx="5"/><rect x="205" y="138" width="34" height="42" rx="5"/></g><text x="98" y="171" font-size="38" font-weight="700" text-anchor="middle" fill="var(--stall-ink)">=</text>${part === 'zettelGanz' ? `<polyline points="${tear}" fill="none" stroke="var(--stall-line)" stroke-width="2"/>` : ''}</g></svg>`);
}

let route = [START];
function showMap() {
  const solved = has(state, 'route');
  const drawn = solved ? ROUTE : route;
  const inRoute = (a, b) => drawn.some((place, i) => i && ((drawn[i - 1] === a && place === b) || (drawn[i - 1] === b && place === a)));
  const last = drawn.at(-1);
  const legs = LEGS.map(([a, b]) => `<path class="leg${inRoute(a, b) ? ' on' : ''}" d="M${PLACES[a].x} ${PLACES[a].y}L${PLACES[b].x} ${PLACES[b].y}"/>`).join('');
  const kms = LEGS.map(([a, b, km]) => {
    const t = { 'umea-stockholm': .6, 'lulea-sundsvall': .34, 'tampere-stockholm': .36, 'vaasa-sundsvall': .42 }[`${a}-${b}`] ?? .5;
    return `<text class="km" x="${PLACES[a].x + (PLACES[b].x - PLACES[a].x) * t}" y="${PLACES[a].y + (PLACES[b].y - PLACES[a].y) * t + 4}">${km}</text>`;
  }).join('');
  const places = Object.entries(PLACES).map(([id, place]) => {
    const next = !solved && last !== GOAL && !drawn.includes(id) && legLength(last, id);
    return `<g class="place${drawn.includes(id) ? ' on' : ''}${next ? ' next' : ''}" data-place="${id}" role="button" tabindex="0" aria-label="${place.name}${next ? `, ${next} Kilometer` : ''}"><circle class="tap" cx="${place.x}" cy="${place.y}" r="21"/><circle class="ring" cx="${place.x}" cy="${place.y}" r="11"/><circle class="dot" cx="${place.x}" cy="${place.y}" r="${id === START || id === GOAL ? 8 : 6}"/><text x="${place.x}" y="${place.y + (id === 'stockholm' || id === 'turku' ? 25 : -14)}">${place.name}</text></g>`;
  }).join('');
  const distances = drawn.slice(1).map((place, i) => legLength(drawn[i], place));
  open('Flugkarte', `<ul class="map-rules"><li>Ich schaffe höchstens <b>${MAX_LEG} km am Stück</b>. Danach muss ich landen und die Nase abkühlen.</li><li>Die ganze Strecke muss <b>kürzer als ${MAX_TOTAL} km</b> sein, sonst bin ich zu spät da.</li></ul>
    <svg class="map" viewBox="0 0 360 470" role="group" aria-label="Karte vom Weihnachtsdorf bis Stockholm"><rect width="360" height="470" class="sea"/><path class="land" d="M0 0H360V470H244Q226 420 238 372 208 300 222 236 244 190 270 160 262 128 222 112 190 108 180 130 182 168 168 196 160 230 134 262 112 300 122 346 112 390 142 422 150 446 120 470H0Z"/>${legs}${kms}${places}</svg>
    <p class="legs" aria-live="polite">${distances.length ? `${distances.join(' + ')} km` : 'Tipp auf den nächsten Ort.'}</p>
    ${solved ? '' : `<div class="map-actions"><button class="quiet" id="undoRoute"${drawn.length < 2 ? ' disabled' : ''}>Zurück</button><button class="action" id="sendRoute"${last === GOAL ? '' : ' disabled'}>Route an Rudolf</button></div>`}`);
  if (solved) { status.textContent = 'Die Route steht. Jetzt fehlt nur noch die Tür.'; return; }
  body.querySelectorAll('[data-place]').forEach(node => {
    const pick = () => {
      const id = node.dataset.place;
      if (id === last && route.length > 1) route.pop();
      else if (last === GOAL) { status.textContent = 'Wir sind schon in Stockholm. Mit „Zurück“ kannst du umplanen.'; return; }
      else if (route.includes(id)) return;
      else if (legLength(last, id)) route.push(id);
      else { status.textContent = `Von ${PLACES[last].name} gibt es keine Flugroute nach ${PLACES[id].name}.`; return; }
      showMap();
      body.querySelector(`[data-place="${id}"]`).focus({ preventScroll: true });
    };
    node.addEventListener('click', pick);
    node.addEventListener('keydown', event => { if (['Enter', ' '].includes(event.key)) { event.preventDefault(); pick(); } });
  });
  el('undoRoute').addEventListener('click', () => { route.pop(); showMap(); });
  el('sendRoute').addEventListener('click', () => {
    const result = checkRoute(route);
    if (result.problem === 'leg') wrong(`${PLACES[result.from].name} bis ${PLACES[result.to].name} am Stück? ${result.km} km? Da brennt mir die Nase durch!`);
    else if (result.problem === 'total') wrong(`Uff, das sind zusammen ${result.total} km. Das ist mir zu weit.`);
    else if (result.ok) { achieve('route'); closeup.close(); }
  });
}

function viewItem(id) {
  if (id === 'karte') showMap();
  else if (id?.startsWith('zettel')) showNote(id);
}

// ---------------------------------------------------------------------------
// Geschafft: Stern-Gutschrift wie beim Videoanruf von Tag 7
// ---------------------------------------------------------------------------
async function finish() {
  persist();
  say('FREIHEIT!');
  await loadInitialProgress();
  // Vor der Gutschrift frisch lesen, falls ein anderer Tab den Stand geändert hat.
  const saved = store.read();
  (saved.opened || []).forEach(day => opened.add(day));
  allPoints = saved.points ?? allPoints;
  const earned = !opened.has(14);
  const stars = starsForTime(state.seconds);
  if (earned) {
    opened.add(14);
    delete wrongAttempts[14];
    updatePoints(stars);
    if (savedPlayerName()) logScore(14);
    const version = 'rudolf-stall-1';
    const old = store.read().chats?.['14'];
    const chat = old?.version === version ? old : { messages: [], pendingHint: false, version, introShown: true };
    chat.messages.push(
      { sender: 'user', text: `🗺️ ${routeText()}` },
      { sender: 'santa', text: 'Bin draußen und schon in der Luft! 960 km, drei Pausen, eine kühle Nase. Ohne dich würde ich immer noch Heu zählen. Danke! 🦌✨' },
      { sender: 'santa', text: 'Falls der Weihnachtsmann schreibt: Er soll schon mal den Sack packen. Ich bin unterwegs! 🎅' },
    );
    chat.pendingHint = false;
    store.saveChat('14', chat);
  }
  el('reward').textContent = earned ? `${clock(state.seconds)} Minuten: +${stars} ${stars === 1 ? 'Stern' : 'Sterne'}` : 'Tag 14 ist bereits gelöst. Gut gerechnet!';
  el('success').hidden = false;
  el('success').querySelector('a').focus();
}
el('replay').addEventListener('click', () => {
  state = normalizeState();
  selected = undefined;
  route = [START];
  for (const digits of Object.values(wheels)) digits.fill(0);
  persist();
  el('success').hidden = true;
  render();
  setPan(0);
  welcome();
});

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------
function welcome() {
  say(state.done.length ? 'Da bist du ja wieder! Ich hab nichts angefasst. Fast nichts.' : 'Siehst du was? Das ist mein Stall. Tipp an, was ich mir ansehen soll!');
}
// Die Anrufdauer entscheidet über die Sterne. Sie läuft nach dem Auflegen oder
// Neuladen dort weiter, wo sie war, und steht still, solange man den Stall nicht sieht.
let lastTick = Date.now();
function tick() {
  const now = Date.now();
  if (!document.hidden && !has(state, 'tuer')) state.seconds += (now - lastTick) / 1000;
  lastTick = now;
  el('timer').textContent = `${clock(state.seconds)} · ${starsForTime(state.seconds)} ⭐`;
}
setInterval(tick, 500);
document.addEventListener('visibilitychange', () => {
  // Beim Verstecken zählt die Zeit bis jetzt noch mit, die Pause danach nicht.
  if (document.hidden && !has(state, 'tuer')) state.seconds += (Date.now() - lastTick) / 1000;
  lastTick = Date.now();
  if (document.hidden) persist();
});
addEventListener('pagehide', persist);
tick();
resize();
render();
welcome();
if (has(state, 'tuer')) finish();
