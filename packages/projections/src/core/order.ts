/** Sort keys (spec/VIEWS.md, OP-L3): what one is, and their one order, shared by the engine and `recompute` (RC3). */
import type { SortKey } from './index'

export const isSortKey = (k: unknown): k is SortKey => typeof k === 'string' || (typeof k === 'number' && k === k)

/** A number before a string; numbers by value, `-0` equal to `0`; strings by code unit. */
export function compareKeys(a: SortKey, b: SortKey): number {
  if (typeof a !== typeof b) return typeof a === 'number' ? -1 : 1
  return a < b ? -1 : a > b ? 1 : 0
}
