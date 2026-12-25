/**
 * The public reading of a step in progress (spec/API.md, "The public reading of a step"): built on demand from the
 * notebook the kernel already keeps (`modelsTouched`, `$touched`, `collsTouched`, the before view). Nothing is added to
 * a write, and a container that never asks pays nothing.
 */
import type { Core } from './core'
import { CRec, leafType, RRec } from './leaf'
import type { MapNode } from './nodes'
import { BOOL, DATE, EXTERN, JSON_SLOT, LOCAL, NODE, NUM, REF, STR } from './shape'
import type { List } from './types'

/**
 * A field written by the step: `before` is the very value `node[key]` read when the root transaction began, `kind` the
 * `FieldSpec.slot` of the field (`nullable` is not a kind). `stateBefore` is there only for a custom field that held an
 * object: the frozen state Crafter knew for it then.
 */
export interface StepSlot { node: object; key: string; before: unknown; kind: number; stateBefore?: unknown }
/** A list whose lines the step changed: `owner[key]` is the list, `linesBefore` its lines when the step began. */
export interface StepList { list: List<unknown>; owner: object; key: string; linesBefore: unknown[] }
/** A map the step changed, with its pairs of before in their order; the keys of a number map are numbers. */
export interface StepMap { map: Map<string | number, unknown>; owner: object; key: string; entriesBefore: [string | number, unknown][] }
/** A set the step changed, with its values of before in their order. */
export interface StepSet { set: Set<unknown>; owner: object; key: string; valuesBefore: unknown[] }
/** What the open root transaction did so far to the nodes that were in the model when it began. */
export interface StepChanges { transactionId: number; slots: StepSlot[]; lists: StepList[]; maps: StepMap[]; sets: StepSet[] }

/** The slot kind of a leaf field, by the kind of its descriptor. */
const KIND: Record<string, number> = {
  str: STR, num: NUM, bool: BOOL, frozen: JSON_SLOT, opaque: LOCAL, custom: EXTERN, reference: REF, model: NODE, date: DATE,
}

/** The reading of the open root transaction of `k` (the caller has checked that one is open). No tracked read. */
export function readStep(k: Core): StepChanges {
  const D = k.beforeView
  const slots: StepSlot[] = []
  const lists: StepList[] = []
  const maps: StepMap[] = []
  const sets: StepSet[] = []
  for (const n of k.modelsTouched) {
    // a node born in the step, or out of the model before it (an atom's hidden node too), is not listed
    if (!k.pub(D, n)) continue
    const tl = n.$touched
    for (let i = 0; i < n.$tn; i += 2) {
      const key: string = tl[i]
      const kind = KIND[leafType(n.$t.props[key]).kind]
      // the notebook holds the records of a custom object and of a reference; `node[key]` reads what they hold
      const old = tl[i + 1]
      if (old instanceof CRec) slots.push({ node: n, key, before: old.obj, kind, stateBefore: old.state })
      else slots.push({ node: n, key, before: old instanceof RRec ? old.target : old, kind })
    }
  }
  for (const c of k.collsTouched) {
    if (!k.pub(D, c)) continue
    const owner = c.$owner
    const key = c.$prop
    const cells = D.cells(c)
    if (c.$kind === 'list') {
      lists.push({ list: c as unknown as List<unknown>, owner, key, linesBefore: cells.map(t => D.val(t)) })
    } else if (c.$kind === 'map') {
      const num = (c as MapNode).$num
      const entriesBefore = cells.map((t): [string | number, unknown] => [num ? Number(t.key) : t.key, D.val(t)])
      maps.push({ map: c as unknown as Map<string | number, unknown>, owner, key, entriesBefore })
    } else {
      sets.push({ set: c as unknown as Set<unknown>, owner, key, valuesBefore: cells.map(t => D.val(t)) })
    }
  }
  return { transactionId: k.stepNo, slots, lists, maps, sets }
}
