// Tag 21: Bücherliste. Darstellung und Bedienung, die Regeln stehen in buecher-rules.js.
// Raten kostet nichts. Joker kosten Sterne: Buchstabe 1, Cover 3, Wort lösen 5.
import {
  COSTS, LETTERS, REWARD, TITLES, buyCover, buyLetter, buyWord, guess, isDone,
  isTitleOpen, isWordOpen, normalizeState,
} from './buecher-rules.js?v=2026-12-22b';

const DAY = 21;
const CHAT_VERSION = 'santa-buecher-1';
const el = id => document.getElementById(id);
const coverSrc = t => `../assets/day-21/cover-${t + 1}.png`;

let state = normalizeState(store.read().buecher);
let mode = null; // null, 'letter', 'cover' oder 'word'
const persist = () => store.update({ buecher: state });
const say = text => { el('say').textContent = text; };
const stars = () => { allPoints = store.read().points ?? allPoints; return allPoints; };

// ---------------------------------------------------------------------------
// Zeichnen
// ---------------------------------------------------------------------------
function render() {
  const list = el('list');
  list.innerHTML = '';
  TITLES.forEach((title, t) => {
    const row = document.createElement('li');
    row.className = `bk-row${isTitleOpen(state, t) ? ' open' : ''}`;
    const cover = document.createElement('button');
    cover.type = 'button';
    cover.className = 'bk-cover';
    const bought = state.covers.includes(t);
    cover.innerHTML = `${bought ? `<img src="${coverSrc(t)}" alt="">` : ''}<span class="bk-rank" aria-hidden="true">${t + 1}</span>`;
    cover.setAttribute('aria-label', bought ? `Cover von Platz ${t + 1} ansehen` : `Cover von Platz ${t + 1} kaufen`);
    cover.disabled = !(bought || mode === 'cover');
    if (mode === 'cover' && !bought) cover.classList.add('pick');
    cover.addEventListener('click', () => (bought ? showCover(t) : spend('cover', t)));
    row.append(cover);

    const words = document.createElement('div');
    words.className = 'bk-words';
    title.words.forEach((word, w) => {
      const id = `${t}-${w}`;
      const open = isWordOpen(state, id);
      const box = document.createElement('button');
      box.type = 'button';
      box.className = `bk-word${open ? ' open' : ''}`;
      box.disabled = open || mode !== 'word';
      if (mode === 'word' && !open) box.classList.add('pick');
      box.setAttribute('aria-label', open ? word : `${word.length} Buchstaben${[...word].some(l => state.letters.includes(l)) ? ', teils offen' : ''}`);
      box.innerHTML = [...word].map(l => {
        const shown = open || state.letters.includes(l);
        return `<span class="bk-tile${shown && !open ? ' bought' : ''}">${shown ? l : ''}</span>`;
      }).join('');
      box.addEventListener('click', () => spend('word', id));
      words.append(box);
    });
    row.append(words);
    list.append(row);
  });

  el('stars').textContent = `${stars()} ★`;
  el('stars').setAttribute('aria-label', `${stars()} Sterne`);
  el('misses').textContent = state.misses.length ? `Nicht auf der Liste: ${state.misses.slice(-8).join(' · ')}` : '';
  el('picker').hidden = mode !== 'letter';
  el('cancel').hidden = !mode;
  el('jokers').hidden = !!mode;
  if (mode === 'letter') renderKeys();
}

function renderKeys() {
  const keys = el('keys');
  keys.innerHTML = '';
  for (const letter of LETTERS) {
    const key = document.createElement('button');
    key.type = 'button';
    key.className = 'bk-key';
    key.textContent = letter;
    key.disabled = state.letters.includes(letter);
    key.addEventListener('click', () => spend('letter', letter));
    keys.append(key);
  }
}

function showCover(t) {
  el('coverImage').src = coverSrc(t);
  el('coverImage').alt = `Zensiertes Cover von Platz ${t + 1}`;
  el('coverDialog').showModal();
}

// ---------------------------------------------------------------------------
// Raten und Joker
// ---------------------------------------------------------------------------
const names = titles => titles.map(t => TITLES[t].name).join(' und ');

el('guessForm').addEventListener('submit', event => {
  event.preventDefault();
  const input = el('guess');
  const outcome = guess(state, input.value);
  if (outcome.result === 'empty') return;
  state = outcome.state;
  persist();
  input.value = '';
  if (outcome.result === 'miss') say('Nicht auf der Liste. Versuch ein anderes Buch!');
  else if (outcome.result === 'known') say('Das steht schon da. 😉');
  else if (outcome.titles.length) say(`Richtig: ${names(outcome.titles)}! 🎉`);
  else say(`Treffer! ${outcome.found.length === 1 ? 'Ein Wort passt' : `${outcome.found.length} Wörter passen`}. 📖`);
  after();
});

function spend(kind, target) {
  const outcome = { letter: buyLetter, cover: buyCover, word: buyWord }[kind](state, target);
  if (!outcome) return;
  if (stars() < COSTS[kind]) {
    say(`Dafür brauchst du ${COSTS[kind]} ⭐, du hast ${stars()}.`);
    mode = null;
    render();
    return;
  }
  updatePoints(-COSTS[kind]);
  if (savedPlayerName()) logScore();
  state = outcome.state;
  persist();
  mode = null;
  if (kind === 'letter') {
    say(outcome.titles.length ? `${target}! Damit ist ${names(outcome.titles)} komplett. 🎉`
      : outcome.count ? `${target} kommt ${outcome.count === 1 ? 'einmal' : `${outcome.count}-mal`} vor. −1 ⭐` : `Kein ${target} dabei. −1 ⭐`);
  } else if (kind === 'cover') {
    say(`Hier ist das Cover von Platz ${target + 1}. Den Titel hat jemand geschwärzt. −3 ⭐`);
    showCover(target);
  } else {
    say(outcome.titles.length ? `Gelöst: ${names(outcome.titles)}! −5 ⭐` : 'Ein Wort steht. −5 ⭐');
  }
  after();
}

function choose(kind, cost, prompt) {
  if (stars() < cost) { say(`Dafür brauchst du ${cost} ⭐, du hast ${stars()}.`); return; }
  mode = kind;
  say(prompt);
  render();
}
el('jLetter').addEventListener('click', () => choose('letter', COSTS.letter, 'Welchen Buchstaben kaufst du? Er wird in allen Titeln aufgedeckt.'));
el('jCover').addEventListener('click', () => {
  if (state.covers.length === TITLES.length) { say('Du hast schon alle Cover. Tippe auf ein Bild, um es groß zu sehen.'); return; }
  choose('cover', COSTS.cover, 'Tippe auf die Nummer des Buches, dessen Cover du sehen willst.');
});
el('jWord').addEventListener('click', () => choose('word', COSTS.word, 'Tippe auf das Wort, das ich dir verraten soll.'));
el('cancel').addEventListener('click', () => { mode = null; say('Kein Joker gekauft.'); render(); });

function after() {
  render();
  if (isDone(state)) setTimeout(finish, 900);
}

// ---------------------------------------------------------------------------
// Alle fünf Bücher stehen
// ---------------------------------------------------------------------------
async function finish() {
  el('game').hidden = true;
  el('done').hidden = false;
  el('stars').textContent = `${stars()} ★`;
  el('final').innerHTML = TITLES.map(t => `<li>${t.name}</li>`).join('');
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
      { sender: 'user', text: '📚 5 Bücher erraten' },
      { sender: 'santa', text: 'Harry Potter, Bibi und Tina, Die drei ???, Pinocchio und der Grüffelo. Bestellt! 📚 Die Buchhandlung liefert am 23. Das ist knapp, aber machbar.' },
      { sender: 'santa', text: 'Moment, Freddi ruft an. Er klingt gar nicht gut. 😟 Noch 3 Tage … ⭐' },
    );
    chat.pendingHint = false;
    store.saveChat(String(DAY), chat);
  }
  el('reward').textContent = earned ? `+${REWARD} Sterne ⭐` : 'Tag 21 ist gelöst. ✓';
  el('doneTitle').focus({ preventScroll: true });
}

// ---------------------------------------------------------------------------
// Anleitung mit kleiner Vorführung, beim ersten Besuch automatisch
// ---------------------------------------------------------------------------
const DEMO = [['ROTE', 'NASE'], ['BUNTE', 'MÜTZE']];
const DEMO_STEPS = [
  { typed: '', open: [], letters: [], text: 'Tippe einen Titel oder nur ein Wort daraus.' },
  { typed: 'Nase', open: [], letters: [], text: 'Tippe einen Titel oder nur ein Wort daraus.' },
  { typed: 'Nase', open: ['0-1'], letters: [], text: 'Jedes passende Wort wird aufgedeckt. Falsch raten kostet nichts.' },
  { typed: '', open: ['0-1'], letters: ['E'], text: 'Buchstabe (1 ★): erscheint in allen Wörtern, hier das E.' },
  { typed: '', open: ['0-1', '1-1'], letters: ['E'], text: 'Wort lösen (5 ★) verrät ein ganzes Wort. Cover (3 ★) zeigt das Bild mit geschwärztem Titel.' },
];
let demoTimer = null;
function demoStep(n) {
  const step = DEMO_STEPS[n];
  el('demoInput').textContent = step.typed || '\u00a0';
  el('demoRows').innerHTML = DEMO.map((words, t) => `<div class="bk-demo-row">${words.map((word, w) => {
    const open = step.open.includes(`${t}-${w}`);
    return `<span class="bk-word${open ? ' open' : ''}">${[...word].map(l => {
      const shown = open || step.letters.includes(l);
      return `<span class="bk-tile${shown && !open ? ' bought' : ''}">${shown ? l : ''}</span>`;
    }).join('')}</span>`;
  }).join('')}</div>`).join('');
  el('demoCaption').textContent = step.text;
  demoTimer = setTimeout(() => demoStep((n + 1) % DEMO_STEPS.length), n === DEMO_STEPS.length - 1 ? 3600 : 1700);
}
function showHelp() {
  clearTimeout(demoTimer);
  demoStep(0);
  el('helpDialog').showModal();
}
el('help').addEventListener('click', showHelp);
el('helpDialog').addEventListener('close', () => {
  clearTimeout(demoTimer);
  if (!state.seen) { state = { ...state, seen: true }; persist(); }
});

if (isDone(state)) finish();
else {
  render();
  say('Falsch raten kostet nichts.');
  if (!state.seen) showHelp();
}
