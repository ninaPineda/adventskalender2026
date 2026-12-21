// Tag 22: Licht aus! Rudolf sucht im Dunkeln zehn Wichtel, seine Nase ist die
// Taschenlampe. Möbel werfen echte Schatten: Das Licht wird Strahl für Strahl berechnet.
import {
  COLS, COOKIE_COST, COOKIE_SECONDS, GLOW, LIGHT_HALF, LIGHT_RANGE, REWARD, ROOMS, ROWS, Search, TOTAL,
  castRay, countFound, eatCookie, isDone, isRoomClear, isSolid, nextRoom, normalizeState, restartRoom,
} from './licht-rules.js?v=2026-12-22';

const DAY = 22;
const CHAT_VERSION = 'rudolf-licht-1';
const el = id => document.getElementById(id);
const canvas = el('room');
const ctx = canvas.getContext('2d');
const dark = document.createElement('canvas').getContext('2d');
const scene = document.createElement('canvas').getContext('2d');

let state = normalizeState(store.read().licht);
const persist = () => store.update({ licht: state });
let search = null;
let mode = 'panel';
let lastFrame = 0, clock = 0, savedAt = 0, clearedAt = null;
let pops = [];

// ---------------------------------------------------------------------------
// Farben aus tokens.css
// ---------------------------------------------------------------------------
const css = getComputedStyle(document.documentElement);
const color = name => css.getPropertyValue(`--licht-${name}`).trim();
const C = Object.fromEntries(['night', 'beam', 'nose', 'nose-glow', 'eyes', 'cat-eyes', 'wall', 'wall-light', 'floor', 'floor-dark', 'floor-line',
  'shade', 'crate', 'crate-dark', 'shelf', 'shelf-dark', 'tree', 'tree-light', 'star', 'sled', 'sled-dark', 'gold', 'brick', 'brick-dark', 'paper', 'ribbon',
  'fur', 'fur-dark', 'antler', 'scarf', 'skin', 'beard', 'coat', 'ink', 'cat', 'stick'].map(name => [name, color(name)]));
const HATS = [1, 2, 3, 4, 5].map(n => color(`hat-${n}`));
const alpha = (hex, a) => hex + Math.round(a * 255).toString(16).padStart(2, '0');

// ---------------------------------------------------------------------------
// Ton
// ---------------------------------------------------------------------------
let audio;
function wakeAudio() {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
  } catch { audio = null; }
}
function tone(from, { to = from, at = 0, length = 0.12, type = 'sine', volume = 0.12, pan = 0 } = {}) {
  if (state.muted || !audio) return;
  const start = audio.currentTime + at;
  const osc = audio.createOscillator(), gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, start);
  osc.frequency.exponentialRampToValueAtTime(to, start + length);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  let out = osc.connect(gain);
  if (audio.createStereoPanner) {
    const panner = audio.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    out = out.connect(panner);
  }
  out.connect(audio.destination);
  osc.start(start);
  osc.stop(start + length + 0.03);
}
// Kichern: kommt aus der richtigen Richtung und wird lauter, je näher Rudolf ist.
function giggle(w) {
  const dx = w.x - search.rudolf.x, distance = Math.hypot(dx, w.y - search.rudolf.y);
  const pitch = 780 + w.index * 110, volume = 0.03 + 0.12 * Math.max(0, 1 - distance / 11);
  for (let i = 0; i < 4; i++) tone(pitch * (1.25 - i * 0.05), { to: pitch * (1 - i * 0.05), at: i * 0.11, length: 0.09, volume, pan: dx / 5 });
}
const foundSound = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, { at: i * 0.07, length: 0.22, type: 'triangle', volume: 0.16 }));
const step = () => tone(120, { to: 70, length: 0.05, volume: 0.05 });
const meow = pan => { tone(520, { to: 880, length: 0.16, type: 'triangle', volume: 0.12, pan }); tone(880, { to: 430, at: 0.16, length: 0.32, type: 'triangle', volume: 0.12, pan }); };

// ---------------------------------------------------------------------------
// Größe: Der ganze Raum passt immer aufs Bild. Rundherum steht die Wand.
// ---------------------------------------------------------------------------
const FRAME = 0.35;
let W = 0, H = 0, U = 1, left = 0, top = 0, dpr = 1;
function resize() {
  const box = canvas.getBoundingClientRect();
  if (!box.width || !box.height) return;
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = box.width; H = box.height;
  U = Math.min(W / (COLS + 2 * FRAME), H / (ROWS + 2 * FRAME));
  left = (W - COLS * U) / 2;
  top = (H - ROWS * U) / 2;
  for (const c of [ctx, dark, scene]) {
    c.canvas.width = Math.round(W * dpr);
    c.canvas.height = Math.round(H * dpr);
  }
  if (search) paintRoom();
  if (mode !== 'running') draw();
}
const toWorld = c => c.setTransform(U * dpr, 0, 0, U * dpr, left * dpr, top * dpr);
const toScreen = c => c.setTransform(1, 0, 0, 1, 0, 0);

// ---------------------------------------------------------------------------
// Raum: Boden und Möbel werden einmal gemalt und dann nur noch kopiert.
// ---------------------------------------------------------------------------
function box(c, x, y, w, h, r, fill) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
}
function dot(c, x, y, rx, ry, fill, turn = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
}
function line(c, points, stroke, width) {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.strokeStyle = stroke;
  c.lineWidth = width;
  c.stroke();
}
const FURNITURE = {
  K(c, x, y) {
    box(c, x + 0.04, y + 0.04, 0.92, 0.92, 0.06, C['crate-dark']);
    box(c, x + 0.08, y + 0.06, 0.84, 0.84, 0.04, C.crate);
    for (const o of [0.34, 0.62]) line(c, [[x + 0.08, y + o], [x + 0.92, y + o]], C['crate-dark'], 0.03);
    line(c, [[x + 0.14, y + 0.84], [x + 0.86, y + 0.12]], C['crate-dark'], 0.1);
    line(c, [[x + 0.14, y + 0.84], [x + 0.86, y + 0.12]], C.crate, 0.05);
  },
  G(c, x, y, n) {
    const paper = HATS[n % HATS.length];
    box(c, x + 0.05, y + 0.05, 0.9, 0.9, 0.08, C.shade);
    box(c, x + 0.07, y + 0.05, 0.86, 0.85, 0.07, paper);
    box(c, x + 0.42, y + 0.05, 0.16, 0.85, 0, C.ribbon);
    box(c, x + 0.07, y + 0.4, 0.86, 0.16, 0, C.ribbon);
    dot(c, x + 0.38, y + 0.38, 0.17, 0.09, C.ribbon, 0.7);
    dot(c, x + 0.62, y + 0.38, 0.17, 0.09, C.ribbon, -0.7);
    dot(c, x + 0.5, y + 0.48, 0.08, 0.08, C.gold);
  },
  R(c, x, y, n) {
    box(c, x, y + 0.02, 1, 0.96, 0.03, C['shelf-dark']);
    box(c, x + 0.05, y + 0.08, 0.9, 0.36, 0.02, C.shelf);
    box(c, x + 0.05, y + 0.54, 0.9, 0.36, 0.02, C.shelf);
    for (let i = 0; i < 6; i++) box(c, x + 0.12 + (i % 3) * 0.27, y + (i < 3 ? 0.13 : 0.59), 0.2, 0.26, 0.03, [...HATS, C.paper][(i * 5 + n) % 6]);
  },
  T(c, x, y) {
    for (const [r, fill, turn] of [[0.52, C.tree, 0], [0.37, C['tree-light'], 0.35], [0.22, C.tree, 0]]) {
      c.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = i / 16 * Math.PI * 2 + turn, d = i % 2 ? r * 0.72 : r;
        c.lineTo(x + 0.5 + Math.cos(a) * d, y + 0.5 + Math.sin(a) * d);
      }
      c.closePath();
      c.fillStyle = fill;
      c.fill();
    }
    for (let i = 0; i < 5; i++) dot(c, x + 0.5 + Math.cos(i * 1.26) * 0.34, y + 0.5 + Math.sin(i * 1.26) * 0.34, 0.05, 0.05, HATS[i]);
    dot(c, x + 0.5, y + 0.5, 0.1, 0.1, C.star);
  },
  B(c, x, y, n) {
    box(c, x + 0.05, y + 0.05, 0.9, 0.9, 0.04, C.shade);
    for (let i = 0; i < 3; i++) {
      c.save();
      c.translate(x + 0.5, y + 0.5);
      c.rotate(((n * 7 + i * 5) % 7 - 3) * 0.05);
      const s = 0.43 - i * 0.05;
      box(c, -s, -s * 0.92, s * 2, s * 1.84, 0.03, HATS[(n + i * 2) % 5]);
      box(c, s - 0.07, -s * 0.86, 0.06, s * 1.72, 0, C.paper);
      if (i === 2) { box(c, -s * 0.6, -s * 0.5, s * 1.05, 0.08, 0.02, C.gold); box(c, -s * 0.6, -s * 0.18, s * 0.7, 0.05, 0.02, C.gold); }
      c.restore();
    }
  },
  C(c, x, y) {
    box(c, x, y, 1, 1, 0, C['brick-dark']);
    for (let r = 0; r < 4; r++) for (let i = -1; i < 3; i++) {
      const bx = Math.max(x + 0.02, x + 0.02 + i * 0.5 + (r % 2) * 0.25), end = Math.min(x + 0.98, x + 0.47 + i * 0.5 + (r % 2) * 0.25);
      if (end - bx > 0.03) box(c, bx, y + 0.02 + r * 0.25, end - bx, 0.21, 0.02, C.brick);
    }
  },
};
function paintRoom() {
  const c = scene, { map } = search;
  toScreen(c);
  c.fillStyle = C.wall;
  c.fillRect(0, 0, c.canvas.width, c.canvas.height);
  toWorld(c);
  box(c, -FRAME, -FRAME, COLS + 2 * FRAME, ROWS + 2 * FRAME, 0.1, C['wall-light']);
  for (let row = 0; row < ROWS; row++) {
    c.fillStyle = row % 2 ? C.floor : C['floor-dark'];
    c.fillRect(0, row, COLS, 1.02);
    line(c, [[0, row], [COLS, row]], C['floor-line'], 0.03);
    for (let k = 0; k < 3; k++) {
      const x = (row * 3.7 + k * 4.1) % COLS;
      line(c, [[x, row], [x, row + 1]], C['floor-line'], 0.03);
    }
  }
  // Weicher Schatten unter den Möbeln
  c.fillStyle = alpha(C.shade, 0.35);
  map.forEach((text, row) => [...text].forEach((sign, col) => { if (isSolid(map, col, row)) c.fillRect(col - 0.05, row, 1.14, 1.12); }));
  map.forEach((text, row) => [...text].forEach((sign, col) => FURNITURE[sign]?.(c, col, row, row * 3 + col)));
  paintSleds(c, map);
}
// Ein Schlitten geht über mehrere Felder: zusammenhängende S als ein Stück malen.
function paintSleds(c, map) {
  map.forEach((text, row) => [...text].forEach((sign, col) => {
    if (sign !== 'S' || map[row][col - 1] === 'S' || map[row - 1]?.[col] === 'S') return;
    let w = 1, h = 1;
    while (map[row][col + w] === 'S') w++;
    while (map[row + h]?.[col] === 'S') h++;
    for (const y of [row + 0.08, row + h - 0.08]) line(c, [[col - 0.02, y], [col + w - 0.1, y]], C.gold, 0.12);
    box(c, col + 0.05, row + 0.14, w - 0.1, h - 0.28, 0.35, C['sled-dark']);
    box(c, col + 0.12, row + 0.2, w - 0.24, h - 0.42, 0.3, C.sled);
    box(c, col + 0.3, row + 0.42, w * 0.55, h - 0.86, 0.15, C['sled-dark']);
    for (let i = 0; i < Math.floor(w * 0.5); i++) FURNITURE.G(c, col + 0.4 + i * 0.95, row + h / 2 - 0.5, i * 2 + w);
    box(c, col + w - 0.95, row + 0.42, 0.45, h - 0.86, 0.12, C.gold);
  }));
}

// ---------------------------------------------------------------------------
// Licht: Umriss der beleuchteten Fläche. Ein Stück weit ins Möbel hinein,
// damit man sieht, wovon das Licht aufgehalten wird.
// ---------------------------------------------------------------------------
function lightPath(c, from, to, range, rays) {
  const { x, y } = search.rudolf;
  c.beginPath();
  if (to - from < Math.PI * 2 - 0.01) c.moveTo(x, y);
  for (let i = 0; i <= rays; i++) {
    const a = from + (to - from) * i / rays;
    const free = castRay(search.map, x, y, a, range);
    const d = free < range ? Math.min(range, free + 0.4) : range;
    c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  c.closePath();
}
const beam = c => lightPath(c, search.rudolf.angle - LIGHT_HALF, search.rudolf.angle + LIGHT_HALF, LIGHT_RANGE, 170);
const glow = c => lightPath(c, 0, Math.PI * 2, GLOW + 0.3, 72);
function radial(c, range, stops) {
  const { x, y } = search.rudolf;
  const g = c.createRadialGradient(x, y, 0, x, y, range);
  for (const [at, value] of stops) g.addColorStop(at, value);
  return g;
}
// Unter zehn Sekunden flackert die Nase, bei null ist es dunkel.
function brightness() {
  if (search.left <= 0) return 0;
  if (search.left > 10) return 1;
  return Math.sin(clock * 23) * Math.sin(clock * 7.3) > 0.55 ? 0.45 : 0.72 + search.left * 0.028;
}

function draw() {
  if (!search || !W) return;
  toScreen(ctx);
  ctx.drawImage(scene.canvas, 0, 0);
  toWorld(ctx);
  const power = brightness();
  // Wichtel und Katze sieht man nur dort, wo Licht hinfällt.
  if (power > 0) {
    ctx.save();
    const lit = new Path2D();
    for (const shape of [beam, glow]) {
      const p = new Path2D();
      shape({ beginPath() {}, moveTo: (x, y) => p.moveTo(x, y), lineTo: (x, y) => p.lineTo(x, y), closePath: () => p.closePath() });
      lit.addPath(p);
    }
    ctx.clip(lit);
    if (search.cat) drawCat(search.cat);
    for (const w of search.open) drawWichtel(w);
    ctx.restore();
  }
  // Dunkelheit mit ausgestanztem Licht
  toScreen(dark);
  dark.globalCompositeOperation = 'source-over';
  dark.clearRect(0, 0, dark.canvas.width, dark.canvas.height);
  dark.fillStyle = alpha(C.night, 0.86);
  dark.fillRect(0, 0, dark.canvas.width, dark.canvas.height);
  if (power > 0) {
    toWorld(dark);
    dark.globalCompositeOperation = 'destination-out';
    const k = C.night;
    dark.fillStyle = radial(dark, LIGHT_RANGE, [[0, alpha(k, power)], [0.55, alpha(k, 0.92 * power)], [0.85, alpha(k, 0.55 * power)], [1, alpha(k, 0)]]);
    beam(dark); dark.fill();
    dark.fillStyle = radial(dark, GLOW + 0.3, [[0, alpha(k, 0.85 * power)], [0.6, alpha(k, 0.6 * power)], [1, alpha(k, 0)]]);
    glow(dark); dark.fill();
  }
  toScreen(ctx);
  ctx.drawImage(dark.canvas, 0, 0);
  toWorld(ctx);
  if (power > 0) {
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = radial(ctx, LIGHT_RANGE, [[0, alpha(C['nose-glow'], 0.75 * power)], [0.4, alpha(C.beam, 0.5 * power)], [1, alpha(C.beam, 0)]]);
    beam(ctx); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }
  drawEyes();
  drawRudolf(search.rudolf, power);
  for (const w of search.open) if (w.light > 0.05) drawRing(w);
  drawPops();
  drawStick();
}

// Augen blitzen ab und zu im Dunkeln auf. So findet man die Wichtel.
function drawEyes() {
  const blink = (x, y, seed, fill, every, size) => {
    const t = (clock + seed) % every;
    if (t > 0.9) return;
    ctx.globalAlpha = Math.min(1, t * 8, (0.9 - t) * 8);
    const open = t > 0.42 && t < 0.52 ? 0.15 : 1;
    for (const side of [-1, 1]) dot(ctx, x + side * 0.1, y, size, size * 1.2 * open, fill);
    ctx.globalAlpha = 1;
  };
  for (const w of search.open) if (!w.lit) blink(w.x, w.y + 0.02, w.index * 1.7 + 0.8, C.eyes, 4.2 + w.index * 0.6, 0.055);
  if (search.cat && !search.cat.seen) blink(search.cat.x, search.cat.y - 0.12, 2.4, C['cat-eyes'], 3.7, 0.065);
}

function drawWichtel(w, lift = 0) {
  const c = ctx, hat = HATS[w.hat], running = w.path?.length > 0;
  const shake = w.lit && !running ? Math.sin(clock * 45) * 0.025 : 0;
  const bob = running ? Math.abs(Math.sin(clock * 16)) * 0.08 : 0;
  c.save();
  c.translate(w.x + shake, w.y - lift - bob);
  dot(c, 0, 0.4 + lift + bob, 0.27, 0.08, alpha(C.shade, 0.4));
  const kick = running ? Math.sin(clock * 16) * 0.07 : 0;
  dot(c, -0.11, 0.38 + kick, 0.1, 0.07, C.ink);
  dot(c, 0.11, 0.38 - kick, 0.1, 0.07, C.ink);
  box(c, -0.23, 0.02, 0.46, 0.36, 0.14, C.coat);
  dot(c, 0, 0.02, 0.22, 0.2, C.skin);
  c.beginPath();
  c.moveTo(-0.21, 0.04);
  c.quadraticCurveTo(-0.2, 0.34, 0, 0.36);
  c.quadraticCurveTo(0.2, 0.34, 0.21, 0.04);
  c.quadraticCurveTo(0, 0.18, -0.21, 0.04);
  c.fillStyle = C.beard;
  c.fill();
  c.beginPath();
  c.moveTo(-0.27, -0.06);
  c.quadraticCurveTo(-0.14, -0.38, 0.06 + kick, -0.62);
  c.quadraticCurveTo(0.2, -0.34, 0.27, -0.06);
  c.quadraticCurveTo(0, -0.16, -0.27, -0.06);
  c.fillStyle = hat;
  c.fill();
  dot(c, 0.06 + kick, -0.6, 0.07, 0.07, C.beard);
  const wide = w.lit ? 1.5 : 1;
  for (const s of [-1, 1]) { dot(c, s * 0.09, 0, 0.045 * wide, 0.05 * wide, C.beard); dot(c, s * 0.09, 0, 0.028, 0.032, C.ink); }
  dot(c, 0, 0.08, 0.055, 0.045, C.nose);
  c.restore();
}
function drawCat(cat) {
  const c = ctx;
  c.save();
  c.translate(cat.x, cat.y);
  line(c, [[0.2, 0.25], [0.42, 0.15], [0.4, -0.05 + Math.sin(clock * 3) * 0.06]], C.cat, 0.09);
  dot(c, 0, 0.18, 0.27, 0.22, C.cat);
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 0.21, -0.12); c.lineTo(s * 0.19, -0.4); c.lineTo(s * 0.02, -0.25); c.fillStyle = C.cat; c.fill(); }
  dot(c, 0, -0.12, 0.21, 0.18, C.cat);
  for (const s of [-1, 1]) { dot(c, s * 0.09, -0.12, 0.055, 0.06, C['cat-eyes']); dot(c, s * 0.09, -0.12, 0.015, 0.05, C.ink); }
  c.restore();
}
// Rudolf von oben, Nase voraus.
function drawRudolf(r, power) {
  const c = ctx, swing = Math.sin(r.walked * 9) * 0.09;
  c.save();
  c.translate(r.x, r.y);
  c.rotate(r.angle);
  c.globalAlpha = power > 0 ? 1 : 0.55;
  for (const [x, y, s] of [[0.12, 0.2, 1], [0.12, -0.2, -1], [-0.32, 0.19, -1], [-0.32, -0.19, 1]]) dot(c, x + swing * s, y, 0.09, 0.06, C.ink);
  dot(c, -0.14, 0, 0.36, 0.22, C['fur-dark']);
  dot(c, -0.14, 0, 0.32, 0.18, C.fur);
  dot(c, -0.5, 0, 0.07, 0.06, C.beard);
  box(c, 0.06, -0.19, 0.11, 0.38, 0.05, C.scarf);
  c.lineCap = 'round';
  for (const s of [-1, 1]) {
    line(c, [[0.2, s * 0.1], [0.1, s * 0.3], [0.2, s * 0.46]], C.antler, 0.055);
    line(c, [[0.1, s * 0.3], [-0.03, s * 0.38]], C.antler, 0.05);
    dot(c, 0.17, s * 0.19, 0.05, 0.09, C['fur-dark'], s * 0.5);
  }
  c.lineCap = 'butt';
  dot(c, 0.27, 0, 0.19, 0.145, C.fur);
  dot(c, 0.38, 0, 0.1, 0.1, C.antler);
  for (const s of [-1, 1]) dot(c, 0.29, s * 0.08, 0.026, 0.026, C.ink);
  if (power > 0) {
    const g = c.createRadialGradient(0.47, 0, 0, 0.47, 0, 0.4);
    g.addColorStop(0, alpha(C['nose-glow'], 0.9 * power));
    g.addColorStop(1, alpha(C['nose-glow'], 0));
    c.fillStyle = g;
    c.fillRect(0, -0.45, 0.95, 0.9);
  }
  dot(c, 0.47, 0, 0.085, 0.085, C.nose);
  dot(c, 0.49, -0.025, 0.025, 0.02, C.beard);
  c.restore();
  c.globalAlpha = 1;
}
function drawRing(w) {
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(w.x, w.y - 0.05, 0.62, 0, Math.PI * 2);
  ctx.strokeStyle = alpha(C.night, 0.6);
  ctx.lineWidth = 0.13;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w.x, w.y - 0.05, 0.62, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, w.light / search.room.hold));
  ctx.strokeStyle = C.star;
  ctx.lineWidth = 0.09;
  ctx.stroke();
  ctx.lineCap = 'butt';
}
function drawPops() {
  pops = pops.filter(p => clock - p.at < 1.1);
  for (const p of pops) {
    const age = (clock - p.at) / 1.1;
    ctx.globalAlpha = Math.min(1, (1 - age) * 2.5);
    drawWichtel({ ...p.wichtel, lit: true, path: [] }, Math.abs(Math.sin(age * Math.PI * 2)) * 0.5);
    for (const bit of p.bits) dot(ctx, p.wichtel.x + bit.x * age * 2.4, p.wichtel.y + bit.y * age * 2.4 + age * age, 0.07, 0.05, HATS[bit.hat], bit.x * 9 + age * 8);
    ctx.globalAlpha = 1;
  }
}

// ---------------------------------------------------------------------------
// Steuerung: Stick entsteht dort, wo der Daumen aufsetzt. Oder Pfeiltasten/WASD.
// ---------------------------------------------------------------------------
let stick = null;
const held = new Set();
const KEYS = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
const STICK = 46;
const play = el('play');
play.addEventListener('pointerdown', event => {
  if (mode !== 'running' || stick) return;
  event.preventDefault();
  const area = canvas.getBoundingClientRect();
  stick = { id: event.pointerId, x: event.clientX - area.left, y: event.clientY - area.top, dx: 0, dy: 0 };
  play.setPointerCapture?.(event.pointerId);
});
play.addEventListener('pointermove', event => {
  if (stick?.id !== event.pointerId) return;
  const area = canvas.getBoundingClientRect();
  stick.dx = event.clientX - area.left - stick.x;
  stick.dy = event.clientY - area.top - stick.y;
  // Zieht der Daumen weiter als der Rand, kommt der Stick mit.
  const over = Math.hypot(stick.dx, stick.dy) - STICK * 1.25;
  if (over > 0) {
    const a = Math.atan2(stick.dy, stick.dx);
    stick.x += Math.cos(a) * over; stick.y += Math.sin(a) * over;
    stick.dx -= Math.cos(a) * over; stick.dy -= Math.sin(a) * over;
  }
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) play.addEventListener(type, event => { if (stick?.id === event.pointerId) stick = null; });
for (const type of ['touchstart', 'touchmove', 'dblclick', 'contextmenu']) play.addEventListener(type, event => event.preventDefault(), { passive: false });
for (const type of ['gesturestart', 'gesturechange']) document.addEventListener(type, event => event.preventDefault(), { passive: false });
document.addEventListener('keydown', event => {
  if (event.metaKey || event.ctrlKey || event.altKey || mode !== 'running') return;
  const key = event.key.toLowerCase();
  if (KEYS[key]) { event.preventDefault(); held.add(key); }
  if (key === 'escape') pause();
});
document.addEventListener('keyup', event => held.delete(event.key.toLowerCase()));
addEventListener('blur', () => held.clear());
function move() {
  if (stick) return { x: stick.dx / STICK, y: stick.dy / STICK };
  let x = 0, y = 0;
  for (const key of held) { x += KEYS[key][0]; y += KEYS[key][1]; }
  const d = Math.hypot(x, y);
  return d ? { x: x / d, y: y / d } : { x: 0, y: 0 };
}
function drawStick() {
  if (!stick) return;
  toScreen(ctx);
  ctx.scale(dpr, dpr);
  const d = Math.min(1, STICK / (Math.hypot(stick.dx, stick.dy) || 1));
  dot(ctx, stick.x, stick.y, STICK, STICK, alpha(C.stick, 0.12));
  dot(ctx, stick.x + stick.dx * d, stick.y + stick.dy * d, 20, 20, alpha(C.stick, 0.4));
}

// ---------------------------------------------------------------------------
// Ablauf
// ---------------------------------------------------------------------------
let giggleAt = 0, stepsHeard = 0;
function openRoom() {
  search = new Search(state);
  pops = [];
  clearedAt = null;
  stepsHeard = 0;
  paintRoom();
}
function start() {
  wakeAudio();
  mode = 'running';
  stick = null;
  held.clear();
  el('panel').hidden = true;
  el('pause').disabled = false;
  lastFrame = performance.now();
  savedAt = clock;
  giggleAt = clock + 1.5;
  document.activeElement?.blur?.();
  requestAnimationFrame(loop);
}
function loop(now) {
  if (mode !== 'running') return;
  const dt = Math.max(0, Math.min(0.05, (now - lastFrame) / 1000));
  lastFrame = now;
  clock += dt;
  if (clearedAt === null) {
    for (const event of search.step(dt, move())) handle(event);
    state.left = search.left;
    if (clock - savedAt > 1) { savedAt = clock; persist(); }
    if (search.rudolf.walked - stepsHeard > 0.8) { stepsHeard = search.rudolf.walked; step(); }
    if (clock > giggleAt && search.open.length) {
      giggle(search.open[Math.floor(Math.random() * search.open.length)]);
      giggleAt = clock + 2.5 + Math.random() * 2.5;
    }
  }
  renderHud();
  draw();
  if (clearedAt !== null) {
    if (clock - clearedAt > 1.6) { finishRoom(); return; }
  } else if (search.left <= 0) { lightsOut(); return; }
  requestAnimationFrame(loop);
}
function handle(event) {
  if (event.type === 'startled' && search.room.speed) tone(900, { to: 1500, length: 0.1, volume: 0.1 });
  if (event.type === 'cat') { meow((search.cat.x - search.rudolf.x) / 5); toast('Miau! Das ist nur die Katze. 🐈'); }
  if (event.type !== 'found') return;
  const { wichtel } = event;
  state.found = [...state.found, wichtel.index];
  persist();
  foundSound();
  navigator.vibrate?.(60);
  toast(`${wichtel.name}: „${wichtel.quip}“`);
  pops.push({ wichtel: { ...wichtel }, at: clock, bits: Array.from({ length: 16 }, (_, i) => ({ x: Math.cos(i * 0.39) * (0.5 + Math.random()), y: Math.sin(i * 0.39) * (0.5 + Math.random()) - 0.4, hat: i % 5 })) });
  if (!search.open.length) clearedAt = clock;
}
let toastTimer;
function toast(text) {
  el('toast').textContent = text;
  el('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el('toast').hidden = true; }, 2600);
}
function stop() {
  mode = 'panel';
  stick = null;
  held.clear();
  persist();
}
function pause() {
  if (mode !== 'running') return;
  if (clearedAt !== null) { finishRoom(); return; }
  stop();
  showPanel('pause');
}
function finishRoom() {
  stop();
  const name = search.room.name;
  state = nextRoom(state);
  persist();
  if (isDone(state)) { award(); return; }
  openRoom();
  showPanel('room', name);
}
function lightsOut() {
  stop();
  tone(300, { to: 60, length: 0.7, type: 'triangle', volume: 0.15 });
  showPanel('empty');
}

// ---------------------------------------------------------------------------
// Anzeige und Tafeln
// ---------------------------------------------------------------------------
const hatIcon = (w, open) => `<svg viewBox="0 0 24 27" aria-hidden="true"${open ? ' class="open"' : ''}><path fill="var(--licht-hat-${w.hat + 1})" d="M2 21Q7 9 14 3q6 9 8 18Z"/><rect x="1" y="19" width="22" height="6" rx="3" fill="var(--licht-beard)"/><circle cx="14" cy="4" r="3.4" fill="var(--licht-beard)"/></svg>`;
let hudKey = '';
function renderHud() {
  const index = Math.min(state.room, ROOMS.length - 1), room = ROOMS[index];
  const found = isDone(state) ? room.wichtel.map((_, i) => i) : state.found;
  const seconds = Math.ceil(state.left);
  const key = `${index}|${found.join()}|${seconds}`;
  if (key === hudKey) return;
  hudKey = key;
  el('roomName').textContent = room.name;
  el('roomNumber').textContent = `Raum ${index + 1} von ${ROOMS.length}`;
  el('hats').innerHTML = room.wichtel.map((w, i) => hatIcon(w, !found.includes(i))).join('');
  el('hats').setAttribute('aria-label', `${found.length} von ${room.wichtel.length} Wichteln gefunden`);
  el('seconds').textContent = `${seconds} s`;
  el('powerFill').style.width = `${Math.min(100, state.left / room.seconds * 100)}%`;
  el('power').classList.toggle('low', state.left > 0 && state.left <= 10);
  el('power').setAttribute('aria-label', `Noch ${seconds} Sekunden Licht`);
}
const stars = () => { allPoints = store.read().points ?? allPoints; return allPoints; };
// Wer den Tag schon gelöst hat und nur nochmal spielt, zahlt nichts mehr.
const cookiePrice = () => (opened.has(DAY) ? 0 : COOKIE_COST);
let action = start;
function showPanel(kind, extra) {
  const go = el('go'), again = el('again');
  const set = (kicker, title, body, button, onGo = start) => {
    el('panelKicker').textContent = kicker;
    el('panelTitle').textContent = title;
    el('panelBody').innerHTML = body;
    go.textContent = button;
    action = onGo;
  };
  el('reward').textContent = '';
  go.hidden = false;
  go.disabled = false;
  again.hidden = true;
  el('toast').hidden = true;
  const room = ROOMS[state.room];
  if (kind === 'intro') {
    set('10 Wichtel, 3 Räume', 'Licht aus!', `<p>Halte das Licht auf einen Wichtel, bis der gelbe Ring voll ist. Dann gibt er auf.</p><p>Zum Laufen den Daumen irgendwo aufsetzen und ziehen.</p><p class="li-keys">Am Computer: Pfeiltasten oder WASD.</p><p><b>${room.name}:</b> ${room.tip}</p>`, 'Los!');
  } else if (kind === 'room') {
    set(`${extra}: alle gefunden! ${countFound(state)} von ${TOTAL}`, room.name, `<p>${room.tip}</p><p>Rudolfs Nase ist wieder ausgeruht.</p>`, 'Weitersuchen');
  } else if (kind === 'pause') {
    const missing = room.wichtel.length - state.found.length;
    set('Pause', room.name, `<p>Hier ${missing === 1 ? 'fehlt noch ein' : `fehlen noch ${missing}`} Wichtel. Du hast noch ${Math.ceil(state.left)} Sekunden Licht.</p><p>${room.tip}</p>`, 'Weitersuchen');
  } else if (kind === 'empty') {
    const price = cookiePrice(), rich = stars() >= price;
    set(`${state.found.length} von ${room.wichtel.length} gefunden`, 'Nase leer!', `<p>„Ich seh nix mehr. Hast du ’nen Keks?“</p><p>Mit Keks bleiben die gefundenen Wichtel gefunden, und du hast ${COOKIE_SECONDS} Sekunden mehr. Du hast ${allPoints} ⭐.</p>`, price ? 'Keks für 1 Stern 🍪' : 'Keks (gratis) 🍪', buyCookie);
    go.disabled = !rich;
    again.hidden = false;
  }
  el('pause').disabled = true;
  el('panel').hidden = false;
  hudKey = '';
  renderHud();
  draw();
  (go.disabled ? again : go).focus({ preventScroll: true });
}
function buyCookie() {
  const price = cookiePrice();
  if (mode === 'running' || state.left > 0 || stars() < price) return;
  if (price) {
    updatePoints(-price);
    if (savedPlayerName()) logScore();
  }
  state = eatCookie(state);
  search.left = state.left;
  persist();
  hudKey = '';
  start();
}

async function award() {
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
      { sender: 'user', text: `🔦 ${TOTAL} Wichtel gefunden` },
      { sender: 'santa', text: state.cookies
        ? `Alle zehn! Und ${state.cookies === 1 ? 'der Keks war' : `die ${state.cookies} Kekse waren`} auch super. 🍪 Die Wichtel stehen schon am Packtisch. 🎁`
        : 'Alle zehn, und das ganz ohne Keks! Ich bin beeindruckt. Und hungrig. 🦌 Die Wichtel stehen schon am Packtisch. 🎁' },
      { sender: 'santa', text: 'Nur die Katze will nicht vom Dachboden runter. Na gut, die packt eh nicht mit ein. 🐈 Noch 2 Tage … ⭐' },
    );
    chat.pendingHint = false;
    store.saveChat(String(DAY), chat);
  }
  showDone(earned);
}
function showDone(earned) {
  el('panelKicker').textContent = `${TOTAL} von ${TOTAL} Wichteln`;
  el('panelTitle').textContent = 'Alle gefunden!';
  el('panelBody').innerHTML = '<p>Licht an, Schere raus, Geschenkpapier her. Die Wichtel packen wieder.</p>';
  el('reward').textContent = earned ? `+${REWARD} Sterne ⭐` : 'Tag 22 ist gelöst. ✓';
  el('go').hidden = true;
  el('again').hidden = false;
  el('again').textContent = 'Nochmal spielen (ohne Sterne)';
  el('pause').disabled = true;
  el('toast').hidden = true;
  el('panel').hidden = false;
  hudKey = '';
  renderHud();
  el('panel').querySelector('.li-back').focus({ preventScroll: true });
}

el('go').addEventListener('click', () => action());
el('again').addEventListener('click', () => {
  const replay = isDone(state);
  state = replay ? { ...normalizeState(null), muted: state.muted } : restartRoom(state);
  el('again').textContent = 'Raum neu starten (gratis)';
  persist();
  openRoom();
  if (replay) showPanel('intro');
  else start();
});
el('pause').addEventListener('click', pause);
const showSound = () => { el('sound').textContent = state.muted ? '🔇' : '🔊'; el('sound').setAttribute('aria-pressed', String(!state.muted)); };
el('sound').addEventListener('click', () => { state.muted = !state.muted; showSound(); persist(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('pagehide', persist);

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------
showSound();
if (isRoomClear(state)) state = nextRoom(state); // genau beim letzten Fund geschlossen
if (isDone(state)) {
  search = new Search({ ...state, room: ROOMS.length - 1, found: ROOMS.at(-1).wichtel.map((_, i) => i) });
} else openRoom();
new ResizeObserver(resize).observe(canvas);
resize();
if (isDone(state)) award();
else if (state.left <= 0) showPanel('empty');
else if (countFound(state) || state.left < ROOMS[state.room].seconds) showPanel('pause');
else showPanel('intro');
