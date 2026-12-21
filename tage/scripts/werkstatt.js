// Tag 17: Remote-Arbeitsplatz an der Teddy-Linie. Ein Rhythmusspiel:
// Teddys fahren auf vier Bändern aus der Werkstattklappe heran, im richtigen
// Moment drückt man die Jackenfarbe des Bandes. Es gibt nur einen Versuch,
// beim dritten Fehler schaltet der Roboter ab.
import {
  COUNTDOWN, KEYS, LANES, MAX_MISTAKES, Shift, TEDDIES, TEDDY_COUNT,
  countDone, countHits, countMistakes, firstOpen, isOut, normalizeState, resumeTime, starsFor,
} from './werkstatt-rules.js?v=2026-12-22b';

const DAY = 17;
const CHAT_VERSION = 'santa-teddy-2';
const el = id => document.getElementById(id);
const canvas = el('belt');
const ctx = canvas.getContext('2d');
const pads = [...document.querySelectorAll('.pad')];

let state = normalizeState(store.read().werkstatt);
let muted = Boolean(store.read().werkstatt?.muted);
const persist = () => store.update({ werkstatt: { version: 1, results: state.results, awarded: state.awarded, muted } });

let run = null;
let mode = 'panel';
const effects = { sprays: [], notes: [], flashes: LANES.map(() => -1) };

// ---------------------------------------------------------------------------
// Farben aus tokens.css (das Bild bleibt tags und nachts gleich)
// ---------------------------------------------------------------------------
const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const COLORS = {};
function readColors() {
  for (const name of ['wall', 'wall-dark', 'wall-line', 'floor', 'floor-line', 'belt', 'roller', 'rail', 'rail-light',
    'garland', 'garland-light', 'bulb', 'bauble', 'hatch', 'flap', 'metal', 'metal-dark', 'sign', 'sign-ink', 'sky', 'snow',
    'fur', 'fur-dark', 'muzzle', 'eye', 'miss', 'miss-bg', 'red', 'yellow', 'green', 'blue']) {
    COLORS[name] = css(`--teddy-${name}`);
  }
  COLORS.lanes = [COLORS.red, COLORS.yellow, COLORS.green, COLORS.blue];
  COLORS.font = css('--font-family');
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
// Bild: Holzwand mit Girlande, Klappe, aus der die Bänder kommen, Dielenboden.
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
const DEPTH = 1.1, FAR = 0.42;
const geo = () => ({ top: H * 0.25, line: H * 0.86 });
// s: 0 = Klappe, 1 = Düse. f: Anteil der Strecke auf dem Bildschirm.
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
const font = (size, weight = 700) => `${weight} ${Math.round(size)}px ${COLORS.font}`;

function quad(a, b, c, d, color) {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawWall(t) {
  const { top } = geo();
  ctx.fillStyle = COLORS.wall;
  ctx.fillRect(0, 0, W, top);
  // Bretter
  const plank = Math.max(26, W / 11);
  for (let x = 0, i = 0; x < W; x += plank, i++) {
    if (i % 2) { ctx.fillStyle = COLORS['wall-dark']; ctx.globalAlpha = 0.35; ctx.fillRect(x, 0, plank, top); ctx.globalAlpha = 1; }
    ctx.fillStyle = COLORS['wall-line'];
    ctx.fillRect(x, 0, 2, top);
  }
  // Fenster mit Schneefall links und rechts
  const hatchW = W * FAR * 1.06;
  const room = (W - hatchW) / 2;
  if (room > 54) {
    const w = Math.min(room * 0.62, 90), h = top * 0.5, y = top * 0.33;
    for (const x of [room / 2 - w / 2, W - room / 2 - w / 2]) {
      ctx.fillStyle = COLORS['wall-line'];
      roundRect(x - 4, y - 4, w + 8, h + 8, 5); ctx.fill();
      ctx.fillStyle = COLORS.sky;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = COLORS.snow;
      for (let k = 0; k < 9; k++) {
        const fx = x + ((k * 37 + 11) % 100) / 100 * w;
        const fy = y + (((k * 53) % 100) / 100 * h + t * (8 + k % 3 * 4)) % h;
        ellipse(fx, fy, 1.6, 1.6, COLORS.snow);
      }
      ctx.fillRect(x, y + h - 5, w, 5);
      ctx.fillStyle = COLORS['wall-line'];
      ctx.fillRect(x + w / 2 - 2, y, 4, h);
      ctx.fillRect(x, y + h / 2 - 2, w, 4);
    }
  }
  // Klappe, aus der die Teddys kommen
  const hy = top * 0.42;
  ctx.fillStyle = COLORS['wall-line'];
  roundRect((W - hatchW) / 2 - 6, hy - 6, hatchW + 12, top - hy + 6, 6); ctx.fill();
  ctx.fillStyle = COLORS.hatch;
  ctx.fillRect((W - hatchW) / 2, hy, hatchW, top - hy);
  // Schild über der Klappe
  const signW = Math.min(W * 0.5, 230), signH = top * 0.17, signY = top * 0.2;
  ctx.fillStyle = COLORS.sign;
  roundRect(W / 2 - signW / 2, signY, signW, signH, 4); ctx.fill();
  ctx.fillStyle = COLORS['sign-ink'];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = font(signH * 0.62);
  ctx.fillText('WICHTELWERK · TEDDYS', W / 2, signY + signH / 2 + 1, signW - 10);
  ctx.textBaseline = 'alphabetic';
  drawGarland(t);
}

function drawGarland(t) {
  const { top } = geo();
  const y = top * 0.05, dip = top * 0.1, swags = Math.max(4, Math.round(W / 90));
  const span = W / swags;
  ctx.lineCap = 'round';
  for (const [color, width] of [[COLORS.garland, top * 0.09], [COLORS['garland-light'], top * 0.035]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(color === COLORS.garland ? [] : [3, 7]);
    ctx.beginPath();
    for (let i = 0; i < swags; i++) {
      ctx.moveTo(i * span, y);
      ctx.quadraticCurveTo((i + 0.5) * span, y + dip * 2, (i + 1) * span, y);
    }
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // Lichter blinken abwechselnd, Kugeln hängen unten in den Bögen.
  for (let i = 0; i < swags; i++) {
    for (let k = 1; k < 5; k++) {
      const u = k / 5, x = (i + u) * span, yy = y + 2 * u * (1 - u) * dip * 2;
      const on = (Math.floor(t * 2) + k + i) % 2 === 0;
      ctx.globalAlpha = on ? 1 : 0.45;
      ellipse(x, yy + 3, 3, 3, COLORS.bulb);
    }
    ctx.globalAlpha = 1;
    ellipse((i + 0.5) * span, y + dip + top * 0.05, top * 0.035, top * 0.035, COLORS.bauble);
  }
}

function drawFloor() {
  const { top, line } = geo();
  ctx.fillStyle = COLORS.floor;
  ctx.fillRect(0, top, W, H - top);
  const vp = { x: W / 2, y: top + (line - top) * (-FAR / (1 - FAR)) };
  ctx.save();
  ctx.beginPath(); ctx.rect(0, top, W, H - top); ctx.clip();
  ctx.strokeStyle = COLORS['floor-line'];
  ctx.lineWidth = 1.5;
  for (let k = -14; k <= 14; k++) {
    ctx.beginPath(); ctx.moveTo(vp.x, vp.y); ctx.lineTo(W / 2 + k * W / 7, H + (H - vp.y)); ctx.stroke();
  }
  ctx.restore();
}

function drawBelts(t) {
  const fBottom = fAtY(H) + 0.05;
  for (let lane = 0; lane < LANES.length; lane++) {
    quad(screen(lane, 0, 0.04), screen(lane, 0, 0.96), screen(lane, fBottom, 0.96), screen(lane, fBottom, 0.04), COLORS.belt);
    ctx.globalAlpha = 0.16;
    quad(screen(lane, 0, 0.04), screen(lane, 0, 0.96), screen(lane, fBottom, 0.96), screen(lane, fBottom, 0.04), COLORS.lanes[lane]);
    ctx.globalAlpha = 1;
  }
  // Rollen, die mit dem Band mitlaufen
  const speed = run ? 1 / currentTravel(t) : 0.4;
  const step = 0.07;
  const phase = ((t * speed) % step + step) % step;
  ctx.strokeStyle = COLORS.roller;
  ctx.lineWidth = 2;
  for (let s = phase - step; s < 1.3; s += step) {
    const f = project(s);
    if (f < 0 || f > fBottom) continue;
    for (let lane = 0; lane < LANES.length; lane++) {
      const l = screen(lane, f, 0.06), r = screen(lane, f, 0.94);
      ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.lineTo(r.x, r.y); ctx.stroke();
    }
  }
  // Geländer wie Zuckerstangen zwischen den Bändern
  for (let edge = 0; edge <= LANES.length; edge++) {
    for (let i = 0; i < 26; i++) {
      const s0 = i * 0.05, s1 = s0 + 0.05;
      const f0 = project(s0), f1 = project(Math.min(s1, 1.3));
      const a = screen(edge, f0, 0), b = screen(edge, f1, 0);
      const w0 = W * 0.011 * a.scale, w1 = W * 0.011 * b.scale;
      quad({ x: a.x - w0, y: a.y }, { x: a.x + w0, y: a.y }, { x: b.x + w1, y: b.y }, { x: b.x - w1, y: b.y }, i % 2 ? COLORS.rail : COLORS['rail-light']);
    }
  }
}

function drawNozzles(t) {
  const { line } = geo();
  const w = W / LANES.length * 0.78, h = Math.max(12, H * 0.022);
  for (let lane = 0; lane < LANES.length; lane++) {
    const p = screen(lane, 1);
    const lit = run && t - effects.flashes[lane] < 0.12;
    ctx.fillStyle = COLORS['metal-dark'];
    roundRect(p.x - w / 2 - 3, line - h / 2 - 3, w + 6, h + 6, h / 2 + 3); ctx.fill();
    ctx.fillStyle = COLORS.metal;
    roundRect(p.x - w / 2, line - h / 2, w, h, h / 2); ctx.fill();
    ctx.fillStyle = COLORS.lanes[lane];
    ctx.globalAlpha = lit ? 1 : 0.55;
    roundRect(p.x - w / 2 + 4, line - h / 2 + 3, w - 8, h - 6, (h - 6) / 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
}

// Vorhang der Klappe: über die Teddys gemalt, damit sie darunter hervorkommen.
function drawFlaps() {
  const { top } = geo();
  const hatchW = W * FAR * 1.06, x0 = (W - hatchW) / 2, hy = top * 0.42, n = 9;
  const fw = hatchW / n;
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = COLORS.flap;
    ctx.globalAlpha = i % 2 ? 0.92 : 0.82;
    ctx.fillRect(x0 + i * fw + 1, hy, fw - 2, (top - hy) * 0.62);
  }
  ctx.globalAlpha = 1;
}

function currentTravel(t) {
  const next = TEDDIES.find(teddy => teddy.t > t) || TEDDIES.at(-1);
  return next.travel;
}
function roundRect(x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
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
  ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, Math.PI * 2);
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
    ctx.strokeStyle = COLORS.eye;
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
  drawWall(t);
  drawFloor();
  drawBelts(t);
  drawNozzles(t);
  const results = run ? run.shift.results : [...state.results];
  const from = run ? run.from : TEDDY_COUNT;
  const teddyWidth = W / LANES.length * 0.62;
  // Von hinten nach vorn malen, damit nahe Teddys vorne liegen.
  for (let i = TEDDY_COUNT - 1; i >= from; i--) {
    const teddy = TEDDIES[i];
    const s = 1 - (teddy.t - t) / teddy.travel;
    // Hinter der Düse fahren sie noch ein Stück weiter und dann aus dem Bild.
    if (s < 0 || s > 1.3 || results[i] === 'o') continue;
    const p = screen(teddy.lane, project(s));
    drawTeddy(p.x, p.y, teddyWidth * p.scale * 1.15, results[i] === 'x' ? COLORS.lanes[teddy.lane] : null, results[i] === '-');
  }
  drawFlaps();
  drawEffects(t);
  if (run && t < run.start) drawCountdown(t);
}

function drawEffects(t) {
  const { line } = geo();
  effects.sprays = effects.sprays.filter(spray => t - spray.at < 0.35 && t >= spray.at);
  for (const spray of effects.sprays) {
    const age = (t - spray.at) / 0.35;
    const p = screen(spray.lane, 1);
    ctx.globalAlpha = 1 - age;
    for (const dot of spray.dots) {
      const r = 3 + dot.r * (1 - age) * 4;
      ellipse(p.x + dot.dx * age * W * 0.09, line - dot.dy * age * H * 0.12, r, r, dot.star ? COLORS.bulb : COLORS.lanes[spray.lane]);
    }
    ctx.globalAlpha = 1;
  }
  effects.notes = effects.notes.filter(note => t - note.at < 0.9 && t >= note.at);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const size = Math.max(15, W * 0.04);
  ctx.font = font(size);
  for (const note of effects.notes) {
    const age = (t - note.at) / 0.9;
    const p = screen(note.lane, 1);
    const y = line - 34 - age * 30;
    const w = Math.min(ctx.measureText(note.text).width + 16, W / LANES.length * 1.25);
    const x = Math.max(w / 2 + 2, Math.min(W - w / 2 - 2, p.x));
    ctx.globalAlpha = 1 - age * age;
    ctx.fillStyle = COLORS['miss-bg'];
    roundRect(x - w / 2, y - size * 0.75, w, size * 1.5, size * 0.75); ctx.fill();
    ctx.fillStyle = COLORS.miss;
    ctx.fillText(note.text, x, y + 1, w - 10);
  }
  ctx.globalAlpha = 1;
  ctx.textBaseline = 'alphabetic';
}

function drawCountdown(t) {
  const left = Math.ceil(run.start - t);
  if (left <= 0) return;
  const r = Math.min(W, H) * 0.16;
  ctx.fillStyle = COLORS.sign;
  ellipse(W / 2, H * 0.55, r, r, COLORS.sign);
  ctx.fillStyle = COLORS['sign-ink'];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = font(r * 1.3);
  ctx.fillText(String(left), W / 2, H * 0.55 + r * 0.06);
  ctx.textBaseline = 'alphabetic';
}

// ---------------------------------------------------------------------------
// Anzeige oben
// ---------------------------------------------------------------------------
function renderHud(results = run ? run.shift.text : state.results) {
  const hits = countHits(results);
  const mistakes = Math.min(MAX_MISTAKES, countMistakes(results));
  el('count').textContent = countDone(results.replaceAll('o', '.'));
  el('hits').textContent = hits;
  el('stars').textContent = starsFor(hits);
  [...el('lives').children].forEach((ball, i) => ball.classList.toggle('lost', i >= MAX_MISTAKES - mistakes));
  el('lives').setAttribute('aria-label', `${mistakes} von ${MAX_MISTAKES} Fehlern`);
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
    effects.sprays.push({ lane, at: t, dots: Array.from({ length: 12 }, (_, k) => ({ dx: Math.random() - 0.5, dy: 0.4 + Math.random(), r: Math.random(), star: k % 4 === 0 })) });
    changed();
  } else if (result.type === 'early') {
    bonk();
    effects.notes.push({ lane, at: t, text: `Zu früh! ${run.shift.mistakes}/3` });
    changed();
  }
}
function handleMissed(missed, t) {
  if (!missed.length) return;
  bonk();
  for (const index of missed) effects.notes.push({ lane: TEDDIES[index].lane, at: t, text: `Verpasst! ${Math.min(3, run.shift.mistakes)}/3` });
  changed();
}
function changed() {
  state.results = run.shift.text;
  persist();
  renderHud();
  if (run.shift.out && run.outAt === undefined) run.outAt = gameTime();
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
// Ablauf
// ---------------------------------------------------------------------------
function start() {
  wakeAudio();
  const from = firstOpen(state.results);
  if (from < 0) return;
  const shift = new Shift(state.results);
  const base = resumeTime(state.results);
  run = { shift, from, base, clock: performance.now(), start: base + COUNTDOWN, end: TEDDIES.at(-1).t + 0.6 };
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
  // Nach dem dritten Fehler sieht man ihn noch kurz, dann ist Schluss.
  if (run.shift.out && t > run.outAt + 1.1) { finishShift(); return; }
  if (run.shift.done && !run.shift.out && t > run.end) { finishShift(); return; }
  requestAnimationFrame(loop);
}
function pause() {
  if (mode !== 'running') return;
  mode = 'panel';
  run.pausedAt = gameTime();
  state.results = run.shift.text;
  persist();
  if (run.shift.done) finishShift();
  else showPanel();
}
function finishShift() {
  mode = 'panel';
  state.results = run.shift.text;
  persist();
  award();
}

// Sterne wie beim Videoanruf von Tag 14: nur einmal, für die eine Schicht.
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
      { sender: 'santa', text: santaReply(hits, isOut(state.results)) },
      { sender: 'santa', text: 'Und jetzt entschuldige mich. Ich muss ein ernstes Wort mit den Elfen reden. ☝️' },
    );
    chat.pendingHint = false;
    store.saveChat(String(DAY), chat);
  }
  state.awarded = true;
  persist();
  showPanel({ earned });
}
function santaReply(hits, out) {
  if (hits === 100) return 'Hundert von hundert! Jeder Teddy warm angezogen. Die Elfen stehen mit offenem Mund daneben. SO wird das gemacht! 🎅🧸';
  if (!out) return 'Bis zum letzten Teddy durchgehalten! Die paar nackten ziehen die Elfen nachher von Hand an. Zur Strafe. 😤🧸';
  if (hits >= 60) return `Drei Fehler, und der Roboter hat abgeschaltet. Sicherheitsvorschrift. Aber ${hits} Teddys mit Jacke, bei DEM Tempo? Respekt! 🧸`;
  if (hits >= 30) return `Drei Fehler, und zack, Roboter aus. Immerhin ${hits} Teddys mit Jacke. Den Rest übernehmen die Wichtel. 🧸`;
  return `Oh je, der Roboter hat nach drei Fehlern abgeschaltet. ${hits} Teddys haben trotzdem eine Jacke. Danke fürs Mitanpacken! 🧸`;
}

// ---------------------------------------------------------------------------
// Tafel vor, zwischen und nach der Schicht
// ---------------------------------------------------------------------------
const colorRow = `<div class="ws-colors" aria-hidden="true">${['red', 'yellow', 'green', 'blue'].map(c => `<i style="--c:var(--teddy-${c})"></i>`).join('')}</div>`;
function showPanel({ earned } = {}) {
  const results = state.results;
  const done = countDone(results);
  const hits = countHits(results);
  const mistakes = countMistakes(results);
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
  el('pause').disabled = true;
  if (done === TEDDY_COUNT) {
    const reward = earned === true ? `+${starText}` : earned === false ? 'Tag 17 war schon gelöst.' : `Gewertet: ${starText}`;
    if (isOut(results)) {
      const last = results.lastIndexOf('-') + 1;
      set('ROBOTER ABGESCHALTET', 'Drei Fehler!', `<p>Bis Teddy ${last} hast du durchgehalten. ${hits} Teddys haben eine Jacke bekommen.</p>`, reward);
    } else {
      set('SCHICHT GESCHAFFT', `${hits} von 100`, '<p>Teddys haben eine Jacke bekommen.</p>', reward);
    }
  } else if (done > 0) {
    set('PAUSE', 'Kurz durchatmen', `<p>${done} von 100 Teddys sind durch, ${hits} davon mit Jacke. Fehler: ${mistakes} von ${MAX_MISTAKES}.</p><p>Es geht mit Teddy ${firstOpen(results) + 1} weiter, genauso schnell wie vorher.</p>`);
    go.textContent = 'Weiterarbeiten';
  } else {
    set('FERNSTEUERUNG BEREIT', 'Teddy-Linie 3', `${colorRow}<p>Jedes Band hat seine Jackenfarbe. Steht ein Teddy unten an der Düse, drück seine Farbe. Zu früh oder zu spät ist ein Fehler.</p><p>100 Teddys, jeder ein bisschen schneller.</p><p class="ws-warning">⚠️ Du hast nur EINEN Versuch. Beim dritten Fehler schaltet der Roboter ab, und die Schicht ist vorbei. Also: tief durchatmen und konzentrieren!</p><p class="ws-keys">Am Computer: Tasten D, F, J, K.</p>`);
    go.textContent = 'Ich bin bereit. Los!';
  }
  el('panel').hidden = false;
  renderHud(results);
  (go.hidden ? el('panel').querySelector('.ws-back') : go).focus({ preventScroll: true });
}

el('go').addEventListener('click', start);
el('pause').addEventListener('click', pause);
el('sound').addEventListener('click', () => {
  muted = !muted;
  el('sound').textContent = muted ? '🔇' : '🔊';
  el('sound').setAttribute('aria-pressed', String(!muted));
  persist();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('pagehide', () => { if (run) { state.results = run.shift.text; persist(); } });

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------
readColors();
el('sound').textContent = muted ? '🔇' : '🔊';
el('sound').setAttribute('aria-pressed', String(!muted));
new ResizeObserver(resize).observe(canvas);
resize();
document.fonts?.ready.then(() => { if (mode !== 'running') resize(); });
if (countDone(state.results) === TEDDY_COUNT && !state.awarded) award();
else showPanel();
