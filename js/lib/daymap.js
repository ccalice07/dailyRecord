// DayMap: a Map of "YYYY-MM-DD" → record that keeps its keys sorted.
// The sorted array is rebuilt lazily (O(n log n)) only after a set/delete/clear, so the many
// renderers that read it in one redraw share one sort; range() is two binary searches.
// (A plain property, not #private: Map's constructor calls set() before private fields exist.)
export class DayMap extends Map {
  set(k, v) { if (!super.has(k)) this._sorted = null; return super.set(k, v); }
  delete(k) { if (super.has(k)) this._sorted = null; return super.delete(k); }
  clear() { this._sorted = null; super.clear(); }
  // All keys ascending. The array is shared: don't mutate it (use slice() first).
  sortedKeys() { return this._sorted || (this._sorted = [...super.keys()].sort()); }
  // Keys with from <= k <= to (either bound may be omitted), ascending.
  range(from, to) {
    const a = this.sortedKeys();
    const lo = from == null ? 0 : lowerBound(a, from);
    const hi = to == null ? a.length : upperBound(a, to);
    return a.slice(lo, hi);
  }
}
// First index with a[i] >= x / first index with a[i] > x.
export function lowerBound(a, x) { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < x) lo = m + 1; else hi = m; } return lo; }
export function upperBound(a, x) { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] <= x) lo = m + 1; else hi = m; } return lo; }
