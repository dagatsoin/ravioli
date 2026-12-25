/**
 * What `define` takes: the chain, judged by the shape of the type `Chain` and by nothing else (spec/VIEWS.md, LC2,
 * ruling T2), and the context, of which the engine keeps a copy (LC5).
 */
import { ProjectionInternalError } from './errors'
import { put } from './item'

const isObject = (v: unknown): v is Record<string, any> => v !== null && typeof v === 'object'

const optionalOrder = (t: Record<string, any>): boolean =>
  (t.sortKey === undefined || typeof t.sortKey === 'function') && (t.dir === undefined || t.dir === 1 || t.dir === -1)

const isStage = (s: unknown): boolean => isObject(s) && (s.kind === 'keep' || s.kind === 'shape') && typeof s.fn === 'function'

const isAgg = (a: unknown): boolean => isObject(a) && (a.kind === 'count' || (a.kind === 'sum' && typeof a.of === 'function'))

function isTerminal(t: unknown): boolean {
  if (!isObject(t)) return false
  switch (t.kind) {
    case 'list':
      return optionalOrder(t) && (t.dir === undefined || t.sortKey !== undefined)
    case 'count':
      return true
    case 'sum':
      return typeof t.of === 'function'
    case 'group':
      // `from` and `every` visit the holes of a sparse array as `undefined`
      return optionalOrder(t) && typeof t.by === 'function' && Array.isArray(t.aggs) && Array.from(t.aggs).every(isAgg)
    default:
      return false
  }
}

export function checkChain(chain: unknown): void {
  if (!isObject(chain) || !Array.isArray(chain.head) || !Array.from(chain.head).every(isStage) || !isTerminal(chain.terminal)) {
    throw new ProjectionInternalError('bad-chain', 'the chain is not of the type Chain')
  }
}

/** A deep copy, frozen, of the plain objects and arrays of a context; any other value is kept by reference (LC5). */
export function copyContext(context: unknown, seen: Map<object, unknown> = new Map()): unknown {
  if (context === null || typeof context !== 'object') return context
  const made = seen.get(context)
  if (made !== undefined) return made
  if (Array.isArray(context)) {
    const list: unknown[] = []
    seen.set(context, list)
    for (const v of context) list.push(copyContext(v, seen))
    return Object.freeze(list)
  }
  const proto = Object.getPrototypeOf(context)
  if (proto !== Object.prototype && proto !== null) return context
  const out: Record<string, unknown> = {}
  seen.set(context, out)
  for (const k of Object.keys(context)) put(out, k, copyContext((context as Record<string, unknown>)[k], seen))
  return Object.freeze(out)
}
