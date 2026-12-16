const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync(require('node:path').join(__dirname, '../app.js'), 'utf8');
const chatDays = source.slice(source.indexOf('const CHAT_DAYS'), source.indexOf('// ---', source.indexOf('const CHAT_DAYS')));
function state(now, solved=[], preview=false) {
  const context = vm.createContext({Intl, Date:class extends Date { constructor(){super(now)} }, opened:new Set(solved), isTestPlayer:()=>preview});
  vm.runInContext(chatDays + source.slice(source.indexOf('function releasedChatDay()'), source.indexOf('function renderChatInbox()')), context);
  return vm.runInContext('[releasedChatDay(), currentChatDay(), currentChatDay("rudolf")]', context);
}
assert.equal(String(state('2026-11-30T22:59:00Z')), '0,0,0');
assert.equal(String(state('2026-11-30T23:00:00Z')), '1,1,0');
assert.equal(String(state('2026-12-02T12:00:00Z', [1])), '2,2,0');
assert.equal(String(state('2026-12-03T12:00:00Z', [1])), '3,2,0');
assert.equal(String(state('2026-12-04T12:00:00Z', [1,2,3])), '4,3,4');
assert.equal(String(state('2026-11-30T22:59:00Z', [1,2,3,5,6,7,8], true)), '24,9,4');
assert.equal(String(state('2027-01-01T00:00:00Z', [1,2,3,5,6,7,8])), '24,9,4');
console.log('OK: Berlin midnight release, hidden future days, catch-up order, separate Santa and Rudolf conversations.');

const list = {innerHTML:"", addEventListener(){}};
const context = vm.createContext({Intl, Date, isTestPlayer:()=>true, opened:new Set([1,2,3,5,7,8]), store:{read(){return {}}},document:{getElementById(){return list},addEventListener(){}}});
vm.runInContext(chatDays + source.slice(source.indexOf('function releasedChatDay()')), context);
vm.runInContext('renderChatInbox()', context);
assert.ok(list.innerHTML.includes('contact=santa'));
assert.ok(list.innerHTML.includes('contact=rudolf'));
assert.equal((list.innerHTML.match(/unread-badge/g)||[]).length,4);
assert.equal(String(vm.runInContext('daysForChat("santa")', context)), '1,2,3,5,6,7,8,9,10,11,12,13,15,17,18,19,20,21,22,23,24');
assert.equal((list.innerHTML.match(/class="inbox-avatar"/g)||[]).length, 4);
assert.ok(list.innerHTML.includes('assets/avatars/rudolf.png'));
assert.ok(list.innerHTML.includes('tage/ProfilePic.jpeg'));
assert.ok(list.innerHTML.includes('assets/avatars/freddi.svg'));
assert.ok(list.innerHTML.includes('contact=freddi&amp;tag=13'));
assert.equal(String(vm.runInContext('[chatStorageKey(13,"santa"), chatStorageKey(13,"freddi"), chatStorageKey(12,"santa"), chatStorageKey(6,"nikolaus")]', context)), '13_santa,13,12,6');
assert.ok(list.innerHTML.includes('class="test-panel"'));
assert.ok(list.innerHTML.includes('contact=santa&amp;tag=12'), 'test mode can open placeholder days');
assert.ok(list.innerHTML.includes('contact=rudolf&amp;tag=4'));
console.log('OK: test mode lists all four contacts, unread missions and a link for every day.');

assert.equal(String(state('2026-12-05T12:00:00Z', [1,2,3])), '5,5,4');
assert.equal(String(state('2026-12-05T12:00:00Z', [1,2,3,5])), '5,5,4');
assert.equal(String(state('2026-12-05T12:00:00Z', [1,2])), '5,3,4');
context.isTestPlayer=()=>false;
assert.equal(String(vm.runInContext('daysForChat("santa")', context)), '1,2,3,5,6,7,8,9,10,11,12,13,15,17');
assert.ok(!vm.runInContext('renderTestPanel()', context));
context.isTestPlayer=()=>true;
console.log('OK: day five appends to Santa; Rudolf day four excluded from Santa history.');

assert.equal(String(state('2026-12-06T12:00:00Z', [1,2,3,5])), '6,6,4');
assert.ok(list.innerHTML.includes('contact=nikolaus'));
const quest={together:true,confirmationRead:false};
context.store.read=()=>({quest});
context.opened.add(6);
vm.runInContext('renderChatInbox()',context);
assert.ok(list.innerHTML.includes('Hey, ich habe gerade den Nikolaus getroffen!'));
assert.equal(vm.runInContext('hasUnreadDay("santa",6)',context),true);
quest.confirmationRead=true;
assert.equal(vm.runInContext('hasUnreadDay("santa",6)',context),false);
console.log('OK: Nikolaus release and Santa reunion unread notification.');

assert.equal(String(state('2026-12-07T12:00:00Z', [1,2,3,5,6])), '7,7,4');

assert.equal(String(state("2026-12-08T12:00:00Z", [1,2,3,5,6,7])), "8,8,4");
assert.equal(String(state("2026-12-09T12:00:00Z", [1,2,3,5,6,7,8])), "9,9,4");
