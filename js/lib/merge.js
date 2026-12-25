// Three-way merge for one day's record when two devices edited it.
// base: the record this device started editing from; local: this device's edit; remote: what is saved now.
// Objects merge key by key. A value this device didn't change takes the remote value; one it changed wins.
// Arrays (meals, naps, symptoms …) merge by item: remote items stay unless this device deleted them,
// and items this device added are appended. An item edited on both devices is kept in both versions,
// so nothing is lost.
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const key = (v) => JSON.stringify(v);
const same = (a, b) => key(a) === key(b);

export function merge3(base, local, remote) {
  if (same(local, base)) return remote;
  if (same(remote, base) || same(local, remote)) return local;
  if (Array.isArray(local) && Array.isArray(remote)) {
    const b = new Set((Array.isArray(base) ? base : []).map(key)), l = new Set(local.map(key)), r = new Set(remote.map(key));
    const kept = remote.filter((x) => !(b.has(key(x)) && !l.has(key(x))));
    const added = local.filter((x) => !b.has(key(x)) && !r.has(key(x)));
    return [...kept, ...added];
  }
  if (isObj(local) && isObj(remote)) {
    const bo = isObj(base) ? base : {}, out = {};
    for (const k of new Set([...Object.keys(remote), ...Object.keys(local)])) {
      const v = k in local ? merge3(bo[k], local[k], remote[k]) : (k in bo ? undefined : remote[k]);
      if (v !== undefined) out[k] = v;
    }
    return out;
  }
  return local;
}
