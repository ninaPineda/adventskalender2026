// Gemeinsame Spiellogik für alle Seiten: Spielstand, Punkte, Bestenliste,
// Profil, Chat-Übersicht und Testmodus. Gespeichert wird über storage.js.

const LOG_URL = "https://script.google.com/macros/s/AKfycbx4yiiDjuIbqZ2r0DlZVQHbTEXiknKmS0AnVCiMGVSnFhZrnyVW6j_3KjPH22eyM7WRJQ/exec";

// ---------------------------------------------------------------------------
// Welche Tage in welchem Chat erscheinen
// ---------------------------------------------------------------------------
// Einen fertigen Tag hier eintragen. Spieler sehen ihn trotzdem erst ab
// seinem Datum. Tag 6 und Tag 13 stehen bei zwei Kontakten (siehe SPLIT_DAYS).
const CHAT_DAYS = {
  santa: [1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 17, 21],
  rudolf: [4, 14, 22, 24],
  nikolaus: [6],
  freddi: [13, 16, 18, 19, 20, 23],
};
// Tage mit zwei Chats: Der Weihnachtsmann hat dafür einen eigenen Text
// (tage/content/<Tag>-santa.html) und einen eigenen Verlauf (<Tag>_santa).
const SPLIT_DAYS = [6, 13];

// ---------------------------------------------------------------------------
// Testmodus
// ---------------------------------------------------------------------------
// Wer im Profil den Namen "test" speichert, kann jeden Tag sofort öffnen.
// Im Testmodus wird nichts an die Bestenliste geschickt. Der echte Spielstand
// wird beim Wechsel zu "test" beiseitegelegt (siehe storage.js).
const TEST_NAME = "test";

function isTestPlayer(name = savedPlayerName()) {
  return nameKey(name) === TEST_NAME;
}

// ---------------------------------------------------------------------------
// Spielstand im Arbeitsspeicher
// ---------------------------------------------------------------------------
const progress = store.read();
const opened = new Set(progress.opened || []);
const wrongAttempts = progress.wrongAttempts || {};
const hintCounts = progress.hintCounts || {};
let allPoints = progress.points ?? 10;
const $ = (sel) => document.querySelector(sel);
const save = () => store.update({ opened: [...opened], points: allPoints, hintCounts, wrongAttempts });

function solvedDays() {
  return [...opened].map(Number).filter((n) => n >= 1 && n <= 24).sort((a, b) => a - b);
}

function updatePoints(amount) {
  if (allPoints < (-amount)) return false;
  allPoints += amount;
  save();
  renderShell();
  return true;
}

// Fortschritt und Sterne oben in der Leiste.
function renderShell() {
  const solved = solvedDays().length;
  const progressCount = $(".progress-count");
  if (progressCount) {
    progressCount.textContent = `${solved}/24`;
    progressCount.style.setProperty("--done", `${(solved / 24) * 100}%`);
  }
  const coinCount = $(".coin-count");
  if (coinCount) coinCount.textContent = allPoints;
}

// ---------------------------------------------------------------------------
// Spielername
// ---------------------------------------------------------------------------
function normalizePlayerName(name) {
  return name.trim().replace(/\s+/g, " ");
}

function nameKey(name) {
  return normalizePlayerName(name).toLowerCase();
}

function savedPlayerName() {
  const name = store.read().name;
  return name && name !== "undefined" && name !== "null" ? name : "";
}

function getUserName() {
  let name = savedPlayerName();
  if (!name) {
    name = normalizePlayerName(prompt("Wie heißt du? (Nur einmal nötig)") || "");
    if (name) store.update({ name });
  }
  return name;
}

// ---------------------------------------------------------------------------
// Bestenliste (Google-Tabelle)
// ---------------------------------------------------------------------------
let scoreRequest;
function loadScoreRows() {
  if (scoreRequest) return scoreRequest;
  scoreRequest = new Promise((resolve, reject) => {
    const callback = `onScoreRows_${Date.now()}_${Math.round(Math.random() * 100000)}`;
    const script = document.createElement("script");
    const done = (rows) => {
      clearTimeout(timeout);
      delete window[callback];
      script.remove();
      if (Array.isArray(rows)) resolve(rows);
      else reject(new Error("Bestenliste konnte nicht geladen werden"));
    };

    window[callback] = done;
    script.src = `${LOG_URL}?callback=${callback}`;
    script.onerror = () => done();
    const timeout = setTimeout(() => done(), 6000);
    document.body.appendChild(script);
  }).finally(() => { scoreRequest = undefined; });
  return scoreRequest;
}

// Sterne je Tag für einen Spieler, berechnet aus seinen Einträgen in der Tabelle.
// Dort steht nur der Kontostand. Abzüge (Hinweise, Fehlversuche) haben keine
// Tagesnummer und zählen deshalb zum nächsten gelösten Tag. `open` sind Abzüge,
// auf die noch kein gelöster Tag folgt. Startguthaben + Tage + open = Kontostand.
const START_POINTS = 10;
function starsPerDay(rows) {
  const days = new Map();
  let balance = START_POINTS;
  let open = 0;
  const time = (row) => new Date(row.timestamp).getTime() || 0;
  for (const row of [...rows].sort((a, b) => time(a) - time(b))) {
    const points = Number(String(row.points ?? "").trim().replace(",", ".") || NaN);
    if (Number.isFinite(points)) {
      open += points - balance;
      balance = points;
    }
    const day = Number(String(row.solved ?? "").match(/\d+/)?.[0]);
    if (day >= 1 && day <= 24) {
      days.set(day, (days.get(day) || 0) + open);
      open = 0;
    }
  }
  return { days, open };
}

function logScore(day) {
  if (isTestPlayer()) return;
  const name = getUserName();
  if (!name || isTestPlayer(name)) return;
  fetch(LOG_URL, {
    method: "POST",
    mode: "no-cors",
    keepalive: true,
    body: new URLSearchParams({ name, solved: String(day ?? 0), points: String(allPoints) }),
  }).catch(() => {});
}

function logNameChange(oldName, newName) {
  if (isTestPlayer(oldName) || isTestPlayer(newName)) return;
  const days = solvedDays();
  const lastSolved = days.length ? days[days.length - 1] : 0;
  fetch(LOG_URL, {
    method: "POST",
    mode: "no-cors",
    body: new URLSearchParams({
      action: "rename",
      oldName,
      newName,
      name: newName,
      solved: `${lastSolved}`,
      points: `${allPoints}`,
    }),
  }).catch(() => {});
}

// ---------------------------------------------------------------------------
// Spielstand aus der Bestenliste wiederherstellen (z. B. neues Handy)
// ---------------------------------------------------------------------------
async function restorePlayerProgress(name) {
  if (isTestPlayer(name)) return false;
  const rows = (await loadScoreRows()).filter(row =>
    typeof row?.name === "string" && nameKey(row.name) === nameKey(name)
  ).sort((a, b) => (new Date(a.timestamp).getTime() || 0) - (new Date(b.timestamp).getTime() || 0));
  if (!rows.length) return false;

  const recovered = new Set();
  let points = 10;
  let recordedPoints;
  for (const row of rows) {
    const match = String(row.solved ?? "").trim().match(/^(?:Tag\s*)?(\d+)$/i);
    const day = Number(match?.[1]);
    const balanceText = String(row.points ?? "").trim();
    const balance = Number(balanceText.replace(",", "."));
    const hasBalance = balanceText !== "" && Number.isFinite(balance) && balance >= 0;
    // Ältere Hinweiskäufe wurden mit der Tagesnummer und fünf Sternen Abzug gespeichert.
    if (day >= 1 && day <= 24 && !(hasBalance && balance === points - 5)) recovered.add(day);
    if (hasBalance) points = recordedPoints = balance;
  }

  const hasNewDays = [...recovered].some(day => !opened.has(day));
  const hasLocalOnlyDays = solvedDays().some(day => !recovered.has(day));
  if (recordedPoints !== undefined &&
      (store.read().points == null || (hasNewDays && !hasLocalOnlyDays))) {
    allPoints = recordedPoints;
  }
  recovered.forEach(day => opened.add(day));
  store.update({ name: normalizePlayerName(rows.at(-1).name) });
  restoreNikolausQuest();
  save();
  return true;
}

let initialProgress;
function loadInitialProgress() {
  if (initialProgress) return initialProgress;
  const name = savedPlayerName();
  if (name && !isTestPlayer(name) && (store.read().opened == null || store.read().points == null)) {
    initialProgress = restorePlayerProgress(name).catch(() => {});
  } else {
    restoreNikolausQuest();
    initialProgress = Promise.resolve();
  }
  return initialProgress;
}

function restoreNikolausQuest() {
  if (!opened.has(6)) return;
  const quest = readNikolausQuest();
  if (!quest.together) {
    store.update({ quest: {...quest, together: true} });
  }
}

// ---------------------------------------------------------------------------
// Profilseite
// ---------------------------------------------------------------------------
function renderProfile() {
  if (!$("#profileName")) return;
  const savedName = savedPlayerName();
  $("#profileName").textContent = savedName || "Noch kein Name gespeichert";
  const nameInput = $("#profileNameInput");
  if (nameInput) nameInput.value = savedName;
  const solved = new Set(solvedDays());
  $("#profileDays").innerHTML = Array.from({ length: 24 }, (_, i) => {
    const day = i + 1;
    return `<span class="${solved.has(day) ? "done" : ""}">${day}</span>`;
  }).join("");
  setupNameChange();
}

function setupProgressRestore() {
  const button = $("#restoreProgressButton");
  if (!button) return;
  const input = $("#profileNameInput");
  const status = $("#nameChangeStatus");
  const saveButton = $("#saveNameButton");
  button.addEventListener("click", async () => {
    const name = normalizePlayerName(input.value);
    if (!name) {
      status.textContent = "Gib deinen bisherigen Spielernamen ein.";
      return;
    }
    if (savedPlayerName() && nameKey(savedPlayerName()) !== nameKey(name)) {
      status.textContent = "Gib den Namen ein, der in deinem Profil gespeichert ist.";
      return;
    }
    button.disabled = saveButton.disabled = true;
    status.textContent = "Lade deinen Spielstand …";
    try {
      if (await restorePlayerProgress(name)) {
        renderShell();
        renderProfile();
        status.textContent = "Dein Spielstand wurde aus der Bestenliste geladen.";
      } else {
        status.textContent = "In der Bestenliste gibt es keinen Eintrag für diesen Namen.";
      }
    } catch {
      status.textContent = "Die Bestenliste ist gerade nicht erreichbar. Versuch es erneut.";
    } finally {
      button.disabled = saveButton.disabled = false;
    }
  });
}

// Wechsel in den Testmodus und zurück zum echten Namen.
// Gibt true zurück, wenn der Wechsel hier erledigt wurde.
function switchTestMode(oldName, newName, status) {
  if (isTestPlayer(newName)) {
    store.startTest(TEST_NAME);
    location.reload();
    return true;
  }
  if (!isTestPlayer(oldName)) return false;
  const realName = store.parkedName();
  if (realName && nameKey(realName) === nameKey(newName)) {
    store.endTest();
    location.reload();
    return true;
  }
  if (realName) {
    status.textContent = `Um den Testmodus zu beenden, gib deinen echten Namen „${realName}“ ein.`;
    return true;
  }
  return false;
}

function setupNameChange() {
  const input = $("#profileNameInput");
  const saveButton = $("#saveNameButton");
  const pageStatus = $("#nameChangeStatus");
  if (!input || !saveButton || !pageStatus) return;
  if (saveButton.dataset.ready) return;
  saveButton.dataset.ready = "true";

  input.addEventListener("input", () => {
    pageStatus.textContent = "";
  });

  saveButton.addEventListener("click", async () => {
    const oldName = normalizePlayerName(savedPlayerName());
    const newName = normalizePlayerName(input.value);
    if (newName.length < 2) {
      pageStatus.textContent = "Der Name muss mindestens 2 Zeichen lang sein.";
      return;
    }
    if (oldName && nameKey(newName) === nameKey(oldName)) {
      input.value = oldName;
      pageStatus.textContent = "Name ist unverändert.";
      return;
    }
    if (switchTestMode(oldName, newName, pageStatus)) return;

    saveButton.disabled = true;
    const restoreButton = $("#restoreProgressButton");
    if (restoreButton) restoreButton.disabled = true;
    pageStatus.textContent = "Prüfe Namen...";
    let rows;
    try {
      rows = await loadScoreRows();
    } catch {
      saveButton.disabled = false;
      if (restoreButton) restoreButton.disabled = false;
      pageStatus.textContent = "Die Bestenliste ist gerade nicht erreichbar. Versuch es erneut.";
      return;
    }
    if (rows.some(row => typeof row?.name === "string" && nameKey(row.name) === nameKey(newName))) {
      saveButton.disabled = false;
      if (restoreButton) restoreButton.disabled = false;
      pageStatus.textContent = "Der Name ist leider schon vergeben.";
      return;
    }

    if (isTestPlayer(oldName)) {
      // Testmodus verlassen, ohne dass vorher ein echter Spielstand da war:
      // mit dem neuen Namen frisch anfangen.
      store.endTest(newName);
      location.reload();
      return;
    }
    store.update({ name: newName });
    $("#profileName").textContent = newName;
    input.value = newName;
    logNameChange(oldName, newName);
    pageStatus.textContent = "Name gespeichert.";
    saveButton.disabled = false;
    if (restoreButton) restoreButton.disabled = false;
  });
}

// ---------------------------------------------------------------------------
// Freigabe der Tage und Chat-Übersicht
// ---------------------------------------------------------------------------
// Ein Tag wird um Mitternacht in Berlin freigegeben. Im Testmodus sind alle offen.
function releasedChatDay() {
  if (isTestPlayer()) return 24;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Berlin", year: "numeric", month: "numeric", day: "numeric",
  }).formatToParts(new Date());
  const date = Object.fromEntries(parts.map(part => [part.type, Number(part.value)]));
  if (date.year < 2026 || (date.year === 2026 && date.month < 12)) return 0;
  return date.year > 2026 ? 24 : Math.min(24, date.day);
}
// Im Testmodus hängen die noch nicht eingetragenen Tage (Platzhalter)
// zusätzlich am Chat mit dem Weihnachtsmann, damit man sie ausprobieren kann.
function daysForChat(character = "santa") {
  const days = CHAT_DAYS[character] || CHAT_DAYS.santa;
  if (character !== "santa" || !isTestPlayer()) return days;
  const listed = new Set(Object.values(CHAT_DAYS).flat());
  const unlisted = Array.from({ length: 24 }, (_, i) => i + 1).filter(day => !listed.has(day));
  return [...days, ...unlisted];
}
function currentChatDay(character = "santa") {
  const available = daysForChat(character).filter(day => day <= releasedChatDay());
  return available.find(day => !opened.has(day)) || available[available.length - 1] || 0;
}
function readNikolausQuest() {
  return store.read().quest || {};
}
function hasUnreadDay(character, day) {
  if (day === 6 && character === "santa") {
    const quest = readNikolausQuest();
    return Boolean(quest.together && !quest.confirmationRead);
  }
  return !opened.has(day);
}
function chatStorageKey(day, character) {
  return `${day}${SPLIT_DAYS.includes(day) && character === "santa" ? "_santa" : ""}`;
}
const CONTACTS = [
  {id:"santa", name:"Weihnachtsmann 🎅", avatar:"tage/ProfilePic.jpeg",  preview:"Eine neue Weihnachtsmission wartet auf dich.", previews:{17:"Ich bin zurück. Und die Werkstatt hängt total hinterher! 🧸"}},
  {id:"nikolaus", name:"Nikolaus 🎁", avatar:"assets/avatars/nikolaus.png", preview:"Moin! Kannst du herausfinden, wo der Weihnachtsmann ist?"},
  {id:"rudolf", name:"Rudolf 🦌", avatar:"assets/avatars/rudolf.png",  preview:"Ey yo, wo ist mein Geschenkehaufen? Ich brauche deine Hilfe!", previews:{14:"Ey yo, ich sitze im Stall fest! Kannst du rechnen?", 22:"Ey yo, ich hab eine Kiste mit alten Fotos gefunden! 📸", 24:"Heute ist DER Tag! Aber ich seh nix! 🌨️"}},
  {id:"freddi", name:"Hauptwichtel Freddi 🧝", avatar:"assets/avatars/freddi.svg",  preview:"DRINGEND! Der Weihnachtsmann muss sofort nach Stockholm!", previews:{16:"NOTFALL! Die Kakaoleitung ist geplatzt! 💦", 18:"Der Bauklotz-Kasten geht in Serie! Aber irgendwas stimmt nicht … 🧱", 20:"Die Holzlieferung ist weg! 12 Kisten! 🪵", 23:"Das Hallentor geht nicht auf! Ohne Tor kein Abflug! ⚡"}},
];
// Bordkarte von Tag 13, für die Buchungsseite und den Chat.
function createTicketCard(ticket) {
  const card = document.createElement("div");
  card.className = "ticket-card";
  const add = (className, entries) => {
    const row = document.createElement("div");
    row.className = className;
    for (const [label, value] of entries) {
      const cell = document.createElement("span");
      const small = document.createElement("small");
      small.textContent = label;
      const strong = document.createElement("b");
      strong.textContent = value;
      cell.append(small, strong);
      row.appendChild(cell);
    }
    card.appendChild(row);
  };
  add("ticket-head", [["WichtelAir · Bordkarte", "Weihnachtsmann"]]);
  add("ticket-route", [["Billund", ticket.from], [`über ${ticket.via}`, "✈"], ["Stockholm", ticket.to]]);
  add("ticket-facts", [["Flug", ticket.flight], ["Datum", ticket.date], ["Abflug", ticket.dep], ["Ankunft", ticket.arr],
    ["Sitz", ticket.seat], ["Tarif", ticket.fare], ["Gepäck", ticket.bag], ["Code", ticket.code]]);
  const barcode = document.createElement("i");
  barcode.className = "ticket-barcode";
  barcode.setAttribute("aria-hidden", "true");
  card.appendChild(barcode);
  return card;
}
function renderChatInbox() {
  const list = document.getElementById("chatList");
  if (!list) return;
  const released = releasedChatDay();
  if (!released) {
    list.innerHTML = '<p class="inbox-empty">Am 1. Dezember schreibt dir der Weihnachtsmann. 🎅</p>';
    return;
  }
  list.innerHTML = renderTestPanel() + CONTACTS.filter(c => daysForChat(c.id).some(day => day <= released)).map(c => {
    const available = daysForChat(c.id).filter(day => day <= released);
    const last = available[available.length - 1];
    const unread = available.filter(day => hasUnreadDay(c.id, day)).length;
    return `<a class="chat-row" href="tage/template.html?contact=${c.id}"><img class="inbox-avatar" src="${c.avatar}" alt="" width="58" height="58"><span class="chat-row-copy"><strong>${c.name}</strong><span>${c.id === "santa" && readNikolausQuest().together && !readNikolausQuest().confirmationRead ? "Hey, ich habe gerade den Nikolaus getroffen!" : unread ? c.previews?.[currentChatDay(c.id)] || c.preview : "Alle Weihnachtsmissionen erledigt. ⭐"}</span></span><span class="chat-row-meta"><time>${last}. Dez.</time>${unread ? `<b class="unread-badge" aria-label="${unread} ungelöste Tagesmissionen">${unread}</b>` : '<span aria-label="Alles gelöst">✓✓</span>'}</span></a>`;
  }).join("");
  if (isTestPlayer()) {
    document.getElementById("resetTestButton").addEventListener("click", () => {
      store.resetTest(TEST_NAME);
      location.reload();
    });
  }
}

// Kasten oben in der Chat-Übersicht, nur im Testmodus sichtbar:
// ein Knopf je Tag und ein Knopf zum Zurücksetzen des Test-Spielstands.
function renderTestPanel() {
  if (!isTestPlayer()) return "";
  const links = CONTACTS.flatMap(c => daysForChat(c.id).map(day => ({ c, day })))
    .sort((a, b) => a.day - b.day)
    .map(({ c, day }) => `<a href="tage/template.html?contact=${c.id}&amp;tag=${day}"${opened.has(day) ? ' class="done"' : ""}>${day}${c.id === "santa" ? "" : ` ${c.name.split(" ")[0]}`}</a>`)
    .join("");
  return `<section class="test-panel" aria-label="Testmodus"><p><strong>Testmodus</strong> · Alle Tage sind offen. Nichts davon landet in der Bestenliste.</p><nav class="test-days">${links}</nav><button id="resetTestButton" class="btn secondary" type="button">Test-Spielstand zurücksetzen</button></section>`;
}

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------
document.addEventListener("DOMContentLoaded", async () => {
  await loadInitialProgress();
  renderShell();
  renderProfile();
  setupProgressRestore();
  renderChatInbox();
  const restoreLink = $("#restoreProgressLink");
  if (restoreLink) restoreLink.hidden = Boolean(savedPlayerName());
});

// Nach Zurück-Navigation oder Änderungen in einem anderen Tab frisch laden.
if (typeof window !== "undefined") {
  window.addEventListener("pageshow", event => { if (event.persisted) location.reload(); });
  window.addEventListener("storage", event => {
    if (event.key === store.key || event.key === null) location.reload();
  });
}
