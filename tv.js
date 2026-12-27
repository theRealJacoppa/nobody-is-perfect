// Großer Bildschirm (iPad oder Laptop in der Tischmitte).
import { LETTERS, MIN_PLAYERS, SOLUTION, authors, nextMaster } from './game.js';
import { boardSheet, moveScreen, standing, where } from './board.js';
import { qrPath } from './qr.js';
import { CARDS, COLORS, esc, face, fan, icon, list, tileColor } from './ui.js';

const who = (v) => (id) => v.S.pub.players?.[id] || { name: 'jemand', color: 9 };
const address = () => location.origin + location.pathname.replace(/index\.html$/, '');
const badge = (g) => (g.card ? `<span class="badge"><i style="background:${CARDS[g.card].color}"></i>${CARDS[g.card].title}${g.phase !== 'write' ? ': ' + CARDS[g.card].cat : ''}</span>` : '<span class="badge"><i></i>Neue Karte</span>');
const top = (v) => `<div class="top">${badge(v.g)}<span class="round">Runde ${v.g.round}, Spielmacher <strong>${esc(who(v)(v.g.master).name)}</strong>${face(who(v)(v.g.master).color, 48)}</span></div>`;

export function tvScreen(v) {
  const { S, g } = v;
  if (!S.pub) return '<main class="tvs"><h1 class="display h-l">Einen Moment …</h1></main>';
  const body = { lobby, write: stage, check: stage, read, vote, tf: stage, det: stage, move: moveScreen, result: g.result && 'truth' in g.result ? truthResult : result, over }[g.phase] || lobby;
  return `<main class="tvs p-${g.phase}" data-k="${body === stage ? 'stage' : g.phase}${g.rid}">${body(v)}</main>
${['lobby', 'move'].includes(g.phase) ? '' : `<button type="button" class="board-btn" data-do="board" aria-label="Spielfeld zeigen">${icon.board}</button>`}
<button type="button" class="sound-btn" data-do="sound" aria-label="${v.sound ? 'Ton ausschalten' : 'Ton einschalten'}">${v.sound ? icon.soundOn : icon.soundOff}</button>
<button type="button" class="menu-btn" data-do="menu" aria-label="Menü">${icon.menu}</button>${S.ui.menu ? menu(v) : S.ui.board ? boardSheet(v) : late(v)}`;
}

/** Kreis im Uhrzeigersinn. Er endet genau links, dort zeigt die Spitze senkrecht nach oben und sitzt mittig auf der Bahn. */
const circle = '<svg aria-hidden="true" viewBox="0 0 100 100"><circle cx="50" cy="50" r="29" class="disc"></circle><path class="way dots" d="M50 24A26 26 0 1 1 24.08 52"></path><path class="way" d="M21 52.6L24 49L27 52.6"></path></svg>';
function lobby(v) {
  const { S, all } = v, url = `${address()}#${S.code}`, qr = qrPath(url), n = all.length, drag = S.ui.drag, draw = S.ui.draw, ids = drag ? drag.order : all.map(([id]) => id), places = Math.max(n, MIN_PLAYERS);
  const spot = (i) => { const a = ((-90 + (360 / places) * i) * Math.PI) / 180; return [50 + 41 * Math.cos(a), 50 + 41 * Math.sin(a)]; };
  const style = ([x, y]) => `style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%"`;
  const seat = ([id, p]) => `<div class="seat${drag?.id === id ? ' held' : ''}${draw?.hot === id ? (draw.done ? ' hot first' : ' hot') : ''}" data-k="${id}" data-drag="${id}" ${style(drag?.id === id && drag.x != null ? [drag.x, drag.y] : spot(ids.indexOf(id)))}>${face(p.color, 72)}<span class="name">${esc(p.name)}</span></div>`;
  const seats = [...all].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(seat).join('') + Array.from({ length: places - n }, (_, i) => `<div class="seat empty" data-k="frei${n + i}" ${style(spot(n + i))}><i></i></div>`).join('');
  const toggle = (on, action, t) => `<button type="button" class="switch" role="switch" aria-checked="${on}" data-do="${action}"><span data-one=".7">${t}</span><i></i></button>`;
  const centre = draw ? `<b class="display lot" data-k="${draw.done ? 'fertig' : 'los'}" data-one=".45">${draw.done ? `${esc(who(v)(draw.hot).name)}<br>fängt an!` : 'Wer<br>fängt an?'}</b>`
    : `<span class="display" data-k="${n}">${n}</span><span>am Tisch</span><button type="button" class="cta" data-do="start" ${n < MIN_PLAYERS ? 'disabled' : ''}>${n < MIN_PLAYERS ? 'Ab drei geht’s los' : 'Spiel starten'}</button>`;
  return `<div class="lobby-grid"><div class="invite"><h1 class="display title">Nobody<br>is perfect</h1>
<div class="join"><svg class="qr" role="img" aria-label="QR-Code zum Mitspielen" viewBox="-3 -3 ${qr.size + 6} ${qr.size + 6}" shape-rendering="crispEdges"><path d="${qr.d}"></path></svg><div class="codebox"><span>Scannen oder Code</span><b class="display">${S.code}</b><span data-one=".5">${S.store.demo ? `<a target="_blank" rel="noopener" href="?als=handy${n + 1}#${S.code}">Mitspieler in neuem Tab</a>` : esc(address().replace(/^https?:\/\//, '').replace(/\/$/, ''))}</span></div></div>
<div class="switches">${toggle(v.opt('board'), 'opt:board', 'Spielfeld zeigen')}${toggle(v.opt('twin'), 'opt:twin', 'Doppellüge')}${toggle(v.opt('hit'), 'opt:hit', 'Zufallstreffer')}${toggle(!!v.g.showAway, 'showAway', 'App verlassen melden')}</div></div>
<div class="ring">${circle}<div class="count">${centre}</div>${seats}${n > 1 && !draw ? '<p class="mute drag-hint">Gesichter ziehen, bis ihr so sitzt</p>' : ''}</div></div>`;
}
/** Wer mitten im Spiel dazukommt: Am großen Bildschirm wählen, wo die Figur startet. */
function late(v) {
  const { g, all } = v; if (['lobby', 'over'].includes(g.phase) || !g.pos) return '';
  const [id, p] = all.find(([x]) => g.pos[x] == null) || []; if (!id || !standing(v)[id]) return ''; // Letzter steht noch am Start: nichts zu wählen
  return `<div class="newbie" data-k="${id}">${face(p.color, 52)}<b>${esc(p.name)} steigt ein</b><button type="button" class="cta" data-do="enterAt:${id}:last">Beim Letzten (${where(standing(v)[id])})</button><button type="button" class="ghost" data-do="enterAt:${id}:start">Am Start</button></div>`;
}

function state(v, id, busy) {
  const { S, g, info } = v;
  if (S.pub.on && !S.pub.on[id]) return 'nicht verbunden';
  if (g.showAway && S.pub.away?.[id]) return 'gerade weg';
  if (g.showAway && info.gone?.[id]) return 'war kurz weg';
  return busy;
}
/** Gemeinsamer Aufbau für Schreiben, Mischen und die grüne Karte: Titel, Kartenfächer, darunter alle Leute. */
function stage(v) {
  const { g, info, others, all } = v, name = esc(who(v)(g.master).name), c = CARDS[g.card], green = g.card === 'gruen';
  const [title, say, mood] = g.phase === 'check' ? ['Alles eingesammelt', `${name} mischt.`, 'shuffle']
    : g.phase === 'tf' ? [c.cat, 'Tippt jetzt am Handy.']
    : g.phase === 'det' ? [c.cat, `${name} schaut in den Dekodierer.`]
    : !c ? ['Welche Karte kommt?', `${name} zieht eine Karte.`] : [c.cat, `${name} zieht eine ${c.adj} Karte.`];
  const people = green ? all : others, voting = g.phase === 'tf' || g.phase === 'det', idle = !c || (green && !voting);
  const ready = (id) => !idle && !!(voting ? info.voted : info.done)?.[id], n = people.filter(([id]) => ready(id)).length;
  const busy = (id) => (idle ? (id === g.master ? 'liest vor' : c ? 'hört zu' : 'wartet') : state(v, id, voting ? 'überlegt noch' : 'schreibt noch'));
  const label = idle ? 'Gleich geht es los' : `<b data-k="${n}">${n}</b> von ${people.length} ${voting ? 'haben getippt' : people.length === 1 ? 'Antwort ist da' : 'Antworten sind da'}`;
  return `${top(v)}<div class="hero"><div><h1 class="display h-xl" data-k="${title}" data-one=".5">${title}</h1><div class="say" data-k="${say}"><p data-one=".6">${say}</p></div></div>${fan(g.card, mood)}</div>
<div class="writers"><p>${label}</p><ul>${people.map(([id, p]) => `<li data-k="${id}" class="${ready(id) ? 'done' : idle ? '' : 'busy'}">${face(p.color, 64)}<b data-one=".6">${esc(p.name)}</b><span data-one=".7">${ready(id) ? 'fertig' : busy(id)}</span></li>`).join('')}</ul></div>`;
}

function answers(v, total) {
  const open = v.g.open || [], half = Math.ceil(total / 2);
  const row = (i) => {
    if (i >= open.length) return `<li class="hidden"><span class="display">${LETTERS[i]}</span></li>`;
    const now = v.g.phase === 'read' && i === v.g.cur;
    return `<li class="${now ? 'now' : 'open'}" data-l="${LETTERS[i]}"><span class="tile" ${now ? '' : `style="background:${tileColor(i)}"`}>${LETTERS[i]}</span><span class="t" data-one=".72">${esc(open[i])}</span></li>`;
  };
  const col = (a, b) => `<ul>${Array.from({ length: b - a }, (_, k) => row(a + k)).join('')}</ul>`;
  return `<div class="answers">${col(0, half)}${col(half, total)}</div>`;
}
function read(v) {
  const n = (v.g.open || []).length;
  return `${top(v)}<div class="head"><h1 class="display h-m" data-one=".6">${esc(who(v)(v.g.master).name)} liest vor</h1><p>${n} von ${v.g.n} aufgedeckt</p></div>${answers(v, v.g.n)}`;
}
function chips(v, people) {
  const done = people.filter(([id]) => v.info.voted?.[id]).length;
  return `<div class="chips"><b>${done} von ${people.length} getippt</b><ul>${people.map(([id, p]) => {
    const ok = v.info.voted?.[id], st = ok ? '' : state(v, id, '');
    return `<li data-k="${id}" class="${ok ? 'done' : ''}">${face(p.color, 36)}${esc(p.name)}${st ? `<small>${st}</small>` : ''}</li>`;
  }).join('')}</ul></div>`;
}
const vote = (v) => `<div class="head"><h1 class="display h-m" data-one=".6">Welche Antwort stimmt?</h1><p>Tippt jetzt am Handy</p></div>${answers(v, v.g.n)}${chips(v, v.others)}`;

const signs = (v) => v.g.result.bonus || {};
function moves(v) {
  const { g, S } = v, pts = g.result.pts || {}, plus = signs(v), next = who(v)(nextMaster(S.pub.players || {}, g.master)), sum = (id) => pts[id].p + (plus[id] || 0);
  const move = Object.keys(pts).filter((id) => S.pub.players?.[id]).sort((a, b) => sum(b) - sum(a)), win = (g.result.win || []).filter((id) => S.pub.players?.[id]), tell = !v.opt('board');
  const why = (id) => [pts[id].r && 'richtig', pts[id].f && `${pts[id].f} reingelegt`].filter(Boolean).join(', ');
  return `<div class="moves${move.length > 6 ? ' dense' : ''}"><h2 class="display" data-one=".6">${move.length ? 'So weit zieht ihr' : 'Niemand zieht'}</h2>
<ul>${move.map((id) => `<li>${face(who(v)(id).color, move.length > 6 ? 42 : 56, pts[id].f, pts[id].r)}<span><b data-one=".6">${esc(who(v)(id).name)}</b><small data-one=".7">${why(id)}</small>${tell && plus[id] ? `<em>Zahlenschild +${plus[id]}</em>` : ''}</span><strong class="display">+${tell ? sum(id) : pts[id].p}</strong></li>`).join('')}</ul>
${win.length ? (tell ? `<div class="next">${win.map((id) => face(who(v)(id).color, 56)).join('')}<span><b>${esc(list(win.map((id) => who(v)(id).name)))}</b><br>${win.length > 1 ? 'sind' : 'ist'} im Ziel!</span></div>` : '') : `<div class="next">${face(next.color, 56)}<span>Nächster Spielmacher:<br><b>${esc(next.name)}</b></span></div>`}</div>`;
}
function result(v) {
  const { g } = v, open = g.open || [], votes = Object.entries(g.result.votes || {}), right = g.result.right, names = (ids) => esc(list(ids.map((id) => who(v)(id).name))), hits = Object.keys(g.result.hits || {});
  const rows = open.map((t, i) => {
    const by = g.result.order[i], ok = by === SOLUTION, tips = votes.filter(([, x]) => x === i).map(([id]) => face(who(v)(id).color, 40)).join('');
    return `<li class="${ok ? 'right' : ''}"><span class="tile" ${ok ? '' : `style="background:${tileColor(i)}"`}>${LETTERS[i]}</span><span class="t"><b data-one=".72">${esc(t)}</b><small>${ok ? `Das stimmt!${hits.length ? ` Zufallstreffer: ${names(hits)}` : ''}` : `erfunden von ${names(authors(by))}`}</small></span><span class="tips">${tips}</span></li>`;
  }).join('');
  return `<div class="solved"><div class="list"><h1 class="display h-s"><span>${LETTERS[right]} stimmt:</span><span data-one=".5">${esc(open[right])}</span></h1><ul>${rows}</ul></div>${moves(v)}</div>`;
}
function truthResult(v) {
  const { g } = v, votes = Object.entries(g.result.votes || {}), yes = g.result.truth;
  const side = (val, label) => `<div class="side${val === yes ? ' right' : ''}"><span class="display" data-one=".6">${label}</span><ul>${votes.filter(([, x]) => x === val).map(([id]) => `<li>${face(who(v)(id).color, 52)}<b>${esc(who(v)(id).name)}</b></li>`).join('') || '<li class="nobody">niemand</li>'}</ul></div>`;
  return `<div class="solved"><div class="list"><h1 class="display h-l" data-one=".6">${yes ? 'Das ist wahr!' : 'Das ist unwahr!'}</h1><div class="sides">${side(true, 'Wahr')}${side(false, 'Unwahr')}</div></div>${moves(v)}</div>`;
}

const confetti = `<div class="confetti" aria-hidden="true">${Array.from({ length: 36 }, (_, i) => `<i style="left:${(i * 37) % 100}%;background:${COLORS[i % 10]};animation-delay:${((i * 13) % 24) / 10}s;animation-duration:${3 + ((i * 7) % 20) / 10}s"></i>`).join('')}</div>`;
function over(v) {
  const { S, g } = v, tot = g.tot || {}, at = standing(v), win = (g.result?.win || []).filter((id) => S.pub.players[id]), rows = [...v.all].sort((a, b) => at[b[0]] - at[a[0]]), rank = (id) => 1 + rows.filter(([x]) => at[x] > at[id]).length;
  const title = win.length ? `${esc(list(win.map((id) => who(v)(id).name)))} ${win.length > 1 ? 'gewinnen' : 'gewinnt'}!` : 'Das war’s!';
  return `<div class="head"><h1 class="display h-l" data-one=".5">${title}</h1></div>${confetti}
<ul class="noses">${rows.map(([id, p]) => { const t = tot[id] || { f: 0, r: 0 }; return `<li><strong class="display">${rank(id)}</strong>${face(p.color, 68, Math.min(t.f, 5), t.r > 0)}<span><b data-one=".6">${esc(p.name)}</b><small data-one=".6">${where(at[id])}, ${t.f} reingelegt, ${t.r} richtig</small></span></li>`; }).join('')}</ul>
<div class="buttons"><button type="button" class="cta" data-do="again">Noch ein Spiel</button><button type="button" class="ghost" data-do="quit">Beenden und alles löschen</button></div>`;
}

function menu(v) {
  const { S, g, all } = v, running = !['lobby', 'over'].includes(g.phase), at = standing(v), qr = qrPath(`${address()}#${S.code}`);
  return `<div class="veil"><section class="sheet" role="dialog" aria-modal="true" aria-label="Menü"><header><h2 class="display">Spiel ${S.code}</h2><button type="button" class="ghost" data-do="menu">Schließen</button></header>
<div class="sheet-body"><ul>${all.map(([id, p], i) => `<li>${face(p.color, 40)}<b>${esc(p.name)}</b><span class="mute">${[running && id === g.master && 'Spielmacher', running && where(at[id]), state(v, id, '')].filter(Boolean).join(', ')}</span>
<button type="button" class="square" data-do="up:${id}" ${i < 1 ? 'disabled' : ''} aria-label="${esc(p.name)} einen Platz nach vorn">${icon.up}</button>
${id === g.master || !running ? '' : `<button type="button" class="small" data-do="makeMaster:${id}">Zum Spielmacher</button>`}
<button type="button" class="small" data-do="${S.ui.kick === id ? 'kick' : 'askKick'}:${id}">${S.ui.kick === id ? 'Wirklich entfernen?' : 'Entfernen'}</button></li>`).join('') || '<li class="mute">Noch sitzt niemand am Tisch.</li>'}</ul>
<div class="late"><svg class="qr" role="img" aria-label="QR-Code zum Mitspielen" viewBox="-3 -3 ${qr.size + 6} ${qr.size + 6}" shape-rendering="crispEdges"><path d="${qr.d}"></path></svg><p>Mitspielen</p></div></div>
${running ? '<p class="mute">Mit einem neuen Spielmacher beginnt die Runde von vorn.</p>' : ''}
<footer>${document.fullscreenEnabled ? '<button type="button" class="ghost" data-do="full">Vollbild</button>' : ''}${running ? `<button type="button" class="ghost" data-do="${S.ui.confirm ? 'end' : 'askEnd'}">${S.ui.confirm ? 'Ja, Spiel beenden' : 'Spiel beenden'}</button>` : `<button type="button" class="ghost" data-do="${S.ui.confirm ? 'quit' : 'askEnd'}">${S.ui.confirm ? 'Ja, alles löschen' : 'Spiel löschen'}</button>`}</footer></section></div>`;
}
