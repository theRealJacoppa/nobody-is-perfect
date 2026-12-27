import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { score, scoreTruth, addTotals, nextMaster, seated, shuffle, newCode, walk, places, fieldCard, GOAL, SIGNS } from '../game.js';
import { makeGuard } from './rules-sim.js';

test('Punkte wie im Entwurf: 2 fürs Richtige, 3 pro Reingelegtem', () => {
  const order = ['Ben', 'Emil', 'Hugo', 'Anna', 'Jonas', 'Greta', '*', 'Deniz', 'Ida', 'Fritzi'];
  const p = score(order, { Anna: 6, Ben: 5, Deniz: 5, Emil: 6, Fritzi: 4, Greta: 1, Hugo: 5, Ida: 6, Jonas: 9 });
  assert.deepEqual(Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v.p])), { Anna: 2, Greta: 9, Emil: 5, Jonas: 3, Ida: 2, Fritzi: 3 });
  assert.equal(p.Greta.f, 3); assert.equal(p.Emil.r, true);
});
test('Beispiel der Anleitung: zwei Reingelegte ergeben 2×3 Felder', () => assert.equal(score(['x', 'b', '*'], { x: 1, y: 1 }).b.p, 6));
test('Tipp auf die eigene Antwort bringt nichts', () => assert.deepEqual(score(['a', '*'], { a: 0 }), {}));
test('Grüne Karte: nur Richtige bekommen 2, auch der Spielleiter', () =>
  assert.deepEqual(scoreTruth(false, { m: false, a: true, b: false }), { m: { r: true, f: 0, p: 2 }, b: { r: true, f: 0, p: 2 } }));
test('Anleitung 2020, Seite 3: richtig getippt und zwei reingelegt gibt 2 + 3 + 3', () => assert.equal(score(['c', '*', 'x'], { c: 1, x: 0, y: 0 }).c.p, 8));
test('Doppellüge: beide Erfinder punkten, keiner für den eigenen Buchstaben', () => {
  const p = score(['a+b', '*', 'c'], { a: 1, b: 0, c: 0, d: 0 });
  assert.equal(p.a.p, 2 + 6); assert.equal(p.b.p, 6); assert.equal(p.c, undefined);
});
test('Zufallstreffer: keine Lügenpunkte, der richtige Tipp zählt', () => assert.deepEqual(score(['b', '*'], { a: 1, b: 1 }), { a: { r: true, f: 0, p: 2 }, b: { r: true, f: 0, p: 2 } }));
test('Laufleiste wie auf dem Foto: 35 Felder und das Startfeld', () => {
  const all = Array.from({ length: GOAL }, (_, i) => fieldCard(i)), n = (c) => all.filter((x) => x === c).length;
  assert.equal(GOAL, 36); assert.equal(fieldCard(0), 'blau'); assert.deepEqual([n('blau'), n('rosa'), n('gruen')], [15, 15, 6]);
  assert.deepEqual([3, 7, 13, 19, 25, 30].map(fieldCard), Array(6).fill('gruen'));
  for (const [k, pair] of Object.entries({ 9: 'rosa blau', 16: 'blau rosa', 23: 'rosa rosa', 28: 'blau rosa' })) { assert.ok(SIGNS[k]); assert.equal(`${fieldCard(+k)} ${fieldCard(+k + 1)}`, pair); }
});
test('Zahlenschild: nur der Letzte, nur wenn gerade übersprungen', () => {
  const ids = ['a', 'b', 'c'], P = (a, b, c) => ({ a, b, c }), pts = (o) => Object.fromEntries(Object.entries(o).map(([k, p]) => [k, { p }]));
  assert.deepEqual(walk(P(8, 12, 15), pts({ a: 2 }), ids), { to: P(14, 12, 15), bonus: { a: 4 }, win: null });
  assert.deepEqual(walk(P(8, 5, 15), pts({ a: 2 }), ids).bonus, {}, 'nicht der Letzte');
  assert.deepEqual(walk(P(10, 12, 15), pts({ a: 2 }), ids).bonus, {}, 'Schild lag schon hinter der Figur');
  assert.deepEqual(walk(P(8, 12, 15), pts({ b: 3 }), ids).bonus, {}, 'steht noch davor');
  assert.deepEqual(walk(P(9, 8, 20), pts({ a: 2, b: 3 }), ids).bonus, { a: 4, b: 4 }, 'zwei gemeinsam Letzte');
  assert.deepEqual(walk(P(16, 20, 22), pts({ a: 2 }), ids).bonus, { a: 5 }); assert.deepEqual(walk(P(23, 26, 27), pts({ a: 2 }), ids).bonus, { a: 3 }); assert.deepEqual(walk(P(28, 33, 34), pts({ a: 2 }), ids).bonus, { a: 5 });
});
test('Spielende: Ziel erreicht oder überschritten, geteilter Sieg, dann kein Schild mehr', () => {
  const ids = ['a', 'b', 'c'], pts = { a: { p: 5 }, b: { p: 2 }, c: { p: 3 } };
  assert.deepEqual(walk({ a: 31, b: 8, c: 33 }, pts, ids), { to: { a: 36, b: 10, c: 36 }, bonus: {}, win: ['a', 'c'] });
  assert.deepEqual(walk({ a: 34, b: 20, c: 34 }, pts, ids).win, ['a']); assert.equal(walk({ a: 30, b: 20, c: 32 }, pts, ids).win, null);
});
test('Wer später dazukommt, steht ohne Auswahl beim Letzten', () => { assert.deepEqual(places({ a: 7, b: 4 }, ['a', 'b', 'neu']), { a: 7, b: 4, neu: 4 }); assert.deepEqual(places(null, ['a']), { a: 0 }); });
test('Summen', () => assert.deepEqual(addTotals({ a: { p: 2, f: 0, r: 1 } }, { a: { p: 5, f: 1, r: true }, b: { p: 3, f: 1, r: false } }), { a: { p: 7, f: 1, r: 2 }, b: { p: 3, f: 1, r: 0 } }));
test('Spielleiter wandert reihum', () => {
  const pl = { c: { seat: 3 }, a: { seat: 1 }, b: { seat: 2 } };
  assert.deepEqual(seated(pl).map((x) => x[0]), ['a', 'b', 'c']);
  assert.equal(nextMaster(pl, 'a'), 'b'); assert.equal(nextMaster(pl, 'c'), 'a');
});
test('Mischen ist vollständig und gleichmäßig', () => {
  const first = {}; for (let i = 0; i < 6000; i++) { const s = shuffle([1, 2, 3, 4]); assert.deepEqual([...s].sort(), [1, 2, 3, 4]); first[s[0]] = (first[s[0]] || 0) + 1; }
  for (const n of Object.values(first)) assert.ok(n > 1300 && n < 1700, String(n));
  assert.match(newCode(), /^[1-9]\d{3}$/);
});

const rules = JSON.parse(readFileSync(new URL('../database.rules.json', import.meta.url)));
const P = (seat) => ({ name: 'N', color: 1, seat });
const room = { rooms: { 1234: { pub: { host: 'tv', created: Date.now(), players: { m: P(1), a: P(2) }, game: { master: 'm' } }, priv: { 1: { answers: { a: { t: 'x' } }, secret: { sol: 's' } } } } } };
const as = (uid) => makeGuard(rules, uid);
const put = (path, v) => { const t = structuredClone(room), ks = path.split('/'), l = ks.pop(); let o = t; for (const k of ks) o = o[k] ??= {}; if (v === null) delete o[l]; else o[l] = v; return t; };
const can = (uid, path, v, from = room) => as(uid).canWrite(path, from, put(path, v));
test('Regeln: Geheimnisse sieht nur der Spielleiter', () => {
  assert.ok(as('m').read('rooms/1234/priv/1/secret', room)); assert.ok(as('m').read('rooms/1234/priv/1/answers', room));
  for (const u of ['a', 'tv', 'x', null]) { assert.ok(!as(u).read('rooms/1234/priv/1/secret', room)); assert.ok(!as(u).read('rooms/1234/priv/1/answers', room)); }
  assert.ok(as('a').read('rooms/1234/priv/1/answers/a', room)); assert.ok(!as('x').read('rooms/1234/priv/1/answers/a', room));
  assert.ok(!as('x').read('rooms', room)); assert.ok(!as(null).read('rooms/1234/pub', room));
});
test('Regeln: Schreiben', () => {
  assert.ok(can('a', 'rooms/1234/priv/1/answers/a', { t: 'neu' })); assert.ok(!can('x', 'rooms/1234/priv/1/answers/x', { t: 'neu' }));
  assert.ok(!can('a', 'rooms/1234/priv/1/answers/a', { t: 'y'.repeat(121) })); assert.ok(!can('a', 'rooms/1234/priv/1/votes/m', 1));
  assert.ok(can('x', 'rooms/1234/pub/players/x', P(3))); assert.ok(!can('x', 'rooms/1234/pub/players/a', P(3)));
  assert.ok(!can('x', 'rooms/1234/pub/players/x', { ...P(3), name: 'viel zu langer Name' })); assert.ok(!can('x', 'rooms/9999/pub/players/x', P(3)));
  assert.ok(!can('x', 'rooms/1234/pub/game', { master: 'x' })); assert.ok(can('m', 'rooms/1234/pub/game', { master: 'a' }));
  assert.ok(can('x', 'rooms/5555/pub', { host: 'x', created: 1 })); assert.ok(!can('x', 'rooms/5555/pub', { host: 'y', created: 1 })); assert.ok(!can('x', 'rooms/abc/pub', { host: 'x', created: 1 }));
  assert.ok(can('tv', 'rooms/1234', null)); assert.ok(!can('x', 'rooms/1234', null));
  const old = structuredClone(room); old.rooms[1234].pub.created = Date.now() - 9e7; assert.ok(as('x').canWrite('rooms/1234', old, { rooms: {} }));
});
test('Töne: jede Änderung am Tisch meldet genau den passenden Ton', async () => {
  const { tvEvents, SOUNDS } = await import('../sound.js'), base = { players: { a: {}, b: {} }, game: { rid: 1, phase: 'write' } };
  const ev = (change, from = base) => { const n = structuredClone(from); change(n); return tvEvents(from, n).map((x) => x[0]); };
  assert.deepEqual(tvEvents(undefined, base), []); assert.deepEqual(ev(() => {}), []);
  assert.deepEqual(ev((n) => { n.players.c = {}; }), ['join']); assert.deepEqual(ev((n) => { delete n.players.b; }), ['leave']); assert.deepEqual(ev((n) => { n.game.card = 'blau'; }), ['card']);
  assert.deepEqual(ev((n) => { n.r = { 1: { done: { a: true } } }; }), ['done']); assert.deepEqual(ev((n) => { n.game.phase = 'check'; }), ['mix']);
  // Alle fertig und Zurücknehmen
  const vote = { players: { m: {}, a: {}, b: {} }, game: { rid: 1, phase: 'vote', master: 'm' }, r: { 1: { voted: { a: true } } } };
  assert.deepEqual(ev((n) => { n.r[1].voted.b = true; }, vote), ['all']); assert.deepEqual(ev((n) => { n.r[1].voted = {}; }, vote), ['undo']);
  assert.deepEqual(ev((n) => { n.r = { 1: { voted: { a: true } } }; }, { ...vote, r: {} }), ['tick']);
  const write = { ...vote, game: { ...vote.game, phase: 'write' }, r: { 1: { done: { a: true } } } };
  assert.deepEqual(ev((n) => { n.r[1].done.b = true; }, write), ['all']); assert.deepEqual(ev((n) => { n.r[1].done = null; }, write), ['undo']);
  const read = { ...base, game: { rid: 1, phase: 'read', open: ['x'], cur: 0 } };
  assert.deepEqual(ev((n) => { n.game.open.push('y'); n.game.cur = 1; }, read), ['reveal']);
  assert.deepEqual(ev((n) => { n.game.rid = 2; }), ['round']); assert.deepEqual(ev((n) => { n.away = { a: true }; }), []);
  for (const phase of ['lobby', 'check', 'read', 'vote', 'tf', 'det', 'result', 'move', 'over']) assert.ok(ev((n) => { n.game.phase = phase; }).every((x) => SOUNDS[x]), phase);
});
