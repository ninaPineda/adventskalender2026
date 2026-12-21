// Tag 19: Sägewerk. Darstellung und Bedienung, die Regeln stehen in saegewerk-rules.js.
// Bedienung: Kiste antippen, nochmal antippen dreht sie, dann auf den Schlitten tippen.
// Ziehen geht auch, muss aber nie sein.
import {
  PER_SLED, REWARD, SLEDS, bedTable, countLoaded, crateAt, freeTable, isFull, isLoaded,
  load, newState, normalizeState, shapeCells, spotAt, turnCrate, unload, validSpots,
} from './saegewerk-rules.js?v=2026-12-22b';

const DAY = 19;
const CHAT_VERSION = 'freddi-saege-1';
const el = id => document.getElementById(id);
const sledSvg = el('sled'), tray = el('tray'), floating = el('floating');
const PAD = 62; // Rand um die Ladefläche, 100 = ein Feld

let state = normalizeState(store.read().saegewerk);
let selected = -1;
let ghost = null;
let drag = null;
let suppressClick = false;
let leaving = false;
let cursor = { row: 0, col: 0 };
const persist = () => store.update({ saegewerk: state });
const sled = () => SLEDS[state.sled];
const letter = index => sled().crates[index].id;
const say = text => { el('say').textContent = text; };

// ---------------------------------------------------------------------------
// Zeichnen
// ---------------------------------------------------------------------------
const CORNERS = { 15: [[0, 0], [1, 0], [1, 1], [0, 1]], 9: [[0, 0], [1, 0], [0, 1]], 3: [[0, 0], [1, 0], [1, 1]], 6: [[1, 0], [1, 1], [0, 1]], 12: [[0, 0], [1, 1], [0, 1]] };
const points = ({ r, c, m }) => CORNERS[m].map(([x, y]) => [(c + x) * 100, (r + y) * 100]);
const areaPath = cells => cells.map(cell => `M${points(cell).map(p => p.join(' ')).join('L')}Z`).join('');
// Nur die Außenkanten: Kanten, die zwei Felder gemeinsam haben, fallen weg.
function edgePath(cells) {
  const edges = new Map();
  for (const cell of cells) {
    const corners = points(cell);
    corners.forEach((p, i) => {
      const key = [p, corners[(i + 1) % corners.length]].map(q => q.join(' ')).sort().join('L');
      if (!edges.delete(key)) edges.set(key, true);
    });
  }
  return [...edges.keys()].map(key => `M${key}`).join('');
}
// Bretterfugen: zwei Linien je Feld, in halben Feldern entsprechend kürzer.
function grainPath(cells, upright) {
  let path = '';
  for (const { r, c, m } of cells) {
    for (const at of [0.33, 0.67]) {
      const [from, to] = { 15: [0, 1], 9: [0, 1 - at], 6: [1 - at, 1], 3: upright ? [0, at] : [at, 1], 12: upright ? [at, 1] : [0, at] }[m];
      const a = upright ? [c + at, r + from] : [c + from, r + at], b = upright ? [c + at, r + to] : [c + to, r + at];
      path += `M${a[0] * 100} ${a[1] * 100}L${b[0] * 100} ${b[1] * 100}`;
    }
  }
  return path;
}
function crateSvg(index, turn) {
  const { cells, height, width } = shapeCells(sled().crates[index].shape, turn);
  const mid = cells.filter(({ m }) => m === 15)
    .sort((a, b) => Math.hypot(a.r + 0.5 - height / 2, a.c + 0.5 - width / 2) - Math.hypot(b.r + 0.5 - height / 2, b.c + 0.5 - width / 2))[0];
  const x = mid.c * 100 + 50, y = mid.r * 100 + 50;
  return { height, width, markup: `<path class="wood c${index}" d="${areaPath(cells)}"/><path class="grain" d="${grainPath(cells, turn % 2 === 1)}"/><path class="edge" d="${edgePath(cells)}"/><circle class="label-bg" cx="${x}" cy="${y}" r="27"/><text class="label" x="${x}" y="${y + 2}">${letter(index)}</text>` };
}
const knutSvg = ({ row, col }) => `<g transform="translate(${col * 100} ${row * 100})"><ellipse class="knut-coat" cx="50" cy="80" rx="35" ry="18"/><circle class="knut-skin" cx="50" cy="52" r="24"/><path class="knut-beard" d="M25 56q25 12 50 0-2 34-25 36-23-2-25-36Z"/><circle class="knut-eye" cx="42" cy="50" r="3"/><circle class="knut-eye" cx="58" cy="50" r="3"/><path class="knut-hat" d="M22 44Q30 8 62 5q-6 12 16 39-28-9-56 0Z"/></g>`;

function drawSled() {
  const table = bedTable(sled().bed);
  const rows = table.length, cols = table[0].length, W = cols * 100, H = rows * 100;
  const bed = table.flatMap((row, r) => row.flatMap((m, c) => (m ? [{ r, c, m }] : [])));
  const runner = y => `<path class="runner" d="M-35 ${y}H${W - 160}Q${W - 40} ${y} ${W - 10} ${y < 0 ? y + 70 : y - 70}"/>`;
  const strut = x => `<path class="strut" d="M${x} -42V${H + 42}"/>`;
  // Alle Schlitten im selben Ausschnitt, damit beim Wechsel nichts springt.
  const view = Math.max(...SLEDS.map(({ bed: rows_ }) => rows_[0].length)) * 100;
  sledSvg.setAttribute('viewBox', `${-PAD - (view - W) / 2} ${-PAD} ${view + 2 * PAD} ${H + 2 * PAD}`);
  sledSvg.setAttribute('aria-label', `Schlitten ${state.sled + 1}, ${countLoaded(state)} von ${PER_SLED} Kisten geladen. Pfeiltasten wählen ein Feld, Eingabe legt die Kiste ab, R dreht sie.`);
  sledSvg.innerHTML = `${runner(-44)}${runner(H + 44)}${strut(70)}${strut(W - 270)}<path class="frame" d="${areaPath(bed)}"/><path class="deck" d="${areaPath(bed)}"/><path class="slot" d="${bed.map(cell => areaPath([cell])).join('')}"/>${sled().knut ? knutSvg(sled().knut) : ''}${
    state.crates.map((crate, i) => (isLoaded(crate) && drag?.index !== i ? `<g transform="translate(${crate.col * 100} ${crate.row * 100})">${crateSvg(i, crate.turn).markup}</g>` : '')).join('')}<path id="ghost" class="ghost"/><rect class="cursor" x="${cursor.col * 100 + 4}" y="${cursor.row * 100 + 4}" width="92" height="92" rx="10"/>`;
}

const buttons = [];
function buildTray() {
  tray.innerHTML = '';
  buttons.length = 0;
  sled().crates.forEach((_, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'sw-crate';
    button.addEventListener('pointerdown', event => startDrag(event, index, button));
    button.addEventListener('click', () => { if (!swallowClick()) tapCrate(index); });
    tray.appendChild(button);
    buttons.push(button);
  });
}
function render() {
  if (state.sled >= SLEDS.length) return;
  drawSled();
  const size = 20 + 100 * Math.max(...sled().crates.flatMap(({ shape }) => [shape.length, shape[0].length]));
  state.crates.forEach((crate, index) => {
    const button = buttons[index], loaded = isLoaded(crate);
    const { height, width, markup } = crateSvg(index, crate.turn);
    // Alle Kisten im selben Maßstab, damit man Größen vergleichen kann.
    button.innerHTML = loaded ? `<span>${letter(index)} ✓</span>` : `<svg viewBox="${width * 50 - size / 2} ${height * 50 - size / 2} ${size} ${size}" aria-hidden="true">${markup}</svg>`;
    button.classList.toggle('loaded', loaded);
    button.setAttribute('aria-pressed', String(index === selected));
    button.setAttribute('aria-label', loaded ? `Kiste ${letter(index)} ist geladen. Antippen zum Abladen.` : `Kiste ${letter(index)}${index === selected ? ', ausgewählt. Antippen zum Drehen.' : ''}`);
  });
  el('count').textContent = `Schlitten ${state.sled + 1}/${SLEDS.length}`;
  const full = isFull(state);
  el('turn').disabled = selected < 0 || full;
  el('clear').disabled = !countLoaded(state) || leaving;
  el('go').hidden = !full;
  el('go').disabled = leaving;
  el('go').textContent = `Schlitten ${state.sled + 1} losschicken 🛷`;
}

// ---------------------------------------------------------------------------
// Züge
// ---------------------------------------------------------------------------
const INTRO = [
  'Birka: „Kiste antippen, nochmal antippen dreht sie. Dann auf den Schlitten tippen.“',
  'Birka: „Der nächste ist länger. Alle vier Kisten müssen drauf.“',
  'Birka: „Da sitzt Wichtel Knut. Der steht nicht auf, also ladet drumherum.“',
];
function commit(next) {
  state = next;
  persist();
  render();
}
function afterLoading(index) {
  selected = -1;
  render();
  if (isFull(state)) {
    say('Birka: „Passt wie angegossen! Ab damit.“');
    el('go').focus({ preventScroll: true });
    el('go').scrollIntoView({ block: 'nearest' });
  } else {
    say(`Kiste ${letter(index)} liegt. Antippen holt sie wieder runter.`);
  }
}
function place(index, spot) {
  const next = load(state, index, spot);
  if (!next) return false;
  commit(next);
  afterLoading(index);
  return true;
}
function rotate(index) {
  commit(turnCrate(state, index));
}
function tapCrate(index) {
  if (leaving) return;
  if (isLoaded(state.crates[index])) { takeBack(index); return; }
  if (selected === index) { rotate(index); return; }
  selected = index;
  render();
  say(`Kiste ${letter(index)}: nochmal antippen zum Drehen, dann auf den Schlitten tippen.`);
}
function takeBack(index) {
  selected = index;
  commit(unload(state, index));
  say(`Kiste ${letter(index)} ist wieder im Hof.`);
}
function tapSled(place_) {
  if (leaving || !place_) return;
  const there = crateAt(state, place_);
  if (there >= 0) { takeBack(there); return; }
  if (selected < 0) { say('Such dir erst unten eine Kiste aus.'); return; }
  if (!place(selected, spotAt(state, selected, place_))) say(`Kiste ${letter(selected)} passt so nicht dahin. Dreh sie oder versuch einen anderen Platz.`);
}

// ---------------------------------------------------------------------------
// Bildschirmpunkt → Feld und Viertel
// ---------------------------------------------------------------------------
function toBed(clientX, clientY) {
  const p = new DOMPoint(clientX, clientY).matrixTransform(sledSvg.getScreenCTM().inverse());
  return { x: p.x / 100, y: p.y / 100 };
}
function fieldAt(x, y) {
  const col = Math.floor(x), row = Math.floor(y), dx = x - col - 0.5, dy = y - row - 0.5;
  const quarter = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 2 : 8) : (dy > 0 ? 4 : 1);
  return (bedTable(sled().bed)[row]?.[col] ?? 0) & quarter ? { row, col, quarter, x, y } : null;
}

// ---------------------------------------------------------------------------
// Ziehen: rastet am nächsten passenden Platz ein
// ---------------------------------------------------------------------------
function swallowClick() {
  const swallow = suppressClick;
  suppressClick = false;
  return swallow;
}
function startDrag(event, index, source) {
  suppressClick = false;
  if (drag || leaving || index < 0 || event.button > 0 || (source !== sledSvg && isLoaded(state.crates[index]))) return;
  drag = { index, source, pointer: event.pointerId, startX: event.clientX, startY: event.clientY, active: false, lift: event.pointerType === 'touch' ? 45 : 0 };
  source.setPointerCapture(event.pointerId);
}
function moveDrag(event) {
  if (!drag || event.pointerId !== drag.pointer) return;
  if (!drag.active) {
    if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 10) return;
    drag.active = true;
    selected = drag.index;
    commit(unload(state, drag.index));
    buttons[drag.index].classList.add('lifted');
    const { height, width, markup } = crateSvg(drag.index, state.crates[drag.index].turn);
    const scale = sledSvg.getScreenCTM().a * 100;
    Object.assign(drag, { width, height, scale });
    floating.setAttribute('viewBox', `0 0 ${width * 100} ${height * 100}`);
    floating.style.width = `${width * scale}px`;
    floating.style.height = `${height * scale}px`;
    floating.innerHTML = markup;
    floating.removeAttribute('hidden');
  }
  const x = event.clientX, y = event.clientY - drag.lift;
  floating.style.transform = `translate(${x - drag.width * drag.scale / 2}px,${y - drag.height * drag.scale / 2}px)`;
  const mid = toBed(x, y);
  const distance = spot => Math.hypot(spot.col + drag.width / 2 - mid.x, spot.row + drag.height / 2 - mid.y);
  const best = validSpots(state, drag.index).sort((a, b) => distance(a) - distance(b))[0];
  ghost = best && distance(best) < 1 ? best : null;
  const { cells } = shapeCells(sled().crates[drag.index].shape, state.crates[drag.index].turn);
  el('ghost').setAttribute('d', ghost ? areaPath(cells.map(({ r, c, m }) => ({ r: r + ghost.row, c: c + ghost.col, m }))) : '');
}
function endDrag(event) {
  if (!drag || event.pointerId !== drag.pointer) return;
  const { active, index } = drag;
  const spot = event.type === 'pointerup' ? ghost : null;
  drag = null;
  ghost = null;
  if (!active) return;
  suppressClick = true;
  setTimeout(() => { suppressClick = false; }, 50);
  floating.setAttribute('hidden', '');
  if (spot) { place(index, spot); return; }
  render();
  say(`Kiste ${letter(index)} ist wieder im Hof. Nochmal antippen dreht sie.`);
}
addEventListener('pointermove', moveDrag);
addEventListener('pointerup', endDrag);
addEventListener('pointercancel', endDrag);

sledSvg.addEventListener('pointerdown', event => {
  const { x, y } = toBed(event.clientX, event.clientY);
  const field = fieldAt(x, y);
  startDrag(event, field ? crateAt(state, field) : -1, sledSvg);
});
sledSvg.addEventListener('click', event => {
  if (swallowClick()) return;
  const { x, y } = toBed(event.clientX, event.clientY);
  tapSled(fieldAt(x, y));
});
sledSvg.addEventListener('keydown', event => {
  const step = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[event.key];
  const table = bedTable(sled().bed);
  if (step) {
    cursor = { row: Math.max(0, Math.min(table.length - 1, cursor.row + step[0])), col: Math.max(0, Math.min(table[0].length - 1, cursor.col + step[1])) };
    drawSled();
  } else if (event.key === 'Enter' || event.key === ' ') {
    const { row, col } = cursor;
    const open = freeTable(state)[row][col] || table[row][col];
    if (open) tapSled({ row, col, quarter: open & -open, x: col + 0.5, y: row + 0.5 });
  } else return;
  event.preventDefault();
});
addEventListener('keydown', event => {
  if (event.key.toLowerCase() === 'r' && !event.metaKey && !event.ctrlKey && selected >= 0 && !drag && !leaving) rotate(selected);
});

el('turn').addEventListener('click', () => { if (selected >= 0) rotate(selected); });
el('clear').addEventListener('click', () => {
  selected = -1;
  commit({ ...state, crates: state.crates.map(crate => ({ ...crate, row: null, col: null })) });
  say(INTRO[state.sled]);
});
// Der volle Schlitten fährt nach rechts weg, der leere kommt von links nach.
// Beide fahren gleich schnell, damit sie sich nie überholen.
const DRIVE_MS = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1700;
el('go').addEventListener('click', () => {
  if (leaving || !isFull(state)) return;
  leaving = true;
  const full = sledSvg.cloneNode(true);
  full.removeAttribute('id');
  full.removeAttribute('tabindex');
  full.setAttribute('aria-hidden', 'true');
  full.querySelectorAll('[id]').forEach(part => part.removeAttribute('id'));
  full.classList.add('leaving');
  sledSvg.after(full);
  const timing = { duration: DRIVE_MS, easing: 'ease-in-out', fill: 'both' };
  full.animate([{ transform: 'none' }, { transform: 'translateX(110%)' }], timing);

  state = newState(state.sled + 1);
  selected = -1;
  cursor = { row: 0, col: 0 };
  persist();
  const last = state.sled >= SLEDS.length;
  let arriving;
  if (last) {
    sledSvg.style.visibility = 'hidden';
    el('go').disabled = true;
    el('clear').disabled = true;
  } else {
    show();
    arriving = sledSvg.animate([{ transform: 'translateX(-110%)' }, { transform: 'none' }], timing);
  }
  setTimeout(() => {
    leaving = false;
    full.remove();
    arriving?.cancel();
    show();
  }, DRIVE_MS + 50);
});

// ---------------------------------------------------------------------------
// Alle drei Schlitten sind weg
// ---------------------------------------------------------------------------
async function finish() {
  el('game').hidden = true;
  el('done').hidden = false;
  el('count').textContent = '12 Kisten';
  await loadInitialProgress();
  // Neu lesen, falls in einem anderen Tab schon Sterne vergeben wurden.
  const saved = store.read();
  (saved.opened || []).forEach(day => opened.add(day));
  allPoints = saved.points ?? allPoints;
  const earned = !opened.has(DAY);
  if (earned) {
    opened.add(DAY);
    delete wrongAttempts[DAY];
    updatePoints(REWARD);
    if (savedPlayerName()) logScore(DAY);
    const old = store.read().chats?.[DAY];
    const chat = old?.version === CHAT_VERSION ? old : { messages: [], pendingHint: false, version: CHAT_VERSION, introShown: true };
    chat.messages.push(
      { sender: 'user', text: '🛷 12 Kisten verladen' },
      { sender: 'santa', text: 'Alle 12 Kisten, und nichts wackelt! Um 6 Uhr ist das Holz hier. 🪵 Birka hat jetzt kein Brett mehr übrig, also darf nichts mehr schiefgehen. Elfe Jule steht schon am Tor. Noch 5 Tage … ⭐' },
    );
    chat.pendingHint = false;
    store.saveChat(String(DAY), chat);
  }
  el('reward').textContent = earned ? `+${REWARD} Sterne ⭐` : 'Tag 19 ist gelöst. ✓';
  el('doneTitle').focus({ preventScroll: true });
}

function show() {
  if (state.sled >= SLEDS.length) { finish(); return; }
  buildTray();
  render();
  say(isFull(state) ? 'Birka: „Passt wie angegossen! Ab damit.“' : INTRO[state.sled]);
}
show();
