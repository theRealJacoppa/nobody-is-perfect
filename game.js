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
 * Laufleiste laut Spielplan: Feld 0 ist Start und Ziel, danach geht es im Uhrzeigersinn.
 * Ein Zahlenschild steht zwischen Feld k und k + 1.
 */
const TRACK = 'brbgbrrgbrbbrgbrbrrgbrbrrgbrbrgbrbrb';
export const GOAL = TRACK.length;
export const SIGNS = { 9: 4, 16: 5, 23: 3, 28: 5 };
export const fieldCard = (pos) => ({ b: 'blau', r: 'rosa', g: 'gruen' })[TRACK[(pos || 0) % GOAL]];

/** Wo alle stehen. Wer noch keinen Platz hat, zählt beim Letzten mit. */
export function places(pos, ids) {
  const known = ids.map((id) => pos?.[id]).filter((p) => p != null), last = known.length ? Math.min(...known) : 0;
  return Object.fromEntries(ids.map((id) => [id, pos?.[id] ?? last]));
}
/**
 * Figuren ziehen. Wer danach auf dem hintersten Platz steht und dabei ein Zahlenschild
 * übersprungen hat, zieht um die Zahl weiter. Hat schon jemand das Ziel erreicht, ist sofort Schluss.
 */
export function walk(from, pts, ids) {
  const to = {}, bonus = {}; for (const id of ids) to[id] = from[id] + (pts[id]?.p || 0);
  const top = () => Math.max(...ids.map((id) => to[id]));
  if (top() < GOAL) {
    const last = Math.min(...ids.map((id) => to[id]));
    for (const id of ids) if (to[id] === last) {
      const n = Object.entries(SIGNS).reduce((sum, [k, v]) => sum + (from[id] <= k && to[id] > k ? v : 0), 0);
      if (n) bonus[id] = n;
    }
    for (const [id, n] of Object.entries(bonus)) to[id] += n;
  }
  return { to, bonus, win: top() >= GOAL ? ids.filter((id) => to[id] === top()) : null };
}

/** Eine Antwort kann nach einer Doppellüge mehrere Erfinder haben: „uid1+uid2“. Der Text stammt vom ersten. */
export const authors = (x) => String(x ?? '').split('+');
export const JOIN = '+';

/**
 * Normale Runde: 2 Felder für den richtigen Tipp, 3 pro reingelegtem Mitspieler.
 * order: Erfinder je Buchstabe, SOLUTION für die richtige Antwort. votes: uid → Index.
 */
export function score(order, votes) {
  const pts = {}, at = (id) => (pts[id] ??= { r: false, f: 0, p: 0 });
  for (const [voter, index] of Object.entries(votes || {})) {
    const by = authors(order[index]);
    if (order[index] === undefined || by.includes(voter)) continue;
    if (order[index] === SOLUTION) { at(voter).r = true; at(voter).p += 2; }
    else for (const id of by) { at(id).f += 1; at(id).p += 3; }
  }
  return pts;
}

/** Grüne Karte: 2 Felder für alle, die richtig liegen, auch für den Spielleiter. */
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
