// Tag 24: Alles Gezeichnete. Startbahn mit Laternen und der Flug am Schluss.
// Farben kommen über Klassen aus lichter.css und tokens.css.
import { LANTERNS } from './lichter-rules.js?v=2026-12-24';

const range = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');
const DEFS = id => `<defs>
  <linearGradient id="${id}sky" x1="0" y1="0" x2="0" y2="1"><stop class="g-sky-top" offset="0"/><stop class="g-sky-low" offset="1"/></linearGradient>
  <linearGradient id="${id}snow" x1="0" y1="0" x2="0" y2="1"><stop class="g-snow-far" offset="0"/><stop class="g-snow-near" offset="1"/></linearGradient>
  <linearGradient id="${id}wood" x1="0" y1="0" x2="0" y2="1"><stop class="g-red" offset="0"/><stop class="g-red-dark" offset="1"/></linearGradient>
  <radialGradient id="${id}glow"><stop class="g-glow-core" offset="0"/><stop class="g-glow" offset=".35"/><stop class="g-glow-end" offset="1"/></radialGradient>
</defs>`;

// ---------------------------------------------------------------------------
// Startbahn: vorne groß, hinten klein, links fünf und rechts vier Laternen
// ---------------------------------------------------------------------------
const ROWS = [[284, .98, 134], [231, .76, 103], [193, .6, 80], [165, .48, 63], [144, .39, 50]];
const SPOTS = [[0, -1], [0, 1], [1, -1], [1, 1], [2, -1], [2, 1], [3, -1], [3, 1], [4, -1]]
  .map(([row, side]) => ({ x: 180 + side * ROWS[row][2], y: ROWS[row][0], scale: ROWS[row][1], side }));

// Figuren stehen mit den Füßen auf (0,0) und halten die Laterne zur Bahn hin.
const lantern = letter => `<g class="f-lantern" transform="translate(27 -34)">
  <path class="f-wire" d="M-5-10q5-9 10 0"/><path class="f-metal" d="M-7-10h14l-2-4H-5ZM-8 11H8v4H-8Z"/>
  <rect class="f-glass" x="-6.5" y="-10" width="13" height="21" rx="2"/><path class="f-flame" d="M0-6q6 7 3 11-3 4-6 0-3-4 3-11Z"/>
  <path class="f-bars" d="M-6.5-10v21M6.5-10v21"/>${letter ? `<text class="f-letter" y="1">${letter}</text>` : ''}</g>`;
function person(who) {
  if (who === 'Maus') return `<ellipse class="f-shade" cx="2" cy="0" rx="18" ry="4"/><path class="m-tail" d="M-10-5q-16 2-15-12"/>
    <path class="m-fur" d="M-12 0q-3-24 9-27 13 2 13 27Z"/><circle class="m-fur" cx="-10" cy="-37" r="7"/><circle class="m-ear" cx="-10" cy="-37" r="4"/><circle class="m-fur" cx="8" cy="-37" r="7"/><circle class="m-ear" cx="8" cy="-37" r="4"/>
    <ellipse class="m-fur" cx="-1" cy="-30" rx="11" ry="9"/><circle class="f-eye" cx="-5" cy="-32" r="1.6"/><circle class="f-eye" cx="4" cy="-32" r="1.6"/><circle class="m-ear" cx="0" cy="-27" r="2"/><path class="m-arm" d="M6-18 27-46"/>`;
  const beard = ['Nikolaus', 'Weihnachtsmann'].includes(who);
  const hat = who === 'Nikolaus'
    ? '<path class="f-hat" d="M-11-65Q-12-82 0-94 12-82 11-65Z"/><path class="f-gold" d="M-1.5-88h3v20h-3ZM-7-80H7v3H-7Z"/>'
    : '<path class="f-hat" d="M-12-65Q-10-86 4-90q10 2 13 14-7-5-9-2l4 13Z"/><circle class="f-fur" cx="17" cy="-75" r="3.6"/>';
  return `<ellipse class="f-shade" cx="2" cy="0" rx="22" ry="5"/><path class="f-boot" d="M-11-10h9V0h-12q-1-6 3-10ZM2-10h9q4 4 3 10H2Z"/>
    <path class="f-coat" d="M-9-50Q0-54 9-50 17-30 17-8 0-3-17-8-17-30-9-50Z"/><path class="f-fold" d="M4-51q8 20 7 45 4 0 6-2 0-22-8-42Z"/><path class="f-fur" d="M-17.500-11Q0-5 17.500-11v5Q0 0-17.500-6Z"/>
    <path class="f-arm" d="M9-44Q18-38 27-46"/><circle class="f-mitten" cx="27" cy="-46" r="4"/>
    <circle class="f-skin" cy="-59" r="10.500"/><circle class="f-eye" cx="-3.500" cy="-60" r="1.300"/><circle class="f-eye" cx="4.500" cy="-60" r="1.300"/><circle class="f-nose" cx=".5" cy="-56.500" r="1.900"/>
    ${beard ? '<path class="f-fur" d="M-10-58q0 20 11 22 10-3 10-22-4 5-10 5t-11-5Z"/>' : '<path class="f-scarf" d="M-9-51Q0-46 9-51v5Q0-41-9-46Z"/>'}
    ${hat}<path class="f-fur" d="M-13-68Q0-73 13-68v5Q0-68-13-63Z"/>`;
}
const flakes = (n, w, h) => range(n, i => {
  const x = (i * 73) % (w + 60) - 10, y = (i * 47) % h - 10, size = 1.2 + i % 4 * .7;
  return `<circle cx="${x}" cy="${y}" r="${size}" style="animation-duration:${(1.3 + i % 5 * .3).toFixed(1)}s;animation-delay:-${(i * .37 % 2).toFixed(2)}s"/>`;
});

export function drawScene(svg) {
  svg.innerHTML = `${DEFS('a')}
    <rect width="360" height="300" fill="url(#asky)"/>
    <path class="s-hill" d="M0 122q50-34 100-12 38-26 84-4 60-32 100 0 40-16 76 6v40H0Z"/>
    <g class="s-tree">${range(9, i => { const x = [8, 34, 62, 96, 262, 288, 312, 336, 354][i], s = 1 + i % 3 * .25; return `<path transform="translate(${x} 126) scale(${s})" d="M0-30 7-17H4l7 11H5l8 12h-26l8-12h-6l7-11h-3Z"/>`; })}</g>
    <path fill="url(#asnow)" d="M0 122q90-10 180-6t180 4v180H0Z"/>
    <path class="s-runway" d="M164 119h32l108 181H56Z"/><g class="s-dash">${range(6, i => { const y = [128, 142, 160, 184, 216, 258][i], w = 1 + i * .9, h = 5 + i * 4; return `<path d="M${180 - w} ${y}h${w * 2}l${w * .4} ${h}h-${w * 2.8}Z"/>`; })}</g>
    <g id="glows">${SPOTS.map((p, i) => `<g class="s-glow" data-glow="${i}"><ellipse cx="${p.x - p.side * 40 * p.scale}" cy="${p.y + 2}" rx="${82 * p.scale}" ry="${20 * p.scale}" fill="url(#aglow)"/><circle cx="${p.x - p.side * 27 * p.scale}" cy="${p.y - 34 * p.scale}" r="${48 * p.scale}" fill="url(#aglow)"/></g>`).join('')}</g>
    <g id="people">${SPOTS.map((p, i) => ({ p, i })).reverse().map(({ p, i }) => `<g class="s-person k${i}" data-person="${i}" role="button" tabindex="0" transform="translate(${p.x} ${p.y})">
      <circle class="s-hit" cy="${-40 * p.scale}" r="${Math.max(17, 46 * p.scale)}"/><ellipse class="s-ring" rx="${30 * p.scale}" ry="${9 * p.scale}"/>
      <g transform="scale(${(p.scale * -p.side).toFixed(3)} ${p.scale})">${person(LANTERNS[i].who)}</g>
      <g transform="scale(${p.scale})"><g data-lamp="${i}" transform="translate(${-p.side * 27 - 27} 0)"></g></g></g>`).join('')}</g>
    ${sleighBack()}
    <g class="s-fog"><rect width="360" height="300"/></g><g class="s-flakes">${flakes(90, 360, 300)}</g>`;
}
// Schlitten von hinten, davor die Geweihe der Rentiere.
const sleighBack = () => `<g class="s-sleigh" transform="translate(180 292)">
  <g class="r-antler">${[[-17, -70, .8], [17, -70, .8], [-13, -78, .6], [13, -78, .6]].map(([x, y, s]) => `<path transform="translate(${x} ${y}) scale(${s})" d="M-3 8Q-14 0-12-16M-11-5l-8-5M3 8Q14 0 12-16M11-5l8-5"/>`).join('')}</g>
  <g class="r-coat">${[-17, 17].map(x => `<ellipse cx="${x}" cy="-52" rx="11" ry="14"/><ellipse cx="${x}" cy="-65" rx="6" ry="8"/>`).join('')}</g>
  <path class="r-sack" d="M-30-34Q-38-66-10-70q4-7 12-1 30 0 28 37Z"/><path class="r-sack-fold" d="M-6-68q-10 14-12 32M6-69q12 12 12 34"/>
  <path fill="url(#awood)" d="M-42-46q8 5 14 4h56q6 1 14-4l-7 38h-70Z"/><path class="r-trim" d="M-42-46q8 5 14 4h56q6 1 14-4M-37-16h74"/><path class="r-runner" d="M-29-8v8M29-8v8M-36 2h14M22 2h14"/></g>`;

export function updateScene(svg, { lit, current, showLetters }) {
  svg.style.setProperty('--calm', (lit.filter(Boolean).length / LANTERNS.length).toFixed(2));
  lit.forEach((on, i) => {
    const figure = svg.querySelector(`[data-person="${i}"]`);
    svg.querySelector(`[data-glow="${i}"]`).classList.toggle('on', on);
    figure.classList.toggle('on', on);
    figure.classList.toggle('now', i === current);
    figure.setAttribute('aria-label', `${LANTERNS[i].who}, Laterne ${on ? `an, Buchstabe ${LANTERNS[i].letter}` : 'aus'}`);
    svg.querySelector(`[data-lamp="${i}"]`).innerHTML = lantern(on && showLetters ? LANTERNS[i].letter : '');
  });
}

// ---------------------------------------------------------------------------
// Der Flug: Gespann von der Seite
// ---------------------------------------------------------------------------
const reindeer = (x, red, delay) => `<g transform="translate(${x} 0)"><g class="d-bob" style="animation-delay:${delay}s">
  <g class="d-leg-back"><path class="d-leg" d="M-12 2q-7 8-15 9M14 2q9 5 16 3"/></g><g class="d-leg-front"><path class="d-leg" d="M-9 3q-2 10-10 14M11 3q3 9 12 11"/></g>
  <path class="d-body" d="M-17-3q0-10 13-10 12 1 17-3 6-11 11-13l6 6q-6 6-8 16-3 11-14 11-19 3-25-7Z"/><path class="d-belly" d="M-12 3q14 6 27-1-3 4-9 4-13 2-18-3Z"/><path class="d-tail" d="M-17-5q-6-4-5 2 2 4 6 2Z"/>
  <path class="d-body" d="M22-29q4-7 11-4l8 6q1 5-4 5-9 1-15-2Z"/><path class="d-body" d="M23-31q-6-3-8 0 3 4 8 3Z"/>
  <path class="d-antler" d="M25-32q-7-7-4-17M22-41l-7-3M29-33q-2-9 6-16M29-41l-4-5"/>
  <circle class="f-eye" cx="32" cy="-28.500" r="1.200"/>${red ? '<circle class="d-nose-glow" cx="41" cy="-25" r="13"/><circle class="d-nose" cx="41" cy="-25" r="3.200"/>' : '<circle class="d-snout" cx="41" cy="-25" r="2"/>'}
  <path class="d-strap" d="M9-14q5 8 2 16M22-20l6 4"/></g></g>`;
const team = `<g class="d-team"><path class="d-rein" d="M-52-14Q20-26 130-20"/>
  ${reindeer(4, false, 0)}${reindeer(56, false, -.25)}${reindeer(108, true, -.5)}
  <path class="r-sack" d="M-112-14q-8-30 14-33 5-7 11 0 20 3 15 33Z"/>
  <g transform="translate(-58 -12)"><path class="f-coat-red" d="M-11 2q-2-24 9-25 13 1 13 25Z"/><path class="d-sleeve" d="M2-15Q12-11 18-10"/><circle class="f-skin" cx="2" cy="-29" r="7"/><path class="f-fur" d="M-4-28q2 15 9 14 5-3 4-13-6 4-13-1Z"/><path class="f-coat-red" d="M-6-32Q-4-45-14-43q4-9 14-4 8 5 9 14Z"/><path class="f-fur" d="M-7-34Q2-38 10-33v3Q2-34-7-30Z"/><circle class="f-fur" cx="-14" cy="-42" r="3"/></g>
  <path fill="url(#bwood)" d="M-122-28q10 14 26 14h44q10 0 14-14 8 6 5 18-4 14-20 14h-50q-18 0-19-32Z"/><path class="r-trim" d="M-122-28q10 14 26 14h44q10 0 14-14M-112-4h72"/>
  <path class="r-runner" d="M-103 4v8M-60 4v8M-118 12h72q14 0 16-10"/></g>`;
const house = (x, y, w, h, i) => `<g transform="translate(${x} ${y})"><path class="h-wall" d="M0 0h${w}v${-h}H0Z"/><path class="h-roof" d="M-6 ${-h}h${w + 12}L${w / 2} ${-h - w * .55}Z"/>
  <path class="h-cap" d="M-8 ${-h + 2}q4-6 8-5L${w / 2} ${-h - w * .5}l${w / 2} ${w * .47}q6 0 8 6 0-9-6-13L${w / 2} ${-h - w * .66} -2 ${-h - 9}q-7 4-6 11Z"/>
  <path class="h-window${i % 3 ? '' : ' off'}" d="M${w * .18} ${-h * .72}h${w * .22}v${h * .3}h${-w * .22}ZM${w * .6} ${-h * .72}h${w * .22}v${h * .3}h${-w * .22}Z"/></g>`;
const town = range(12, i => house(i * 66, 420, 44 + i % 3 * 8, 54 + (i * 29) % 46, i));

export function drawFilm(svg) {
  svg.innerHTML = `${DEFS('b')}<rect width="360" height="420" fill="url(#bsky)"/>
    <g class="v-stars">${range(46, i => `<circle cx="${(i * 83) % 360}" cy="${(i * 37) % 250}" r="${.7 + i % 3 * .5}"/>`)}</g>
    <g class="v-moon"><circle cx="286" cy="70" r="56" fill="url(#bglow)"/><circle class="v-disc" cx="286" cy="70" r="25"/><path class="v-crater" d="M276 62a5 5 0 1 0 .1 0M294 76a4 4 0 1 0 .1 0M288 54a3 3 0 1 0 .1 0"/></g>
    <g class="v-start"><path fill="url(#bsnow)" d="M0 340q180-14 360 0v80H0Z"/>${range(7, i => `<g transform="translate(${24 + i * 54} 352)"><circle cy="-10" r="26" fill="url(#bglow)"/><path class="f-metal" d="M-5 0H5v3H-5ZM-5-19H5l-2-4h-6Z"/><path class="v-lamp" d="M-4.500-19h9V0h-9Z"/></g>`)}</g>
    <g class="v-town"><g>${town}</g><g transform="translate(792 0)">${town}</g></g>
    <g class="v-home"><path fill="url(#bsnow)" d="M0 368q180-18 360 0v52H0Z"/>
      <g class="s-tree"><path transform="translate(30 376) scale(2.4)" d="M0-30 7-17H4l7 11H5l8 12h-26l8-12h-6l7-11h-3Z"/></g>
      <g transform="translate(196 378)"><path class="h-wall" d="M0 0h138v-92H0Z"/><path class="h-roof" d="M-14-88h166L69-164Z"/><path class="h-chimney" d="M100-158h18v34h-18Z"/><path class="h-cap" d="M97-162h24v7H97Z"/>
        <path class="h-cap" d="M-18-84q4-9 12-9L69-158l75 65q8 0 12 9 1-11-7-17L69-172-11-101q-8 6-7 17Z"/>
        <g class="h-lights"><path class="h-window" d="M14-70h30v30H14ZM94-70h30v30H94ZM58-122h22v20H58Z"/><circle cx="69" cy="-50" r="70" fill="url(#bglow)"/></g><path class="h-bars" d="M29-70v30M14-55h30M109-70v30M94-55h30M69-122v20M58-112h22"/>
        <path class="h-door" d="M56 0v-46q13-10 26 0V0Z"/><circle class="h-wreath" cx="69" cy="-32" r="6"/><circle class="f-gold" cx="78" cy="-20" r="1.600"/>
        <g class="h-chain">${range(11, i => `<circle cx="${i * 13.8}" cy="${-88 + (i % 2) * 4}" r="2.400" style="animation-delay:${-i * .2}s"/>`)}</g></g>
      <g class="v-gifts" transform="translate(304 392)"><path class="p-a" d="M0 0h24v-20H0Z"/><path class="p-ribbon" d="M10 0h4v-20h-4Z"/><path class="p-b" d="M-22 0h19v-14h-19Z"/><path class="p-ribbon" d="M-15 0h4v-14h-4Z"/><path class="p-c" d="M2-20h17v-13H2Z"/><path class="p-ribbon" d="M9-20h3v-13H9Z"/></g></g>
    <g class="v-sleigh">${team}</g><g class="s-flakes">${flakes(70, 360, 420)}</g>`;
}
