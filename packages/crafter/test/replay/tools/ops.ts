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
  // only drawn when the generator option `instanceAssign` is on (off by default)
  | 'assignInstance'
  // only drawn when the generator option `transactions` is on (off by default): a nested transaction with its end,
  // and an invalid write caught inside the open transaction (which dooms it)
  | 'nestedTx' | 'badWrite'
  // only drawn when the generator option `netChange` is on (off by default): a `hasNetChange()` read at a random point (also
  // inside nested transactions), and a `nullify` reference given a node created in this root transaction (choice 66, amended)
  | 'readNet' | 'refBorn'

/** How a nested transaction of the option `transactions` ends (spec/API.md section 4, rules T4 to T15). */
export type TxEnd = 'keep' | 'refuse' | 'throw' | 'doom'

/** Generator options. Everything is off by default: the default stream of a seed never changes. */
export interface GenOptions {
  /** also draw nested transactions (`nestedTx`, depth 3 at most) that end by `keep`, `refuse`, `throw` or `doom`, whose
   * error the enclosing function catches or not, and invalid writes caught inside (`badWrite`): the nesting rule of
   * choice 58. The executor then runs `transaction` instead of `step`, and the case is run a second time with the
   * abandoned nested operations taken out (oracle T10). */
  transactions?: boolean
  /** also draw `reverse()` and `sort(compare)` on lists */
  reorder?: boolean
  /** also draw "assign an entry" on a node place (choice 55, spec/API.md section 5): `a` picks the place, `b` the share of
   * edits, `c` the form (user snapshot or wire form), `d` the seed of the entry */
  reconcile?: boolean
  /** also draw "assign an instance" on a model field (choice 62, spec/API.md section 5, "Assigning an instance"): `a` picks
   * the field, `b` the variant (equal content, one leaf changed, every leaf changed), `c` picks the leaf */
  instanceAssign?: boolean
  /** also draw `readNet` (a `hasNetChange()` read at a random point, nested levels included) and `refBorn` (a `nullify`
   * reference, `null` or not, given a node created in the same root transaction: `a` picks the field, `b` the fate of the
   * node: never attached, attached then removed at once, attached and kept (a later `deleteTarget` may remove it),
   * `c` picks the place, `d` the map key). The executor then also reads
   * `hasNetChange()` as the last act of every root function (choice 66, NC4; spec/API.md). */
  netChange?: boolean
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
  /** nestedTx only: how it ends, and whether the enclosing function catches the error it lets out (`throw`, `doom`) */
  end?: TxEnd
  catches?: boolean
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
  /** drawn with the option `transactions`: the executor runs `transaction`, with the nesting rule of choice 58 */
  transactions?: boolean
  /** drawn with the option `netChange`: the executor reads `hasNetChange()` (NC4 postcondition); a twin run without the reads must give the same everything */
  netChange?: boolean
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
const baseWeightsNoInstance = (options: GenOptions): ReadonlyArray<readonly [OpKind, number]> =>
  options.reorder === true ? (options.reconcile === true ? BOTH_WEIGHTS : REORDER_WEIGHTS) : options.reconcile === true ? RECONCILE_WEIGHTS : WEIGHTS

const INSTANCE_WEIGHT: readonly [OpKind, number] = ['assignInstance', 14]

const baseWeightsFor = (options: GenOptions): ReadonlyArray<readonly [OpKind, number]> =>
  options.instanceAssign === true ? [...baseWeightsNoInstance(options), INSTANCE_WEIGHT] : baseWeightsNoInstance(options)

// With the option `transactions`, references are written more often (a target gets two `nullify` referrers or more, and the
// nested operations retarget them) and targets are deleted more often, so that the oracle T10 covers the order of the
// `nullify` writes (choice 61, point 1; test 62).
const TX_WEIGHTS: ReadonlyArray<readonly [OpKind, number]> = [['nestedTx', 14], ['badWrite', 3], ['refSet', 12], ['refNull', 4], ['deleteTarget', 6]]
const TX_ENDS: ReadonlyArray<readonly [TxEnd, number]> = [['keep', 4], ['refuse', 4], ['throw', 3], ['doom', 2]]

const NET_WEIGHTS: ReadonlyArray<readonly [OpKind, number]> = [['readNet', 8], ['refBorn', 14]]

const weightsFor = (options: GenOptions): ReadonlyArray<readonly [OpKind, number]> => {
  const withTx = options.transactions === true ? [...baseWeightsFor(options), ...TX_WEIGHTS] : baseWeightsFor(options)
  return options.netChange === true ? [...withTx, ...NET_WEIGHTS] : withTx
}

/** Deepest level of a nested transaction (the root transaction is level 0). */
export const MAX_TX_DEPTH = 3

export function genOp(rng: Rng, allowNested = true, options: GenOptions = {}, depth = 0): Op {
  let k = rng.weighted(weightsFor(options))
  if (k === 'nested' && !allowNested) k = 'setPrim'
  if (k === 'nestedTx' && depth >= MAX_TX_DEPTH) k = 'setPrim'
  const op: Op = { k, a: rng.int(BIG), b: rng.int(BIG), c: rng.int(BIG), d: rng.int(BIG) }
  if (k === 'nested') {
    op.ops = Array.from({ length: rng.range(1, 4) }, () => genOp(rng, false, options, depth + 1))
    op.throws = rng.bool(0.3)
  }
  if (k === 'nestedTx') {
    op.ops = Array.from({ length: rng.range(1, 4) }, () => genOp(rng, false, options, depth + 1))
    op.end = rng.weighted(TX_ENDS)
    op.catches = rng.bool(0.7)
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
  const base: Case = options.transactions === true ? { seed, schema, init, steps, transactions: true } : { seed, schema, init, steps }
  return options.netChange === true ? { ...base, netChange: true } : base
}
