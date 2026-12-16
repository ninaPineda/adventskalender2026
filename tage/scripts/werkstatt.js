// Tag 17: Remote-Arbeitsplatz an der Teddy-Linie. Ein Rhythmusspiel:
// Teddys fahren auf vier Bändern heran, im richtigen Moment drückt man die
// Jackenfarbe des Bandes. Gewertet wird die erste ganze Schicht.
import {
  COUNTDOWN, KEYS, LANES, Shift, TEDDIES, TEDDY_COUNT,
  countDone, countHits, emptyResults, firstOpen, normalizeState, resumeTime, starsFor,
} from './werkstatt-rules.js?v=2026-12-17';

const DAY = 17;
const CHAT_VERSION = 'santa-teddy-1';
const el = id => document.getElementById(id);
const canvas = el('belt');
const ctx = canvas.getContext('2d');
const pads = [...document.querySelectorAll('.pad')];

let state = normalizeState(store.read().werkstatt);
let muted = Boolean(store.read().werkstatt?.muted);
const persist = () => store.update({ werkstatt: { version: 1, results: state.results, awarded: state.awarded, muted } });

// Eine laufende Schicht. replay: nur zum Spaß, wird nicht gespeichert.
let run = null;
let mode = 'panel';
const effects = { sprays: [], notes: [], flashes: LANES.map(() => -1) };

// ---------------------------------------------------------------------------
// Farben aus tokens.css
// ---------------------------------------------------------------------------
const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const COLORS = {};
function readColors() {
  for (const name of ['hall', 'belt', 'belt-edge', 'roller', 'line', 'ink', 'fur', 'fur-dark', 'muzzle', 'eye', 'miss', 'red', 'yellow', 'green', 'blue']) {
    COLORS[name] = css(`--teddy-${name}`);
  }
  COLORS.lanes = [COLORS.red, COLORS.yellow, COLORS.green, COLORS.blue];
}

// ---------------------------------------------------------------------------
// Ton: Jeder Treffer spielt den nächsten Ton von „Jingle Bells“ (gemeinfrei).
// ---------------------------------------------------------------------------
const NOTE = { G3: 196, A3: 220, B3: 246.94, C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, A4: 440 };
const MELODY = (
  'G3 E4 D4 C4 G3 G3 E4 D4 C4 A3 A3 F4 E4 D4 B3 G4 G4 F4 D4 E4 ' +
  'G3 E4 D4 C4 G3 G3 E4 D4 C4 A3 A3 F4 E4 D4 G4 G4 G4 G4 A4 G4 F4 D4 C4 ' +
  'E4 E4 E4 E4 E4 E4 E4 G4 C4 D4 E4 F4 F4 F4 F4 F4 E4 E4 E4 E4 E4 D4 D4 E4 D4 G4 ' +
  'E4 E4 E4 E4 E4 E4 E4 G4 C4 D4 E4 F4 F4 F4 F4 F4 E4 E4 E4 G4 G4 F4 D4 C4'
).split(' ').map(n => NOTE[n]);
let audio;
function wakeAudio() {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
  } catch { audio = null; }
}
function tone(freq, { length = 0.25, type = 'triangle', volume = 0.2 } = {}) {
  if (muted || !audio) return;
  const now = audio.currentTime;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + length);
  osc.connect(gain).connect(audio.destination);
  osc.start(now);
  osc.stop(now + length + 0.02);
}
const bonk = () => tone(98, { length: 0.16, type: 'square', volume: 0.06 });

// ---------------------------------------------------------------------------
// Zeit: event.timeStamp und performance.now() laufen auf derselben Uhr.
// ---------------------------------------------------------------------------
const gameTime = (ms = performance.now()) => run.base + (ms - run.clock) / 1000;
function eventMs(event) {
  const now = performance.now();
  const stamp = event?.timeStamp;
  return stamp > 0 && Math.abs(now - stamp) < 1000 ? stamp : now;
}

// ---------------------------------------------------------------------------
// Bild: Bänder in Perspektive, der Horizont liegt oben.
// ---------------------------------------------------------------------------
let W = 0, H = 0;
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const box = canvas.getBoundingClientRect();
  W = box.width; H = box.height;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (mode !== 'running') draw(run ? run.pausedAt ?? gameTime() : -10);
}
const DEPTH = 1.1, FAR = 0.36;
const geo = () => ({ top: H * 0.04, line: H * 0.84 });
// s: 0 = Horizont, 1 = Düse. f: Anteil der Strecke auf dem Bildschirm.
function project(s) {
  const z = 1 + (1 - s) * DEPTH, zmax = 1 + DEPTH;
  return (1 / z - 1 / zmax) / (1 - 1 / zmax);
}
function screen(lane, f, offset = 0.5) {
  const { top, line } = geo();
  const width = W * (FAR + (1 - FAR) * f);
  return { x: (W - width) / 2 + width * (lane + offset) / LANES.length, y: top + (line - top) * f, scale: width / W };
}
const fAtY = y => { const { top, line } = geo(); return (y - top) / (line - top); };

function drawBelts(t) {
  ctx.fillStyle = COLORS.hall;
  ctx.fillRect(0, 0, W, H);
  const fBottom = fAtY(H);
  for (let lane = 0; lane < LANES.length; lane++) {
    const a = screen(lane, 0, 0.06), b = screen(lane, 0, 0.94), c = screen(lane, fBottom, 0.94), d = screen(lane, fBottom, 0.06);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath();
    ctx.fillStyle = COLORS.belt;
    ctx.fill();
    ctx.strokeStyle = COLORS['belt-edge'];
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Farbstreifen am Rand: So sieht man, welches Band welche Jacke bekommt.
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = COLORS.lanes[lane];
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(d.x, d.y); ctx.moveTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // Rollen, die mit dem Band mitlaufen.
  const speed = run ? 1 / currentTravel(t) : 0.4;
  const phase = ((t * speed) % 0.08 + 0.08) % 0.08;
  ctx.strokeStyle = COLORS.roller;
  ctx.lineWidth = 2;
  for (let s = phase - 0.08; s < 1.3; s += 0.08) {
    const f = project(s);
    if (f < 0 || f > fBottom) continue;
    for (let lane = 0; lane < LANES.length; lane++) {
      const l = screen(lane, f, 0.08), r = screen(lane, f, 0.92);
      ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.lineTo(r.x, r.y); ctx.stroke();
    }
  }
  // Düsenleiste: hier muss der Teddy stehen, wenn man drückt.
  const { line } = geo();
  for (let lane = 0; lane < LANES.length; lane++) {
    const p = screen(lane, 1);
    const w = W / LANES.length * 0.8;
    const lit = run && t - effects.flashes[lane] < 0.12;
    ctx.fillStyle = COLORS.lanes[lane];
    ctx.globalAlpha = lit ? 0.75 : 0.28;
    roundRect(p.x - w / 2, line - 7, w, 14, 7);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = COLORS.lanes[lane];
    ctx.lineWidth = 2;
    roundRect(p.x - w / 2, line - 7, w, 14, 7);
    ctx.stroke();
  }
}
function currentTravel(t) {
  const next = TEDDIES.find(teddy => teddy.t > t) || TEDDIES.at(-1);
  return next.travel;
}
function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function ellipse(x, y, rx, ry, color) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

// Teddy von hinten-oben gesehen kommt er auf einen zu: Füße auf dem Band bei (x, y).
function drawTeddy(x, y, size, jacket, missed) {
  ctx.globalAlpha = missed ? 0.5 : 1;
  const fur = COLORS.fur, dark = COLORS['fur-dark'];
  ellipse(x - size * 0.17, y - size * 0.05, size * 0.12, size * 0.08, dark);
  ellipse(x + size * 0.17, y - size * 0.05, size * 0.12, size * 0.08, dark);
  ellipse(x, y - size * 0.34, size * 0.29, size * 0.32, fur);
  ellipse(x - size * 0.31, y - size * 0.4, size * 0.09, size * 0.17, dark);
  ellipse(x + size * 0.31, y - size * 0.4, size * 0.09, size * 0.17, dark);
  if (jacket) {
    ctx.fillStyle = jacket;
    ctx.beginPath();
    ctx.moveTo(x - size * 0.27, y - size * 0.56);
    ctx.quadraticCurveTo(x, y - size * 0.66, x + size * 0.27, y - size * 0.56);
    ctx.lineTo(x + size * 0.3, y - size * 0.2);
    ctx.quadraticCurveTo(x, y - size * 0.1, x - size * 0.3, y - size * 0.2);
    ctx.closePath();
    ctx.fill();
    ellipse(x - size * 0.31, y - size * 0.44, size * 0.1, size * 0.14, jacket);
    ellipse(x + size * 0.31, y - size * 0.44, size * 0.1, size * 0.14, jacket);
    ctx.strokeStyle = COLORS.ink;
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = Math.max(1, size * 0.025);
    ctx.beginPath(); ctx.moveTo(x, y - size * 0.6); ctx.lineTo(x, y - size * 0.14); ctx.stroke();
    ctx.globalAlpha = 1;
  } else {
    ellipse(x, y - size * 0.3, size * 0.17, size * 0.18, COLORS.muzzle);
  }
  ellipse(x - size * 0.19, y - size * 0.95, size * 0.1, size * 0.1, dark);
  ellipse(x + size * 0.19, y - size * 0.95, size * 0.1, size * 0.1, dark);
  ellipse(x, y - size * 0.78, size * 0.25, size * 0.23, fur);
  ellipse(x, y - size * 0.72, size * 0.11, size * 0.085, COLORS.muzzle);
  ellipse(x, y - size * 0.745, size * 0.04, size * 0.03, COLORS.eye);
  ellipse(x - size * 0.09, y - size * 0.83, size * 0.028, size * 0.032, COLORS.eye);
  ellipse(x + size * 0.09, y - size * 0.83, size * 0.028, size * 0.032, COLORS.eye);
  ctx.globalAlpha = 1;
}

function draw(t) {
  if (!W || !H) return;
  drawBelts(t);
  const results = run ? run.shift.results : [...state.results];
  const from = run ? run.from : TEDDY_COUNT;
  const teddyWidth = W / LANES.length * 0.62;
  // Von hinten nach vorn malen, damit nahe Teddys vorne liegen.
  for (let i = TEDDY_COUNT - 1; i >= from; i--) {
    const teddy = TEDDIES[i];
    const s = 1 - (teddy.t - t) / teddy.travel;
    // Hinter der Düse fahren sie noch ein Stück weiter und dann aus dem Bild.
    if (s < 0 || s > 1.3) continue;
    const f = project(s);
    const p = screen(teddy.lane, f);
    const size = teddyWidth * p.scale * 1.15;
    const result = results[i];
    drawTeddy(p.x, p.y, size, result === 'x' ? COLORS.lanes[teddy.lane] : null, result === '-');
  }
  drawEffects(t);
  if (run && t < run.start) drawCountdown(t);
}

function drawEffects(t) {
  effects.sprays = effects.sprays.filter(spray => t - spray.at < 0.35);
  for (const spray of effects.sprays) {
    const age = (t - spray.at) / 0.35;
    const p = screen(spray.lane, 1);
    ctx.fillStyle = COLORS.lanes[spray.lane];
    ctx.globalAlpha = 1 - age;
    for (const dot of spray.dots) {
      ellipse(p.x + dot.dx * age * W * 0.08, geo().line - dot.dy * age * H * 0.12, 3 + dot.r * (1 - age) * 4, 3 + dot.r * (1 - age) * 4, COLORS.lanes[spray.lane]);
    }
    ctx.globalAlpha = 1;
  }
  effects.notes = effects.notes.filter(note => t - note.at < 0.7);
  ctx.textAlign = 'center';
  ctx.font = `700 ${Math.max(16, W * 0.042)}px 'Advent Pro', system-ui, sans-serif`;
  for (const note of effects.notes) {
    const age = (t - note.at) / 0.7;
    const p = screen(note.lane, 1);
    ctx.globalAlpha = 1 - age;
    ctx.fillStyle = COLORS.miss;
    ctx.fillText(note.text, p.x, geo().line - 24 - age * 30);
  }
  ctx.globalAlpha = 1;
}

function drawCountdown(t) {
  const left = Math.ceil(run.start - t);
  ctx.fillStyle = COLORS.line;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(Math.min(W, H) * 0.28)}px 'Advent Pro', system-ui, sans-serif`;
  ctx.fillText(left > 0 ? String(left) : '', W / 2, H * 0.42);
  ctx.textBaseline = 'alphabetic';
}

// ---------------------------------------------------------------------------
// Anzeige oben
// ---------------------------------------------------------------------------
function renderHud() {
  const results = run ? run.shift.text : state.results;
  const hits = countHits(results);
  el('count').textContent = countDone(results);
  el('hits').textContent = hits;
  el('stars').textContent = starsFor(hits);
}


// ---------------------------------------------------------------------------
// Eingabe
// ---------------------------------------------------------------------------
function press(lane, ms) {
  pads[lane].classList.add('down');
  setTimeout(() => pads[lane].classList.remove('down'), 90);
  if (mode !== 'running') return;
  const t = gameTime(ms);
  effects.flashes[lane] = t;
  const result = run.shift.press(lane, t);
  handleMissed(result.missed, t);
  if (result.type === 'hit') {
    tone(MELODY[(run.shift.hits - 1) % MELODY.length]);
    effects.sprays.push({ lane, at: t, dots: Array.from({ length: 10 }, () => ({ dx: Math.random() - 0.5, dy: 0.4 + Math.random(), r: Math.random() })) });
    changed();
  } else if (result.type === 'early') {
    bonk();
    effects.notes.push({ lane, at: t, text: 'Zu früh!' });
    changed();
  }
}
function handleMissed(missed, t) {
  if (!missed.length) return;
  bonk();
  for (const index of missed) effects.notes.push({ lane: TEDDIES[index].lane, at: t, text: 'Verpasst!' });
  changed();
}
function changed() {
  if (!run.replay) {
    state.results = run.shift.text;
    persist();
  }
  renderHud();
}

const play = el('play');
play.addEventListener('pointerdown', event => {
  event.preventDefault();
  const box = play.getBoundingClientRect();
  const lane = Math.max(0, Math.min(LANES.length - 1, Math.floor((event.clientX - box.left) / box.width * LANES.length)));
  press(lane, eventMs(event));
});
// Zoom und Markieren beim schnellen Tippen unterdrücken.
for (const type of ['touchstart', 'touchmove', 'touchend', 'dblclick', 'contextmenu']) {
  play.addEventListener(type, event => event.preventDefault(), { passive: false });
}
for (const type of ['gesturestart', 'gesturechange', 'dblclick']) {
  document.addEventListener(type, event => event.preventDefault(), { passive: false });
}
document.addEventListener('touchstart', event => { if (event.touches.length > 1) event.preventDefault(); }, { passive: false });
let lastTouchEnd = 0;
document.addEventListener('touchend', event => {
  const now = Date.now();
  if (now - lastTouchEnd < 350 && !event.target.closest('a,button')) event.preventDefault();
  lastTouchEnd = now;
}, { passive: false });
document.addEventListener('wheel', event => { if (event.ctrlKey) event.preventDefault(); }, { passive: false });

document.addEventListener('keydown', event => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const lane = KEYS[event.key.toLowerCase()];
  if (lane !== undefined) {
    event.preventDefault();
    if (!event.repeat) press(lane, eventMs(event));
    return;
  }
  if (event.key === 'Escape' && mode === 'running') pause();
});

// ---------------------------------------------------------------------------
// Ablauf
// ---------------------------------------------------------------------------
function start(replay = false) {
  wakeAudio();
  const results = replay ? emptyResults() : state.results;
  const from = firstOpen(results);
  if (from < 0) return;
  const shift = new Shift(results);
  const base = resumeTime(results);
  run = { shift, replay, from, base, clock: performance.now(), start: base + COUNTDOWN, end: TEDDIES.at(-1).t + 0.6 };
  effects.sprays = [];
  effects.notes = [];
  effects.flashes = LANES.map(() => -1);
  mode = 'running';
  el('panel').hidden = true;
  el('pause').disabled = false;
  renderHud();
  requestAnimationFrame(loop);
}
function loop() {
  if (mode !== 'running') return;
  const t = gameTime();
  handleMissed(run.shift.expire(t), t);
  draw(t);
  if (run.shift.done && t > run.end) { finishShift(); return; }
  requestAnimationFrame(loop);
}
function pause() {
  if (mode !== 'running') return;
  mode = 'panel';
  run.pausedAt = gameTime();
  // Eine Spaß-Schicht endet mit der Pause, die echte Schicht geht später weiter.
  if (run.replay) { showPanel({ replayHits: run.shift.hits }); return; }
  state.results = run.shift.text;
  persist();
  showPanel();
}
function finishShift() {
  mode = 'panel';
  if (run.replay) {
    showPanel({ replayHits: run.shift.hits });
    return;
  }
  state.results = run.shift.text;
  persist();
  award();
}

// Sterne wie beim Videoanruf von Tag 14: nur einmal, für die erste ganze Schicht.
async function award() {
  await loadInitialProgress();
  const saved = store.read();
  (saved.opened || []).forEach(day => opened.add(day));
  allPoints = saved.points ?? allPoints;
  const hits = countHits(state.results);
  const stars = starsFor(hits);
  const earned = !state.awarded && !opened.has(DAY);
  if (earned) {
    opened.add(DAY);
    delete wrongAttempts[DAY];
    updatePoints(stars);
    if (savedPlayerName()) logScore(DAY);
    const old = store.read().chats?.[DAY];
    const chat = old?.version === CHAT_VERSION ? old : { messages: [], pendingHint: false, version: CHAT_VERSION, introShown: true };
    chat.messages.push(
      { sender: 'user', text: `🧸 ${hits} von 100 Teddys eingekleidet` },
      { sender: 'santa', text: santaReply(hits) },
      { sender: 'santa', text: 'Und jetzt entschuldige mich. Ich muss ein ernstes Wort mit den Elfen reden. ☝️' },
    );
    chat.pendingHint = false;
    store.saveChat(String(DAY), chat);
  }
  state.awarded = true;
  persist();
  showPanel({ earned, stars });
}
function santaReply(hits) {
  if (hits === 100) return 'Hundert von hundert! Jeder Teddy warm angezogen. Die Elfen stehen mit offenem Mund daneben. SO wird das gemacht! 🎅🧸';
  if (hits >= 80) return 'Sauber gearbeitet! Die paar nackten Teddys ziehen die Elfen nachher von Hand an. Zur Strafe. 😤🧸';
  if (hits >= 50) return 'Ordentlich! Ein paar Teddys frieren noch, aber die Linie läuft wieder. Den Rest schaffen die Wichtel. 🧸';
  return 'Hm. Viele Teddys sind ohne Jacke durchgerutscht. Die Linie war aber auch wirklich schnell. Danke fürs Mitanpacken! 🧸';
}

// ---------------------------------------------------------------------------
// Tafel vor, zwischen und nach der Schicht
// ---------------------------------------------------------------------------
const colorRow = `<div class="ws-colors" aria-hidden="true">${['red', 'yellow', 'green', 'blue'].map(c => `<i style="--c:var(--teddy-${c})"></i>`).join('')}</div>`;
function showPanel({ earned, replayHits } = {}) {
  const done = countDone(state.results);
  const hits = countHits(state.results);
  const stars = starsFor(hits);
  const starText = `${stars} ${stars === 1 ? 'Stern' : 'Sterne'}`;
  const go = el('go');
  const set = (kicker, title, body, reward = '') => {
    el('panelKicker').textContent = kicker;
    el('panelTitle').textContent = title;
    el('panelBody').innerHTML = body;
    el('reward').textContent = reward;
  };
  go.hidden = done === TEDDY_COUNT;
  el('replay').hidden = done < TEDDY_COUNT;
  el('pause').disabled = true;
  if (replayHits !== undefined) {
    set('SPASS-SCHICHT BEENDET', `${replayHits} von 100`, `<p>Teddys mit Jacke. Gewertet bleibt deine erste Schicht: ${hits} von 100.</p>`);
  } else if (done === TEDDY_COUNT) {
    const reward = earned === true ? `+${starText}` : earned === false ? 'Tag 17 war schon gelöst.' : `Gewertet: ${starText}`;
    set('SCHICHT BEENDET', `${hits} von 100`, '<p>Teddys haben eine Jacke bekommen.</p>', reward);
  } else if (done > 0) {
    set('PAUSE', 'Kurz durchatmen', `<p>${done} von 100 Teddys sind durch, ${hits} davon mit Jacke. Es geht mit Teddy ${firstOpen(state.results) + 1} weiter, genauso schnell wie vorher.</p>`);
    go.textContent = 'Weiterarbeiten';
  } else {
    set('FERNSTEUERUNG BEREIT', 'Teddy-Linie 3', `${colorRow}<p>Jedes Band hat seine Jackenfarbe. Steht ein Teddy unten an der Düse, drück seine Farbe. Zu früh oder zu spät, und er bleibt ohne Jacke.</p><p>100 Teddys, jeder ein bisschen schneller. Die erste Schicht zählt.</p><p class="ws-keys">Am Computer: Tasten D, F, J, K.</p>`);
    go.textContent = 'Schicht starten';
  }
  el('panel').hidden = false;
  if (replayHits === undefined) {
    el('count').textContent = done;
    el('hits').textContent = hits;
    el('stars').textContent = stars;
  }
  (go.hidden ? el('replay') : go).focus({ preventScroll: true });
}

el('go').addEventListener('click', () => start(false));
el('replay').addEventListener('click', () => start(true));
el('pause').addEventListener('click', pause);
el('sound').addEventListener('click', () => {
  muted = !muted;
  el('sound').textContent = muted ? '🔇' : '🔊';
  el('sound').setAttribute('aria-pressed', String(!muted));
  persist();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('pagehide', () => { if (run && !run.replay) { state.results = run.shift.text; persist(); } });

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------
readColors();
el('sound').textContent = muted ? '🔇' : '🔊';
el('sound').setAttribute('aria-pressed', String(!muted));
new ResizeObserver(resize).observe(canvas);
resize();
if (countDone(state.results) === TEDDY_COUNT && !state.awarded) award();
else showPanel();
