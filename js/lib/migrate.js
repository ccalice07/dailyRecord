// Data format versions. Each migration upgrades every day record from version `to - 1` to `to`.
// The stored version lives in the meta doc _schema ({ v }); a fresh account starts at SCHEMA_VERSION.
// To change the format: add { to: N + 1, day(rec) { … return changed; } } and bump nothing else.
export const MIGRATIONS = [
  {
    to: 1,
    // v1: older records could hold water as a string ("3"), symptoms as a string, or naps without a total.
    day(r) {
      let ch = false;
      if (typeof r.water === "string") { r.water = Number(r.water) || 0; ch = true; }
      if (r.health && typeof r.health.symptoms === "string") { r.health.symptoms = r.health.symptoms ? r.health.symptoms.split(/[、,，]\s*/) : []; ch = true; }
      if (r.sleep && Array.isArray(r.sleep.naps) && r.sleep.naps.length && r.sleep.nap == null) { r.sleep.nap = r.sleep.naps.reduce((a, n) => a + (n.min || 0), 0); ch = true; }
      return ch;
    },
  },
];
export const SCHEMA_VERSION = MIGRATIONS[MIGRATIONS.length - 1].to;

// Runs the migrations after `from` on every record in place; returns the keys of the records that changed.
export function migrateDays(days, from) {
  const changed = new Set();
  for (const m of MIGRATIONS) {
    if (m.to <= from) continue;
    for (const [k, r] of days) if (r && typeof r === "object" && m.day(r)) changed.add(k);
  }
  return changed;
}
