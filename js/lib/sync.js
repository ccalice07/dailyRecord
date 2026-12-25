// Applies a snapshot (a list of [id, record]) to the in-memory Map and returns the ids that changed.
// Records are compared by updatedAt (every saved day has one), falling back to their JSON when it is missing,
// so the echo of this device's own write, which already matches, counts as no change.
export function applySnapshot(map, entries) {
  const changed = new Set(), seen = new Set();
  for (const [id, rec] of entries) {
    seen.add(id);
    const old = map.get(id);
    const same = old && (old.updatedAt && rec.updatedAt ? old.updatedAt === rec.updatedAt : JSON.stringify(old) === JSON.stringify(rec));
    if (!same) { map.set(id, rec); changed.add(id); }
  }
  for (const id of [...map.keys()]) if (!seen.has(id)) { map.delete(id); changed.add(id); }
  return changed;
}
