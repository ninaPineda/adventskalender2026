// Tag 23: Schaltkasten. Darstellung und Bedienung, die Regeln stehen in tor-rules.js.
// Ablauf: testen → Schere nehmen → Kabel antippen → bestätigen → neues Kabel einsetzen.
import {
  CABLES, REWARD, SWITCHES, WRONG_COST, canCut, cut, flip, insert, isDone, isKnown, lampsNow, mark, normalizeState, stillBroken,
} from './tor-rules.js?v=2026-12-24';

const DAY = 23;
const CHAT_VERSION = 'freddi-tor-1';
const el = id => document.getElementById(id);

let state = normalizeState(store.read().tor);
let selected = null;     // angetipptes Kabel
let cutting = false;     // Schere in der Hand
let fresh = null;        // gerade eingesetztes Kabel (für die Bewegung)
let snipped = false;     // gerade geschnitten (für die Bewegung)
const persist = () => store.update({ tor: state });
const say = text => { el('say').textContent = text; };
const stars = () => { allPoints = store.read().points ?? allPoints; return allPoints; };
const DEFAULT_TEXT = 'Leg Schalter um und schau, welche Lampe brennt.';
const CUT_TEXT = 'Ab ist ab! Tippe jetzt auf ein neues Kabel.';

// ---------------------------------------------------------------------------
// Schaltkasten zeichnen
// ---------------------------------------------------------------------------
const COLUMN = [100, 260];          // Mitte der linken und rechten Spalte
const ROW = [40, 212, 344];         // Oberkante der drei Schalterreihen
const HEIGHT = 46;
const RAILS = { X: [100, 148], Y: [260, 148], U: [100, 278], V: [260, 278] };
const centerX = sw => COLUMN[sw % 2];
const top = sw => ROW[Math.floor(sw / 2)];

// Jedes Kabel hängt in einem Bogen zwischen Schalter und Messingschiene.
function cableShape({ sw, pos, rail }) {
  const down = sw < 2;
  const [railX, railY] = RAILS[rail];
  const a = [centerX(sw) + (pos ? 26 : -26), down ? top(sw) + HEIGHT : top(sw)];
  const b = [railX + (sw % 2 ? 24 : -24), railY];
  const straight = Math.abs(a[0] - b[0]) < 10;
  const bulge = straight ? (pos ? 16 : -16) : 0, bend = (b[1] - a[1]) * .62;
  const c = [a[0] + bulge, a[1] + bend], d = [b[0] + bulge, b[1] - bend];
  const at = t => [0, 1].map(i => (1 - t) ** 3 * a[i] + 3 * (1 - t) ** 2 * t * c[i] + 3 * (1 - t) * t * t * d[i] + t ** 3 * b[i]);
  return { d: `M${a}C${c} ${d} ${b}`, tag: at(.3), middle: at(.62), ends: [a, b] };
}

const isNew = id => isKnown(state, id);
const cableStatus = id => (isNew(id) ? 'ok' : state.marks[id] || '');
const isOn = cable => state.switches[cable.sw] === cable.pos;
function cableLabel(cable) {
  const { id } = cable;
  return `Kabel ${id}${isOn(cable) ? ', eingeschaltet' : ''}${state.cut === id ? ', durchgeschnitten' : isNew(id) ? ', neu' : { ok: ', heil', maybe: ', verdächtig' }[state.marks[id]] || ''}`;
}

function drawCable(cable) {
  const { id } = cable, { d, middle, ends } = cableShape(cable);
  const isCut = state.cut === id;
  const classes = ['t-cable', `w${(id - 1) % 4 + 1}`, isOn(cable) || isCut ? '' : 'idle', isNew(id) ? 'new' : '',
    cutting && canCut(state, id) ? 'pick' : '', selected === id ? 'chosen' : '', fresh === id ? 'fresh' : ''].join(' ');
  const line = (name, extra = '') => `<path class="${name}" d="${d}" pathLength="100" ${extra}/>`;
  // Durchgeschnitten: eine Lücke, an beiden Enden schaut Kupfer heraus.
  const gap = isCut ? 'stroke-dasharray="52 20 28"' : '';
  return `<g class="${classes}" data-cable="${id}" aria-hidden="true"><g class="w-wire">
    <g transform="translate(3 4)">${line('w-shadow', gap)}</g>
    ${isCut ? line('w-copper', 'stroke-dasharray="57 10 33"') : ''}
    ${line('w-edge', gap)}${line('w-coat', gap)}${isNew(id) ? line('w-stripe', 'stroke-dasharray="5 5"') : ''}<g transform="translate(-2 0)">${line('w-shine', gap)}</g></g>
    ${ends.map(([x, y]) => `<rect class="p-brass" x="${x - 6}" y="${y - 5}" width="12" height="10" rx="2"/>`).join('')}${line('w-hit')}
    ${isCut ? `<g transform="translate(${middle[0] + 4} ${middle[1] - 15})"><g class="${snipped ? 't-snip' : ''}"><use href="#scissorsArt" transform="translate(48 0) scale(-.75 .75)"/></g></g>` : ''}</g>`;
}

// Schildchen mit der Nummer, liegen über allen Kabeln.
function drawTag(cable) {
  const { id } = cable, { tag: [x, y] } = cableShape(cable), status = cableStatus(id);
  const sign = { ok: '✓', maybe: '?' }[status] || '', width = sign ? 36 : 24;
  return `<g class="t-cable t-tag ${status} ${selected === id ? 'chosen' : ''}" data-cable="${id}" role="button" tabindex="0" aria-pressed="${selected === id}" aria-label="${cableLabel(cable)}">
    <rect x="${x - width / 2}" y="${y - 10}" width="${width}" height="20" rx="3"/><text x="${x}" y="${y + 1}">${id}${sign ? ` ${sign}` : ''}</text></g>`;
}

const screw = (x, y, r = 4) => `<circle class="p-screw" cx="${x}" cy="${y}" r="${r}"/><path class="p-slot" d="M${x - r * .6} ${y - r * .6}l${r * 1.2} ${r * 1.2}"/>`;

function drawSwitch(sw) {
  const x = centerX(sw), y = top(sw), down = sw < 2, pos = state.switches[sw];
  const hinge = down ? y + 11 : y + HEIGHT - 11, contact = down ? y + HEIGHT - 12 : y + 12, tip = x + (pos ? 26 : -26);
  return `<g class="t-switch" data-switch="${sw}" role="button" tabindex="0" aria-label="Schalter ${SWITCHES[sw]}, steht ${pos ? 'rechts' : 'links'}">
    <rect class="p-shadow" x="${x - 45}" y="${y + 4}" width="96" height="${HEIGHT}" rx="8"/><rect class="p-frame" x="${x - 48}" y="${y}" width="96" height="${HEIGHT}" rx="8" fill="url(#bake)"/>
    <circle class="p-brass" cx="${x - 26}" cy="${contact}" r="6"/><circle class="p-brass" cx="${x + 26}" cy="${contact}" r="6"/>
    <path class="p-lever-edge" d="M${x} ${hinge}L${tip} ${contact}"/><path class="p-lever" d="M${x} ${hinge}L${tip} ${contact}"/>${screw(x, hinge, 5)}
    <circle class="p-knob" cx="${tip}" cy="${contact}" r="9"/><circle class="p-gleam" cx="${tip - 3}" cy="${contact - 3}" r="2.5"/></g>`;
}

function drawLamp(on, i) {
  const x = COLUMN[i];
  return `<g class="${on ? 'lit' : ''}" role="img" aria-label="Lampe ${i ? 'rechts' : 'links'} ${on ? 'brennt' : 'ist aus'}">
    <circle class="t-glow" cx="${x}" cy="428" r="42"/><rect class="p-brass" x="${x - 9}" y="398" width="18" height="13" rx="2"/><path class="p-slot" d="M${x - 9} 402h18M${x - 9} 406h18"/>
    <path class="t-glass" d="M${x - 8} 411q0 5-6 10a16 16 0 1 0 28 0q-6-5-6-10Z"/><path class="t-filament" d="M${x - 4} 412l-3 16 4-5 3 5 3-5 4 5-3-16"/><ellipse class="p-gleam" cx="${x - 7}" cy="426" rx="2.5" ry="5"/>
    <text class="t-lamp-text" x="${x + (i ? 36 : -36)}" y="430">${on ? 'an' : 'aus'}</text></g>`;
}

const CASE = `<defs>
    <linearGradient id="case" x2="1" y2="1"><stop class="c-light"/><stop class="c-mid" offset=".5"/><stop class="c-dark" offset="1"/></linearGradient>
    <linearGradient id="plate" x2="0" y2="1"><stop class="c-plate"/><stop class="c-plate-dark" offset="1"/></linearGradient>
    <linearGradient id="bake" x2="0" y2="1"><stop class="c-bake"/><stop class="c-bake-dark" offset="1"/></linearGradient>
    <radialGradient id="glow"><stop class="c-core"/><stop class="c-lit" offset=".45"/><stop class="c-gone" offset="1"/></radialGradient></defs>
  <rect x="3" y="3" width="354" height="460" rx="12" fill="url(#case)"/><rect class="p-case-edge" x="3" y="3" width="354" height="460" rx="12"/>
  <rect class="p-shadow" x="17" y="15" width="326" height="436" rx="6"/><rect x="20" y="19" width="323" height="432" rx="5" fill="url(#plate)"/>
  ${[[11, 11], [349, 11], [11, 455], [349, 455]].map(([x, y]) => screw(x, y)).join('')}
  ${COLUMN.map(x => `<path class="p-link" d="M${x} 28V50M${x} 250V278M${x} 384V400"/><path class="p-link-in" d="M${x} 28V50M${x} 250V278M${x} 384V400"/>`).join('')}
  <rect class="p-shadow" x="48" y="25" width="270" height="10" rx="3"/><rect class="p-brass" x="46" y="22" width="268" height="10" rx="3"/>
  <rect class="p-sign" x="140" y="15" width="80" height="24" rx="4"/><text class="p-sign-text" x="180" y="28">⚡ Strom</text>`;
const MOUSE = `<g transform="translate(150 414)"><path class="m-tail" d="M8 26q-16 2-10-10"/><ellipse class="m-fur" cx="22" cy="20" rx="17" ry="12"/><circle class="m-fur" cx="34" cy="8" r="6.5"/><circle class="m-ear" cx="34" cy="8" r="3.8"/><path class="m-fur" d="M28 12q12-4 20 9-8 8-20 5Z"/><circle class="m-eye" cx="40" cy="16" r="1.8"/><circle class="m-ear" cx="48" cy="21" r="2"/><path class="m-cheese" d="m50 30 14-9v9Z"/></g>`;

function render() {
  const focus = document.activeElement?.closest?.('#board [role="button"]');
  const back = focus && (focus.dataset.cable ? `[data-cable="${focus.dataset.cable}"][role]` : `[data-switch="${focus.dataset.switch}"]`);
  // Eingeschaltete Kabel zuletzt, damit sie beim Kreuzen oben liegen, das durchgeschnittene ganz oben.
  const rank = cable => (cable.id === state.cut ? 2 : isOn(cable) ? 1 : 0);
  const cables = [...CABLES].sort((a, b) => rank(a) - rank(b));
  el('board').innerHTML = `${CASE}${MOUSE}
    ${Object.values(RAILS).map(([x, y]) => `<rect class="p-shadow" x="${x - 40}" y="${y - 2}" width="84" height="11" rx="3"/><rect class="p-brass" x="${x - 42}" y="${y - 5}" width="84" height="11" rx="3"/>${screw(x, y + .5, 3.5)}`).join('')}
    ${SWITCHES.map((_, sw) => drawSwitch(sw)).join('')}${cables.map(drawCable).join('')}${CABLES.map(drawTag).join('')}
    ${lampsNow(state).map(drawLamp).join('')}`;
  fresh = null;
  snipped = false;
  if (back) el('board').querySelector(back)?.focus({ preventScroll: true });

  el('stars').textContent = `${stars()} ★`;
  el('stars').setAttribute('aria-label', `${stars()} Sterne`);
  const left = stillBroken(state).length, picked = selected && !cutting && canCut(state, selected);
  el('tools').hidden = !!picked;
  el('actions').hidden = !picked;
  el('markOk').setAttribute('aria-pressed', state.marks[selected] === 'ok');
  el('markMaybe').setAttribute('aria-pressed', state.marks[selected] === 'maybe');
  el('scissors').disabled = !!state.cut || !left;
  el('scissors').setAttribute('aria-pressed', cutting);
  el('scissorsText').textContent = cutting ? 'Schere weglegen' : 'Kabel abschneiden';
  el('coils').innerHTML = '<svg viewBox="0 0 64 40" aria-hidden="true"><use href="#coilArt"/></svg>'.repeat(left);
  el('sparesText').textContent = state.cut ? 'Neues Kabel einsetzen' : left ? `${left} ${left === 1 ? 'neues' : 'neue'} Kabel` : 'Alle eingebaut';
  el('spares').disabled = !left;
  el('spares').classList.toggle('wanted', !!state.cut);
}

// ---------------------------------------------------------------------------
// Testen, notieren
// ---------------------------------------------------------------------------
function press(target) {
  const part = target.closest('[data-cable],[data-switch]');
  if (!part || isDone(state)) return;
  if (state.cut) { say(CUT_TEXT); return; }
  if (part.dataset.switch) {
    state = flip(state, Number(part.dataset.switch));
    persist();
    selected = null;
    cutting = false;
    const [left, right] = lampsNow(state);
    say(left && right ? 'Beide Lampen brennen.' : left ? 'Nur die linke Lampe brennt.' : right ? 'Nur die rechte Lampe brennt.' : 'Beide Lampen sind aus.');
  } else {
    const id = Number(part.dataset.cable);
    if (isKnown(state, id)) { selected = null; say(`Kabel ${id} ist schon neu.`); }
    else if (cutting) { selected = id; askCut(); }
    else {
      selected = selected === id ? null : id;
      say(selected ? `Was ist mit Kabel ${id}?` : DEFAULT_TEXT);
    }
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
  selected = null;
  say(DEFAULT_TEXT);
  render();
}
el('markOk').addEventListener('click', () => note('ok'));
el('markMaybe').addEventListener('click', () => note('maybe'));

// ---------------------------------------------------------------------------
// Schneiden und neues Kabel einsetzen
// ---------------------------------------------------------------------------
el('scissors').addEventListener('click', () => {
  cutting = !cutting;
  selected = null;
  say(cutting ? 'Welches Kabel ist kaputt? Tippe es an.' : DEFAULT_TEXT);
  render();
});
function askCut() {
  const left = stillBroken(state).length;
  el('cutTitle').textContent = `Kabel ${selected} abschneiden?`;
  el('cutText').textContent = `Das geht nicht mehr rückgängig! Du hast noch ${left} ${left === 1 ? 'neues' : 'neue'} Kabel. War das alte heil, kostet Ersatz ${WRONG_COST} Stern.`;
  el('cutDialog').showModal();
}
el('cutThis').addEventListener('click', askCut);
el('cutNo').addEventListener('click', () => el('cutDialog').close('no'));
el('cutYes').addEventListener('click', () => {
  const next = cut(state, selected);
  if (next) {
    state = next;
    persist();
    snipped = true;
  }
  el('cutDialog').close('yes');
});
// Auch die Escape-Taste landet hier.
el('cutDialog').addEventListener('close', () => {
  selected = null;
  cutting = false;
  say(state.cut ? CUT_TEXT : DEFAULT_TEXT);
  render();
});

el('spares').addEventListener('click', () => {
  if (!state.cut) { say('Schneide zuerst ein kaputtes Kabel ab. Dann passt hier ein neues rein.'); return; }
  const outcome = insert(state), { id } = outcome;
  state = outcome.state;
  persist();
  fresh = id;
  if (outcome.result === 'fixed') {
    say(isDone(state) ? `Kabel ${id} war auch angeknabbert. Alles heil! 🎉` : `Treffer! Kabel ${id} war angeknabbert. Eins fehlt noch.`);
  } else {
    stars();
    // Wer keine Sterne mehr hat, darf trotzdem weitersuchen.
    const charged = updatePoints(-WRONG_COST);
    if (charged && savedPlayerName()) logScore();
    say(`Oje, Kabel ${id} war heil! Freddi holt Ersatz${charged ? `: −${WRONG_COST} ★` : ', das geht aufs Haus'}.`);
  }
  render();
  if (isDone(state)) setTimeout(finish, 1800);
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
  say(state.cut ? CUT_TEXT : DEFAULT_TEXT);
  if (!state.seen) el('helpDialog').showModal();
}
