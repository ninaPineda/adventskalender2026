// Tag 16: Kakao-Ringleitung der Werkstatt in Korvatunturi.
// Die Zeichnung (scripts/build_kakao_iso.mjs) und die Antwortprüfung in 16.js
// lesen beide dieses Netz, damit Bild und Logik nie auseinanderlaufen.
// Koordinaten in Metern: x nach Osten, y nach Norden, z nach oben.

export const NODES = {
  K: [-5.5, 0, 0], P: [-2, 0, 0], a1: [-1, 0, 0], a2: [0, 0, 0], r0: [1, 0, 0],
  A: [1, 0, 3], v4a: [1, 1.6, 3], v4b: [1, 2.6, 3], B: [1, 4.5, 3], NW: [1, 9, 3],
  v7a: [2.6, 9, 3], v7b: [3.6, 9, 3], LEAK: [5.3, 9, 3], T: [7, 9, 3], LT: [8.6, 9, 3],
  v2a: [10.2, 9, 3], v2b: [11.0, 9, 3], rva: [12.0, 9, 3], rvb: [12.9, 9, 3], NE: [14, 9, 3],
  C: [14, 6, 3], v9a: [14, 3.6, 3], v9b: [14, 2.6, 3], SE: [14, 0, 3],
  D: [10, 0, 3], v5a: [6.2, 0, 3], v5b: [5.2, 0, 3],
  v3a: [1, 4.5, 2.1], v3b: [1, 4.5, 1.4], S: [1, 4.5, 0.6],
  v8a: [14, 6, 2.1], v8b: [14, 6, 1.4], pd: [14, 6, 1.0], PS: [14, 6, 0.6],
  v6a: [10, 0, 2.1], v6b: [10, 0, 1.4], BS: [10, 0, 0.6],
  v10a: [8.6, 9, 2.1], v10b: [8.6, 9, 1.4], q2: [8.6, 9, 1.0], LS: [8.6, 9, 0.6], q1: [8.6, 6, 1.0],
  v12a: [7, 9, 4.6], v12b: [7, 9, 5.4], H: [7, 9, 6.6],
  X1: [5.5, 4.5, 3], v11a: [6.5, 4.5, 3], v11b: [7.5, 4.5, 3], X2: [10, 4.5, 3],
  v13a: [14, 0, 2.1], v13b: [14, 0, 1.4], DR: [14, 0, 0.6],
};

// Rohre: [von, nach]. Ventile sitzen auf eigenen kurzen Rohrstücken.
export const PIPES = [
  ['K', 'P'], ['P', 'a1'], ['a2', 'r0'], ['r0', 'A'],
  ['A', 'v4a'], ['v4b', 'B'], ['B', 'NW'], ['NW', 'v7a'], ['v7b', 'LEAK'], ['LEAK', 'T'], ['T', 'LT'],
  ['LT', 'v2a'], ['v2b', 'rva'], ['rvb', 'NE'], ['NE', 'C'], ['C', 'v9a'], ['v9b', 'SE'],
  ['SE', 'D'], ['D', 'v5a'], ['v5b', 'A'],
  ['B', 'v3a'], ['v3b', 'S'], ['C', 'v8a'], ['v8b', 'pd'], ['pd', 'PS'], ['D', 'v6a'], ['v6b', 'BS'],
  ['LT', 'v10a'], ['v10b', 'q2'], ['q2', 'LS'], ['pd', 'q1'], ['q1', 'q2'], ['T', 'v12a'], ['v12b', 'H'],
  ['B', 'X1'], ['X1', 'v11a'], ['v11b', 'X2'], ['X2', 'D'],
  ['SE', 'v13a'], ['v13b', 'DR'],
];

// Absperrventile. closed: im Plan als geschlossen gezeichnet (Normalstellung zu).
export const VALVES = {
  1: ['a1', 'a2'], 2: ['v2a', 'v2b'], 3: ['v3a', 'v3b'], 4: ['v4a', 'v4b'],
  5: ['v5a', 'v5b'], 6: ['v6a', 'v6b'], 7: ['v7a', 'v7b'], 8: ['v8a', 'v8b'],
  9: ['v9a', 'v9b'], 10: ['v10a', 'v10b'], 11: ['v11a', 'v11b'], 12: ['v12a', 'v12b'],
  13: ['v13a', 'v13b'],
};
export const NORMALLY_CLOSED = [13];

// Rückschlagventil: Kakao fließt nur von rva nach rvb (Pfeilrichtung).
export const CHECK_VALVES = [['rva', 'rvb']];

export const SOURCES = ['P', 'H'];
export const CONSUMERS = { S: 'Schreinerei', PS: 'Puppenstube', BS: 'Backstube' };
export const LEAK = 'LEAK';
export const ANSWER = [7, 10, 12];

// Was passiert, wenn diese Ventile zugedreht werden?
export function simulate(closedValves) {
  const closed = new Set([...NORMALLY_CLOSED, ...closedValves].map(Number));
  const links = {};
  const link = (a, b) => (links[a] ||= []).push(b);
  for (const [a, b] of PIPES) { link(a, b); link(b, a); }
  for (const [id, [a, b]] of Object.entries(VALVES)) if (!closed.has(Number(id))) { link(a, b); link(b, a); }
  for (const [a, b] of CHECK_VALVES) link(a, b);
  const wet = new Set(SOURCES);
  const queue = [...SOURCES];
  while (queue.length) for (const next of links[queue.shift()] || []) if (!wet.has(next)) { wet.add(next); queue.push(next); }
  return {
    leaking: wet.has(LEAK),
    dry: Object.entries(CONSUMERS).filter(([node]) => !wet.has(node)).map(([, name]) => name),
  };
}
