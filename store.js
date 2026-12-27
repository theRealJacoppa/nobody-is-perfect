// Datenverbindung. Zwei Varianten mit derselben Schnittstelle:
//   Firebase  – echtes Spiel übers Internet
//   Demo      – mehrere Tabs im selben Browser, zum Ausprobieren und Testen
import { firebaseConfig } from './config.js';

const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/';

// Mit ?als=name in der Adresse läuft immer der Demo-Modus, auch wenn Firebase eingerichtet ist.
export const openStore = () => (firebaseConfig && !new URLSearchParams(location.search).has('als') ? firebaseStore(firebaseConfig) : demoStore());

async function firebaseStore(config) {
  if (!config.databaseURL) throw new Error('databaseURL fehlt');
  const [app, auth, db] = await Promise.all(['app', 'auth', 'database'].map((n) => import(`${SDK}firebase-${n}.js`)));
  // ?geraet=name: eigene Anmeldung je Name, damit der Probetisch mehrere Geräte in einem Browser zeigen kann.
  const device = new URLSearchParams(location.search).get('geraet');
  const fb = device ? app.initializeApp(config, device) : app.initializeApp(config), base = db.getDatabase(fb);
  const { user } = await auth.signInAnonymously(auth.getAuth(fb));
  const ref = (p) => db.ref(base, p);
  return {
    demo: false, uid: user.uid,
    on: (p, cb, denied) => db.onValue(ref(p), (s) => cb(s.val()), denied || (() => {})),
    get: async (p) => (await db.get(ref(p))).val(),
    set: (p, v) => db.set(ref(p), v),
    update: (p, v) => db.update(ref(p), v),
    remove: (p) => db.remove(ref(p)),
    claim: async (p, v) => { await db.runTransaction(ref(p), (cur) => (cur === null ? v : undefined)); },
    connected: (cb) => db.onValue(db.ref(base, '.info/connected'), (s) => cb(s.val() === true)),
    // Trägt sich bei jeder neuen Verbindung ein und beim Abbruch automatisch wieder aus.
    presence: (p) => {
      const off = db.onValue(db.ref(base, '.info/connected'), async (s) => {
        if (s.val() !== true) return;
        try { await db.onDisconnect(ref(p)).remove(); await db.set(ref(p), true); } catch { /* Raum schon gelöscht */ }
      });
      return () => { off(); db.onDisconnect(ref(p)).cancel().catch(() => {}); };
    },
  };
}

async function demoStore() {
  const KEY = 'nip-demo', params = new URLSearchParams(location.search);
  const uid = params.get('als') || sessionStorage.getItem('nip-uid') || 'demo-' + Math.random().toString(36).slice(2, 10);
  if (!params.get('als')) sessionStorage.setItem('nip-uid', uid);
  const guard = params.has('regeln') ? await (await import('./test/rules-sim.js')).loadGuard(uid) : null;

  const load = () => JSON.parse(localStorage.getItem(KEY) || '{}');
  const parts = (p) => p.split('/').filter(Boolean);
  const dig = (tree, p) => parts(p).reduce((o, k) => (o == null || typeof o !== 'object' ? undefined : o[k]), tree);
  // Wie Firebase: null und leere Zweige verschwinden, Listen werden als Schlüssel 0, 1, 2 … gespeichert.
  const clean = (v) => {
    if (v === null || v === undefined) return undefined;
    if (typeof v !== 'object') return v;
    const o = {}; for (const [k, x] of Object.entries(v)) { const c = clean(x); if (c !== undefined) o[k] = c; }
    return Object.keys(o).length ? o : undefined;
  };
  const view = (v) => {
    if (v === undefined) return null;
    if (typeof v !== 'object') return v;
    const keys = Object.keys(v), nums = keys.every((k) => /^\d+$/.test(k)), max = Math.max(...keys.map(Number));
    if (nums && keys.length * 2 > max) return Array.from({ length: max + 1 }, (_, i) => (i in v ? view(v[i]) : null));
    return Object.fromEntries(keys.map((k) => [k, view(v[k])]));
  };
  const put = (tree, p, v) => {
    const ks = parts(p), last = ks.pop(); let o = tree;
    for (const k of ks) o = typeof o[k] === 'object' ? o[k] : (o[k] = {});
    const c = clean(v); if (c === undefined) delete o[last]; else o[last] = c;
  };
  const subs = new Set();
  const fire = () => { const t = load(); for (const s of [...subs]) { const j = JSON.stringify(view(dig(t, s.p))); if (j !== s.j) { s.j = j; s.cb(JSON.parse(j)); } } };
  const write = async (p, map) => {
    const tree = load(), next = structuredClone(tree);
    for (const [k, v] of Object.entries(map)) put(next, k ? `${p}/${k}` : p, v);
    const after = clean(next) || {};
    if (guard) for (const k of Object.keys(map)) guard.write(k ? `${p}/${k}` : p, tree, after);
    localStorage.setItem(KEY, JSON.stringify(after));
    queueMicrotask(fire);
  };
  addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) fire(); });
  return {
    demo: true, uid,
    on: (p, cb, denied) => {
      if (guard && !guard.read(p, load())) { queueMicrotask(() => denied?.()); return () => {}; }
      const s = { p, cb, j: undefined }; subs.add(s); queueMicrotask(fire); return () => subs.delete(s);
    },
    get: async (p) => { if (guard && !guard.read(p, load())) throw new Error('Lesen verboten: ' + p); return view(dig(load(), p)); },
    set: (p, v) => write(p, { '': v }),
    update: (p, v) => write(p, v),
    remove: (p) => write(p, { '': null }),
    claim: async (p, v) => { if (dig(load(), p) === undefined) await write(p, { '': v }); },
    connected: (cb) => { cb(true); return () => {}; },
    presence: (p) => {
      write(p, { '': true });
      const gone = () => write(p, { '': null }).catch(() => {});
      addEventListener('pagehide', gone);
      return () => removeEventListener('pagehide', gone);
    },
  };
}
