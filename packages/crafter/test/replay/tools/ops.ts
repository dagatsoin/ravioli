/**
 * Random operations as plain data. An operation carries only integers; the executor resolves them against
 * the live state with modulo arithmetic, so any subsequence of operations stays executable. This is what
 * makes shrinking (removing steps and operations) always valid.
 */
import { Rng } from './rng'
import { genSchema, SchemaSpec } from './schema'

export type OpKind =
  | 'setPrim' | 'setNullModel' | 'setFrozen' | 'setOpaque' | 'signalCustom' | 'replaceCustom'
  | 'listPush' | 'listInsert' | 'listRemove' | 'listMove' | 'listSwap' | 'listSet' | 'listSetSame'
  | 'replaceByCopy' | 'moveAcross' | 'addThenRemove' | 'addThenFill'
  | 'mapSet' | 'mapDelete' | 'mapReinsert' | 'setAdd' | 'setDelete'
  | 'refSet' | 'refNull' | 'deleteTarget'
  | 'nested' | 'autorunCreate' | 'autorunDispose' | 'readDead' | 'readComputed'
  // only drawn when the generator option `reorder` is on (off by default)
  | 'listReverse' | 'listSort'
  // only drawn when the generator option `reconcile` is on (off by default)
  | 'assignEntry'

/** Generator options. Everything is off by default: the default stream of a seed never changes. */
export interface GenOptions {
  /** also draw `reverse()` and `sort(compare)` on lists */
  reorder?: boolean
  /** also draw "assign an entry" on a node place (choice 55, spec/API.md section 5): `a` picks the place, `b` the share of
   * edits, `c` the form (user snapshot or wire form), `d` the seed of the entry */
  reconcile?: boolean
}

export interface Op {
  k: OpKind
  a: number
  b: number
  c: number
  d: number
  /** nested only: the inner operations and whether the inner step throws at its end */
  ops?: Op[]
  throws?: boolean
}

export interface Step {
  ops: Op[]
  /** Throw an Error after this many operations (null: do not throw). */
  throwAfter: number | null
  /** Seed of an autorun created OUTSIDE any step, before this step (null: none). */
  autorunBefore: number | null
}

export interface Case {
  seed: number
  schema: SchemaSpec
  /** seed of the initial Input */
  init: number
  steps: Step[]
}

const WEIGHTS: ReadonlyArray<readonly [OpKind, number]> = [
  ['setPrim', 14], ['setNullModel', 6], ['setFrozen', 4], ['setOpaque', 4], ['signalCustom', 4], ['replaceCustom', 2],
  ['listPush', 8], ['listInsert', 4], ['listRemove', 6], ['listMove', 5], ['listSwap', 3], ['listSet', 3], ['listSetSame', 3],
  ['replaceByCopy', 3], ['moveAcross', 9], ['addThenRemove', 2], ['addThenFill', 3],
  ['mapSet', 5], ['mapDelete', 4], ['mapReinsert', 2], ['setAdd', 3], ['setDelete', 2],
  ['refSet', 6], ['refNull', 3], ['deleteTarget', 4],
  ['nested', 3], ['autorunCreate', 2], ['autorunDispose', 1], ['readDead', 1], ['readComputed', 3],
]

const REORDER_WEIGHTS: ReadonlyArray<readonly [OpKind, number]> = [...WEIGHTS, ['listReverse', 5], ['listSort', 7]]
const RECONCILE_WEIGHTS: ReadonlyArray<readonly [OpKind, number]> = [...WEIGHTS, ['assignEntry', 14]]
const BOTH_WEIGHTS: ReadonlyArray<readonly [OpKind, number]> = [...REORDER_WEIGHTS, ['assignEntry', 14]]

const BIG = 1000000

/** The table of weights: the options only add entries at the end, so the stream of a case without options is untouched. */
const weightsFor = (options: GenOptions): ReadonlyArray<readonly [OpKind, number]> =>
  options.reorder === true ? (options.reconcile === true ? BOTH_WEIGHTS : REORDER_WEIGHTS) : options.reconcile === true ? RECONCILE_WEIGHTS : WEIGHTS

export function genOp(rng: Rng, allowNested = true, options: GenOptions = {}): Op {
  let k = rng.weighted(weightsFor(options))
  if (k === 'nested' && !allowNested) k = 'setPrim'
  const op: Op = { k, a: rng.int(BIG), b: rng.int(BIG), c: rng.int(BIG), d: rng.int(BIG) }
  if (k === 'nested') {
    op.ops = Array.from({ length: rng.range(1, 4) }, () => genOp(rng, false, options))
    op.throws = rng.bool(0.3)
  }
  return op
}

export function genStep(rng: Rng, options: GenOptions = {}): Step {
  const n = rng.range(1, 6)
  const ops = Array.from({ length: n }, () => genOp(rng, true, options))
  return {
    ops,
    throwAfter: rng.bool(0.1) ? rng.int(n + 1) : null,
    autorunBefore: rng.bool(0.1) ? rng.int(BIG) : null,
  }
}

/** The whole case is a pure function of the seed. */
export function genCase(seed: number, stepCount: number, options: GenOptions = {}): Case {
  const rng = new Rng(seed)
  const schema = genSchema(rng)
  const init = rng.int(BIG)
  const steps = Array.from({ length: stepCount }, () => genStep(rng, options))
  return { seed, schema, init, steps }
}
