/**
 * Sort keys (spec/VIEWS.md, OP-L3): what one is, and their one order, shared by the engine and `recompute` (RC3). And
 * the order of the rows of a projection kept by deltas, with the patches it gives (OUT2, OUT3), for the members of a
 * list as for the groups (OP-G6).
 */
import type { Patch, SortKey } from './index'

export const isSortKey = (k: unknown): k is SortKey => typeof k === 'string' || (typeof k === 'number' && k === k)

/** A number before a string; numbers by value, `-0` equal to `0`; strings by code unit. */
export function compareKeys(a: SortKey, b: SortKey): number {
  if (typeof a !== typeof b) return typeof a === 'number' ? -1 : 1
  return a < b ? -1 : a > b ? 1 : 0
}

export const rowPath = (id: string): string =>
  '/' + (id.indexOf('~') < 0 && id.indexOf('/') < 0 ? id : id.replace(/~/g, '~0').replace(/\//g, '~1'))

export interface Moves<T> {
  /** to take out of the order: leavers and re-placed rows */
  readonly out: Set<T>
  /** to put into the order: arrivals and re-placed rows */
  readonly into: T[]
}

/**
 * `order` without the leavers, then the arrivals and the re-placed rows put where `compare` says, with an `add` or a
 * `move` for each. The removes and the replaces are in `patches` already.
 */
export function place<T>(
  order: T[], { out, into }: Moves<T>, compare: (a: T, b: T) => number, id: (row: T) => string, value: (row: T) => unknown,
  patches: Patch[],
): void {
  /** the one re-placed row, when there is just one */
  let sole: T | undefined
  if (out.size > 0) {
    let replaced = 0
    for (const row of into) {
      if (!out.has(row)) continue
      replaced++
      sole = row
    }
    if (replaced !== 1) sole = undefined
  }
  /** its left neighbour before the flush */
  let soleLeft: string | null = null
  if (out.size > 0) {
    let n = 0
    for (let i = 0; i < order.length; i++) {
      const row = order[i]
      // nothing before `i` that was there is written over: `n <= i`, and the neighbour is read before the write
      if (row === sole && i > 0) soleLeft = id(order[i - 1])
      if (!out.has(row)) order[n++] = row
    }
    order.length = n
  }

  if (into.length === 0) return
  // placed in their final order, each one finds its left neighbour already final: that is its `after`
  into.sort(compare)
  let low = 0
  for (const row of into) {
    let high = order.length
    while (low < high) {
      const mid = (low + high) >> 1
      if (compare(order[mid], row) < 0) low = mid + 1
      else high = mid
    }
    order.splice(low, 0, row)
    const after = low === 0 ? null : id(order[low - 1])
    low++
    const path = rowPath(id(row))
    if (!out.has(row)) patches.push({ op: 'add', path, value: value(row), after })
    // OUT3, 4: the one re-placed row that keeps its left neighbour has not moved
    else if (row !== sole || after !== soleLeft) patches.push({ op: 'move', from: path, path, after })
  }
}
