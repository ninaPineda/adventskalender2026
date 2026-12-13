// Tag 14: spielt den Videoanruf mit einer kleinen nachgebauten Seite durch:
// antippen, kombinieren, Schlösser, Karte, Neuladen und Sterne.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
(async () => {
  const rules = await import('../tage/scripts/stall-rules.js');
  const source = read('tage/scripts/stall.js').replace(/^import \{[\s\S]*?\} from .*;\n/m, '');
  const ids = new Set([...read('tage/stall.html').matchAll(/ id="([^"]+)"/g)].map(m => m[1]));
  let state = { points: 20, opened: [1, 4], chats: { 14: { version: 'rudolf-stall-1', messages: [], pendingHint: true } } };

  function session() {
    const nodes = {};
    const classes = () => ({ add() {}, remove() {}, toggle() {} });
    const make = dataset => ({ dataset: dataset || {}, style: {}, classList: classes(), attributes: {}, listeners: {}, hidden: true, disabled: false,
      addEventListener(name, fn) { this.listeners[name] = fn; }, setAttribute(k, v) { this.attributes[k] = v; },
      toggleAttribute(k, on) { this.attributes[k] = on; }, focus() {}, querySelector: () => make(), querySelectorAll: () => [], clientWidth: 390, clientHeight: 800,
      showModal() { this.open = true; }, close() { this.open = false; } });
    const byId = id => {
      const dynamic = ['tryLock', 'undoRoute', 'sendRoute'];
      assert.ok(ids.has(id) || dynamic.includes(id), `Element ${id} fehlt in stall.html`);
      return nodes[id] ||= make();
    };
    // Räder und Orte der Nahaufnahme aus dem erzeugten HTML nachbauen.
    let markup = '', parsed = {};
    Object.defineProperty(byId('closeupBody'), 'innerHTML', { get: () => markup, set(html) { markup = html; parsed = {}; delete nodes.tryLock; delete nodes.sendRoute; delete nodes.undoRoute; } });
    const all = selector => parsed[selector] ||= selector === 'output' ? [...markup.matchAll(/<output[^>]*>(\d)/g)].map(m => ({ textContent: m[1] }))
      : selector === '[data-wheel]' ? [...markup.matchAll(/data-wheel="(\d)" data-by="(-?1)"/g)].map(m => make({ wheel: m[1], by: m[2] }))
      : [...markup.matchAll(/data-place="(\w+)"/g)].map(m => make({ place: m[1] }));
    byId('closeupBody').querySelectorAll = all;
    const context = { ...rules, console, Math, Date, Number, Promise, Object, setInterval() {}, addEventListener() {},
      document: { hidden: false, addEventListener() {}, getElementById: byId, querySelector: s => nodes[s] ||= make() },
      store: { read: () => structuredClone(state), update: c => Object.assign(state, structuredClone(c)), saveChat: (id, chat) => { state.chats[id] = structuredClone(chat); } },
      opened: new Set(state.opened), allPoints: state.points, wrongAttempts: {}, loadInitialProgress: async () => {}, savedPlayerName: () => '',
      logScore() { throw Error('Ohne Namen darf nichts gemeldet werden'); } };
    context.updatePoints = n => { context.allPoints += n; state.points = context.allPoints; state.opened = [...context.opened]; };
    vm.createContext(context);
    vm.runInContext(source, context);
    return {
      text: () => nodes.speech.textContent, status: () => nodes.closeupStatus.textContent, nodes, markup: () => markup,
      items: () => [...nodes.inventory.innerHTML.matchAll(/data-item="(\w+)"/g)].map(m => m[1]),
      tap: spot => nodes.scene.listeners.click({ target: { closest: () => ({ dataset: { spot } }) } }),
      item: id => nodes.inventory.listeners.click({ target: { closest: () => ({ dataset: { item: id } }) } }),
      code(code) {
        [...code].forEach((digit, i) => { for (let n = 0; all('output')[i].textContent != digit && n < 10; n++) all('[data-wheel]').find(w => w.dataset.wheel == i && w.dataset.by === '1').listeners.click(); });
        nodes.tryLock.listeners.click();
      },
      fly: place => all('[data-place]').find(p => p.dataset.place === place).listeners.click(),
      send: () => nodes.sendRoute.listeners.click(), undo: () => nodes.undoRoute.listeners.click(),
    };
  }

  let s = session();
  s.tap('heu'); assert.match(s.text(), /Stochern/);
  s.tap('tuer'); assert.match(s.text(), /Kartenkiste/);
  s.tap('gabel'); s.item('gabel'); s.tap('tuer'); assert.deepEqual(s.items(), ['gabel']);
  s.tap('heu'); assert.deepEqual(s.items(), ['lampeLeer']);
  s.tap('kalender'); assert.ok(!s.markup().includes('2 Std. 35'), 'Geheimschrift braucht die Lampe');
  s.tap('kiste'); s.code('111'); assert.ok(s.status()); s.code('724');
  assert.deepEqual(s.items(), ['lampeLeer', 'batterien', 'zettelLinks']);
  s.item('lampeLeer'); s.item('batterien'); assert.deepEqual(s.items(), ['schwarzlicht', 'zettelLinks']);
  s.tap('kalender'); assert.ok(s.markup().includes('2 Std. 35'));

  // Nach 3:10 Minuten aufgelegt: Die Uhr läuft beim nächsten Anruf dort weiter.
  state.stall.seconds = 190;
  s = session(); assert.match(s.nodes.timer.textContent, /^03:10 · 5 ⭐/); assert.match(s.text(), /wieder/); assert.deepEqual(s.items(), ['schwarzlicht', 'zettelLinks']);
  s.tap('schrank'); s.code('1215');
  s.item('zettelLinks'); s.item('zettelRechts'); assert.ok(s.items().includes('zettelGanz'));
  s.item('zettelGanz'); assert.ok(!/Wie viele|malnehmen/.test(s.markup()), 'Der Zettel erklärt sich ohne Text');
  s.tap('truhe'); s.code('126'); assert.deepEqual(s.items(), ['karte', 'schluessel']);
  s.item('schluessel'); s.tap('tuer'); assert.match(s.text(), /erst die Route/);
  s.item('karte'); s.item('karte');
  s.fly('stockholm'); assert.match(s.status(), /keine Flugroute/);
  for (const place of ['lulea', 'umea', 'stockholm']) s.fly(place);
  s.send(); assert.match(s.status(), /510 km/);
  s.undo(); s.fly('sundsvall'); s.fly('stockholm'); s.send();
  assert.match(s.text(), /Perfekt/);
  assert.equal(state.points, 20, 'Sterne gibt es erst an der Tür');
  s.item('schluessel'); s.tap('tuer');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(s.nodes.success.hidden, false);
  assert.equal(state.points, 25); assert.ok(state.opened.includes(14));
  assert.equal(state.chats[14].messages[0].text, `🗺️ ${rules.routeText()}`);
  const count = state.chats[14].messages.length;

  s = session(); await new Promise(resolve => setImmediate(resolve));
  assert.equal(s.nodes.success.hidden, false); assert.equal(state.points, 25);
  assert.equal(state.chats[14].messages.length, count, 'Neuladen darf nichts doppelt schicken');
  s.nodes.replay.listeners.click(); assert.deepEqual(state.stall.done, []); assert.equal(state.stall.seconds, 0); assert.equal(state.points, 25);
  console.log('OK: stall call from first tap to open door, reload in between, wrong tries, one reward and replay.');
})().catch(error => { console.error(error); process.exit(1); });
