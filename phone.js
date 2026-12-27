// Handy: Startseite, Spieler und Spielmacher.
import { LETTERS, SOLUTION, MAX_TEXT, authors, nextMaster } from './game.js';
import { CARDS, COLORS, COLOR_NAMES, esc, face, icon, list, plural, tally, tileColor, truthIcon, wheel, zahl, Zahl } from './ui.js';

const P = (v, id) => v.S.pub.players?.[id] || { name: 'jemand', color: 9 };
const master = (v) => esc(P(v, v.g.master).name);
const cta = (text, action, extra = '') => `<div class="foot"><button type="button" class="cta ${extra}" data-do="${action}">${text}</button></div>`;
const bar = (v) => `<div class="bar"><span>${face(v.me.color, 36)}<b>${esc(v.me.name)}</b></span><span>${v.master ? '<em>Spielmacher</em>' : ''}Runde ${v.g.round}</span></div>`;
/** kind: Klasse fürs Aussehen. part: unterscheidet Seiten gleicher Art, damit jede neue Seite eingeblendet wird. */
const scr = (kind, html, part = '') => `<main class="screen ${kind}" data-k="${kind}${part}">${html}</main>`;

/** Eingegangene Antworten für den Spielmacher, in fester Zufallsreihenfolge und ohne Namen. */
const hash = (s) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
const arrived = ({ S, g, others, info }) => others.filter(([id]) => info.done?.[id] && S.priv.answers?.[id]?.t).map(([id]) => [hash(id + g.rid), S.priv.answers[id].t]).sort((a, b) => a[0] - b[0]).map(([k, t]) => `<li data-k="${k}">${esc(t)}</li>`).join('');

export function homeScreen({ S, lastTv }) {
  return scr('home', `<div class="hello"><h1 class="display title">Nobody<br>is perfect</h1><p class="mute">Wer am schönsten lügt, kommt am weitesten.</p></div>
<section class="panel"><h2>Mitspielen</h2><label for="code">Spielcode vom großen Bildschirm</label><input id="code" class="code" data-field="code" data-enter="find" value="${esc(S.ui.code)}" maxlength="4" inputmode="numeric" autocomplete="off" placeholder="4827"><button type="button" class="cta" data-do="find">An den Tisch</button></section>
<section class="panel big-first"><h2>Großer Bildschirm</h2>${lastTv ? `<button type="button" class="cta" data-do="resume">Spiel ${lastTv} fortsetzen</button>` : ''}<button type="button" class="ghost create" data-do="create">Neues Spiel aufbauen</button></section>`);
}

export function phoneScreen(v) {
  const { S, g } = v;
  if (S.pub === undefined) return scr('wait', '<h1 class="display">Einen Moment …</h1>');
  if (S.pub === null) return scr('wait', `<h1 class="display">Spiel ${S.code} gibt es nicht</h1><p>Vielleicht ist es schon beendet. Der aktuelle Code steht auf dem großen Bildschirm.</p>${cta('Anderen Code eingeben', 'home')}`);
  if (!v.me) return join(v);
  const table = v.master
    ? { lobby, write: masterWrite, check, read: readOut, vote: waitVotes, tf: masterTruth, det: detector, result: passOn, move: passOn, over }
    : { lobby, write, check: collected, read: listen, vote, tf: truth, det: truthLocked, result, move: result, over };
  return (table[g.phase] || table.lobby)(v);
}

// ---------- Spieler
function join({ S, all }) {
  const taken = Object.fromEntries(all.map(([, p]) => [p.color, p.name]));
  return scr('join', `<h1 class="display title">Nobody<br>is perfect</h1>
<div class="field"><label for="name">Dein Name</label><input id="name" data-field="name" data-enter="join" value="${esc(S.ui.name)}" maxlength="12" autocomplete="off" autocapitalize="words" enterkeyhint="go"></div>
<div class="field"><span class="label">Deine Farbe</span><div class="colors">${COLORS.map((c, i) => `<button type="button" data-do="color:${i}" ${i in taken ? 'disabled' : `style="background:${c}"`} class="${i === S.ui.color ? 'on' : ''}" aria-pressed="${i === S.ui.color}" aria-label="${COLOR_NAMES[i]}${i in taken ? `, vergeben an ${esc(taken[i])}` : ''}">${i in taken ? esc(taken[i]) : ''}</button>`).join('')}</div></div>
<div class="portrait">${face(S.ui.color, 150)}<span class="display">${esc(S.ui.name.trim() || 'Wer bist du?')}</span></div>${cta('Mitspielen', 'join')}`);
}
function lobby(v) {
  return scr('lobby', `<h1 class="display h-l">Du sitzt am Tisch</h1><div class="portrait">${face(v.me.color, 190)}<span class="display">${esc(v.me.name)}</span></div>
<p class="big center">Gestartet wird am großen Bildschirm.</p>${v.g.showAway ? '<p class="mute center">Wer die App beim Spielen verlässt, wird verpetzt.</p>' : ''}
<button type="button" class="ghost" data-do="kick:${v.S.uid}">Name ändern</button>`);
}
const form = (S, label) => `<div class="field"><label for="draft"><span>${label}</span><span class="mute">${S.ui.draft.length} von ${MAX_TEXT}</span></label><textarea id="draft" data-field="draft" data-enter="send" maxlength="${MAX_TEXT}" enterkeyhint="send" autocomplete="off">${esc(S.ui.draft)}</textarea></div><button type="button" class="cta" data-do="send">Antwort abgeben</button>`;
function write(v) {
  const { S, g, info, others } = v, c = CARDS[g.card];
  if (!c) return scr('wait', `${bar(v)}<h1 class="display h-m">${master(v)} zieht eine Karte</h1><div class="portrait">${face(v.me.color, 210)}</div>`, 'karte');
  if (g.card === 'gruen') return scr('wait', `${bar(v)}<h1 class="display h-m">Wahr oder unwahr?</h1><p class="big">${master(v)} liest vor. Gleich kannst du tippen.</p><div class="portrait">${face(v.me.color, 210)}</div>`, 'gruen');
  const sent = info.done?.[S.uid] && S.priv.answer?.t && !S.ui.edit, miss = others.filter(([id]) => !info.done?.[id]).length;
  return scr('write', `${bar(v)}<h1 class="display h-m">${sent ? 'Gut gelogen?' : 'Erfinde eine Antwort'}</h1>
${sent ? `<div class="sent"><span>Abgegeben</span><b>${esc(S.priv.answer.t)}</b></div><button type="button" class="ghost" data-do="edit">Doch noch ändern</button><p class="mute">${miss ? `${Zahl(miss)} ${miss === 1 ? 'schreibt' : 'schreiben'} noch.` : 'Alle sind fertig.'}</p>`
    : form(S, 'Deine Antwort')}<div class="portrait">${face(v.me.color, 190)}</div>`, sent ? 'fertig' : '');
}
function collected(v) {
  const { S, info } = v;
  const mine = info.done?.[S.uid];
  return scr('wait', `${bar(v)}<h1 class="display h-m">Alles eingesammelt</h1><p class="big">${mine ? `${master(v)} mischt.` : 'Diesmal ohne deine Antwort. Mittippen kannst du trotzdem.'}</p><div class="portrait">${face(v.me.color, 210)}</div>`, 'gesammelt');
}
function listen(v) {
  const { S, g } = v, i = g.cur, own = S.priv.mine;
  if (i == null) return scr('wait', `${bar(v)}<h1 class="display h-m">${master(v)} liest vor</h1><p class="big">Gleich kommt Antwort A.</p><div class="portrait">${face(v.me.color, 210)}</div>`, 'lesen');
  return scr('listen', `${bar(v)}<h1 class="display h-m">${master(v)} liest vor</h1><div class="now" data-k="${i}"><span class="display">${LETTERS[i]}</span><b>${esc(g.open[i])}</b></div>
${own != null && own < g.open.length ? `<p class="mute center">Deine eigene Antwort ist ${LETTERS[own]}.</p>` : ''}`);
}
function vote(v) {
  const { S, g, info, others } = v, locked = !!info.voted?.[S.uid], own = S.priv.mine ?? null, pick = locked ? S.priv.vote : S.ui.pick, miss = others.filter(([id]) => !info.voted?.[id]).length;
  return scr('vote', `${bar(v)}<h1 class="display h-s">Welche Antwort stimmt?</h1>${wheel(g.open, pick, own, locked, v.me.color)}
<div class="card">${pick == null ? '<b>Tipp auf einen Buchstaben im Rad.</b>' : `<span class="tile">${LETTERS[pick]}</span><b class="${g.open[pick].length > 45 ? 'long' : ''}">${esc(g.open[pick])}</b>`}</div>
<button type="button" class="${locked ? 'ghost' : 'cta'}" data-do="${locked ? 'unvote' : 'vote'}" ${pick == null ? 'disabled' : ''}>${locked ? 'Doch noch ändern' : pick == null ? 'Tippen' : `Auf ${LETTERS[pick]} tippen`}</button>
<p class="mute center">${locked ? `Dein Stein liegt. ${miss ? `Es ${miss === 1 ? 'fehlt' : 'fehlen'} noch ${miss === 1 ? 'ein Tipp' : zahl(miss) + ' Tipps'}.` : 'Alle haben getippt.'}` : own != null ? `${LETTERS[own]} ist deine eigene Antwort.` : ''}</p>`);
}
const pair = (val, action) => `<div class="pair">${[[true, 'Wahr'], [false, 'Unwahr']].map(([x, t]) => `<button type="button" class="${x ? 'yes' : 'no'}${val === x ? ' on' : ''}" aria-pressed="${val === x}" data-do="${action}:${x ? 1 : 0}">${truthIcon(x)}${t}</button>`).join('')}</div>`;
const word = (x) => (x ? 'wahr' : 'unwahr');
function truth(v) {
  const t = v.S.priv.vote;
  return scr('truth', `${bar(v)}<h1 class="display h-m">Stimmt das, was ${master(v)} vorliest?</h1>${pair(t, 'tf')}<p class="note">${t == null ? '' : `Dein Tipp: ${word(t)}`}</p>`);
}
function truthLocked(v) {
  const t = v.S.priv.vote;
  return scr('wait', `${bar(v)}<h1 class="display h-m">${master(v)} schaut in den Dekodierer</h1><p class="big">${t == null ? 'Du hast diesmal nicht getippt.' : `Dein Tipp: ${word(t)}`}</p><div class="portrait">${face(v.me.color, 210)}</div>`, 'detektor');
}
function result(v) {
  const { S, g } = v, r = g.result, x = r.pts?.[S.uid] || { p: 0, f: 0, r: false }, next = nextMaster(S.pub.players, g.master), soon = v.opt('board') && g.phase === 'result', plus = soon ? 0 : r.bonus?.[S.uid] || 0, sum = x.p + plus, won = !soon && (r.win || []).includes(S.uid), my = r.votes?.[S.uid], lines = [];
  const line = (t, n) => lines.push(`<li><span>${t}</span><strong class="display">${n ? '+' + n : '0'}</strong></li>`);
  if ('truth' in r) line(my == null ? 'Nicht getippt' : `${x.r ? 'Richtig' : 'Falsch'} getippt: ${word(my)}`, x.r ? 2 : 0);
  else {
    line(my == null ? 'Nicht getippt' : `${x.r ? 'Richtig' : 'Falsch'} getippt: ${LETTERS[my]}`, x.r ? 2 : 0);
    const mine = (r.order || []).findIndex((o) => authors(o).includes(S.uid)), twins = mine < 0 ? [] : authors(r.order[mine]).filter((id) => id !== S.uid), fooled = Object.entries(r.votes || {}).filter(([id, i]) => i === mine && id !== S.uid && !twins.includes(id)).map(([id]) => esc(P(v, id).name));
    if (mine >= 0) line(fooled.length ? `${list(fooled)} ${fooled.length === 1 ? 'hat' : 'haben'} dir geglaubt` : 'Deine Antwort hat niemand geglaubt', fooled.length * 3);
    if (twins.length) lines.push(`<li><span>Doppellüge mit ${list(twins.map((id) => esc(P(v, id).name)))}</span></li>`);
    if (r.hits?.[S.uid]) line('Zufallstreffer: Deine Antwort war die Lösung', 0);
  }
  if (plus) line('Zahlenschild', plus);
  const n = P(v, next);
  return scr('result', `${bar(v)}<div class="portrait">${face(v.me.color, x.f > 2 ? 100 : x.f > 1 ? 130 : 170, x.f, x.r)}</div>
<div class="score"><span class="display">${sum ? '+' + sum : 0}</span><h1>${won ? 'Du bist im Ziel!' : sum ? `${v.opt('board') ? '' : 'Zieh '}${plural(sum, 'Feld', 'Felder')} vor` : 'Du bleibst stehen'}</h1></div>
<ul class="lines">${lines.join('')}</ul>${r.win ? '' : `<div class="next">${face(n.color, 48)}<span>${next === S.uid ? 'Als Nächstes bist du Spielmacher.' : `Als Nächstes ist ${esc(n.name)} Spielmacher.`}</span></div>`}`);
}
function over(v) {
  const t = v.g.tot?.[v.S.uid] || { f: 0, r: 0 }, won = (v.g.result?.win || []).includes(v.S.uid);
  return scr('over', `<h1 class="display h-l">${won ? 'Gewonnen!' : 'Das war’s!'}</h1><div class="portrait">${face(v.me.color, t.f > 2 ? 90 : 150, t.f, t.r > 0)}</div><p class="big center">Du hast ${tally(t, ' und ')}.</p>`);
}

// ---------- Spielmacher
const noteOf = (v, id) => (v.S.pub.on && !v.S.pub.on[id] ? 'nicht verbunden' : v.g.showAway && v.S.pub.away?.[id] ? 'gerade weg' : v.g.showAway && v.info.gone?.[id] ? 'war kurz weg' : '');
function waiting(v, people, hint, button) {
  const miss = people.filter(([id]) => !v.info.voted?.[id]), n = people.length - miss.length;
  return `<div class="tally"><span class="display" data-k="${n}">${n} / ${people.length}</span><h1>haben getippt</h1></div>
${miss.length ? `<div class="missing"><span class="mute">${miss.length === 1 ? 'Auf diesen einen wartet ihr noch' : `Auf diese ${zahl(miss.length)} wartet ihr noch`}</span><ul>${miss.map(([id, p]) => `<li data-k="${id}">${face(p.color, 36)}<b>${esc(p.name)}</b><small>${noteOf(v, id)}</small></li>`).join('')}</ul></div>` : ''}<p class="mute push">${hint}</p>${button(miss.length)}`;
}
function masterWrite(v) {
  const { S, g, others, info } = v, green = g.card === 'gruen';
  const live = arrived(v);
  if (S.priv.secret?.sol && !S.ui.edit && !green) {
    const miss = others.filter(([id]) => !info.done?.[id]), n = others.length - miss.length;
    return scr('incoming', `${bar(v)}<div class="tally slim"><span class="display" data-k="${n}">${n} / ${others.length}</span><h1>haben abgegeben</h1></div>
<p class="mute">${miss.length ? `Es ${miss.length === 1 ? 'fehlt' : 'fehlen'} noch ${list(miss.map(([id, p]) => esc(p.name) + (noteOf(v, id) ? ` (${noteOf(v, id)})` : '')))}.` : 'Alle sind fertig.'}</p>
<ul class="live"><li class="right" data-k="sol"><span>${esc(S.priv.secret.sol)}</span><em>Lösung</em></li>${live}</ul>
<div class="foot two"><button type="button" class="ghost" data-do="editSol">Lösung ändern</button><button type="button" class="ghost" data-do="collect">Nicht warten</button></div>`);
  }
  const c = CARDS[g.card], cards = Object.entries(CARDS).map(([k, x]) => `<button type="button" data-do="card:${k}" class="${g.card === k ? 'on' : ''}" aria-pressed="${g.card === k}" style="background:${x.color}"><b class="display">${x.name}</b></button>`).join('');
  return scr('pickcard', `${bar(v)}<h1 class="display h-m">${c ? `Zieh eine ${c.adj} Karte` : 'Welche Farbe hat deine Karte?'}</h1><div class="cards slimmer">${cards}</div>
${!c ? '' : green ? `<p class="big">Lies laut vor. Noch nicht in den Dekodierer schauen!</p>${cta('Tippen freigeben', 'openTruth')}`
    : `<div class="field"><label for="sol">Richtige Antwort</label><textarea id="sol" class="sol" data-field="sol" data-enter="mix" maxlength="${MAX_TEXT}" enterkeyhint="done" autocomplete="off">${esc(S.ui.sol)}</textarea></div>${live ? `<h2>Schon da: ${live.split('<li').length - 1}</h2><ul class="live">${live}</ul>` : ''}${cta('Antwort einmischen', 'mix')}`}`);
}
function check(v) {
  const { S, others } = v, { order, sol, hits = {} } = S.priv.secret || {}, a = S.priv.answers || {}, sel = S.ui.sel || [];
  if (!order) return scr('wait', `${bar(v)}<h1 class="display h-m">Ich mische …</h1>`, 'mischen');
  const twin = v.opt('twin'), hit = v.opt('hit'), text = (id) => esc(a[id]?.t), out = Object.keys(hits || {});
  if (S.ui.twin && sel.length === 2) return scr('check', `<h1 class="display h-m">Welche liest du vor?</h1><div class="choose">${sel.map((x) => `<button type="button" data-do="keep:${x}">${text(authors(x)[0])}</button>`).join('')}</div><button type="button" class="ghost" data-do="twin0">Abbrechen</button>`, 'wahl');
  const rows = order.map((x, i) => {
    if (x === SOLUTION) return `<li class="right" data-k="${x}"><span class="tile">${LETTERS[i]}</span><span class="t">${esc(sol)}</span><em>Lösung</em></li>`;
    const by = authors(x), on = sel.includes(x), body = `<span class="tile" style="background:${tileColor(i)}">${LETTERS[i]}</span><span class="t">${text(by[0])}${by.slice(1).map((id) => `<small>${text(id)}</small>`).join('')}</span>`;
    return `<li class="${on ? 'sel' : ''}" data-k="${x}">${twin || hit ? `<button type="button" class="row" data-do="sel:${x}" aria-pressed="${on}">${body}</button>` : body}${by.length > 1 ? `<button type="button" class="undo" data-do="split:${x}">Trennen</button>` : ''}</li>`;
  }).join('');
  const foot = sel.length === 1 && hit ? `<div class="foot${twin ? ' tip' : ''}">${twin ? '<p class="mute center">Für eine Doppellüge die zweite antippen</p>' : ''}<button type="button" class="cta" data-do="hit:${sel[0]}">Zufallstreffer</button></div>`
    : sel.length === 1 ? '<div class="foot"><button type="button" class="cta" disabled>Die zweite antippen</button></div>'
    : sel.length === 2 && twin ? '<div class="foot"><button type="button" class="cta" data-do="twin">Doppellüge</button></div>' : cta('Vorlesen starten', 'read');
  return scr('check', `<h1 class="display h-m">${order.length === others.length + 1 ? `Alle ${zahl(order.length)} sind da` : `${Zahl(order.length)} Antworten`}</h1>${twin || hit ? `<p class="mute">Ähnliche Antworten? Antippen.</p>` : ''}<ul>${rows}${out.map((id) => `<li class="out" data-k="aus${id}"><span class="t">${text(id)}<small>Zufallstreffer</small></span><button type="button" class="undo" data-do="unhit:${id}">Zurück</button></li>`).join('')}</ul>${foot}`);
}
function readOut(v) {
  const { S, g } = v, open = g.open || [], order = S.priv.secret?.order || [], i = g.cur, o = open.length;
  const text = (k) => (order[k] === SOLUTION ? S.priv.secret.sol : S.priv.answers?.[authors(order[k])[0]]?.t) || '';
  const grid = Array.from({ length: g.n }, (_, k) => `<button type="button" data-do="show:${k}" class="${k === i ? 'on' : ''}" ${k >= o ? 'disabled' : k === i ? '' : `style="background:${tileColor(k)}"`} aria-label="${LETTERS[k]}${k >= o ? ' ist noch verdeckt' : ' noch einmal zeigen'}">${LETTERS[k]}</button>`).join('');
  return scr('readout', `${bar(v)}<div class="letters">${grid}</div><div class="read" data-k="${i}">${i == null ? '<span>Bereit?</span><h1>Erst aufdecken, dann vorlesen.</h1>' : `<span>Lies ${LETTERS[i]} laut vor</span><h1 class="${open[i].length > 45 ? 'long' : ''}">${esc(open[i])}</h1>`}</div>
${o < g.n ? `<p class="mute after">${i == null ? 'Als Erstes' : 'Danach'} ${LETTERS[o]}: <strong>${esc(text(o))}</strong></p>${cta(`${LETTERS[o]} aufdecken`, 'reveal', 'huge')}` : `<p class="mute after">Noch mal hören? Tipp oben auf den Buchstaben.</p>${cta('Tippen freigeben', 'openVote', 'huge')}`}`);
}
const waitVotes = (v) => scr('waiting', `${bar(v)}${waiting(v, v.others, '', (miss) => `<div class="foot"><button type="button" class="${miss ? 'ghost' : 'cta'}" data-do="resolve">${miss ? 'Trotzdem auflösen' : 'Auflösen'}</button></div>`)}`);
function masterTruth(v) {
  if (!v.info.voted?.[v.S.uid]) return truth({ ...v, g: v.g }).replace(/Stimmt das, was .*? vorliest\?/, 'Und was glaubst du?');
  const t = v.S.priv.vote;
  return scr('waiting', `${bar(v)}${waiting(v, v.all, `Dein Tipp: <b>${word(t)}</b>. Noch nicht in den Dekodierer schauen!`, () => '<div class="foot"><button type="button" class="ghost" data-do="lockTruth">Nicht länger warten</button></div>')}`);
}
function detector(v) {
  return scr('truth', `${bar(v)}<h1 class="display h-s">Was sagt der Dekodierer?</h1>${pair(v.S.ui.truth, 'truth')}<div class="foot"><button type="button" class="cta" data-do="resolveTruth" ${v.S.ui.truth == null ? 'disabled' : ''}>Auflösen</button></div>`, 'detektor');
}
function passOn(v) {
  const { S, g } = v, r = g.result, green = 'truth' in r, next = P(v, nextMaster(S.pub.players, S.uid)), onBoard = v.opt('board'), waitMove = onBoard && g.phase === 'result', plus = r.bonus || {};
  const move = Object.entries(r.pts || {}).filter(([id]) => S.pub.players[id]).map(([id, x]) => [id, x.p + (waitMove ? 0 : plus[id] || 0)]).sort((a, b) => b[1] - a[1]);
  return scr('passon', `${bar(v)}<div><h1 class="display h-l">${green ? (r.truth ? 'Das ist wahr' : 'Das ist unwahr') : `${LETTERS[r.right]} war richtig`}</h1>${green ? '' : `<p class="mute">${esc(g.open[r.right])}</p>`}</div>
${onBoard && !waitMove ? '' : `<div class="movers"><h2>${move.length ? (onBoard ? 'So weit geht es' : 'Haben alle gezogen?') : 'Niemand zieht.'}</h2><ul>${move.map(([id, n]) => `<li>${face(P(v, id).color, 34)}<b>${esc(P(v, id).name)}</b><strong class="display">+${n}</strong></li>`).join('')}</ul></div>`}
${waitMove || r.win ? '' : `<div class="handover">${face(v.me.color, 72)}${icon.arrow}${face(next.color, 72)}</div>`}
<button type="button" class="link push" data-do="${S.ui.confirm ? 'end' : 'askEnd'}">${S.ui.confirm ? 'Ja, Spiel jetzt beenden' : 'Spiel beenden'}</button>${waitMove ? cta('Figuren ziehen', 'walk') : r.win ? cta('Zur Siegerehrung', 'finish') : cta(`Weiter an ${esc(next.name)}`, 'next')}`, g.phase);
}
