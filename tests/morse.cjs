// Tag 15: Die Lampe blinkt WERKSTATT in korrektem Morse, und die Lösung passt dazu.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const MORSE = { '.-': 'A', '-...': 'B', '-.-.': 'C', '-..': 'D', '.': 'E', '..-.': 'F', '--.': 'G', '....': 'H', '..': 'I', '.---': 'J', '-.-': 'K', '.-..': 'L', '--': 'M', '-.': 'N', '---': 'O', '.--.': 'P', '--.-': 'Q', '.-.': 'R', '...': 'S', '-': 'T', '..-': 'U', '...-': 'V', '.--': 'W', '-..-': 'X', '-.--': 'Y', '--..': 'Z' };
(async () => {
  const { morseTimeline } = await import(path.join(root, 'tage/scripts/15.js'));
  const steps = morseTimeline('WERKSTATT');
  let word = '', letter = '';
  for (const step of steps) {
    if (step.on) letter += step.units === 1 ? '.' : '-';
    else if (step.units >= 3) { word += MORSE[letter]; letter = ''; }
  }
  assert.equal(word, 'WERKSTATT');
  assert.ok(steps.at(-1).wordEnd && steps.at(-1).units > 3, 'Nach dem Wort braucht es eine lange Pause');
  // Der Spickzettel im Chat stimmt mit dem echten Morsealphabet überein.
  const html = fs.readFileSync(path.join(root, 'tage/content/15.html'), 'utf8');
  const sheet = [...html.matchAll(/<li><b>([A-Z])<\/b> ([·–]+)<\/li>/g)];
  assert.equal(sheet.length, 26);
  for (const [, l, code] of sheet) assert.equal(MORSE[code.replace(/·/g, '.').replace(/–/g, '-')], l, `Spickzettel falsch bei ${l}`);
  const solutions = JSON.parse(fs.readFileSync(path.join(root, 'solutions.json'), 'utf8'));
  assert.ok(solutions[15][0].includes('Werkstatt'));
  console.log('OK: day 15 lamp blinks WERKSTATT, cheat sheet matches Morse, solution accepted.');
})().catch(error => { console.error(error); process.exit(1); });
