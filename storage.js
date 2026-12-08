// Ein Local-Storage-Eintrag für das ganze Spiel. Fehlende Punkte/Tage bedeuten:
// Der Spielstand darf noch aus der Bestenliste wiederhergestellt werden.
const store = {
  key: "advent_state",
  read() {
    return JSON.parse(localStorage.getItem(this.key) || "{}");
  },
  update(changes) {
    // Immer frisch lesen, damit andere Chats ihre Daten behalten.
    localStorage.setItem(this.key, JSON.stringify({ ...this.read(), ...changes }));
  },
  saveChat(id, chat) {
    this.update({ chats: { ...this.read().chats, [id]: chat } });
  },

  // Testmodus: Der echte Spielstand wird beiseitegelegt und kommt zurück,
  // sobald man im Profil wieder einen echten Namen speichert.
  parkedKey: "advent_state_before_test",
  startTest(testName) {
    localStorage.setItem(this.parkedKey, JSON.stringify(this.read()));
    this.resetTest(testName);
  },
  resetTest(testName) {
    localStorage.setItem(this.key, JSON.stringify({ name: testName, points: 10, opened: [] }));
  },
  parkedName() {
    return JSON.parse(localStorage.getItem(this.parkedKey) || "{}").name || "";
  },
  // Holt den beiseitegelegten Spielstand zurück. newName ist nur nötig,
  // wenn vor dem Test noch kein Name gespeichert war.
  endTest(newName) {
    const parked = JSON.parse(localStorage.getItem(this.parkedKey) || "{}");
    const state = Object.keys(parked).length ? parked : { points: 10, opened: [] };
    if (newName) state.name = newName;
    localStorage.setItem(this.key, JSON.stringify(state));
    localStorage.removeItem(this.parkedKey);
  },
};

// Einmalige Übernahme der alten Einträge. Erst nach erfolgreichem Speichern
// entfernen; fremde Local-Storage-Einträge bleiben unberührt.
if (localStorage.getItem(store.key) === null) {
  const state = {};
  const oldKeys = [];
  const fields = {
    advent_user_name: "name", advent_points: "points", advent_opened: "opened",
    advent_hint_counts: "hintCounts", advent_wrong_attempts: "wrongAttempts",
    advent_nikolaus_search: "quest",
  };
  const readOld = key => {
    const value = localStorage.getItem(key);
    if (value === null) return undefined;
    oldKeys.push(key);
    return JSON.parse(value);
  };
  for (const [key, field] of Object.entries(fields)) {
    if (key === "advent_user_name") {
      const name = localStorage.getItem(key);
      if (name !== null) { state.name = name; oldKeys.push(key); }
    } else {
      const value = readOld(key);
      if (value !== undefined) state[field] = value;
    }
  }
  for (const day of readOld("hints_opened") || []) {
    state.hintCounts ||= {};
    state.hintCounts[day] ||= 1;
  }
  for (const id of [...Array.from({ length: 24 }, (_, i) => String(i + 1)), "6_santa"]) {
    const chat = readOld(`advent_chat_log_${id}`);
    if (chat) { state.chats ||= {}; state.chats[id] = chat; }
  }
  localStorage.setItem(store.key, JSON.stringify(state));
  oldKeys.push("advent_reset_version");
  oldKeys.forEach(key => localStorage.removeItem(key));
}
