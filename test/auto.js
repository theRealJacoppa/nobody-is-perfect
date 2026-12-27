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

export async function setup() {
  await press('tv', 'create'); const code = await until('Code', () => win('tv').location.hash.slice(3));
  for (const [i, id] of phones().entries()) { await fill(id, 'code', code); await press(id, 'find'); await fill(id, 'name', names[i]); await press(id, 'join'); await until('Platz', () => room().pub.players?.[id]); await sleep(5); }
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
  const m = game().master; await press(m, 'openVote'); await until('Tippen', () => game().phase === 'vote');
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
    if (wide.length || over > (tv ? 1 : 130) || wraps.length) report.push(`${step} ${f.id} ${w}x${h}:${wide.length ? ' BREITE ' + [...new Set(wide)].join(',') : ''}${over > 1 ? ' HÖHE +' + over : ''}${wraps.length ? ' UMBRUCH ' + wraps.join(' | ') : ''}`); } f.style.cssText = old; };
  await Promise.all([...document.querySelectorAll('iframe')].map((f) => look(f, f.id === 'tv' ? tvs : sizes, f.id === 'tv')));
}
// Ein ganzes Spiel mit allen Bildschirmen: violett, grün, Ende. Punkte werden unabhängig nachgerechnet.
export async function tour(look = async () => {}) {
  const out = {}, g = game, all = phones();
  await setup(); await sleep(60); await look('Tisch');
  const first = g().master; await press(first, 'start'); await until('Runde', () => g().phase === 'write'); await look('Karte ziehen');
  for (const card of ['violett', 'blau']) {
    const m = g().master, pl = all.filter((i) => i !== m);
    await press(m, 'card:' + card); await sleep(40);
    for (const id of pl.slice(1)) { await fill(id, 'draft', card === 'blau' ? LIES[nameOf(id)] + ', und zwar schon seit dem Jahr 1874 in ganz Bayern' : LIES[nameOf(id)]); await press(id, 'send'); }
    await fill(m, 'sol', card === 'blau' ? 'Weil die Schafe sonst vom Deich gefallen wären' : 'Weibliches Kaninchen'); await press(m, 'mix'); await sleep(60); await look(card + ' schreiben');
    out[card + ' live'] = pl.slice(1).filter((id) => text(m).includes(LIES[nameOf(id)])).length + ' von ' + (pl.length - 1);
    await fill(pl[0], 'draft', LIES[nameOf(pl[0])]); await press(pl[0], 'send'); await until('gesammelt', () => g().phase === 'check'); await sleep(60); await look(card + ' gemischt');
    await press(m, 'read'); await until('lesen', () => g().phase === 'read');
    const n = g().n; for (let i = 0; i < n; i++) { await sleep(620); await press(m, 'reveal'); if (i === 3) await look(card + ' vorlesen'); }
    await press(m, 'openVote'); await until('tippen', () => g().phase === 'vote');
    const order = Object.values(room().priv[g().rid].secret.order), exp = {};
    for (const [i, id] of pl.entries()) { let k = (i * 3 + 1) % n; if (order[k] === id) k = (k + 1) % n; const a = order[k]; exp[a === '*' ? id : a] = (exp[a === '*' ? id : a] || 0) + (a === '*' ? 2 : 3); await press(id, 'pick:' + k); if (i === pl.length - 1) await look(card + ' tippen'); await press(id, 'vote'); }
    await sleep(60); await press(m, 'resolve'); await until('Ergebnis', () => g().phase === 'result'); await sleep(60); await look(card + ' Ergebnis');
    out[card] = all.every((id) => (g().result.pts?.[id]?.p || 0) === (exp[id] || 0)); await press(m, 'next'); await until('neu', () => g().phase === 'write');
  }
  const m = g().master; await press(m, 'card:gruen'); await sleep(40); await look('grün vorlesen'); await press(m, 'openTruth'); await until('tf', () => g().phase === 'tf');
  for (const id of all.slice(1)) await press(id, 'tf:' + (id === m ? 1 : 0)); await sleep(60); await look('grün tippen'); await press(all[0], 'tf:0'); await until('det', () => g().phase === 'det'); await sleep(60); await look('Detektor');
  await press(m, 'truth:0'); await press(m, 'resolveTruth'); await until('Ergebnis', () => g().phase === 'result'); await sleep(60); await look('grün Ergebnis');
  out.gruen = all.every((id) => (g().result.pts?.[id]?.p || 0) === (id === m ? 0 : 2));
  await press(m, 'askEnd'); await press(m, 'end'); await until('Ende', () => g().phase === 'over'); await sleep(60); await look('Ende');
  return out;
}
