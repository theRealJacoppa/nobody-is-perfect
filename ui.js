// Zeichnungen und kleine Bausteine, die alle Bildschirme teilen.
import { LETTERS } from './game.js';

export const INK = '#1B0838', LIME = '#CCF53C', PINK = '#D61F86', VIO = '#7443EE';
export const COLORS = ['#FFD23F', '#6FD3FF', '#FF7A59', '#5CF0B8', '#FF9BD2', '#FFFFFF', '#FFA52E', '#C3A6FF', '#F25C6E', '#B9C4D6'];
export const COLOR_NAMES = ['Gelb', 'Hellblau', 'Koralle', 'Mint', 'Rosa', 'Weiß', 'Orange', 'Flieder', 'Rot', 'Graublau'];
export const CARDS = {
  blau: { name: 'Blau', adj: 'blauen', title: 'Blaue Karte', cat: 'Kuriositäten', ask: 'Was könnte da stimmen?', color: '#1F6FE0' },
  violett: { name: 'Violett', adj: 'violetten', title: 'Violette Karte', cat: 'Begriffe', ask: 'Was könnte das heißen?', color: VIO },
  gruen: { name: 'Grün', adj: 'grünen', title: 'Grüne Karte', cat: 'Wahrheit oder Lüge', color: '#17834A' },
};
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const tileColor = (i) => (i % 2 ? VIO : PINK);
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
export const list = (names) => (names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' und ' + names.at(-1));

const NUM = ['null', 'eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf'];
export const zahl = (n) => NUM[n] ?? String(n);
export const Zahl = (n) => (n === 1 ? 'Einer' : zahl(n)[0].toUpperCase() + zahl(n).slice(1));

/** „3-mal jemanden reingelegt, 1-mal richtig getippt“ */
export const tally = (t, and) => `${t.f ? `${t.f}-mal jemanden reingelegt` : 'niemanden reingelegt'}${and}${t.r ? `${t.r}-mal` : 'nie'} richtig getippt`;

/** Lügennase: wächst mit jedem Reingelegten, ab drei etwas langsamer. */
export const noseLength = (f) => 14 + 26 * Math.min(f, 3) + 9 * Math.max(0, Math.min(f, 12) - 3);
export const faceWidth = (size, f = 0) => (size * Math.max(48, 31 + noseLength(f))) / 48;

export function face(color, size = 48, fooled = 0, glasses = false) {
  const n = noseLength(fooled), w = Math.max(48, 31 + n), c = COLORS[color] || '#fff';
  const eyes = `<g class="eyes" style="animation-delay:-${((color * 1.7 + size * 0.05) % 6).toFixed(1)}s">` + (glasses
    ? [20, 36].map((x) => `<circle cx="${x}" cy="18" r="7" fill="#fff" stroke="${INK}" stroke-width="2.5"></circle><circle cx="${x + 2}" cy="18" r="2.6" fill="${INK}"></circle>`).join('')
    : `<circle cx="22" cy="17" r="3" fill="${INK}"></circle><circle cx="34" cy="17" r="3" fill="${INK}"></circle>`) + '</g>';
  return `<svg class="face" aria-hidden="true" viewBox="0 0 ${w} 48" style="width:${(size * w) / 48 / 16}rem;height:${size / 16}rem"><circle cx="24" cy="24" r="21" fill="${c}" stroke="${INK}" stroke-width="3"></circle>${eyes}<path d="M19 37q6 4 12 0" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"></path><rect class="${fooled ? 'nose' : ''}" x="28" y="22" width="${n}" height="10" rx="5" fill="${c}" stroke="${INK}" stroke-width="2.5"></rect></svg>`;
}

export function fan(card, mood = '') {
  const order = { blau: ['violett', 'gruen'], violett: ['blau', 'gruen'], gruen: ['blau', 'violett'] }[card || 'violett'];
  const one = (k, rot, x, y, q) => `<g transform="translate(${x} ${y}) rotate(${rot} 130 350)"><g class="c${q ? 2 : rot < 0 ? 0 : 1}"><rect width="260" height="360" rx="34" fill="${CARDS[k].color}" stroke="#fff" stroke-width="10"></rect>${q ? '<text x="130" y="262" text-anchor="middle" fill="#fff" class="display" font-size="230">?</text>' : ''}</g></g>`;
  return `<svg class="fan ${mood}" data-k="${card || ''}${mood}" aria-hidden="true" viewBox="0 0 440 420">${one(order[0], -13, 84, 46)}${one(order[1], 13, 96, 46)}${one(card || 'violett', -1, 90, 24, true)}</svg>`;
}

/** Tipprad mit n Feldern. pick: gewähltes Feld, own: eigenes, gesperrtes Feld. */
export function wheel(open, pick, own, locked, color) {
  const n = open.length, step = 360 / n, C = 171, R = 165, rad = (d) => ((d - 90) * Math.PI) / 180;
  const xy = (r, d) => [C + r * Math.cos(rad(d)), C + r * Math.sin(rad(d))], pc = (v) => `${((v / 342) * 100).toFixed(2)}%`;
  let paths = '', buttons = '';
  open.forEach((t, i) => {
    const mid = i * step, [x0, y0] = xy(R, mid - step / 2), [x1, y1] = xy(R, mid + step / 2), [lx, ly] = xy(130, mid);
    const fill = i === own ? 'var(--deep)' : i === pick ? LIME : tileColor(i === n - 1 && n % 2 ? 1 : i);
    paths += `<path d="M${C} ${C}L${x0.toFixed(1)} ${y0.toFixed(1)}A${R} ${R} 0 ${step > 180 ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}Z" class="${i === pick ? 'on' : ''}" ${i === own || locked ? '' : `data-do="pick:${i}"`} style="fill:${fill}"></path>`;
    const label = i === own ? `${LETTERS[i]}, deine eigene Antwort` : `${LETTERS[i]}: ${t}`;
    buttons += `<button type="button" class="wedge${i === own ? ' own' : i === pick ? ' on' : ''}" data-do="pick:${i}" ${i === own || locked ? 'disabled' : ''} aria-pressed="${i === pick}" aria-label="${esc(label)}" style="left:${pc(lx)};top:${pc(ly)}">${LETTERS[i]}</button>`;
  });
  const stone = pick == null ? '' : (([x, y]) => `<div class="stone" style="left:${pc(x)};top:${pc(y)}">${face(color, 40)}</div>`)(xy(76, pick * step));
  return `<div class="wheel${locked ? ' locked' : ''}"><svg aria-hidden="true" viewBox="0 0 342 342"><g class="wedges">${paths}</g><circle cx="171" cy="171" r="36" class="hub"></circle><path d="M171 171c4-7 14-3 13 6c-1 11-17 14-25 4c-9-12 0-29 16-28c17 1 26 19 19 33" fill="none" stroke="${LIME}" stroke-width="5" stroke-linecap="round"></path></svg>${buttons}${stone}</div>`;
}

export const truthIcon = (yes) => `<svg class="truth" aria-hidden="true" viewBox="0 0 48 48"><circle cx="24" cy="24" r="19" fill="${yes ? '#FFD23F' : 'none'}" stroke="#fff" stroke-width="4" ${yes ? '' : 'stroke-dasharray="6 5"'}></circle></svg>`;
export const icon = {
  up: '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 20V5M5 11l7-7l7 7"></path></svg>',
  soundOn: '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="M4 9.5v5h3.5L12 18.5v-13L7.500 9.5zM16 9.500q2.200 2.500 0 5M18.800 6.500q4.800 5.500 0 11"></path></svg>',
  soundOff: '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="M4 9.5v5h3.5L12 18.5v-13L7.500 9.5zM16.500 9.500l5 5M21.500 9.500l-5 5"></path></svg>',
  menu: '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"></path></svg>',
  arrow: '<svg class="arrow" aria-hidden="true" viewBox="0 0 56 28"><path d="M4 14h46M39 4l11 10l-11 10"></path></svg>',
};

/**
 * Gleicht vorhandenes DOM an neues HTML an. Eingabefelder behalten Text und Cursor.
 * Elemente mit data-k werden über diesen Schlüssel wiedergefunden: Neuer Schlüssel heißt
 * neues Element, und nur dann läuft seine Einblend-Animation.
 */
export function morph(host, html) {
  const next = document.createElement('div'); next.innerHTML = html; kids(host, next);
}
const key = (x) => (x.nodeType === 1 && x.dataset.k !== undefined ? `${x.nodeName}|${x.dataset.k}` : null);
function kids(a, b) {
  const old = [...a.childNodes], named = new Map(), plain = [];
  for (const o of old) { const k = key(o); if (k) named.set(k, o); else plain.push(o); }
  const list = [...b.childNodes].map((n) => {
    const k = key(n); let o;
    if (k) { o = named.get(k); named.delete(k); } else { o = plain.shift(); if (o && o.nodeName !== n.nodeName) o = null; }
    if (!o) return n;
    patch(o, n); return o;
  });
  const keep = new Set(list); for (const o of old) if (!keep.has(o)) o.remove();
  list.forEach((x, i) => { if (a.childNodes[i] !== x) a.insertBefore(x, a.childNodes[i] || null); });
}
function patch(o, n) {
  if (n.nodeType === 3) { if (o.data !== n.data) o.data = n.data; return; }
  if (n.nodeType !== 1) return;
  for (const { name } of [...o.attributes]) if (!n.hasAttribute(name)) o.removeAttribute(name);
  for (const { name, value } of [...n.attributes]) if (o.getAttribute(name) !== value) o.setAttribute(name, value);
  if (n.nodeName !== 'TEXTAREA') kids(o, n);
}
