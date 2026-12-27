// Großer Bildschirm (iPad oder Laptop in der Tischmitte).
import { LETTERS, MIN_PLAYERS, MAX_PLAYERS, SOLUTION, nextMaster } from './game.js';
import { qrPath } from './qr.js';
import { CARDS, esc, face, fan, icon, list, tally, tileColor, truthIcon } from './ui.js';

const who = (v) => (id) => v.S.pub.players?.[id] || { name: 'jemand', color: 9 };
const address = () => location.origin + location.pathname.replace(/index\.html$/, '');
const badge = (g) => (g.card ? `<span class="badge"><i style="background:${g.card === 'gruen' ? '#38C172' : CARDS[g.card].color}"></i>${CARDS[g.card].title}${g.phase !== 'write' ? ': ' + CARDS[g.card].cat : ''}</span>` : '<span class="badge"><i></i>Neue Karte</span>');
const top = (v) => `<div class="top">${badge(v.g)}<span class="round">Runde ${v.g.round}, Spielmacher <strong>${esc(who(v)(v.g.master).name)}</strong>${face(who(v)(v.g.master).color, 48)}</span></div>`;

export function tvScreen(v) {
  const { S, g } = v;
  if (!S.pub) return '<main class="tvs"><h1 class="display h-l">Einen Moment …</h1></main>';
  const body = { lobby, write, check: checking, read, vote, tf: truth, det: truth, result: g.result && 'truth' in g.result ? truthResult : result, over }[g.phase] || lobby;
  return `<main class="tvs p-${g.phase}" data-k="${g.phase}${g.phase === 'write' ? g.card : ''}">${body(v)}</main>
<button type="button" class="menu-btn" data-do="menu" aria-label="Menü">${icon.menu}</button>${S.ui.menu ? menu(v) : ''}`;
}

function lobby(v) {
  const { S, all } = v, url = `${address()}#${S.code}`, qr = qrPath(url), n = all.length, first = who(v)(v.g.master);
  const seats = Array.from({ length: MAX_PLAYERS }, (_, i) => {
    const a = ((-90 + 36 * i) * Math.PI) / 180, p = all[i]?.[1];
    return `<div class="seat" style="left:${(50 + 41 * Math.cos(a)).toFixed(1)}%;top:${(50 + 41 * Math.sin(a)).toFixed(1)}%">${p ? `${face(p.color, 72)}<span class="name">${esc(p.name)}</span>` : '<i></i><span class="free">frei</span>'}</div>`;
  }).join('');
  const step = (i, t) => `<li><span class="tile" style="background:${tileColor(i)}">${i + 1}</span>${t}</li>`;
  return `<div class="lobby-grid"><div class="invite">
<div><h1 class="display title">Nobody<br>is perfect</h1><p class="lead">Wer am schönsten lügt, kommt am weitesten.</p></div>
<div class="join"><svg class="qr" role="img" aria-label="QR-Code zum Mitspielen" viewBox="-3 -3 ${qr.size + 6} ${qr.size + 6}" shape-rendering="crispEdges"><path d="${qr.d}"></path></svg><ol class="steps">${step(0, 'Code scannen')}${step(1, 'Namen eintippen')}${step(2, 'Farbe nehmen')}</ol></div>
<p class="mute addr">${S.store.demo ? `Demo-Modus: Handys können noch nicht mitspielen. <a target="_blank" rel="noopener" href="?als=handy${n + 1}#${S.code}">Mitspieler in neuem Tab öffnen</a>` : `Ohne Kamera: <strong>${esc(address().replace(/^https?:\/\//, '').replace(/\/$/, ''))}</strong> öffnen, Spielcode <strong>${S.code}</strong>`}</p></div>
<div class="ring"><svg aria-hidden="true" viewBox="0 0 100 100"><circle cx="50" cy="50" r="28" class="disc"></circle><path class="way dots" d="M50 26.5A23.5 23.5 0 1 1 27 45"></path><path class="way" d="M24.4 47.4L27.4 43.4L30.6 47.2"></path></svg>
<div class="count"><span class="display">${n}</span><span>am Tisch<br>${n < MIN_PLAYERS ? 'Ihr braucht drei' : `${esc(first.name)} fängt an`}</span></div>${seats}</div></div>`;
}

function state(v, id, busy) {
  const { S, g, info } = v;
  if (S.pub.on && !S.pub.on[id]) return 'nicht verbunden';
  if (g.showAway && S.pub.away?.[id]) return 'gerade weg';
  if (g.showAway && info.gone?.[id]) return 'war kurz weg';
  return busy;
}
function write(v) {
  const { g, info, others } = v, name = esc(who(v)(g.master).name), c = CARDS[g.card];
  const text = !c ? ['Welche Karte kommt?', `${name} zieht eine Karte. Farbe und Nummer stehen auf dem Feld, auf dem ${name} gerade steht.`]
    : g.card === 'gruen' ? [c.cat, `${name} liest eine Behauptung vor.<br>Gleich tippt ihr, ob sie stimmt.`]
    : [c.cat, `${name} liest die Frage vor. ${c.ask}<br>Schreib etwas, das dir alle glauben.`];
  const done = others.filter(([id]) => info.done?.[id]).length;
  const cells = others.map(([id, p]) => { const ok = info.done?.[id]; return `<li class="${ok ? 'done' : ''}">${face(p.color, 64)}<b>${esc(p.name)}</b><span>${ok ? 'fertig' : state(v, id, 'schreibt noch')}</span></li>`; }).join('');
  return `${top(v)}<div class="hero"><div><h1 class="display h-xl">${text[0]}</h1><p class="say">${text[1]}</p></div>${fan(g.card)}</div>
${c && g.card !== 'gruen' ? `<div class="writers"><p>${done} von ${others.length} ${others.length === 1 ? 'Antwort ist' : 'Antworten sind'} da</p><ul>${cells}</ul></div>` : ''}`;
}
function checking(v) {
  return `${top(v)}<div class="hero"><div><h1 class="display h-xl">Alles eingesammelt</h1><p class="say">${esc(who(v)(v.g.master).name)} liest die Antworten erst einmal still durch.<br>Gleich geht es los.</p></div>${fan(v.g.card)}</div>`;
}

function answers(v, total) {
  const open = v.g.open || [], half = Math.ceil(total / 2);
  const row = (i) => {
    if (i >= open.length) return `<li class="hidden"><span class="display">${LETTERS[i]}</span></li>`;
    const now = v.g.phase === 'read' && i === v.g.cur;
    return `<li class="${now ? 'now' : 'open'}"><span class="tile" ${now ? '' : `style="background:${tileColor(i)}"`}>${LETTERS[i]}</span><span class="t${open[i].length > 60 ? ' long' : ''}">${esc(open[i])}</span></li>`;
  };
  const col = (a, b) => `<ul>${Array.from({ length: b - a }, (_, k) => row(a + k)).join('')}</ul>`;
  return `<div class="answers">${col(0, half)}${col(half, total)}</div>`;
}
function read(v) {
  const n = (v.g.open || []).length;
  return `${top(v)}<div class="head"><h1 class="display h-m">${esc(who(v)(v.g.master).name)} liest vor</h1><p>${n} von ${v.g.n} aufgedeckt</p></div>${answers(v, v.g.n)}`;
}
function chips(v, people, what) {
  const done = people.filter(([id]) => v.info.voted?.[id]).length;
  return `<div class="chips"><b>${done} von ${people.length} getippt${what || ''}</b><ul>${people.map(([id, p]) => {
    const ok = v.info.voted?.[id], st = ok ? '' : state(v, id, '');
    return `<li class="${ok ? 'done' : ''}">${face(p.color, 36)}${esc(p.name)}${st ? `<small>${st}</small>` : ''}</li>`;
  }).join('')}</ul></div>`;
}
const vote = (v) => `<div class="head"><h1 class="display h-m">Welche Antwort stimmt?</h1><p>Tippt jetzt am Handy</p></div>${answers(v, v.g.n)}${chips(v, v.others)}`;

function truth(v) {
  const name = esc(who(v)(v.g.master).name), det = v.g.phase === 'det';
  return `${top(v)}<div class="claim"><h1 class="display h-xl">${det ? `${name} schaut in den Detektor` : `Stimmt das, was ${name} vorliest?`}</h1>
<div class="pair"><div class="yes">${truthIcon(true)}Wahrheit</div><div class="no">${truthIcon(false)}Lüge</div></div></div>${chips(v, v.all, det ? '' : `. Auch Spielmacher ${name} rät mit.`)}`;
}

function moves(v) {
  const { g, all, S } = v, pts = g.result.pts || {}, next = who(v)(nextMaster(S.pub.players || {}, g.master)), green = 'truth' in g.result;
  const move = Object.entries(pts).filter(([id]) => S.pub.players?.[id]).sort((a, b) => b[1].p - a[1].p);
  const stay = all.filter(([id]) => !pts[id] && (green || id !== g.master)).map(([, p]) => p.name);
  const why = (x) => [x.r && 'richtig', x.f && `${x.f} reingelegt`].filter(Boolean).join(', ');
  return `<div class="moves${move.length > 6 ? ' dense' : ''}"><h2 class="display">So weit zieht ihr auf dem Brett</h2>
<ul>${move.map(([id, x]) => `<li>${face(who(v)(id).color, move.length > 6 ? 42 : 56, x.f, x.r)}<span><b>${esc(who(v)(id).name)}</b><small>${why(x)}</small></span><strong class="display">+${x.p}</strong></li>`).join('')}</ul>
${stay.length ? `<p class="mute">${esc(list(stay))} ${stay.length === 1 ? 'bleibt' : 'bleiben'} stehen.</p>` : ''}
<div class="next">${face(next.color, 56)}<span>Nächster Spielmacher:<br><b>${esc(next.name)}</b></span></div></div>`;
}
function result(v) {
  const { g } = v, open = g.open || [], votes = Object.entries(g.result.votes || {}), right = g.result.right;
  const rows = open.map((t, i) => {
    const by = g.result.order[i], ok = by === SOLUTION, tips = votes.filter(([, x]) => x === i).map(([id]) => face(who(v)(id).color, 40)).join('');
    return `<li class="${ok ? 'right' : ''}"><span class="tile" ${ok ? '' : `style="background:${tileColor(i)}"`}>${LETTERS[i]}</span><span class="t"><b class="${t.length > 42 ? 'long' : ''}">${esc(t)}</b><small>${ok ? 'Das stimmt!' : `erfunden von ${esc(who(v)(by).name)}`}</small></span><span class="tips">${tips}</span></li>`;
  }).join('');
  return `<div class="solved"><div class="list"><h1 class="display h-s${open[right].length > 40 ? ' long' : ''}">${LETTERS[right]} stimmt:<br>${esc(open[right])}</h1><ul>${rows}</ul></div>${moves(v)}</div>`;
}
function truthResult(v) {
  const { g } = v, votes = Object.entries(g.result.votes || {}), yes = g.result.truth;
  const side = (val, label) => `<div class="side${val === yes ? ' right' : ''}"><span class="display">${label}</span><ul>${votes.filter(([, x]) => x === val).map(([id]) => `<li>${face(who(v)(id).color, 52)}<b>${esc(who(v)(id).name)}</b></li>`).join('') || '<li class="nobody">Darauf hat niemand getippt.</li>'}</ul></div>`;
  return `<div class="solved"><div class="list"><h1 class="display h-l">${yes ? 'Es ist wahr!' : 'Alles gelogen!'}</h1><div class="sides">${side(true, 'Wahrheit')}${side(false, 'Lüge')}</div></div>${moves(v)}</div>`;
}

function over(v) {
  const tot = v.g.tot || {}, rows = v.all.map(([id, p]) => [p, tot[id] || { p: 0, f: 0, r: 0 }]).sort((a, b) => b[1].f - a[1].f || b[1].r - a[1].r);
  return `<div class="head"><h1 class="display h-l">Das war’s!</h1><p>Gewonnen hat, wer auf dem Brett zuerst im Ziel war.</p></div>
<ul class="noses">${rows.map(([p, t]) => `<li>${face(p.color, 72, t.f, t.r > 0)}<span><b>${esc(p.name)}</b><small>${tally(t, ', ')}</small></span></li>`).join('')}</ul>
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
