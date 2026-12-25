/**
 * The public reading of a step in progress (spec/API.md, "The public reading of a step"): built on demand from the
 * notebook the kernel already keeps (`modelsTouched`, `$touched`, `collsTouched`, the before view). Nothing is added to
 * a write, and a container that never asks pays nothing.
 */
import type { Core } from './core'
import { leafType } from './leaf'
import { CrafterError } from './schema'
import type { List } from './types'

/** A field written by the step: `before` is the very value `node[key]` read when the root transaction began. */
export interface StepSlot { node: object; key: string; before: unknown }
/** A list whose lines the step changed: `owner[key]` is the list, `linesBefore` its lines when the step began. */
export interface StepList { list: List<unknown>; owner: object; key: string; linesBefore: unknown[] }
/** What the open root transaction did so far to the nodes that were in the model when it began. */
export interface StepChanges { transactionId: number; slots: StepSlot[]; lists: StepList[] }

/** Not `Core.fail`: a reading has no effect, so this refusal does not doom the transaction. */
const beyond = (what: string): never => {
  throw new CrafterError('INVALID_VALUE', `stepChanges() cannot read this step yet: ${what}`)
}

/** The reading of the open root transaction of `k` (the caller has checked that one is open). No tracked read. */
export function readStep(k: Core): StepChanges {
  const D = k.beforeView
  const slots: StepSlot[] = []
  const lists: StepList[] = []
  for (const n of k.modelsTouched) {
    // a node born in the step, or out of the model before it (an atom's hidden node too), is not listed
    if (!k.pub(D, n)) continue
    const tl = n.$touched
    for (let i = 0; i < n.$tn; i += 2) {
      const key: string = tl[i]
      const kind = leafType(n.$t.props[key]).kind
      if (kind === 'reference' || kind === 'custom' || kind === 'date') beyond(`the ${kind} field "${key}" was written`)
      slots.push({ node: n, key, before: tl[i + 1] })
    }
  }
  for (const c of k.collsTouched) {
    if (!k.pub(D, c)) continue
    if (c.$kind !== 'list') beyond(`the ${c.$kind} "${c.$prop}" was touched`)
    lists.push({ list: c as unknown as List<unknown>, owner: c.$owner, key: c.$prop, linesBefore: D.cells(c).map(t => D.val(t)) })
  }
  return { transactionId: k.stepNo, slots, lists }
}
