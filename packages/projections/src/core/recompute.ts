/**
 * The stateless recomputation (spec/VIEWS.md, section 14, RC1 to RC4), written as a developer would write it, apart
 * from the engine's operators and from its accumulator (RC3): with them it shares the copy of the source, the equality
 * and the order of the sort keys.
 */
import type { Chain, Content, GroupKey, Terminal } from './index'
import { itemValue } from './item'
import { NOT_A_KEY, notAKeyOfRecord, readBy, readKey, recordOf, targetSlot } from './links'
import type { Finder } from './links'
import { compareKeys, isSortKey } from './order'
import type { Slot, Source } from './source'

/**
 * BigInt is used here at run time, by this check tool only, and is declared here rather than by a lib reference, which
 * would widen the lib of the whole compile. No BigInt literal: the package targets ES2019.
 */
declare const BigInt: (value: number) => bigint

interface Item {
  readonly key: string
  readonly x: unknown
}

/** Per link, what finds its slot: for a `by`, the first record of each text (JK8); `by` runs once per record. */
function finders(chain: Chain, linked: readonly Source[]): Finder[] {
  return (chain.links ?? []).map((link, i) => {
    const by = link.by
    if (by === undefined) return linked[i]
    const first = new Map<string, Slot>()
    for (let s = linked[i].first; s !== null; s = s.next) {
      const given = by(itemValue(s.wire))
      const text = readBy(given)
      if (text === undefined) throw notAKeyOfRecord(given)
      if (text !== null && !first.has(text)) first.set(text, s)
    }
    return { find: (text: string) => first.get(text) }
  })
}

/** The second argument of the stages for one item of a chain with links: every `key`, every target looked for anew. */
function record(chain: Chain, context: unknown, item: unknown, found: readonly Finder[]): unknown {
  const out = recordOf(context)
  chain.links!.forEach((link, i) => {
    const fn = link.key
    const value = readKey(fn(item, context))
    if (value === undefined) throw new TypeError(NOT_A_KEY)
    const slot = targetSlot(found[i], value)
    out[link.name] = slot === undefined ? undefined : itemValue(slot.wire)
  })
  return Object.freeze(out)
}

/** The head stage by stage over the item values, in source order. */
function members(source: Source, chain: Chain, context: unknown, linked: readonly Source[]): Item[] {
  const out: Item[] = []
  const found = linked.length === 0 ? [] : finders(chain, linked)
  for (let s = source.first; s !== null; s = s.next) {
    let x: unknown = itemValue(s.wire)
    let kept = true
    const second = linked.length === 0 ? context : record(chain, context, x, found)
    for (const stage of chain.head) {
      const fn = stage.fn
      const result = fn(x, second)
      if (stage.kind === 'keep') {
        if (!result) {
          kept = false
          break
        }
      } else {
        if (result === null || result === undefined) throw new TypeError('a shape gives a row, never null nor undefined')
        x = result
      }
    }
    if (kept) out.push({ key: source.isMap ? (s.wire as { $id: string }).$id : s.id, x })
  }
  return out
}

/** `x`, finite, as a whole number of 2^-1074. */
function units(x: unknown): bigint {
  if (!Number.isFinite(x)) throw new RangeError('a contribution is a finite number')
  const view = new DataView(new ArrayBuffer(8))
  view.setFloat64(0, x as number)
  const high = view.getUint32(0)
  const exponent = (high >>> 20) & 0x7ff
  let m = (BigInt(high & 0xfffff) << BigInt(32)) + BigInt(view.getUint32(4))
  if (exponent !== 0) m = (m + (BigInt(1) << BigInt(52))) << BigInt(exponent - 1)
  return (x as number) < 0 ? -m : m
}

/** The exact sum, rounded once to the nearest double, ties to even; `0` for no term (OP-S1); finite or thrown. */
function sum(terms: readonly unknown[]): number {
  let total = BigInt(0)
  for (const t of terms) total += units(t)
  if (total === BigInt(0)) return 0
  let abs = total < BigInt(0) ? -total : total
  // how many bits lie below the 53 a double keeps: by 64, then one by one
  let shift = 0
  while (abs >> BigInt(shift + 53 + 64) !== BigInt(0)) shift += 64
  while (abs >> BigInt(shift + 53) !== BigInt(0)) shift++
  if (shift > 0) {
    const half = BigInt(1) << BigInt(shift - 1)
    const rest = abs & ((half << BigInt(1)) - BigInt(1))
    abs >>= BigInt(shift)
    if (rest > half || (rest === half && (abs & BigInt(1)) === BigInt(1))) abs += BigInt(1)
  }
  const value = Number(abs) * Math.pow(2, shift - 1074)
  if (!Number.isFinite(value)) throw new RangeError('the total is not finite')
  return total < BigInt(0) ? -value : value
}

function list({ sortKey, dir }: Extract<Terminal, { kind: 'list' }>, items: Item[]): Content {
  const rows = items.map(({ key, x }) => {
    const k = sortKey === undefined ? 0 : sortKey(x)
    if (!isSortKey(k)) throw new TypeError('a sort key is a string or a number other than NaN')
    return { key, row: x, k }
  })
  const sign = dir === -1 ? -1 : 1
  if (sortKey !== undefined) rows.sort((a, b) => sign * compareKeys(a.k, b.k))
  return { kind: 'list', entries: rows.map(({ key, row }) => ({ key, row })) }
}

function group({ by, aggs, sortKey, dir }: Extract<Terminal, { kind: 'group' }>, items: Item[]): Content {
  const groups = new Map<GroupKey, unknown[]>()
  for (const { x } of items) {
    let g = by(x)
    if (!isSortKey(g)) throw new TypeError('a group key is a string or a number other than NaN')
    if (g === 0) g = 0
    const xs = groups.get(g)
    if (xs === undefined) groups.set(g, [x])
    else xs.push(x)
  }
  if (new Set(Array.from(groups.keys(), g => typeof g)).size > 1) throw new TypeError('the group keys are all of one kind')
  const rows = Array.from(groups, ([key, xs]) => {
    // frozen as the engine's is (OP-G5): a `sortKey` that writes into it throws here too
    const row = Object.freeze(aggs.map(agg => (agg.kind === 'count' ? xs.length : sum(xs.map(x => agg.of(x))))))
    const k = sortKey === undefined ? key : sortKey(key, row)
    if (!isSortKey(k)) throw new TypeError('a sort key is a string or a number other than NaN')
    return { key, row, k }
  })
  const sign = dir === -1 ? -1 : 1
  rows.sort((a, b) => sign * compareKeys(a.k, b.k) || compareKeys(a.key, b.key))
  return { kind: 'list', entries: rows.map(({ key, row }) => ({ key, row })) }
}

/** `linked` holds the source of each link of `chain`, in order. */
export function recomputeContent(source: Source, chain: Chain, context: unknown, linked: readonly Source[]): Content {
  const items = members(source, chain, context, linked)
  const terminal = chain.terminal
  switch (terminal.kind) {
    case 'list':
      return list(terminal, items)
    case 'group':
      return group(terminal, items)
    case 'count':
      return { kind: 'scalar', value: items.length }
    default:
      return { kind: 'scalar', value: sum(items.map(({ x }) => terminal.of(x))) }
  }
}
