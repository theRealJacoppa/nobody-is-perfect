// Großer Bildschirm (iPad oder Laptop in der Tischmitte).
import { LETTERS, MIN_PLAYERS, MAX_PLAYERS, SOLUTION, nextMaster } from './game.js';
import { qrPath } from './qr.js';
import { CARDS, COLORS, esc, face, fan, icon, list, tally, tileColor } from './ui.js';

const who = (v) => (id) => v.S.pub.players?.[id] || { name: 'jemand', color: 9 };
const address = () => location.origin + location.pathname.replace(/index\.html$/, '');
const badge = (g) => (g.card ? `<span class="badge"><i style="background:${g.card === 'gruen' ? '#38C172' : CARDS[g.card].color}"></i>${CARDS[g.card].title}${g.phase !== 'write' ? ': ' + CARDS[g.card].cat : ''}</span>` : '<span class="badge"><i></i>Neue Karte</span>');
const top = (v) => `<div class="top">${badge(v.g)}<span class="round">Runde ${v.g.round}, Spielmacher <strong>${esc(who(v)(v.g.master).name)}</strong>${face(who(v)(v.g.master).color, 48)}</span></div>`;

export function tvScreen(v) {
  const { S, g } = v;
  if (!S.pub) return '<main class="tvs"><h1 class="display h-l">Einen Moment …</h1></main>';
  const body = { lobby, write: stage, check: stage, read, vote, tf: stage, det: stage, result: g.result && 'truth' in g.result ? truthResult : result, over }[g.phase] || lobby;
  return `<main class="tvs p-${g.phase}" data-k="${body === stage ? 'stage' : g.phase}${g.rid}">${body(v)}</main>
<button type="button" class="sound-btn" data-do="sound" aria-label="${v.sound ? 'Ton ausschalten' : 'Ton einschalten'}">${v.sound ? icon.soundOn : icon.soundOff}</button>
<button type="button" class="menu-btn" data-do="menu" aria-label="Menü">${icon.menu}</button>${S.ui.menu ? menu(v) : ''}`;
}

function lobby(v) {
  const { S, all } = v, url = `${address()}#${S.code}`, qr = qrPath(url), n = all.length, first = who(v)(v.g.master);
  const seats = Array.from({ length: MAX_PLAYERS }, (_, i) => {
    const a = ((-90 + 36 * i) * Math.PI) / 180, p = all[i]?.[1];
    return `<div class="seat" data-k="${p ? all[i][0] : 'frei' + i}" style="left:${(50 + 41 * Math.cos(a)).toFixed(1)}%;top:${(50 + 41 * Math.sin(a)).toFixed(1)}%">${p ? `${face(p.color, 72)}<span class="name">${esc(p.name)}</span>` : '<i></i><span class="free">frei</span>'}</div>`;
  }).join('');
  const step = (i, t) => `<li><span class="tile" style="background:${tileColor(i)}">${i + 1}</span>${t}</li>`;
  return `<div class="lobby-grid"><div class="invite">
<div><h1 class="display title">Nobody<br>is perfect</h1><p class="lead" data-one=".6">Wer am schönsten lügt, kommt am weitesten.</p></div>
<div class="join"><svg class="qr" role="img" aria-label="QR-Code zum Mitspielen" viewBox="-3 -3 ${qr.size + 6} ${qr.size + 6}" shape-rendering="crispEdges"><path d="${qr.d}"></path></svg><ol class="steps">${step(0, 'Code scannen')}${step(1, 'Namen eintippen')}${step(2, 'Farbe nehmen')}</ol></div>
<p class="mute addr" data-one=".6">${S.store.demo ? `Demo-Modus: Handys können noch nicht mitspielen.<br><a target="_blank" rel="noopener" href="?als=handy${n + 1}#${S.code}">Mitspieler in neuem Tab öffnen</a>` : `Ohne Kamera: Spielcode <strong>${S.code}</strong> eingeben auf<br><strong>${esc(address().replace(/^https?:\/\//, '').replace(/\/$/, ''))}</strong>`}</p></div>
<div class="ring"><svg aria-hidden="true" viewBox="0 0 100 100"><circle cx="50" cy="50" r="28" class="disc"></circle><path class="way dots" d="M50 26.5A23.5 23.5 0 1 1 27 45"></path><path class="way" d="M24.4 47.4L27.4 43.4L30.6 47.2"></path></svg>
<div class="count"><span class="display" data-k="${n}">${n}</span><span data-one=".6">am Tisch<br>${n < MIN_PLAYERS ? 'Ihr braucht drei' : `${esc(first.name)} fängt an`}</span></div>${seats}</div></div>`;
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
  const [title, say, mood] = g.phase === 'check' ? ['Alles eingesammelt', [`${name} mischt die Antworten.`, 'Gleich wird vorgelesen.'], 'shuffle']
    : g.phase === 'tf' ? [c.cat, [`Stimmt das, was ${name} vorliest?`, 'Tippt jetzt am Handy.']]
    : g.phase === 'det' ? [c.cat, [`${name} schaut in den Detektor.`, 'Gleich wisst ihr, wer richtig lag.']]
    : !c ? ['Welche Karte kommt?', [`${name} zieht eine Karte.`, `Farbe und Nummer stehen auf dem Feld von ${name}.`]]
    : green ? [c.cat, [`${name} liest eine Behauptung vor.`, 'Gleich tippt ihr, ob sie stimmt.']]
    : [c.cat, [`${name} liest die Frage vor. ${c.ask}`, 'Schreib etwas, das dir alle glauben.']];
  const people = green ? all : others, voting = g.phase === 'tf' || g.phase === 'det', idle = !c || (green && !voting);
  const ready = (id) => !idle && !!(voting ? info.voted : info.done)?.[id], n = people.filter(([id]) => ready(id)).length;
  const busy = (id) => (idle ? (id === g.master ? 'liest vor' : c ? 'hört zu' : 'wartet') : state(v, id, voting ? 'überlegt noch' : 'schreibt noch'));
  const label = idle ? 'Gleich geht es los' : `<b data-k="${n}">${n}</b> von ${people.length} ${voting ? 'haben getippt' : people.length === 1 ? 'Antwort ist da' : 'Antworten sind da'}`;
  return `${top(v)}<div class="hero"><div><h1 class="display h-xl" data-k="${title}" data-one=".5">${title}</h1><div class="say" data-k="${say[0]}">${say.map((t) => `<p data-one=".6">${t}</p>`).join('')}</div></div>${fan(g.card, mood)}</div>
<div class="writers"><p>${label}</p><ul>${people.map(([id, p]) => `<li data-k="${id}" class="${ready(id) ? 'done' : idle ? '' : 'busy'}">${face(p.color, 64)}<b data-one=".6">${esc(p.name)}</b><span data-one=".7">${ready(id) ? 'fertig' : busy(id)}</span></li>`).join('')}</ul></div>`;
}

function answers(v, total) {
  const open = v.g.open || [], half = Math.ceil(total / 2);
  const row = (i) => {
    if (i >= open.length) return `<li class="hidden"><span class="display">${LETTERS[i]}</span></li>`;
    const now = v.g.phase === 'read' && i === v.g.cur;
    return `<li class="${now ? 'now' : 'open'}"><span class="tile" ${now ? '' : `style="background:${tileColor(i)}"`}>${LETTERS[i]}</span><span class="t" data-one=".72">${esc(open[i])}</span></li>`;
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

function moves(v) {
  const { g, all, S } = v, pts = g.result.pts || {}, next = who(v)(nextMaster(S.pub.players || {}, g.master)), green = 'truth' in g.result;
  const move = Object.entries(pts).filter(([id]) => S.pub.players?.[id]).sort((a, b) => b[1].p - a[1].p);
  const stay = all.filter(([id]) => !pts[id] && (green || id !== g.master)).map(([, p]) => p.name);
  const why = (x) => [x.r && 'richtig', x.f && `${x.f} reingelegt`].filter(Boolean).join(', ');
  return `<div class="moves${move.length > 6 ? ' dense' : ''}"><h2 class="display" data-one=".6">So weit zieht ihr auf dem Brett</h2>
<ul>${move.map(([id, x]) => `<li>${face(who(v)(id).color, move.length > 6 ? 42 : 56, x.f, x.r)}<span><b data-one=".6">${esc(who(v)(id).name)}</b><small data-one=".7">${why(x)}</small></span><strong class="display">+${x.p}</strong></li>`).join('')}</ul>
${stay.length ? `<p class="mute stay" data-one=".75">${esc(list(stay))} ${stay.length === 1 ? 'bleibt' : 'bleiben'} stehen.</p>` : ''}
<div class="next">${face(next.color, 56)}<span>Nächster Spielmacher:<br><b>${esc(next.name)}</b></span></div></div>`;
}
function result(v) {
  const { g } = v, open = g.open || [], votes = Object.entries(g.result.votes || {}), right = g.result.right;
  const rows = open.map((t, i) => {
    const by = g.result.order[i], ok = by === SOLUTION, tips = votes.filter(([, x]) => x === i).map(([id]) => face(who(v)(id).color, 40)).join('');
    return `<li class="${ok ? 'right' : ''}"><span class="tile" ${ok ? '' : `style="background:${tileColor(i)}"`}>${LETTERS[i]}</span><span class="t"><b data-one=".72">${esc(t)}</b><small>${ok ? 'Das stimmt!' : `erfunden von ${esc(who(v)(by).name)}`}</small></span><span class="tips">${tips}</span></li>`;
  }).join('');
  return `<div class="solved"><div class="list"><h1 class="display h-s"><span>${LETTERS[right]} stimmt:</span><span data-one=".5">${esc(open[right])}</span></h1><ul>${rows}</ul></div>${moves(v)}</div>`;
}
function truthResult(v) {
  const { g } = v, votes = Object.entries(g.result.votes || {}), yes = g.result.truth;
  const side = (val, label) => `<div class="side${val === yes ? ' right' : ''}"><span class="display" data-one=".6">${label}</span><ul>${votes.filter(([, x]) => x === val).map(([id]) => `<li>${face(who(v)(id).color, 52)}<b>${esc(who(v)(id).name)}</b></li>`).join('') || '<li class="nobody">Darauf hat niemand getippt.</li>'}</ul></div>`;
  return `<div class="solved"><div class="list"><h1 class="display h-l" data-one=".6">${yes ? 'Es ist wahr!' : 'Alles gelogen!'}</h1><div class="sides">${side(true, 'Wahrheit')}${side(false, 'Lüge')}</div></div>${moves(v)}</div>`;
}

const confetti = `<div class="confetti" aria-hidden="true">${Array.from({ length: 36 }, (_, i) => `<i style="left:${(i * 37) % 100}%;background:${COLORS[i % 10]};animation-delay:${((i * 13) % 24) / 10}s;animation-duration:${3 + ((i * 7) % 20) / 10}s"></i>`).join('')}</div>`;
function over(v) {
  const tot = v.g.tot || {}, rows = v.all.map(([id, p]) => [p, tot[id] || { p: 0, f: 0, r: 0 }]).sort((a, b) => b[1].f - a[1].f || b[1].r - a[1].r);
  return `<div class="head"><h1 class="display h-l">Das war’s!</h1><p data-one=".6">Gewonnen hat, wer auf dem Brett zuerst im Ziel war.</p></div>${confetti}
<ul class="noses">${rows.map(([p, t]) => `<li>${face(p.color, 72, t.f, t.r > 0)}<span><b data-one=".6">${esc(p.name)}</b><small data-one=".65">${tally(t, ', ')}</small></span></li>`).join('')}</ul>
<div class="buttons"><button type="button" class="cta" data-do="again">Noch ein Spiel</button><button type="button" class="ghost" data-do="quit">Beenden und alles löschen</button></div>`;
}

function menu(v) {
  const { S, g, all } = v, running = !['lobby', 'over'].includes(g.phase), qr = qrPath(`${address()}#${S.code}`);
  return `<div class="veil"><section class="sheet" role="dialog" aria-modal="true" aria-label="Menü"><header><h2 class="display">Spiel ${S.code}</h2><button type="button" class="ghost" data-do="menu">Schließen</button></header>
<div class="sheet-body"><ul>${all.map(([id, p], i) => `<li>${face(p.color, 40)}<b>${esc(p.name)}</b><span class="mute">${id === g.master ? 'Spielmacher' : state(v, id, '')}</span>
<button type="button" class="square" data-do="up:${id}" ${i < 2 ? 'disabled' : ''} aria-label="${esc(p.name)} einen Platz nach vorn">${icon.up}</button>
${id === g.master || g.phase === 'over' ? '' : `<button type="button" class="small" data-do="makeMaster:${id}">Zum Spielmacher</button>`}
<button type="button" class="small" data-do="${S.ui.kick === id ? 'kick' : 'askKick'}:${id}">${S.ui.kick === id ? 'Wirklich entfernen?' : 'Entfernen'}</button></li>`).join('') || '<li class="mute">Noch sitzt niemand am Tisch.</li>'}</ul>
<div class="late"><svg class="qr" role="img" aria-label="QR-Code zum Mitspielen" viewBox="-3 -3 ${qr.size + 6} ${qr.size + 6}" shape-rendering="crispEdges"><path d="${qr.d}"></path></svg><p>Wer später kommt, scannt hier.</p></div></div>
${running ? '<p class="mute">Wechselst du mitten in der Runde den Spielmacher, fängt die Runde neu an.</p>' : ''}
<footer>${document.fullscreenEnabled ? '<button type="button" class="ghost" data-do="full">Vollbild</button>' : ''}${running ? `<button type="button" class="ghost" data-do="${S.ui.confirm ? 'end' : 'askEnd'}">${S.ui.confirm ? 'Ja, Spiel beenden' : 'Spiel beenden'}</button>` : `<button type="button" class="ghost" data-do="${S.ui.confirm ? 'quit' : 'askEnd'}">${S.ui.confirm ? 'Ja, alles löschen' : 'Spiel löschen'}</button>`}</footer></section></div>`;
}
