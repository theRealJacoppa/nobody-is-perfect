// Dezente Töne für den großen Bildschirm, komplett im Browser erzeugt. Handys bleiben stumm.
const N = { G3: 196, C4: 261.6, E4: 329.6, G4: 392, A4: 440, C5: 523.3, D5: 587.3, E5: 659.3, G5: 784, A5: 880, C6: 1046.5, E6: 1318.5 };
const STEPS = ['C4', 'E4', 'G4', 'A4', 'C5', 'D5', 'E5', 'G5', 'A5', 'C6'];
let ctx = null, out = null;

function output(c) {
  const gain = c.createGain(), soft = c.createBiquadFilter();
  gain.gain.value = 0.3; soft.type = 'lowpass'; soft.frequency.value = 3200; soft.connect(gain); gain.connect(c.destination); return soft;
}
/** Ein weicher Ton. to: Zielfrequenz zum Gleiten. */
function tone(c, dest, f, at, dur = 0.3, vol = 0.6, type = 'sine', to = 0) {
  const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur * 0.85);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
}
/** Papiergeräusch: kurzes, gefiltertes Rauschen. */
function swish(c, dest, at, dur = 0.12, vol = 0.5, f = 1800) {
  const len = Math.ceil(c.sampleRate * dur), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / len) ** 2;
  const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain();
  s.buffer = buf; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 0.8; g.gain.value = vol; s.connect(b); b.connect(g); g.connect(dest); s.start(c.currentTime + at);
}
const run = (c, d, notes, gap, dur, vol, at = 0) => notes.forEach((n, i) => tone(c, d, N[n], at + i * gap, i === notes.length - 1 ? dur * 1.8 : dur, vol, 'triangle'));

export const SOUNDS = {
  join: (c, d, i = 0) => { tone(c, d, N[STEPS[i % 10]], 0, 0.28, 0.6, 'triangle'); tone(c, d, N[STEPS[i % 10]] * 2, 0.07, 0.22, 0.2); },
  leave: (c, d) => { tone(c, d, N.A4, 0, 0.22, 0.5, 'triangle'); tone(c, d, N.E4, 0.13, 0.22, 0.45, 'triangle'); tone(c, d, N.C4, 0.26, 0.4, 0.4, 'triangle', 220); },
  round: (c, d) => { swish(c, d, 0, 0.3, 0.35, 900); run(c, d, ['G4', 'C5'], 0.12, 0.25, 0.4, 0.08); },
  card: (c, d) => { swish(c, d, 0, 0.14, 0.6); swish(c, d, 0.09, 0.14, 0.5, 2200); tone(c, d, N.G4, 0.16, 0.3, 0.35, 'triangle'); },
  done: (c, d) => { tone(c, d, 620, 0, 0.09, 0.5, 'triangle', 480); tone(c, d, N.E5, 0.07, 0.16, 0.28); },
  mix: (c, d) => { for (let i = 0; i < 5; i++) swish(c, d, i * 0.11, 0.1, 0.5, 1500 + i * 220); run(c, d, ['C5', 'E5', 'G5'], 0.1, 0.24, 0.35, 0.6); },
  go: (c, d) => run(c, d, ['G4', 'C5', 'E5'], 0.11, 0.24, 0.42),
  reveal: (c, d, i = 0) => { swish(c, d, 0, 0.13, 0.6); tone(c, d, N[STEPS[i % 10]], 0.09, 0.35, 0.5, 'triangle'); },
  again: (c, d) => swish(c, d, 0, 0.12, 0.45),
  undo: (c, d) => { tone(c, d, N.E5, 0, 0.1, 0.3, 'triangle'); tone(c, d, 480, 0.08, 0.16, 0.38, 'triangle', 360); },
  all: (c, d) => run(c, d, ['E5', 'G5', 'C6'], 0.08, 0.2, 0.36),
  ask: (c, d) => { run(c, d, ['G4', 'G4'], 0.14, 0.14, 0.4); tone(c, d, N.D5, 0.3, 0.5, 0.42, 'triangle', N.E5); },
  tap: (c, d) => tone(c, d, 820, 0, 0.06, 0.3, 'triangle', 680),
  toggle: (c, d, on) => { tone(c, d, on ? N.G4 : N.C5, 0, 0.1, 0.35, 'triangle'); tone(c, d, on ? N.C5 : N.G4, 0.07, 0.18, 0.35, 'triangle'); },
  panel: (c, d, open) => { swish(c, d, 0, 0.16, 0.45, open ? 2000 : 1200); tone(c, d, open ? N.C5 : N.G4, 0.05, 0.16, 0.24, 'triangle'); },
  lift: (c, d) => tone(c, d, 460, 0, 0.1, 0.32, 'triangle', 640),
  tick: (c, d) => tone(c, d, 740, 0, 0.07, 0.35, 'triangle', 620),
  step: (c, d, i = 0) => tone(c, d, 420 + (i % 8) * 45, 0, 0.08, 0.38, 'triangle', 340 + (i % 8) * 45),
  sign: (c, d) => { run(c, d, ['G4', 'C5', 'E5', 'G5'], 0.07, 0.2, 0.42); tone(c, d, N.C6, 0.3, 0.5, 0.18); },
  land: (c, d) => { tone(c, d, N.G4, 0, 0.2, 0.36, 'triangle'); tone(c, d, N.C4, 0.12, 0.45, 0.42, 'triangle'); },
  win: (c, d, at = 0) => { run(c, d, ['G4', 'C5', 'E5', 'G5', 'C6'], 0.09, 0.26, 0.42, at); tone(c, d, N.E6, at + 0.42, 0.7, 0.16); },
  hello: (c, d) => { swish(c, d, 0, 0.25, 0.3, 1000); run(c, d, ['C4', 'G4', 'C5', 'E5'], 0.1, 0.24, 0.4, 0.05); },
  bye: (c, d) => run(c, d, ['G5', 'E5', 'C5', 'G4'], 0.12, 0.24, 0.36),
  hush: (c, d) => { tone(c, d, N.G3, 0, 1.1, 0.5, 'triangle'); tone(c, d, N.C4, 0.35, 1.1, 0.4, 'triangle'); },
  // Passt zeitlich zu den Animationen der Auflösung: erst die Lösung, dann die Nasen.
  result: (c, d, r) => {
    run(c, d, ['C5', 'E5', 'G5', 'C6'], 0.09, 0.28, 0.42, 1);
    if (Object.values(r?.pts || {}).some((x) => x.f)) tone(c, d, 280, 2.2, 0.55, 0.32, 'sine', 640);
    if (r?.cheer) SOUNDS.win(c, d, 2.9);
  },
  over: (c, d) => { run(c, d, ['C5', 'E5', 'G5', 'E5', 'G5', 'C6'], 0.13, 0.26, 0.42); tone(c, d, N.E6, 0.78, 0.9, 0.16); },
};

export const sound = {
  on: true,
  get running() { return ctx?.state === 'running'; },
  /** Browser erlauben Ton erst nach einer Berührung, deshalb immer aus einem Klick heraus aufrufen. */
  unlock(changed) {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* nur Safari */ }
      ctx = new C(); out = output(ctx); ctx.onstatechange = () => changed?.();
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  },
  play(name, arg) { if (this.on && this.running) SOUNDS[name]?.(ctx, out, arg); },
  /** Nach einer Berührung: Beim allerersten Mal braucht der Browser einen Moment, bis er Töne spielt. */
  soon(name, arg) { ctx?.resume().then(() => this.play(name, arg)).catch(() => {}); },
};
/** Zum Prüfen: rechnet einen Ton ohne Lautsprecher aus. */
export async function renderSound(name, arg) {
  const c = new OfflineAudioContext(1, 44100 * 4, 44100); SOUNDS[name](c, output(c), arg); return (await c.startRendering()).getChannelData(0);
}

/** Vergleicht zwei Spielstände und nennt die Töne dazu. Beim ersten Laden bleibt es still. */
export function tvEvents(a, b) {
  if (!a?.game || !b?.game) return [];
  const g = b.game, o = a.game, n = (x) => Object.values(x || {}).filter((v) => v != null).length, list = [];
  if (n(b.players) > n(a.players)) list.push(['join', n(b.players) - 1]);
  if (n(b.players) < n(a.players)) list.push(['leave']);
  if (g.rid !== o.rid) return [...list, ['round']];
  if (g.phase !== o.phase) return [...list, [{ write: 'round', lobby: 'round', check: 'mix', read: 'go', vote: 'ask', tf: 'ask', det: 'hush', result: 'result', move: 'go', over: 'over' }[g.phase], g.result && { ...g.result, cheer: g.opts?.board === false && g.result.win?.length }]];
  if (g.card && g.card !== o.card) list.push(['card']);
  if (n(g.open) > n(o.open)) list.push(['reveal', n(g.open) - 1]);
  const ra = a.r?.[g.rid] || {}, rb = b.r?.[g.rid] || {};
  // Kommt etwas dazu, klingt es kurz. Sind damit alle fertig, klingt es nach Abschluss.
  const people = Object.keys(b.players || {}).filter((id) => id !== g.master), full = (x) => people.every((id) => x?.[id]);
  for (const [what, name, phase] of [['done', 'done', 'write'], ['voted', 'tick', 'vote']]) {
    if (n(rb[what]) > n(ra[what])) list.push([g.phase === phase && full(rb[what]) ? 'all' : name]);
    if (n(rb[what]) < n(ra[what])) list.push(['undo']);
  }
  return list;
}
