// Bildet die Firebase-Zugriffsregeln aus database.rules.json nach, damit Demo und Tests
// dieselben Verbote erleben wie die echte Datenbank. Aktiv nur mit ?regeln in der Adresse.
class Snap {
  constructor(tree, path) { this.t = tree; this.p = path; }
  get v() { return this.p.reduce((o, k) => (o == null || typeof o !== 'object' ? undefined : o[k]), this.t); }
  val() { const v = this.v; return v === undefined ? null : v; }
  exists() { return this.v !== undefined; }
  child(p) { return new Snap(this.t, this.p.concat(String(p).split('/').filter(Boolean))); }
  parent() { return new Snap(this.t, this.p.slice(0, -1)); }
  hasChildren(ks) { const v = this.v; return typeof v === 'object' && (ks ? ks.every((k) => k in v) : true); }
  isString() { return typeof this.v === 'string'; }
  isNumber() { return typeof this.v === 'number'; }
  isBoolean() { return typeof this.v === 'boolean'; }
}
export function makeGuard(rules, uid, now = () => Date.now()) {
  const test = (expr, vars, before, after, path) => {
    if (typeof expr === 'boolean') return expr;
    const names = Object.keys(vars), code = expr.replace(/\.matches\((\/.*?\/)\)/g, '.replace($1, "") === "" ');
    const f = new Function('auth', 'now', 'root', 'data', 'newData', ...names, `return (${code})`);
    try { return !!f(uid ? { uid } : null, now(), new Snap(before, []), new Snap(before, path), after && new Snap(after, path), ...names.map((n) => vars[n])); }
    catch { return false; }
  };
  const step = (node, key, vars) => {
    if (node && key in node) return [node[key], vars];
    const wild = node && Object.keys(node).find((k) => k.startsWith('$'));
    return wild ? [node[wild], { ...vars, [wild]: key }] : [undefined, vars];
  };
  const grants = (kind, path, before, after) => {
    let node = rules.rules, vars = {};
    for (let i = 0; ; i++) {
      if (node && kind in node && test(node[kind], vars, before, after, path.slice(0, i))) return true;
      if (i === path.length || !node) return false;
      [node, vars] = step(node, path[i], vars);
    }
  };
  const valid = (before, after, path) => {
    let node = rules.rules, vars = {};
    const ok = (n, vs, p) => !(n && '.validate' in n) || new Snap(after, p).v === undefined || test(n['.validate'], vs, before, after, p);
    for (let i = 0; i < path.length; i++) { [node, vars] = step(node, path[i], vars); if (!ok(node, vars, path.slice(0, i + 1))) return false; }
    const down = (n, vs, p) => {
      const v = new Snap(after, p).v; if (typeof v !== 'object') return true;
      return Object.keys(v).every((k) => { const [m, w] = step(n, k, vs); return ok(m, w, [...p, k]) && down(m, w, [...p, k]); });
    };
    return down(node, vars, path);
  };
  const split = (p) => p.split('/').filter(Boolean);
  return {
    read: (p, tree) => grants('.read', split(p), tree, null),
    canWrite: (p, before, after) => grants('.write', split(p), before, after) && valid(before, after, split(p)),
    write(p, before, after) {
      if (this.canWrite(p, before, after)) return;
      console.error('VERBOTEN', uid, p); throw new Error('Schreiben verboten: ' + p);
    },
  };
}
export const loadGuard = async (uid) => makeGuard(await (await fetch(new URL('../database.rules.json', import.meta.url))).json(), uid);
