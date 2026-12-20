// Testmodus: Name "test" öffnet alle Tage, meldet nichts an die Bestenliste
// und legt den echten Spielstand beiseite, bis der echte Name zurückkommt.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

function page(storage) {
  const posts = [];
  const nodes = {};
  const element = () => ({ style: { setProperty() {} }, dataset: {}, disabled: false, textContent: '', value: '', listeners: {},
    addEventListener(name, fn) { this.listeners[name] = fn; } });
  const context = vm.createContext({
    URLSearchParams, Intl, setTimeout, clearTimeout,
    Date: class extends Date { constructor(...a) { super(...(a.length ? a : ['2026-12-08T12:00:00Z'])); } },
    window: { addEventListener() {} },
    location: { reloads: 0, reload() { this.reloads++; } },
    localStorage: { getItem: k => storage[k] ?? null, setItem: (k, v) => { storage[k] = String(v); }, removeItem: k => { delete storage[k]; } },
    document: { addEventListener() {}, querySelector: s => nodes[s] ||= element(), querySelectorAll: () => [], getElementById: s => nodes['#' + s] ||= element() },
    fetch: async (url, options) => { posts.push(options.body); },
  });
  vm.runInContext(read('storage.js'), context);
  vm.runInContext(read('app.js'), context);
  return { run: code => vm.runInContext(code, context), posts, nodes, context,
    state: () => JSON.parse(storage.advent_state) };
}

const storage = { advent_state: JSON.stringify({ name: 'Nina', points: 55, opened: [1, 2, 3], chats: { 1: { messages: [] } } }) };
let p = page(storage);
assert.equal(p.run('isTestPlayer()'), false);
assert.equal(p.run('releasedChatDay()'), 8);
assert.equal(String(p.run('daysForChat("santa")')), '1,2,3,5,6,7,8,9,10,11,12,13,15,17,21');

// Wechsel zu "Test" (Groß-/Kleinschreibung egal) im Profil.
assert.equal(p.run('switchTestMode("Nina", "Test", {})'), true);
assert.equal(p.context.location.reloads, 1);
assert.deepEqual(p.state(), { name: 'test', points: 10, opened: [] });

p = page(storage);
assert.equal(p.run('isTestPlayer()'), true);
assert.equal(p.run('releasedChatDay()'), 24);
assert.ok(p.run('daysForChat("santa")').includes(12));
p.run('opened.add(9); updatePoints(10); logScore(9); logScore()');
assert.equal(p.posts.length, 0, 'test mode must never reach the leaderboard');
p.run('renderChatInbox()');
assert.ok(p.nodes['#chatList'].innerHTML.includes('Testmodus'));
p.nodes['#resetTestButton'].listeners.click();
assert.deepEqual(p.state(), { name: 'test', points: 10, opened: [] });

// Ein anderer Name beendet den Test nicht, solange ein echter Spielstand wartet.
const status = {};
assert.equal(p.run('switchTestMode')('test', 'Jemand', status), true);
assert.match(status.textContent, /Nina/);
assert.equal(p.run('switchTestMode')('test', 'nina', status), true);
assert.equal(p.state().name, 'Nina');
assert.equal(p.state().points, 55);
assert.deepEqual(p.state().opened, [1, 2, 3]);
assert.equal(storage.advent_state_before_test, undefined);

// Ohne vorherigen Namen: nach dem Test frisch mit neuem Namen anfangen.
const fresh = {};
p = page(fresh);
p.run('switchTestMode("", "test", {})');
p = page(fresh);
assert.equal(p.run('switchTestMode("test", "Lena", {})'), false, 'new names still go through the leaderboard check');
p.run('store.endTest("Lena")');
assert.deepEqual(p.state(), { points: 10, opened: [], name: 'Lena' });
console.log('OK: test name opens every day, never posts scores, resets, and restores the real profile.');
