// Wunschzettel-Globus, Tag 12: Länder raten wie bei Globle.
// Regeln und Spielstand in globle-rules.js, hier nur Darstellung und Bedienung.
import { geoOrthographic, geoPath, geoGraticule10, geoCentroid, geoInterpolate, geoDistance } from './vendor/d3-geo.min.js?v=2026-12-22b';
import { COUNTRIES } from './globle-data.js?v=2026-12-22b';
import { ROUNDS, REWARD, byId, distanceKm, guess, heat, normalizeState, rankedGuesses } from './globle-rules.js?v=2026-12-22b';

const DAY = 12;
const $ = selector => document.querySelector(selector);
const canvas = $('#globe');
const context = canvas.getContext('2d');
let state = normalizeState(store.read().globle);
let viewRound = Math.min(state.solved, ROUNDS.length - 1);
let latest = null;

// ------------------------------------------------------------------ Umrisse
const ring = flat => {
  const points = [];
  for (let i = 0; i < flat.length; i += 2) points.push([flat[i], flat[i + 1]]);
  points.push(points[0]);
  return points;
};
const features = new Map(COUNTRIES.map(country => {
  const coordinates = country.shape.map(polygon => polygon.map(ring));
  const feature = { type: 'Feature', geometry: { type: 'MultiPolygon', coordinates } };
  const main = coordinates.reduce((a, b) => (b[0].length > a[0].length ? b : a));
  return [country.id, { feature, center: geoCentroid({ type: 'Polygon', coordinates: main }) }];
}));
const land = { type: 'FeatureCollection', features: [...features.values()].map(f => f.feature) };
const graticule = geoGraticule10();
const sphere = { type: 'Sphere' };

// ------------------------------------------------------------------- Farben
const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const hex = value => {
  const v = value.replace('#', '');
  return [0, 2, 4].map(i => parseInt(v.slice(i, i + 2), 16));
};
function heatColor(km) {
  const stops = ['--heat-near', '--heat-hot', '--heat-mid', '--heat-far'].map(name => hex(css(name)));
  const t = heat(km) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(t));
  const f = t - i;
  const [r, g, b] = stops[i].map((c, k) => Math.round(c + (stops[i + 1][k] - c) * f));
  return `rgb(${r}, ${g}, ${b})`;
}

// ------------------------------------------------------------------ Globus
const projection = geoOrthographic().clipAngle(90).precision(0.4).rotate([-15, -45]);
const path = geoPath(projection, context);
let size = 0;
let zoom = 1;

function resize() {
  const ratio = window.devicePixelRatio || 1;
  const width = canvas.clientWidth;
  if (!width) return;
  size = width;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(width * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  projection.translate([width / 2, width / 2]);
  applyZoom();
}

function applyZoom() {
  projection.scale((size / 2 - 4) * zoom);
  draw();
}

function shownGuesses() {
  const target = ROUNDS[viewRound].target;
  return state.guesses[viewRound].map(id => ({ id, km: id === target ? -1 : distanceKm(id, viewRound) }));
}

function draw() {
  if (!size) return;
  context.clearRect(0, 0, size, size);
  context.beginPath(); path(sphere); context.fillStyle = css('--globe-ocean'); context.fill();
  context.beginPath(); path(graticule); context.strokeStyle = css('--globe-grid'); context.lineWidth = 0.6; context.stroke();
  context.beginPath(); path(land); context.fillStyle = css('--globe-land'); context.fill();
  context.strokeStyle = css('--globe-border'); context.lineWidth = 0.5; context.stroke();

  const center = projection.invert([size / 2, size / 2]);
  for (const { id, km } of shownGuesses()) {
    const { feature, center: middle } = features.get(id);
    const color = km < 0 ? css('--globe-found') : heatColor(km);
    context.beginPath(); path(feature); context.fillStyle = color; context.fill();
    context.strokeStyle = css('--globe-border'); context.lineWidth = 0.8; context.stroke();
    // Kleine Länder wie Hongkong wären sonst unsichtbar: Kreis drumherum.
    const [[x0, y0], [x1, y1]] = path.bounds(feature);
    if (Math.max(x1 - x0, y1 - y0) < 7 && geoDistance(middle, center) < Math.PI / 2 - 0.05) {
      const [x, y] = projection(middle);
      context.beginPath(); context.arc(x, y, 6, 0, 2 * Math.PI);
      context.fillStyle = color; context.fill();
      context.strokeStyle = css('--text'); context.lineWidth = 1.2; context.stroke();
    }
  }
  context.beginPath(); path(sphere); context.strokeStyle = css('--globe-border'); context.lineWidth = 1; context.stroke();
}

let turning = 0;
function turnTo(id) {
  const [lon, lat] = features.get(id).center;
  const from = projection.rotate();
  const to = [-lon, Math.max(-70, Math.min(70, -lat))];
  const between = geoInterpolate([-from[0], -from[1]], [-to[0], -to[1]]);
  const start = performance.now();
  const job = ++turning;
  const step = now => {
    if (job !== turning) return;
    const t = Math.min(1, (now - start) / 750);
    const [l, p] = between(t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
    projection.rotate([-l, -p]);
    draw();
    if (t < 1) requestAnimationFrame(step);
  };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { projection.rotate(to); draw(); }
  else requestAnimationFrame(step);
}

// Drehen mit Maus oder Finger, Zoomen mit zwei Fingern, Mausrad oder Knöpfen.
const pointers = new Map();
let pinch = 0;
canvas.addEventListener('pointerdown', event => {
  canvas.setPointerCapture(event.pointerId);
  pointers.set(event.pointerId, [event.clientX, event.clientY]);
  turning++;
});
canvas.addEventListener('pointermove', event => {
  if (!pointers.has(event.pointerId)) return;
  const [x, y] = pointers.get(event.pointerId);
  pointers.set(event.pointerId, [event.clientX, event.clientY]);
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const distance = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (pinch) setZoom(zoom * distance / pinch);
    pinch = distance;
    return;
  }
  const k = 120 / projection.scale();
  const [l, p] = projection.rotate();
  projection.rotate([l + (event.clientX - x) * k, Math.max(-85, Math.min(85, p - (event.clientY - y) * k))]);
  draw();
});
const release = event => { pointers.delete(event.pointerId); pinch = 0; };
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('wheel', event => { event.preventDefault(); setZoom(zoom * (event.deltaY < 0 ? 1.15 : 1 / 1.15)); }, { passive: false });
function setZoom(value) { zoom = Math.max(1, Math.min(10, value)); applyZoom(); }
$('#zoomIn').addEventListener('click', () => setZoom(zoom * 1.5));
$('#zoomOut').addEventListener('click', () => setZoom(zoom / 1.5));

// --------------------------------------------------------------- Oberfläche
const kmText = km => (km === 0 ? 'grenzt an' : `${km.toLocaleString('de-DE')} km`);

function renderRounds() {
  $('.globe-rounds').innerHTML = '';
  ROUNDS.forEach((round, i) => {
    const item = document.createElement('li');
    item.textContent = `${i < state.solved ? '✓ ' : ''}${round.child}`;
    if (i < state.solved) item.classList.add('solved');
    if (i === viewRound) item.setAttribute('aria-current', 'step');
    $('.globe-rounds').appendChild(item);
  });
}

function renderLetter() {
  const round = ROUNDS[viewRound];
  $('#letterLink').href = round.image;
  $('#letterImage').src = round.image;
  $('#letterImage').alt = `Matschiger Wunschzettel von ${round.child}, ${round.age} Jahre. Die Zeile mit dem Land ist verschmiert. Zum Vergrößern öffnen.`;
  $('#letterKicker').textContent = `Zettel ${viewRound + 1} von ${ROUNDS.length}`;
  $('#letterTitle').textContent = `${round.child}, ${round.age} Jahre`;
  $('#letterQuestion').textContent = viewRound < state.solved
    ? `Der Zettel kommt aus ${byId.get(round.target).name}. ✓`
    : 'Aus welchem Land kommt dieser Wunschzettel?';
}

function renderGuesses() {
  const list = $('#guessList');
  list.innerHTML = '';
  const ranked = rankedGuesses(state, viewRound);
  $('#guessCount').textContent = ranked.length ? `(${ranked.length}, das nächste oben)` : '';
  if (!ranked.length) {
    const empty = document.createElement('li');
    empty.className = 'empty';
    empty.textContent = 'Noch keine Tipps. Fang einfach mit irgendeinem Land an.';
    list.appendChild(empty);
  }
  for (const { country, km } of ranked) {
    const hit = country.id === ROUNDS[viewRound].target;
    const item = document.createElement('li');
    if (country.id === latest) item.classList.add('latest');
    const swatch = document.createElement('span');
    swatch.className = 'swatch';
    swatch.style.background = hit ? css('--globe-found') : heatColor(km);
    const name = document.createElement('span');
    name.textContent = country.name;
    const distance = document.createElement('span');
    distance.className = 'km';
    distance.textContent = hit ? 'gefunden! 🎉' : kmText(km);
    item.append(swatch, name, distance);
    list.appendChild(item);
  }
}

function renderPanels() {
  const solvedThis = viewRound < state.solved;
  const allDone = state.solved >= ROUNDS.length;
  $('#guessForm').hidden = solvedThis;
  $('#found').hidden = !solvedThis || allDone;
  $('#done').hidden = !allDone;
  if (solvedThis && !allDone) {
    const round = ROUNDS[viewRound];
    $('#foundText').textContent = `Gefunden! ${round.child}s Wunschzettel kommt aus ${byId.get(round.target).name}. Nach ${state.guesses[viewRound].length} ${state.guesses[viewRound].length === 1 ? 'Tipp' : 'Tipps'}.`;
  }
}

function render() {
  renderRounds();
  renderLetter();
  renderGuesses();
  renderPanels();
  draw();
}

const datalist = $('#countryNames');
for (const country of [...COUNTRIES].sort((a, b) => a.name.localeCompare(b.name, 'de'))) {
  const option = document.createElement('option');
  option.value = country.name;
  datalist.appendChild(option);
}

const save = () => store.update({ globle: state });

$('#guessForm').addEventListener('submit', event => {
  event.preventDefault();
  const input = $('#guessInput');
  const text = input.value.trim();
  if (!text) return;
  const result = guess(state, text);
  const feedback = $('#feedback');
  if (result.status === 'unknown') {
    feedback.textContent = `„${text}“ kenne ich nicht. Schreib das Land auf Deutsch, die Liste beim Tippen hilft.`;
    return;
  }
  input.value = '';
  latest = result.country.id;
  if (result.status === 'repeat') {
    feedback.textContent = `${result.country.name} hattest du schon: ${kmText(result.km)}.`;
  } else if (result.status === 'hit') {
    feedback.textContent = `Richtig, ${result.country.name}! 🎉`;
    save();
    if (state.solved >= ROUNDS.length) finish();
  } else {
    feedback.textContent = result.km === 0
      ? `${result.country.name} grenzt direkt an das gesuchte Land! 🔥`
      : `${result.country.name}: ${kmText(result.km)} entfernt.`;
    save();
  }
  $('#rules').open = false;
  render();
  turnTo(result.country.id);
  if (result.status !== 'hit') input.focus();
});

$('#nextRound').addEventListener('click', () => {
  viewRound = Math.min(state.solved, ROUNDS.length - 1);
  latest = null;
  $('#feedback').textContent = '';
  render();
  zoom = 1; applyZoom();
  $('#guessInput').focus();
});

async function finish() {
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
  }
  const chat = store.read().chats?.[String(DAY)];
  if (chat?.version === 'santa-globus-1' && !chat.globusFinished) {
    chat.messages.push({ sender: 'santa', text: 'Schweden, Hongkong und Südafrika! Die Wichtel haben die Adressen schon neu geschrieben. Jetzt kommen Evas Schaukelpferd, Bens Fahrrad und Alices Hockeyschläger sicher an. Danke dir! 🎅🌍' });
    chat.globusFinished = true;
    store.saveChat(String(DAY), chat);
  }
  $('#reward').textContent = earned ? `+${REWARD} Sterne fürs Zuordnen. ⭐` : 'Tag 12 ist bereits gelöst. Gut gesucht!';
}

$('#rules').open = !state.guesses.flat().length;
addEventListener('resize', resize);
resize();
render();
const last = state.guesses[viewRound].at(-1);
if (last) turnTo(last);
if (state.solved >= ROUNDS.length) finish();
