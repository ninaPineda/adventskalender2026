// Zeichnet die Rohrleitungs-Isometrie für Tag 16 aus tage/scripts/kakao-net.js.
// Aufruf: node scripts/build_kakao_iso.mjs > assets/day-16/kakaoleitung.svg
// Danach mit Chrome headless als PNG rendern (Fenster 1800x1250, Faktor 1.5):
// chrome --headless --force-device-scale-factor=1.5 --window-size=1800,1250 --screenshot=kakaoleitung.png kakaoleitung.svg
import { NODES, PIPES, VALVES, NORMALLY_CLOSED, CHECK_VALVES } from '../tage/scripts/kakao-net.js';

const W = 1800, H = 1250, S = 56, OX = 420, OY = 690;
const C30 = Math.cos(Math.PI / 6), S30 = 0.5;
const iso = ([x, y, z]) => [OX + (x + y) * C30 * S, OY + ((x - y) * S30 - z) * S];
const P = id => iso(NODES[id]);
const f = n => n.toFixed(1);
const out = [];
const add = s => out.push(s);
const text = (x, y, s, attrs = '') => add(`<text x="${f(x)}" y="${f(y)}" ${attrs}>${s}</text>`);
const line = (a, b, cls) => add(`<line x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}" class="${cls}"/>`);

add(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<defs>
<style>
@font-face { font-family: "Advent"; src: url("../fonts/AdventPro.ttf"); }
text { font-family: "DejaVu Sans", "Liberation Sans", Arial, sans-serif; fill: #1c2633; }
.grid { stroke: #c9d6e3; stroke-width: 0.8; }
.halo { stroke: #f7f8f4; stroke-width: 17; stroke-linecap: butt; }
.pipe { stroke: #1c2633; stroke-width: 5; stroke-linecap: round; }
.thin { stroke: #1c2633; stroke-width: 1.6; fill: none; }
.lead { stroke: #1c2633; stroke-width: 1.2; }
.room { stroke: #5b6b7d; stroke-width: 1.6; stroke-dasharray: 9 6; fill: none; }
.frame { stroke: #1c2633; stroke-width: 2.5; fill: none; }
.tag { font-size: 15px; letter-spacing: .04em; }
.dn { font-size: 13px; fill: #4a5a6c; }
.label { font-size: 19px; font-weight: bold; letter-spacing: .06em; }
.small { font-size: 14px; }
.hand { font-family: "Advent", "DejaVu Sans", sans-serif; fill: #c0262d; font-weight: bold; }
</style>
<pattern id="iso" width="${f(2 * C30 * S)}" height="${S}" patternUnits="userSpaceOnUse">
<path d="M0 0 L${f(2 * C30 * S)} ${S} M0 ${S} L${f(2 * C30 * S)} 0" class="grid"/>
</pattern>
</defs>
<rect width="${W}" height="${H}" fill="#f7f8f4"/>
<rect x="24" y="24" width="${W - 48}" height="${H - 48}" fill="url(#iso)" opacity=".55"/>
<rect x="24" y="24" width="${W - 48}" height="${H - 48}" class="frame"/>`);

// Lackiererei als gestrichelter Raum am Boden und an der Rückwand.
const room = (x0, x1, y0, y1, z) => [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]].map(iso);
const floor = room(4.3, 9.6, 7.8, 10.2, 0);
add(`<polygon points="${floor.map(p => p.map(f).join(',')).join(' ')}" class="room"/>`);
for (const corner of [[4.3, 10.2], [9.6, 10.2], [4.3, 7.8], [9.6, 7.8]]) line(iso([...corner, 0]), iso([...corner, 3.9]), 'room');
add(`<polygon points="${room(4.3, 9.6, 7.8, 10.2, 3.9).map(p => p.map(f).join(',')).join(' ')}" class="room"/>`);
{ const [x, y] = iso([9.6, 10.2, 3.9]); text(x + 12, y + 4, 'LACKIEREREI', 'class="label"'); }

// Rohre und Ventilstücke (unter den Symbolen).
// Tiefere Rohre zuerst; jedes Rohr bekommt einen hellen Rand, so entsteht an
// Kreuzungen ohne Verbindung eine Lücke im hinteren Rohr.
const segs = [...PIPES, ...Object.values(VALVES), ...CHECK_VALVES]
  .sort((p, q) => Math.min(NODES[p[0]][2], NODES[p[1]][2]) - Math.min(NODES[q[0]][2], NODES[q[1]][2]));
const shorten = (a, b, by) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.min(by, l / 2 - 1) / l; return [[a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], [b[0] - (b[0] - a[0]) * k, b[1] - (b[1] - a[1]) * k]]; };
for (const [a, b] of segs) { const [h1, h2] = shorten(P(a), P(b), 12); line(h1, h2, 'halo'); line(P(a), P(b), 'pipe'); }
// Abzweige (drei oder mehr Rohre) bekommen einen Punkt.
const degree = {};
for (const [a, b] of segs) { degree[a] = (degree[a] || 0) + 1; degree[b] = (degree[b] || 0) + 1; }
for (const [id, d] of Object.entries(degree)) if (d >= 3) { const [x, y] = P(id); add(`<circle cx="${f(x)}" cy="${f(y)}" r="7.5" fill="#1c2633"/>`); }

// Ventile.
const unit = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return [dx / l, dy / l]; };
const BALLOON = {
  1: [0, 52], 2: [0, -58], 3: [-58, 0], 4: [-56, 18], 5: [0, 56], 6: [56, 0], 7: [0, -58],
  8: [58, 0], 9: [58, 0], 10: [54, 10], 11: [0, -56], 12: [58, 0], 13: [58, 0],
};
for (const [id, [na, nb]] of Object.entries(VALVES)) {
  const a = P(na), b = P(nb), c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const [dx, dy] = unit(a, b), nx = -dy, ny = dx, L = 15, Wd = 11;
  const pt = (u, v) => `${f(c[0] + dx * u + nx * v)},${f(c[1] + dy * u + ny * v)}`;
  const fill = NORMALLY_CLOSED.includes(Number(id)) ? '#1c2633' : '#ffffff';
  // Spindel mit Handrad, immer nach "oben" bzw. seitlich bei senkrechten Rohren.
  const vertical = Math.abs(dx) < 0.2;
  const stem = vertical ? [c[0] - 20, c[1]] : [c[0], c[1] - 20];
  line(c, stem, 'thin');
  if (vertical) line([stem[0], stem[1] - 8], [stem[0], stem[1] + 8], 'thin');
  else line([stem[0] - 9, stem[1]], [stem[0] + 9, stem[1]], 'thin');
  add(`<polygon points="${pt(0, 0)} ${pt(-L, Wd)} ${pt(-L, -Wd)}" fill="${fill}" stroke="#1c2633" stroke-width="2"/>`);
  add(`<polygon points="${pt(0, 0)} ${pt(L, Wd)} ${pt(L, -Wd)}" fill="${fill}" stroke="#1c2633" stroke-width="2"/>`);
  const [ox, oy] = BALLOON[id];
  const bc = [c[0] + ox, c[1] + oy];
  const lb = Math.hypot(ox, oy);
  line([c[0] + ox / lb * 16, c[1] + oy / lb * 16], [bc[0] - ox / lb * 17, bc[1] - oy / lb * 17], 'lead');
  add(`<circle cx="${f(bc[0])}" cy="${f(bc[1])}" r="17" fill="#fff" stroke="#1c2633" stroke-width="1.8"/>`);
  text(bc[0], bc[1] + 6, `V${id}`, 'text-anchor="middle" font-size="15" font-weight="bold"');
}
// Rückschlagventil: Dreieck in Durchflussrichtung mit Sperrbalken.
for (const [na, nb] of CHECK_VALVES) {
  const a = P(na), b = P(nb), c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const [dx, dy] = unit(a, b), nx = -dy, ny = dx;
  const pt = (u, v) => `${f(c[0] + dx * u + nx * v)},${f(c[1] + dy * u + ny * v)}`;
  add(`<polygon points="${pt(-14, 12)} ${pt(-14, -12)} ${pt(12, 0)}" fill="#fff" stroke="#1c2633" stroke-width="2"/>`);
  add(`<line x1="${pt(13, 13).split(',')[0]}" y1="${pt(13, 13).split(',')[1]}" x2="${pt(13, -13).split(',')[0]}" y2="${pt(13, -13).split(',')[1]}" stroke="#1c2633" stroke-width="3"/>`);
  text(c[0] - 6, c[1] - 26, 'RV', 'class="tag" font-weight="bold"');
}

// Kessel, Pumpe, Ausgleichsbehälter.
{
  const [x, y] = P('K');
  add(`<path d="M${f(x - 42)} ${f(y - 90)} v110 a42 16 0 0 0 84 0 v-110" fill="#fff" stroke="#1c2633" stroke-width="2.2"/>`);
  add(`<ellipse cx="${f(x)}" cy="${f(y - 90)}" rx="42" ry="16" fill="#fff" stroke="#1c2633" stroke-width="2.2"/>`);
  text(x, y + 58, 'KAKAOKESSEL', 'class="label" text-anchor="middle"');
  text(x, y + 78, '68 °C · 2,5 bar', 'class="small" text-anchor="middle"');
  const [px, py] = P('P');
  add(`<circle cx="${f(px)}" cy="${f(py)}" r="20" fill="#fff" stroke="#1c2633" stroke-width="2.2"/>`);
  const [dx, dy] = unit(P('K'), P('P'));
  add(`<polygon points="${f(px - dx * 13 - dy * 13)},${f(py - dy * 13 + dx * 13)} ${f(px - dx * 13 + dy * 13)},${f(py - dy * 13 - dx * 13)} ${f(px + dx * 17)},${f(py + dy * 17)}" fill="none" stroke="#1c2633" stroke-width="2"/>`);
  text(px + 4, py - 30, 'PUMPE', 'class="tag" text-anchor="middle"');
  const [hx, hy] = P('H');
  add(`<rect x="${f(hx - 70)}" y="${f(hy - 30)}" width="140" height="44" rx="22" fill="#fff" stroke="#1c2633" stroke-width="2.2"/>`);
  text(hx + 84, hy - 6, 'AUSGLEICHSBEHÄLTER', 'class="label"');
  text(hx + 84, hy + 16, 'auf dem Dachboden · 120 l', 'class="small"');
}

// Zapfstellen mit Becher.
const tap = (id, name, dx = 0) => {
  const [x, y] = P(id);
  add(`<path d="M${f(x - 7)} ${f(y)} h14 l-4 10 h-6 Z" fill="#1c2633"/>`);
  add(`<path d="M${f(x - 12)} ${f(y + 18)} h24 l-3 26 h-18 Z" fill="#fff" stroke="#1c2633" stroke-width="2"/>`);
  add(`<path d="M${f(x + 12)} ${f(y + 24)} q10 2 0 14" fill="none" stroke="#1c2633" stroke-width="2"/>`);
  text(x + dx, y + 70, name, 'class="label" text-anchor="middle"');
};
tap('S', 'SCHREINEREI');
tap('PS', 'PUPPENSTUBE');
tap('BS', 'BACKSTUBE');
tap('LS', '', 0); { const [x, y] = P('LS'); text(x + 26, y + 40, 'Zapfstelle', 'class="tag"'); }
{
  const [x, y] = P('DR');
  add(`<path d="M${f(x - 14)} ${f(y)} h28 l-10 14 v10 h-8 v-10 Z" fill="#fff" stroke="#1c2633" stroke-width="2"/>`);
  text(x, y + 46, 'Entleerung', 'class="tag" text-anchor="middle"');
}

// Nennweiten, Höhenkoten, Fließrichtung ab Pumpe.
const along = (a, b, t, s, dx = 0, dy = -12) => { const pa = P(a), pb = P(b); text(pa[0] + (pb[0] - pa[0]) * t + dx, pa[1] + (pb[1] - pa[1]) * t + dy, s, 'class="dn"'); };
along('B', 'NW', 0.45, 'DN 50', -66, 0);
along('SE', 'D', 0.3, 'DN 50', -10, 30);
along('NE', 'C', 0.4, 'DN 50', 22, 6);
along('X1', 'X2', 0.15, 'DN 25', -20, -12);
along('r0', 'A', 0.5, 'DN 50', 10, 0);
along('T', 'v12a', 0.35, 'DN 25', 10, 0);
along('pd', 'q1', 0.62, 'DN 20', 6, 24);
{ const [x, y] = P('q1'); text(x - 30, y + 30, '▽ +1,000', 'class="dn"'); }
{ const [x, y] = P('A'); text(x - 96, y - 10, '▽ +3,000', 'class="dn"'); }
{ const [x, y] = P('K'); text(x - 20, y + 104, '▽ ±0,000', 'class="dn"'); }
{
  const a = P('a2'), b = P('r0'), [dx, dy] = unit(a, b), m = [(a[0] + b[0]) / 2 + dy * 18, (a[1] + b[1]) / 2 - dx * 18];
  add(`<path d="M${f(m[0] - dx * 18)} ${f(m[1] - dy * 18)} L${f(m[0] + dx * 18)} ${f(m[1] + dy * 18)}" stroke="#1c2633" stroke-width="2" marker-end="url(#arr)"/>`);
}
add(`<defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0 L10 5 L0 10 Z" fill="#1c2633"/></marker></defs>`);

// Nordpfeil (Norden = +y).
{
  const o = [1580, 120], n = iso([0, 2, 0]), z = iso([0, 0, 0]);
  const d = [n[0] - z[0], n[1] - z[1]];
  add(`<line x1="${o[0]}" y1="${o[1]}" x2="${f(o[0] + d[0] * .6)}" y2="${f(o[1] + d[1] * .6)}" stroke="#1c2633" stroke-width="2.5" marker-end="url(#arr)"/>`);
  text(o[0] + d[0] * .6 + 6, o[1] + d[1] * .6 - 4, 'N', 'font-size="22" font-weight="bold"');
}

// Leck, von Freddi mit rotem Stift markiert.
{
  const [x, y] = P('LEAK');
  add(`<path d="M${f(x - 46)} ${f(y - 8)} C ${f(x - 44)} ${f(y - 48)}, ${f(x + 50)} ${f(y - 52)}, ${f(x + 50)} ${f(y - 6)} S ${f(x - 30)} ${f(y + 40)}, ${f(x - 50)} ${f(y - 14)}" fill="none" stroke="#c0262d" stroke-width="3.5" stroke-linecap="round"/>`);
  for (const [ddx, ddy, r] of [[-8, 14, 5], [6, 22, 4], [-2, 34, 6], [12, 40, 3.5], [-14, 44, 4]]) add(`<ellipse cx="${f(x + ddx)}" cy="${f(y + ddy)}" rx="${r * .75}" ry="${r}" fill="#7b4a2b"/>`);
  text(x - 110, y + 92, 'LECK!!', 'class="hand" font-size="40" transform="rotate(-8 ' + f(x) + ' ' + f(y + 92) + ')"');
}

// Legende.
{
  const x = 52, y = 52;
  add(`<rect x="${x}" y="${y}" width="330" height="304" fill="#fff" stroke="#1c2633" stroke-width="2"/>`);
  text(x + 16, y + 30, 'LEGENDE', 'class="label"');
  const bow = (cx, cy, fill) => add(`<polygon points="${cx},${cy} ${cx - 15},${cy - 11} ${cx - 15},${cy + 11}" fill="${fill}" stroke="#1c2633" stroke-width="2"/><polygon points="${cx},${cy} ${cx + 15},${cy - 11} ${cx + 15},${cy + 11}" fill="${fill}" stroke="#1c2633" stroke-width="2"/>`);
  bow(x + 40, y + 64, '#fff'); text(x + 76, y + 70, 'Absperrventil, offen', 'class="small"');
  bow(x + 40, y + 102, '#1c2633'); text(x + 76, y + 108, 'Absperrventil, geschlossen', 'class="small"');
  add(`<polygon points="${x + 26},${y + 128} ${x + 26},${y + 152} ${x + 52},${y + 140}" fill="#fff" stroke="#1c2633" stroke-width="2"/><line x1="${x + 53}" y1="${y + 127}" x2="${x + 53}" y2="${y + 153}" stroke="#1c2633" stroke-width="3"/>`);
  text(x + 76, y + 138, 'Rückschlagventil (RV):', 'class="small"');
  text(x + 76, y + 156, 'Durchfluss nur in Pfeilrichtung', 'class="small"');
  add(`<circle cx="${x + 40}" cy="${y + 186}" r="14" fill="#fff" stroke="#1c2633" stroke-width="2"/>`);
  text(x + 76, y + 192, 'Pumpe', 'class="small"');
  add(`<path d="M${x + 33} ${y + 210} h14 l-4 8 h-6 Z" fill="#1c2633"/><path d="M${x + 30} ${y + 224} h20 l-3 20 h-14 Z" fill="#fff" stroke="#1c2633" stroke-width="2"/>`);
  text(x + 76, y + 236, 'Zapfstelle (Becherfüller)', 'class="small"');
  add(`<line x1="${x + 22}" y1="${y + 266}" x2="${x + 58}" y2="${y + 266}" stroke="#1c2633" stroke-width="4"/><line x1="${x + 40}" y1="${y + 266}" x2="${x + 40}" y2="${y + 284}" stroke="#1c2633" stroke-width="4"/><circle cx="${x + 40}" cy="${y + 266}" r="6" fill="#1c2633"/>`);
  text(x + 76, y + 272, 'Abzweig (Kreuzung ohne Punkt:', 'class="small"');
  text(x + 76, y + 290, 'nicht verbunden)', 'class="small"');
}

// Schriftfeld.
{
  const x = W - 24 - 560, y = H - 24 - 150, cell = (cx, cy, w, h, label, value, big) => {
    add(`<rect x="${cx}" y="${cy}" width="${w}" height="${h}" fill="#fff" stroke="#1c2633" stroke-width="1.5"/>`);
    text(cx + 8, cy + 15, label, 'font-size="11" fill="#4a5a6c"');
    text(cx + 8, cy + h - 10, value, big ? 'font-size="22" font-weight="bold"' : 'font-size="16"');
  };
  cell(x, y, 560, 60, 'Benennung', 'Kakao-Ringleitung Werkstatt · Isometrie', true);
  cell(x, y + 60, 200, 45, 'Zeichnungs-Nr.', 'KRV-1612-A');
  cell(x + 200, y + 60, 180, 45, 'Maßstab', 'ohne Maßstab');
  cell(x + 380, y + 60, 180, 45, 'Blatt', '1 / 1');
  cell(x, y + 105, 200, 45, 'Werk', 'Korvatunturi');
  cell(x + 200, y + 105, 180, 45, 'Gezeichnet', 'Freddi');
  cell(x + 380, y + 105, 180, 45, 'Datum', '16.12.2026');
}
add('</svg>');
console.log(out.join('\n'));
