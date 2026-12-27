// Spielt auf dem Probetisch automatisch Runden durch (tisch.html?regeln&n=10&auto).
const names = ['Carla', 'Deniz', 'Emil', 'Fritzi', 'Greta', 'Hugo', 'Ida', 'Jonas', 'Anna', 'Ben'];
export const LIES = { Ben: 'Ein Akkordeon ohne Knöpfe', Emil: 'Norddeutsch für eine beleidigte Tante', Hugo: 'Fachwort für schiefes Einparken', Anna: 'Der Rest Tee in der Kanne', Jonas: 'Mütze der Bergleute im Harz', Greta: 'Ein Tanz, bei dem man rückwärts geht', Deniz: 'Alter Name für Februar', Ida: 'Der Knopf am Fahrradlicht', Fritzi: 'Ein sehr kleiner Eimer', Carla: 'Eine Suppe aus Resten' };
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const win = (id) => document.getElementById(id).contentWindow;
export async function reloadAll() { for (const f of document.querySelectorAll('iframe')) { const src = f.src; f.src = src.replace(/#.*/, '') + (f.id === 'tv' ? '#tv' : '#') + Object.keys(JSON.parse(localStorage.getItem('nip-demo')).rooms)[0]; if (f.src === src) f.contentWindow.location.reload(); await sleep(250); } await sleep(800); }
export const text = (id) => win(id).document.getElementById('app').innerText.replace(/\s+/g, ' ');
export const errors = [];
for (const f of document.querySelectorAll('iframe')) { const c = f.contentWindow.console, e = c.error.bind(c); c.error = (...a) => { errors.push(f.id + ': ' + a.map(String).join(' ')); e(...a); }; f.contentWindow.addEventListener('error', (x) => errors.push(f.id + ': ' + x.message)); }
export async function until(what, test, ms = 5000) { for (let t = 0; t < ms; t += 25) { try { const v = test(); if (v) return v; } catch { /* noch nicht da */ } await sleep(25); } throw new Error('Zeit abgelaufen: ' + what + (errors.length ? ' | ' + errors.join(' | ') : '')); }
export async function press(id, action) { const b = await until(`${id} ${action}`, () => { const x = win(id).document.querySelector(`[data-do="${action}"]`); return x && !x.disabled && x; }); b.dispatchEvent(new (win(id).MouseEvent)('click', { bubbles: true, cancelable: true })); await sleep(15); }
export async function fill(id, field, value) { const f = await until(`${id} Feld ${field}`, () => win(id).document.querySelector(`[data-field=${field}]`)); f.value = value; f.dispatchEvent(new (win(id).Event)('input', { bubbles: true })); }
export const room = () => Object.values(JSON.parse(localStorage.getItem('nip-demo')).rooms)[0];
export const game = () => room().pub.game;
export const phones = () => [...document.querySelectorAll('#phones iframe')].map((f) => f.id);
export const nameOf = (id) => room().pub.players[id].name, idOf = (name) => Object.keys(room().pub.players).find((k) => nameOf(k) === name);

/** Schalter, die vor dem Start ausgeschaltet werden, zum Beispiel off.push('board'). */
export const off = [];
export async function setup() {
  await press('tv', 'create'); const code = await until('Code', () => win('tv').location.hash.slice(3));
  for (const [i, id] of phones().entries()) { await fill(id, 'code', code); await press(id, 'find'); await fill(id, 'name', names[i]); await press(id, 'join'); await until('Platz', () => room().pub.players?.[id]); await sleep(5); }
  for (const k of off) { await press('tv', 'opt:' + k); await until('Schalter ' + k, () => game().opts[k] === false); }
  return code;
}
export async function writeRound(card, solution, lies = LIES) {
  const m = game().master; await press(m, 'card:' + card);
  for (const id of phones()) if (id !== m) { await fill(id, 'draft', lies[nameOf(id)]); await press(id, 'send'); }
  await fill(m, 'sol', solution); await press(m, 'mix'); await until('eingesammelt', () => game().phase === 'check');
}
export async function readAll() {
  const m = game().master; await press(m, 'read'); await until('Vorlesen', () => game().phase === 'read');
  for (let i = 0; i < game().n; i++) { await sleep(620); await press(m, 'reveal'); await until('aufgedeckt', () => Object.keys(game().open || {}).length === i + 1); }
}
/** tips: Name → Name des Autors oder '*' für die richtige Antwort */
export async function voteAll(tips) {
  const m = game().master; await sleep(620); await press(m, 'openVote'); await until('Tippen', () => game().phase === 'vote');
  const order = Object.values(room().priv[game().rid].secret.order), at = (n) => order.indexOf(n === '*' ? '*' : idOf(n));
  for (const [who, whose] of Object.entries(tips)) { await press(idOf(who), 'pick:' + at(whose)); await press(idOf(who), 'vote'); }
}

// Misst jeden Bildschirm: Was steht über, welche Texte brechen auf dem großen Bildschirm um?
export const report = [];
export const IPADS = [[1180, 746], [1133, 670], [1080, 735], [1366, 950], [1024, 690], [1440, 900], [820, 1106]];
const lines = (el) => { const r = document.createRange(), tops = []; for (const n of el.childNodes) if (n.nodeType === 3 && n.data.trim()) { r.selectNodeContents(n); const t = new Set([...r.getClientRects()].map((b) => Math.round(b.top))); tops.push(t.size); } return Math.max(0, ...tops); };
export async function measure(step, sizes = [[375, 553], [390, 664]], tvs = IPADS) {
  const look = async (f, list, tv) => { const old = f.style.cssText; for (const [w, h] of list) { f.style.cssText = `display:block;position:fixed;left:-9999px;width:${w}px;height:${h}px;transform:none`; await sleep(40);
    f.contentWindow.dispatchEvent(new (f.contentWindow.Event)('resize')); for (const a of f.contentWindow.document.getAnimations()) { try { a.finish(); } catch { a.cancel(); } }
    const d = f.contentWindow.document, main = d.querySelector('main'), shown = [...d.querySelectorAll('#app *')].filter((e) => !e.closest('svg') && e.getClientRects().length);
    const wide = shown.filter((e) => e.offsetWidth && e.scrollWidth > e.clientWidth + 1 && !['inline', 'inline-block'].includes(getComputedStyle(e).display) && getComputedStyle(e).textOverflow !== 'ellipsis' && !e.matches('.screen, .tvs, .confetti')).map((e) => e.className || e.tagName);
    const wraps = tv ? shown.filter((e) => lines(e) > 1).map((e) => e.textContent.trim().slice(0, 48)) : [], over = main.offsetHeight - h;
    // Spielfeld: Titel und Listen dürfen weder die Felder noch den Rand berühren.
    const hit = tv && [...d.querySelectorAll('.inner')].some((x) => { const box = x.getBoundingClientRect(), all = [...x.querySelectorAll('h1, li, .cta')].map((e) => e.getBoundingClientRect()), field = [...d.querySelectorAll('.board > svg rect')].map((e) => e.getBoundingClientRect()); return all.some((b) => b.top < 0 || b.bottom > h || b.left < 0 || b.right > w || field.some((q) => b.left < q.right - 1 && b.right > q.left + 1 && b.top < q.bottom - 1 && b.bottom > q.top + 1)); });
    if (hit) report.push(`${step} ${w}x${h}: INHALT BERÜHRT FELDER`);
    if (wide.length || over > (tv ? 1 : 130) || wraps.length) report.push(`${step} ${f.id} ${w}x${h}:${wide.length ? ' BREITE ' + [...new Set(wide)].join(',') : ''}${over > 1 ? ' HÖHE +' + over : ''}${wraps.length ? ' UMBRUCH ' + wraps.join(' | ') : ''}`); } f.style.cssText = old; };
  await Promise.all([...document.querySelectorAll('iframe')].map((f) => look(f, f.id === 'tv' ? tvs : sizes, f.id === 'tv')));
}
/** Spiel vom großen Bildschirm starten: auslosen lassen und warten, bis die erste Runde läuft. */
export async function start(look = async () => {}) {
  await press('tv', 'start'); await sleep(600); await look('Auslosen'); await until('Runde', () => game().phase === 'write', 12000);
}
// Unabhängige Nachrechnung der Laufleiste, absichtlich anders geschrieben als in game.js.
const PLATES = [[9, 4], [16, 5], [23, 3], [28, 5]];
export function expected(before, points) {
  const ids = Object.keys(before), now = {}; for (const id of ids) now[id] = before[id] + (points[id] || 0);
  if (ids.some((id) => now[id] >= 36)) return now;
  const back = ids.reduce((m, id) => Math.min(m, now[id]), 99), out = { ...now };
  for (const id of ids) if (now[id] === back) for (const [k, plus] of PLATES) if (before[id] <= k && now[id] >= k + 1) out[id] += plus;
  return out;
}
const CARD_AT = 'B r b g b r r g b r b b r g b r b r r g b r b r r g b r b r g b r b r b'.toLowerCase().split(' ');
/** Eine blaue oder rosa Runde. choose(Reihenfolge, Spieler, Nummer) bestimmt die Tipps; edit greift vor dem Vorlesen ein. */
export async function textRound({ look = async () => {}, card, solution = 'Weibliches Kaninchen', lies = LIES, edit, choose } = {}) {
  const g = game, m = g().master, all = phones(), pl = all.filter((i) => i !== m), before = { ...Object.fromEntries(all.map((id) => [id, 0])), ...g().pos };
  if (card) { await press(m, 'card:' + card); await sleep(40); } else card = g().card;
  for (const id of pl.slice(1)) { await fill(id, 'draft', lies[nameOf(id)]); await press(id, 'send'); }
  await fill(m, 'sol', solution); await press(m, 'mix'); await sleep(60); await look(card + ' schreiben');
  const live = pl.slice(1).every((id) => text(m).includes(lies[nameOf(id)]));
  await fill(pl[0], 'draft', lies[nameOf(pl[0])]); await press(pl[0], 'send'); await until('gesammelt', () => g().phase === 'check'); await sleep(60); await look(card + ' gemischt');
  if (edit) await edit(m);
  await press(m, 'read'); await until('lesen', () => g().phase === 'read');
  const n = g().n; for (let i = 0; i < n; i++) { await sleep(620); await press(m, 'reveal'); if (i === Math.min(3, n - 1)) await look(card + ' vorlesen'); }
  await sleep(620); await press(m, 'openVote'); await until('tippen', () => g().phase === 'vote');
  const order = Object.values(room().priv[g().rid].secret.order), pts = {}, add = (id, k) => { pts[id] = (pts[id] || 0) + k; };
  for (const [i, id] of pl.entries()) {
    const own = order.findIndex((x) => x.split('+').includes(id)); let k = choose ? choose(order, id, i) : (i * 3 + 1) % n; if (k === own) k = (k + 1) % n;
    if (order[k] === '*') add(id, 2); else for (const a of order[k].split('+')) add(a, 3);
    await press(id, 'pick:' + k); if (i === pl.length - 1) await look(card + ' tippen'); await press(id, 'vote');
  }
  await sleep(60); await press(m, 'resolve'); await until('Ergebnis', () => g().phase === 'result'); await sleep(60); await look(card + ' Ergebnis');
  const to = expected(before, pts);
  return { card, live, order, pts, punkte: all.every((id) => (g().result.pts?.[id]?.p || 0) === (pts[id] || 0)), felder: all.every((id) => g().pos[id] === to[id]), bonus: g().result.bonus || null, win: g().result.win || null };
}
/** Nach dem Ergebnis weiter: mit Spielfeld laufen erst die Figuren. Prüft auch die Farbe der nächsten Karte. */
export async function onward(look = async () => {}) {
  const g = game, m = g().master;
  if (g().opts.board) { await press(m, 'walk'); await until('Zug', () => g().phase === 'move'); await until('Figuren stehen', () => !win('tv').document.querySelector('.steps-list') || win('tv').document.querySelector('.inner h1'), 3000); await sleep(200); await look('Spielfeld'); }
  if (g().result.win) { await press(m, 'finish'); await until('Ende', () => g().phase === 'over'); return 'Ende'; }
  await press(m, 'next'); await until('neue Runde', () => g().phase === 'write');
  return g().card === { b: 'blau', r: 'rosa', g: 'gruen' }[CARD_AT[(g().pos[g().master] || 0) % 36]] ? 'Kartenfarbe passt' : 'KARTENFARBE FALSCH';
}
// Ein ganzes Spiel mit allen Bildschirmen: blau, rosa, grün, Ende. Punkte und Felder werden unabhängig nachgerechnet.
export async function tour(look = async () => {}) {
  const out = {}, g = game, all = phones(), long = Object.fromEntries(Object.entries(LIES).map(([k, v]) => [k, v + ', und zwar schon seit dem Jahr 1874 in ganz Bayern']));
  await setup(); await sleep(60); await look('Tisch'); await start(look); await look('Karte ziehen');
  out.start = g().card === 'blau' && all.includes(g().master) && all.every((id) => g().pos[id] === 0);
  for (const card of ['blau', 'rosa']) {
    const r = await textRound({ look, card, solution: card === 'blau' ? 'Weil die Schafe sonst vom Deich gefallen wären' : undefined, lies: card === 'blau' ? long : LIES });
    out[card] = r.live && r.punkte && r.felder ? 'stimmt' : r; out[card + ' danach'] = await onward(look);
  }
  const m = g().master, other = all.filter((id) => id !== m), before = { ...g().pos };
  await press(m, 'card:gruen'); await sleep(40); await look('grün vorlesen'); await press(m, 'openTruth'); await until('tf', () => g().phase === 'tf');
  await press(m, 'tf:1'); for (const id of other.slice(1)) await press(id, 'tf:0'); await sleep(60); await look('grün tippen'); await press(other[0], 'tf:0'); await until('det', () => g().phase === 'det'); await sleep(60); await look('Dekodierer');
  await press(m, 'truth:0'); await press(m, 'resolveTruth'); await until('Ergebnis', () => g().phase === 'result'); await sleep(60); await look('grün Ergebnis');
  const pts = Object.fromEntries(other.map((id) => [id, 2])), to = expected(before, pts);
  out.gruen = all.every((id) => (g().result.pts?.[id]?.p || 0) === (pts[id] || 0) && g().pos[id] === to[id]); out.gruenDanach = await onward(look);
  await press('tv', 'board'); await sleep(60); await look('Brett nachsehen'); await press('tv', 'board');
  await press('tv', 'menu'); await sleep(60); await look('Menü'); await press('tv', 'askEnd'); await press('tv', 'end'); await until('Ende', () => g().phase === 'over'); await sleep(60); await look('Ende');
  return out;
}

/** Spielt zufällig weiter, bis jemand im Ziel ist: mit Doppellügen, Zufallstreffern und Zahlenschildern. */
export async function marathon(max = 20) {
  const log = [], any = (a) => a[Math.floor(Math.random() * a.length)]; await setup(); await start();
  for (let i = 0; i < max; i++) {
    const lies = Object.fromEntries(phones().map((id, k) => [nameOf(id), `Lüge ${i}.${k} von jemandem`]));
    if (game().card === 'gruen') await press(game().master, 'card:' + any(['blau', 'rosa']));
    let extra = '';
    const r = await textRound({ lies, choose: (o) => (Math.random() < 0.45 ? o.indexOf('*') : Math.floor(Math.random() * o.length)), edit: async (m) => {
      const list = () => Object.values(room().priv[game().rid].secret.order).filter((x) => x !== '*');
      if (Math.random() < 0.6 && list().length > 2) { const [a, b] = list().sort(() => Math.random() - 0.5); await press(m, 'sel:' + a); await press(m, 'sel:' + b); await press(m, 'twin'); await press(m, 'keep:' + b); await sleep(40); extra += ' Doppellüge'; if (!list().includes(b + '+' + a)) throw new Error('Doppellüge fehlt'); }
      if (Math.random() < 0.5 && list().length > 2) { const x = any(list()); await press(m, 'sel:' + x); await press(m, 'hit:' + x); await sleep(40); extra += ' Zufallstreffer'; if (list().includes(x)) throw new Error('Zufallstreffer noch da'); }
    } });
    const bad = !(r.punkte && r.felder && r.live), next = await onward();
    log.push(`${i + 1}${bad ? ' FALSCH ' + JSON.stringify(r) : ' ok'}${extra}${r.bonus ? ' Schild ' + JSON.stringify(r.bonus) : ''} ${next}`);
    if (next === 'Ende') { const p = game().pos, best = Math.max(...Object.values(p)), w = phones().filter((id) => p[id] === best); log.push(`Sieger ${Object.values(game().result.win).sort().join() === w.sort().join() ? 'richtig' : 'FALSCH'}, Stand ${Object.values(p).join('/')}`); break; }
  }
  return log;
}
