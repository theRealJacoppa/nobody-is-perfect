// Ablauf: Zustand empfangen, Aktionen ausführen, Bildschirm zeichnen.
import { openStore } from './store.js';
import { JOIN, MAX_PLAYERS, MIN_PLAYERS, SOLUTION, MAX_TEXT, authors, fieldCard, places, seated, nextMaster, shuffle, newCode, score, scoreTruth, addTotals, walk } from './game.js';
import { morph } from './ui.js';
import { tvScreen } from './tv.js';
import { phoneScreen, homeScreen } from './phone.js';
import { sound, tvEvents } from './sound.js';

const S = { store: null, role: 'home', code: null, pub: undefined, priv: {}, ui: {}, online: true, uid: null };
const DAY = 864e5;
let subs = [], privSubs = [], privKey = '', leave = null, hiddenAt = 0, lastReveal = 0;
const room = (p = '') => `rooms/${S.code}${p && '/' + p}`;
const game = () => S.pub?.game || {};
const me = () => S.pub?.players?.[S.uid];
const isMaster = () => !!S.uid && game().master === S.uid;
const roundInfo = () => S.pub?.r?.[game().rid] || {};
const seats = () => seated(S.pub?.players).map(([id]) => id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const others = () => seated(S.pub?.players).filter(([id]) => id !== game().master);
const query = new URLSearchParams(location.search), mark = `nip-${query.get('als') || query.get('geraet') || ''}-`;
const saved = { get: (k) => { try { return localStorage.getItem(mark + k); } catch { return null; } }, set: (k, v) => { try { v === null ? localStorage.removeItem(mark + k) : localStorage.setItem(mark + k, v); } catch { /* privater Modus */ } } };

function toast(text) {
  const t = document.getElementById('toast'); t.textContent = text; t.className = 'show';
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.className = ''; }, 4000);
}

// ---------- Verbindung zum Raum
function enter(role, code) {
  subs.forEach((f) => f()); privSubs.forEach((f) => f()); leave?.(); leave = null;
  subs = []; privSubs = []; privKey = '';
  Object.assign(S, { role, code, pub: undefined, priv: {}, ui: { name: saved.get('name') || '', color: Number(saved.get('color') ?? -1), code: code || '' } });
  if (code) subs.push(S.store.on(room('pub'), (v) => {
    const before = S.pub; S.pub = v?.host ? v : null;
    if (S.pub?.game?.card === 'violett') S.pub.game.card = 'rosa'; // Spiele aus der ersten Fassung
    if (role === 'tv') {
      if (S.pub) saved.set('tvzeit', Date.now());
      for (const [name, arg] of tvEvents(before, S.pub)) sound.play(name, arg);
      if (before && before.game?.phase !== 'move' && game().phase === 'move') stroll();
    }
    onPub();
  }));
  render();
}
function onPub() {
  if (S.role === 'tv' && !S.pub) { saved.set('tv', null); go(''); return; }
  if (S.role === 'phone' && me() && !leave) leave = S.store.presence(room('pub/on/' + S.uid));
  if (S.role === 'phone' && !me() && leave) { leave(); leave = null; }
  if (S.role === 'phone' && me() && !document.hidden && S.pub.away?.[S.uid]) S.store.remove(room('pub/away/' + S.uid)).catch(() => {});
  if (S.role === 'phone') { pickFreeColor(); subscribePrivate(); auto(); }
  render();
}
function pickFreeColor() {
  const all = Object.entries(S.pub?.players || {}), mine = me();
  if (mine) {
    // Haben zwei im selben Moment dieselbe Farbe gewählt, weicht der Spätere aus.
    const clash = all.some(([id, p]) => id !== S.uid && p.color === mine.color && (p.seat < mine.seat || (p.seat === mine.seat && id < S.uid)));
    const free = [...Array(10).keys()].find((c) => !all.some(([, p]) => p.color === c));
    if (clash && free !== undefined) S.store.set(room(`pub/players/${S.uid}/color`), free).catch(() => {});
  } else if (S.ui.color < 0 || all.some(([, p]) => p.color === S.ui.color)) {
    S.ui.color = [...Array(10).keys()].find((c) => !all.some(([, p]) => p.color === c)) ?? 0;
  }
}
function subscribePrivate() {
  const g = game(), key = me() && g.rid ? `${g.rid}/${isMaster()}` : '';
  if (key === privKey) return;
  privKey = key; privSubs.forEach((f) => f()); privSubs = []; S.priv = {};
  Object.assign(S.ui, { draft: '', sol: '', edit: false, pick: null, truth: null, confirm: false, sel: [], twin: false });
  if (!key) return;
  const listen = (name, path) => privSubs.push(S.store.on(room(`priv/${g.rid}/${path}`), (v) => { S.priv[name] = v; auto(); render(); }));
  listen('vote', `votes/${S.uid}`);
  if (isMaster()) { listen('answers', 'answers'); listen('votes', 'votes'); listen('secret', 'secret'); }
  else { listen('answer', `answers/${S.uid}`); listen('mine', `mine/${S.uid}`); }
}
/** Der Spielleiter muss nicht warten: Sind alle fertig, geht es von selbst weiter. */
function auto() {
  const g = game();
  if (isMaster() && g.phase === 'tf' && allIn('voted', true)) act('lockTruth');
  if (isMaster() && g.phase === 'write' && g.card !== 'gruen' && !S.ui.edit && S.priv.secret?.sol && !S.priv.secret.order && others().length && allIn('done') && others().every(([id]) => S.priv.answers?.[id]?.t)) act('collect');
}
const allIn = (what, withMaster) => (withMaster ? seated(S.pub?.players) : others()).every(([id]) => roundInfo()[what]?.[id]);

function startRound(master, fresh = {}) {
  const g = game(), pos = fresh.pos || g.pos;
  // Die Farbe des Feldes, auf dem der Spielleiter steht, bestimmt die Karte.
  return S.store.update(room('pub/game'), { phase: 'write', rid: (g.rid || 0) + 1, round: g.round || 1, master, card: fieldCard(places(pos, seats())[master]), n: null, open: null, cur: null, result: null, ...fresh });
}
function publish(result, all) {
  const pts = Object.fromEntries(Object.entries(all).filter(([id]) => S.pub.players[id]));
  const from = places(game().pos, seats()), { to, bonus, win } = walk(from, pts, seats());
  return S.store.update(room('pub/game'), { phase: 'result', result: { ...result, pts, from, bonus, win }, pos: to, tot: addTotals(game().tot, pts) });
}
const stillHere = (votes) => Object.fromEntries(Object.entries(votes || {}).filter(([id]) => S.pub.players[id]));

// ---------- Aktionen
const actions = {
  async create() {
    const last = saved.get('tv');
    if (last) await S.store.remove(`rooms/${last}`).catch(() => {});
    for (let i = 0; i < 20; i++) {
      const code = newCode(), old = await S.store.get(`rooms/${code}/pub`);
      if (old && Date.now() - old.created < DAY) continue;
      if (old) await S.store.remove(`rooms/${code}`);
      await S.store.set(`rooms/${code}/pub`, { host: S.uid, created: Date.now(), game: { phase: 'lobby', rid: 0, round: 0, showAway: true, opts: { board: true, twin: true, hit: true } } });
      saved.set('tv', code); go('tv' + code); return;
    }
    toast('Gerade ist kein Spielcode frei. Versuch es gleich noch einmal.');
  },
  find() { /^\d{4}$/.test(S.ui.code) ? go(S.ui.code) : toast('Der Spielcode hat vier Ziffern.'); },
  home() { go(''); },
  resume() { go('tv' + saved.get('tv')); },
  async join() {
    const name = S.ui.name.trim().slice(0, 12), players = S.pub?.players || {};
    if (!name) return toast('Wie heißt du? Tipp deinen Namen ein.');
    if (Object.values(players).some((p) => p.name.toLowerCase() === name.toLowerCase())) return toast(`${name} sitzt schon am Tisch. Nimm einen anderen Namen oder entferne den alten Platz im Menü am großen Bildschirm.`);
    if (Object.keys(players).length >= MAX_PLAYERS) return toast('Der Tisch ist mit zehn Spielern voll.');
    saved.set('name', name); saved.set('color', S.ui.color);
    await S.store.set(room('pub/players/' + S.uid), { name, color: S.ui.color, seat: Date.now() });
    await S.store.claim(room('pub/game/master'), S.uid);
  },
  color(c) { S.ui.color = Number(c); },
  async up(id) {
    const ids = seated(S.pub.players), round = [...ids], i = round.findIndex(([x]) => x === id);
    if (i < 1) return;
    // Zwei Nachbarn tauschen: die Plätze werden danach fortlaufend neu vergeben.
    [round[i - 1], round[i]] = [round[i], round[i - 1]];
    await S.store.update(room('pub/players'), Object.fromEntries(round.map(([x], k) => [`${x}/seat`, k + 1])));
  },
  showAway() { return S.store.set(room('pub/game/showAway'), !game().showAway); },
  opt(k) { return S.store.set(room('pub/game/opts/' + k), game().opts?.[k] === false); },
  /** Der erste Spielleiter wird ausgelost: Das Licht läuft im Kreis und wird langsamer. */
  async start() {
    const ids = seats(), first = shuffle(ids)[0], steps = ids.length * Math.ceil(14 / ids.length) + ids.indexOf(first);
    if (ids.length < MIN_PLAYERS) return toast('Ihr müsst mindestens zu dritt sein.');
    if (S.ui.draw) return;
    const code = S.code, gone = () => S.code !== code || game().phase !== 'lobby';
    for (let i = 0; i <= steps; i++) { S.ui.draw = { hot: ids[i % ids.length] }; sound.play('tick'); render(); await sleep(70 + 330 * (i / steps) ** 4); if (gone()) return; }
    S.ui.draw = { hot: first, done: true }; sound.play('sign'); render(); await sleep(1900);
    if (gone()) return;
    S.ui.draw = null; const now = seats(); if (now.length < MIN_PLAYERS) return;
    await startRound(now.includes(first) ? first : now[0], { round: 1, tot: null, pos: Object.fromEntries(now.map((id) => [id, 0])) });
  },

  // Spielleiter: normale Runde
  card(k) { return S.store.set(room('pub/game/card'), k); },
  async mix() {
    const sol = S.ui.sol.trim().slice(0, MAX_TEXT);
    if (!sol) return toast('Tipp zuerst die richtige Antwort ein.');
    S.ui.edit = false; await S.store.update(room(`priv/${game().rid}/secret`), { sol });
  },
  editSol() { S.ui.sol = S.priv.secret.sol; S.ui.edit = true; },
  async collect() {
    const authors = others().map(([id]) => id).filter((id) => roundInfo().done?.[id] && S.priv.answers?.[id]?.t);
    if (!authors.length) return toast('Es ist noch keine Antwort da.');
    const order = shuffle([...authors, SOLUTION]); S.priv.secret = { ...S.priv.secret, order };
    await S.store.update(room(), { [`priv/${game().rid}/secret/order`]: order, 'pub/game/phase': 'check' });
  },
  // Ähnliche Antworten: Antippen wählt aus, höchstens zwei zugleich.
  sel(x) { const s = S.ui.sel || []; S.ui.twin = false; S.ui.sel = s.includes(x) ? s.filter((y) => y !== x) : [...s, x].slice(-2); },
  twin() { S.ui.twin = true; },
  twin0() { Object.assign(S.ui, { sel: [], twin: false }); },
  /** Doppellüge: Beide teilen sich einen Buchstaben, vorgelesen wird die gewählte Fassung. */
  keep(x) {
    const order = S.priv.secret.order, other = S.ui.sel.find((y) => y !== x); if (!order.includes(x) || !order.includes(other)) return;
    Object.assign(S.ui, { sel: [], twin: false });
    return S.store.set(room(`priv/${game().rid}/secret/order`), order.filter((y) => y !== other).map((y) => (y === x ? x + JOIN + other : y)));
  },
  split(x) { S.ui.sel = []; return S.store.set(room(`priv/${game().rid}/secret/order`), S.priv.secret.order.flatMap((y) => (y === x ? authors(y) : [y]))); },
  /** Zufallstreffer: Die Antwort trifft die Lösung und kommt aus dem Spiel. */
  hit(x) {
    const { order, hits } = S.priv.secret, rest = order.filter((y) => y !== x);
    if (rest.length < 2) return toast('Dann bliebe nur noch die Lösung übrig.');
    S.ui.sel = []; return S.store.update(room(`priv/${game().rid}/secret`), { order: rest, hits: { ...hits, ...Object.fromEntries(authors(x).map((id) => [id, true])) } });
  },
  unhit(id) { const { order, hits } = S.priv.secret; return S.store.update(room(`priv/${game().rid}/secret`), { order: [...order, id], hits: { ...hits, [id]: null } }); },
  async read() {
    const order = S.priv.secret.order, mine = {}; S.ui.sel = [];
    order.forEach((x, i) => { if (x !== SOLUTION) for (const id of authors(x)) mine[id] = i; });
    await S.store.update(room(), { [`priv/${game().rid}/mine`]: mine, 'pub/game/n': order.length, 'pub/game/open': null, 'pub/game/cur': null, 'pub/game/phase': 'read' });
  },
  async reveal() {
    if (Date.now() - lastReveal < 600) return; // ein Doppeltipp soll keine Antwort überspringen
    lastReveal = Date.now();
    const i = (game().open || []).length, id = S.priv.secret.order[i]; if (id === undefined) return;
    await S.store.update(room('pub/game'), { [`open/${i}`]: id === SOLUTION ? S.priv.secret.sol : S.priv.answers[authors(id)[0]].t, cur: i });
  },
  openVote() { if (Date.now() - lastReveal < 600) return; return S.store.update(room('pub/game'), { phase: 'vote', cur: null }); },
  async resolve() {
    const order = S.priv.secret.order, votes = stillHere(S.priv.votes); delete votes[S.uid];
    await publish({ right: order.indexOf(SOLUTION), order, votes, hits: S.priv.secret.hits || null }, score(order, votes));
  },
  // Spielleiter: grüne Karte
  openTruth() { return S.store.set(room('pub/game/phase'), 'tf'); },
  lockTruth() { return S.store.set(room('pub/game/phase'), 'det'); },
  truth(v) { S.ui.truth = v === '1'; },
  async resolveTruth() {
    if (S.ui.truth == null) return toast('Was sagt der Dekodierer: wahr oder unwahr?');
    const votes = stillHere(S.priv.votes); await publish({ truth: S.ui.truth, votes }, scoreTruth(S.ui.truth, votes));
  },
  walk() { return S.store.set(room('pub/game/phase'), 'move'); },
  finish() { return S.store.set(room('pub/game/phase'), 'over'); },
  next() { return startRound(nextMaster(S.pub.players, S.uid), { round: game().round + 1 }); },
  askEnd() { S.ui.confirm = !S.ui.confirm; },
  end() { S.ui.menu = false; return S.store.update(room('pub/game'), { phase: 'over' }); },

  // Spieler
  async send() {
    const t = S.ui.draft.trim().replace(/\s+/g, ' ').slice(0, MAX_TEXT), rid = game().rid;
    if (!t) return toast('Schreib erst eine Antwort.');
    S.ui.edit = false; await S.store.set(room(`priv/${rid}/answers/${S.uid}`), { t }); await S.store.set(room(`pub/r/${rid}/done/${S.uid}`), true); S.ui.draft = '';
  },
  async edit() { S.ui.draft = S.priv.answer.t; S.ui.edit = true; await S.store.remove(room(`pub/r/${game().rid}/done/${S.uid}`)); },
  pick(i) { S.ui.pick = Number(i); },
  async vote() {
    if (S.ui.pick == null) return toast('Such dir zuerst einen Buchstaben aus.');
    await S.store.set(room(`priv/${game().rid}/votes/${S.uid}`), S.ui.pick); await S.store.set(room(`pub/r/${game().rid}/voted/${S.uid}`), true);
  },
  async unvote() { S.ui.pick = S.priv.vote; await S.store.remove(room(`pub/r/${game().rid}/voted/${S.uid}`)); await S.store.remove(room(`priv/${game().rid}/votes/${S.uid}`)); },
  async tf(v) {
    if (game().phase !== 'tf') return;
    await S.store.set(room(`priv/${game().rid}/votes/${S.uid}`), v === '1'); await S.store.set(room(`pub/r/${game().rid}/voted/${S.uid}`), true);
  },

  // Großer Bildschirm
  board() { S.ui.board = !S.ui.board; S.ui.menu = false; },
  shift(arg) { const [id, n] = arg.split(':'), p = places(game().pos, seats())[id]; return S.store.set(room('pub/game/pos/' + id), Math.max(0, p + Number(n))); },
  enterAt(arg) { const [id, how] = arg.split(':'); return S.store.set(room('pub/game/pos/' + id), how === 'start' ? 0 : places(game().pos, seats())[id]); },
  menu() { S.ui.board = false; S.ui.menu = !S.ui.menu; S.ui.confirm = false; S.ui.kick = null; },
  askKick(id) { S.ui.kick = id; },
  async makeMaster(id) { S.ui.menu = false; await (game().phase === 'lobby' ? S.store.set(room('pub/game/master'), id) : startRound(id)); },
  async kick(id) {
    const players = { ...S.pub.players }, wasMaster = game().master === id, next = nextMaster(players, id); delete players[id];
    if (wasMaster) { if (game().phase === 'lobby' || next === id) await S.store.set(room('pub/game/master'), next === id ? null : next); else if (game().phase !== 'over') await startRound(next); }
    await S.store.update(room('pub'), { [`players/${id}`]: null, [`on/${id}`]: null, [`game/pos/${id}`]: null });
  },
  again() { return S.store.update(room('pub/game'), { phase: 'lobby', pos: null, tot: null, round: 0, card: null, n: null, open: null, cur: null, result: null }); },
  async quit() { await S.store.remove(room()); saved.set('tv', null); go(''); },
  sound() {
    const silent = !sound.running; sound.on = silent || !sound.on; saved.set('ton', sound.on ? null : 'aus');
    if (sound.on) setTimeout(() => sound.play('go'), 150);
  },
  full() { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}); },
};
async function act(name, arg) {
  try { await actions[name]?.(arg); } catch (e) { console.error(name, e); toast(/permission/i.test(`${e.code} ${e.message}`) ? 'Die Datenbank hat das abgelehnt. Sind die Regeln in Firebase eingetragen?' : 'Das hat nicht geklappt. Prüf die Internetverbindung und versuch es noch einmal.'); }
  render();
}

// ---------- Großer Bildschirm: Figuren laufen, Plätze ziehen
async function stroll() {
  const g = game(), end = places(g.pos, seats()), at = { ...end, ...g.result?.from }, bonus = g.result?.bonus || {}, ids = Object.keys(end);
  const gone = () => game().rid !== g.rid || game().phase !== 'move', far = Math.max(1, ...ids.map((id) => end[id] - at[id])), pace = Math.max(130, Math.min(380, 3600 / far));
  const run = async (goal) => { for (let n = 0; ids.some((id) => at[id] < goal(id)); n++) { for (const id of ids) if (at[id] < goal(id)) at[id]++; S.ui.at = { ...at }; sound.play('step', n); render(); await sleep(pace); if (gone()) return; } };
  S.ui.at = { ...at }; S.ui.sign = false; render(); await sleep(1100);
  if (!gone()) await run((id) => end[id] - (bonus[id] || 0));
  if (!gone() && Object.keys(bonus).length) { S.ui.sign = true; sound.play('sign'); render(); await sleep(1500); if (!gone()) await run((id) => end[id]); }
  S.ui.at = null; S.ui.sign = false; if (!gone() && Object.keys(g.result?.pts || {}).length) sound.play(g.result.win ? 'win' : 'land'); render();
}
/** Gesichter im Kreis umsetzen: Die anderen rücken schon beim Ziehen auf. */
const ringSpot = (e) => { const r = document.querySelector('.ring')?.getBoundingClientRect(); return r && { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 }; };
document.addEventListener('pointerdown', (e) => {
  const id = e.target.closest?.('[data-drag]')?.dataset.drag; if (!id || S.role !== 'tv' || S.ui.draw || e.button) return;
  e.preventDefault(); S.ui.drag = { id, order: seats(), ...ringSpot(e) }; sound.play('lift'); render();
});
document.addEventListener('pointermove', (e) => {
  const d = S.ui.drag, p = d && ringSpot(e); if (!p) return;
  const n = d.order.length, slot = Math.round(((Math.atan2(p.y - 50, p.x - 50) * 180) / Math.PI + 450) / (360 / n)) % n, rest = seats().filter((x) => x !== d.id);
  rest.splice(slot, 0, d.id); if (String(rest) !== String(d.order)) sound.play('tick'); S.ui.drag = { ...d, ...p, order: rest }; render();
});
const drop = (e) => {
  const d = S.ui.drag; if (!d) return; S.ui.drag = null;
  if (e.type === 'pointerup' && String(d.order) !== String(seats())) {
    const ids = d.order.filter((id) => S.pub.players[id]); ids.forEach((id, i) => { S.pub.players[id].seat = i + 1; }); sound.play('again');
    S.store.update(room('pub/players'), Object.fromEntries(ids.map((id, i) => [`${id}/seat`, i + 1]))).catch(() => toast('Das hat nicht geklappt. Prüf die Internetverbindung.'));
  }
  render();
};
document.addEventListener('pointerup', drop); document.addEventListener('pointercancel', drop);

// ---------- Anzeige
function render() {
  const view = { S, g: game(), me: me(), master: isMaster(), info: roundInfo(), others: others(), all: seated(S.pub?.players), lastTv: S.role === 'home' && saved.get('tv'), sound: sound.on && sound.running, opt: (k) => game().opts?.[k] !== false };
  const root = document.documentElement, tv = S.role === 'tv';
  root.className = tv ? 'tv' : 'phone'; root.dataset.card = (S.role !== 'home' && S.pub && game().phase !== 'lobby' && !['over', 'move'].includes(game().phase) && game().card) || 'keine';
  morph(document.getElementById('app'), (S.online ? '' : '<div class="offline" role="alert">Keine Verbindung. Ich versuche es weiter …</div>') + (S.role === 'home' ? homeScreen(view) : tv ? tvScreen(view) : phoneScreen(view)));
  fit();
}
/** Hält Texte mit data-one in einer Zeile: Sie werden kleiner statt umzubrechen, höchstens bis zum angegebenen Anteil. */
function fitLines() {
  const all = [...document.querySelectorAll('[data-one]')];
  for (const el of all) { el.style.fontSize = ''; el.style.whiteSpace = 'nowrap'; }
  const jobs = all.map((el) => [el, el.clientWidth / el.scrollWidth, parseFloat(getComputedStyle(el).fontSize), Number(el.dataset.one) || 0.6]);
  for (const [el, room, size, least] of jobs) {
    if (room >= 1) continue;
    el.style.fontSize = `${size * Math.max(least, room * 0.985)}px`;
    if (room * 0.985 < least) el.style.whiteSpace = '';
  }
}
/** Großer Bildschirm: Reicht die Höhe nicht, wird alles gleichmäßig kleiner statt abgeschnitten. */
function fit() {
  const root = document.documentElement, main = document.querySelector('main'); root.style.removeProperty('--fit');
  if (S.role !== 'tv' || !main) return;
  fitLines();
  for (let f = 0.96; f > 0.6 && main.offsetHeight > innerHeight + 1; f -= 0.04) { root.style.setProperty('--fit', f); fitLines(); }
}
/** Knöpfe auf dem großen Bildschirm. Was das Spiel selbst verändert, meldet schon tvEvents. */
const tapSound = (name, arg, on) => ({ create: ['hello'], resume: ['hello'], quit: ['bye'], menu: ['panel', S.ui.menu], board: ['panel', S.ui.board], opt: ['toggle', on], showAway: ['toggle', on], shift: ['step', arg[1] > 0 ? 6 : 1], enterAt: ['land'], up: ['again'], askKick: ['tap'], askEnd: ['tap'], full: ['tap'] })[name];
addEventListener('resize', fit); document.fonts?.ready.then(fit);
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-do]'); if (!b || b.disabled) return;
  const [name, ...arg] = b.dataset.do.split(':'), big = S.role === 'tv' || name === 'create' || name === 'resume', on = b.getAttribute('aria-checked') !== 'true';
  act(name, arg.join(':')); keepAwake();
  if (big) { sound.unlock(render); const t = tapSound(name, arg, on); if (t) sound.soon(...t); }
});
document.addEventListener('input', (e) => { const f = e.target.dataset.field; if (!f) return; if (f === 'code') e.target.value = e.target.value.replace(/\D/g, ''); S.ui[f] = e.target.value; render(); });
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || !e.target.dataset?.enter) return;
  e.preventDefault(); e.target.blur(); act(e.target.dataset.enter);
});

// ---------- Bildschirm wach halten, Verlassen der App bemerken
let lock = null;
async function keepAwake() { if (S.role === 'home' || document.hidden || (lock && !lock.released)) return; try { lock = await navigator.wakeLock?.request('screen'); } catch { /* nicht unterstützt */ } }
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { keepAwake(); if (S.role === 'tv' && sound.on && !sound.running) sound.unlock(render); }
  if (!document.hidden && S.role !== 'phone' && S.store) tidy().then(render).catch(() => {});
  if (S.role !== 'phone' || !me()) return;
  const watched = ['write', 'check', 'vote', 'tf'].includes(game().phase) && !isMaster();
  if (document.hidden) { hiddenAt = watched ? Date.now() : 0; if (watched) S.store.set(room('pub/away/' + S.uid), true).catch(() => {}); return; }
  S.store.remove(room('pub/away/' + S.uid)).catch(() => {});
  if (hiddenAt && Date.now() - hiddenAt > 1500) S.store.set(room(`pub/r/${game().rid}/gone/${S.uid}`), true).catch(() => {});
});

// ---------- Start
/** Vergessene Spiele: Hat sich im letzten Spiel dieses Bildschirms seit über einem Tag nichts getan, wird es beim Öffnen gelöscht. */
async function tidy() {
  const code = saved.get('tv'), old = (t) => Date.now() - (Number(t) || 0) > DAY; if (!code || !old(saved.get('tvzeit'))) return;
  const pub = await S.store.get(`rooms/${code}/pub`), mine = pub?.host === S.uid;
  if (mine && !old(pub.created)) return;
  if (mine) await S.store.remove(`rooms/${code}`);
  if (saved.get('tv') === code) { saved.set('tv', null); saved.set('tvzeit', null); } // sonst gehört der Code inzwischen einer anderen Runde
}
function go(hash) { if (location.hash.slice(1) !== hash) { history.replaceState(null, '', location.pathname + location.search + (hash ? '#' + hash : '')); } route(); }
function route() {
  const m = location.hash.match(/^#(tv)?(\d{4})$/);
  enter(m ? (m[1] ? 'tv' : 'phone') : 'home', m ? m[2] : null); keepAwake();
}
addEventListener('hashchange', route);
sound.on = saved.get('ton') !== 'aus';
try {
  S.store = await openStore(); S.uid = S.store.uid;
  S.store.connected((on) => { clearTimeout(render.t); if (on) { S.online = true; render(); } else render.t = setTimeout(() => { S.online = false; render(); }, 3000); });
  await Promise.race([tidy().catch(() => {}), sleep(4000)]); // klappt es nicht, dann beim nächsten Mal
  route();
} catch (e) {
  console.error(e);
  const why = /databaseURL/.test(e.message) ? 'In config.js fehlt die Zeile databaseURL.'
    : /operation|configuration-not-found/.test(e.code) ? 'In Firebase ist die anonyme Anmeldung noch nicht eingeschaltet.'
    : /api-key/.test(e.code) ? 'Der apiKey in config.js stimmt nicht.' : 'Prüf dein Internet und lade die Seite neu.';
  document.getElementById('app').innerHTML = '<main class="screen"><h1 class="display">Keine Verbindung</h1><p>Das Spiel konnte sich nicht anmelden. ' + why + '</p></main>';
}
