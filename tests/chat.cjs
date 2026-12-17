const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const solutions = JSON.parse(read('solutions.json'));
const hintsData = JSON.parse(read('hints.json'));
for (let day = 1; day <= 24; day++) {
  assert.equal(hintsData[day].length, day === 13 || day === 17 ? 0 : 3);
  if (day === 2 || (day > 18 && day !== 20)) {
    assert.deepEqual(solutions[day], [['Lösung']]);
    if (day !== 2) assert.ok(read(`tage/content/${day}.html`).includes('data-placeholder="true"'));
  }
}
assert.equal(new Set([2, ...Array.from({length:21},(_,i)=>i+4)].map(day=>read(`tage/content/${day}.html`))).size,22);
// Hinweise kosten 1, 3 und 5 Sterne: so viel ist nach 0, 1, 2 oder 3 Hinweisen ausgegeben.
const spent = [0, 1, 4, 9];
function element() {
  return {dataset:{},children:[],listeners:{},classList:{add(){},remove(){},toggle(){}},
    setAttribute(){},before(){},remove(){},addEventListener(n,f){this.listeners[n]=f},appendChild(e){this.children.push(e)},scrollTo(){},querySelectorAll(){return []}};
}
function session(day, balance=30, storage={}, intro=[], character="santa", progress={}) {
  const nodes=Object.fromEntries(['.santa-chat','#daySlot','#chatComposer','#chatInput','#sendLocationButton','.santa-chat-script'].map(key=>[key,element()]));
  nodes['#daySlot'].querySelectorAll=()=>intro;
  nodes['.santa-chat-script'].dataset.placeholder=day===2 || day>14?'true':'false';
  if(day===4 || day===5 || day===8 || day===10 || day===11) {
    const content=read(`tage/content/${day}.html`);
    for (const [attribute, key] of [['answer-mode','answerMode'], ['chat-version','chatVersion'], ['success-reply','successReply'], ['wrong-reply','wrongReply']]) {
      nodes['.santa-chat-script'].dataset[key]=content.match(new RegExp(`data-${attribute}="([^"]+)"`))[1];
    }
  }
  if(day===6) nodes['.santa-chat-script'].dataset.chatVersion=character==='santa'?'santa-nikolaus-search-1':'nikolaus-search-1';
  if(day===9) nodes['.santa-chat-script'].dataset.chatVersion=read('tage/content/9.html').match(/data-chat-version="([^"]+)"/)[1];
  const timers=[];
  const delays=[];
  const globals={console,URLSearchParams,location:{search:`?tag=${day}&contact=${character}`},document:{addEventListener(){},createElement:element,querySelector(){return null},getElementById(){return null}},
    $:key=>nodes[key],localStorage:{getItem:k=>storage[k] ?? null,setItem:(k,v)=>storage[k]=v,removeItem:k=>delete storage[k]},
    opened:progress.opened || new Set(),hints:progress.hints || new Set(),hintCounts:progress.hintCounts || {},wrongAttempts:{},save(){},logScore(){},
    readNikolausQuest(){return JSON.parse(storage.advent_state || '{}').quest || {}},
    chatStorageKey:(day, character)=>`${day}${day===6 && character==='santa'?'_santa':''}`,
    updatePoints(n){if(balance+n<0)return false;balance+=n;return true},setTimeout:(fn,delay)=>{delays.push(delay);timers.push(fn)},requestAnimationFrame:fn=>fn()};
  const ctx=vm.createContext(globals);
  vm.runInContext(read('storage.js'),ctx);
  vm.runInContext(read('tage/gamey.js'),ctx);
  ctx.hintsData=hintsData;ctx.solutionsData=solutions;
  vm.runInContext('HINTS=hintsData; SOLUTIONS=solutionsData;',ctx);
  let setupDay;
  if(day===1 || day===3 || day===6 || day===9){vm.runInContext(read(`tage/scripts/${day}.js`).replace('export function','function'),ctx);setupDay=ctx.setupDay;}
  ctx.setupSantaChat(setupDay);
  return {ctx,storage,delays,nodes,balance:()=>balance,send(text){nodes['#chatInput'].value=text;nodes['#chatComposer'].listeners.submit({preventDefault(){}});},flush(){while(timers.length)timers.shift()();},messages:()=>JSON.parse(storage.advent_state).chats[`${day}${day===6 && character==='santa'?'_santa':''}`].messages};
}
const s=session(2);
s.send('Hilfe');s.flush();s.send('Nein');s.flush();assert.equal(s.balance(),30);
assert.ok(s.messages().some(m=>m.text?.includes('Das kostet 1 Stern.')));
for(let i=1;i<=3;i++){
 s.send('Hilfe');s.flush();s.send('Ja');s.flush();
 assert.equal(s.balance(),30-spent[i]);assert.equal(s.ctx.hintCounts[2],i);
 if(i<3){s.send('Hilfe');s.flush();assert.ok(s.messages().at(-1).text.includes(`Das kostet ${[1,3,5][i]} Stern${i?'e':''}.`));s.send('Nein');s.flush();}
 assert.equal(s.messages().filter(m=>m.kind==='hostel-grid').length,i===3?1:0);
 assert.ok(s.messages().some(m=>m.text.startsWith(`Hinweis ${i}/3:`)));
}
s.send('Hilfe');s.flush();assert.equal(s.balance(),21);
s.send('Lösung');s.flush();assert.equal(s.balance(),31);assert.ok(s.ctx.opened.has(2));
s.send('Lösung');s.flush();assert.equal(s.balance(),31);
const poor=session(7,0);poor.send('Hilfe');poor.flush();poor.send('Ja');poor.flush();
assert.equal(poor.balance(),0);assert.equal(poor.ctx.hintCounts[7],undefined);
poor.send('ab-47-216');poor.flush();assert.equal(poor.balance(),0);assert.ok(!poor.ctx.opened.has(7));
const rapid=session(7);rapid.send('Hilfe');rapid.send('Ja');rapid.send('Ja');rapid.flush();assert.equal(rapid.balance(),29);
const quiz=session(3);quiz.send('Erzähl mir irgendwas Nettes');quiz.flush();assert.equal(quiz.ctx.wrongAttempts[3],undefined);quiz.send('Dover');quiz.flush();assert.equal(quiz.ctx.wrongAttempts[3],1);
for(const answer of ['Eurostar','Ärmelkanal','Dover']){quiz.send(answer);quiz.flush();}
assert.ok(quiz.ctx.opened.has(3));assert.ok(!quiz.ctx.opened.has(2));assert.equal(quiz.balance(),39);
// A restored conversation and separately persisted hint count continue at hint two.
const restored=session(2,25,s.storage);restored.ctx.hintCounts[2]=1;restored.ctx.hints.add(2);
restored.send('Hilfe');restored.flush();restored.send('Ja');restored.flush();
assert.equal(restored.ctx.hintCounts[2],2);assert.equal(restored.balance(),22);
console.log('OK: 24 hint/solution records; placeholders; ordered paid hints; cancellation; insufficient stars; repeat submissions; reload; ordered day-3 quiz and rewards.');

// Previously opened introductions replay if no conversation has started.
const intro=[element(),element()];
const animated=session(2,30,{advent_chat_log_2:JSON.stringify({introShown:true,messages:[]})},intro);
assert.ok(intro.every(b=>b.hidden));
assert.ok(animated.delays[1]>=1600);
assert.ok(animated.delays[2]>animated.delays[1]);
animated.flush();
assert.ok(intro.every(b=>b.hidden===false));
const historyIntro=[element()];
session(2,30,{advent_chat_log_2:JSON.stringify({introShown:true,messages:[{sender:'user',text:'Hallo'}]})},historyIntro);
assert.notEqual(historyIntro[0].hidden,true);
console.log('OK: typing delay, sequential intro reveal, replay and restored history.');

const geo=session(1);
assert.equal(geo.nodes['#sendLocationButton'].hidden,false);
assert.ok(geo.nodes['#sendLocationButton'].listeners.click);
const textDay=session(2);
assert.equal(textDay.nodes['#sendLocationButton'].hidden,true);
console.log('OK: day one exposes map action; day two uses text composer.');
const rudolf=session(4);
rudolf.send('Lego');rudolf.flush();
assert.ok(!rudolf.ctx.opened.has(4));
rudolf.send('C1');rudolf.flush();
assert.ok(!rudolf.ctx.opened.has(4));
rudolf.send('d1');rudolf.flush();
assert.ok(rudolf.ctx.opened.has(4));
assert.ok(!rudolf.ctx.opened.has(1));
assert.equal(rudolf.balance(),40);
assert.equal(rudolf.nodes['#sendLocationButton'].hidden,true);
assert.ok(rudolf.messages().some(m=>m.text.includes('Weihnachtskarte noch dazu')));
rudolf.send('D1');rudolf.flush();assert.equal(rudolf.balance(),40);
for (const answer of ['D 1','D-1','D1!']) {
  const variant=session(4);variant.send(answer);variant.flush();assert.ok(variant.ctx.opened.has(4));
}
const warehouseHints=session(4);
for (let i=1;i<=3;i++) {
  warehouseHints.send('Hilfe');warehouseHints.flush();warehouseHints.send('Ja');warehouseHints.flush();
  assert.ok(warehouseHints.messages().some(m=>m.text.includes(hintsData[4][i-1])));
  assert.equal(warehouseHints.balance(),30-spent[i]);
}
console.log('OK: Rudolf coordinates, wrong answers, three ordered hints, separate completion and single reward.');

const ride=session(5);
ride.send('Lösung');ride.flush();assert.ok(!ride.ctx.opened.has(5));
ride.send('Kai');ride.flush();assert.ok(!ride.ctx.opened.has(5));
ride.send('  KAI   PFLAUME!  ');ride.flush();assert.ok(ride.ctx.opened.has(5));
assert.ok(!ride.ctx.opened.has(4));assert.equal(ride.balance(),40);
ride.send('Kai Pflaume');ride.flush();assert.equal(ride.balance(),40);
const rideHints=session(5);
for(let i=0;i<3;i++) {
  rideHints.send('Hilfe');rideHints.flush();rideHints.send('Ja');rideHints.flush();
  assert.ok(rideHints.messages().some(m=>m.text.includes(hintsData[5][i])));
}
assert.equal(rideHints.balance(),30-spent[3]);
console.log('OK: day five full name, wrong answers, ordered hints, single reward and separate Rudolf progress.');

// The photo is sent only on request, and hints are shared across the two contacts.
const questStorage={};
const progress={opened:new Set(),hints:new Set(),hintCounts:{}};
const nicholas=session(6,30,questStorage,[],'nikolaus',progress);
const santa=session(6,30,questStorage,[],'santa',progress);
assert.equal(santa.messages().filter(m=>m.kind==='image').length,0);
santa.send('Hallo');santa.flush();
assert.equal(santa.messages().filter(m=>m.kind==='image').length,0);
santa.send('Hey, wo bist du gerade?');santa.flush();
assert.equal(santa.messages().filter(m=>m.kind==='image').length,1);
assert.ok(JSON.parse(questStorage.advent_state).quest.photoSent);
santa.send('Wo bist du?');santa.flush();
assert.equal(santa.messages().filter(m=>m.kind==='image').length,1);
santa.send('Köln');santa.flush();
assert.ok(!progress.opened.has(6));
assert.ok(santa.messages().some(m=>m.text?.includes('dem Nikolaus Bescheid')));
santa.send('Hilfe');santa.flush();santa.send('Ja');santa.flush();
assert.equal(progress.hintCounts[6],1);assert.equal(santa.balance(),29);
nicholas.send('Hilfe');nicholas.flush();nicholas.send('Ja');nicholas.flush();
assert.equal(progress.hintCounts[6],2);
assert.ok(nicholas.messages().some(m=>m.text?.includes(hintsData[6][1])));
nicholas.send('Berlin');nicholas.flush();assert.ok(!progress.opened.has(6));
nicholas.send('KOELN!');nicholas.flush();
assert.ok(progress.opened.has(6));assert.equal(nicholas.balance(),37);
assert.ok(!JSON.parse(questStorage.advent_state).quest.confirmationRead);
nicholas.send('Köln');nicholas.flush();assert.equal(nicholas.balance(),37);
assert.equal(nicholas.nodes['#chatComposer'].hidden,false);
const reunion=session(6,35,questStorage,[],'santa',progress);reunion.flush();
assert.ok(reunion.messages().some(m=>m.text?.includes('gerade den Nikolaus getroffen')));
assert.ok(JSON.parse(questStorage.advent_state).quest.confirmationRead);
const reunionAgain=session(6,35,questStorage,[],'santa',progress);reunionAgain.flush();
assert.equal(reunionAgain.messages().filter(m=>m.text?.includes('gerade den Nikolaus getroffen')).length,1);
assert.equal(reunionAgain.messages().filter(m=>m.kind==='image').length,1);
for (const who of ['santa','rudolf','nikolaus']) {
  const finished=session(who==='rudolf'?4:6,40,{},[],who,{opened:new Set([4,6])});
  finished.send('Irgendein Quatsch');finished.flush();
  assert.equal(finished.nodes['#chatComposer'].hidden,false);
  assert.ok(finished.messages().some(m=>m.sender==='santa'));
  assert.equal(finished.balance(),40);
  finished.send('Hilfe');finished.flush();assert.equal(finished.balance(),40);
}
console.log('OK: cross-chat photo request, shared hints, only Nikolaus accepts city, single reward, persisted photo/reunion and permanent composers.');

// Day seven no longer accepts the removed truck puzzle answer.
assert.deepEqual(solutions[7], []);
assert.ok(read('tage/content/7.html').includes('santa-call.html'));

// The third hostel hint keeps its actionable link when the chat is reopened.
const gridHistory=session(2,15,s.storage);
const gridLinks=gridHistory.nodes['#daySlot'].children.flatMap(b=>b.children).filter(e=>e.href==='logic-grid-solver.html');
assert.equal(gridLinks.length,1);
assert.equal(gridLinks[0].target,'_blank');
assert.equal(gridLinks[0].rel,'noopener');
const cannotBuyGrid=session(2,4,{},[],'santa',{hintCounts:{2:2}});
cannotBuyGrid.send('Hilfe');cannotBuyGrid.flush();cannotBuyGrid.send('Ja');cannotBuyGrid.flush();
assert.equal(cannotBuyGrid.ctx.hintCounts[2],2);
assert.equal(cannotBuyGrid.messages().filter(m=>m.kind==='hostel-grid').length,0);
console.log('OK: hostel grid appears only as third paid hint; link survives reload; insufficient stars do not unlock it.');

const crossword = session(8, 30);
crossword.send('Lösung'); crossword.flush();
assert.ok(!crossword.ctx.opened.has(8));
crossword.send('ADVENT!'); crossword.flush();
assert.ok(crossword.ctx.opened.has(8));
const crosswordBalance = crossword.balance();
crossword.send('Advent'); crossword.flush();
assert.equal(crossword.balance(), crosswordBalance);
assert.ok(fs.existsSync(path.join(root, 'assets/day-8/korvatunturi-raetsel.png')));
console.log('OK: day eight crossword answer, incorrect answer, image asset and single reward.');

const points = session(10, 30);
points.send('10'); points.flush();
assert.ok(!points.ctx.opened.has(10));
points.send('Fünf Punkte'); points.flush();
assert.ok(points.ctx.opened.has(10));
const pointsBalance = points.balance();
points.send('5'); points.flush();
assert.equal(points.balance(), pointsBalance);
for (const file of ['kba-brief.png', 'punktekatalog.png', 'blitzerfoto.png']) assert.ok(fs.existsSync(path.join(root, 'assets/day-10', file)));
console.log('OK: day ten points answer, wrong total, image assets and single reward.');

// Tag 13 hat keine Hinweise: „Hilfe“ kostet nichts und bietet auch nichts an.
for (const [who, file] of [['freddi', '13.html'], ['santa', '13-santa.html']]) {
  const reply = read(`tage/content/${file}`).match(/data-no-hints="([^"]+)"/)[1];
  const strict = session(13, 30, {}, [], who);
  strict.nodes['.santa-chat-script'].dataset.noHints = reply;
  strict.send('Hilfe'); strict.flush();
  strict.send('Ja'); strict.flush();
  assert.equal(strict.messages()[1].text, reply);
  assert.equal(strict.balance(), 30);
  assert.equal(strict.ctx.hintCounts[13], undefined);
}
console.log('OK: day thirteen refuses hints in both chats without charging stars.');

const misprint = session(11, 30);
misprint.send('11'); misprint.flush();
assert.ok(!misprint.ctx.opened.has(11));
misprint.send('Schritt 10'); misprint.flush();
assert.ok(misprint.ctx.opened.has(11));
const misprintBalance = misprint.balance();
misprint.send('10'); misprint.flush();
assert.equal(misprint.balance(), misprintBalance);
for (const file of ['packung.png', 'anleitung-1.png', 'anleitung-2.png']) assert.ok(fs.existsSync(path.join(root, 'assets/day-11', file)));
console.log('OK: day eleven misprinted step, wrong step, image assets and single reward.');

const songQuiz = session(9);
const recordings = game => game.messages().filter(message => message.kind === 'audio');
assert.equal(recordings(songQuiz).length, 1);
songQuiz.send('A'); songQuiz.flush();
assert.ok(songQuiz.messages().some(message => message.text?.includes('Hör noch mal rein')));
assert.equal(recordings(songQuiz).length, 1);
songQuiz.send('In der Weihnachtsbaeckerei'); songQuiz.flush();
assert.equal(recordings(songQuiz).length, 2);
const songQuizRestored = session(9, 30, songQuiz.storage);
const replayed = songQuizRestored.nodes['#daySlot'].children.flatMap(bubble => bubble.children)
  .filter(control => control.controls);
assert.equal(replayed.length, 2);
assert.equal(replayed[1].src, recordings(songQuiz)[1].src);
songQuizRestored.send('All I Want for Christmas'); songQuizRestored.flush();
const clips = recordings(songQuizRestored);
assert.equal(clips.length, 3);
for (const [index, clip] of clips.entries()) {
  assert.equal(clip.label, `Sprachnachricht ${index + 1} von 3`);
  assert.ok(fs.existsSync(path.resolve(root, 'tage', clip.src)));
}
assert.ok(!songQuizRestored.ctx.opened.has(9));
songQuizRestored.send('Rocking Around the Christmas Tree'); songQuizRestored.flush();
assert.ok(songQuizRestored.ctx.opened.has(9));
songQuizRestored.send('Rocking Around the Christmas Tree'); songQuizRestored.flush();
assert.equal(songQuizRestored.balance(), 40);
console.log('OK: day nine voice messages play in order, restore with controls, and award stars once.');

const preview = session(9);
preview.ctx.currentChatDay = () => 1;
preview.ctx.daysForChat = () => [1, 9];
preview.ctx.isTestPlayer = () => false;
assert.equal(preview.ctx.dayFromURL(), 1);
preview.ctx.isTestPlayer = () => true;
assert.equal(preview.ctx.dayFromURL(), 9);
preview.ctx.location.search = '?tag=10';
assert.equal(preview.ctx.dayFromURL(), 1);
console.log('OK: test mode can jump to a configured day; production follows the calendar.');
