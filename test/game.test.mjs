import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { score, scoreTruth, addTotals, nextMaster, seated, shuffle, newCode } from '../game.js';
import { makeGuard } from './rules-sim.js';

test('Punkte wie im Entwurf: 2 fürs Richtige, 3 pro Reingelegtem', () => {
  const order = ['Ben', 'Emil', 'Hugo', 'Anna', 'Jonas', 'Greta', '*', 'Deniz', 'Ida', 'Fritzi'];
  const p = score(order, { Anna: 6, Ben: 5, Deniz: 5, Emil: 6, Fritzi: 4, Greta: 1, Hugo: 5, Ida: 6, Jonas: 9 });
  assert.deepEqual(Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v.p])), { Anna: 2, Greta: 9, Emil: 5, Jonas: 3, Ida: 2, Fritzi: 3 });
  assert.equal(p.Greta.f, 3); assert.equal(p.Emil.r, true);
});
test('Beispiel der Anleitung: zwei Reingelegte ergeben 2×3 Felder', () => assert.equal(score(['x', 'b', '*'], { x: 1, y: 1 }).b.p, 6));
test('Tipp auf die eigene Antwort bringt nichts', () => assert.deepEqual(score(['a', '*'], { a: 0 }), {}));
test('Grüne Karte: nur Richtige bekommen 2, auch der Spielmacher', () =>
  assert.deepEqual(scoreTruth(false, { m: false, a: true, b: false }), { m: { r: true, f: 0, p: 2 }, b: { r: true, f: 0, p: 2 } }));
test('Summen', () => assert.deepEqual(addTotals({ a: { p: 2, f: 0, r: 1 } }, { a: { p: 5, f: 1, r: true }, b: { p: 3, f: 1, r: false } }), { a: { p: 7, f: 1, r: 2 }, b: { p: 3, f: 1, r: 0 } }));
test('Spielmacher wandert reihum', () => {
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
test('Regeln: Geheimnisse sieht nur der Spielmacher', () => {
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
  assert.deepEqual(ev((n) => { n.players.c = {}; }), ['join']); assert.deepEqual(ev((n) => { n.game.card = 'blau'; }), ['card']);
  assert.deepEqual(ev((n) => { n.r = { 1: { done: { a: true } } }; }), ['done']); assert.deepEqual(ev((n) => { n.game.phase = 'check'; }), ['mix']);
  const read = { ...base, game: { rid: 1, phase: 'read', open: ['x'], cur: 0 } };
  assert.deepEqual(ev((n) => { n.game.open.push('y'); n.game.cur = 1; }, read), ['reveal']);
  assert.deepEqual(ev((n) => { n.game.cur = 0; }, { ...read, game: { ...read.game, open: ['x', 'y'], cur: 1 } }), ['again']);
  assert.deepEqual(ev((n) => { n.game.rid = 2; }), ['round']); assert.deepEqual(ev((n) => { n.away = { a: true }; }), []);
  for (const phase of ['lobby', 'check', 'read', 'vote', 'tf', 'det', 'result', 'over']) assert.ok(ev((n) => { n.game.phase = phase; }).every((x) => SOUNDS[x]), phase);
});
