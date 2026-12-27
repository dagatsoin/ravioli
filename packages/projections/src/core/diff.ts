/**
 * What leaves after a fold or a re-rank beyond the removes and the replaces, which come from what the pass saw (OUT3,
 * 5): the adds, read in the new order, then one `reorder` if the staying rows changed relative order. Of a list, of
 * items or of groups. It reads the two orders and copies neither (FB1).
 */
import type { Patch } from './index'
import { rowPath } from './order'

/**
 * `before` and `after` hold the same object for a row that stays. With no `reorder` each `add` follows the row before
 * it; with one, its `after` is still a key present then.
 */
export function orderPatches<T>(
  before: readonly T[], after: readonly T[], left: (row: T) => boolean, arrived: (row: T) => boolean,
  key: (row: T) => string, value: (row: T) => unknown, patches: Patch[],
): void {
  for (let i = 0; i < after.length; i++) {
    const row = after[i]
    if (arrived(row)) patches.push({ op: 'add', path: rowPath(key(row)), value: value(row), after: i === 0 ? null : key(after[i - 1]) })
  }
  // the two orders side by side, the leavers and the arrivals skipped
  let j = 0
  for (let i = 0; i < before.length; i++) {
    if (left(before[i])) continue
    while (arrived(after[j])) j++
    if (before[i] !== after[j++]) {
      patches.push({ op: 'reorder', path: '', order: after.map(key) })
      return
    }
  }
}
