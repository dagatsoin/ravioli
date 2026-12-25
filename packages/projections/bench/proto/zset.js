'use strict';
// Z-sets indexed by key, weight 0 or 1 per key. A delta is { key, old, cur } (always created in this order).

const EMPTY = Object.freeze([]);

function shallowSame(a, b) {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return Object.is(a, b);
  const ka = Object.keys(a), kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  for (let i = 0; i < ka.length; i++) {
    const k = ka[i];
    if (!Object.prototype.hasOwnProperty.call(b, k) || !Object.is(a[k], b[k])) return false;
  }
  return true;
}

/**
 * Compare by key the previous result (a Map key -> row) and the new one (an array of rows).
 * Returns { deltas, next }; `next` (a new Map) only when wantNext !== false.
 * A row equal (`same`) to the previous one keeps the previous object in `next`, so that `next` is what was emitted.
 */
function diffByKey(prev, rows, keyOf, same, wantNext) {
  const deltas = [];
  const next = wantNext === false ? null : new Map();
  let found = 0;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const k = keyOf(r);
    const p = prev.get(k);
    if (p === undefined) {
      deltas.push({ key: k, old: null, cur: r });
      if (next !== null) next.set(k, r);
    } else {
      found++;
      if (same(p, r)) { if (next !== null) next.set(k, p); } else {
        deltas.push({ key: k, old: p, cur: r });
        if (next !== null) next.set(k, r);
      }
    }
  }
  if (found < prev.size) {
    const seen = new Set();
    for (let i = 0; i < rows.length; i++) seen.add(keyOf(rows[i]));
    for (const [k, p] of prev) if (!seen.has(k)) deltas.push({ key: k, old: p, cur: null });
  }
  return { deltas, next };
}

function applyToMap(map, deltas) {
  for (let i = 0; i < deltas.length; i++) {
    const d = deltas[i];
    if (d.cur === null) map.delete(d.key); else map.set(d.key, d.cur);
  }
}

module.exports = { EMPTY, shallowSame, diffByKey, applyToMap };
