// Tag 23: Schaltkasten am Hallentor. Nur Regeln, keine Darstellung.
// 12 Kabel, 6 Umschalter, 2 Lampen. Zwei Kabel sind durchgebissen.
// Aufbau von oben nach unten: Strom → Schalter A, B → Schienen X, Y
// → Schalter C, D → Schienen U, V → Schalter E, F → Lampen links, rechts.
export const REWARD = 10;
export const WRONG_COST = 1;
export const BROKEN = [2, 7];
export const SWITCHES = ['A', 'B', 'C', 'D', 'E', 'F'];
// Kabel: Schalter und Stellung (0 = links, 1 = rechts), Schiene am anderen Ende.
export const CABLES = [
  { id: 1, sw: 0, pos: 0, rail: 'X' }, { id: 2, sw: 0, pos: 1, rail: 'Y' },
  { id: 3, sw: 1, pos: 0, rail: 'X' }, { id: 4, sw: 1, pos: 1, rail: 'Y' },
  { id: 5, sw: 2, pos: 0, rail: 'X' }, { id: 6, sw: 2, pos: 1, rail: 'Y' },
  { id: 7, sw: 3, pos: 0, rail: 'X' }, { id: 8, sw: 3, pos: 1, rail: 'Y' },
  { id: 9, sw: 4, pos: 0, rail: 'U' }, { id: 10, sw: 4, pos: 1, rail: 'V' },
  { id: 11, sw: 5, pos: 0, rail: 'U' }, { id: 12, sw: 5, pos: 1, rail: 'V' },
];
// Anfangsstellung: Beide Lampen sind dunkel.
export const START = [1, 0, 1, 0, 0, 1];

export const newState = () => ({ version: 1, switches: [...START], marks: {}, cut: null, fixed: [], wrong: [], seen: false });

export function normalizeState(saved) {
  const clean = newState();
  if (!saved || saved.version !== 1) return clean;
  const ids = (list, ok) => [...new Set(Array.isArray(list) ? list : [])].filter(ok);
  if (Array.isArray(saved.switches) && saved.switches.length === 6 && saved.switches.every(p => p === 0 || p === 1)) clean.switches = [...saved.switches];
  clean.fixed = ids(saved.fixed, id => BROKEN.includes(id));
  clean.wrong = ids(saved.wrong, id => CABLES.some(c => c.id === id) && !BROKEN.includes(id));
  for (const { id } of CABLES) if (['ok', 'maybe'].includes(saved.marks?.[id])) clean.marks[id] = saved.marks[id];
  // Ein durchgeschnittenes Kabel bleibt durchgeschnitten, auch nach dem Neuladen.
  if (CABLES.some(c => c.id === saved.cut) && !isKnown(clean, saved.cut)) clean.cut = saved.cut;
  clean.seen = saved.seen === true;
  return clean;
}

// Welche Lampen leuchten? [links, rechts]
export function lamps(switches, broken) {
  const carries = (sw, live) => {
    const cable = CABLES.find(c => c.sw === sw && c.pos === switches[sw]);
    return !broken.includes(cable.id) && live(cable.rail);
  };
  const feeds = rail => [0, 1].some(sw => {
    const cable = CABLES.find(c => c.sw === sw && c.pos === switches[sw]);
    return cable.rail === rail && !broken.includes(cable.id);
  });
  const middle = { U: carries(2, feeds), V: carries(3, feeds) };
  return [4, 5].map(sw => carries(sw, rail => middle[rail]));
}
export const stillBroken = state => BROKEN.filter(id => !state.fixed.includes(id));
export const lampsNow = state => lamps(state.switches, [...stillBroken(state), state.cut]);
export const isDone = state => stillBroken(state).length === 0;
export const isKnown = (state, id) => state.fixed.includes(id) || state.wrong.includes(id);

export const flip = (state, sw) => ({ ...state, switches: state.switches.map((p, i) => (i === sw ? 1 - p : p)) });

// Notiz setzen; dieselbe Notiz nochmal nimmt sie wieder weg.
export function mark(state, id, kind) {
  const marks = { ...state.marks };
  if (marks[id] === kind) delete marks[id]; else marks[id] = kind;
  return { ...state, marks };
}

// Erst durchschneiden (geht nicht zurück), dann das neue Kabel einsetzen.
export const canCut = (state, id) => !state.cut && CABLES.some(c => c.id === id) && !isKnown(state, id);
export const cut = (state, id) => (canCut(state, id) ? { ...state, cut: id } : null);
// 'fixed' (war kaputt), 'wrong' (war heil) oder null (nichts durchgeschnitten).
export function insert(state) {
  const id = state.cut;
  if (!id) return null;
  const result = BROKEN.includes(id) ? 'fixed' : 'wrong';
  return { id, result, state: { ...state, cut: null, [result]: [...state[result], id] } };
}
