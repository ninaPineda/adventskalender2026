// Tag 22: Welches Jahr war das? Foto anschauen, Jahr einstellen, auflösen.
import {
  FIRST_YEAR, FULL_POINTS, LAST_YEAR, PHOTOS, START_YEAR,
  clampYear, isDone, localPhoto, normalizeState, photoPage, pointsFor, remotePhoto, starsFor, totalPoints,
} from './jahre-rules.js?v=2026-12-22b';

const DAY = 22;
const CHAT_VERSION = 'rudolf-jahre-1';
const el = id => document.getElementById(id);
let state = normalizeState(store.read().jahre);
let index = state.guesses.length;
const persist = () => store.update({ jahre: state });

// Erst das eigene Foto aus assets/day-22, sonst direkt von Wikimedia Commons.
function load(image, i, onFail) {
  let remote = false;
  image.onerror = () => {
    if (remote) { onFail?.(); return; }
    remote = true;
    image.src = remotePhoto(PHOTOS[i]);
  };
  image.src = localPhoto(i);
}

const game = el('game'), go = el('go');
let mode = 'guess'; // guess, reveal (Balken läuft) oder answer
let changedAt = 0;  // schützt vor versehentlichem Doppeltippen
const setMode = next => { mode = next; changedAt = performance.now(); };

function setYear(year) {
  const value = clampYear(year);
  el('slider').value = value;
  el('year').textContent = value;
  go.textContent = `Das war ${value}`;
}
function renderProgress() {
  el('count').textContent = `${index + 1}/${PHOTOS.length}`;
  el('progress').replaceChildren(...PHOTOS.map((_, i) => {
    const part = document.createElement('i');
    part.className = i < state.guesses.length ? 'full' : i === index ? 'now' : '';
    return part;
  }));
}
function showPhoto() {
  const photo = PHOTOS[index];
  setMode('guess');
  game.classList.remove('revealed', 'landed');
  renderProgress();
  el('broken').hidden = true;
  el('photo').alt = photo.alt;
  load(el('photo'), index, () => { el('broken').hidden = false; });
  el('title').textContent = photo.title;
  el('spoken').textContent = '';
  el('guessing').hidden = false;
  el('answer').hidden = true;
  setYear(START_YEAR);
  scrollTo({ top: 0 });
  if (PHOTOS[index + 1]) load(new Image(), index + 1);
}

// ---------------------------------------------------------------------------
// Auflösung: Der Balken füllt sich von links bis zum richtigen Jahr und läuft
// dabei am eigenen Tipp vorbei. Das große Jahr zählt mit.
// ---------------------------------------------------------------------------
const position = year => (year - FIRST_YEAR) / (LAST_YEAR - FIRST_YEAR) * 100;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let frame = 0;
function verdict(off) {
  if (off === 0) return 'Volltreffer!';
  if (off === 1) return 'Nur 1 Jahr daneben!';
  return `${off} Jahre daneben`;
}
// Jede Ziffer hat ihren festen Platz, damit das Jahr beim Zählen nicht wackelt.
function showYear(year) {
  const text = String(year);
  if (el('result').textContent === text) return;
  el('result').replaceChildren(...[...text].map(digit => {
    const span = document.createElement('span');
    span.textContent = digit;
    return span;
  }));
}
function animate(length, draw, end) {
  cancelAnimationFrame(frame);
  if (calm.matches) { draw(1); end?.(); return; }
  const start = performance.now();
  const tick = now => {
    const t = Math.min(1, Math.max(0, now - start) / length);
    draw(t);
    if (t < 1) frame = requestAnimationFrame(tick);
    else end?.();
  };
  frame = requestAnimationFrame(tick);
}
function reveal() {
  if (state.guesses.length !== index) return; // schon beantwortet
  const photo = PHOTOS[index], guess = clampYear(Number(el('slider').value));
  const off = Math.abs(guess - photo.year), points = pointsFor(guess, photo.year);
  state.guesses = [...state.guesses, guess];
  persist();
  setMode('reveal');
  renderProgress();
  el('mineLabel').textContent = `Dein Tipp: ${guess}`;
  el('mineLabel').style.left = `${position(guess)}%`;
  el('mineLabel').style.transform = `translateX(-${position(guess)}%)`;
  el('mine').style.left = `${position(guess)}%`;
  el('right').style.left = `${position(photo.year)}%`;
  el('verdict').textContent = verdict(off);
  el('points').textContent = calm.matches ? points : 0;
  el('fact').textContent = photo.fact;
  el('credit').textContent = `${photo.author}, ${photo.license}, Wikimedia Commons`;
  el('credit').href = photoPage(photo);
  go.textContent = 'Überspringen';
  go.classList.add('quiet');
  el('guessing').hidden = true;
  el('answer').hidden = false;
  game.classList.add('revealed');
  scrollTo({ top: 0 });
  animate(1900, t => {
    const eased = 1 - (1 - t) ** 3;
    el('fill').style.width = `${position(photo.year) * eased}%`;
    showYear(Math.round(FIRST_YEAR + (photo.year - FIRST_YEAR) * eased));
  }, () => land(off, points));
}
function land(off, points) {
  cancelAnimationFrame(frame);
  const photo = PHOTOS[index];
  el('fill').style.width = `${position(photo.year)}%`;
  showYear(photo.year);
  setMode('answer');
  game.classList.add('landed');
  go.textContent = isDone(state) ? 'Zum Ergebnis' : 'Nächstes Foto';
  go.classList.remove('quiet');
  el('spoken').textContent = `Richtig ist ${photo.year}. ${verdict(off)}. ${points} von ${FULL_POINTS} Punkten.`;
  if (off <= 1) party(off === 0 ? 140 : 60);
  animate(500, t => { el('points').textContent = Math.round(points * t); });
}
function party(count) {
  if (typeof confetti !== 'function' || calm.matches) return;
  const css = getComputedStyle(document.documentElement);
  confetti({ particleCount: count, spread: 80, startVelocity: 38, origin: { y: 0.5 }, disableForReducedMotion: true,
    colors: ['--gold', '--berry', '--primary', '--sage'].map(name => css.getPropertyValue(name).trim()) });
}

async function finish() {
  const total = totalPoints(state.guesses), stars = starsFor(total);
  await loadInitialProgress();
  // Neu lesen, falls in einem anderen Tab schon Sterne vergeben wurden.
  const saved = store.read();
  (saved.opened || []).forEach(day => opened.add(day));
  allPoints = saved.points ?? allPoints;
  const earned = !opened.has(DAY);
  if (earned) {
    opened.add(DAY);
    delete wrongAttempts[DAY];
    updatePoints(stars);
    if (savedPlayerName()) logScore(DAY);
    const old = store.read().chats?.[DAY];
    const chat = old?.version === CHAT_VERSION ? old : { messages: [], pendingHint: false, version: CHAT_VERSION, introShown: true };
    chat.messages.push(
      { sender: 'user', text: `📸 Alle ${PHOTOS.length} Fotos geschätzt: ${total} von ${PHOTOS.length * FULL_POINTS} Punkten` },
      { sender: 'santa', text: stars >= 8 ? 'Wow, hast du ein Fotoalbum im Kopf? Ich schreib die Jahre jetzt hinten drauf. 🦌'
        : 'Danke dir! Ich schreib die Jahre jetzt hinten drauf, dann passiert mir das nicht nochmal. 🦌' },
      { sender: 'santa', text: 'So, Kiste zu. Noch 2 Tage bis Heiligabend! 🎄⭐' },
    );
    chat.pendingHint = false;
    store.saveChat(String(DAY), chat);
  }
  el('game').hidden = true;
  el('done').hidden = false;
  el('count').textContent = '✓';
  el('progress').hidden = true;
  el('sum').textContent = `${total} von ${PHOTOS.length * FULL_POINTS} Punkten`;
  el('reward').textContent = `${stars} ${stars === 1 ? 'Stern' : 'Sterne'}`;
  el('stars').innerHTML = PHOTOS.map((_, i) => `<svg viewBox="0 0 32 32"${i < stars ? ` class="full" style="animation-delay:${200 + i * 90}ms"` : ''}><path d="m16 2 4.3 9 9.7 1.4-7 6.8 1.7 9.6L16 24.3l-8.7 4.5L9 19.2l-7-6.8 9.7-1.4Z"/></svg>`).join('');
  if (earned && stars >= 5) setTimeout(() => party(160), 200 + stars * 90);
  el('list').replaceChildren(...PHOTOS.map((photo, i) => {
    const row = document.createElement('li'), image = document.createElement('img');
    const text = document.createElement('span'), year = document.createElement('strong'), small = document.createElement('small'), points = document.createElement('b');
    image.alt = photo.alt;
    load(image, i);
    year.textContent = photo.year;
    const off = Math.abs(state.guesses[i] - photo.year);
    small.textContent = off ? `Dein Tipp: ${state.guesses[i]}` : 'Volltreffer!';
    text.append(year, small);
    points.textContent = pointsFor(state.guesses[i], photo.year);
    row.append(image, text, points);
    return row;
  }));
  scrollTo({ top: 0 });
  el('doneTitle').focus({ preventScroll: true });
}

el('slider').addEventListener('input', () => setYear(Number(el('slider').value)));
el('minus').addEventListener('click', () => setYear(Number(el('slider').value) - 1));
el('plus').addEventListener('click', () => setYear(Number(el('slider').value) + 1));
// Ein Knopf für alles: tippen, Balken überspringen, weiter.
go.addEventListener('click', () => {
  if (performance.now() - changedAt < 350) return;
  if (mode === 'guess') { reveal(); return; }
  if (mode === 'reveal') {
    const guess = state.guesses[index], { year } = PHOTOS[index];
    land(Math.abs(guess - year), pointsFor(guess, year));
    return;
  }
  cancelAnimationFrame(frame);
  index = state.guesses.length;
  if (isDone(state)) finish();
  else showPhoto();
});
el('retry').addEventListener('click', () => {
  el('broken').hidden = true;
  load(el('photo'), index, () => { el('broken').hidden = false; });
});
el('photoButton').addEventListener('click', () => {
  el('bigPhoto').src = el('photo').currentSrc || el('photo').src;
  el('bigPhoto').alt = el('photo').alt;
  el('big').showModal();
});
el('close').addEventListener('click', () => el('big').close());
el('bigPhoto').addEventListener('click', () => el('big').close());

if (isDone(state)) finish();
else showPhoto();
