// Das Spielfeld: dieselbe Reihenfolge der Felder und Schilder wie auf dem Brett, eigene Zeichnung.
import { GOAL, SIGNS, fieldCard, nextMaster, places } from './game.js';
import { CARDS, esc, face, icon, list } from './ui.js';

// Mittelpunkte der Felder auf einer Fläche von 184 × 130, Feld 0 ist Start und Ziel.
const AT = [[16, 25], [35, 17], [49, 14.5], [62.5, 11.5], [76, 13], [89.5, 10.5], [103.5, 14], [116.5, 11.5], [130, 13], [143, 11.5], [157, 15.5], [171, 18], [175, 32], [171.5, 45.5], [173, 59], [171.5, 72.5], [174, 85.5], [176, 99], [173.5, 112.5], [160, 116], [147.5, 114.5], [134, 117], [121, 114.5], [108.5, 117], [94.5, 116], [81, 118.5], [68, 116], [55, 115], [41.5, 116], [28, 114.5], [14, 113], [12, 99.5], [14, 86.5], [16, 73], [12, 60], [14, 46.5]];
const SIZE = 12.4, tilt = (i) => [-3, 2, 4, -2, 3, -4, 1][i % 7];
const tile = ([x, y], i) => { const s = i ? SIZE : 24; return `<rect x="${x - s / 2}" y="${y - s / 2}" width="${s}" height="${s}" rx="${i ? 1.6 : 2.6}" fill="${CARDS[fieldCard(i)].color}" transform="rotate(${i ? tilt(i) : 0} ${x} ${y})"></rect>`; };
const sign = ([k, n], hot) => {
  const [a, b] = AT[k], [c, d] = AT[+k + 1], x = (a + c) / 2, y = (b + d) / 2, side = Math.abs(a - c) < 8, dx = side ? -7.5 : 0, dy = side ? 0 : y < 60 ? 6.5 : -6.5;
  return `<g class="sign${hot ? ' hot' : ''}" transform="translate(${x + dx} ${y + dy})"><g><rect x="-5.5" y="-3.8" width="11" height="7.6" rx="1.5"></rect><text y="2.3" text-anchor="middle" class="display">+${n}</text></g></g>`;
};
const tiles = AT.map(tile).join('');

/** Mehrere Figuren auf einem Feld rücken zusammen. */
function spots(count, big) {
  if (count === 1) return [[0, 0]];
  const cols = Math.ceil(Math.sqrt(count)), rows = Math.ceil(count / cols), step = (big ? 19 : 11) / Math.max(cols, 2);
  return Array.from({ length: count }, (_, i) => [((i % cols) - (cols - 1) / 2) * step, (Math.floor(i / cols) - (rows - 1) / 2) * step]);
}
/** at: Feld je Spieler. inner: Inhalt der Mitte. hot: Schild, das gerade zieht. */
export function board(v, at, inner, hot = []) {
  const on = {}, ids = v.all.map(([id]) => id).sort();
  for (const [id] of v.all) (on[at[id] % GOAL] ??= []).push(id);
  const pawns = ids.map((id) => {
    const f = at[id] % GOAL, crowd = on[f], big = f === 0, [dx, dy] = spots(crowd.length, big)[crowd.indexOf(id)], n = crowd.length, size = big ? (n === 1 ? 58 : n > 9 ? 33 : n > 4 ? 38 : 48) : n === 1 ? 50 : n > 4 ? 25 : 35;
    return `<div class="pawn" data-k="${id}" style="left:${((AT[f][0] + dx) / 1.84).toFixed(2)}%;top:${((AT[f][1] + dy - (big ? 2.5 : 0)) / 1.3).toFixed(2)}%;width:${(size / 11.84).toFixed(2)}%">${face(v.S.pub.players[id].color, size)}</div>`;
  }).join('');
  return `<div class="board"><svg viewBox="0 0 184 130" aria-hidden="true">${tiles}<text x="16" y="35" text-anchor="middle" class="display goal">Ziel</text>${Object.entries(SIGNS).map((x) => sign(x, hot.includes(+x[0]))).join('')}</svg>${pawns}<div class="inner">${inner}</div></div>`;
}
export const where = (p) => (p === 0 ? 'Start' : p >= GOAL ? 'Ziel' : `Feld ${p}`);
export const standing = (v) => places(v.g.pos, v.all.map(([id]) => id));

/** Zug nach der Auflösung: Figuren laufen, danach das Zahlenschild. */
export function moveScreen(v) {
  const { g, S, all } = v, r = g.result || {}, at = { ...standing(v), ...S.ui.at }, name = (id) => esc(S.pub.players[id]?.name), signs = Object.keys(r.bonus || {}).filter((id) => S.pub.players[id]);
  const rows = all.filter(([id]) => r.pts?.[id]).sort((a, b) => r.pts[b[0]].p - r.pts[a[0]].p);
  const showSign = signs.length && (S.ui.sign || !S.ui.at), hot = showSign ? Object.keys(SIGNS).map(Number).filter((k) => signs.some((id) => (r.from?.[id] ?? 0) <= k && (r.from?.[id] ?? 0) + r.pts[id].p > k)) : [];
  const done = !S.ui.at, win = (r.win || []).filter((id) => S.pub.players[id]);
  const title = done && win.length ? `${list(win.map(name))} ${win.length > 1 ? 'sind' : 'ist'} im Ziel!` : done ? `${name(nextMaster(S.pub.players, g.master))} ist dran` : showSign ? `Zahlenschild für ${list(signs.map(name))}!` : 'Los geht’s!';
  return board(v, at, `<h1 class="display h-m" data-k="${title}" data-one=".45">${title}</h1><ul class="steps-list">${rows.map(([id, p]) => `<li data-k="${id}">${face(p.color, 40)}<b data-one=".6">${name(id)}</b><strong class="display">+${r.pts[id].p}</strong>${showSign && r.bonus?.[id] ? `<em class="display">+${r.bonus[id]}</em>` : ''}</li>`).join('')}</ul>`, hot);
}
/** Jederzeit zum Nachsehen, mit Korrektur. */
export function boardSheet(v) {
  const at = standing(v), rows = [...v.all].sort((a, b) => at[b[0]] - at[a[0]]);
  return `<div class="veil"><section class="board-sheet" style="--rows:${Math.ceil(rows.length / 2)}" role="dialog" aria-modal="true" aria-label="Spielfeld">${board(v, at, `<ul class="fix">${rows.map(([id, p]) => `<li data-k="${id}">${face(p.color, 36)}<b data-one=".6">${esc(p.name)}</b><button type="button" class="square" data-do="shift:${id}:-1" ${at[id] < 1 ? 'disabled' : ''} aria-label="${esc(p.name)} ein Feld zurück">−</button><span>${where(at[id])}</span><button type="button" class="square" data-do="shift:${id}:1" aria-label="${esc(p.name)} ein Feld vor">+</button></li>`).join('')}</ul><button type="button" class="cta" data-do="board">Schließen</button>`)}</section></div>`;
}
