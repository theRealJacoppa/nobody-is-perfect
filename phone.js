// Handy: Startseite, Spieler und Spielmacher.
import { LETTERS, MIN_PLAYERS, SOLUTION, MAX_TEXT, seated, nextMaster } from './game.js';
import { CARDS, COLORS, COLOR_NAMES, esc, face, icon, list, plural, tally, tileColor, truthIcon, wheel, zahl, Zahl } from './ui.js';

const P = (v, id) => v.S.pub.players?.[id] || { name: 'jemand', color: 9 };
const master = (v) => esc(P(v, v.g.master).name);
const cta = (text, action, extra = '') => `<div class="foot"><button type="button" class="cta ${extra}" data-do="${action}">${text}</button></div>`;
const bar = (v) => `<div class="bar"><span>${face(v.me.color, 36)}<b>${esc(v.me.name)}</b></span><span>${v.master ? '<em>Spielmacher</em>' : ''}Runde ${v.g.round}</span></div>`;
const scr = (key, html) => `<main class="screen ${key}" data-k="${key}">${html}</main>`;

export function homeScreen({ S, lastTv }) {
  return scr('home', `<div class="hello"><h1 class="display title">Nobody<br>is perfect</h1><p class="mute">Wer am schönsten lügt, kommt am weitesten.</p></div>
<section class="panel"><h2>Mitspielen</h2><label for="code">Spielcode vom großen Bildschirm</label><input id="code" class="code" data-field="code" data-enter="find" value="${esc(S.ui.code)}" maxlength="4" inputmode="numeric" autocomplete="off" placeholder="4827"><button type="button" class="cta" data-do="find">An den Tisch</button></section>
<section class="panel big-first"><h2>Großer Bildschirm</h2><p class="mute">Für das iPad oder den Laptop, den alle sehen.</p>${lastTv ? `<button type="button" class="cta" data-do="resume">Spiel ${lastTv} fortsetzen</button>` : ''}<button type="button" class="ghost create" data-do="create">Neues Spiel aufbauen</button></section>`);
}

export function phoneScreen(v) {
  const { S, g } = v;
  if (S.pub === undefined) return scr('wait', '<h1 class="display">Einen Moment …</h1>');
  if (S.pub === null) return scr('wait', `<h1 class="display">Spiel ${S.code} gibt es nicht</h1><p>Vielleicht ist es schon beendet. Der aktuelle Code steht auf dem großen Bildschirm.</p>${cta('Anderen Code eingeben', 'home')}`);
  if (!v.me) return join(v);
  const table = v.master
    ? { lobby: seats, write: masterWrite, check, read: readOut, vote: waitVotes, tf: masterTruth, det: detector, result: passOn, over }
    : { lobby, write, check: writeAgain, read: listen, vote, tf: truth, det: truthLocked, result, over };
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
  const n = v.all.length;
  return scr('lobby', `<h1 class="display h-l">Du sitzt am Tisch</h1><div class="portrait">${face(v.me.color, 190)}<span class="display">${esc(v.me.name)}</span></div>
<p class="big">${n < MIN_PLAYERS ? `Ihr seid ${zahl(n)}. Ab drei kann es losgehen.` : `${master(v)} fängt an und startet das Spiel.`}</p>
${v.g.showAway ? '<p class="mute">Lass die App offen: Wer sie beim Schreiben oder Tippen verlässt, wird auf dem großen Bildschirm verpetzt.</p>' : ''}
<div class="two"><button type="button" class="ghost" data-do="kick:${v.S.uid}">Name ändern</button><button type="button" class="ghost" data-do="beFirst">Ich fange an</button></div>`);
}
const form = (S, label) => `<div class="field"><label for="draft"><span>${label}</span><span class="mute">${S.ui.draft.length} von ${MAX_TEXT}</span></label><textarea id="draft" data-field="draft" data-enter="send" maxlength="${MAX_TEXT}" enterkeyhint="send" autocomplete="off">${esc(S.ui.draft)}</textarea></div><button type="button" class="cta" data-do="send">Antwort abgeben</button>`;
function write(v) {
  const { S, g, info, others } = v, c = CARDS[g.card];
  if (!c) return scr('wait', `${bar(v)}<h1 class="display h-m">${master(v)} zieht eine Karte</h1><p class="big">Gleich hörst du die Frage. Dann bist du dran.</p><div class="portrait">${face(v.me.color, 210)}</div>`);
  if (g.card === 'gruen') return scr('wait', `${bar(v)}<h1 class="display h-m">Wahrheit oder Lüge</h1><p class="big">${master(v)} liest eine Behauptung vor. Hör gut zu, gleich kannst du tippen.</p><div class="portrait">${face(v.me.color, 210)}</div>`);
  const sent = info.done?.[S.uid] && S.priv.answer?.t && !S.ui.edit, miss = others.filter(([id]) => !info.done?.[id]).length;
  return scr('write', `${bar(v)}<h1 class="display h-m">${sent ? 'Gut gelogen?' : 'Erfinde eine Antwort'}</h1>${sent ? '' : `<p>${master(v)} liest die Frage von der ${c.adj} Karte vor.</p>`}
${sent ? `<div class="sent"><span>Abgegeben</span><b>${esc(S.priv.answer.t)}</b></div><button type="button" class="ghost" data-do="edit">Doch noch ändern</button><p class="mute">${miss ? `${Zahl(miss)} ${miss === 1 ? 'schreibt' : 'schreiben'} noch.` : 'Alle sind fertig.'} Lass dir nichts anmerken.</p>`
    : `${form(S, 'Deine Antwort')}<p class="mute">${master(v)} sieht nicht, von wem die Antwort kommt.</p>`}<div class="portrait">${face(v.me.color, 190)}</div>`);
}
function writeAgain(v) {
  const { S, info } = v;
  if (S.priv.answer?.back) return scr('write again', `${bar(v)}<h1 class="display h-m">Zu nah dran!</h1><p>Deine Antwort trifft die Lösung. Verrate nichts und erfinde eine andere. Den richtigen Tipp kannst du dir ja merken.</p>${form(S, 'Neue Antwort')}<div class="portrait">${face(v.me.color, 170, 0, true)}</div>`);
  const mine = info.done?.[S.uid];
  return scr('wait', `${bar(v)}<h1 class="display h-m">Alles eingesammelt</h1><p class="big">${mine ? `${master(v)} liest die Antworten erst einmal still durch.` : 'Diese Runde läuft ohne deine Antwort. Mittippen kannst du trotzdem.'}</p><div class="portrait">${face(v.me.color, 210)}</div>`);
}
function listen(v) {
  const { S, g } = v, i = g.cur, own = S.priv.mine;
  if (i == null) return scr('wait', `${bar(v)}<h1 class="display h-m">${master(v)} liest vor</h1><p class="big">Gleich kommt Antwort A.</p><div class="portrait">${face(v.me.color, 210)}</div>`);
  return scr('listen', `${bar(v)}<h1 class="display h-m">${master(v)} liest vor</h1><div class="now"><span class="display">${LETTERS[i]}</span><b>${esc(g.open[i])}</b></div>
<p class="big center">Hör gut zu. Getippt wird erst, wenn alle ${zahl(g.n)} Antworten offen liegen.</p>${own != null && own < g.open.length ? `<p class="mute center">Deine eigene Antwort ist ${LETTERS[own]}.</p>` : ''}`);
}
function vote(v) {
  const { S, g, info, others } = v, locked = !!info.voted?.[S.uid], own = S.priv.mine ?? null, pick = locked ? S.priv.vote : S.ui.pick, miss = others.filter(([id]) => !info.voted?.[id]).length;
  return scr('vote', `${bar(v)}<h1 class="display h-s">Welche Antwort stimmt?</h1>${wheel(g.open, pick, own, locked, v.me.color)}
<div class="card">${pick == null ? '<b>Tipp auf einen Buchstaben im Rad.</b>' : `<span class="tile">${LETTERS[pick]}</span><b class="${g.open[pick].length > 45 ? 'long' : ''}">${esc(g.open[pick])}</b>`}</div>
<button type="button" class="${locked ? 'ghost' : 'cta'}" data-do="${locked ? 'unvote' : 'vote'}" ${pick == null ? 'disabled' : ''}>${locked ? 'Doch noch ändern' : pick == null ? 'Tippen' : `Auf ${LETTERS[pick]} tippen`}</button>
<p class="mute center">${locked ? `Dein Stein liegt. ${miss ? `Es ${miss === 1 ? 'fehlt' : 'fehlen'} noch ${miss === 1 ? 'ein Tipp' : zahl(miss) + ' Tipps'}.` : 'Alle haben getippt.'}` : own != null ? `${LETTERS[own]} ist deine eigene Antwort und gesperrt.` : 'Niemand sieht, worauf du tippst.'}</p>`);
}
const pair = (val, action) => `<div class="pair">${[[true, 'Wahrheit'], [false, 'Lüge']].map(([x, t]) => `<button type="button" class="${x ? 'yes' : 'no'}${val === x ? ' on' : ''}" aria-pressed="${val === x}" data-do="${action}:${x ? 1 : 0}">${truthIcon(x)}${t}</button>`).join('')}</div>`;
const word = (x) => (x ? 'Wahrheit' : 'Lüge');
function truth(v) {
  const t = v.S.priv.vote;
  return scr('truth', `${bar(v)}<h1 class="display h-m">Stimmt das, was ${master(v)} vorliest?</h1>${pair(t, 'tf')}<p class="note">${t == null ? 'Niemand sieht, worauf du tippst.' : `Dein Tipp: ${word(t)}. Du kannst ihn ändern, bis alle getippt haben.`}</p>`);
}
function truthLocked(v) {
  const t = v.S.priv.vote;
  return scr('wait', `${bar(v)}<h1 class="display h-m">${master(v)} schaut in den Detektor</h1><p class="big">${t == null ? 'Du hast diesmal nicht getippt.' : `Dein Tipp: ${word(t)}`}</p><div class="portrait">${face(v.me.color, 210)}</div>`);
}
function result(v) {
  const { S, g } = v, r = g.result, x = r.pts?.[S.uid] || { p: 0, f: 0, r: false }, next = nextMaster(S.pub.players, g.master), my = r.votes?.[S.uid], lines = [];
  const line = (t, n) => lines.push(`<li><span>${t}</span><strong class="display">${n ? '+' + n : '0'}</strong></li>`);
  if ('truth' in r) line(my == null ? 'Nicht getippt' : `${x.r ? 'Richtig' : 'Falsch'} getippt: ${word(my)}`, x.r ? 2 : 0);
  else {
    line(my == null ? 'Nicht getippt' : `${x.r ? 'Richtig' : 'Falsch'} getippt: ${LETTERS[my]}`, x.r ? 2 : 0);
    const mine = (r.order || []).indexOf(S.uid), fooled = Object.entries(r.votes || {}).filter(([id, i]) => i === mine && id !== S.uid).map(([id]) => esc(P(v, id).name));
    if (mine >= 0) line(fooled.length ? `${list(fooled)} ${fooled.length === 1 ? 'hat' : 'haben'} dir geglaubt` : 'Deine Antwort hat niemand geglaubt', fooled.length * 3);
  }
  const n = P(v, next);
  return scr('result', `${bar(v)}<div class="portrait">${face(v.me.color, x.f > 2 ? 100 : x.f > 1 ? 130 : 170, x.f, x.r)}</div>
<div class="score"><span class="display">${x.p ? '+' + x.p : 0}</span><h1>${x.p ? `Zieh auf dem Brett<br>${plural(x.p, 'Feld', 'Felder')} vor.` : 'Diesmal bleibst du stehen.'}</h1></div>
<ul class="lines">${lines.join('')}</ul><div class="next">${face(n.color, 48)}<span>${next === S.uid ? 'Als Nächstes bist du Spielmacher.' : `Als Nächstes ist ${esc(n.name)} Spielmacher.`}</span></div>`);
}
function over(v) {
  const t = v.g.tot?.[v.S.uid] || { f: 0, r: 0 };
  return scr('over', `<h1 class="display h-l">Das war’s!</h1><div class="portrait">${face(v.me.color, t.f > 2 ? 90 : 150, t.f, t.r > 0)}</div><p class="big center">Du hast ${tally(t, ' und ')}.</p><p class="mute center">Du kannst die Seite jetzt schließen. Für ein neues Spiel lass sie einfach offen.</p>`);
}

// ---------- Spielmacher
function seats(v) {
  const { S, g } = v, ids = seated(S.pub.players), at = ids.findIndex(([id]) => id === S.uid), round = [...ids.slice(at), ...ids.slice(0, at)], enough = ids.length >= MIN_PLAYERS;
  return scr('seats', `<h1 class="display h-l">Du fängst an</h1><p class="mute">Sitzt ihr so im Uhrzeigersinn? In dieser Reihenfolge wechselt der Spielmacher.</p>
<ol class="order">${round.map(([id, p], i) => `<li>${face(p.color, 34)}<b>${esc(p.name)}</b>${i > 1 ? `<button type="button" data-do="up:${id}" aria-label="${esc(p.name)} einen Platz nach vorn">${icon.up}</button>` : ''}</li>`).join('')}</ol>
<button type="button" class="switch" role="switch" aria-checked="${!!g.showAway}" data-do="showAway"><span>Zeigen, wenn jemand die App verlässt</span><i></i></button>
<button type="button" class="link" data-do="kick:${S.uid}">Meinen Namen ändern</button>
${enough ? cta('Spiel starten', 'start') : `<p class="big center">Ab drei Spielern geht es los. Es ${ids.length === 1 ? 'fehlen noch zwei' : 'fehlt noch einer'}.</p>`}`);
}
function waiting(v, people, what, hint, button) {
  const miss = people.filter(([id]) => !v.info[what]?.[id]), n = people.length - miss.length;
  const note = (id) => (v.S.pub.on && !v.S.pub.on[id] ? 'nicht verbunden' : v.g.showAway && v.S.pub.away?.[id] ? 'gerade weg' : v.g.showAway && v.info.gone?.[id] ? 'war kurz weg' : '');
  return `<div class="tally"><span class="display">${n} / ${people.length}</span><h1>${what === 'done' ? 'haben abgegeben' : 'haben getippt'}</h1></div>
${miss.length ? `<div class="missing"><span class="mute">${miss.length === 1 ? 'Auf diesen einen wartet ihr noch' : `Auf diese ${zahl(miss.length)} wartet ihr noch`}</span><ul>${miss.map(([id, p]) => `<li>${face(p.color, 36)}<b>${esc(p.name)}</b><small>${note(id)}</small></li>`).join('')}</ul></div>` : ''}<p class="mute push">${hint}</p>${button(miss.length)}`;
}
function masterWrite(v) {
  const { S, g, others } = v, green = g.card === 'gruen';
  if (S.priv.secret?.sol && !S.ui.edit && !green) return scr('waiting', `${bar(v)}${waiting(v, others, 'done', `Deine Lösung ist eingemischt: <b>${esc(S.priv.secret.sol)}</b>. Sind alle fertig, geht es von selbst weiter.`, () => `<div class="foot two"><button type="button" class="ghost" data-do="editSol">Lösung ändern</button><button type="button" class="ghost" data-do="collect">Nicht warten</button></div>`)}`);
  const cards = Object.entries(CARDS).map(([k, c]) => `<button type="button" data-do="card:${k}" class="${g.card === k ? 'on' : ''}" aria-pressed="${g.card === k}" style="background:${c.color}"><b class="display">${c.name}</b><span>${c.cat}</span></button>`).join('');
  return scr('pickcard', `${bar(v)}<h1 class="display h-m">Welche Farbe hat deine Karte?</h1><div class="cards">${cards}</div>
${!g.card ? '<p class="big">Farbe und Nummer stehen auf dem Feld deiner Figur. Auf dem Startfeld nimmst du eine violette Karte und Frage 1.</p><p>Bei einem Fragezeichen suchst du dir etwas aus.</p>'
    : green ? `<p class="big">Lies die Behauptung laut vor. Schau noch nicht in den Detektor.</p><p>Hier schreibt niemand etwas. Alle tippen auf Wahrheit oder Lüge, auch du. Die Lösung trägst du danach ein.</p>${cta('Tippen freigeben', 'openTruth')}`
    : `<p class="big">Lies die Frage laut vor. Dann tipp die richtige Antwort vom Detektor ab.</p><div class="field"><label for="sol">Richtige Antwort</label><textarea id="sol" class="sol" data-field="sol" data-enter="mix" maxlength="${MAX_TEXT}" enterkeyhint="done" autocomplete="off">${esc(S.ui.sol)}</textarea></div><p>Halt dein Handy verdeckt. Deine Antwort wird unter die anderen gemischt.</p>${cta('Antwort einmischen', 'mix')}`}`);
}
function check(v) {
  const { S, others } = v, order = S.priv.secret?.order, a = S.priv.answers || {};
  if (!order) return scr('wait', `${bar(v)}<h1 class="display h-m">Ich mische …</h1>`);
  const back = order.filter((id) => a[id]?.back).length, allHere = order.length === others.length + 1;
  const rows = order.map((id, i) => {
    const ok = id === SOLUTION, gone = a[id]?.back;
    return `<li class="${ok ? 'right' : gone ? 'gone' : ''}"><span class="tile" ${ok ? '' : `style="background:${tileColor(i)}"`}>${LETTERS[i]}</span><span class="t">${ok ? esc(S.priv.secret.sol) : gone ? 'Zurückgegeben, wird neu geschrieben' : esc(a[id]?.t)}</span>${ok ? '<em>Lösung</em>' : `<button type="button" data-do="sendBack:${id}" aria-label="Antwort ${LETTERS[i]} ${gone ? 'doch behalten' : 'zurückgeben'}">${icon.back}</button>`}</li>`;
  }).join('');
  return scr('check', `<h1 class="display h-m">${allHere ? `Alle ${zahl(order.length)} sind da` : `${Zahl(order.length)} Antworten`}</h1><p class="mute">Lies sie einmal still durch. Hat jemand die Lösung erraten, gib die Antwort mit dem Pfeil zurück.</p><ul>${rows}</ul>
${back ? `<div class="foot"><button type="button" class="cta" disabled>Warte auf ${back === 1 ? 'neue Antwort' : `${zahl(back)} neue Antworten`}</button></div>` : cta('Vorlesen starten', 'read')}`);
}
function readOut(v) {
  const { S, g } = v, open = g.open || [], order = S.priv.secret?.order || [], i = g.cur, o = open.length;
  const text = (k) => (order[k] === SOLUTION ? S.priv.secret.sol : S.priv.answers?.[order[k]]?.t) || '';
  const grid = Array.from({ length: g.n }, (_, k) => `<button type="button" data-do="show:${k}" class="${k === i ? 'on' : ''}" ${k >= o ? 'disabled' : k === i ? '' : `style="background:${tileColor(k)}"`} aria-label="${LETTERS[k]}${k >= o ? ' ist noch verdeckt' : ' noch einmal zeigen'}">${LETTERS[k]}</button>`).join('');
  return scr('readout', `${bar(v)}<div class="letters">${grid}</div><div class="read">${i == null ? '<span>Bereit?</span><h1>Deck jede Antwort erst auf, dann lies sie laut vor.</h1>' : `<span>Lies ${LETTERS[i]} laut vor</span><h1 class="${open[i].length > 45 ? 'long' : ''}">${esc(open[i])}</h1>`}</div>
${o < g.n ? `<p class="mute after">${i == null ? 'Als Erstes' : 'Danach'} ${LETTERS[o]}: <strong>${esc(text(o))}</strong></p>${cta(`${LETTERS[o]} aufdecken`, 'reveal', 'huge')}` : `<p class="mute after">Alle ${zahl(g.n)} liegen offen. Soll noch jemand etwas hören? Tipp oben auf den Buchstaben.</p>${cta('Tippen freigeben', 'openVote', 'huge')}`}`);
}
const waitVotes = (v) => scr('waiting', `${bar(v)}${waiting(v, v.others, 'voted', 'Wer nicht tippt, bekommt keine Felder fürs Raten.', (miss) => `<div class="foot"><button type="button" class="${miss ? 'ghost' : 'cta'}" data-do="resolve">${miss ? 'Trotzdem auflösen' : 'Auflösen'}</button></div>`)}`);
function masterTruth(v) {
  if (!v.info.voted?.[v.S.uid]) return truth({ ...v, g: v.g }).replace(/Stimmt das, was .*? vorliest\?/, 'Was glaubst du selbst?');
  const t = v.S.priv.vote;
  return scr('waiting', `${bar(v)}${waiting(v, v.all, 'voted', `Dein eigener Tipp: <b>${word(t)}</b>. Schau erst in den Detektor, wenn alle getippt haben.`, () => '<div class="foot"><button type="button" class="ghost" data-do="lockTruth">Nicht länger warten</button></div>')}`);
}
function detector(v) {
  const t = v.S.priv.vote;
  return scr('truth', `${bar(v)}<h1 class="display h-s">Was sagt der Detektor?</h1><p class="mute">${t == null ? '' : `Dein eigener Tipp war ${word(t)}. `}Lies jetzt die Lösung laut vor und trag sie ein.</p>${pair(v.S.ui.truth, 'truth')}<div class="foot"><button type="button" class="cta" data-do="resolveTruth" ${v.S.ui.truth == null ? 'disabled' : ''}>Auflösen</button></div>`);
}
function passOn(v) {
  const { S, g } = v, r = g.result, green = 'truth' in r, next = P(v, nextMaster(S.pub.players, S.uid));
  const move = Object.entries(r.pts || {}).filter(([id]) => S.pub.players[id]).sort((a, b) => b[1].p - a[1].p);
  return scr('passon', `${bar(v)}<div><h1 class="display h-l">${green ? (r.truth ? 'Es ist wahr' : 'Es ist gelogen') : `${LETTERS[r.right]} war richtig`}</h1>${green ? '' : `<p class="mute">${esc(g.open[r.right])}</p>`}</div>
<div class="movers"><h2>${move.length ? 'Haben alle ihre Figur gezogen?' : 'In dieser Runde zieht niemand.'}</h2><ul>${move.map(([id, x]) => `<li>${face(P(v, id).color, 34)}<b>${esc(P(v, id).name)}</b><strong class="display">+${x.p}</strong></li>`).join('')}</ul></div>
<div class="handover">${face(v.me.color, 72)}${icon.arrow}${face(next.color, 72)}</div>
<button type="button" class="link" data-do="${S.ui.confirm ? 'end' : 'askEnd'}">${S.ui.confirm ? 'Ja, das Spiel ist zu Ende' : 'Jemand ist im Ziel'}</button>${cta(`Weiter an ${esc(next.name)}`, 'next')}`);
}
