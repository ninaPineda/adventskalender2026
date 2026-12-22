// Tag 23: Schaltkasten. Darstellung und Bedienung, die Regeln stehen in tor-rules.js.
import {
  CABLES, REWARD, SWITCHES, WRONG_COST, flip, isDone, isKnown, lampsNow, mark, normalizeState, swap,
} from './tor-rules.js?v=2026-12-23';

const DAY = 23;
const CHAT_VERSION = 'freddi-tor-1';
const el = id => document.getElementById(id);

let state = normalizeState(store.read().tor);
let selected = null;
const persist = () => store.update({ tor: state });
const say = text => { el('say').textContent = text; };
const stars = () => { allPoints = store.read().points ?? allPoints; return allPoints; };
const DEFAULT_TEXT = 'Tippe auf Schalter und Kabelnummern.';

// ---------------------------------------------------------------------------
// Schaltplan zeichnen
// ---------------------------------------------------------------------------
const COLUMN = [100, 260];          // Mitte der linken und rechten Spalte
const ROW = [28, 202, 324];         // Oberkante der drei Schalterreihen
const HEIGHT = 42;
const RAILS = { X: [100, 140], Y: [260, 140], U: [100, 262], V: [260, 262] };
const centerX = sw => COLUMN[sw % 2];
const top = sw => ROW[Math.floor(sw / 2)];

// Die oberste Reihe verteilt nach unten, die anderen beiden wählen von oben aus.
function cableLine({ sw, pos, rail }) {
  const down = sw < 2;
  const [railX, railY] = RAILS[rail];
  const atSwitch = [centerX(sw) + (pos ? 24 : -24), down ? top(sw) + HEIGHT : top(sw)];
  const atRail = [railX + (sw % 2 ? 20 : -20), railY];
  const badge = [0, 1].map(i => atSwitch[i] + (atRail[i] - atSwitch[i]) * .34);
  return { d: `M${atSwitch}L${atRail}`, badge };
}

function cableStatus(id) {
  if (state.fixed.includes(id)) return 'fixed';
  if (state.wrong.includes(id)) return 'ok';
  return state.marks[id] || '';
}
const STATUS_TEXT = { fixed: ', getauscht', ok: ', als heil notiert', maybe: ', verdächtig' };

function drawCable(cable) {
  const { d } = cableLine(cable);
  const on = state.switches[cable.sw] === cable.pos;
  return `<g class="t-cable ${on ? 'on' : ''}" data-cable="${cable.id}" aria-hidden="true">
    <path class="t-halo" d="${d}"/><path class="t-wire" d="${d}"/><path class="t-hit" d="${d}"/></g>`;
}
// Die Nummern liegen über allen Kabeln, sonst verdeckt ein kreuzendes Kabel sie.
function drawBadge(cable) {
  const { badge: [x, y] } = cableLine(cable);
  const status = cableStatus(cable.id);
  const sign = { fixed: '✓', ok: '✓', maybe: '?' }[status];
  return `<g class="t-cable ${status} ${selected === cable.id ? 'selected' : ''}" data-cable="${cable.id}" role="button" tabindex="0" aria-pressed="${selected === cable.id}" aria-label="Kabel ${cable.id}${state.switches[cable.sw] === cable.pos ? ', eingeschaltet' : ''}${STATUS_TEXT[status] || ''}">
    <circle class="t-badge" cx="${x}" cy="${y}" r="12"/><text class="t-number" x="${x}" y="${y + 1}">${cable.id}</text>
    ${sign ? `<text class="t-sign" x="${x + (cable.sw % 2 ? 19 : -19)}" y="${y}">${sign}</text>` : ''}</g>`;
}

function drawSwitch(sw) {
  const x = centerX(sw), y = top(sw), down = sw < 2, pos = state.switches[sw];
  const common = down ? y + 8 : y + HEIGHT - 8, contact = down ? y + HEIGHT - 8 : y + 8;
  return `<g class="t-switch" data-switch="${sw}" role="button" tabindex="0" aria-label="Schalter ${SWITCHES[sw]}, steht ${pos ? 'rechts' : 'links'}">
    <rect x="${x - 44}" y="${y}" width="88" height="${HEIGHT}" rx="9"/>
    <circle cx="${x - 24}" cy="${contact}" r="4"/><circle cx="${x + 24}" cy="${contact}" r="4"/><circle cx="${x}" cy="${common}" r="4"/>
    <line class="t-lever" x1="${x}" y1="${common}" x2="${x + (pos ? 24 : -24)}" y2="${contact}"/></g>`;
}

function render() {
  const focus = document.activeElement?.closest?.('[data-cable],[data-switch]');
  const back = focus && (focus.dataset.cable ? `[data-cable="${focus.dataset.cable}"][role]` : `[data-switch="${focus.dataset.switch}"]`);
  const lit = lampsNow(state);
  // Eingeschaltete Kabel zuletzt, damit sie beim Kreuzen oben liegen.
  const cables = [...CABLES].sort((a, b) => (state.switches[a.sw] === a.pos) - (state.switches[b.sw] === b.pos));
  el('board').innerHTML = `
    <path class="t-link" d="M100 14V30M260 14V30M100 ${ROW[1] + HEIGHT}V262M260 ${ROW[1] + HEIGHT}V262M100 ${ROW[2] + HEIGHT}V384M260 ${ROW[2] + HEIGHT}V384"/>
    <rect class="t-power" x="60" y="1" width="240" height="18" rx="6"/><text class="t-power-text" x="180" y="11">⚡ Strom</text>
    ${cables.map(drawCable).join('')}
    ${Object.values(RAILS).map(([x, y]) => `<line class="t-rail" x1="${x - 32}" y1="${y}" x2="${x + 32}" y2="${y}"/>`).join('')}
    ${CABLES.map(drawBadge).join('')}
    ${SWITCHES.map((_, sw) => drawSwitch(sw)).join('')}
    ${lit.map((on, i) => `<g class="t-lamp ${on ? 'lit' : ''}" role="img" aria-label="Lampe ${i ? 'rechts' : 'links'} ${on ? 'leuchtet' : 'ist aus'}"><circle class="t-glow" cx="${COLUMN[i]}" cy="400" r="24"/><circle class="t-bulb" cx="${COLUMN[i]}" cy="400" r="18"/><text x="${COLUMN[i]}" y="401">${on ? 'an' : 'aus'}</text></g>`).join('')}`;
  if (back) el('board').querySelector(back)?.focus({ preventScroll: true });

  el('stars').textContent = `${stars()} ★`;
  el('stars').setAttribute('aria-label', `${stars()} Sterne`);
  el('actions').hidden = !selected || isKnown(state, selected);
  el('markOk').setAttribute('aria-pressed', state.marks[selected] === 'ok');
  el('markMaybe').setAttribute('aria-pressed', state.marks[selected] === 'maybe');
}

// ---------------------------------------------------------------------------
// Bedienung
// ---------------------------------------------------------------------------
function press(target) {
  const part = target.closest('[data-cable],[data-switch]');
  if (!part || isDone(state)) return;
  if (part.dataset.switch) {
    state = flip(state, Number(part.dataset.switch));
    persist();
    selected = null;
    const [left, right] = lampsNow(state);
    say(left && right ? 'Beide Lampen leuchten.' : left ? 'Nur die linke Lampe leuchtet.' : right ? 'Nur die rechte Lampe leuchtet.' : 'Beide Lampen sind aus.');
  } else {
    const id = Number(part.dataset.cable);
    selected = selected === id ? null : id;
    if (!selected) say(DEFAULT_TEXT);
    else if (state.fixed.includes(id)) say(`Kabel ${id} ist neu.`);
    else if (state.wrong.includes(id)) say(`Kabel ${id} war heil.`);
    else say(`Kabel ${id}: notieren oder tauschen? War es heil, kostet das ${WRONG_COST} Stern.`);
  }
  render();
}
el('board').addEventListener('click', event => press(event.target));
el('board').addEventListener('keydown', event => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  press(event.target);
});

function note(kind) {
  if (!selected) return;
  state = mark(state, selected, kind);
  persist();
  render();
}
el('markOk').addEventListener('click', () => note('ok'));
el('markMaybe').addEventListener('click', () => note('maybe'));

el('swap').addEventListener('click', () => {
  const outcome = selected && swap(state, selected);
  if (!outcome) return;
  const id = selected;
  state = outcome.state;
  persist();
  selected = null;
  if (outcome.result === 'fixed') {
    say(isDone(state) ? `Kabel ${id} war auch durchgebissen. Alles heil! 🎉` : `Treffer! Kabel ${id} war durchgebissen und ist jetzt neu. Eins fehlt noch.`);
  } else {
    stars();
    // Wer keine Sterne mehr hat, darf trotzdem weitersuchen.
    const charged = updatePoints(-WRONG_COST);
    if (charged && savedPlayerName()) logScore();
    say(`Kabel ${id} war heil. ${charged ? `−${WRONG_COST} ★` : 'Sterne hast du keine mehr, das geht aufs Haus.'}`);
  }
  render();
  if (isDone(state)) setTimeout(finish, 1400);
});

// ---------------------------------------------------------------------------
// Beide Kabel getauscht: Das Tor geht auf
// ---------------------------------------------------------------------------
function drawSnow() {
  el('snow').innerHTML = Array.from({ length: 60 }, (_, i) => {
    const x = 60 + (i * 67) % 300, y = 20 + (i * 41) % 200, size = 2 + i % 3;
    return `<line x1="${x}" y1="${y}" x2="${x - 9}" y2="${y + 4}" stroke-width="${size}" style="animation-duration:${1.1 + (i % 5) * .25}s;animation-delay:-${(i * .37) % 2}s"/>`;
  }).join('');
}

async function finish() {
  el('game').hidden = true;
  el('done').hidden = false;
  drawSnow();
  window.scrollTo(0, 0);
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
      { sender: 'user', text: '⚡ Kabel 2 und 7 getauscht' },
      { sender: 'santa', text: 'Das Tor geht auf! 🎉 Die Mäuse kriegen ab sofort Käse statt Kabel.' },
      { sender: 'santa', text: 'Oh nein. Draußen tobt ein Schneesturm! 🌨️ Rudolf sieht nicht mal seine eigene Nase. So kann niemand starten. Noch 1 Tag … ⭐' },
    );
    chat.pendingHint = false;
    store.saveChat(String(DAY), chat);
  }
  el('stars').textContent = `${stars()} ★`;
  el('reward').textContent = earned ? `+${REWARD} Sterne ⭐` : 'Tag 23 ist gelöst. ✓';
  el('doneTitle').focus({ preventScroll: true });
}

el('help').addEventListener('click', () => el('helpDialog').showModal());
el('helpDialog').addEventListener('close', () => {
  if (!state.seen) { state = { ...state, seen: true }; persist(); }
});

if (isDone(state)) finish();
else {
  render();
  say(DEFAULT_TEXT);
  if (!state.seen) el('helpDialog').showModal();
}
