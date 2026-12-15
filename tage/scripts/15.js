// Tag 15: Die Wichtel blinken im Nebel ein Wort in Morsezeichen (WERKSTATT).
// Kurz = 1 Einheit, lang = 3, Pause im Buchstaben 1, zwischen Buchstaben 3,
// nach dem Wort 10 Einheiten. Die Lampe funktioniert auch nach dem Lösen weiter.
const WORD = "WERKSTATT";
const CODES = { A: ".-", E: ".", K: "-.-", R: ".-.", S: "...", T: "-", W: ".--" };
const UNIT_MS = 260;
const SLOW_UNIT_MS = 480;

export function morseTimeline(word) {
  const steps = [];
  [...word].forEach((letter, li) => {
    [...CODES[letter]].forEach((sign, si) => {
      if (si > 0) steps.push({ on: false, units: 1 });
      steps.push({ on: true, units: sign === "." ? 1 : 3 });
    });
    steps.push({ on: false, units: li === word.length - 1 ? 10 : 3, wordEnd: li === word.length - 1 });
  });
  return steps;
}

function setupLamp() {
  const lamp = document.querySelector("[data-morse-lamp]");
  const status = document.querySelector("[data-morse-status]");
  const play = document.querySelector("[data-morse-play]");
  const slow = document.querySelector("[data-morse-slow]");
  if (!lamp || !play || lamp.dataset.ready) return;
  lamp.dataset.ready = "true";
  const steps = morseTimeline(WORD);
  let timer = null;
  let index = 0;
  let slowMode = false;

  const stop = () => {
    clearTimeout(timer);
    timer = null;
    lamp.classList.remove("on");
    play.textContent = "▶ Blinken";
    status.textContent = "Lampe aus. Drück auf „Blinken“.";
  };
  const tick = () => {
    const step = steps[index];
    lamp.classList.toggle("on", step.on);
    if (index === 0) status.textContent = "Die Wichtel blinken …";
    if (step.wordEnd) status.textContent = "Lange Pause … gleich geht es von vorne los.";
    index = (index + 1) % steps.length;
    timer = setTimeout(tick, step.units * (slowMode ? SLOW_UNIT_MS : UNIT_MS));
  };
  play.addEventListener("click", () => {
    if (timer) { stop(); return; }
    index = 0;
    play.textContent = "⏹ Stopp";
    tick();
  });
  slow?.addEventListener("click", () => {
    slowMode = !slowMode;
    slow.setAttribute("aria-pressed", String(slowMode));
    slow.textContent = slowMode ? "🐇 Normal" : "🐢 Langsamer";
  });
}

if (typeof document !== "undefined") setupLamp();

export function setupDay({ appendBubble, answerMatches, solutions, complete, celebrate }) {
  setupLamp();
  return {
    handleAnswer(text) {
      if (answerMatches(text, solutions[0])) {
        appendBubble("WERKSTATT! Na klar, auf dem Platz vor der Werkstatt, da brennt ja auch noch Licht. 🔨 Rudolf setzt zur Landung an … und wir sind da! Die Wichtel jubeln schon. Danke, ohne dich würden wir immer noch im Nebel kreisen! 🦌🛷⭐", "santa");
        celebrate();
        complete();
        return true;
      }
      const reply = /werk/i.test(text)
        ? "„Werk“ stimmt schon mal! Aber die Wichtel blinken danach noch weiter. 🌫️"
        : "Hmm, Rudolf schüttelt den Kopf. Das haben die Wichtel nicht geblinkt. Probier es ruhig langsamer (🐢) und schreib jedes Zeichen mit. 🔦";
      setTimeout(() => appendBubble(reply, "santa"), 720);
      return true;
    },
  };
}
