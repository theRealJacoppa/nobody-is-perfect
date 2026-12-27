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
export async function press(id, action) { const b = await until(`${id} ${action}`, () => { const x = win(id).document.querySelector(`[data-do="${action}"]`); return x && !x.disabled && x; }); b.click(); await sleep(15); }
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

// Misst auf jedem Bildschirm, ob etwas übersteht: Breite nie, Höhe nur als Hinweis.
export const report = [];
export async function measure(step, sizes = [[375, 553], [390, 664], [430, 740]], tvs = [[1024, 768], [1180, 820], [1366, 1024], [1920, 1080], [1280, 640]]) {
  const look = async (f, list) => { const old = f.style.cssText; for (const [w, h] of list) { f.style.cssText = `display:block;position:fixed;left:-9999px;width:${w}px;height:${h}px;transform:none`; await sleep(60); const d = f.contentWindow.document, r = d.documentElement; const wide = [...d.querySelectorAll('#app *')].filter((e) => !e.closest('svg') && e.getClientRects().length && (e.getBoundingClientRect().right > w + 1 || e.getBoundingClientRect().left < -1 || (e.scrollWidth > e.clientWidth + 1 && e.clientWidth && getComputedStyle(e).display !== 'inline'))).map((e) => e.className || e.tagName);
    const over = r.scrollHeight - h; if (wide.length || over > 1) report.push(`${step} ${f.id} ${w}x${h}: ${wide.length ? 'BREITE ' + [...new Set(wide)].join(',') + ' ' : ''}${over > 1 ? 'höher um ' + over : ''}`); } f.style.cssText = old; };
  for (const f of document.querySelectorAll('iframe')) await look(f, f.id === 'tv' ? tvs : sizes);
}
