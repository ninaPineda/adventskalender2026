// Tag 24: Lichter für Rudolf. Fragen beantworten, Startkommando legen, abfliegen.
import {
  LANTERNS, MAX_STARS, WORDS,
  allLit, answer, emptySlots, isCommand, isDone, isLit, keepRight, litCount, nextDark, normalizeState, podium, starsFor,
} from './lichter-rules.js?v=2026-12-24';
import { drawFilm, drawScene, updateScene } from './lichter-bild.js?v=2026-12-24';

// Persönlicher Gruß unter dem Brief vom Weihnachtsmann. Leer = wird nicht angezeigt.
const GREETING = '';

const DAY = 24;
const CHAT_VERSION = 'rudolf-lichter-1';
const el = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let state = normalizeState(store.read().lichter);
let current = Math.max(0, nextDark(state));
let placed = emptySlots();
const persist = () => store.update({ lichter: state });

function button(text, className, onClick) {
  const node = document.createElement('button');
  node.type = 'button';
  node.className = className;
  node.textContent = text;
  node.addEventListener('click', onClick);
  return node;
}
function party(count) {
  if (typeof confetti !== 'function' || calm.matches) return;
  const css = getComputedStyle(document.documentElement);
  confetti({ particleCount: count, spread: 85, startVelocity: 40, origin: { y: .55 }, disableForReducedMotion: true,
    colors: ['--gold', '--berry', '--primary', '--sage'].map(name => css.getPropertyValue(name).trim()) });
}

// ---------------------------------------------------------------------------
// Fragen
// ---------------------------------------------------------------------------
function renderScene(word = false) {
  updateScene(el('scene'), { lit: LANTERNS.map((_, i) => isLit(state, i)), current: word ? -1 : current, showLetters: true });
  el('count').textContent = `🏮 ${litCount(state)}/${LANTERNS.length}`;
}
function renderQuestion(message = '') {
  const lantern = LANTERNS[current], tries = state.tries[current], lit = isLit(state, current);
  renderScene();
  el('who').textContent = lantern.who === 'Maus' ? 'Die Maus vom Schaltkasten fragt:' : `${lantern.who} fragt:`;
  el('question').textContent = lantern.question;
  el('options').replaceChildren(...lantern.options.map((text, option) => {
    const node = button(text, 'li-option', () => choose(option));
    const tried = tries.includes(option);
    node.disabled = lit || tried;
    if (tried) {
      const right = option === lantern.right;
      node.classList.add(right ? 'right' : 'wrong');
      node.setAttribute('aria-label', `${text}, ${right ? 'richtig' : 'falsch'}`);
    }
    return node;
  }));
  el('say').textContent = lit ? lantern.fact : message;
  el('next').hidden = !lit;
  el('next').textContent = allLit(state) ? 'Zum Startkommando' : 'Nächste Laterne';
}
function choose(option) {
  const before = state;
  state = answer(state, current, option);
  if (state === before) return;
  persist();
  if (isLit(state, current)) {
    renderQuestion();
    el('next').focus({ preventScroll: true });
    el('next').scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' });
  } else {
    renderQuestion('Leider falsch, der Stern ist weg. Aber du darfst weiterraten.');
    el('options').querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
  }
}
function pick(i) {
  if (!el('word').hidden) return;
  current = i;
  renderQuestion();
}
el('scene').addEventListener('click', event => {
  const figure = event.target.closest('[data-person]');
  if (figure) pick(Number(figure.dataset.person));
});
el('scene').addEventListener('keydown', event => {
  const figure = event.target.closest('[data-person]');
  if (!figure || (event.key !== 'Enter' && event.key !== ' ')) return;
  event.preventDefault();
  pick(Number(figure.dataset.person));
});
el('next').addEventListener('click', () => {
  if (allLit(state)) { showWord(); return; }
  current = nextDark(state, current);
  renderQuestion();
  scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' });
});

// ---------------------------------------------------------------------------
// Startkommando
// ---------------------------------------------------------------------------
function showWord() {
  el('quiz').hidden = true;
  el('word').hidden = false;
  renderScene(true);
  renderWord();
  scrollTo({ top: 0 });
  el('wordTitle').focus({ preventScroll: true });
}
function renderWord() {
  let slot = 0;
  el('slots').replaceChildren(...WORDS.map(word => {
    const group = document.createElement('div');
    group.append(...[...word].map(() => {
      const index = slot++, i = placed[index];
      const node = button(i === null ? '' : LANTERNS[i].letter, 'li-slot', () => {
        placed = placed.map((value, n) => n === index ? null : value);
        renderWord();
      });
      node.disabled = i === null;
      node.setAttribute('aria-label', i === null ? `Feld ${index + 1}, leer` : `Feld ${index + 1}: ${LANTERNS[i].letter}, zurücklegen`);
      return node;
    }));
    return group;
  }));
  el('tiles').replaceChildren(...LANTERNS.map((lantern, i) => {
    const node = button(lantern.letter, 'li-tile', () => place(i));
    node.disabled = placed.includes(i);
    return node;
  }));
}
function place(i) {
  const free = placed.indexOf(null);
  if (free < 0 || placed.includes(i)) return;
  placed = placed.map((value, n) => n === free ? i : value);
  el('wordSay').textContent = '';
  if (placed.includes(null)) { renderWord(); return; }
  if (isCommand(placed)) {
    renderWord();
    state = { ...state, started: true };
    persist();
    finish(true);
    return;
  }
  placed = keepRight(placed);
  renderWord();
  el('wordSay').textContent = placed.some(value => value !== null)
    ? 'Rudolf spitzt die Ohren: Fast! Was schon stimmt, bleibt liegen.'
    : 'Rudolf versteht nur Bahnhof. Versuch es nochmal!';
}

// ---------------------------------------------------------------------------
// Finale: erst die Sterne sichern, dann der Flug, dann der Brief
// ---------------------------------------------------------------------------
async function finish(fly) {
  const stars = starsFor(state);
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
      { sender: 'user', text: '📣 START FREI!' },
      { sender: 'santa', text: 'Ich seh die Bahn! Ich seh ALLES! Festhalten, Chef! 🦌🛷' },
      { sender: 'santa', text: 'Geschafft! Auf den letzten Drücker, aber alle Geschenke sind da. Frohe Weihnachten! 🎄❤️' },
    );
    chat.pendingHint = false;
    store.saveChat(String(DAY), chat);
  }
  el('reward').textContent = earned ? `+${stars} von ${MAX_STARS} Sternen ⭐` : 'Tag 24 ist gelöst. ✓';
  el('greeting').textContent = GREETING;
  el('greeting').hidden = !GREETING;
  el('count').textContent = `${allPoints} ★`;
  el('game').hidden = true;
  el('finale').hidden = false;
  drawFilm(el('film'));
  showAward();
  if (fly && !calm.matches) playFilm();
  else showEnding();
}

const SHOTS = [
  ['start', 'START FREI! Rudolf sieht die Lichter …', 4200],
  ['town', 'Der Sturm lässt nach. Schnell, über die Dächer!', 6000],
  ['home', 'Da vorne! Das ist doch euer Haus!', 4600],
];
let timer = 0;
function playFilm(shot = 0) {
  clearTimeout(timer);
  if (shot >= SHOTS.length) { showEnding(true); return; }
  if (shot === 0) scrollTo({ top: 0 });
  const [name, caption, length] = SHOTS[shot];
  el('ending').hidden = true;
  el('skip').hidden = false;
  el('film').dataset.shot = name;
  el('caption').textContent = caption;
  timer = setTimeout(() => playFilm(shot + 1), length);
}
function showEnding(celebrate = false) {
  clearTimeout(timer);
  el('film').dataset.shot = 'landed';
  el('caption').textContent = 'Gelandet. Auf den letzten Drücker!';
  el('skip').hidden = true;
  el('ending').hidden = false;
  el('endTitle').focus({ preventScroll: true });
  if (celebrate) party(180);
}
el('skip').addEventListener('click', () => showEnding(true));
el('again').addEventListener('click', () => playFilm());

// Siegerehrung mit den Sternen aus der Bestenliste. Ohne Netz bleibt der Kasten weg.
async function showAward() {
  let rows;
  try { rows = await loadScoreRows(); } catch { return; }
  const { list, final } = podium(rows, { name: savedPlayerName(), points: allPoints }, isTestPlayer);
  if (!list.length) return;
  el('awardTitle').textContent = final ? '🏆 Siegerehrung' : '🏆 So steht es gerade';
  el('podium').replaceChildren(...list.map((player, i) => {
    const row = document.createElement('li'), medal = document.createElement('span'), name = document.createElement('b'), stars = document.createElement('span');
    medal.textContent = ['🥇', '🥈', '🥉'][i];
    name.textContent = player.name;
    stars.textContent = `${player.points.toLocaleString('de-DE')} ★`;
    row.append(medal, name, stars);
    return row;
  }));
  el('awardNote').textContent = final ? 'Danke fürs Mitspielen!' : 'Es sind noch nicht alle gestartet. Da kann sich noch was drehen!';
  el('award').hidden = false;
}

if (isDone(state)) finish(false);
else {
  drawScene(el('scene'));
  if (allLit(state)) showWord();
  else renderQuestion();
}
