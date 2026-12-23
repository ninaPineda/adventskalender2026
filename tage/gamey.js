let HINTS = {};
let SOLUTIONS = {};

function chatCharacter() {
  const contact = new URLSearchParams(location.search).get("contact");
  return ["rudolf", "nikolaus", "freddi"].includes(contact) ? contact : "santa";
}

function dayFromURL() {
  const requestedDay = Number(new URLSearchParams(location.search).get("tag"));
  if (typeof currentChatDay !== "function") return requestedDay || 1;
  const character = chatCharacter();
  // Im Testmodus darf man per Adresse (…&tag=9) jeden eingetragenen Tag öffnen.
  if (isTestPlayer() && daysForChat(character).includes(requestedDay)) {
    return requestedDay;
  }
  return currentChatDay(character);
}

function normalize(s) {
  return s
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ") // mehrfach-spaces killen
    .replace(/[.!?,]/g, ""); // bisschen tolerant
}

function launchSuccessConfetti() {
  if (typeof confetti !== "function") return;
  const style = getComputedStyle(document.documentElement);
  confetti({
    particleCount: 180,
    spread: 85,
    startVelocity: 45,
    scalar: 1.2,
    origin: { y: 0.78 },
    colors: [
      style.getPropertyValue("--accent").trim(),
      style.getPropertyValue("--holly").trim(),
      style.getPropertyValue("--evergreen").trim(),
      style.getPropertyValue("--line").trim(),
    ],
    zIndex: 9999,
  });
}


function pointsForDay(day) {
  return Math.max(10 - (Number(wrongAttempts[day]) || 0) * 2, 0);
}

function rightSolution(day, points) {
  if (!opened.has(day)) {
    opened.add(day);
    const earnedPoints = Number.isFinite(Number(points)) ? Number(points) : pointsForDay(day);
    delete wrongAttempts[day];
    updatePoints(earnedPoints);
    logScore(day);
  }
  if (typeof currentChatDay === "function") {
    if (dayFromURL() > day) location.reload();
    else {
      $("#sendLocationButton").hidden = true;
      $("#chatComposer").classList.add("text-only");
      $(".new-messages")?.remove();
    }
  }
}

// Die äußere Liste enthält die Schritte, die innere Liste akzeptierte Varianten.
function answerMatches(answer, acceptedAnswers = []) {
  const normalizeAnswer = (value) => normalize(value)
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/ß/g, "ss").replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ").trim();
  const normalized = normalizeAnswer(answer);
  return acceptedAnswers.some((accepted) => normalized === normalizeAnswer(accepted));
}

function hintsForDay(day) {
  return HINTS[String(day)] || [];
}

function hintsUsed(day) {
  return Number(hintCounts[day]) || 0;
}

// Preis der Hinweise: der erste 1 Stern, der zweite 3, der dritte 5.
const HINT_COSTS = [1, 3, 5];

function hintCost(day) {
  return HINT_COSTS[Math.min(hintsUsed(day), HINT_COSTS.length - 1)];
}

function starsText(count) {
  return count === 1 ? "1 Stern" : `${count} Sterne`;
}

function readChatLog(storageKey, version) {
  try {
    const saved = store.read().chats?.[storageKey];
    if (Array.isArray(saved?.messages) && (!version || saved.version === version)) return saved;
  } catch {}
  return { messages: [], pendingHint: false, version };
}

async function restoreChatLog(day, character, script) {
  const key = chatStorageKey(day, character);
  const chatLog = readChatLog(key, script.dataset.chatVersion);
  // The reunion must also appear and be acknowledged in archived day-six history.
  if (day === 6 && character === "santa" && readNikolausQuest().together) {
    if (!chatLog.reunionShown) {
      chatLog.messages.push({sender: "santa", text: "Hey, ich habe gerade den Nikolaus getroffen! Er nimmt mich ein Stück mit nach Norden. Super Sache – ich komme meinem Ziel immer näher. Danke dir! 🎅🚗✨"});
      chatLog.reunionShown = true;
      store.saveChat(key, chatLog);
    }
    store.update({quest: {...readNikolausQuest(), confirmationRead: true}});
  }
  if (!opened.has(day) || chatLog.messages.length || (day === 6 && character === "santa")) return chatLog;

  let answers = (SOLUTIONS[day] || []).map(variants => variants[0]);
  if (day === 1) {
    const { targetLat, targetLng } = script.dataset;
    if (targetLat && targetLng) answers = [`📍 Standort gesendet\n${Number(targetLat).toFixed(4)}, ${Number(targetLng).toFixed(4)}`];
  }
  if (day === 2) {
    try {
      const { defaultAssignmentAnswer } = await import("./scripts/2.js?v=2026-12-24");
      answers = [defaultAssignmentAnswer()];
    } catch {
      return chatLog;
    }
  }
  if (!answers.length) return chatLog;

  chatLog.messages = [
    ...answers.map(text => ({sender: "user", text})),
    {sender: "santa", text: "Dieses Rätsel ist gelöst. Die angezeigte Lösung wurde wiederhergestellt. ✓"},
  ];
  chatLog.pendingHint = false;
  chatLog.introShown = true;
  store.saveChat(key, chatLog);
  return chatLog;
}

// Aktuelle und ältere Nachrichten werden identisch aufgebaut.
function createChatBubble(message) {
  const bubble = document.createElement("div");
  bubble.className = `chat-message ${message.sender === "user" ? "user-message" : "santa-message"}`;
  if (message.kind === "image" && /^\.\.\/assets\//.test(message.src)) {
    bubble.classList.add("media-message");
    const link = document.createElement("a");
    link.href = message.src;
    link.setAttribute("aria-label", "Foto groß öffnen");
    const image = document.createElement("img");
    image.src = message.src;
    image.alt = message.alt;
    link.appendChild(image);
    bubble.appendChild(link);
  } else if (message.kind === "audio" && /^\.\.\/assets\//.test(message.src)) {
    bubble.classList.add("audio-message");
    const label = document.createElement("p");
    label.textContent = message.label;
    const audio = document.createElement("audio");
    audio.controls = true;
    audio.preload = "metadata";
    audio.src = message.src;
    audio.setAttribute("aria-label", message.label);
    bubble.appendChild(label);
    bubble.appendChild(audio);
  } else if (message.kind === "ticket") {
    bubble.classList.add("ticket-message");
    bubble.appendChild(createTicketCard(message.ticket));
  } else {
    const text = document.createElement("p");
    text.textContent = message.text;
    bubble.appendChild(text);
  }
  if (message.kind === "hostel-grid") {
    const link = document.createElement("a");
    link.href = "logic-grid-solver.html";
    link.target = "_blank";
    link.rel = "noopener";
    link.className = "assignment-open";
    link.textContent = "Logikgitter öffnen 🧩";
    bubble.appendChild(link);
  }
  return bubble;
}

function setupSantaChat(setupDay) {
  const chat = $(".santa-chat");
  const scroll = $("#daySlot");
  const composer = $("#chatComposer");
  const input = $("#chatInput");
  const locationButton = $("#sendLocationButton");
  const script = $(".santa-chat-script[data-active]") || $(".santa-chat-script");
  if (!chat || !scroll || !composer || !input || !locationButton || !script) return;
  if (chat.dataset.ready) return;
  chat.dataset.ready = "true";
  composer.hidden = false;
  const pending = script.dataset.pending === "true";
  const day = dayFromURL();
  const character = chatCharacter();
  const storageKey = chatStorageKey(day, character);
  const characterReplies = {
    santa: [
      "Ho ho ho! Ich wollte nur kurz Kekse zählen. Jetzt fehlen drei. 🍪",
      "Mein Navi sagt: Bitte wenden. Mein Bauch sagt: Bitte Waffeln. 🧇",
      "Ich schicke dir eine Portion Weihnachtsstimmung rüber! 🎄✨",
      "Mein Bart hat heute mehr Empfang als mein Handy. 🎅📱",
      "Kurze Kakaopause. Die gehört zur Reiseplanung. ☕",
      "Ich habe dem Schlitten Winterreifen bestellt. Die Rentiere fanden das komisch. 🛷",
    ],
    rudolf: [
      "Meine Nase leuchtet heute im Energiesparmodus. 🦌💡",
      "Die Elfen sagen, ich soll den Überblick behalten. Ich sehe vor allem Geschenkpapier. 🎁",
      "Ich würde dir einen Keks schicken, aber der passt nicht durchs WLAN. 🍪",
      "Immer der roten Nase nach! Außer ich habe mich verlaufen. 🧭",
      "Kleine Pause für die Hufe. Gleich wird wieder Weihnachten gerettet. 🦌",
      "Hab einen schönen Tag! Und lass dir den Kakao nicht kalt werden. ☕",
    ],
    nikolaus: [
      "Ich bin heute gut zu Fuß. Zum Glück sind die Stiefel schon eingelaufen! 👢",
      "Ein freundliches Moin passt zum Glück in jeden Stiefel. 🎁",
      "Mein Sack ist schwer, aber die Stimmung ist leicht. ✨",
      "Ich habe noch eine Mandarine übrig. Gedanklich ist sie schon bei dir! 🍊",
      "Kurze Verschnaufpause. Auch ein Nikolaus braucht mal einen Schluck Tee. ☕",
      "Bleib schön fröhlich. Das ist wärmer als die dicksten Socken! 🧦",
    ],
    freddi: [
      "Das steht nicht auf meiner Liste. Und was nicht auf der Liste steht, gibt es nicht. 📋",
      "Ich habe drei Telefone, zwei Klemmbretter und keine Zeit. 🧝",
      "Schön, schön. Kannst du das bitte in dreifacher Ausfertigung einreichen? 🗂️",
      "Kurze Pause? Die nächste ist für den 27. Dezember eingeplant. ⏱️",
      "In der Geschenkbandabteilung ist wieder jemand eingewickelt. Moment. 🎀",
      "Notiert. Abgeheftet. Vergessen. ✅",
    ],
  };
  const replies = characterReplies[character];
  locationButton.hidden = true;
  composer.classList.add("text-only");

  const chatLog = readChatLog(storageKey, script.dataset.chatVersion);
  const revealExistingImmediately = opened.has(day) || Boolean(chatLog.messages?.length);
  const chatMessageGap = 700;
  let nextSantaMessageAt = Date.now();

  const saveChat = () => {
    store.saveChat(storageKey, chatLog);
  };

  const scrollToBottom = (behavior = "smooth") => {
    scroll.scrollTo({ top: scroll.scrollHeight, behavior });
  };

  const revealChatElement = (element, immediate = revealExistingImmediately) => {
    if (!element) return;
    element.classList.remove("hidden");
    element.classList.remove("visible");
    element.classList.remove("will-animate");

    if (immediate) {
      element.classList.add("visible");
      scrollToBottom("auto");
      return;
    }

    element.hidden = true;
    element.classList.add("will-animate");
    const typing = document.createElement("div");
    typing.className = "chat-message santa-message typing-indicator";
    typing.hidden = true;
    typing.setAttribute("role", "status");
    typing.setAttribute("aria-label", "Santa schreibt …");
    for (let i = 0; i < 3; i++) {
      const dot = document.createElement("span");
      dot.setAttribute("aria-hidden", "true");
      typing.appendChild(dot);
    }
    element.before(typing);
    const wait = Math.max(0, nextSantaMessageAt - Date.now());
    const typingDuration = Math.min(4200, Math.max(1600, (element.textContent || "").length * 16));
    nextSantaMessageAt = Date.now() + wait + typingDuration + chatMessageGap;
    setTimeout(() => {
      typing.hidden = false;
      scrollToBottom();
    }, wait);
    setTimeout(() => {
      typing.remove();
      element.hidden = false;
      requestAnimationFrame(() => element.classList.add("visible"));
      scrollToBottom();
    }, wait + typingDuration);
  };

  // Leave enough time to read the last queued reply before leaving the chat.
  const completeAfterMessages = (points) => {
    setTimeout(() => rightSolution(day, points), Math.max(0, nextSantaMessageAt - Date.now()) + 1400);
  };

  const appendMessage = (message, persist, animate) => {
    const bubble = createChatBubble(message);
    scroll.appendChild(bubble);
    if (message.sender === "santa" && animate) revealChatElement(bubble, false);
    else if (animate) requestAnimationFrame(() => bubble.classList.add("visible"));
    else bubble.classList.add("visible");
    if (persist) { chatLog.messages.push(message); saveChat(); }
    scrollToBottom(animate ? "smooth" : "auto");
  };
  const appendBubble = (text, sender = "user", persist = true, animate = true) =>
    appendMessage({ sender, text }, persist, animate);
  const appendImage = (src, alt, persist = true, animate = true) => {
    if (/^\.\.\/assets\//.test(src)) appendMessage({ kind: "image", sender: "santa", src, alt }, persist, animate);
  };
  const appendTicket = ticket => appendMessage({ kind: "ticket", sender: "user", ticket }, true, true);
  const appendAudio = (src, label) => {
    if (/^\.\.\/assets\//.test(src)) appendMessage({ kind: "audio", sender: "santa", src, label }, true, true);
  };

  (script.hasAttribute?.("data-active") ? script : scroll).querySelectorAll(".santa-chat-script > .chat-message:not(.hidden), :scope > .chat-message:not(.hidden)").forEach((bubble) => {
    revealChatElement(bubble);
  });
  if (!chatLog.introShown) {
    chatLog.introShown = true;
    saveChat();
  }

  chatLog.messages.forEach(message => appendMessage(message, false, false));

  const sendHintInChat = () => {
    chatLog.pendingHint = false;
    saveChat();
    const index = hintsUsed(day);
    const hint = hintsForDay(day)[index];
    if (!hint) {
      appendBubble("Mehr Hinweise habe ich heute nicht. Mein Weisheitsvorrat ist leer. 🎅", "santa");
      return;
    }
    if (!updatePoints(-hintCost(day))) {
      appendBubble("Du hast leider nicht genug Sterne für einen Hinweis. ⭐", "santa");
      return;
    }
    hintCounts[day] = index + 1;
    save();
    logScore();
    appendMessage({
      sender: "santa",
      text: `Hinweis ${index + 1}/3: ${hint} ✨`,
      ...(day === 2 && index === 2 ? { kind: "hostel-grid" } : {}),
    }, true, true);
  };

  const solutions = SOLUTIONS[String(day)] || [];

  // Tagesmodule verwenden den gemeinsamen Chat, ohne seine Abläufe zu duplizieren.
  const dayGame = (!pending && (!opened.has(day) || day === 6) ? setupDay : null)?.({
    day,
    character,
    chatLog,
    saveChat,
    appendImage,
    appendAudio,
    appendTicket,
    readState: () => store.read(),
    readQuest: () => readNikolausQuest(),
    saveQuest: quest => store.update({ quest }),
    completeNow: points => rightSolution(day, points),
    appendBubble,
    normalize,
    solutions,
    answerMatches,
    locationButton,
    complete: completeAfterMessages,
    celebrate: launchSuccessConfetti,
  }) || {};
  if (opened.has(day)) locationButton.hidden = true;
  composer.classList.toggle("text-only", locationButton.hidden);
  const smallTalk = () => {
    setTimeout(() => appendBubble(replies[Math.floor(Math.random() * replies.length)], "santa"), 720);
  };

  composer.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    appendBubble(text, "user");
    input.value = "";
    const normalizedText = normalize(text);
    if (opened.has(day) || pending) { smallTalk(); return; }
    if (!chatLog.pendingHint && /^(hallo|hey|hi|moin|guten (morgen|tag|abend)|danke|dankeschön|wie geht.?s|wie geht es dir|erzähl.*witz|erzaehl.*witz|frohe weihnachten|tschüss|tschuess)[ !?.]*$/i.test(text.trim())) {
      smallTalk(); return;
    }
    if (chatLog.pendingHint) {
      if (["ja", "jap", "yes", "klar", "okay", "ok"].includes(normalizedText)) {
        sendHintInChat();
        return;
      }
      if (["nein", "nee", "no", "nö", "nope"].includes(normalizedText)) {
        chatLog.pendingHint = false;
        saveChat();
        setTimeout(() => appendBubble("Alles klar, dann behalte ich den Tipp erstmal. 🎁", "santa"), 720);
        return;
      }
      setTimeout(() => appendBubble(`Meinst du ja oder nein? Der Tipp kostet ${starsText(hintCost(day))}. ⭐`, "santa"), 720);
      return;
    }
    if (["hilfe", "hilf", "tipp", "hint", "hinweis"].includes(normalizedText)) {
      // Tage ohne Hinweise: data-no-hints im Tagesinhalt enthält die Antwort.
      if (script.dataset.noHints) {
        setTimeout(() => appendBubble(script.dataset.noHints, "santa"), 720);
        return;
      }
      if (hintsUsed(day) >= hintsForDay(day).length) {
        sendHintInChat();
        return;
      }
      chatLog.pendingHint = true;
      saveChat();
      setTimeout(() => {
        appendBubble(`Soll ich dir wirklich einen Hinweis schicken? Das kostet ${starsText(hintCost(day))}. Antworte mit „Ja“ oder „Nein“. ⭐`, "santa");
      }, 720);
      return;
    }
    if (dayGame.handleAnswer?.(text)) return;
    if (script.dataset.placeholder === "true" || script.dataset.answerMode === "text") {
      if (!solutions.length) {
        appendBubble("Meine Lösungsliste fehlt gerade. Lade die Seite bitte neu. 🎅", "santa");
        return;
      }
      const index = Number(chatLog.solutionIndex) || 0;
      if (index >= solutions.length) {
        smallTalk();
        return;
      }
      if (answerMatches(text, solutions[index])) {
        chatLog.solutionIndex = index + 1;
        saveChat();
        if (chatLog.solutionIndex === solutions.length) {
          appendBubble(script.dataset.successReply || "Richtig! Wieder ein Weihnachtsproblem weniger. Deine Sterne kommen sofort. 🎅⭐", "santa");
          launchSuccessConfetti();
          completeAfterMessages();
        } else {
          appendBubble("Richtig! Jetzt fehlt noch die nächste Antwort. 🎁", "santa");
        }
      } else {
        smallTalk();
      }
      return;
    }
    smallTalk();
  });
}

function setupChatGallery() {
  let links = [];
  const dialog = document.createElement("dialog");
  dialog.className = "chat-gallery";
  dialog.setAttribute("aria-label", "Bilder aus dem Chat");
  dialog.innerHTML = `
    <div class="gallery-toolbar">
      <span class="gallery-counter" aria-live="polite"></span>
      <button type="button" class="gallery-close" aria-label="Bildvorschau schließen" autofocus>×</button>
    </div>
    <div class="gallery-stage">
      <button type="button" class="gallery-prev" aria-label="Vorheriges Bild">‹</button>
      <img class="gallery-image" alt="" draggable="false">
      <button type="button" class="gallery-next" aria-label="Nächstes Bild">›</button>
    </div>
    <p class="gallery-caption"></p>`;
  document.body.appendChild(dialog);
  const image = dialog.querySelector(".gallery-image");
  const counter = dialog.querySelector(".gallery-counter");
  const caption = dialog.querySelector(".gallery-caption");
  let index = 0;
  let opener;
  const show = next => {
    index = (next + links.length) % links.length;
    const source = links[index].querySelector("img");
    image.src = links[index].href;
    image.alt = source.alt;
    caption.textContent = source.alt;
    counter.textContent = `${index + 1} / ${links.length}`;
  };
  $("#daySlot").addEventListener("click", event => {
    const link = event.target.closest(".media-message a");
    if (!link?.querySelector("img")) return;
    links = [...document.querySelectorAll("#daySlot .media-message a")].filter(item => item.querySelector("img"));
    const position = links.indexOf(link);
    if (position < 0) return;
    event.preventDefault();
    opener = link;
    show(position);
    dialog.showModal();
  });
  dialog.querySelector(".gallery-close").addEventListener("click", () => dialog.close());
  dialog.querySelector(".gallery-prev").addEventListener("click", () => show(index - 1));
  dialog.querySelector(".gallery-next").addEventListener("click", () => show(index + 1));
  dialog.addEventListener("keydown", event => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      show(index + (event.key === "ArrowLeft" ? -1 : 1));
    }
  });
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => opener?.focus({ preventScroll: true }));
  let touchStart;
  dialog.addEventListener("touchstart", event => {
    touchStart = event.touches.length === 1
      ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : null;
  }, { passive: true });
  dialog.addEventListener("touchend", event => {
    if (!touchStart || event.touches.length) return;
    const dx = event.changedTouches[0].clientX - touchStart.x;
    const dy = event.changedTouches[0].clientY - touchStart.y;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.5) show(index + (dx < 0 ? 1 : -1));
    touchStart = null;
  }, { passive: true });
  dialog.addEventListener("touchcancel", () => { touchStart = null; });
}

async function loadDayContent() {
  const slot = document.getElementById("daySlot");
  const day = dayFromURL();
  const contacts = {
    santa: {name:"Weihnachtsmann 🎅", status: day >= 6 ? "auf dem Weg nach Norden" : "zuletzt am Glühweinstand", avatar:"ProfilePic.jpeg"},
    rudolf: {name:"Rudolf 🦌", status: day >= 24 ? "steht im Schneesturm" : day >= 22 ? "wühlt in alten Fotos" : opened.has(14) ? "auf dem Weg nach Stockholm" : day >= 14 ? "steckt im Stall fest" : "in der Weihnachtswerkstatt", avatar:"../assets/avatars/rudolf.png"},
    nikolaus: {name:"Nikolaus 🎁", status:"heute ordentlich unterwegs", avatar:"../assets/avatars/nikolaus.png"},
    freddi: {name:"Hauptwichtel Freddi 🧝", status:"hat es eilig", avatar:"../assets/avatars/freddi.svg"},
  };
  const contact = contacts[chatCharacter()];
  document.querySelector(".page-title").textContent = contact.name;
  document.querySelector(".chat-contact-info b").textContent = contact.name;
  document.querySelector(".chat-contact-info small").textContent = contact.status;
  document.querySelector(".chat-avatar").src = contact.avatar;
  document.querySelector(".santa-chat").setAttribute("aria-label", `Chat mit ${contact.name}`);
  if (!day) { location.replace("../index.html"); return; }
  try {
    const dayNumbers = daysForChat(chatCharacter()).filter(number => number <= day);
    const contents = await Promise.all(dayNumbers.map(async number => {
      const response = await fetch(`./content/${number}${SPLIT_DAYS.includes(number) && chatCharacter() === "santa" ? "-santa" : ""}.html`, {cache:"no-store"});
      if (!response.ok) throw new Error("Chat fehlt");
      return response.text();
    }));
    slot.innerHTML = "";
    for (const [i, html] of contents.entries()) {
      const number = dayNumbers[i];
      const date = document.createElement("div");
      date.className = "chat-date";
      date.textContent = `${number}. Dezember`;
      slot.appendChild(date);
      if (number === day && hasUnreadDay(chatCharacter(), day)) {
        const marker = document.createElement("div");
        marker.className = "new-messages";
        marker.id = "newMessages";
        marker.textContent = "↓ Neue Nachrichten";
        slot.appendChild(marker);
      }
      const container = document.createElement("div");
      container.innerHTML = html;
      const script = container.querySelector(".santa-chat-script");
      if (number === day) script.setAttribute("data-active", "");
      else {
        container.querySelectorAll(".chat-message:not(.hidden)").forEach(b => b.classList.add("visible"));
      }
      if (number < day || opened.has(number)) {
        container.querySelectorAll("button, input").forEach(control => control.disabled = true);
      }
      const saved = await restoreChatLog(number, chatCharacter(), script);
      while (container.firstChild) slot.appendChild(container.firstChild);
      if (number < day) {
        saved.messages.forEach(message => {
          const bubble = createChatBubble(message);
          bubble.classList.add("visible");
          slot.appendChild(bubble);
        });
      }
    }
  } catch {
    slot.innerHTML = '<section class="santa-chat-script" data-active data-pending="true"><div class="chat-message santa-message visible"><p>Der Chat konnte gerade nicht geladen werden. Bitte lade die Seite neu. 🎄</p></div></section>';
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  if (!document.getElementById("daySlot")) return;
  await loadInitialProgress();
  try {
    const [hintsResponse, solutionsResponse] = await Promise.all([
      fetch("../hints.json", { cache: "no-store" }),
      fetch("../solutions.json", { cache: "no-store" }),
    ]);
    if (!hintsResponse.ok || !solutionsResponse.ok) throw new Error("Rätseldaten fehlen");
    HINTS = await hintsResponse.json();
    SOLUTIONS = await solutionsResponse.json();
  } catch {}
  await loadDayContent();
  // Nur fertige Tage mit eigenem Verhalten laden ein Modul.
  const script = document.querySelector(".santa-chat-script[data-active]");
  let setupDay;
  if (script?.hasAttribute("data-day-script") && script.dataset.pending !== "true") {
    try {
      ({ setupDay } = await import(`./scripts/${dayFromURL()}.js?v=2026-12-24`));
    } catch (error) {
      console.error("Tages-Skript konnte nicht geladen werden", error);
      script.dataset.pending = "true";
      const message = document.createElement("p");
      message.textContent = "Das Rätsel konnte gerade nicht geladen werden. Bitte lade die Seite neu. 🎄";
      script.appendChild(message);
    }
  }
  setupChatGallery();
  setupSantaChat(setupDay);
  const marker = document.getElementById("newMessages");
  marker?.scrollIntoView({block:"start"});
});
