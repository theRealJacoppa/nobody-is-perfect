// Reine Spielregeln, ohne Anzeige und ohne Netz. Getestet in test/game.test.mjs.
export const LETTERS = 'ABCDEFGHIJ';
export const MAX_PLAYERS = 10;
export const MIN_PLAYERS = 3;
export const SOLUTION = '*';
export const MAX_TEXT = 120;

/** Spieler im Uhrzeigersinn: [[uid, spieler], …] */
export const seated = (players) =>
  Object.entries(players || {}).sort((a, b) => a[1].seat - b[1].seat || (a[0] < b[0] ? -1 : 1));

/** Nachbar zur Linken: der Nächste im Uhrzeigersinn. */
export function nextMaster(players, uid) {
  const ids = seated(players).map(([id]) => id);
  return ids[(ids.indexOf(uid) + 1) % ids.length];
}

function random(n) {
  const limit = Math.floor(2 ** 32 / n) * n, buf = new Uint32Array(1);
  do crypto.getRandomValues(buf); while (buf[0] >= limit);
  return buf[0] % n;
}
export function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = random(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export const newCode = () => String(1000 + random(9000));

/**
 * Normale Runde: 2 Felder für den richtigen Tipp, 3 pro reingelegtem Mitspieler.
 * order: Autor je Buchstabe, SOLUTION für die richtige Antwort. votes: uid → Index.
 */
export function score(order, votes) {
  const pts = {}, at = (id) => (pts[id] ??= { r: false, f: 0, p: 0 });
  for (const [voter, index] of Object.entries(votes || {})) {
    const author = order[index];
    if (author === undefined || author === voter) continue;
    if (author === SOLUTION) { at(voter).r = true; at(voter).p += 2; }
    else { at(author).f += 1; at(author).p += 3; }
  }
  return pts;
}

/** Grüne Karte: 2 Felder für alle, die richtig liegen, auch für den Spielmacher. */
export function scoreTruth(truth, votes) {
  const pts = {};
  for (const [voter, v] of Object.entries(votes || {})) if (v === truth) pts[voter] = { r: true, f: 0, p: 2 };
  return pts;
}

export function addTotals(tot, pts) {
  const out = structuredClone(tot || {});
  for (const [id, x] of Object.entries(pts)) {
    const t = (out[id] ??= { p: 0, f: 0, r: 0 });
    t.p += x.p; t.f += x.f; t.r += x.r ? 1 : 0;
  }
  return out;
}
